"""
SafeWater AI — Synthetic Water Quality Dataset Generator
Generates 3,000+ realistic water samples with 9 physicochemical parameters.
Potability is determined by a combination of WHO thresholds and realistic noise.
"""

import numpy as np
import pandas as pd
import os

np.random.seed(42)

# WHO-based parameter ranges
PARAMS = {
    "ph":              {"safe": (6.5, 8.5),   "unsafe_low": (3.0, 6.0),   "unsafe_high": (9.0, 12.0), "unit": "pH"},
    "hardness":        {"safe": (50, 300),     "unsafe_low": (10, 40),     "unsafe_high": (350, 600),   "unit": "mg/L"},
    "solids":          {"safe": (500, 30000),  "unsafe_low": (100, 400),   "unsafe_high": (35000, 60000), "unit": "ppm"},
    "chloramines":     {"safe": (1.0, 4.0),    "unsafe_low": (0.0, 0.5),   "unsafe_high": (6.0, 12.0),  "unit": "mg/L"},
    "sulfate":         {"safe": (100, 250),    "unsafe_low": (20, 80),     "unsafe_high": (300, 500),   "unit": "mg/L"},
    "conductivity":    {"safe": (200, 600),    "unsafe_low": (50, 150),    "unsafe_high": (700, 1200),  "unit": "μS/cm"},
    "organic_carbon":  {"safe": (2.0, 15.0),   "unsafe_low": (0.5, 1.5),   "unsafe_high": (18.0, 30.0), "unit": "mg/L"},
    "trihalomethanes": {"safe": (10.0, 80.0),  "unsafe_low": (0.0, 5.0),   "unsafe_high": (90.0, 150.0),"unit": "μg/L"},
    "turbidity":       {"safe": (1.0, 4.0),    "unsafe_low": (0.1, 0.8),   "unsafe_high": (5.0, 10.0), "unit": "NTU"},
}

def generate_safe_sample():
    """Generate a water sample within WHO safe ranges."""
    sample = {}
    for param, ranges in PARAMS.items():
        low, high = ranges["safe"]
        sample[param] = round(np.random.uniform(low, high), 4)
    return sample

def generate_unsafe_sample():
    """Generate a water sample with 1-4 parameters outside safe ranges."""
    sample = generate_safe_sample()
    n_violations = np.random.choice([1, 2, 3, 4], p=[0.4, 0.3, 0.2, 0.1])
    violating_params = np.random.choice(list(PARAMS.keys()), size=n_violations, replace=False)
    
    for param in violating_params:
        ranges = PARAMS[param]
        if np.random.random() < 0.5:
            low, high = ranges["unsafe_low"]
        else:
            low, high = ranges["unsafe_high"]
        sample[param] = round(np.random.uniform(low, high), 4)
    
    return sample

def generate_borderline_sample():
    """Generate a sample near WHO threshold boundaries."""
    sample = {}
    for param, ranges in PARAMS.items():
        safe_low, safe_high = ranges["safe"]
        margin = (safe_high - safe_low) * 0.1
        if np.random.random() < 0.5:
            sample[param] = round(np.random.uniform(safe_low - margin, safe_low + margin), 4)
        else:
            sample[param] = round(np.random.uniform(safe_high - margin, safe_high + margin), 4)
    return sample

def determine_potability(sample):
    """Rule-based potability with realistic noise."""
    violations = 0
    if not (6.5 <= sample["ph"] <= 8.5):
        violations += 1
    if sample["hardness"] > 300:
        violations += 1
    if sample["solids"] > 35000:
        violations += 1
    if not (1.0 <= sample["chloramines"] <= 4.0):
        violations += 1
    if sample["sulfate"] > 250:
        violations += 1
    if sample["conductivity"] > 600:
        violations += 1
    if sample["organic_carbon"] > 15.0:
        violations += 1
    if sample["trihalomethanes"] > 80.0:
        violations += 1
    if sample["turbidity"] > 4.0:
        violations += 1
    
    if violations == 0:
        return 1  # Safe
    elif violations >= 2:
        return 0  # Unsafe
    else:
        # Single violation — 30% chance still considered potable (noise)
        return 1 if np.random.random() < 0.3 else 0

def generate_dataset(n_samples=3200):
    """Generate the full dataset."""
    samples = []
    
    # 45% safe, 40% unsafe, 15% borderline
    n_safe = int(n_samples * 0.45)
    n_unsafe = int(n_samples * 0.40)
    n_borderline = n_samples - n_safe - n_unsafe
    
    print(f"Generating {n_safe} safe + {n_unsafe} unsafe + {n_borderline} borderline samples...")
    
    for _ in range(n_safe):
        s = generate_safe_sample()
        s["potability"] = determine_potability(s)
        samples.append(s)
    
    for _ in range(n_unsafe):
        s = generate_unsafe_sample()
        s["potability"] = determine_potability(s)
        samples.append(s)
    
    for _ in range(n_borderline):
        s = generate_borderline_sample()
        s["potability"] = determine_potability(s)
        samples.append(s)
    
    df = pd.DataFrame(samples)
    df = df.sample(frac=1, random_state=42).reset_index(drop=True)  # Shuffle
    
    output_path = os.path.join(os.path.dirname(__file__), "water_quality.csv")
    df.to_csv(output_path, index=False)
    
    safe_count = df["potability"].sum()
    unsafe_count = len(df) - safe_count
    print(f"\n✅ Dataset generated: {output_path}")
    print(f"   Total samples : {len(df)}")
    print(f"   Safe (1)      : {safe_count} ({safe_count/len(df)*100:.1f}%)")
    print(f"   Unsafe (0)    : {unsafe_count} ({unsafe_count/len(df)*100:.1f}%)")
    
    return df

if __name__ == "__main__":
    generate_dataset()
