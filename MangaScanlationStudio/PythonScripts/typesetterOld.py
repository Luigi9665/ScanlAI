import argparse
import json
import os
from typing import Any

from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser(description="Batch typesetting & branding")
parser.add_argument("--json", required=True, help="Percorso del JSON del capitolo")
args = parser.parse_args()

print("Typesetting: Avvio processo...", flush=True)

try:
    with open(args.json, "r", encoding="utf-8") as f:
        chapter_data = json.load(f)
except Exception as e:
    print(f"Typesetting: Errore lettura JSON: {e}", flush=True)
    raise SystemExit(1)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FONT_REGULAR = os.path.join(BASE_DIR, "animeace2_reg.ttf")
FONT_ITALIC = os.path.join(BASE_DIR, "animeace2_ita.ttf")
FONT_BOLD = os.path.join(BASE_DIR, "animeace2_bld.ttf")

LOGO_PATH = os.path.join(BASE_DIR, "aithon_scan_logo.png")
CREDITS_PATH = os.path.join(BASE_DIR, "aithon_credits.png")

DEBUG_BOXES = os.getenv("TYPESETTER_DEBUG_BOXES", "0") == "1"

if not os.path.exists(FONT_REGULAR):
    FONT_REGULAR = "arial.ttf"
if not os.path.exists(FONT_ITALIC):
    FONT_ITALIC = FONT_REGULAR
if not os.path.exists(FONT_BOLD):
    FONT_BOLD = FONT_REGULAR


def hex_to_rgb(color_hex: str | None) -> tuple[int, int, int]:
    color_hex = (color_hex or "#000000").lstrip("#")
    if len(color_hex) != 6:
        return (0, 0, 0)

    try:
        return tuple(int(color_hex[i : i + 2], 16) for i in (0, 2, 4))
    except Exception:
        return (0, 0, 0)


def get_font(font_size: int, is_italic: bool = False, is_bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    font_path = FONT_REGULAR
    if is_bold:
        font_path = FONT_BOLD
    elif is_italic:
        font_path = FONT_ITALIC

    try:
        return ImageFont.truetype(font_path, font_size)
    except Exception:
        return ImageFont.load_default()


def get_text_from_block(block: dict[str, Any]) -> str:
    """
    Usa prima translatedText, poi text, poi originalText.
    Così il file resta compatibile sia con JSON vecchi sia con quelli nuovi.
    """
    return (
        str(block.get("translatedText") or "")
        or str(block.get("text") or "")
        or str(block.get("originalText") or "")
    ).strip()


def wrap_single_paragraph(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    max_width: int,
) -> list[str]:
    words = text.split()
    if not words:
        return []

    lines: list[str] = []
    current_line: list[str] = []

    for word in words:
        candidate = " ".join(current_line + [word])
        width = draw.textlength(candidate, font=font)

        if width <= max_width:
            current_line.append(word)
        else:
            if current_line:
                lines.append(" ".join(current_line))
                current_line = [word]
            else:
                lines.append(word)

    if current_line:
        lines.append(" ".join(current_line))

    return lines


def wrap_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    max_width: int,
) -> list[str]:
    """
    Supporta anche newline espliciti.
    """
    paragraphs = text.splitlines() or [text]
    wrapped_lines: list[str] = []

    for idx, paragraph in enumerate(paragraphs):
        if paragraph.strip():
            wrapped_lines.extend(wrap_single_paragraph(draw, paragraph.strip(), font, max_width))
        else:
            wrapped_lines.append("")

        if idx < len(paragraphs) - 1 and paragraph.strip():
            pass

    return wrapped_lines


def draw_text_in_box(
    draw: ImageDraw.ImageDraw,
    text: str,
    x1: int,
    y1: int,
    x2: int,
    y2: int,
    color: tuple[int, int, int],
    is_italic: bool = False,
    is_bold: bool = False,
    outline: bool = False,
) -> None:
    box_width = x2 - x1
    box_height = y2 - y1

    if box_width <= 0 or box_height <= 0 or not text.strip():
        return

    best_font: ImageFont.FreeTypeFont | ImageFont.ImageFont | None = None
    best_lines: list[str] = []
    best_line_height = 0

    inner_padding_x = 12
    inner_padding_y = 12
    max_text_width = max(1, box_width - inner_padding_x)
    max_text_height = max(1, box_height - inner_padding_y)

    for font_size in range(42, 9, -2):
        font = get_font(font_size, is_italic=is_italic, is_bold=is_bold)
        lines = wrap_text(draw, text, font, max_width=max_text_width)

        if not lines:
            continue

        line_height = int(font_size * 1.22)
        total_height = len(lines) * line_height
        widest_line = max(int(draw.textlength(line, font=font)) for line in lines if line is not None)

        if total_height <= max_text_height and widest_line <= max_text_width:
            best_font = font
            best_lines = lines
            best_line_height = line_height
            break

    if best_font is None:
        best_font = get_font(10, is_italic=is_italic, is_bold=is_bold)
        best_lines = wrap_text(draw, text, best_font, max_width=max_text_width)
        best_line_height = 12

    total_text_height = len(best_lines) * best_line_height
    current_y = y1 + (box_height - total_text_height) // 2

    stroke_fill = (255, 255, 255)
    stroke_width = 2 if outline else 0

    for line in best_lines:
        text_width = int(draw.textlength(line, font=best_font))
        current_x = x1 + (box_width - text_width) // 2

        draw.text(
            (current_x, current_y),
            line,
            fill=color,
            font=best_font,
            stroke_width=stroke_width,
            stroke_fill=stroke_fill,
        )
        current_y += best_line_height


def clamp(value: int, minimum: int, maximum: int) -> int:
    return max(minimum, min(value, maximum))


def normalize_box(box: dict[str, Any] | None, image_size: tuple[int, int]) -> dict[str, int] | None:
    if not box:
        return None

    img_w, img_h = image_size

    try:
        raw_x = int(round(float(box.get("x", 0) or 0)))
        raw_y = int(round(float(box.get("y", 0) or 0)))
        raw_w = int(round(float(box.get("width", 0) or 0)))
        raw_h = int(round(float(box.get("height", 0) or 0)))
    except Exception:
        return None

    if raw_w <= 0 or raw_h <= 0:
        return None

    x1 = clamp(raw_x, 0, img_w)
    y1 = clamp(raw_y, 0, img_h)
    x2 = clamp(raw_x + raw_w, 0, img_w)
    y2 = clamp(raw_y + raw_h, 0, img_h)

    if x2 <= x1 or y2 <= y1:
        return None

    return {
        "x": x1,
        "y": y1,
        "width": x2 - x1,
        "height": y2 - y1,
    }


def trim_transparent_bounds(image: Image.Image) -> Image.Image:
    """
    Rimuove padding trasparente dal PNG.
    Questo è fondamentale per evitare che il logo sembri "minuscolo"
    solo perché il file ha tanto spazio vuoto attorno.
    """
    if image.mode != "RGBA":
        image = image.convert("RGBA")

    alpha = image.getchannel("A")
    bbox = alpha.getbbox()

    if bbox is None:
        return image

    return image.crop(bbox)


def paste_rgba(base_img: Image.Image, overlay_img: Image.Image, x: int, y: int) -> Image.Image:
    """
    Incolla un'immagine RGBA con clipping automatico ai bordi della base.
    """
    layer = Image.new("RGBA", base_img.size, (0, 0, 0, 0))
    layer.paste(overlay_img, (x, y), overlay_img)
    return Image.alpha_composite(base_img, layer)


def cover_box(draw: ImageDraw.ImageDraw, box: dict[str, Any] | None, image_size: tuple[int, int], fill: str = "#000000") -> dict[str, int] | None:
    """
    Copre esattamente il rettangolo con un blocco nero.
    Ritorna il box normalizzato, così lo riusiamo per il paste.
    """
    normalized = normalize_box(box, image_size)
    if not normalized:
        return None

    x = normalized["x"]
    y = normalized["y"]
    w = normalized["width"]
    h = normalized["height"]

    draw.rectangle([x, y, x + w - 1, y + h - 1], fill=fill)
    return normalized


def prepare_credits_poster(source_img: Image.Image, target_height: int) -> Image.Image:
    """
    Disegna i nomi sui crediti prima del paste.
    target_height serve solo per calcolare font size coerenti.
    """
    poster_draw = ImageDraw.Draw(source_img)
    new_w, new_h = source_img.size

    try:
        font_role = ImageFont.truetype(FONT_BOLD, max(14, int(target_height * 0.015)))
        font_name = ImageFont.truetype(FONT_BOLD, max(20, int(target_height * 0.025)))
    except Exception:
        font_role = ImageFont.load_default()
        font_name = ImageFont.load_default()

    boxes_config = [
        {"role": "TRANSLATOR", "name": "Zedirius", "x1": 0.120, "x2": 0.350, "y1": 0.825, "y2": 0.895},
        {"role": "CLEANER", "name": "Zedirius", "x1": 0.385, "x2": 0.615, "y1": 0.825, "y2": 0.895},
        {"role": "TYPESETTER", "name": "Zedirius", "x1": 0.650, "x2": 0.880, "y1": 0.825, "y2": 0.895},
    ]

    for config in boxes_config:
        bx1 = int(new_w * config["x1"])
        bx2 = int(new_w * config["x2"])
        by1 = int(new_h * config["y1"])
        by2 = int(new_h * config["y2"])

        box_w = bx2 - bx1
        box_h = by2 - by1

        role_text = config["role"]
        role_w = poster_draw.textlength(role_text, font=font_role)
        role_x = bx1 + (box_w - role_w) / 2
        role_y = by1 + (box_h * 0.15)

        poster_draw.text(
            (role_x, role_y),
            role_text,
            fill=(255, 100, 0),
            font=font_role,
        )

        name_text = config["name"]
        name_w = poster_draw.textlength(name_text, font=font_name)
        name_x = bx1 + (box_w - name_w) / 2
        name_y = by1 + (box_h * 0.55)

        poster_draw.text(
            (name_x, name_y),
            name_text,
            fill=(255, 255, 255),
            font=font_name,
        )

    return source_img


def paste_image_in_box(
    base_img: Image.Image,
    box: dict[str, Any] | None,
    source_image_path: str,
    is_credits_poster: bool = False,
) -> Image.Image:
    """
    Regole:
    - il box nero viene sempre già disegnato da cover_box
    - credits: occupa SEMPRE tutta la larghezza del box e parte da top-left
    - logo inline: viene centrato nel box e non esce mai dai bordi
    - niente scale arbitrarie al 90%
    - niente deformazioni
    - trim del padding trasparente per evitare loghi minuscoli
    """
    normalized = normalize_box(box, base_img.size)
    if not normalized:
        return base_img

    if not os.path.exists(source_image_path):
        print(f"Typesetting: asset non trovato -> {source_image_path}", flush=True)
        return base_img

    box_x = normalized["x"]
    box_y = normalized["y"]
    box_w = normalized["width"]
    box_h = normalized["height"]

    try:
        source_img = Image.open(source_image_path).convert("RGBA")
    except Exception as e:
        print(f"Typesetting: errore apertura asset {source_image_path}: {e}", flush=True)
        return base_img

    source_img = trim_transparent_bounds(source_img)
    src_w, src_h = source_img.size

    if src_w <= 0 or src_h <= 0:
        return base_img

    if is_credits_poster:
        scale = box_w / float(src_w)
        new_w = max(1, int(round(src_w * scale)))
        new_h = max(1, int(round(src_h * scale)))

        resized = source_img.resize((new_w, new_h), Image.LANCZOS)
        resized = prepare_credits_poster(resized, target_height=new_h)

        return paste_rgba(base_img, resized, box_x, box_y)

    scale_w = box_w / float(src_w)
    scale_h = box_h / float(src_h)
    scale = min(scale_w, scale_h)

    if scale <= 0:
        return base_img

    new_w = max(1, int(round(src_w * scale)))
    new_h = max(1, int(round(src_h * scale)))
    resized = source_img.resize((new_w, new_h), Image.LANCZOS)

    offset_x = box_x + (box_w - new_w) // 2
    offset_y = box_y + (box_h - new_h) // 2

    return paste_rgba(base_img, resized, offset_x, offset_y)


def draw_debug_outline(draw: ImageDraw.ImageDraw, box: dict[str, int] | None, color: tuple[int, int, int]) -> None:
    if not box:
        return

    x = box["x"]
    y = box["y"]
    w = box["width"]
    h = box["height"]

    draw.rectangle([x, y, x + w - 1, y + h - 1], outline=color, width=2)


# --- CICLO PRINCIPALE ---
total_panels = len(chapter_data)

for i, panel in enumerate(chapter_data):
    input_path = panel.get("inputPath") or panel.get("originalImagePath")
    output_path = panel.get("outputPath")

    if not output_path and input_path:
        input_dir = os.path.dirname(input_path)
        input_name = os.path.basename(input_path)
        output_path = os.path.join(input_dir, f"typeset_{input_name}")

    text_blocks = panel.get("textBlocks", [])
    watermark_box = panel.get("oldWatermarkBox") or {
        "x": panel.get("watermarkX"),
        "y": panel.get("watermarkY"),
        "width": panel.get("watermarkWidth"),
        "height": panel.get("watermarkHeight"),
    }

    credits_box = panel.get("creditsBox")
    if not credits_box and panel.get("creditsX") is not None and panel.get("creditsY") is not None:
        credits_box = {
            "x": panel.get("creditsX"),
            "y": panel.get("creditsY"),
            "width": panel.get("creditsWidth"),
            "height": panel.get("creditsHeight"),
        }

    if not input_path or not os.path.exists(input_path):
        print(f"Typesetting: input non trovato -> {input_path}", flush=True)
        continue

    print(f"Typesetting: Elaborazione {os.path.basename(input_path)} ({i + 1}/{total_panels})...", flush=True)

    try:
        img = Image.open(input_path).convert("RGBA")
        draw = ImageDraw.Draw(img)

        normalized_watermark_box = None
        normalized_credits_box = None

        if watermark_box:
            normalized_watermark_box = cover_box(draw, watermark_box, img.size, fill="#000000")

        if credits_box:
            normalized_credits_box = cover_box(draw, credits_box, img.size, fill="#000000")

        if DEBUG_BOXES:
            draw_debug_outline(draw, normalized_watermark_box, (255, 0, 0))
            draw_debug_outline(draw, normalized_credits_box, (0, 255, 255))

        for block in text_blocks:
            text = get_text_from_block(block)
            if not text:
                continue

            draw_text_in_box(
                draw=draw,
                text=text,
                x1=int(block.get("x1", 0)),
                y1=int(block.get("y1", 0)),
                x2=int(block.get("x2", 0)),
                y2=int(block.get("y2", 0)),
                color=hex_to_rgb(block.get("colorHex") or block.get("hexColor", "#000000")),
                is_italic=bool(block.get("isItalic", False)),
                is_bold=bool(block.get("isBold", False)),
                outline=bool(block.get("hasOutline", False)),
            )

        if normalized_watermark_box:
            img = paste_image_in_box(img, normalized_watermark_box, LOGO_PATH, is_credits_poster=False)

        if normalized_credits_box:
            img = paste_image_in_box(img, normalized_credits_box, CREDITS_PATH, is_credits_poster=True)

        img = img.convert("RGB")
        img.save(output_path, quality=95)
        print(f"Typesetting: Pagina completata -> {os.path.basename(output_path)}", flush=True)

    except Exception as e:
        print(f"Typesetting: Errore su {input_path} - {e}", flush=True)

print("Typesetting: Batch completato con successo.", flush=True)