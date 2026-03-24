import argparse
import json
import os
import sys
from typing import Any

from PIL import Image, ImageDraw, ImageFont


# ── Costanti layout ──────────────────────────────────────────────────────────
# Margini interni dei balloon per il calcolo del max_text_width/height.
# Valori totali (entrambi i lati): INNER_PADDING_X / 2 per lato sull'asse X.
INNER_PADDING_X = 20    # 10 px per lato — evita che il testo tocchi i bordi
INNER_PADDING_Y = 14    # 7 px per lato — margine verticale di respirazione
# ────────────────────────────────────────────────────────────────────────────

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

FONT_REGULAR_CANDIDATES = [
    os.path.join(BASE_DIR, "animeace2_reg.otf"),
    os.path.join(BASE_DIR, "animeace2_reg.ttf"),
]
FONT_ITALIC_CANDIDATES = [
    os.path.join(BASE_DIR, "animeace2_ital.otf"),
    os.path.join(BASE_DIR, "animeace2_ita.otf"),
    os.path.join(BASE_DIR, "animeace2_ita.ttf"),
]
FONT_BOLD_CANDIDATES = [
    os.path.join(BASE_DIR, "animeace2_bld.otf"),
    os.path.join(BASE_DIR, "animeace2_bld.ttf"),
]

# Font per testo grande (shout / SFX) — Bangers è un comic-impact font Google Fonts
FONT_SHOUT_CANDIDATES = [
    os.path.join(BASE_DIR, "Bangers-Regular.ttf"),
    os.path.join(BASE_DIR, "Bangers.ttf"),
]

LOGO_PATH = os.path.join(BASE_DIR, "aithon_scan_logo.png")
CREDITS_PATH = os.path.join(BASE_DIR, "aithon_credits.png")

DEBUG_BOXES = os.getenv("TYPESETTER_DEBUG_BOXES", "0") == "1"
FORCE_UPPERCASE = os.getenv("TYPESETTER_FORCE_UPPERCASE", "1") == "1"


def first_existing_path(paths: list[str], fallback: str) -> str:
    for path in paths:
        if os.path.exists(path):
            return path
    return fallback


FONT_REGULAR = first_existing_path(FONT_REGULAR_CANDIDATES, "arial.ttf")
FONT_ITALIC = first_existing_path(FONT_ITALIC_CANDIDATES, FONT_REGULAR)
FONT_BOLD = first_existing_path(FONT_BOLD_CANDIDATES, FONT_REGULAR)
FONT_SHOUT = first_existing_path(FONT_SHOUT_CANDIDATES, FONT_BOLD)


# ── Utility ──────────────────────────────────────────────────────────────────

def hex_to_rgb(
    color_hex: str | None,
    default: tuple[int, int, int] = (0, 0, 0),
) -> tuple[int, int, int]:
    color_hex = (color_hex or "").strip().lstrip("#")
    if len(color_hex) != 6:
        return default

    try:
        return tuple(int(color_hex[i : i + 2], 16) for i in (0, 2, 4))
    except Exception:
        return default


def clamp(value: int, minimum: int, maximum: int) -> int:
    return max(minimum, min(value, maximum))


# ── Font ─────────────────────────────────────────────────────────────────────

def get_font(
    font_size: int,
    is_italic: bool = False,
    is_bold: bool = False,
) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    """
    Restituisce il font corretto per la combinazione richiesta.

    Bold ha precedenza su italic: le due varianti sono mutuamente esclusive
    per i tre tipi standard manga (dialogue/thought/narration).
    resolve_text_style garantisce che (True, True) non venga mai passato
    per i tipi standard.
    """
    if is_bold:
        font_path = FONT_BOLD
    elif is_italic:
        font_path = FONT_ITALIC
    else:
        font_path = FONT_REGULAR

    try:
        return ImageFont.truetype(font_path, font_size)
    except Exception:
        return ImageFont.load_default()


# ── Block helpers ─────────────────────────────────────────────────────────────

def get_text_from_block(block: dict[str, Any]) -> str:
    text = (
        str(block.get("translatedText") or "")
        or str(block.get("text") or "")
        or str(block.get("translated_text") or "")
        or str(block.get("originalText") or "")
        or str(block.get("original_text") or "")
    ).strip()

    if FORCE_UPPERCASE:
        text = text.upper()

    return text


def resolve_text_style(block: dict[str, Any]) -> tuple[bool, bool]:
    """
    Determina (is_italic, is_bold) dal text_type del blocco.

    Contratto RIGOROSO per i tre tipi standard — text_type ha SEMPRE priorità
    sui flag isItalic/isBold del JSON (che provengono dall'OCR e possono
    essere errati):

      dialogue  → Regular  (False, False) — font standard, nessuno stile
      thought   → Italic   (True,  False) — mai bold, anche se isBold=True nel JSON
      narration → Bold     (False, True)  — mai italic, anche se isItalic=True nel JSON

    Per tipi non riconosciuti/vuoti: usa i flag espliciti JSON con la regola
    che bold ha precedenza su italic per evitare combinazioni bold-italic.
    """
    text_type = str(block.get("textType") or block.get("text_type") or "").strip().lower()

    if text_type in {"thought", "italic"}:
        return True, False   # Italic only — mai bold

    if text_type in {"narration", "narrator", "bold"}:
        return False, True   # Bold only — mai italic (spec esplicita)

    if text_type in {"dialogue", "dialog", "speech"}:
        return False, False  # Regular — nessuno stile

    # Tipo non riconosciuto: rispetta i flag espliciti JSON, bold prevale
    is_italic = bool(block.get("isItalic") or block.get("is_italic"))
    is_bold = bool(block.get("isBold") or block.get("is_bold"))
    if is_bold:
        is_italic = False   # previene bold-italic anche per tipi custom
    return is_italic, is_bold


def get_outline_settings(
    block: dict[str, Any],
) -> tuple[bool, int, tuple[int, int, int]]:
    has_outline = bool(block.get("hasOutline", False) or block.get("has_outline", False))
    outline_width = int(
        block.get("outlineWidth") or block.get("outline_width") or (2 if has_outline else 0)
    )
    outline_color = hex_to_rgb(
        block.get("outlineColorHex") or block.get("outline_color_hex"),
        default=(255, 255, 255),
    )
    return has_outline, outline_width, outline_color


def get_gradient_colors(
    block: dict[str, Any],
) -> tuple[tuple[int, int, int], tuple[int, int, int]] | None:
    start_hex = (
        block.get("gradientStartHex")
        or block.get("gradient_start_hex")
        or block.get("gradientFromHex")
        or block.get("gradient_from_hex")
    )
    end_hex = (
        block.get("gradientEndHex")
        or block.get("gradient_end_hex")
        or block.get("gradientToHex")
        or block.get("gradient_to_hex")
    )

    if not start_hex or not end_hex:
        return None

    return hex_to_rgb(start_hex, default=(255, 255, 255)), hex_to_rgb(end_hex, default=(255, 255, 255))


# ── Text rendering ────────────────────────────────────────────────────────────

def font_line_height(font: ImageFont.FreeTypeFont | ImageFont.ImageFont) -> int:
    try:
        bbox = font.getbbox("Ag")
        return max(1, bbox[3] - bbox[1])
    except Exception:
        return 16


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
    paragraphs = text.splitlines() or [text]
    wrapped_lines: list[str] = []

    for paragraph in paragraphs:
        if paragraph.strip():
            wrapped_lines.extend(wrap_single_paragraph(draw, paragraph.strip(), font, max_width))
        else:
            wrapped_lines.append("")

    return wrapped_lines


def interpolate_color(
    start: tuple[int, int, int],
    end: tuple[int, int, int],
    ratio: float,
) -> tuple[int, int, int, int]:
    ratio = max(0.0, min(1.0, ratio))
    return (
        int(round(start[0] + (end[0] - start[0]) * ratio)),
        int(round(start[1] + (end[1] - start[1]) * ratio)),
        int(round(start[2] + (end[2] - start[2]) * ratio)),
        255,
    )


def create_vertical_gradient(
    width: int,
    height: int,
    start: tuple[int, int, int],
    end: tuple[int, int, int],
) -> Image.Image:
    gradient = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    pixels = gradient.load()

    if height <= 1:
        line_color = interpolate_color(start, end, 0.0)
        for x in range(width):
            pixels[x, 0] = line_color
        return gradient

    for y in range(height):
        ratio = y / float(height - 1)
        line_color = interpolate_color(start, end, ratio)
        for x in range(width):
            pixels[x, y] = line_color

    return gradient


def paste_rgba(base_img: Image.Image, overlay_img: Image.Image, x: int, y: int) -> Image.Image:
    layer = Image.new("RGBA", base_img.size, (0, 0, 0, 0))
    layer.paste(overlay_img, (x, y), overlay_img)
    return Image.alpha_composite(base_img, layer)


def draw_gradient_text(
    base_img: Image.Image,
    position: tuple[int, int],
    text: str,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    gradient_colors: tuple[tuple[int, int, int], tuple[int, int, int]],
) -> Image.Image:
    text_bbox = font.getbbox(text)
    text_width = max(1, text_bbox[2] - text_bbox[0])
    text_height = max(1, text_bbox[3] - text_bbox[1])

    mask = Image.new("L", (text_width, text_height), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.text((-text_bbox[0], -text_bbox[1]), text, fill=255, font=font)

    gradient = create_vertical_gradient(text_width, text_height, gradient_colors[0], gradient_colors[1])
    gradient.putalpha(mask)

    return paste_rgba(base_img, gradient, position[0] + text_bbox[0], position[1] + text_bbox[1])


def draw_text_in_box(
    base_img: Image.Image,
    text: str,
    x1: int,
    y1: int,
    x2: int,
    y2: int,
    color: tuple[int, int, int],
    is_italic: bool = False,
    is_bold: bool = False,
    outline: bool = False,
    outline_width: int = 2,
    outline_color: tuple[int, int, int] = (255, 255, 255),
    gradient_colors: tuple[tuple[int, int, int], tuple[int, int, int]] | None = None,
) -> Image.Image:
    draw = ImageDraw.Draw(base_img)

    box_width = x2 - x1
    box_height = y2 - y1
    if box_width <= 0 or box_height <= 0 or not text.strip():
        return base_img

    best_font: ImageFont.FreeTypeFont | ImageFont.ImageFont | None = None
    best_lines: list[str] = []
    best_line_height = 0

    # INNER_PADDING_X/Y sono costanti di modulo; rappresentano il margine totale
    # (somma dei due lati) sottratto alla dimensione del box prima del wrap.
    max_text_width = max(1, box_width - INNER_PADDING_X)
    max_text_height = max(1, box_height - INNER_PADDING_Y)

    for font_size in range(44, 9, -2):
        font = get_font(font_size, is_italic=is_italic, is_bold=is_bold)
        lines = wrap_text(draw, text, font, max_width=max_text_width)

        if not lines:
            continue

        line_height = max(1, int(font_line_height(font) * 1.25))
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
        best_line_height = max(1, int(font_line_height(best_font) * 1.25))

    total_text_height = len(best_lines) * best_line_height
    current_y = y1 + (box_height - total_text_height) // 2

    for line in best_lines:
        text_width = int(draw.textlength(line, font=best_font))
        current_x = x1 + (box_width - text_width) // 2

        if outline and outline_width > 0:
            draw.text(
                (current_x, current_y),
                line,
                fill=outline_color,
                font=best_font,
                stroke_width=outline_width,
                stroke_fill=outline_color,
            )

        if gradient_colors is not None:
            base_img = draw_gradient_text(
                base_img=base_img,
                position=(current_x, current_y),
                text=line,
                font=best_font,
                gradient_colors=gradient_colors,
            )
            draw = ImageDraw.Draw(base_img)
        else:
            draw.text((current_x, current_y), line, fill=color, font=best_font)

        current_y += best_line_height

    return base_img


def draw_shout_text_in_box(
    base_img: Image.Image,
    text: str,
    x1: int,
    y1: int,
    x2: int,
    y2: int,
    color: tuple[int, int, int],
) -> Image.Image:
    """
    Renderizza testo "shout" / SFX dentro il bounding box usando il font Bangers.

    Caratteristiche:
    - Font Bangers (comic-impact) a tutta larghezza, dimensione massima che entra nel box
    - Outline spesso proporzionale alla dimensione (font_size // 10, min 3 px)
    - Outline bianco — sempre, indipendentemente dal colore del testo
    - Centrato orizzontalmente e verticalmente nel box
    - Nessun wrap aggressivo: prima prova su una sola riga, poi va a capo solo se necessario
    """
    draw = ImageDraw.Draw(base_img)

    box_width = x2 - x1
    box_height = y2 - y1
    if box_width <= 0 or box_height <= 0 or not text.strip():
        return base_img

    # Padding ridotto per testo shout (occupa quasi tutto il box)
    SHOUT_PAD_X = 8
    SHOUT_PAD_Y = 6
    max_text_width = max(1, box_width - SHOUT_PAD_X)
    max_text_height = max(1, box_height - SHOUT_PAD_Y)

    best_font: ImageFont.FreeTypeFont | ImageFont.ImageFont | None = None
    best_lines: list[str] = []
    best_line_height = 0

    for font_size in range(120, 10, -2):
        try:
            font = ImageFont.truetype(FONT_SHOUT, font_size)
        except Exception:
            font = ImageFont.load_default()

        # Prima prova su riga singola
        single_line_w = int(draw.textlength(text, font=font))
        if single_line_w <= max_text_width:
            lh = max(1, int(font_line_height(font) * 1.15))
            if lh <= max_text_height:
                best_font = font
                best_lines = [text]
                best_line_height = lh
                break

        # Se non entra su una riga, prova con wrap
        lines = wrap_text(draw, text, font, max_width=max_text_width)
        if not lines:
            continue
        lh = max(1, int(font_line_height(font) * 1.15))
        total_h = len(lines) * lh
        widest = max(int(draw.textlength(l, font=font)) for l in lines if l)
        if total_h <= max_text_height and widest <= max_text_width:
            best_font = font
            best_lines = lines
            best_line_height = lh
            break

    if best_font is None:
        # Fallback minimo
        try:
            best_font = ImageFont.truetype(FONT_SHOUT, 12)
        except Exception:
            best_font = ImageFont.load_default()
        best_lines = wrap_text(draw, text, best_font, max_width=max_text_width)
        best_line_height = max(1, int(font_line_height(best_font) * 1.15))

    # Calcola outline: 10% della font size, almeno 3 px
    try:
        shout_font_size = best_font.size  # type: ignore[attr-defined]
    except AttributeError:
        shout_font_size = 12
    outline_w = max(3, shout_font_size // 10)

    total_text_height = len(best_lines) * best_line_height
    current_y = y1 + (box_height - total_text_height) // 2

    for line in best_lines:
        if not line:
            current_y += best_line_height
            continue
        text_width = int(draw.textlength(line, font=best_font))
        current_x = x1 + (box_width - text_width) // 2

        # Outline bianco spesso
        draw.text(
            (current_x, current_y),
            line,
            fill=(255, 255, 255),
            font=best_font,
            stroke_width=outline_w,
            stroke_fill=(255, 255, 255),
        )
        # Testo nel colore scelto dall'utente
        draw.text((current_x, current_y), line, fill=color, font=best_font)
        current_y += best_line_height

    return base_img


# ── Image helpers ─────────────────────────────────────────────────────────────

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

    return {"x": x1, "y": y1, "width": x2 - x1, "height": y2 - y1}


def trim_transparent_bounds(image: Image.Image) -> Image.Image:
    if image.mode != "RGBA":
        image = image.convert("RGBA")

    bbox = image.getchannel("A").getbbox()
    return image.crop(bbox) if bbox else image


def cover_box(
    draw: ImageDraw.ImageDraw,
    box: dict[str, Any] | None,
    image_size: tuple[int, int],
    fill: str = "#000000",
) -> dict[str, int] | None:
    normalized = normalize_box(box, image_size)
    if not normalized:
        return None

    x, y, w, h = normalized["x"], normalized["y"], normalized["width"], normalized["height"]
    draw.rectangle([x, y, x + w - 1, y + h - 1], fill=fill)
    return normalized


def prepare_credits_poster(source_img: Image.Image, target_height: int) -> Image.Image:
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
        {"role": "CLEANER",    "name": "Zedirius", "x1": 0.385, "x2": 0.615, "y1": 0.825, "y2": 0.895},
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
        poster_draw.text(
            (bx1 + (box_w - role_w) / 2, by1 + (box_h * 0.15)),
            role_text,
            fill=(255, 100, 0),
            font=font_role,
        )

        name_text = config["name"]
        name_w = poster_draw.textlength(name_text, font=font_name)
        poster_draw.text(
            (bx1 + (box_w - name_w) / 2, by1 + (box_h * 0.55)),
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
    normalized = normalize_box(box, base_img.size)
    if not normalized:
        return base_img

    if not os.path.exists(source_image_path):
        print(f"Typesetting: asset non trovato -> {source_image_path}", flush=True)
        return base_img

    box_x, box_y = normalized["x"], normalized["y"]
    box_w, box_h = normalized["width"], normalized["height"]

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

    scale = min(box_w / float(src_w), box_h / float(src_h))
    if scale <= 0:
        return base_img

    new_w = max(1, int(round(src_w * scale)))
    new_h = max(1, int(round(src_h * scale)))
    resized = source_img.resize((new_w, new_h), Image.LANCZOS)

    return paste_rgba(
        base_img,
        resized,
        box_x + (box_w - new_w) // 2,
        box_y + (box_h - new_h) // 2,
    )


def draw_debug_outline(
    draw: ImageDraw.ImageDraw,
    box: dict[str, int] | None,
    color: tuple[int, int, int],
) -> None:
    if not box:
        return

    x, y, w, h = box["x"], box["y"], box["width"], box["height"]
    draw.rectangle([x, y, x + w - 1, y + h - 1], outline=color, width=2)


# ── Panel helpers ─────────────────────────────────────────────────────────────

def _resolve_watermark_box(panel: dict[str, Any]) -> dict[str, Any] | None:
    """Estrae il watermark box supportando camelCase, PascalCase e legacy."""
    box = panel.get("watermarkBox") or panel.get("WatermarkBox")
    if box:
        return box

    box = panel.get("oldWatermarkBox") or {
        "x":      panel.get("watermarkX",      panel.get("WatermarkX")),
        "y":      panel.get("watermarkY",      panel.get("WatermarkY")),
        "width":  panel.get("watermarkWidth",  panel.get("WatermarkWidth")),
        "height": panel.get("watermarkHeight", panel.get("WatermarkHeight")),
    }
    return box if box.get("width") is not None else None


def _resolve_credits_box(panel: dict[str, Any]) -> dict[str, Any] | None:
    """Estrae il credits box supportando camelCase, PascalCase e legacy."""
    box = panel.get("creditsBox") or panel.get("CreditsBox")
    if box:
        return box

    box = {
        "x":      panel.get("creditsX",      panel.get("CreditsX")),
        "y":      panel.get("creditsY",      panel.get("CreditsY")),
        "width":  panel.get("creditsWidth",  panel.get("CreditsWidth")),
        "height": panel.get("creditsHeight", panel.get("CreditsHeight")),
    }
    return box if box.get("width") is not None else None


# ── Core pipeline ─────────────────────────────────────────────────────────────

def load_payload(json_path: str) -> list[dict[str, Any]]:
    """
    Carica il JSON del capitolo supportando sia la lista piatta che
    l'oggetto {"Panels": [...]} inviato dal backend C#.
    """
    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    if isinstance(data, dict):
        return data.get("Panels", data.get("panels", []))
    if isinstance(data, list):
        return data

    raise ValueError(f"Formato JSON non riconosciuto in {json_path}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Batch typesetting & branding")
    parser.add_argument("--json", required=True, help="Percorso del JSON del capitolo")
    return parser.parse_args()


def process_panel(panel: dict[str, Any], index: int, total: int) -> str | None:
    """
    Elabora un singolo panel: applica il testo tradotto, i watermark e i
    credits sull'immagine pulita, salvando il risultato come _final.

    Ritorna il percorso dell'output o None in caso di errore/salto.
    """
    base_image_path: str | None = (
        panel.get("originalImagePath") or panel.get("OriginalImagePath")
    )

    if not base_image_path:
        print(
            f"Typesetting: Panel {index + 1}/{total}: percorso immagine mancante. Salto.",
            flush=True,
        )
        return None

    base_dir, base_file = os.path.split(base_image_path)
    name, ext = os.path.splitext(base_file)
    input_path = os.path.join(base_dir, f"{name}_cleaned{ext}")
    output_path = os.path.join(base_dir, f"{name}_final{ext}")

    if not os.path.exists(input_path):
        print(f"Typesetting: input non trovato -> {input_path}", flush=True)
        return None

    print(
        f"Typesetting: Elaborazione {os.path.basename(input_path)} ({index + 1}/{total})...",
        flush=True,
    )

    text_blocks: list[dict[str, Any]] = panel.get("textBlocks", panel.get("TextBlocks", []))
    watermark_box = _resolve_watermark_box(panel)
    credits_box = _resolve_credits_box(panel)

    img = Image.open(input_path).convert("RGBA")
    draw = ImageDraw.Draw(img)

    normalized_watermark_box = cover_box(draw, watermark_box, img.size, fill="#000000") if watermark_box else None
    normalized_credits_box = cover_box(draw, credits_box, img.size, fill="#000000") if credits_box else None

    if DEBUG_BOXES:
        draw_debug_outline(draw, normalized_watermark_box, (255, 0, 0))
        draw_debug_outline(draw, normalized_credits_box, (0, 255, 255))

    for block in text_blocks:
        text = get_text_from_block(block)
        if not text:
            continue

        color = hex_to_rgb(
            block.get("colorHex") or block.get("hexColor") or block.get("color_hex"),
            default=(0, 0, 0),
        )

        needs_review = bool(block.get("needsReview") or block.get("needs_review") or block.get("NeedsReview"))

        if needs_review:
            # Testo shout / SFX inserito manualmente: rendering Bangers con outline spesso
            img = draw_shout_text_in_box(
                base_img=img,
                text=text,
                x1=int(block.get("x1", 0)),
                y1=int(block.get("y1", 0)),
                x2=int(block.get("x2", 0)),
                y2=int(block.get("y2", 0)),
                color=color,
            )
        else:
            is_italic, is_bold = resolve_text_style(block)
            has_outline, outline_width, outline_color = get_outline_settings(block)
            gradient_colors = get_gradient_colors(block)

            img = draw_text_in_box(
                base_img=img,
                text=text,
                x1=int(block.get("x1", 0)),
                y1=int(block.get("y1", 0)),
                x2=int(block.get("x2", 0)),
                y2=int(block.get("y2", 0)),
                color=color,
                is_italic=is_italic,
                is_bold=is_bold,
                outline=has_outline,
                outline_width=outline_width,
                outline_color=outline_color,
                gradient_colors=gradient_colors,
            )

    if normalized_watermark_box:
        img = paste_image_in_box(img, normalized_watermark_box, LOGO_PATH, is_credits_poster=False)

    if normalized_credits_box:
        img = paste_image_in_box(img, normalized_credits_box, CREDITS_PATH, is_credits_poster=True)

    img = img.convert("RGB")
    img.save(output_path, quality=95)
    print(f"Typesetting: Pagina completata -> {os.path.basename(output_path)}", flush=True)
    return output_path


def main() -> None:
    args = parse_args()

    print("Typesetting: Avvio processo...", flush=True)

    try:
        chapter_data = load_payload(args.json)
    except Exception as e:
        print(f"Typesetting: Errore lettura JSON: {e}", flush=True)
        sys.exit(1)

    total_panels = len(chapter_data)
    print(f"Typesetting: {total_panels} panel da elaborare.", flush=True)

    success_count = 0
    for i, panel in enumerate(chapter_data):
        try:
            result = process_panel(panel, i, total_panels)
            if result is not None:
                success_count += 1
        except Exception as e:
            print(f"Typesetting: Errore su panel {i + 1}: {e}", flush=True)

    print(
        f"Typesetting: Batch completato: {success_count}/{total_panels} pagine elaborate con successo.",
        flush=True,
    )


if __name__ == "__main__":
    main()
