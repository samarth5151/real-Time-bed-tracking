"""
conversation_processor.py
Gemini AI pipeline:
1. Detect languages (multilingual + code-switching)
2. Assign speaker roles (Doctor / Patient / Attendant)
3. Extract medical data from transcript
4. Generate patient summary in their language

Also provides legacy compatibility functions for existing endpoints.
"""

import os
import re
import json
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()

SUPPORTED_LANGUAGES = {
    "hi": "Hindi", "mr": "Marathi", "gu": "Gujarati",
    "ta": "Tamil", "te": "Telugu", "kn": "Kannada",
    "bn": "Bengali", "pa": "Punjabi", "ur": "Urdu",
    "ml": "Malayalam", "en": "English", "fr": "French",
    "de": "German", "es": "Spanish", "ar": "Arabic",
}


def _get_model():
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY missing in .env")
    genai.configure(api_key=api_key)
    return genai.GenerativeModel("gemini-2.0-flash")


def process_transcript_with_gemini(transcript: str, tokens: list = []) -> dict:
    """
    Master function. Takes raw transcript text + optional Soniox tokens.
    Returns full structured result including speaker-diarized segments.
    """
    if not transcript or not transcript.strip():
        return _empty_result()

    try:
        model = _get_model()
    except Exception as e:
        print(f"⚠️ Gemini init failed: {e}")
        return _fallback_extraction(transcript)

    # Build token timeline string if tokens provided
    token_context = ""
    if tokens:
        token_lines = []
        for t in tokens[:200]:  # Limit to first 200 tokens
            start_sec = t.get("start_ms", 0) / 1000
            lang = t.get("language", "en")
            token_lines.append(f"[{start_sec:.1f}s|{lang}] {t.get('text', '')}")
        token_context = "\n".join(token_lines)

    prompt = f"""You are an expert clinical AI assistant specialized in analyzing medical consultations in Indian languages (Marathi, Hindi, English and mixed).

CRITICAL TASK: The transcript below is from a speech-to-text engine. It may be in Marathi, Hindi, English, or mixed. You MUST:

1. UNDERSTAND the transcript even if it is ENTIRELY in Marathi or Hindi
2. EXTRACT all symptoms, medicines, instructions mentioned
3. TRANSLATE everything to English while preserving original text
4. Split into speaker turns if multiple speakers are present

═══ MARATHI/HINDI MEDICAL VOCABULARY (use this to identify symptoms & medicines) ═══

SYMPTOMS in Marathi/Hindi → English:
- ताप / बुखार → Fever
- सर्दी / जुकाम → Cold / Common cold
- खोकला / खांसी → Cough
- डोकेदुखी / सर दर्द → Headache
- पोटदुखी / पेट दर्द → Stomach pain
- अंगदुखी / बदन दर्द → Body pain
- उलटी / उल्टी → Vomiting
- जुलाब / दस्त → Diarrhea / Loose motions
- छातीत दुखणे → Chest pain
- श्वास घेण्यास त्रास → Breathing difficulty
- थकवा / थकान → Fatigue
- चक्कर / चक्कर आना → Dizziness
- घसा दुखणे / गले में दर्द → Sore throat
- त्रास → Problem / Discomfort

MEDICINES in Marathi/Hindi → English:
- पॅरासिटामॉल / पॅरिसिटर → Paracetamol
- गोळ्या / गोलियां → Tablets/Pills
- औषध / दवाई → Medicine
- सिरप → Syrup
- लस / टीका → Vaccine
- मलम → Ointment

═══ STEP 1: HOW TO FIND TURN BOUNDARIES ═══

The text is a continuous stream. You MUST identify where one person stops talking and another starts:

A) QUESTION → ANSWER pattern:
   "how are you feeling today I have been having fever for 3 days"
   → Doctor: "How are you feeling today?"
   → Patient: "I have been having fever for 3 days."

B) TOPIC SHIFT:
   "take this medicine twice daily okay doctor thank you"
   → Doctor: "Take this medicine twice daily."
   → Patient: "Okay doctor, thank you."

C) GREETING → RESPONSE:
   "good morning please sit down thank you doctor"
   → Doctor: "Good morning, please sit down."
   → Patient: "Thank you, doctor."

D) INSTRUCTION → ACKNOWLEDGMENT:
   "you need a blood test done we'll do the CBC okay I will get it done"
   → Doctor: "You need a blood test done. We'll do the CBC."
   → Patient: "Okay, I will get it done."

E) QUESTION WORDS signal Doctor's turn: "what", "when", "how long", "any", "do you have", "kab se", "kya", "kaisa"
F) SYMPTOM DESCRIPTIONS signal Patient's turn: "I have", "mujhe", "mala", "it hurts", "pain", "dard", "since X days"

═══ STEP 2: HOW TO ASSIGN SPEAKERS ═══

DOCTOR says things like:
- Greetings/welcomes ("Good morning", "Please come in", "Sit down")
- Diagnostic questions ("What brings you here?", "How long?", "Any allergies?", "Kab se hai?")
- Physical examination comments ("Let me check", "Your BP is", "I can see swelling")
- Diagnoses ("It looks like", "You have", "This is a case of")
- Prescriptions ("Take this medicine", "I'm prescribing", "Ye dawai leni hai")
- Instructions ("Drink plenty of water", "Rest for 2 days", "Come back next week")
- Test orders ("Get a blood test", "We need an X-ray", "CBC karwao")
- Reassurance ("Don't worry", "It's not serious", "You'll be fine")

PATIENT says things like:
- Symptom descriptions ("I have fever", "Mujhe dard hai", "Body ache", "Headache since 3 days")
- Answers to questions ("Yes", "No", "Since Monday", "2 days", "Haan", "Nahi")
- Pain/discomfort expressions ("It hurts here", "Very painful", "Bahut dard")
- History ("I had this before", "My mother has diabetes", "Pehle bhi hua tha")
- Concerns ("Is it serious?", "Will I be okay?", "Kya serious hai?")
- Acknowledgments ("Okay doctor", "Thank you", "Ji doctor", "Theek hai")

ATTENDANT (family member/nurse) says things like:
- Speaking on behalf ("He/She has been having", "Inko kal se", "Unhe")
- Providing history ("His mother had", "She doesn't eat properly")
- Asking questions on behalf ("Will he need surgery?", "Kitne din lagenge?")

═══ STEP 3: IMPORTANT RULES ═══

- A typical consultation ALTERNATES: Doctor → Patient → Doctor → Patient...
- Doctor usually starts the conversation (greeting/asking chief complaint)
- Create AT LEAST 6-10 speaker turns for a normal consultation, more for longer ones
- Each turn should be 1-3 sentences (one person speaking before the other responds)
- NEVER put the entire transcript as one single segment
- If unsure, use the alternating pattern: odd segments = Doctor, even = Patient
- Fix grammar and add punctuation to make each segment readable

{"TOKEN TIMELINE (with language hints):" if token_context else ""}
{token_context if token_context else ""}

═══ RAW TRANSCRIPT TO DIARIZE ═══
\"\"\"
{transcript[:8000]}
\"\"\"

═══ OUTPUT FORMAT ═══

Return ONLY a valid JSON object with this EXACT structure:

{{
  "session_info": {{
    "primary_language": "dominant language name",
    "primary_language_code": "ISO code e.g. en/hi/mr",
    "all_languages_detected": ["English", "Hindi", "Marathi"],
    "has_code_switching": true,
    "code_switching_examples": ["example mixed sentence 1"]
  }},

  "speaker_segments": [
    {{
      "id": 1,
      "speaker": "Doctor",
      "original_text": "Good morning! Please sit down. What brings you here today?",
      "english_text": "Good morning! Please sit down. What brings you here today?",
      "language": "English",
      "language_code": "en",
      "is_code_switched": false,
      "timestamp_hint": "early"
    }},
    {{
      "id": 2,
      "speaker": "Patient",
      "original_text": "Doctor, mujhe 3 din se fever aa raha hai aur body pain bhi hai.",
      "english_text": "Doctor, I have been having fever for 3 days and body pain too.",
      "language": "Hindi",
      "language_code": "hi",
      "is_code_switched": true,
      "timestamp_hint": "early"
    }}
  ],

  "transcripts": {{
    "original": "full original transcript preserving all languages",
    "english": "Doctor: Good morning! What brings you here?\\nPatient: I have been having fever for 3 days...",
    "speaker_labeled": "Doctor: Good morning!...\\nPatient: Mujhe 3 din se fever..."
  }},

  "medical_highlights": {{
    "chief_complaint": "main reason for visit",
    "symptoms": ["fever", "body pain"],
    "symptom_duration": "3 days",
    "vitals_mentioned": {{
      "temperature": "", "blood_pressure": "", "pulse": "",
      "oxygen_saturation": "", "weight": "", "height": ""
    }},
    "allergies_mentioned": [],
    "current_medications": [],
    "doctor_observations": [],
    "tests_ordered": [
      {{"test_name": "", "test_type": "blood/xray/mri/scan/urine/ecg/sonography", "instructions": ""}}
    ],
    "diagnosis_mentioned": "",
    "medications_prescribed": [
      {{"name": "", "dosage": "", "frequency": "", "duration": "", "timing": "before/after food"}}
    ],
    "doctor_instructions": [],
    "follow_up": {{"required": false, "date": "", "notes": ""}},
    "key_highlights": ["list of 5 most important clinical points"],
    "patient_summary": "Simple 3-4 sentence summary for patient to understand"
  }},

  "extracted_info": {{
    "symptoms": "fever, body pain",
    "age": null,
    "gender": null,
    "medicalHistory": null,
    "currentMedications": null,
    "urgency": "Medium"
  }},

  "patient_summary": {{
    "english": "plain English summary for patient",
    "hindi": "same summary in Hindi",
    "marathi": "same summary in Marathi"
  }},

  "speaker_stats": {{
    "doctor_turns": 5,
    "patient_turns": 5,
    "attendant_turns": 0,
    "total_turns": 10
  }}
}}

CRITICAL RULES:
- Return ONLY valid JSON. No markdown fences. No extra text before or after the JSON.
- You MUST split the transcript into MULTIPLE speaker_segments (minimum 4-6 turns).
- NEVER return just 1 or 2 segments for the entire conversation.
- The speaker_segments MUST cover ALL the text in the transcript. Do not skip any part.
- Fix grammar, add punctuation, and capitalize properly in each segment.
- For code-switching: translate accurately even when languages mix mid-sentence.
- Empty fields: use "" for strings, [] for arrays, null for unknown values.
"""

    try:
        response = model.generate_content(prompt)
        response_text = response.text.strip()

        # Strip markdown if present
        if response_text.startswith("```"):
            response_text = re.sub(r"```(?:json)?", "", response_text).strip()
            response_text = response_text.rstrip("`").strip()

        result = json.loads(response_text)

        # Ensure all required keys exist
        result = _normalize_result(result, transcript)

        print(f"✅ Gemini processing complete — {len(result.get('speaker_segments', []))} segments")
        return result

    except json.JSONDecodeError as e:
        print(f"⚠️ JSON parse error: {e}")
        # Try to extract JSON from middle of response
        try:
            start = response_text.find('{')
            end = response_text.rfind('}') + 1
            result = json.loads(response_text[start:end])
            return _normalize_result(result, transcript)
        except Exception:
            return _fallback_extraction(transcript)

    except Exception as e:
        print(f"⚠️ Gemini error: {e}")
        return _fallback_extraction(transcript)


def _normalize_result(result: dict, original_transcript: str) -> dict:
    """Ensure all required keys exist with defaults"""
    result.setdefault("session_info", {
        "primary_language": "English",
        "primary_language_code": "en",
        "all_languages_detected": ["English"],
        "has_code_switching": False,
        "code_switching_examples": [],
    })
    result.setdefault("speaker_segments", [])
    result.setdefault("transcripts", {
        "original": original_transcript,
        "english": original_transcript,
        "speaker_labeled": original_transcript,
    })
    result.setdefault("medical_highlights", {})
    result.setdefault("extracted_info", {
        "symptoms": "", "age": None, "gender": None,
        "medicalHistory": None, "currentMedications": None, "urgency": "Medium"
    })
    result.setdefault("patient_summary", {
        "english": "", "hindi": "", "marathi": ""
    })
    result.setdefault("speaker_stats", {
        "doctor_turns": 0, "patient_turns": 0,
        "attendant_turns": 0, "total_turns": 0
    })

    # Recompute speaker stats from segments if empty
    if result["speaker_stats"]["total_turns"] == 0 and result["speaker_segments"]:
        segs = result["speaker_segments"]
        result["speaker_stats"] = {
            "doctor_turns": sum(1 for s in segs if s.get("speaker") == "Doctor"),
            "patient_turns": sum(1 for s in segs if s.get("speaker") == "Patient"),
            "attendant_turns": sum(1 for s in segs if s.get("speaker") == "Attendant"),
            "total_turns": len(segs),
        }

    # ── Build legacy diarized_transcript for compatibility ──
    if "diarized_transcript" not in result:
        result["diarized_transcript"] = []
        for seg in result.get("speaker_segments", []):
            result["diarized_transcript"].append({
                "speaker": seg.get("speaker", "Unknown"),
                "text": seg.get("original_text", ""),
                "english_text": seg.get("english_text", ""),
                "language": seg.get("language", "English"),
                "language_code": seg.get("language_code", "en"),
                "is_code_switched": seg.get("is_code_switched", False),
            })

    return result


def _empty_result() -> dict:
    return {
        "session_info": {"primary_language": "Unknown", "primary_language_code": "en", "all_languages_detected": [], "has_code_switching": False, "code_switching_examples": []},
        "speaker_segments": [],
        "transcripts": {"original": "", "english": "", "speaker_labeled": ""},
        "diarized_transcript": [],
        "medical_highlights": {},
        "extracted_info": {"symptoms": "", "age": None, "gender": None, "medicalHistory": None, "currentMedications": None, "urgency": "Medium"},
        "patient_summary": {"english": "", "hindi": "", "marathi": ""},
        "speaker_stats": {"doctor_turns": 0, "patient_turns": 0, "attendant_turns": 0, "total_turns": 0},
    }


def _fallback_extraction(transcript: str) -> dict:
    """Basic keyword extraction if Gemini fails"""
    text = transcript.lower()
    symptom_keywords = ["headache", "fever", "cough", "cold", "nausea", "vomiting",
                        "chest pain", "breathlessness", "fatigue", "weakness", "dizziness",
                        "back pain", "joint pain", "rash", "swelling", "abdominal pain",
                        "body ache", "chills", "sweating", "sore throat"]
    found = [s for s in symptom_keywords if s in text]

    age = None
    age_match = re.search(r"\b(\d{1,3})\s*(?:year|yr|y\.?o\.?)s?\s*(?:old)?\b", text)
    if age_match:
        age = int(age_match.group(1))

    gender = None
    if any(w in text for w in ["he is", "his ", "male", "boy", "man"]):
        gender = "Male"
    elif any(w in text for w in ["she is", "her ", "female", "girl", "woman"]):
        gender = "Female"

    urgency = "Medium"
    if any(w in text for w in ["emergency", "severe", "critical", "unconscious"]):
        urgency = "Emergency"
    elif any(w in text for w in ["high fever", "worsening", "very bad"]):
        urgency = "High"

    # Basic speaker splitting by line
    segments = []
    for i, line in enumerate(transcript.split("\n")):
        line = line.strip()
        if not line:
            continue
        if line.lower().startswith("doctor"):
            speaker = "Doctor"
        elif line.lower().startswith("patient"):
            speaker = "Patient"
        elif line.lower().startswith("attendant"):
            speaker = "Attendant"
        else:
            speaker = "Doctor" if i % 2 == 0 else "Patient"
        segments.append({
            "id": i + 1,
            "speaker": speaker,
            "original_text": line,
            "english_text": line,
            "language": "English",
            "language_code": "en",
            "is_code_switched": False,
        })

    symptoms_str = ", ".join(found) if found else "symptoms mentioned in transcript"

    return {
        "session_info": {
            "primary_language": "English",
            "primary_language_code": "en",
            "all_languages_detected": ["English"],
            "has_code_switching": False,
            "code_switching_examples": [],
        },
        "speaker_segments": segments,
        "diarized_transcript": [
            {"speaker": s["speaker"], "text": s["original_text"], "english_text": s["english_text"],
             "language": s["language"], "language_code": s["language_code"], "is_code_switched": False}
            for s in segments
        ],
        "transcripts": {
            "original": transcript,
            "english": transcript,
            "speaker_labeled": transcript,
        },
        "medical_highlights": {
            "chief_complaint": symptoms_str,
            "symptoms": found,
            "key_highlights": found[:5],
        },
        "extracted_info": {
            "symptoms": symptoms_str,
            "age": age,
            "gender": gender,
            "medicalHistory": None,
            "currentMedications": None,
            "urgency": urgency,
        },
        "patient_summary": {
            "english": f"Patient mentioned: {symptoms_str}",
            "hindi": "",
            "marathi": "",
        },
        "speaker_stats": {
            "doctor_turns": sum(1 for s in segments if s["speaker"] == "Doctor"),
            "patient_turns": sum(1 for s in segments if s["speaker"] == "Patient"),
            "attendant_turns": sum(1 for s in segments if s["speaker"] == "Attendant"),
            "total_turns": len(segments),
        },
    }


# ═══════════════════════════════════════════════════════
# LEGACY COMPATIBILITY FUNCTIONS
# These wrap process_transcript_with_gemini to maintain
# backward compatibility with existing endpoints.
# ═══════════════════════════════════════════════════════

def process_multilingual_transcript(transcript: str) -> dict:
    """Legacy wrapper: text-based transcript processing."""
    return process_transcript_with_gemini(transcript, [])


def process_audio_with_diarization(
    audio_bytes: bytes,
    mime_type: str = "audio/webm",
    doctor_speaker_id: str = "SPEAKER_00",
    patient_lang_code: str = None,
) -> dict:
    """
    Legacy wrapper: audio-based processing.
    Now uses Gemini-only processing after basic transcription.
    Falls back to returning empty result if audio can't be processed.
    """
    import tempfile

    try:
        # Try to use pydub + whisper for basic transcription
        from pydub import AudioSegment
    except ImportError:
        return _empty_result()

    try:
        ext = ".webm"
        for k, v in {"wav": ".wav", "mp3": ".mp3", "ogg": ".ogg", "m4a": ".m4a", "mp4": ".m4a"}.items():
            if k in (mime_type or ""):
                ext = v
                break

        temp_input = tempfile.mktemp(suffix=ext)
        with open(temp_input, "wb") as f:
            f.write(audio_bytes)

        # Convert to WAV
        audio = AudioSegment.from_file(temp_input)
        audio = audio.set_channels(1).set_frame_rate(16000)
        temp_wav = tempfile.mktemp(suffix=".wav")
        audio.export(temp_wav, format="wav")

        # Try faster-whisper for transcription
        try:
            from faster_whisper import WhisperModel
            model = WhisperModel("small", device="cpu", compute_type="float32")
            segments_gen, info = model.transcribe(temp_wav, task="transcribe", beam_size=5, word_timestamps=False)
            transcript = " ".join(seg.text.strip() for seg in segments_gen if seg.text.strip())
        except Exception as e:
            print(f"⚠️ Whisper transcription failed: {e}")
            transcript = ""

        # Cleanup temp files
        import os
        try:
            os.unlink(temp_input)
        except Exception:
            pass
        try:
            os.unlink(temp_wav)
        except Exception:
            pass

        if not transcript:
            return _empty_result()

        # Process with Gemini
        return process_transcript_with_gemini(transcript, [])

    except Exception as e:
        print(f"⚠️ Audio processing error: {e}")
        return _empty_result()
