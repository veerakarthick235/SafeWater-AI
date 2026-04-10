"""
SafeWater AI — Model Training Pipeline
Trains a Random Forest Classifier on water quality data.
Outputs trained_model.pkl with performance metrics.
"""

import os
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
import joblib

def train():
    data_path = os.path.join(os.path.dirname(__file__), "water_quality.csv")
    
    if not os.path.exists(data_path):
        print("❌ Dataset not found. Run generate_dataset.py first.")
        return
    
    print("📊 Loading dataset...")
    df = pd.read_csv(data_path)
    print(f"   Samples: {len(df)}, Features: {len(df.columns) - 1}")
    
    # Features and target
    X = df.drop("potability", axis=1)
    y = df["potability"]
    
    # Split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    print(f"   Train: {len(X_train)}, Test: {len(X_test)}")
    
    # Train Random Forest
    print("\n🌲 Training Random Forest Classifier...")
    model = RandomForestClassifier(
        n_estimators=150,
        max_depth=20,
        min_samples_split=5,
        min_samples_leaf=2,
        max_features="sqrt",
        random_state=42,
        n_jobs=-1
    )
    model.fit(X_train, y_train)
    
    # Evaluate
    y_pred = model.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    
    print(f"\n📈 Model Performance:")
    print(f"   Accuracy: {accuracy:.4f} ({accuracy*100:.1f}%)")
    print(f"\n   Classification Report:")
    print(classification_report(y_test, y_pred, target_names=["Unsafe", "Safe"]))
    
    cm = confusion_matrix(y_test, y_pred)
    print(f"   Confusion Matrix:")
    print(f"   {cm}")
    
    # Feature importance
    feature_names = X.columns.tolist()
    importances = model.feature_importances_
    sorted_idx = np.argsort(importances)[::-1]
    
    print(f"\n🔑 Feature Importance:")
    for i in sorted_idx:
        bar = "█" * int(importances[i] * 50)
        print(f"   {feature_names[i]:>20s}: {importances[i]:.4f} {bar}")
    
    # Save model
    model_path = os.path.join(os.path.dirname(__file__), "..", "trained_model.pkl")
    model_path = os.path.abspath(model_path)
    joblib.dump(model, model_path)
    print(f"\n✅ Model saved: {model_path}")
    
    # Save feature order
    meta_path = os.path.join(os.path.dirname(__file__), "..", "model_meta.json")
    meta_path = os.path.abspath(meta_path)
    import json
    meta = {
        "features": feature_names,
        "accuracy": float(accuracy),
        "n_estimators": 150,
        "n_samples": len(df)
    }
    with open(meta_path, "w") as f:
        json.dump(meta, f, indent=2)
    print(f"✅ Model metadata saved: {meta_path}")

if __name__ == "__main__":
    train()
