/**
 * Normalisation commune au texte attendu et à la transcription vocale.
 */
export function normalizeArabic(text) {
  return (text || '')
    // harakat, signes coraniques, tatweel, BOM
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g, '')
    // variantes d'alif
    .replace(/[\u0622\u0623\u0625\u0671]/g, 'ا')
    // hamza portée ou isolée
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    // ponctuation
    .replace(/[.,!?;:«»"'()\u060C\u061B\u061F\u06D4]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const BASMALA = normalizeArabic('بسم الله الرحمن الرحيم')

/** Retire la Basmala placée en tête d'un verset. */
export function stripBasmala(text) {
  const words = (text || '').replace(/^\uFEFF/, '').split(' ')
  const head = words.slice(0, 4).join(' ')
  if (words.length <= 4 || normalizeArabic(head) !== BASMALA) return text
  return words.slice(4).join(' ')
}
