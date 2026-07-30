"""
Conversation Extractor Agent
Extracts structured patient information from raw doctor-patient transcripts.
Uses LLM if available, falls back to keyword extraction.
"""
import os
import re


def conversation_extractor_agent(state: dict) -> dict:
    """
    Takes a raw_transcript and extracts:
    - symptoms, age, gender, medicalHistory, currentMedications, urgency
    """
    transcript = state.get("raw_transcript", "")

    if not transcript:
        state["extracted_info"] = {}
        return state

    # Try LLM extraction first
    try:
        extracted = _llm_extract(transcript)
    except Exception:
        extracted = _keyword_extract(transcript)

    state.update(extracted)
    state["extracted_info"] = extracted
    return state


def _llm_extract(transcript: str) -> dict:
    """Use OpenRouter LLM to extract structured information."""
    from backend.utils.openai_client import get_client
    client = get_client()

    prompt = f"""Extract the following from this doctor-patient conversation transcript. 
Return ONLY a JSON object with these fields:
- symptoms: string (comma-separated list of symptoms mentioned)
- age: number or null
- gender: string (Male/Female/Other) or null  
- medicalHistory: string (past conditions, surgeries, family history) or null
- currentMedications: string (medications patient is currently taking) or null
- urgency: string (Emergency/High/Medium/Low) based on severity

Transcript:
{transcript[:3000]}

Return valid JSON only."""

    response = client.chat.completions.create(
        model=os.getenv("LLM_MODEL", "openai/gpt-4o-mini"),
        messages=[{"role": "user", "content": prompt}],
        temperature=0.1
    )

    import json
    content = response.choices[0].message.content.strip()
    # Strip markdown code blocks if present
    content = re.sub(r"```(?:json)?", "", content).strip()
    data = json.loads(content)
    return {
        "symptoms": data.get("symptoms", ""),
        "age": data.get("age"),
        "gender": data.get("gender"),
        "medicalHistory": data.get("medicalHistory"),
        "currentMedications": data.get("currentMedications"),
        "urgency": data.get("urgency", "Medium"),
    }


def _keyword_extract(transcript: str) -> dict:
    """Fallback: basic keyword-based extraction."""
    text = transcript.lower()

    # Age extraction
    age = None
    age_match = re.search(r"\b(\d{1,3})\s*(?:year[s]?|yr[s]?|y\.?o\.?)\s*(?:old)?\b", text)
    if age_match:
        age = int(age_match.group(1))

    # Gender extraction
    gender = None
    if any(w in text for w in ["he is", "his ", "male", "boy", "man", "gentleman", "sir"]):
        gender = "Male"
    elif any(w in text for w in ["she is", "her ", "female", "girl", "woman", "lady", "madam"]):
        gender = "Female"

    # Common symptoms
    symptom_keywords = [
        "headache", "fever", "cough", "cold", "nausea", "vomiting", "diarrhea",
        "constipation", "chest pain", "breathlessness", "shortness of breath",
        "fatigue", "weakness", "dizziness", "back pain", "joint pain", "rash",
        "swelling", "weight loss", "abdominal pain", "stomach pain", "sore throat",
        "runny nose", "body ache", "chills", "sweating", "insomnia", "anxiety"
    ]
    found_symptoms = [s for s in symptom_keywords if s in text]
    symptoms_str = ", ".join(found_symptoms) if found_symptoms else "symptoms mentioned in transcript"

    # Urgency
    urgency = "Medium"
    if any(w in text for w in ["emergency", "severe", "critical", "collapse", "unconscious", "heart attack", "stroke"]):
        urgency = "Emergency"
    elif any(w in text for w in ["high fever", "breathing", "very bad", "worsening"]):
        urgency = "High"
    elif any(w in text for w in ["mild", "slight", "little"]):
        urgency = "Low"

    # Medications
    med_match = re.search(r"(?:taking|on|prescribed?)\s+([a-zA-Z\s,]+(?:mg|ml|tablet|capsule|syrup)[a-zA-Z\s,]*)", text)
    medications = med_match.group(1).strip() if med_match else None

    # Medical history
    history_keywords = ["diabetes", "hypertension", "asthma", "cancer", "thyroid", "heart disease", "kidney", "liver"]
    found_history = [h for h in history_keywords if h in text]
    medical_history = ", ".join(found_history) if found_history else None

    return {
        "symptoms": symptoms_str,
        "age": age,
        "gender": gender,
        "medicalHistory": medical_history,
        "currentMedications": medications,
        "urgency": urgency,
    }
