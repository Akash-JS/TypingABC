"use client"

import React, { useEffect, useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"

const ALPHABET = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i))

function shuffle<T>(arr: T[]) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export default function Page() {
  const [mode, setMode] = useState<"ABC" | "Chaos">("ABC")
  const [letters, setLetters] = useState<string[]>(ALPHABET)
  const [index, setIndex] = useState(0)
  const [started, setStarted] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [feedback, setFeedback] = useState<null | "correct" | "incorrect">(null)
  const [personalBest, setPersonalBest] = useState<number | null>(null)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true)

  const startRef = useRef<number | null>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    const keyHandler = (e: KeyboardEvent) => {
      const pressed = e.key.toUpperCase()
      if (/^[A-Z]$/.test(pressed) && soundEnabled) speakLetter(pressed)
      
      const key = e.key.toUpperCase()
      const target = letters[index]
      if (!target) return
      if (key === target) {
        if (!started) startTimer()
        setFeedback("correct")
        playSound("/sounds/success.mp3")
        setTimeout(() => setFeedback(null), 300)
        const next = index + 1
        setIndex(next)
        if (next >= letters.length) {
          win()
        }
      } else {
        if (!started) return
        setFeedback("incorrect")
        playSound("/sounds/error.mp3")
        setTimeout(() => setFeedback(null), 500)
      }
    }

    window.addEventListener("keydown", keyHandler)
    return () => window.removeEventListener("keydown", keyHandler)
  }, [index, letters, started, soundEnabled])

  useEffect(() => {
    const key = localStorage.getItem(getBestKey())
    if (key) setPersonalBest(Number(key))
    const s = localStorage.getItem("typing-abc-sound-enabled")
    if (s !== null) setSoundEnabled(s === "1")
  }, [mode])

  function getBestKey() {
    return `typing-abc-best-${mode}`
  }

  function startTimer() {
    setStarted(true)
    startRef.current = Date.now()
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = window.setInterval(() => {
      if (startRef.current) setElapsed(Date.now() - startRef.current)
    }, 50)
  }

  function stopTimer() {
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
  }

  async function win() {
    stopTimer()
    setStarted(false)
    const final = elapsed
    const key = getBestKey()
    const prev = Number(localStorage.getItem(key) || 0)
    if (!prev || final < prev) {
      localStorage.setItem(key, String(final))
      setPersonalBest(final)
    }
    try {
      const confetti = (await import("canvas-confetti")).default
      confetti({ particleCount: 200, spread: 100 })
    } catch (err) {
      // ignore if confetti fails
    }
  }

  function reset() {
    stopTimer()
    setStarted(false)
    setElapsed(0)
    setIndex(0)
    setFeedback(null)
    setLetters(mode === "ABC" ? ALPHABET : shuffle(ALPHABET))
  }

  function changeMode(m: "ABC" | "Chaos") {
    setMode(m)
    setLetters(m === "ABC" ? ALPHABET : shuffle(ALPHABET))
    setIndex(0)
    setStarted(false)
    setElapsed(0)
    setFeedback(null)
  }

  function playSound(src: string) {
    try {
      const a = new Audio(src)
      a.play().catch(() => fallbackBeep("success"))
    } catch (e) {
      fallbackBeep("success")
    }
  }

  function fallbackBeep(type: "success" | "error" = "success") {
    try {
      const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.connect(g)
      g.connect(ctx.destination)
      o.type = "sine"
      o.frequency.value = type === "success" ? 880 : 220
      g.gain.value = 0.0001
      const now = ctx.currentTime
      o.start(now)
      g.gain.exponentialRampToValueAtTime(0.2, now + 0.01)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
      o.stop(now + 0.25)
    } catch (e) {
      // ignore audio errors
    }
  }

  function speakLetter(letter: string) {
    try {
      const synth = (window as any).speechSynthesis
      if (!synth) return
      const utter = new SpeechSynthesisUtterance(letter)
      utter.rate = 0.8
      utter.pitch = 1.2
      synth.cancel()
      synth.speak(utter)
    } catch (e) {
      // ignore if speech fails
    }
  }

  function format(ms: number) {
    const s = Math.floor(ms / 1000)
    const m = Math.floor(s / 60)
    const sec = s % 60
    const cent = Math.floor((ms % 1000) / 10)
    return `${m}:${String(sec).padStart(2, "0")}.${String(cent).padStart(2, "0")}`
  }

  const target = letters[index]

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 to-white flex flex-col">
      <div className="p-4 flex items-center justify-between">
        <div className="flex gap-2">
          <button
            className={`px-3 py-1 rounded-md ${mode === "ABC" ? "bg-indigo-600 text-white" : "bg-white border"}`}
            onClick={() => changeMode("ABC")}
          >
            ABC Mode
          </button>
          <button
            className={`px-3 py-1 rounded-md ${mode === "Chaos" ? "bg-indigo-600 text-white" : "bg-white border"}`}
            onClick={() => changeMode("Chaos")}
          >
            Chaos Mode
          </button>
          <button
            title="Toggle sound"
            onClick={() => {
              setSoundEnabled((s) => {
                const next = !s
                try {
                  localStorage.setItem("typing-abc-sound-enabled", next ? "1" : "0")
                } catch (e) {}
                return next
              })
            }}
            className={`px-3 py-1 rounded-md ml-2 ${soundEnabled ? "bg-emerald-500 text-white" : "bg-gray-200 text-gray-600"}`}
          >
            {soundEnabled ? "🔊 Sound" : "🔇 Sound"}
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-sm text-gray-600">Timer</div>
          <div className="px-3 py-1 bg-white rounded shadow text-lg font-mono">{format(elapsed)}</div>
          <div className="text-sm text-gray-600">Personal Best</div>
          <div className="px-3 py-1 bg-white rounded shadow text-sm font-mono">{personalBest ? format(personalBest) : "—"}</div>
          <button className="ml-3 px-3 py-1 bg-red-100 text-red-700 rounded" onClick={reset}>
            Try Again
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={index}
            initial={{ opacity: 0, scale: 0.8 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className={`select-none text-center`}
            style={{
              textShadow:
                feedback === "correct"
                  ? "0 0 30px rgba(34,197,94,0.8)"
                  : feedback === "incorrect"
                  ? "0 0 20px rgba(239,68,68,0.8)"
                  : "none",
            }}
            animate={{
              opacity: 1,
              scale: feedback === "correct" ? [1, 1.25, 1] : 1,
              x: feedback === "incorrect" ? [0, -18, 18, -12, 12, 0] : 0,
            }}
          >
            <div className="pointer-events-none flex items-center justify-center">
              <span className="font-extrabold tracking-tight text-black text-[12rem] sm:text-[14rem] md:text-[18rem] lg:text-[20rem] leading-none">
                {target}
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="p-6 bg-white border-t">
        <div className="max-w-4xl mx-auto">
          <div className="text-sm text-gray-600 mb-3">Virtual Keyboard — highlighting the target key</div>
          <div className="grid grid-cols-13 gap-2">
            {ALPHABET.map((l) => (
              <div
                key={l}
                className={`flex items-center justify-center h-12 rounded-md select-none text-lg font-semibold 
                  ${l === target ? "bg-emerald-300 scale-105" : "bg-gray-100"}`}
              >
                {l}
              </div>
            ))}
          </div>
          <div className="mt-4 text-sm text-gray-600">Press the matching physical key on your keyboard. Sound files: <span className="font-mono">/sounds/success.mp3</span> and <span className="font-mono">/sounds/error.mp3</span> (placeholders).</div>
        </div>
      </div>
    </div>
  )
}
