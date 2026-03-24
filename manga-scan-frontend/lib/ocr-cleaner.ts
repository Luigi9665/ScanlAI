// Dizionario delle storpiature OCR e typo più comuni in inglese
const TYPO_MAP: Record<string, string> = {
  houes: "house",
  teh: "the",
  becuase: "because",
  wat: "what",
  alot: "a lot",
  dont: "don't",
  cant: "can't",
  wont: "won't",
  im: "I'm",
  ill: "I'll",
  ive: "I've",
  thats: "that's",
  its: "it's",
  didnt: "didn't",
  isnt: "isn't",
  "1m": "I'm",
  "1ll": "I'll",
  "1ve": "I've",
  // Aggiungi qui altre parole che l'OCR sbaglia spesso!
};

export function cleanOcrText(text: string): string {
  if (!text) return "";

  let cleaned = text;

  // 1. Sostituisci i punti e virgola con le virgole (nei manga il ; non si usa quasi mai)
  cleaned = cleaned.replace(/;/g, ",");

  // NUOVO: 2. Sostituisci i due punti (:) con i punti (.)
  cleaned = cleaned.replace(/:/g, ".");

  // NUOVO: 3. Correggi ". _" oppure ". ." in "..."
  // La regex cerca un punto, seguito da zero o più spazi, seguito da "_" o "."
  cleaned = cleaned.replace(/\.\s*[_.]/g, "...");
  // Se l'OCR o il replace precedente hanno generato troppi punti (es. "...."), li limitiamo a 3
  cleaned = cleaned.replace(/\.{4,}/g, "...");

  // 4. Correggi il numero 1 o la "l" minuscola isolata usata come "I" (Io)
  cleaned = cleaned.replace(/(^|\s)[1l](?=\s|'|[.,!?]|$)/g, "$1I");

  // 5. Correggi "1t" in "It" e "1s" in "Is" (all'inizio di parola)
  cleaned = cleaned.replace(/\b1t\b/gi, "It");
  cleaned = cleaned.replace(/\b1s\b/gi, "Is");

  // 6. Sistema gli spazi della punteggiatura (Rimuovi spazio prima di , . ! ?)
  cleaned = cleaned.replace(/\s+([.,!?])/g, "$1");

  // FIXATO: 7. Aggiungi uno spazio dopo la punteggiatura se manca (es: "Ciao,come" -> "Ciao, come")
  // Gestiamo , ! ? separatamente
  cleaned = cleaned.replace(/([,!?])([A-Za-z])/g, "$1 $2");
  // Gestiamo il punto singolo (ignorando i "..." usando una negative lookahead: un punto NON seguito da un altro punto)
  cleaned = cleaned.replace(/\.(?!\.)([A-Za-z])/g, ". $1");

  // 8. Rimuovi spazi multipli
  cleaned = cleaned.replace(/\s{2,}/g, " ");

  // 9. Sostituisci parole comuni storpiate usando il dizionario
  const words = cleaned.split(" ");
  const fixedWords = words.map((word) => {
    // Pulisci la parola dalla punteggiatura alla fine per fare il match
    const cleanWord = word.replace(/[.,!?]+$/, "").toLowerCase();

    if (TYPO_MAP[cleanWord]) {
      const fixed = TYPO_MAP[cleanWord];
      // Ripristina la punteggiatura originale alla fine della parola
      const punctuation = word.match(/[.,!?]+$/)?.[0] || "";

      // Se la parola originale iniziava con la maiuscola, mantieni la maiuscola
      if (word[0] === word[0].toUpperCase()) {
        return fixed.charAt(0).toUpperCase() + fixed.slice(1) + punctuation;
      }
      return fixed + punctuation;
    }
    return word;
  });

  cleaned = fixedWords.join(" ");

  return cleaned.trim();
}
