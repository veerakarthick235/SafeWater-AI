"""
SafeWater AI — ML Model Loader
Loads the trained Random Forest model and provides prediction interface.
"""

import os
import json
import numpy as np
import joblib

MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "trained_model.pkl")
META_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "model_meta.json")

FEATURE_ORDER = [
    "ph", "hardness", "solids", "chloramines", "sulfate",
    "conductivity", "organic_carbon", "trihalomethanes", "turbidity"
]

_model = None
_meta = None


def load_model():
    """Load the trained model and metadata."""
    global _model, _meta
    
    model_path = os.path.abspath(MODEL_PATH)
    meta_path = os.path.abspath(META_PATH)
    
    if not os.path.exists(model_path):
        raise FileNotFoundError(
            f"Trained model not found at {model_path}. "
            "Run 'python data/generate_dataset.py' then 'python data/train_model.py' first."
        )
    
    _model = joblib.load(model_path)
    
    if os.path.exists(meta_path):
        with open(meta_path, "r") as f:
            _meta = json.load(f)
    else:
        _meta = {"features": FEATURE_ORDER, "accuracy": 0.0}
    
    return _model


def get_model():
    """Get the loaded model, loading if necessary."""
    global _model
    if _model is None:
        load_model()
    return _model


def get_meta():
    """Get model metadata."""
    global _meta
    if _meta is None:
        load_model()
    return _meta


def predict(params: dict) -> dict:
    """
    Run ML prediction on water parameters.
    
    Args:
        params: dict with keys matching FEATURE_ORDER
    
    Returns:
        dict with:
            - prediction: 0 (unsafe) or 1 (safe)
            - confidence: float 0-1
            - probabilities: {safe: float, unsafe: float}
            - feature_importances: dict of feature → importance
    """
    model = get_model()
    meta = get_meta()
    
    # Build feature array in correct order
    features = np.array([[params.get(f, 0.0) for f in FEATURE_ORDER]])
    
    # Predict
    prediction = int(model.predict(features)[0])
    probabilities = model.predict_proba(features)[0]
    
    # Confidence is the probability of the predicted class
    confidence = float(max(probabilities))
    
    # Feature importances
    importances = {}
    if hasattr(model, "feature_importances_"):
        for i, feat in enumerate(FEATURE_ORDER):
            importances[feat] = float(model.feature_importances_[i])
    
    return {
        "prediction": prediction,
        "label": "Safe" if prediction == 1 else "Unsafe",
        "confidence": round(confidence, 4),
        "probabilities": {
            "safe": round(float(probabilities[1]) if len(probabilities) > 1 else 0.0, 4),
            "unsafe": round(float(probabilities[0]), 4)
        },
        "feature_importances": importances,
        "model_accuracy": meta.get("accuracy", 0.0)
    }
