
import argparse
import concurrent.futures
import json
import os
import re
import sys
from dataclasses import dataclass
from typing import Any

import cv2
import easyocr
import numpy as np
from ultralytics import YOLO


YOLO_MODEL_PATH = "comic-text-segmenter.pt"
SLICE_HEIGHT = 1500
SLICE_OVERLAP = 200
YOLO_CONFIDENCE = 0.15
OCR_PARAGRAPH_MODE = False
MAX_WORKERS = 1  # EasyOCR condiviso non è affidabile in multi-thread: qualità prima della velocità.

# Se una variante OCR supera questa soglia di score, le varianti successive
# vengono saltate per risparmiare tempo di inferenza.
EARLY_EXIT_SCORE = 9.0


@dataclass(frozen=True)
class CandidateText:
    text: str
    confidence: float


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--image", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--model", default=YOLO_MODEL_PATH)
    parser.add_argument("--debug-dir", default=None)
    return parser.parse_args()


def clip_box(box: list[int], img_w: int, img_h: int) -> list[int] | None:
    x1, y1, x2, y2 = box
    x1 = max(0, min(int(round(x1)), img_w - 1))
    y1 = max(0, min(int(round(y1)), img_h - 1))
    x2 = max(0, min(int(round(x2)), img_w - 1))
    y2 = max(0, min(int(round(y2)), img_h - 1))

    if x2 <= x1 or y2 <= y1:
        return None

    return [x1, y1, x2, y2]


def box_area(box: list[int]) -> int:
    return max(0, box[2] - box[0]) * max(0, box[3] - box[1])


def intersection_area(box_a: list[int], box_b: list[int]) -> int:
    return max(0, min(box_a[2], box_b[2]) - max(box_a[0], box_b[0])) * max(
        0, min(box_a[3], box_b[3]) - max(box_a[1], box_b[1])
    )


def iou(box_a: list[int], box_b: list[int]) -> float:
    inter = intersection_area(box_a, box_b)
    if inter <= 0:
        return 0.0

    union = box_area(box_a) + box_area(box_b) - inter
    if union <= 0:
        return 0.0

    return inter / union


def boxes_should_merge(box_a: list[int], box_b: list[int]) -> bool:
    inter = intersection_area(box_a, box_b)
    if inter <= 0:
        return False

    area_a = max(1, box_area(box_a))
    area_b = max(1, box_area(box_b))
    overlap_a = inter / area_a
    overlap_b = inter / area_b

    vertical_gap = max(0, max(box_a[1], box_b[1]) - min(box_a[3], box_b[3]))
    horizontal_overlap = max(0, min(box_a[2], box_b[2]) - max(box_a[0], box_b[0]))
    min_width = max(1, min(box_a[2] - box_a[0], box_b[2] - box_b[0]))
    horizontal_overlap_ratio = horizontal_overlap / min_width

    return (
        iou(box_a, box_b) >= 0.2
        or overlap_a >= 0.35
        or overlap_b >= 0.35
        or (vertical_gap <= 12 and horizontal_overlap_ratio >= 0.45)
    )


def merge_box_pair(box_a: list[int], box_b: list[int]) -> list[int]:
    return [
        min(box_a[0], box_b[0]),
        min(box_a[1], box_b[1]),
        max(box_a[2], box_b[2]),
        max(box_a[3], box_b[3]),
    ]


def _consolidate_merges(boxes: list[list[int]]) -> list[list[int]]:
    """
    Esegue passate di merge iterative finché nessuna nuova unione è possibile.

    La passata greedy per confidence può lasciare irrisolti i merge transitivi:
    se A↔B e B↔C, ma A non overlappa direttamente C, dopo che B viene unito ad
    A il box (A+B) overlappa C — ma C è già separato. Questo consolidamento lo
    rileva e unisce.
    """
    changed = True
    while changed:
        changed = False
        result: list[list[int]] = []
        for box in boxes:
            merged = False
            for idx, existing in enumerate(result):
                if boxes_should_merge(box, existing):
                    result[idx] = merge_box_pair(box, existing)
                    merged = True
                    changed = True
                    break
            if not merged:
                result.append(box)
        boxes = result
    return boxes


def sort_boxes_reading_order(boxes: list[list[int]]) -> list[list[int]]:
    if not boxes:
        return []

    average_height = sum((b[3] - b[1]) for b in boxes) / len(boxes)
    row_tolerance = max(20, int(average_height * 0.6))

    boxes_sorted = sorted(boxes, key=lambda b: (b[1], b[0]))
    rows: list[list[list[int]]] = []

    for box in boxes_sorted:
        placed = False
        center_y = (box[1] + box[3]) / 2

        for row in rows:
            row_center = sum((r[1] + r[3]) / 2 for r in row) / len(row)
            if abs(center_y - row_center) <= row_tolerance:
                row.append(box)
                placed = True
                break

        if not placed:
            rows.append([box])

    ordered: list[list[int]] = []
    for row in rows:
        ordered.extend(sorted(row, key=lambda b: b[0]))

    return ordered


def normalize_ocr_spacing(text: str) -> str:
    text = text.replace("’", "'").replace("`", "'").replace("‘", "'")
    text = text.replace("“", '"').replace("”", '"')
    text = text.replace("…", "...")
    text = text.replace("|", "I")
    text = text.replace("¦", "I")

    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"\s+([,.;:!?])", r"\1", text)
    text = re.sub(r"([(\[{])\s+", r"\1", text)
    text = re.sub(r"\s+([)\]}])", r"\1", text)
    text = text.strip()

    return text


def fix_safe_common_ocr_errors(text: str) -> str:
    text = normalize_ocr_spacing(text)

    # Solo contrazioni prive di ambiguità: le parole chiave NON devono esistere
    # come vocaboli autonomi nel vocabolario inglese corrente.
    # RIMOSSI deliberatamente:
    #   "ill"  → "I'll"  : "ill" è aggettivo comune (malato)
    #   "id"   → "I'd"   : "id" è sostantivo (identificazione, termine freudiano)
    #   "were" → "we're" : "were" è forma passata di "to be"
    #   "well" → "we'll" : "well" è avverbio/aggettivo/sostantivo comune
    safe_word_map = {
        "im": "I'm",
        "ive": "I've",
        "youre": "you're",
        "youve": "you've",
        "youll": "you'll",
        "youd": "you'd",
        "theyre": "they're",
        "theyve": "they've",
        "theyll": "they'll",
        "weve": "we've",
        "cant": "can't",
        "dont": "don't",
        "doesnt": "doesn't",
        "didnt": "didn't",
        "isnt": "isn't",
        "arent": "aren't",
        "wasnt": "wasn't",
        "werent": "weren't",
        "wouldnt": "wouldn't",
        "couldnt": "couldn't",
        "shouldnt": "shouldn't",
        "thats": "that's",
        "whats": "what's",
        "heres": "here's",
        "theres": "there's",
        "lets": "let's",
        "wont": "won't",
        "hasnt": "hasn't",
        "havent": "haven't",
        "hadnt": "hadn't",
        "mustnt": "mustn't",
    }

    def replace_word(match: re.Match[str]) -> str:
        word = match.group(0)
        replacement = safe_word_map.get(word.lower())
        if replacement is None:
            return word

        if word.isupper():
            return replacement.upper()
        if word[:1].isupper():
            return replacement[:1].upper() + replacement[1:]
        return replacement

    text = re.sub(r"\b[A-Za-z]{2,}\b", replace_word, text)
    text = re.sub(r"\b(i)\b", "I", text)
    text = re.sub(r"\.\s*\.\s*\.", "...", text)
    text = re.sub(r"\s*-\s*", "-", text)

    return text.strip()


def text_quality_score(text: str) -> float:
    if not text:
        return 0.0

    score = len(text) * 0.08
    alpha_count = sum(1 for ch in text if ch.isalpha())
    punct_count = sum(1 for ch in text if ch in ".,!?;:'\"-")
    weird_count = sum(1 for ch in text if ch in "_~`^|\\/")

    score += alpha_count * 0.06
    score += punct_count * 0.02
    score -= weird_count * 0.35

    lowered = text.lower()
    for token in (" the ", " you ", " i ", " is ", " are ", " to ", " of ", " and "):
        if token in f" {lowered} ":
            score += 0.25

    if len(text) == 1:
        score -= 5

    return score


def aggregate_easyocr_result(result: list[Any]) -> CandidateText:
    if not result:
        return CandidateText(text="", confidence=0.0)

    texts: list[str] = []
    confidences: list[float] = []

    for item in result:
        if not item or len(item) < 3:
            continue

        detected_text = str(item[1]).strip()
        confidence = float(item[2])

        if detected_text:
            texts.append(detected_text)
            confidences.append(confidence)

    text = " ".join(texts).strip()
    if not text:
        return CandidateText(text="", confidence=0.0)

    confidence = sum(confidences) / len(confidences) if confidences else 0.0
    return CandidateText(text=text, confidence=confidence)


def preprocess_variants(crop_bgr: np.ndarray) -> list[np.ndarray]:
    """
    Genera varianti di preprocessing per massimizzare la leggibilità OCR.

    Varianti prodotte (in ordine di prova):
      0 – originale upscalato (se piccolo)
      1 – bilateral denoise + sharpening
      2 – Otsu binario  (testo scuro su sfondo chiaro – caso normale manga)
      3 – Otsu invertito (testo chiaro su sfondo scuro – es. box narratore scuro)
      4 – soglia adattiva Gaussiana (illuminazione non uniforme)
      5 – CLAHE + Otsu: equalizzazione locale del contrasto prima della
          binarizzazione – migliora il testo a basso contrasto su screentone
          o sfumature di grigio senza saturare le zone già luminose.
    """
    h, w = crop_bgr.shape[:2]
    upscale_factor = 2 if max(h, w) < 900 else 1
    if upscale_factor > 1:
        base = cv2.resize(
            crop_bgr,
            (w * upscale_factor, h * upscale_factor),
            interpolation=cv2.INTER_CUBIC,
        )
    else:
        base = crop_bgr.copy()

    gray = cv2.cvtColor(base, cv2.COLOR_BGR2GRAY)
    denoised = cv2.bilateralFilter(gray, 5, 50, 50)
    sharpened = cv2.addWeighted(denoised, 1.4, cv2.GaussianBlur(denoised, (0, 0), 3), -0.4, 0)

    th_otsu = cv2.threshold(sharpened, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1]
    th_inv = cv2.threshold(sharpened, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)[1]
    th_adapt = cv2.adaptiveThreshold(
        sharpened,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        31,
        11,
    )

    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(4, 4))
    clahe_gray = clahe.apply(sharpened)
    th_clahe = cv2.threshold(clahe_gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1]

    return [
        base,
        cv2.cvtColor(sharpened, cv2.COLOR_GRAY2BGR),
        cv2.cvtColor(th_otsu, cv2.COLOR_GRAY2BGR),
        cv2.cvtColor(th_inv, cv2.COLOR_GRAY2BGR),
        cv2.cvtColor(th_adapt, cv2.COLOR_GRAY2BGR),
        cv2.cvtColor(th_clahe, cv2.COLOR_GRAY2BGR),
    ]


def choose_best_ocr_text(reader: easyocr.Reader, crop_bgr: np.ndarray) -> CandidateText:
    best = CandidateText(text="", confidence=0.0)
    best_score = float("-inf")

    for variant in preprocess_variants(crop_bgr):
        try:
            result = reader.readtext(
                variant,
                detail=1,
                paragraph=OCR_PARAGRAPH_MODE,
                decoder="beamsearch",
                text_threshold=0.65,
                low_text=0.30,
                link_threshold=0.30,
            )
        except Exception:
            continue

        candidate = aggregate_easyocr_result(result)
        cleaned = fix_safe_common_ocr_errors(candidate.text)
        score = text_quality_score(cleaned) + candidate.confidence * 2.5

        if score > best_score:
            best = CandidateText(text=cleaned, confidence=candidate.confidence)
            best_score = score
            if best_score >= EARLY_EXIT_SCORE:
                break

    return best


def infer_text_type(text: str, box: list[int]) -> str:
    """
    Inferisce il tipo di testo dal contenuto e dalla geometria del box.

    - narration : testo tutto maiuscolo e sufficientemente lungo
    - thought   : box orizzontalmente allungato con ellissi finale
    - dialogue  : default

    L'aspect ratio (width/height) è indipendente dalla risoluzione,
    al contrario delle soglie assolute in pixel.
    """
    width = box[2] - box[0]
    height = box[3] - box[1]
    aspect = width / max(1, height)

    if text.isupper() and len(text) > 8:
        return "narration"

    # Box largo e basso (aspect >= 2.0) con ellissi → balloon di pensiero
    if text.endswith(("...", "…")) and height <= 100 and aspect >= 2.0:
        return "thought"

    return "dialogue"


def build_translation_groups(blocks: list[dict[str, Any]]) -> list[list[dict[str, Any]]]:
    if not blocks:
        return []

    groups: list[list[dict[str, Any]]] = []
    current_group: list[dict[str, Any]] = []

    for block in blocks:
        if not current_group:
            current_group.append(block)
            continue

        prev = current_group[-1]
        prev_box = prev["bbox_group"]
        box = block["bbox_group"]

        prev_bottom = prev_box[3]
        current_top = box[1]
        vertical_gap = current_top - prev_bottom

        prev_center_x = (prev_box[0] + prev_box[2]) / 2
        current_center_x = (box[0] + box[2]) / 2
        horizontal_distance = abs(current_center_x - prev_center_x)

        prev_height = prev_box[3] - prev_box[1]
        current_height = box[3] - box[1]
        max_gap = max(28, int(min(prev_height, current_height) * 0.9))
        max_horizontal_jump = max(260, int(max(prev_box[2] - prev_box[0], box[2] - box[0]) * 1.15))

        if vertical_gap <= max_gap and horizontal_distance <= max_horizontal_jump:
            current_group.append(block)
        else:
            groups.append(current_group)
            current_group = [block]

    if current_group:
        groups.append(current_group)

    return groups


def ensure_debug_dir(path: str | None) -> str | None:
    if not path:
        return None

    os.makedirs(path, exist_ok=True)
    return path


def detect_text_boxes(model: YOLO, image: np.ndarray) -> list[list[int]]:
    img_h, img_w = image.shape[:2]
    raw_bboxes: list[dict[str, Any]] = []

    step = max(1, SLICE_HEIGHT - SLICE_OVERLAP)
    slice_starts = list(range(0, img_h, step))

    for start_y in slice_starts:
        end_y = min(start_y + SLICE_HEIGHT, img_h)
        slice_img = image[start_y:end_y, :]
        results = model(slice_img, verbose=False, conf=YOLO_CONFIDENCE)

        for result in results:
            for box in result.boxes:
                x1, y1, x2, y2 = box.xyxy[0].tolist()
                clipped = clip_box(
                    [int(x1), int(y1) + start_y, int(x2), int(y2) + start_y],
                    img_w,
                    img_h,
                )
                if clipped is None:
                    continue

                raw_bboxes.append(
                    {
                        "bbox": clipped,
                        "conf": float(box.conf[0]),
                    }
                )

    # Passata 1 – merge greedy per confidence decrescente
    merged_bboxes: list[list[int]] = []
    for item in sorted(raw_bboxes, key=lambda row: row["conf"], reverse=True):
        candidate = item["bbox"]
        matched = False
        for idx, existing in enumerate(merged_bboxes):
            if boxes_should_merge(candidate, existing):
                merged_bboxes[idx] = merge_box_pair(candidate, existing)
                matched = True
                break
        if not matched:
            merged_bboxes.append(candidate)

    # Passata 2 – consolidamento iterativo per catturare merge transitivi
    merged_bboxes = _consolidate_merges(merged_bboxes)

    return sort_boxes_reading_order(merged_bboxes)


def process_single_crop(
    reader: easyocr.Reader,
    image: np.ndarray,
    img_w: int,
    img_h: int,
    box_data: tuple[int, list[int]],
    debug_dir: str | None,
) -> dict[str, Any] | None:
    index, box = box_data
    x1, y1, x2, y2 = box

    pad_x = 10
    pad_y = 8
    cx1 = max(0, x1 - pad_x)
    cy1 = max(0, y1 - pad_y)
    cx2 = min(img_w, x2 + pad_x)
    cy2 = min(img_h, y2 + pad_y)

    crop = image[cy1:cy2, cx1:cx2]
    if crop.shape[0] < 10 or crop.shape[1] < 10:
        return None

    candidate = choose_best_ocr_text(reader, crop)
    if len(candidate.text.strip()) <= 1:
        return None

    text_type = infer_text_type(candidate.text, box)

    result = {
        "group_id": index + 1,
        "bbox_group": [x1, y1, x2, y2],
        "original_text": candidate.text,
        "translated_text": "",
        "text_type": text_type,
        "color_hex": "#000000",
        "isItalic": text_type == "thought",
        "isBold": text_type == "narration",
        "hasOutline": text_type == "narration",
        "ocr_confidence": round(candidate.confidence, 4),
        "reading_order": index,
    }

    if debug_dir:
        debug_name = f"{index + 1:03d}_{x1}_{y1}_{x2}_{y2}.png"
        cv2.imwrite(os.path.join(debug_dir, debug_name), crop)

    return result


def main() -> None:
    args = parse_args()

    image_path = args.image
    output_json = args.output
    debug_dir = ensure_debug_dir(args.debug_dir)

    print("[Python OCR] FASE 1: YOLO Detection...", flush=True)
    model = YOLO(args.model)
    image = cv2.imread(image_path)

    if image is None:
        print(f"[Python OCR] ERRORE: Immagine non trovata: {image_path}", flush=True)
        sys.exit(1)

    img_h, img_w = image.shape[:2]
    merged_bboxes = detect_text_boxes(model, image)

    print(
        f"[Python OCR] FASE 2: Lettura Testo con EasyOCR su {len(merged_bboxes)} box...",
        flush=True,
    )

    reader = easyocr.Reader(["en"], gpu=True)
    output_data: list[dict[str, Any]] = []

    box_data_list = list(enumerate(merged_bboxes))

    if MAX_WORKERS > 1:
        with concurrent.futures.ThreadPoolExecutor(max_workers=MAX_WORKERS) as executor:
            results = list(
                executor.map(
                    lambda item: process_single_crop(
                        reader=reader,
                        image=image,
                        img_w=img_w,
                        img_h=img_h,
                        box_data=item,
                        debug_dir=debug_dir,
                    ),
                    box_data_list,
                )
            )
    else:
        results = [
            process_single_crop(
                reader=reader,
                image=image,
                img_w=img_w,
                img_h=img_h,
                box_data=item,
                debug_dir=debug_dir,
            )
            for item in box_data_list
        ]

    for res in results:
        if res is not None:
            output_data.append(res)

    translation_groups = build_translation_groups(output_data)
    for group_index, group in enumerate(translation_groups, start=1):
        joined = " ".join(block["original_text"] for block in group).strip()
        for block in group:
            block["translation_group"] = group_index
            block["translation_group_text"] = joined

    with open(output_json, "w", encoding="utf-8") as f:
        json.dump(output_data, f, indent=4, ensure_ascii=False)

    print("[Python OCR] Finito! Il file JSON è pronto.", flush=True)


if __name__ == "__main__":
    main()
