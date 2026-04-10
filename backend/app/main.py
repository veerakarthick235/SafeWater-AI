"""
SafeWater AI — FastAPI Application
Main server with prediction APIs and static file serving.
"""

import os
import sys
import time
import uuid
from datetime import datetime
from typing import Optional
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# Add backend root to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.models.ml_model import load_model, get_meta
from app.models.who_rules import get_thresholds
from app.engine.consensus import analyze


# ── In-memory prediction history ──────────────────────────────────
prediction_history = []
MAX_HISTORY = 500


# ── Pydantic Models ──────────────────────────────────────────────
class WaterParams(BaseModel):
    ph: float = Field(..., ge=0, le=14, description="pH level (0-14)")
    hardness: float = Field(..., ge=0, le=1000, description="Hardness in mg/L")
    solids: float = Field(..., ge=0, le=100000, description="Total dissolved solids in ppm")
    chloramines: float = Field(..., ge=0, le=15, description="Chloramines in mg/L")
    sulfate: float = Field(..., ge=0, le=600, description="Sulfate in mg/L")
    conductivity: float = Field(..., ge=0, le=2000, description="Conductivity in μS/cm")
    organic_carbon: float = Field(..., ge=0, le=50, description="Total Organic Carbon in mg/L")
    trihalomethanes: float = Field(..., ge=0, le=200, description="Trihalomethanes in μg/L")
    turbidity: float = Field(..., ge=0, le=15, description="Turbidity in NTU")


class BatchPredictRequest(BaseModel):
    samples: list[WaterParams]


# ── Lifespan ─────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: load model
    try:
        load_model()
        print("✅ ML model loaded successfully")
    except FileNotFoundError as e:
        print(f"⚠️  {e}")
        print("   The server will start, but predictions will fail until the model is trained.")
    yield
    # Shutdown
    print("👋 SafeWater AI shutting down")


# ── App ──────────────────────────────────────────────────────────
app = FastAPI(
    title="SafeWater AI",
    description="AI-powered water quality prediction with dual-engine analysis",
    version="1.0.0",
    lifespan=lifespan
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── API Routes ───────────────────────────────────────────────────

@app.get("/api/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "service": "SafeWater AI",
        "version": "1.0.0",
        "timestamp": datetime.now().isoformat()
    }


@app.post("/api/predict")
async def predict(params: WaterParams):
    """Run dual-engine water quality prediction."""
    try:
        start_time = time.time()
        
        param_dict = params.model_dump()
        result = analyze(param_dict)
        
        elapsed = round((time.time() - start_time) * 1000, 2)  # ms
        
        # Build history entry
        entry = {
            "id": str(uuid.uuid4())[:8],
            "timestamp": datetime.now().isoformat(),
            "params": param_dict,
            "verdict": result["final_verdict"],
            "confidence": result["confidence"],
            "risk_level": result["risk_level"],
            "violations": result["who_result"]["total_violations"],
            "processing_time_ms": elapsed
        }
        prediction_history.insert(0, entry)
        if len(prediction_history) > MAX_HISTORY:
            prediction_history.pop()
        
        result["processing_time_ms"] = elapsed
        result["prediction_id"] = entry["id"]
        
        return result
    
    except FileNotFoundError:
        raise HTTPException(
            status_code=503,
            detail="ML model not loaded. Run training pipeline first: python data/generate_dataset.py && python data/train_model.py"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/batch-predict")
async def batch_predict(request: BatchPredictRequest):
    """Run predictions on multiple water samples."""
    results = []
    safe_count = 0
    unsafe_count = 0
    
    for sample in request.samples:
        try:
            param_dict = sample.model_dump()
            result = analyze(param_dict)
            
            if result["final_verdict"] == "Safe":
                safe_count += 1
            else:
                unsafe_count += 1
            
            results.append({
                "params": param_dict,
                "verdict": result["final_verdict"],
                "confidence": result["confidence"],
                "risk_level": result["risk_level"],
                "violations": result["who_result"]["total_violations"]
            })
        except Exception as e:
            results.append({
                "params": param_dict,
                "verdict": "Error",
                "error": str(e)
            })
    
    return {
        "total": len(results),
        "safe": safe_count,
        "unsafe": unsafe_count,
        "results": results
    }


@app.get("/api/parameters")
async def get_parameters():
    """Return WHO threshold information for all parameters."""
    return {
        "thresholds": get_thresholds(),
        "total_parameters": 9,
        "source": "WHO Guidelines for Drinking-Water Quality, 4th Edition"
    }


@app.get("/api/history")
async def get_history(limit: int = 50):
    """Return recent prediction history."""
    return {
        "total": len(prediction_history),
        "limit": limit,
        "predictions": prediction_history[:limit]
    }


@app.get("/api/stats")
async def get_stats():
    """Return aggregate statistics from prediction history."""
    if not prediction_history:
        return {
            "total_predictions": 0,
            "safe_count": 0,
            "unsafe_count": 0,
            "safe_percentage": 0,
            "avg_confidence": 0,
            "avg_processing_time_ms": 0,
            "risk_distribution": {"low": 0, "medium": 0, "high": 0, "critical": 0}
        }
    
    total = len(prediction_history)
    safe_count = sum(1 for p in prediction_history if p["verdict"] == "Safe")
    unsafe_count = total - safe_count
    avg_confidence = sum(p["confidence"] for p in prediction_history) / total
    avg_time = sum(p.get("processing_time_ms", 0) for p in prediction_history) / total
    
    risk_dist = {"low": 0, "medium": 0, "high": 0, "critical": 0}
    for p in prediction_history:
        level = p.get("risk_level", "medium")
        risk_dist[level] = risk_dist.get(level, 0) + 1
    
    # Model info
    try:
        meta = get_meta()
        model_accuracy = meta.get("accuracy", 0)
    except Exception:
        model_accuracy = 0
    
    return {
        "total_predictions": total,
        "safe_count": safe_count,
        "unsafe_count": unsafe_count,
        "safe_percentage": round(safe_count / total * 100, 1) if total > 0 else 0,
        "avg_confidence": round(avg_confidence, 4),
        "avg_processing_time_ms": round(avg_time, 2),
        "risk_distribution": risk_dist,
        "model_accuracy": model_accuracy
    }


@app.delete("/api/history")
async def clear_history():
    """Clear prediction history."""
    prediction_history.clear()
    return {"status": "cleared", "message": "Prediction history cleared"}


# ── Static Files (Frontend) ──────────────────────────────────────
# Get the absolute path of main.py: .../SAAS/backend/app/main.py
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Go up two levels to reach the root project directory (.../SAAS/)
# and then into the frontend directory
FRONTEND_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "..", "frontend"))

if os.path.exists(FRONTEND_DIR):
    app.mount("/css", StaticFiles(directory=os.path.join(FRONTEND_DIR, "css")), name="css")
    app.mount("/js", StaticFiles(directory=os.path.join(FRONTEND_DIR, "js")), name="js")
    
    @app.get("/")
    async def serve_frontend():
        return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))
else:
    @app.get("/")
    async def root():
        return {"message": f"SafeWater AI API is running. Frontend not found at {FRONTEND_DIR}"}