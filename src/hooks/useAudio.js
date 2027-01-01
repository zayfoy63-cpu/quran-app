import { useState, useEffect, useRef, useCallback } from 'react'

// Un seul son à la fois : tous les lecteurs montés sont enregistrés ici
const players = new Set()
const playListeners = new Set()

export function pauseAllAudio(except = null) {
  players.forEach(p => { if (p !== except) p.interrupt() })
}

export function isAnyAudioPlaying() {
  return [...players].some(p => !p.audio.paused)
}

export function onAudioPlay(listener) {
  playListeners.add(listener)
  return () => playListeners.delete(listener)
}

export function useAudio({ onInterrupted } = {}) {
  const audioRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [error, setError] = useState(null)
  const repeatCountRef = useRef(0)
  const targetRepeatRef = useRef(1)
  const onEndRef = useRef(null)
  const replayTimerRef = useRef(null)
  const onInterruptedRef = useRef(onInterrupted)
  onInterruptedRef.current = onInterrupted

  useEffect(() => {
    const audio = new Audio()
    audio.preload = 'metadata'
    audioRef.current = audio

    const player = {
      audio,
      interrupt: () => {
        clearTimeout(replayTimerRef.current)
        audio.pause()
        setIsPlaying(false)
        setIsLoading(false)
        onInterruptedRef.current?.()
      },
    }
    players.add(player)

    const handlePlay = () => {
      pauseAllAudio(player)
      setIsPlaying(true)
      playListeners.forEach(listener => listener())
    }
    // Pause venant du système (appel, écran verrouillé…) ; la fin de piste est gérée par 'ended'
    const handlePause = () => { if (audio.paused && !audio.ended) setIsPlaying(false) }
    const handlePlaying = () => setIsLoading(false)
    const handleTimeUpdate = () => setCurrentTime(audio.currentTime)
    const handleDurationChange = () => setDuration(audio.duration || 0)
    const handleEnded = () => {
      repeatCountRef.current += 1
      if (repeatCountRef.current < targetRepeatRef.current) {
        // pause 600ms then replay
        replayTimerRef.current = setTimeout(() => {
          audio.currentTime = 0
          audio.play().catch(() => {})
        }, 600)
      } else {
        setIsPlaying(false)
        repeatCountRef.current = 0
        if (onEndRef.current) onEndRef.current()
      }
    }
    const handleCanPlay = () => setIsLoading(false)
    const handleWaiting = () => setIsLoading(true)
    const handleError = () => {
      setError('Impossible de charger le fichier audio.')
      setIsLoading(false)
      setIsPlaying(false)
    }

    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('durationchange', handleDurationChange)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('canplay', handleCanPlay)
    audio.addEventListener('waiting', handleWaiting)
    audio.addEventListener('error', handleError)
    audio.addEventListener('play', handlePlay)
    audio.addEventListener('pause', handlePause)
    audio.addEventListener('playing', handlePlaying)

    return () => {
      clearTimeout(replayTimerRef.current)
      players.delete(player)
      audio.pause()
      audio.removeEventListener('play', handlePlay)
      audio.removeEventListener('pause', handlePause)
      audio.removeEventListener('playing', handlePlaying)
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('durationchange', handleDurationChange)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('canplay', handleCanPlay)
      audio.removeEventListener('waiting', handleWaiting)
      audio.removeEventListener('error', handleError)
    }
  }, [])

  // Prépare une piste sans la lire
  const load = useCallback((url, repeatTimes = 1, onEnd = null) => {
    const audio = audioRef.current
    if (!audio) return
    clearTimeout(replayTimerRef.current)
    setError(null)
    setIsPlaying(false)
    setIsLoading(false)
    repeatCountRef.current = 0
    targetRepeatRef.current = repeatTimes
    onEndRef.current = onEnd

    audio.src = url
    audio.load()
  }, [])

  const loadAndPlay = useCallback((url, repeatTimes = 1, onEnd = null) => {
    const audio = audioRef.current
    if (!audio) return
    load(url, repeatTimes, onEnd)
    setIsLoading(true)
    audio.play()
      .then(() => setIsPlaying(true))
      .catch(e => {
        if (e.name === 'AbortError') return // interrompu par une pause ou une autre piste
        setError('Lecture impossible.')
        setIsLoading(false)
      })
  }, [load])

  const play = useCallback(() => {
    const audio = audioRef.current
    if (!audio?.src) return
    audio.play()
      .then(() => setIsPlaying(true))
      .catch(() => {})
  }, [])

  const pause = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    clearTimeout(replayTimerRef.current)
    audio.pause()
    setIsPlaying(false)
    setIsLoading(false)
  }, [])

  const toggle = useCallback(() => {
    isPlaying ? pause() : play()
  }, [isPlaying, play, pause])

  const seek = useCallback((time) => {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = time
  }, [])

  const setVolumeLevel = useCallback((v) => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = v
    setVolume(v)
  }, [])

  const stop = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    clearTimeout(replayTimerRef.current)
    audio.pause()
    audio.currentTime = 0
    setIsPlaying(false)
    repeatCountRef.current = 0
  }, [])

  const setRepeat = useCallback((times) => {
    targetRepeatRef.current = times
    repeatCountRef.current = 0
  }, [])

  return {
    isPlaying, isLoading, currentTime, duration, volume, error,
    load, loadAndPlay, play, pause, toggle, seek, setVolumeLevel, stop, setRepeat,
    audioRef,
  }
}
