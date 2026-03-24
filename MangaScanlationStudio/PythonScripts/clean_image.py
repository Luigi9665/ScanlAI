import argparse
import json
import os
import sys
from typing import Any

import cv2
import numpy as np
from PIL import Image
from simple_lama_inpainting import SimpleLama

# ── Parametri maschera ──────────────────────────────────────────────────────
PAD_PX = 8                 # Padding attorno a ogni bbox.
#                            Ridotto da 14 → 8: meno espansione iniziale, il bordo
#                            del balloon di pensiero rimane fuori dalla maschera.

CLOSE_KERNEL_SIZE = 5      # Morphological close: riempie micro-buchi tra caratteri
#                            adiacenti. Ridotto da 7 → 5 perché kernel più piccolo
#                            è sufficiente per la tipica spaziatura OCR.

# La vecchia costante DILATE_KERNEL_SIZE = 11 (globale) è stata rimossa.
# La dilatazione ora è PER-COMPONENTE ADATTIVA: ogni blob di testo riceve un
# kernel proporzionale alla propria area, così le lettere piccole (balloon a
# nuvoletta) ottengono 2-3 px invece di 5, mentre blocchi più grandi arrivano
# a max 7 px. Questo preserva i bordi irregolari dei balloon di pensiero.
# ────────────────────────────────────────────────────────────────────────────


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Batch inpainting per MangaScanlationStudio")
    parser.add_argument("--json", required=True, help="Percorso del JSON del capitolo")
    return parser.parse_args()


def load_payload(json_path: str) -> list[dict[str, Any]]:
    with open(json_path, "r", encoding="utf-8") as f:
        payload = json.load(f)

    if isinstance(payload, dict):
        return payload.get("Panels", payload.get("panels", []))
    if isinstance(payload, list):
        return payload

    raise ValueError(f"Formato JSON non riconosciuto in {json_path}")


def get_output_path(image_path: str) -> str:
    base, ext = os.path.splitext(image_path)
    return f"{base}_cleaned{ext}"


def _adaptive_dilate(mask: np.ndarray) -> np.ndarray:
    """
    Dilatazione adattiva per-componente connessa.

    Perché non una singola dilation globale?
    ─────────────────────────────────────────
    Un kernel fisso (es. 11×11 = ~5 px per lato) espande OGNI regione della
    maschera della stessa quantità, indipendentemente da quanto piccola essa sia.
    Nei balloon di pensiero (a nuvoletta/frastagliati) le lettere sono spesso
    piccole e isolate, e 5 px di dilation globale raggiunge facilmente il bordo
    irregolare del balloon, facendo credere a LaMa che quella zona sia da
    inpaintare — con il risultato di "cancellare" il bordo caratteristico.

    Soluzione: ogni connected component riceve un kernel proporzionale alla
    propria area (pixel²), scalato con radice quadrata e clippato tra 2 e 7 px:
      - Blob piccolo (≤ 400 px²)  → radius 2 px  (lettera singola, balloncino)
      - Blob medio   (~2500 px²)  → radius 4 px
      - Blob grande  (≥ 9000 px²) → radius 6-7 px (blocco di testo compatto)

    Questo preserva i bordi dei balloon di pensiero senza rinunciare alla
    copertura delle sbavature sui blocchi di dialogo più grandi.
    """
    n_labels, labels, stats, _ = cv2.connectedComponentsWithStats(
        mask, connectivity=8
    )
    result = np.zeros_like(mask)
    for lbl in range(1, n_labels):  # label 0 = sfondo
        area = int(stats[lbl, cv2.CC_STAT_AREA])
        # radius ∝ sqrt(area)/25, clippato [2, 7]
        radius = int(np.clip(np.sqrt(area) / 25.0, 2, 7))
        k_size = 2 * radius + 1
        component = np.where(labels == lbl, np.uint8(255), np.uint8(0))
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k_size, k_size))
        result = cv2.bitwise_or(result, cv2.dilate(component, k))
    return result


def build_inpaint_mask(
    text_blocks: list[dict[str, Any]],
    img_w: int,
    img_h: int,
) -> np.ndarray | None:
    """
    Costruisce la maschera binaria (uint8, 0/255) per LaMa.

    Pipeline (aggiornata per preservare i bordi dei balloon di pensiero):
    ────────────────────────────────────────────────────────────────────
      1. RETTANGOLO con padding ridotto (PAD_PX = 8, era 14).
         Meno padding iniziale = la maschera parte già più lontana dal bordo.

      2. MORPHOLOGICAL CLOSE (kernel 5×5, era 7×7).
         Riempie i micro-buchi tra caratteri adiacenti della stessa parola
         senza espandersi troppo verso l'esterno.

      3. DILATION ADATTIVA per-componente (_adaptive_dilate).
         Sostituisce la vecchia dilation globale con kernel fisso 11×11 (~5 px).
         Ora ogni blob di testo viene espanso proporzionalmente alla sua area:
         le lettere piccole di un balloon a nuvoletta ricevono solo 2 px di
         espansione invece di 5, preservando il tratto nero irregolare del bordo.

    Ritorna None se nessun blocco valido è presente nel panel.
    """
    mask = np.zeros((img_h, img_w), dtype=np.uint8)
    has_text = False

    for block in text_blocks:
        x1 = block.get("x1", block.get("X1"))
        y1 = block.get("y1", block.get("Y1"))
        x2 = block.get("x2", block.get("X2"))
        y2 = block.get("y2", block.get("Y2"))

        if any(v is None for v in (x1, y1, x2, y2)):
            continue

        x1, y1, x2, y2 = int(x1), int(y1), int(x2), int(y2)
        if x2 <= x1 or y2 <= y1:
            continue

        mx1 = max(0, x1 - PAD_PX)
        my1 = max(0, y1 - PAD_PX)
        mx2 = min(img_w - 1, x2 + PAD_PX)
        my2 = min(img_h - 1, y2 + PAD_PX)

        cv2.rectangle(mask, (mx1, my1), (mx2, my2), 255, cv2.FILLED)
        has_text = True

    if not has_text:
        return None

    # Step 2 – closing: chiude buchi interni tra caratteri adiacenti
    close_k = cv2.getStructuringElement(
        cv2.MORPH_RECT, (CLOSE_KERNEL_SIZE, CLOSE_KERNEL_SIZE)
    )
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, close_k)

    # Step 3 – dilation adattiva: ogni componente espansa proporzionalmente
    #           alla propria area; balloon piccoli → espansione minima (2 px)
    mask = _adaptive_dilate(mask)

    return mask


def process_panel(
    simple_lama: SimpleLama,
    panel: dict[str, Any],
    index: int,
    total: int,
) -> str | None:
    """
    Elabora un singolo panel: carica l'immagine, costruisce la maschera,
    esegue l'inpainting e salva il risultato.
    Ritorna il percorso dell'output o None in caso di errore.
    """
    image_path: str | None = (
        panel.get("imagePath")
        or panel.get("ImagePath")
        or panel.get("originalImagePath")
        or panel.get("OriginalImagePath")
    )

    if not image_path:
        print(
            f"[Pulizia Immagini] Panel {index + 1}/{total}: percorso immagine mancante. Salto.",
            flush=True,
        )
        return None

    if not os.path.exists(image_path):
        print(
            f"[Pulizia Immagini] Panel {index + 1}/{total}: file non trovato → {image_path}",
            flush=True,
        )
        return None

    output_path = get_output_path(image_path)

    img_bgr = cv2.imread(image_path)
    if img_bgr is None:
        print(
            f"[Pulizia Immagini] Panel {index + 1}/{total}: impossibile leggere {image_path}",
            flush=True,
        )
        return None

    img_h, img_w = img_bgr.shape[:2]
    text_blocks: list[dict[str, Any]] = panel.get(
        "textBlocks", panel.get("TextBlocks", [])
    )

    mask = build_inpaint_mask(text_blocks, img_w, img_h)

    if mask is not None:
        filename = os.path.basename(image_path)
        print(
            f"[Pulizia Immagini] Inpainting {filename} "
            f"({index + 1}/{total}, {len(text_blocks)} blocchi)...",
            flush=True,
        )
        img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
        pil_img = Image.fromarray(img_rgb)
        pil_mask = Image.fromarray(mask)
        result_pil = simple_lama(pil_img, pil_mask)
        img_bgr = cv2.cvtColor(np.array(result_pil), cv2.COLOR_RGB2BGR)

    ok = cv2.imwrite(output_path, img_bgr)
    if not ok:
        print(
            f"[Pulizia Immagini] ERRORE: impossibile salvare {output_path}",
            flush=True,
        )
        return None

    print(
        f"[Pulizia Immagini] Salvata → {os.path.basename(output_path)}",
        flush=True,
    )
    return output_path


def main() -> None:
    args = parse_args()

    print("[Pulizia Immagini] Avvio processo inpainting...", flush=True)

    try:
        chapter_data = load_payload(args.json)
    except Exception as exc:
        print(f"[Pulizia Immagini] Errore lettura JSON: {exc}", flush=True)
        sys.exit(1)

    total_panels = len(chapter_data)
    print(f"[Pulizia Immagini] {total_panels} panel da elaborare.", flush=True)

    print("[Pulizia Immagini] Caricamento modello LaMa in GPU...", flush=True)
    simple_lama = SimpleLama()

    success_count = 0
    for i, panel in enumerate(chapter_data):
        try:
            result = process_panel(simple_lama, panel, i, total_panels)
            if result is not None:
                success_count += 1
        except Exception as exc:
            print(f"[Pulizia Immagini] ERRORE panel {i + 1}: {exc}", flush=True)

    print(
        f"[Pulizia Immagini] Batch completato: {success_count}/{total_panels} panel elaborati con successo.",
        flush=True,
    )


if __name__ == "__main__":
    main()
