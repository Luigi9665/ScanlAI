import os
import sys
import json
import cv2
import numpy as np
from PIL import Image
import logging

# Setup Logging per debug
logging.basicConfig(level=logging.INFO, format='%(levelname)s: %(message)s')

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Template multipli del logo Asurascans
TEMPLATE_FILES = [
    "asura_logo_1.png",
    "asura_logo_2.png",
    "asura_logo_3.png",
    "asura_logo_4.png",
    "asura_logo_5.png",
]

# Cerchiamo nell'ultimo 80% dell'immagine (invece del 45% precedente)
SEARCH_FROM_PERCENT = 0.20
# Confidenza un po' più bassa per accettare match imperfetti
CONFIDENCE_THRESHOLD = 0.5

def find_best_asura_logo_bbox(pil_image, panel_name):
    img_rgba = pil_image.convert("RGBA")
    img_rgb = cv2.cvtColor(np.array(img_rgba), cv2.COLOR_RGBA2BGR)
    img_h, img_w = img_rgb.shape[:2]

    img_gray = cv2.cvtColor(img_rgb, cv2.COLOR_BGR2GRAY)

    best_conf = 0.0
    best_bbox = None

    start_y = int(img_h * SEARCH_FROM_PERCENT)
    roi = img_gray[start_y:, :]

    template_found = False

    for tmpl_name in TEMPLATE_FILES:
        tmpl_path = os.path.join(BASE_DIR, tmpl_name)
        if not os.path.exists(tmpl_path):
            continue
        
        template_found = True
        template = cv2.imread(tmpl_path, cv2.IMREAD_COLOR)
        if template is None:
            logging.warning(f"Impossibile leggere il template: {tmpl_path}")
            continue

        tmpl_gray = cv2.cvtColor(template, cv2.COLOR_BGR2GRAY)
        th, tw = tmpl_gray.shape[:2]

        # Controlliamo che il template non sia più grande della ROI
        if th > roi.shape[0] or tw > roi.shape[1]:
            logging.warning(f"Template {tmpl_name} troppo grande per l'immagine {panel_name}")
            continue

        res = cv2.matchTemplate(roi, tmpl_gray, cv2.TM_CCOEFF_NORMED)
        _, max_val, _, max_loc = cv2.minMaxLoc(res)

        if max_val > best_conf:
            best_conf = max_val
            x = max_loc[0]
            y = start_y + max_loc[1]
            best_bbox = (x, y, tw, th)

    if not template_found:
        logging.error("NESSUN TEMPLATE TROVATO NELLA CARTELLA DELLO SCRIPT!")

    if best_conf < CONFIDENCE_THRESHOLD:
        logging.info(f"[{panel_name}] Nessun match valido (migliore confidenza: {best_conf:.2f})")
        return None, float(best_conf)

    logging.info(f"[{panel_name}] Logo trovato! Confidenza: {best_conf:.2f} a ({best_bbox[0]}, {best_bbox[1]})")
    return best_bbox, float(best_conf)

def main():
    if len(sys.argv) < 3:
        logging.error("Uso: python detect_watermarks_batch.py <input.json> <output.json>")
        sys.exit(1)

    input_json_path = sys.argv[1]
    output_json_path = sys.argv[2]

    logging.info(f"Avvio detection. Input: {input_json_path}")

    with open(input_json_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    results = []

    for panel in data.get("panels", []):
        panel_id = panel.get("panelId")
        image_path = panel.get("imagePath")
        
        panel_name = os.path.basename(image_path) if image_path else "Sconosciuto"

        if not os.path.exists(image_path):
            logging.error(f"File immagine non trovato: {image_path}")
            results.append({
                "panelId": panel_id,
                "x": None, "y": None, "width": None, "height": None,
                "confidence": 0.0
            })
            continue

        try:
            pil_img = Image.open(image_path).convert("RGBA")
            bbox, conf = find_best_asura_logo_bbox(pil_img, panel_name)

            if bbox:
                x, y, w, h = bbox
                results.append({
                    "panelId": panel_id,
                    "x": int(x), "y": int(y), "width": int(w), "height": int(h),
                    "confidence": conf
                })
            else:
                results.append({
                    "panelId": panel_id,
                    "x": None, "y": None, "width": None, "height": None,
                    "confidence": conf
                })
        except Exception as e:
            logging.error(f"Errore elaborazione {panel_name}: {str(e)}")
            results.append({
                "panelId": panel_id,
                "x": None, "y": None, "width": None, "height": None,
                "confidence": 0.0
            })

    # Scriviamo il risultato nel JSON di output
    with open(output_json_path, "w", encoding="utf-8") as f:
        json.dump({"results": results}, f, ensure_ascii=False, indent=2)
    
    logging.info("Elaborazione completata.")

if __name__ == "__main__":
    main()
