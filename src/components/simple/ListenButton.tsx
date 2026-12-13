import { useEffect, useState } from 'react'
import { IconPlayerStopFilled, IconVolume } from '@tabler/icons-react'
import { useLanguage, useTranslation } from '../../i18n'

const VOICE_LANG = { fr: 'fr-FR', en: 'en-GB' } as const

/**
 * « Écouter »: the screen read aloud by the phone's own voice (the Web Speech API). Nothing leaves the device. Hidden where the browser
 * has no voice; pressed again while it speaks, it stops. Leaving the screen stops it too.
 */
export function ListenButton({ text }: { text: string }) {
  const t = useTranslation().simple
  const language = useLanguage()
  const [speaking, setSpeaking] = useState(false)
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'

  // A new screen: whatever was being read stops.
  useEffect(() => {
    return () => {
      if (supported) window.speechSynthesis.cancel()
    }
  }, [text, supported])

  if (!supported) return null

  function toggle() {
    const synth = window.speechSynthesis
    if (speaking) {
      synth.cancel()
      setSpeaking(false)
      return
    }
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = VOICE_LANG[language]
    utterance.rate = 0.9
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    setSpeaking(true)
    synth.speak(utterance)
  }

  const Icon = speaking ? IconPlayerStopFilled : IconVolume
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={speaking}
      className="min-h-[52px] px-[18px] rounded-full flex items-center gap-2 font-bold shrink-0"
      style={{ background: 'var(--color-surface)', boxShadow: 'var(--card-shadow)', border: 'var(--card-border, none)', color: 'var(--color-brand)', fontSize: '1.125rem' }}
    >
      <Icon size={24} stroke={2} aria-hidden />
      {speaking ? t.stopListening : t.listen}
    </button>
  )
}
