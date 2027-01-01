import axios from 'axios'
import { stripBasmala } from '../utils/arabic'

const BASE_URL  = 'https://api.alquran.cloud/v1'
const AUDIO_BASE = 'https://cdn.islamic.network/quran/audio/128/ar.alafasy'
const QURANCOM_URL = 'https://api.quran.com/api/v4'

const api       = axios.create({ baseURL: BASE_URL })
const quranCom  = axios.create({ baseURL: QURANCOM_URL })

// In-memory cache
const cache = new Map()
async function cached(key, fetcher) {
  if (cache.has(key)) return cache.get(key)
  const result = await fetcher()
  cache.set(key, result)
  return result
}

export async function getSurahList() {
  return cached('surah_list', async () => {
    const { data } = await api.get('/surah')
    return data.data
  })
}

export async function getSurahArabic(number) {
  return cached(`surah_ar_${number}`, async () => {
    const { data } = await api.get(`/surah/${number}`)
    return data.data
  })
}

export async function getSurahWithAudio(number) {
  return cached(`surah_audio_${number}`, async () => {
    const { data } = await api.get(`/surah/${number}/ar.alafasy`)
    return data.data
  })
}

export async function getSurahTranslation(number) {
  return cached(`surah_fr_${number}`, async () => {
    const { data } = await api.get(`/surah/${number}/fr.hamidullah`)
    return data.data
  })
}

export async function getSurahTransliteration(number) {
  return cached(`surah_trans_${number}`, async () => {
    const { data } = await api.get(`/surah/${number}/en.transliteration`)
    return data.data
  })
}

/**
 * Fetch tajweed-marked text from alquran.cloud edition "quran-tajweed".
 * Returns a map: verseNumber → tajweedHtml string
 * Tags format: <tajweed class=rule_name>text</tajweed>
 */
export async function getTajweedVerses(surahNumber) {
  return cached(`tajweed_${surahNumber}`, async () => {
    try {
      const { data } = await api.get(`/surah/${surahNumber}/quran-tajweed`)
      const map = {}
      for (const ayah of data.data?.ayahs || []) {
        map[ayah.numberInSurah] = ayah.text || ''
      }
      return map
    } catch {
      return {} // graceful fallback — VerseDisplay will show plain text
    }
  })
}

/** Texte sans harakat, utilisé uniquement pour la comparaison de prononciation. */
export async function getSurahSimpleClean(number) {
  return cached(`surah_clean_${number}`, async () => {
    const { data } = await api.get(`/surah/${number}/quran-simple-clean`)
    return data.data
  })
}

export async function getFullSurah(number) {
  const [arabic, audio, translation, transliteration, tajweedMap, clean] = await Promise.all([
    getSurahArabic(number),
    getSurahWithAudio(number),
    getSurahTranslation(number),
    getSurahTransliteration(number),
    getTajweedVerses(number),
    getSurahSimpleClean(number),
  ])

  // L'API colle la Basmala au verset 1 : elle est déjà affichée en bandeau.
  // La sourate 1 la garde (c'est son verset 1).
  const withoutBasmala = (text, ayah) =>
    arabic.number !== 1 && ayah.numberInSurah === 1 ? stripBasmala(text) : text

  return {
    ...arabic,
    ayahs: arabic.ayahs.map((ayah, i) => ({
      ...ayah,
      text:      withoutBasmala(ayah.text, ayah),
      cleanText: withoutBasmala(clean.ayahs[i]?.text || '', ayah),
      audio: audio.ayahs[i]?.audio || `${AUDIO_BASE}/${ayah.number}.mp3`,
      audioSecondary: audio.ayahs[i]?.audioSecondary || [],
      translation:    translation.ayahs[i]?.text || '',
      transliteration: transliteration.ayahs[i]?.text || '',
      tajweedText:    tajweedMap[ayah.numberInSurah] || '',
    })),
  }
}

export function getAudioUrl(verseNumber) {
  return `${AUDIO_BASE}/${verseNumber}.mp3`
}

export async function searchQuran(query, language = 'fr.hamidullah') {
  const { data } = await api.get(`/search/${encodeURIComponent(query)}/all/${language}`)
  return data.data
}
