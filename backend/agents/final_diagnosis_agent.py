"""
Final Diagnosis Agent
Produces a final consolidated diagnosis by synthesizing outputs from all
preceding agents: symptom_analyzer, report_reader, literature_agent,
case_matcher, treatment_agent, and summarizer_agent.
"""
import os
import re
import json


def final_diagnosis_agent(state: dict) -> dict:
    """
    Synthesizes upstream agent outputs into a final_diagnosis dict.
    Attempts LLM-based synthesis first; falls back to a heuristic aggregation.
    """
    symptoms = state.get("symptoms", "")
    age = state.get("age")
    gender = state.get("gender")

    # Pull outputs from upstream agents
    symptom_analysis = state.get("symptom_analysis", {}) or {}
    report_extracted = state.get("report_extracted", {}) or {}
    summary_data = state.get("summary", {}) or {}
    treatment_data = state.get("treatment", {}) or {}
    case_matcher_data = state.get("case_matcher", {}) or {}

    try:
        final = _llm_final_diagnosis(
            state, symptom_analysis, report_extracted, summary_data,
            treatment_data, case_matcher_data
        )
    except Exception as e:
        print(f"⚠️  Final Diagnosis LLM failed ({e}), using heuristic fallback.")
        final = _heuristic_final_diagnosis(
            symptoms, age, gender,
            symptom_analysis, report_extracted, summary_data,
            treatment_data, case_matcher_data
        )

    state["final_diagnosis"] = final
    return state


def _llm_final_diagnosis(
    state: dict,
    symptom_analysis: dict,
    report_extracted: dict,
    summary_data: dict,
    treatment_data: dict,
    case_matcher_data: dict,
) -> dict:
    """Use LLM to synthesize a final diagnosis from all agent outputs."""
    try:
        from backend.utils.openai_client import get_client
    except ImportError:
        from utils.openai_client import get_client
    client = get_client()

    symptoms = state.get("symptoms", "")
    age = state.get("age", "unknown")
    gender = state.get("gender", "unknown")
    medical_history = state.get("medicalHistory", "none")
    medications = state.get("currentMedications", "none")

    # Build compact context snippets
    top_diffs = symptom_analysis.get("top_differentials", [])[:3]
    lab_values = report_extracted.get("lab_values", [])[:5]
    clinical_summary = summary_data.get("clinical_summary", "")
    recommendations = summary_data.get("recommendations", [])[:3]
    treatments = treatment_data.get("treatments", [])[:3]
    matched_cases = case_matcher_data.get("matched_cases", [])[:2]

    prompt = f"""You are a senior physician synthesizing a FINAL DIAGNOSIS from multi-agent AI outputs.

Patient: {age} year old {gender}
Symptoms: {symptoms}
Medical History: {medical_history}
Current Medications: {medications}

Top Differential Diagnoses (from Symptom Analyzer):
{json.dumps(top_diffs, indent=2)[:800]}

Lab Report Findings:
{json.dumps(lab_values, indent=2)[:500]}

Clinical Summary (from Summarizer):
{clinical_summary[:600]}

Treatment Options:
{json.dumps(treatments, indent=2)[:400]}

Matched Cases:
{json.dumps(matched_cases, indent=2)[:300]}

Based on ALL of the above, produce a final consolidated diagnosis. Return STRICT JSON ONLY:
{{
  "primary_diagnosis": "(most likely condition name)",
  "confidence": (0-100 integer),
  "supporting_evidence": ["evidence1", "evidence2", "evidence3"],
  "differential_diagnoses": ["alt1", "alt2"],
  "possible_conditions": [
    {{"name": "Condition A", "confidence": 85, "reason": "short rationale"}},
    {{"name": "Condition B", "confidence": 42, "reason": "short rationale"}}
  ],
  "icd_codes": ["ICD-10 code"],
  "recommended_treatment": "(brief treatment plan)",
  "follow_up": "(follow-up recommendations)",
  "risk_level": "Low/Medium/High/Critical",
  "notes": "(any important clinical notes)"
}}

Return valid JSON only. No markdown."""

    response = client.chat.completions.create(
        model=os.getenv("LLM_MODEL", "openai/gpt-4o-mini"),
        messages=[{"role": "user", "content": prompt}],
        temperature=0.15
    )

    content = response.choices[0].message.content.strip()
    content = re.sub(r"```(?:json)?", "", content).strip()
    content = content.rstrip("`").strip()
    return json.loads(content)


def _heuristic_final_diagnosis(
    symptoms: str,
    age,
    gender,
    symptom_analysis: dict,
    report_extracted: dict,
    summary_data: dict,
    treatment_data: dict,
    case_matcher_data: dict,
) -> dict:
    """Fallback: aggregate available data into a structured response without LLM."""
    # Try to pull primary diagnosis from symptom analysis
    top_diffs = symptom_analysis.get("top_differentials", [])
    if top_diffs and isinstance(top_diffs, list) and len(top_diffs) > 0:
        primary = top_diffs[0].get("name", "Clinical evaluation required")
        top_conf = 72
    else:
        clinical_summary = summary_data.get("clinical_summary", "")
        primary = clinical_summary[:80] if clinical_summary else "Clinical evaluation required"
        top_conf = 60

    # Lab value evidence
    lab_values = report_extracted.get("lab_values", [])
    lab_evidence = []
    for v in lab_values[:3]:
        if isinstance(v, dict):
            lab_evidence.append(f"{v.get('name', 'Lab value')}: {v.get('value', '')} {v.get('unit', '')}".strip())

    # Build possible conditions from differentials
    possible_conditions = []
    for i, diff in enumerate(top_diffs[:4]):
        if isinstance(diff, dict):
            possible_conditions.append({
                "name": diff.get("name", f"Condition {i+1}"),
                "confidence": max(10, top_conf - i * 15),
                "reason": diff.get("rationale", diff.get("reason", "Based on symptom profile"))
            })

    # Treatment plan
    treatments = treatment_data.get("treatments", [])
    treatment_plan = ""
    if treatments and isinstance(treatments, list):
        names = [t.get("name", "") for t in treatments[:3] if isinstance(t, dict) and t.get("name")]
        if names:
            treatment_plan = f"Consider: {', '.join(names)}"

    # Recommendations from summarizer
    recs = summary_data.get("recommendations", [])
    rec_texts = []
    for r in recs[:3]:
        if isinstance(r, dict):
            rec_texts.append(r.get("content", ""))
        elif isinstance(r, str):
            rec_texts.append(r)

    supporting_evidence = []
    if symptoms:
        supporting_evidence.append(f"Presenting symptoms: {symptoms[:100]}")
    supporting_evidence.extend(lab_evidence)
    if rec_texts:
        supporting_evidence.append(f"Clinical recommendation: {rec_texts[0]}")

    return {
        "primary_diagnosis": primary,
        "confidence": top_conf,
        "supporting_evidence": supporting_evidence or ["Clinical data under review"],
        "differential_diagnoses": [d.get("name", "") for d in top_diffs[1:3] if isinstance(d, dict)],
        "possible_conditions": possible_conditions,
        "icd_codes": [d.get("icd10cm_code", d.get("icd_code", "")) for d in top_diffs[:2] if isinstance(d, dict) and d.get("icd10cm_code", d.get("icd_code"))],
        "recommended_treatment": treatment_plan or "As per clinical assessment",
        "follow_up": "Schedule follow-up in 1 week",
        "risk_level": symptom_analysis.get("risk_level", "Medium"),
        "notes": summary_data.get("patient_summary", "Final diagnosis synthesized from available clinical data.")
    }
