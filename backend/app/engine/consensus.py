"""
SafeWater AI — Dual-Engine Consensus System
Reconciles ML predictions with WHO rule-based validation.
Safety-first: when engines disagree, the stricter verdict wins.
"""

from app.models.ml_model import predict as ml_predict
from app.models.who_rules import validate as who_validate


def generate_recommendations(who_result: dict) -> list:
    """Generate actionable recommendations based on violations."""
    recommendations = []
    violations = who_result.get("violations", [])
    
    if not violations:
        recommendations.append("Water appears safe for consumption based on all tested parameters.")
        recommendations.append("Continue regular monitoring to ensure sustained quality.")
        return recommendations
    
    # General warning
    if len(violations) >= 3:
        recommendations.append("⚠️ CRITICAL: Multiple parameters exceed safe limits. Do NOT consume this water without professional treatment.")
    elif len(violations) >= 1:
        recommendations.append("⚠️ Water requires treatment before consumption.")
    
    # Specific recommendations per violation
    for v in violations:
        param = v["parameter"]
        direction = v["direction"]
        
        if param == "ph":
            if direction == "low":
                recommendations.append("pH is too acidic — neutralization with lime or soda ash recommended.")
            else:
                recommendations.append("pH is too alkaline — acid treatment or blending with lower pH source recommended.")
        
        elif param == "turbidity":
            recommendations.append("High turbidity detected — filtration (sand/membrane) required before disinfection.")
        
        elif param == "chloramines":
            if direction == "low":
                recommendations.append("Chloramine levels insufficient — water has not been properly disinfected. Chlorination required.")
            else:
                recommendations.append("Excess chloramines — activated carbon filtration or UV treatment recommended.")
        
        elif param == "trihalomethanes":
            recommendations.append("Elevated THMs (disinfection byproducts) — indicates over-chlorination of organic-rich water. Activated carbon treatment needed.")
        
        elif param == "organic_carbon":
            recommendations.append("High organic carbon — pre-treatment with coagulation/flocculation before disinfection to prevent THM formation.")
        
        elif param == "sulfate":
            recommendations.append("Sulfate exceeds safe limits — reverse osmosis or ion exchange treatment recommended.")
        
        elif param == "hardness":
            if direction == "high":
                recommendations.append("Water is excessively hard — water softening or reverse osmosis recommended.")
            else:
                recommendations.append("Water is very soft — may need mineral supplementation.")
        
        elif param == "solids":
            recommendations.append("Total dissolved solids too high — reverse osmosis filtration recommended.")
        
        elif param == "conductivity":
            if direction == "high":
                recommendations.append("High conductivity indicates elevated dissolved ions — further testing for specific contaminants recommended.")
    
    return recommendations


def analyze(params: dict) -> dict:
    """
    Run dual-engine analysis and consensus.
    
    Args:
        params: dict with 9 water quality parameters
    
    Returns:
        Complete analysis result with:
            - final_verdict: "Safe" or "Unsafe"
            - confidence: float 0-1
            - consensus: "agree" or "disagree"
            - ml_result: full ML prediction result
            - who_result: full WHO validation result
            - parameter_breakdown: merged per-parameter analysis
            - recommendations: actionable advice list
            - risk_level: "low", "medium", "high", "critical"
    """
    # Run both engines
    ml_result = ml_predict(params)
    who_result = who_validate(params)
    
    ml_verdict = ml_result["label"]
    who_verdict = who_result["verdict"]
    
    # Consensus logic
    if ml_verdict == who_verdict:
        consensus = "agree"
        final_verdict = ml_verdict
        # Boost confidence when both agree
        confidence = min(ml_result["confidence"] * 1.1, 0.99)
        consensus_note = f"Both ML model and WHO rules agree: water is {final_verdict.lower()}."
    else:
        consensus = "disagree"
        # Safety-first: always pick the stricter (Unsafe) verdict
        final_verdict = "Unsafe"
        confidence = max(ml_result["confidence"], who_result["compliance_score"])
        
        if ml_verdict == "Safe" and who_verdict == "Unsafe":
            consensus_note = (
                f"ML model predicts Safe ({ml_result['confidence']*100:.0f}% confidence), "
                f"but WHO validation found {who_result['total_violations']} parameter violation(s). "
                "Safety-first override: marked as Unsafe."
            )
        else:
            consensus_note = (
                f"WHO rules indicate all parameters within limits, "
                f"but ML model predicts Unsafe ({ml_result['probabilities']['unsafe']*100:.0f}% probability). "
                "Pattern-based risk detected — marked as Unsafe for caution."
            )
    
    # Risk level
    violations = who_result["total_violations"]
    if final_verdict == "Safe":
        risk_level = "low"
    elif violations <= 1:
        risk_level = "medium"
    elif violations <= 3:
        risk_level = "high"
    else:
        risk_level = "critical"
    
    # Merge parameter breakdown
    parameter_breakdown = {}
    for param_key, who_param in who_result["parameter_results"].items():
        breakdown = {**who_param}
        if param_key in ml_result.get("feature_importances", {}):
            breakdown["ml_importance"] = ml_result["feature_importances"][param_key]
        parameter_breakdown[param_key] = breakdown
    
    # Generate recommendations
    recommendations = generate_recommendations(who_result)
    
    return {
        "final_verdict": final_verdict,
        "confidence": round(confidence, 4),
        "consensus": consensus,
        "consensus_note": consensus_note,
        "risk_level": risk_level,
        "ml_result": ml_result,
        "who_result": {
            "verdict": who_result["verdict"],
            "total_violations": who_result["total_violations"],
            "compliance_score": who_result["compliance_score"],
            "passed_parameters": who_result["passed_parameters"],
            "total_parameters": who_result["total_parameters"],
            "violations": who_result["violations"]
        },
        "parameter_breakdown": parameter_breakdown,
        "recommendations": recommendations,
        "input_params": params
    }
