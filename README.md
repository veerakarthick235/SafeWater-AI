# 💧 SafeWater AI

### *Know Before You Drink.*

> AI-powered water quality prediction system combining Machine Learning with WHO safety validation.

![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-1.5-F7931E?style=for-the-badge&logo=scikit-learn&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

---

## 🎯 What It Does

SafeWater AI predicts whether water is **safe to drink** in under 1 second using a **dual-engine system**:

| Engine | Role |
|---|---|
| 🤖 **Random Forest ML Model** | Learns complex patterns from 3,200+ water samples |
| 📏 **WHO Rule Validator** | Cross-checks against WHO drinking water safety thresholds |

When they disagree, the **safer answer always wins**. No silent failures.

---

## 🏗️ Architecture

```
┌──────────────┐     ┌──────────────────────────────────┐
│   Frontend   │────▶│         FastAPI Backend           │
│  HTML/CSS/JS │     │                                    │
│  Dark Mode   │     │  ┌──────────┐   ┌──────────────┐  │
│  Dashboard   │◀────│  │ ML Model │   │ WHO Rules    │  │
│              │     │  │ (Random  │   │ (Threshold   │  │
│  5 Views:    │     │  │  Forest) │   │  Validator)  │  │
│  • Dashboard │     │  └────┬─────┘   └──────┬───────┘  │
│  • Predict   │     │       └──────┬─────────┘          │
│  • Results   │     │         Consensus Engine           │
│  • History   │     │              │                      │
│  • Analytics │     │     Final Verdict + Breakdown      │
└──────────────┘     └──────────────────────────────────┘
```

---

## 🚀 Quick Start

### Prerequisites
- Python 3.10+
- pip

### 1. Install Dependencies
```bash
cd backend
pip install -r requirements.txt
```

### 2. Generate Dataset & Train Model
```bash
python data/generate_dataset.py
python data/train_model.py
```

### 3. Start the Server
```bash
python -m uvicorn app.main:app --reload --port 8000
```

### 4. Open the Dashboard
```
http://localhost:8000
```

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/predict` | Single water quality prediction |
| `POST` | `/api/batch-predict` | Batch predictions |
| `GET` | `/api/parameters` | WHO threshold information |
| `GET` | `/api/history` | Prediction history |
| `GET` | `/api/stats` | Aggregate statistics |
| `DELETE` | `/api/history` | Clear history |
| `GET` | `/api/health` | Health check |

### Example Prediction Request
```bash
curl -X POST http://localhost:8000/api/predict \
  -H "Content-Type: application/json" \
  -d '{
    "ph": 7.0,
    "hardness": 200,
    "solids": 20000,
    "chloramines": 3.0,
    "sulfate": 210,
    "conductivity": 400,
    "organic_carbon": 10,
    "trihalomethanes": 50,
    "turbidity": 3.0
  }'
```

---

## 🧪 9 Water Parameters

| Parameter | Unit | WHO Safe Range |
|-----------|------|---------------|
| pH | pH | 6.5 – 8.5 |
| Hardness | mg/L | 50 – 300 |
| Total Dissolved Solids | ppm | 500 – 35,000 |
| Chloramines | mg/L | 1.0 – 4.0 |
| Sulfate | mg/L | 20 – 250 |
| Conductivity | μS/cm | 100 – 600 |
| Organic Carbon | mg/L | 1.0 – 15.0 |
| Trihalomethanes | μg/L | 0 – 80 |
| Turbidity | NTU | 0 – 4.0 |

---

## 🛠️ Tech Stack

- **Backend**: Python, FastAPI, scikit-learn, NumPy, Pandas
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **ML Model**: Random Forest Classifier (150 trees)
- **Charts**: Custom Canvas API (zero dependencies)
- **Design**: Dark mode, glassmorphism, Inter font

---

## 📁 Project Structure

```
saas/
├── backend/
│   ├── app/
│   │   ├── engine/
│   │   │   └── consensus.py      # Dual-engine reconciliation
│   │   ├── models/
│   │   │   ├── ml_model.py       # ML prediction interface
│   │   │   └── who_rules.py      # WHO threshold validator
│   │   └── main.py               # FastAPI application
│   ├── data/
│   │   ├── generate_dataset.py   # Synthetic data generator
│   │   └── train_model.py        # Model training pipeline
│   └── requirements.txt
├── frontend/
│   ├── css/styles.css            # Design system
│   ├── js/
│   │   ├── app.js                # Core application logic
│   │   └── charts.js             # Custom Canvas charts
│   └── index.html                # SPA dashboard
└── README.md
```

---

## 📄 License

MIT License — use it, improve it, save lives with it.

---

> **Built for Predict4Good. Built for the 2 billion.**
