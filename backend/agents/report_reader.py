"""
Report Reader Agent — Full OCR + Lab Value Extraction
Handles PDFs (native text + image-based) and image files (JPG/PNG/TIFF/BMP/WEBP).
Extracts structured lab values with reference-range anomaly flagging.

OCR Pipeline:
  PDF  ──▶ PyMuPDF direct text ──▶ (fallback) page-by-page Tesseract OCR
  Image ──▶ preprocess → Tesseract OCR (multi-lang → English fallback)
"""
import os
import re
import io
import hashlib

# ── PyMuPDF ────────────────────────────────────────────────────────────────
try:
    import fitz  # PyMuPDF (install: pip install pymupdf)
except ImportError:
    try:
        import pymupdf as fitz
    except ImportError:
        fitz = None

# ── Tesseract / Pillow ──────────────────────────────────────────────────────
try:
    import pytesseract
    from PIL import Image, ImageEnhance, ImageFilter, ImageOps
    TESSERACT_AVAILABLE = True
    # Locate tesseract binary on Windows
    if os.name == "nt":
        _candidates = [
            r"C:\Program Files\Tesseract-OCR\tesseract.exe",
            r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
            os.path.expanduser(r"~\AppData\Local\Tesseract-OCR\tesseract.exe"),
            os.path.expanduser(r"~\AppData\Local\Programs\Tesseract-OCR\tesseract.exe"),
        ]
        for _p in _candidates:
            if os.path.exists(_p):
                pytesseract.pytesseract.tesseract_cmd = _p
                print(f"✅ Tesseract found: {_p}")
                break
except ImportError:
    TESSERACT_AVAILABLE = False
    Image = ImageEnhance = ImageFilter = ImageOps = None

# OCR language packs – falls back gracefully if Hindi/Marathi pack not installed
_OCR_LANG_FULL = "eng+hin+mar"   # preferred
_OCR_LANG_FALLBACK = "eng"       # always available

# Tesseract page segmentation + engine configs
_TESS_PSM6  = "--psm 6 --oem 3"   # uniform block of text (best for reports)
_TESS_PSM11 = "--psm 11 --oem 3"  # sparse text (fallback for complex layouts)

# ── Reference ranges for anomaly flagging ──────────────────────────────────
REFERENCE_RANGES = {
    "haemoglobin":      {"low": 12.0, "high": 17.5, "unit": "g/dL"},
    "hemoglobin":       {"low": 12.0, "high": 17.5, "unit": "g/dL"},
    "hb":               {"low": 12.0, "high": 17.5, "unit": "g/dL"},
    "wbc":              {"low": 4.0,  "high": 11.0,  "unit": "10³/µL"},
    "platelets":        {"low": 150,  "high": 400,   "unit": "10³/µL"},
    "glucose":          {"low": 70,   "high": 100,   "unit": "mg/dL"},
    "hba1c":            {"low": 4.0,  "high": 5.7,   "unit": "%"},
    "creatinine":       {"low": 0.6,  "high": 1.2,   "unit": "mg/dL"},
    "sodium":           {"low": 136,  "high": 145,   "unit": "mEq/L"},
    "potassium":        {"low": 3.5,  "high": 5.0,   "unit": "mEq/L"},
    "alt":              {"low": 7,    "high": 56,    "unit": "U/L"},
    "ast":              {"low": 10,   "high": 40,    "unit": "U/L"},
    "cholesterol":      {"low": 0,    "high": 200,   "unit": "mg/dL"},
    "ldl":              {"low": 0,    "high": 100,   "unit": "mg/dL"},
    "hdl":              {"low": 40,   "high": 999,   "unit": "mg/dL"},
    "triglycerides":    {"low": 0,    "high": 150,   "unit": "mg/dL"},
    "tsh":              {"low": 0.4,  "high": 4.0,   "unit": "µIU/mL"},
    "bilirubin":        {"low": 0.1,  "high": 1.2,   "unit": "mg/dL"},
    "calcium":          {"low": 8.5,  "high": 10.5,  "unit": "mg/dL"},
    "uric acid":        {"low": 2.4,  "high": 7.0,   "unit": "mg/dL"},
    "crp":              {"low": 0,    "high": 5.0,   "unit": "mg/L"},
    "esr":              {"low": 0,    "high": 20,    "unit": "mm/hr"},
    "vitamin d":        {"low": 20,   "high": 50,    "unit": "ng/mL"},
    "vitamin b12":      {"low": 200,  "high": 900,   "unit": "pg/mL"},
    "ferritin":         {"low": 12,   "high": 150,   "unit": "ng/mL"},
}


# ═══════════════════════════════════════════════════════════════════════════
# Image Preprocessing Pipeline
# ═══════════════════════════════════════════════════════════════════════════
def _preprocess_image(img: "Image.Image") -> "Image.Image":
    """
    Full preprocessing pipeline for medical document images:
      1. Resize to minimum 1500px width (upscale only)
      2. Convert to greyscale
      3. Auto-level contrast (normalize histogram)
      4. Denoise with median filter
      5. Sharpen edges
      6. Enhance contrast further
    This yields significantly better Tesseract accuracy on scanned docs.
    """
    MIN_WIDTH = 1500

    # Step 1 – Upscale if needed (never downscale)
    if img.width < MIN_WIDTH:
        ratio = MIN_WIDTH / img.width
        new_h = int(img.height * ratio)
        resample = Image.LANCZOS if hasattr(Image, "LANCZOS") else Image.ANTIALIAS
        img = img.resize((MIN_WIDTH, new_h), resample)

    # Step 2 – Greyscale
    img = img.convert("L")

    # Step 3 – Auto-level (equalise histogram) for scanned docs with uneven lighting
    img = ImageOps.autocontrast(img, cutoff=1)

    # Step 4 – Denoise (median filter removes salt-and-pepper noise from scans)
    img = img.filter(ImageFilter.MedianFilter(size=3))

    # Step 5 – Sharpen
    img = ImageEnhance.Sharpness(img).enhance(2.5)

    # Step 6 – Contrast
    img = ImageEnhance.Contrast(img).enhance(1.8)

    return img


def _pil_to_bytes(img: "Image.Image") -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _ocr_image(img: "Image.Image", extra_config: str = "") -> tuple[str, float]:
    """
    Run Tesseract OCR on a Pillow Image.
    Returns (text, avg_confidence).
    Language fallback: multi-lang → English only.
    """
    config = f"{_TESS_PSM6} {extra_config}".strip()
    text = ""
    conf = 0.0
    for lang in (_OCR_LANG_FULL, _OCR_LANG_FALLBACK):
        try:
            text = pytesseract.image_to_string(img, lang=lang, config=config)
            data = pytesseract.image_to_data(img, lang=lang, output_type=pytesseract.Output.DICT)
            confs = [int(c) for c in (data.get("conf") or []) if str(c) != "-1"]
            conf = round(sum(confs) / len(confs), 1) if confs else 0.0
            if text.strip():
                break
        except Exception as err:
            print(f"⚠️  OCR attempt ({lang}) failed: {err}")
            continue
    return text.strip(), conf


# ═══════════════════════════════════════════════════════════════════════════
# PDF Extraction
# ═══════════════════════════════════════════════════════════════════════════
def _extract_from_pdf(pdf_path: str) -> dict:
    """
    1. Try native text extraction via PyMuPDF (fast, lossless).
    2. If any page is image-only (< 50 chars), run Tesseract OCR on that page.
    3. Returns combined text + metadata.
    """
    if fitz is None:
        return {"full_text": "[PyMuPDF not installed]", "pages": [],
                "extraction_method": "unavailable", "total_pages": 0}

    print(f"📄 Processing PDF: {pdf_path}")
    doc = fitz.open(pdf_path)
    pages_text = []
    full_text = ""
    used_ocr = False

    for page_num in range(len(doc)):
        page = doc[page_num]
        native_text = page.get_text().strip()

        if len(native_text) >= 50:
            # Good native text — use it as-is
            pages_text.append({"page": page_num + 1, "text": native_text, "method": "direct"})
            full_text += native_text + "\n"
        elif TESSERACT_AVAILABLE:
            # Image-only page — render at 300 DPI equivalent (matrix=3x)
            print(f"   🔍 Page {page_num+1}: no native text, OCR fallback…")
            try:
                pix = page.get_pixmap(matrix=fitz.Matrix(3, 3))
                img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                img = _preprocess_image(img)
                ocr_text, conf = _ocr_image(img)
                pages_text.append({"page": page_num + 1, "text": ocr_text, "method": "ocr", "confidence": conf})
                full_text += ocr_text + "\n"
                used_ocr = True
                print(f"   ✅ OCR page {page_num+1} confidence: {conf}%")
            except Exception as e:
                print(f"   ❌ OCR failed on page {page_num+1}: {e}")
                pages_text.append({"page": page_num + 1, "text": "", "method": "error"})
        else:
            # No OCR available — skip
            pages_text.append({"page": page_num + 1, "text": native_text or "[image-only, no OCR]", "method": "image"})
            full_text += native_text + "\n"

    doc.close()
    method = "ocr" if used_ocr else "direct"
    print(f"✨ PDF extraction complete — method: {method}, pages: {len(pages_text)}, total chars: {len(full_text)}")
    return {
        "full_text": full_text.strip(),
        "pages": pages_text,
        "extraction_method": method,
        "total_pages": len(pages_text),
    }


# ═══════════════════════════════════════════════════════════════════════════
# Image-file Extraction
# ═══════════════════════════════════════════════════════════════════════════
def _extract_from_image(image_path: str) -> dict:
    """
    Full pipeline for image files (JPG, PNG, TIFF, BMP, WEBP).
    Handles multi-frame TIFF files (concatenates all frames).
    """
    if not TESSERACT_AVAILABLE:
        return {"full_text": "[pytesseract not installed]", "confidence": 0.0,
                "extraction_method": "unavailable"}

    print(f"🖼️  Processing Image: {image_path}")
    try:
        img_obj = Image.open(image_path)
        frames: list["Image.Image"] = []

        # Multi-page TIFF support
        try:
            while True:
                frames.append(img_obj.copy().convert("RGB"))
                img_obj.seek(img_obj.tell() + 1)
        except EOFError:
            pass  # end of frames

        if not frames:
            frames = [img_obj.convert("RGB")]

        all_text = ""
        total_conf = 0.0
        for i, frame in enumerate(frames):
            frame = _preprocess_image(frame)
            text, conf = _ocr_image(frame)
            all_text += text + ("\n" if i < len(frames) - 1 else "")
            total_conf += conf
            print(f"   Frame {i+1}/{len(frames)}: {len(text)} chars, confidence: {conf}%")

        avg_conf = round(total_conf / len(frames), 1) if frames else 0.0
        print(f"✨ Image extraction complete — avg confidence: {avg_conf}%, total chars: {len(all_text)}")
        return {
            "full_text": all_text.strip(),
            "confidence": avg_conf,
            "frames": len(frames),
            "extraction_method": "ocr",
        }
    except Exception as e:
        print(f"❌ Image processing error: {e}")
        return {"full_text": f"[Processing Error: {e}]", "confidence": 0.0, "extraction_method": "error"}


# ═══════════════════════════════════════════════════════════════════════════
# Lab Value Extraction (regex-based with reference-range flagging)
# ═══════════════════════════════════════════════════════════════════════════
_SEP = r"[\s\.:\-\_=]+"   # flexible separator
_VAL = r"(\d+\.?\d*)"    # numeric value

_LAB_PATTERNS = [
    # CBC
    (r"(Haemoglobin|Hemoglobin|Hb|HGB)"  + _SEP + _VAL + r"\s*(g/dL|g/dl|gm/dL|gm%)?",),
    (r"(WBC|White Blood Cells?|Leucocytes|TLC)"  + _SEP + _VAL + r"\s*(\d+/mm3|10\^3/µL|K/µL|×10³/µL|thou/µL)?",),
    (r"(Platelets?|PLT)"               + _SEP + _VAL + r"\s*(\d+/mm3|10\^3/µL|K/µL|Lakhs|thou/µL)?",),
    (r"(RBC|Red Blood Cells?)"          + _SEP + _VAL + r"\s*(million/µL|×10⁶/µL|mil/µL)?",),
    (r"(MCV)"                           + _SEP + _VAL + r"\s*(fL)?",),
    (r"(MCH)"                           + _SEP + _VAL + r"\s*(pg)?",),
    (r"(MCHC)"                          + _SEP + _VAL + r"\s*(g/dL)?",),
    (r"(Haematocrit|Hematocrit|HCT|PCV|Packed Cell Volume)" + _SEP + _VAL + r"\s*(%)?",),
    # Blood Sugar
    (r"(Blood Sugar|Glucose|FBS|RBS|PPBS|Blood Glucose)" + _SEP + _VAL + r"\s*(mg/dL|mmol/L)?",),
    (r"(HbA1c|Glycated Haemoglobin)"   + _SEP + _VAL + r"\s*(%|mmol/mol)?",),
    # Kidney
    (r"(Creatinine|Serum Creatinine)"   + _SEP + _VAL + r"\s*(mg/dL|µmol/L)?",),
    (r"(Urea|BUN|Blood Urea Nitrogen)"  + _SEP + _VAL + r"\s*(mg/dL)?",),
    (r"(eGFR|GFR)"                      + _SEP + _VAL + r"\s*(mL/min/1\.73m²|ml/min)?",),
    (r"(Uric Acid|Serum Uric Acid)"     + _SEP + _VAL + r"\s*(mg/dL)?",),
    # Electrolytes
    (r"(Sodium|Na\+?)"                  + _SEP + _VAL + r"\s*(mEq/L|mmol/L)?",),
    (r"(Potassium|K\+?)"                + _SEP + _VAL + r"\s*(mEq/L|mmol/L)?",),
    (r"(Chloride|Cl\-?)"                + _SEP + _VAL + r"\s*(mEq/L|mmol/L)?",),
    (r"(Calcium|Ca\+?)"                 + _SEP + _VAL + r"\s*(mg/dL|mmol/L)?",),
    (r"(Phosphorus|Phosphate)"          + _SEP + _VAL + r"\s*(mg/dL)?",),
    (r"(Magnesium|Mg\+?)"               + _SEP + _VAL + r"\s*(mg/dL|mmol/L)?",),
    # Liver
    (r"(ALT|SGPT|Alanine Aminotransferase)" + _SEP + _VAL + r"\s*(U/L|IU/L)?",),
    (r"(AST|SGOT|Aspartate Aminotransferase)" + _SEP + _VAL + r"\s*(U/L|IU/L)?",),
    (r"(Total Bilirubin|T\.? Bilirubin|TBIL)" + _SEP + _VAL + r"\s*(mg/dL)?",),
    (r"(Direct Bilirubin|D\.? Bilirubin|DBIL)" + _SEP + _VAL + r"\s*(mg/dL)?",),
    (r"(ALP|Alkaline Phosphatase)"      + _SEP + _VAL + r"\s*(U/L|IU/L)?",),
    (r"(GGT|Gamma GT)"                  + _SEP + _VAL + r"\s*(U/L|IU/L)?",),
    (r"(Total Protein)"                 + _SEP + _VAL + r"\s*(g/dL)?",),
    (r"(Albumin|Serum Albumin)"         + _SEP + _VAL + r"\s*(g/dL)?",),
    # Lipids
    (r"(Total Cholesterol|Cholesterol)" + _SEP + _VAL + r"\s*(mg/dL)?",),
    (r"(LDL|LDL-C|LDL Cholesterol)"    + _SEP + _VAL + r"\s*(mg/dL)?",),
    (r"(HDL|HDL-C|HDL Cholesterol)"    + _SEP + _VAL + r"\s*(mg/dL)?",),
    (r"(Triglycerides?|TG|VLDL)"        + _SEP + _VAL + r"\s*(mg/dL)?",),
    # Thyroid
    (r"(TSH|Thyroid Stimulating Hormone)" + _SEP + _VAL + r"\s*(µIU/mL|mIU/L|uIU/mL)?",),
    (r"(Free T3|FT3|T3)"               + _SEP + _VAL + r"\s*(pg/mL|pmol/L|ng/dL)?",),
    (r"(Free T4|FT4|T4|Thyroxine)"     + _SEP + _VAL + r"\s*(ng/dL|pmol/L|µg/dL)?",),
    # Inflammation
    (r"(CRP|C-Reactive Protein|C Reactive Protein)" + _SEP + _VAL + r"\s*(mg/L|mg/dL)?",),
    (r"(ESR|Erythrocyte Sedimentation Rate)" + _SEP + _VAL + r"\s*(mm/hr)?",),
    # Vitamins & Minerals
    (r"(Vitamin D|25-OH Vitamin D|25\(OH\)D|Vit D)" + _SEP + _VAL + r"\s*(ng/mL|nmol/L)?",),
    (r"(Vitamin B12|B12|Cobalamin)"    + _SEP + _VAL + r"\s*(pg/mL|pmol/L)?",),
    (r"(Ferritin|Serum Ferritin)"      + _SEP + _VAL + r"\s*(ng/mL|µg/L)?",),
    (r"(Iron|Serum Iron)"              + _SEP + _VAL + r"\s*(µg/dL|µmol/L)?",),
    (r"(TIBC|Total Iron Binding Capacity)" + _SEP + _VAL + r"\s*(µg/dL)?",),
    (r"(Folate|Folic Acid|B9)"         + _SEP + _VAL + r"\s*(ng/mL|nmol/L)?",),
    # Cardiac
    (r"(Troponin I|Troponin T|Troponin)" + _SEP + _VAL + r"\s*(ng/mL|pg/mL)?",),
    (r"(BNP|NT-proBNP)"               + _SEP + _VAL + r"\s*(pg/mL)?",),
    (r"(CPK|CK|Creatine Kinase)"       + _SEP + _VAL + r"\s*(U/L|IU/L)?",),
    # Others
    (r"(PSA|Prostate Specific Antigen)" + _SEP + _VAL + r"\s*(ng/mL)?",),
    (r"(Prothrombin Time|PT)"          + _SEP + _VAL + r"\s*(seconds|sec)?",),
    (r"(INR)"                           + _SEP + _VAL,),
    (r"(APTT|aPTT)"                    + _SEP + _VAL + r"\s*(seconds|sec)?",),
]


def _extract_lab_values(text: str) -> list:
    """Extract structured lab values with anomaly flagging from raw text."""
    if not text:
        return []

    results = []
    seen: set = set()

    for (pattern,) in _LAB_PATTERNS:
        for match in re.finditer(pattern, text, re.IGNORECASE):
            name  = match.group(1).strip()
            value = match.group(2).strip()
            unit  = (match.group(3) or "").strip() if match.lastindex >= 3 else ""

            key = name.lower()
            if key in seen:
                continue
            seen.add(key)

            # Skip implausible values (e.g. year-like numbers from dates)
            try:
                fval = float(value)
                if fval > 100000:   # no lab value should be this large
                    continue
            except (ValueError, TypeError):
                continue

            # Anomaly check against reference ranges
            status = "normal"
            try:
                ref = REFERENCE_RANGES.get(key) or REFERENCE_RANGES.get(name.lower())
                if ref:
                    if fval < ref["low"]:
                        status = "low"
                    elif fval > ref["high"]:
                        status = "high"
            except Exception:
                pass

            results.append({
                "name":   name,
                "value":  value,
                "unit":   unit,
                "status": status,
            })

    return results


# ═══════════════════════════════════════════════════════════════════════════
# Summary Builder
# ═══════════════════════════════════════════════════════════════════════════
def _build_summary(text: str, lab_values: list) -> str:
    if not text:
        return "No report text available."
    n = len(lab_values)
    abnormal = [v for v in lab_values if v.get("status") in ("low", "high")]
    if n:
        params = ", ".join(
            f"{v['name']}: {v['value']} {v['unit']} ({v['status']})"
            for v in lab_values[:8]
        )
        warn = ""
        if abnormal:
            ab_names = ", ".join(
                f"{v['name']}({v['status'].upper()})" for v in abnormal[:5]
            )
            warn = f" ⚠️ Abnormal findings: {ab_names}."
        return f"Lab report — {n} parameter(s) extracted.{warn} Key values: {params}."
    words = len(text.split())
    return (
        f"Report text extracted ({words} words). "
        "No structured lab values detected via regex. "
        "Manual review recommended."
    )


# ═══════════════════════════════════════════════════════════════════════════
# EMR Diff — compares new lab values against existing EMR extracted_data
# ═══════════════════════════════════════════════════════════════════════════
def diff_lab_values(existing_kv: dict, new_values: list) -> dict:
    """
    Returns changed and added values compared to existing EMR key_values.
    Does NOT mutate existing_kv.
    """
    changed = []
    added   = []
    for item in new_values:
        name_key = item["name"].lower().replace(" ", "_")
        if name_key in existing_kv:
            old_val = str(existing_kv[name_key])
            new_val = str(item["value"])
            if old_val != new_val:
                changed.append({**item, "previous_value": old_val})
        else:
            added.append(item)
    return {"changed": changed, "added": added}


# ═══════════════════════════════════════════════════════════════════════════
# LangGraph Agent Node
# ═══════════════════════════════════════════════════════════════════════════
def report_reader_agent(state: dict) -> dict:
    """
    LangGraph node — reads report_path or report_text from state,
    extracts lab values, and stores results in state["report_extracted"].
    """
    report_path     = state.get("report_path", "")
    report_text     = state.get("report_text", "")
    file_hash       = ""
    extraction_meta: dict = {}

    if report_path and os.path.exists(report_path):
        print(f"📄 Processing report: {report_path}")
        ext = os.path.splitext(report_path)[1].lower()

        if ext == ".pdf":
            result = _extract_from_pdf(report_path)
        elif ext in (".jpg", ".jpeg", ".png", ".tiff", ".tif", ".bmp", ".webp"):
            result = _extract_from_image(report_path)
        else:
            result = {"full_text": f"[Unsupported file type: {ext}]",
                      "extraction_method": "unsupported"}

        report_text     = result.get("full_text", "")
        extraction_meta = result

        print(f"🔍 Method: {extraction_meta.get('extraction_method')} | "
              f"Chars: {len(report_text)} | "
              f"Confidence: {extraction_meta.get('confidence', 'N/A')}")
        if not report_text.strip():
            print("⚠️  WARNING: No text extracted from file!")

        # SHA-256 file hash for blockchain integrity
        try:
            with open(report_path, "rb") as f:
                file_hash = "0x" + hashlib.sha256(f.read()).hexdigest()[:40]
        except Exception:
            file_hash = ""

    lab_values = _extract_lab_values(report_text)
    print(f"🧪 Lab Values Extracted: {len(lab_values)}")
    for v in lab_values[:5]:
        flag = f" ⚠️ {v['status'].upper()}" if v["status"] != "normal" else ""
        print(f"   {v['name']}: {v['value']} {v['unit']}{flag}")

    summary = _build_summary(report_text, lab_values)

    state["report_extracted"] = {
        "lab_values":        lab_values,
        "summary":           summary,
        "raw_text":          report_text[:5000] if report_text else "",
        "file_hash":         file_hash,
        "extraction_method": extraction_meta.get("extraction_method", "text"),
        "confidence":        extraction_meta.get("confidence"),
        "total_pages":       extraction_meta.get("total_pages"),
        "frames":            extraction_meta.get("frames"),
    }
    state["report_file_hash"] = file_hash
    return state


# ═══════════════════════════════════════════════════════════════════════════
# Standalone helper — used directly by FastAPI /upload-report endpoint
# ═══════════════════════════════════════════════════════════════════════════
def process_uploaded_file(file_path: str) -> dict:
    """
    Public API: process a saved file and return structured extraction result.
    Used by FastAPI's /upload-report endpoint.
    """
    if not os.path.exists(file_path):
        return {"error": f"File not found: {file_path}"}

    ext = os.path.splitext(file_path)[1].lower()
    if ext == ".pdf":
        meta = _extract_from_pdf(file_path)
    elif ext in (".jpg", ".jpeg", ".png", ".tiff", ".tif", ".bmp", ".webp"):
        meta = _extract_from_image(file_path)
    else:
        return {"error": f"Unsupported file type: {ext}"}

    text       = meta.get("full_text", "")
    lab_values = _extract_lab_values(text)
    summary    = _build_summary(text, lab_values)

    try:
        with open(file_path, "rb") as fh:
            file_hash = "0x" + hashlib.sha256(fh.read()).hexdigest()[:40]
    except Exception:
        file_hash = ""

    return {
        "lab_values":        lab_values,
        "summary":           summary,
        "raw_text":          text[:5000],
        "file_hash":         file_hash,
        "extraction_method": meta.get("extraction_method", "unknown"),
        "confidence":        meta.get("confidence"),
        "total_pages":       meta.get("total_pages"),
        "frames":            meta.get("frames"),
    }
