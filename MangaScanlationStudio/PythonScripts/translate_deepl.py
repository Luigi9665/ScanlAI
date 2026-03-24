import json
import os
import deepl

JSON_PATH      = "ocr_output_final.json"
API_KEYS_PATH  = "api_keys.json"
GLOSSARY_PATH  = "series_glossary.txt"

# 1. CONNESSIONE DEEPL
try:
    with open(API_KEYS_PATH, "r") as f:
        keys = json.load(f)
        auth_key = keys.get("deepl_auth_key")
except FileNotFoundError:
    raise FileNotFoundError("Crea un file api_keys.json con la tua chiave deepl_auth_key.")

print("Connessione a DeepL in corso...")
translator = deepl.Translator(auth_key)

# 2. GLOSSARIO DEEPL
glossary_id = None
glossary_dict = {}

if os.path.exists(GLOSSARY_PATH):
    with open(GLOSSARY_PATH, "r", encoding="utf-8") as f:
        for line in f:
            if "," in line:
                en_term, it_term = line.strip().split(",", 1)
                glossary_dict[en_term.strip()] = it_term.strip()
    
    if glossary_dict:
        try:
            my_glossary = translator.create_glossary(
                name="Manga Glossary", source_lang="EN", target_lang="IT", entries=glossary_dict
            )
            glossary_id = my_glossary.glossary_id
        except Exception as e:
            print(f"Glossario fallito: {e}")

# 3. TRADUZIONE
with open(JSON_PATH, "r", encoding="utf-8") as f:
    data = json.load(f)

for item in data:
    orig_text = item.get("original_text", "").strip()
    if not orig_text or orig_text == "EMPTY": continue
    
    try:
        if glossary_id:
            res = translator.translate_text(orig_text, source_lang="EN", target_lang="IT", glossary=glossary_id)
        else:
            res = translator.translate_text(orig_text, source_lang="EN", target_lang="IT")
            
        item["translated_text"] = res.text
        print(f"✔️ Tradotto: {res.text[:30]}...")
    except Exception as e:
        print(f"❌ Errore DeepL: {e}")

# 4. SALVATAGGIO
if glossary_id:
    try: translator.delete_glossary(glossary_id)
    except: pass

with open(JSON_PATH, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=4, ensure_ascii=False)
print(f"✅ JSON aggiornato con le traduzioni DeepL.")
