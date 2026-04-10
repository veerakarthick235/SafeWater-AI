"""
SafeWater AI — WHO Rule-Based Validation Engine
Checks water parameters against WHO Guidelines for Drinking-Water Quality (4th Ed).
"""

# WHO Drinking Water Quality Thresholds
WHO_THRESHOLDS = {
    "ph": {
        "min": 6.5,
        "max": 8.5,
        "unit": "pH",
        "name": "pH Level",
        "description": "Measure of acidity/alkalinity. WHO recommends 6.5–8.5 for drinking water.",
        "risk_low": "Corrosive to pipes, may leach metals like lead and copper.",
        "risk_high": "Bitter taste, reduced disinfection effectiveness."
    },
    "hardness": {
        "min": 50,
        "max": 300,
        "unit": "mg/L",
        "name": "Hardness (CaCO₃)",
        "description": "Calcium and magnesium concentration. Affects taste and pipe scaling.",
        "risk_low": "Soft water may be corrosive and lack essential minerals.",
        "risk_high": "Scale buildup, poor taste, potential cardiovascular effects."
    },
    "solids": {
        "min": 500,
        "max": 35000,
        "unit": "ppm",
        "name": "Total Dissolved Solids",
        "description": "Total concentration of dissolved substances including minerals and salts.",
        "risk_low": "May indicate insufficient mineral content.",
        "risk_high": "Unpalatable taste, potential kidney and digestive issues."
    },
    "chloramines": {
        "min": 1.0,
        "max": 4.0,
        "unit": "mg/L",
        "name": "Chloramines",
        "description": "Disinfectant used in water treatment. Must be within safe range.",
        "risk_low": "Insufficient disinfection — microbial contamination risk.",
        "risk_high": "Respiratory irritation, potential organ damage with prolonged exposure."
    },
    "sulfate": {
        "min": 20,
        "max": 250,
        "unit": "mg/L",
        "name": "Sulfate (SO₄²⁻)",
        "description": "Naturally occurring mineral. High levels cause laxative effects.",
        "risk_low": "Generally not a concern at low levels.",
        "risk_high": "Laxative effects, bitter taste, potential dehydration."
    },
    "conductivity": {
        "min": 100,
        "max": 600,
        "unit": "μS/cm",
        "name": "Electrical Conductivity",
        "description": "Indicates total ionized substances in water. Proxy for purity.",
        "risk_low": "Very pure water — may indicate lack of essential minerals.",
        "risk_high": "High dissolved ion concentration, possible contamination."
    },
    "organic_carbon": {
        "min": 1.0,
        "max": 15.0,
        "unit": "mg/L",
        "name": "Total Organic Carbon",
        "description": "Organic matter concentration. Indicator of natural or pollutant organics.",
        "risk_low": "Generally not a concern.",
        "risk_high": "Potential carcinogenic disinfection byproducts when chlorinated."
    },
    "trihalomethanes": {
        "min": 0.0,
        "max": 80.0,
        "unit": "μg/L",
        "name": "Trihalomethanes (THMs)",
        "description": "Disinfection byproducts. Formed when chlorine reacts with organic matter.",
        "risk_low": "Not a concern at low levels.",
        "risk_high": "Increased cancer risk, liver and kidney damage with chronic exposure."
    },
    "turbidity": {
        "min": 0.0,
        "max": 4.0,
        "unit": "NTU",
        "name": "Turbidity",
        "description": "Water clarity. High turbidity may harbor pathogens.",
        "risk_low": "Not a concern — clear water.",
        "risk_high": "May shield pathogens from disinfection, aesthetic issues."
    }
}


def validate(params: dict) -> dict:
    """
    Validate water parameters against WHO thresholds.
    
    Args:
        params: dict with keys matching WHO_THRESHOLDS keys
    
    Returns:
        dict with:
            - verdict: "Safe" or "Unsafe"
            - violations: list of violation details
            - parameter_results: dict of per-parameter pass/fail/details
            - total_violations: int
            - compliance_score: float 0-1 (percentage of params within range)
    """
    violations = []
    parameter_results = {}
    total_params = len(WHO_THRESHOLDS)
    passed = 0
    
    for param_key, threshold in WHO_THRESHOLDS.items():
        value = params.get(param_key)
        
        if value is None:
            parameter_results[param_key] = {
                "status": "missing",
                "name": threshold["name"],
                "message": "Parameter not provided"
            }
            continue
        
        min_val = threshold["min"]
        max_val = threshold["max"]
        is_safe = min_val <= value <= max_val
        
        # Calculate how far out of range (deviation percentage)
        if is_safe:
            deviation = 0.0
            range_position = (value - min_val) / (max_val - min_val) if max_val != min_val else 0.5
        elif value < min_val:
            deviation = ((min_val - value) / min_val * 100) if min_val != 0 else abs(value) * 100
            range_position = 0.0
        else:
            deviation = ((value - max_val) / max_val * 100) if max_val != 0 else abs(value) * 100
            range_position = 1.0
        
        result = {
            "status": "pass" if is_safe else "fail",
            "name": threshold["name"],
            "value": value,
            "unit": threshold["unit"],
            "who_min": min_val,
            "who_max": max_val,
            "is_safe": is_safe,
            "deviation_pct": round(deviation, 2),
            "range_position": round(range_position, 4),
            "description": threshold["description"]
        }
        
        if is_safe:
            result["message"] = f"Within WHO limits ({min_val}–{max_val} {threshold['unit']})"
            passed += 1
        else:
            if value < min_val:
                result["message"] = f"Below WHO minimum ({min_val} {threshold['unit']})"
                result["risk"] = threshold["risk_low"]
                result["direction"] = "low"
            else:
                result["message"] = f"Exceeds WHO maximum ({max_val} {threshold['unit']})"
                result["risk"] = threshold["risk_high"]
                result["direction"] = "high"
            
            violations.append({
                "parameter": param_key,
                "name": threshold["name"],
                "value": value,
                "limit": max_val if value > max_val else min_val,
                "direction": "high" if value > max_val else "low",
                "deviation_pct": round(deviation, 2),
                "risk": result.get("risk", ""),
                "unit": threshold["unit"]
            })
        
        parameter_results[param_key] = result
    
    compliance_score = passed / total_params if total_params > 0 else 0.0
    verdict = "Safe" if len(violations) == 0 else "Unsafe"
    
    return {
        "verdict": verdict,
        "violations": violations,
        "parameter_results": parameter_results,
        "total_violations": len(violations),
        "total_parameters": total_params,
        "passed_parameters": passed,
        "compliance_score": round(compliance_score, 4)
    }


def get_thresholds() -> dict:
    """Return all WHO thresholds for frontend display."""
    return WHO_THRESHOLDS
