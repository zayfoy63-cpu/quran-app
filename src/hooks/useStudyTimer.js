import { useEffect, useRef } from 'react'
import { useApp } from '../context/AppContext'
import { isAnyAudioPlaying } from './useAudio'

const IDLE_LIMIT = 2 * 60 * 1000 // sans interaction ni son, on ne compte plus
const SAVE_EVERY = 15           // secondes
const MIN_SESSION = 10          // en dessous, ce n'est pas une session

/**
 * Mesure le temps réel d'écoute (son en cours, même écran éteint)
 * et d'étude (page visible et utilisée).
 */
export function useStudyTimer() {
  const { addSession } = useApp()
  const addSessionRef = useRef(addSession)
  addSessionRef.current = addSession

  useEffect(() => {
    const sessionId = Date.now()
    let last = Date.now()
    let lastInteraction = Date.now()
    let pending = 0 // secondes non enregistrées
    let total = 0

    function tick() {
      const now = Date.now()
      const elapsed = (now - last) / 1000
      last = now
      // Les navigateurs ralentissent les minuteries en arrière-plan
      if (isAnyAudioPlaying()) {
        const seconds = Math.min(elapsed, 60)
        pending += seconds
        total += seconds
      } else if (document.visibilityState === 'visible' && now - lastInteraction < IDLE_LIMIT) {
        const seconds = Math.min(elapsed, 2)
        pending += seconds
        total += seconds
      }
      if (pending >= SAVE_EVERY) save()
    }

    function save() {
      const seconds = Math.round(pending)
      if (total < MIN_SESSION || seconds < 1) return
      addSessionRef.current(seconds, sessionId)
      pending = 0
    }

    const onInteraction = () => { lastInteraction = Date.now() }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        tick()
        save()
      } else {
        last = Date.now()
        onInteraction()
      }
    }

    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    events.forEach(e => window.addEventListener(e, onInteraction, { passive: true }))
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', save)
    const interval = setInterval(tick, 1000)

    return () => {
      clearInterval(interval)
      events.forEach(e => window.removeEventListener(e, onInteraction))
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [])
}
