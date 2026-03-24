import argparse
import cv2
import json
import os
from ultralytics import YOLO
import easyocr
import concurrent.futures

parser = argparse.ArgumentParser()
parser.add_argument('--image', required=True)
parser.add_argument('--output', required=True)
args = parser.parse_args()

IMAGE_PATH = args.image
OUTPUT_JSON = args.output
YOLO_MODEL_PATH = "comic-text-segmenter.pt"
SLICE_HEIGHT = 1500
SLICE_OVERLAP = 200

# --- FASE 1: YOLO DETECTION ---
print("[Python OCR] FASE 1: YOLO Detection...")
model = YOLO(YOLO_MODEL_PATH)
image = cv2.imread(IMAGE_PATH)
if image is None:
    raise FileNotFoundError(f"Immagine non trovata: {IMAGE_PATH}")
img_h, img_w = image.shape[:2]

raw_bboxes = []
slice_starts = list(range(0, img_h, SLICE_HEIGHT - SLICE_OVERLAP))
for start_y in slice_starts:
    end_y = min(start_y + SLICE_HEIGHT, img_h)
    slice_img = image[start_y:end_y, :]
    results = model(slice_img, verbose=False, conf=0.15)
    for result in results:
        for box in result.boxes:
            x1, y1, x2, y2 = box.xyxy[0].tolist()
            raw_bboxes.append({
                "bbox": [int(x1), int(y1) + start_y, int(x2), int(y2) + start_y],
                "conf": float(box.conf[0])
            })

# Unione dei box sovrapposti
def box_area(b): return max(0, b[2]-b[0]) * max(0, b[3]-b[1])
def box_intersection(b1, b2):
    return max(0, min(b1[2], b2[2]) - max(b1[0], b2[0])) * max(0, min(b1[3], b2[3]) - max(b1[1], b2[1]))

merged_bboxes = []
for item in sorted(raw_bboxes, key=lambda x: x["conf"], reverse=True):
    box = item["bbox"]
    matched = False
    for m in merged_bboxes:
        inter = box_intersection(box, m)
        if inter > 0 and (inter / box_area(box) > 0.2 or inter / box_area(m) > 0.2):
            m[0], m[1] = min(m[0], box[0]), min(m[1], box[1])
            m[2], m[3] = max(m[2], box[2]), max(m[3], box[3])
            matched = True
            break
    if not matched:
        merged_bboxes.append(box)

merged_bboxes.sort(key=lambda x: x[1])

# --- FASE 2: EASYOCR + MULTI-THREADING ---
print(f"[Python OCR] FASE 2: Lettura Testo con EasyOCR su {len(merged_bboxes)} box (Multi-threading)...")

# Inizializza il lettore (imposta la lingua a Inglese)
reader = easyocr.Reader(['en'], gpu=True) 
output_data = []

# Funzione per elaborare un singolo crop (eseguita dai thread in parallelo)
def process_crop(box_data):
    index, box = box_data
    x1, y1, x2, y2 = box
    pad = 8
    cx1, cy1 = max(0, x1 - pad), max(0, y1 - pad)
    cx2, cy2 = min(img_w - 1, x2 + pad), min(img_h - 1, y2 + pad)
    
    crop = image[cy1:cy2, cx1:cx2]
    if crop.shape[0] < 10 or crop.shape[1] < 10:
        return None

    # EasyOCR legge il testo
    results = reader.readtext(crop, detail=0)
    text = " ".join(results).strip()
    text = " ".join(text.split()) # Rimuove spazi doppi

    if len(text) > 1: # Ignoriamo i blocchi con una singola lettera insignificante
        return {
            "group_id": index + 1,
            "bbox_group": [x1, y1, x2, y2],
            "original_text": text,
            "translated_text": "",
            "text_type": "dialogue", 
            "color_hex": "#000000"
        }
    return None

# Usa il ThreadPoolExecutor per eseguire le letture in parallelo
box_data_list = list(enumerate(merged_bboxes))
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
    # Mappa la funzione sui dati
    results = list(executor.map(process_crop, box_data_list))

# Filtra i risultati nulli e aggiungili all'output
for res in results:
    if res is not None:
        output_data.append(res)

# Salva il file JSON
with open(OUTPUT_JSON, 'w', encoding='utf-8') as f:
    json.dump(output_data, f, indent=4, ensure_ascii=False)

print("[Python OCR] Finito! Il file JSON è pronto.")
