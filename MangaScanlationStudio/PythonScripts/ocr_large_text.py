"""
ocr_large_text.py — Rilevamento di regioni di testo grande non catturate dall'OCR principale.

Usa morfologia OpenCV (senza ML) per trovare blob di testo enorme che il modello YOLO
ignora: testo shout a piena pagina, SFX decorativi, grida con font brush, ecc.

Output: lista di regioni in formato OcrResultDto-compatibile.
  - original_text è sempre vuoto → il testo viene inserito manualmente dall'utente.
  - needs_manual_input = True segnala al backend di marcare il TextBlock con NeedsReview = true.

Argomenti:
  --image           Path immagine panel (JPG/PNG)
  --output          Path JSON di output
  --existing-boxes  Path JSON con box già rilevati [[x1,y1,x2,y2], ...]  (opzionale)
"""

import argparse
import json
import os
import sys

import cv2
import numpy as np


# ── Parametri (valori relativi all'immagine, non fissi in px) ─────────────────

# Area minima come fraction dell'area immagine
MIN_AREA_RATIO   = 0.018   # 1.8% dell'immagine — filtra art/decorazioni piccole
MIN_AREA_ABS     = 12_000  # minimo assoluto (px²) per immagini molto piccole

# Area massima: ignora blob che coprono quasi tutta l'immagine (sfondi, pagine splash)
MAX_AREA_RATIO   = 0.65

# Lato minimo del bounding box
MIN_SIDE_RATIO   = 0.04    # 4% del lato più corto dell'immagine
MIN_SIDE_ABS     = 40      # px

# Aspect ratio (h / w) del bounding box
MIN_ASPECT       = 0.10    # esclude linee orizzontali sottilissime (es. speed lines fuse)
MAX_ASPECT       = 9.0     # esclude strisce verticali

# Soglie di binarizzazione
DARK_THRESH      = 85      # testo scuro su sfondo chiaro
LIGHT_THRESH     = 190     # testo chiaro/colorato su sfondo scuro

# Morfologia closing — prima passata (unisce lettere orizzontalmente)
CLOSE1_W_RATIO   = 0.07    # 7% della larghezza immagine
CLOSE1_H_RATIO   = 0.015   # 1.5% dell'altezza immagine

# Morfologia closing — seconda passata (unisce righe dello stesso blocco)
CLOSE2_W_RATIO   = 0.015
CLOSE2_H_RATIO   = 0.05

# Dilatazione finale (espande bbox per includere pixel bordo)
DILATE_RATIO     = 0.008   # 0.8% della dimensione minore

# Overlap: se IoU o containment con un box esistente supera questa soglia → skip
OVERLAP_IOU_THR  = 0.20
CONTAIN_THR      = 0.45    # se >45% del nuovo box è già coperto → skip

# Merge tra candidati
MERGE_IOU_THR    = 0.25    # unisce candidati sovrapposti tra loro

# ID base per evitare collisioni con YOLO (che usa ID bassi)
BASE_GROUP_ID    = 9000


# ── Helpers geometrici ────────────────────────────────────────────────────────

def iou(a, b):
    ix1 = max(a[0], b[0]); iy1 = max(a[1], b[1])
    ix2 = min(a[2], b[2]); iy2 = min(a[3], b[3])
    inter = max(0, ix2 - ix1) * max(0, iy2 - iy1)
    if inter == 0:
        return 0.0
    area_a = max(1, (a[2] - a[0]) * (a[3] - a[1]))
    area_b = max(1, (b[2] - b[0]) * (b[3] - b[1]))
    return inter / (area_a + area_b - inter)


def contained_fraction(inner, outer):
    """Quanto di `inner` è contenuto in `outer` (0.0 – 1.0)."""
    ix1 = max(inner[0], outer[0]); iy1 = max(inner[1], outer[1])
    ix2 = min(inner[2], outer[2]); iy2 = min(inner[3], outer[3])
    inter = max(0, ix2 - ix1) * max(0, iy2 - iy1)
    area_inner = max(1, (inner[2] - inner[0]) * (inner[3] - inner[1]))
    return inter / area_inner


def overlaps_existing(box, existing):
    for eb in existing:
        if iou(box, eb) > OVERLAP_IOU_THR:
            return True
        if contained_fraction(box, eb) > CONTAIN_THR:
            return True
    return False


def merge_boxes(boxes, iou_thr):
    """Iterative merge: unisce box sovrapposti fino a stabilità."""
    if not boxes:
        return []
    result = [list(b) for b in boxes]
    changed = True
    while changed:
        changed = False
        merged = [False] * len(result)
        new_result = []
        for i in range(len(result)):
            if merged[i]:
                continue
            cur = result[i][:]
            for j in range(i + 1, len(result)):
                if merged[j]:
                    continue
                if (iou(cur, result[j]) > iou_thr or
                        contained_fraction(result[j], cur) > 0.4 or
                        contained_fraction(cur, result[j]) > 0.4):
                    cur = [
                        min(cur[0], result[j][0]),
                        min(cur[1], result[j][1]),
                        max(cur[2], result[j][2]),
                        max(cur[3], result[j][3]),
                    ]
                    merged[j] = True
                    changed = True
            new_result.append(cur)
            merged[i] = True
        result = new_result
    return result


# ── Detection ─────────────────────────────────────────────────────────────────

def detect_candidates(img_bgr):
    h, w = img_bgr.shape[:2]
    img_area = h * w
    short_side = min(h, w)

    # Calcola dimensioni kernel proporzionali all'immagine
    kw1 = max(5, int(w * CLOSE1_W_RATIO))
    kh1 = max(3, int(h * CLOSE1_H_RATIO))
    kw2 = max(3, int(w * CLOSE2_W_RATIO))
    kh2 = max(5, int(h * CLOSE2_H_RATIO))
    kd  = max(3, int(short_side * DILATE_RATIO))

    min_area = max(MIN_AREA_ABS, int(img_area * MIN_AREA_RATIO))
    min_side = max(MIN_SIDE_ABS, int(short_side * MIN_SIDE_RATIO))

    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)

    all_candidates = []

    for mode in ("dark_on_light", "light_on_dark"):
        if mode == "dark_on_light":
            _, binary = cv2.threshold(gray, DARK_THRESH, 255, cv2.THRESH_BINARY_INV)
        else:
            _, binary = cv2.threshold(gray, LIGHT_THRESH, 255, cv2.THRESH_BINARY)

        # Prima chiusura: unisce pixel di lettere adiacenti orizzontalmente
        k1 = cv2.getStructuringElement(cv2.MORPH_RECT, (kw1, kh1))
        closed = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, k1)

        # Seconda chiusura: unisce righe adiacenti verticalmente
        k2 = cv2.getStructuringElement(cv2.MORPH_RECT, (kw2, kh2))
        closed = cv2.morphologyEx(closed, cv2.MORPH_CLOSE, k2)

        # Piccola dilatazione per espandere i bbox
        kd_el = cv2.getStructuringElement(cv2.MORPH_RECT, (kd, kd))
        dilated = cv2.dilate(closed, kd_el, iterations=1)

        contours, _ = cv2.findContours(dilated, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area < min_area or area > img_area * MAX_AREA_RATIO:
                continue

            x, y, bw, bh = cv2.boundingRect(cnt)
            x  = max(0, x);  y  = max(0, y)
            bw = min(bw, w - x); bh = min(bh, h - y)

            if bw < min_side or bh < min_side:
                continue

            aspect = bh / max(1.0, float(bw))
            if aspect < MIN_ASPECT or aspect > MAX_ASPECT:
                continue

            all_candidates.append([x, y, x + bw, y + bh])

    return all_candidates


# ── Main ──────────────────────────────────────────────────────────────────────

def parse_args():
    parser = argparse.ArgumentParser(description="Rilevamento testo grande non catturato dall'OCR principale")
    parser.add_argument("--image",          required=True, help="Path immagine panel")
    parser.add_argument("--output",         required=True, help="Path JSON output")
    parser.add_argument("--existing-boxes", default=None,  help="Path JSON box già rilevati")
    return parser.parse_args()


def main():
    args = parse_args()

    # Carica box già rilevati (per evitare duplicati)
    existing_boxes = []
    if args.existing_boxes and os.path.exists(args.existing_boxes):
        try:
            with open(args.existing_boxes, encoding="utf-8") as f:
                existing_boxes = json.load(f)
        except Exception as e:
            print(f"LargeTextOCR: errore lettura existing-boxes: {e}", flush=True)

    if not os.path.exists(args.image):
        print(f"LargeTextOCR: immagine non trovata -> {args.image}", flush=True)
        with open(args.output, "w", encoding="utf-8") as f:
            json.dump([], f)
        sys.exit(0)

    img = cv2.imread(args.image)
    if img is None:
        print(f"LargeTextOCR: impossibile leggere immagine -> {args.image}", flush=True)
        with open(args.output, "w", encoding="utf-8") as f:
            json.dump([], f)
        sys.exit(0)

    print(
        f"LargeTextOCR: analisi {os.path.basename(args.image)} "
        f"({img.shape[1]}x{img.shape[0]}px), {len(existing_boxes)} box esistenti",
        flush=True,
    )

    # Rilevamento candidati
    candidates = detect_candidates(img)

    # Rimuovi candidati sovrapposti con box già rilevati dall'OCR principale
    candidates = [b for b in candidates if not overlaps_existing(b, existing_boxes)]

    # Merge tra candidati sovrapposti tra loro
    candidates = merge_boxes(candidates, MERGE_IOU_THR)

    # Filtra per dimensione minima dopo merge (per sicurezza)
    h, w = img.shape[:2]
    short_side = min(h, w)
    min_side = max(MIN_SIDE_ABS, int(short_side * MIN_SIDE_RATIO))
    candidates = [b for b in candidates if (b[2]-b[0]) >= min_side and (b[3]-b[1]) >= min_side]

    # Ordina per reading order: top → bottom (step 100px), left → right
    candidates.sort(key=lambda b: (b[1] // 100, b[0]))

    # Costruisci output compatibile con OcrResultDto
    results = []
    for idx, box in enumerate(candidates):
        results.append({
            "group_id":          BASE_GROUP_ID + idx,
            "bbox_group":        [box[0], box[1], box[2], box[3]],
            "original_text":     "",
            "translated_text":   "",
            "text_type":         "dialogue",
            "color_hex":         "#000000",
            "ocr_confidence":    0.0,
            "reading_order":     BASE_GROUP_ID + idx,
            "needs_manual_input": True,
        })

    if results:
        print(f"LargeTextOCR: trovate {len(results)} regioni di testo grande", flush=True)
    else:
        print("LargeTextOCR: nessuna regione di testo grande rilevata", flush=True)

    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)

    sys.exit(0)


if __name__ == "__main__":
    main()
