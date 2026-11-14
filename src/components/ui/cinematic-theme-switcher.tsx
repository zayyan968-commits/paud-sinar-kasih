"use client"

import * as React from "react"
import { useState, useEffect, useRef } from "react"
import { Sun, Moon } from "lucide-react"

interface Particle {
  id: number
  delay: number
  duration: number
}

export interface CinematicThemeSwitcherProps {
  className?: string
  onChange?: (isDark: boolean) => void
}

export function CinematicThemeSwitcher({ className = "", onChange }: CinematicThemeSwitcherProps) {
  const [mounted, setMounted] = useState(false)
  const [isDark, setIsDark] = useState(false)
  const [particles, setParticles] = useState<Particle[]>([])
  const [isAnimating, setIsAnimating] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)

  // Inisialisasi tema dari localStorage atau preferensi sistem
  useEffect(() => {
    try {
      const saved = localStorage.getItem("admin-theme")
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
      const darkActive = saved === "dark" || (!saved && prefersDark)
      setIsDark(darkActive)
      if (darkActive) {
        document.documentElement.classList.add("dark")
        document.documentElement.style.colorScheme = "dark"
      } else {
        document.documentElement.classList.remove("dark")
        document.documentElement.style.colorScheme = "light"
      }
    } catch (_) {}
    setMounted(true)
  }, [])

  // Efek partikel sinematik saat di-klik
  const generateParticles = () => {
    const newParticles: Particle[] = []
    const particleCount = 3
    for (let i = 0; i < particleCount; i++) {
      newParticles.push({
        id: i,
        delay: i * 0.1,
        duration: 0.6 + i * 0.1,
      })
    }
    setParticles(newParticles)
    setIsAnimating(true)

    setTimeout(() => {
      setIsAnimating(false)
      setParticles([])
    }, 1000)
  }

  const handleToggle = () => {
    const nextDark = !isDark
    setIsDark(nextDark)
    generateParticles()

    try {
      localStorage.setItem("admin-theme", nextDark ? "dark" : "light")
      if (nextDark) {
        document.documentElement.classList.add("dark")
        document.documentElement.style.colorScheme = "dark"
      } else {
        document.documentElement.classList.remove("dark")
        document.documentElement.style.colorScheme = "light"
      }
    } catch (_) {}

    if (onChange) onChange(nextDark)
  }

  // Placeholder sebelum hidrasi untuk mencegah pergeseran layout
  if (!mounted) {
    return (
      <div className={`relative inline-block ${className}`}>
        <div className="relative flex h-[38px] w-[68px] sm:h-[44px] sm:w-[78px] items-center rounded-full bg-slate-200 dark:bg-slate-800 p-1" />
      </div>
    )
  }

  return (
    <div className={`relative inline-block select-none ${className}`}>
      {/* Filter SVG Film Grain Texture */}
      <svg className="absolute w-0 h-0" aria-hidden="true">
        <defs>
          <filter id="cinematic-grain-light">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="4" result="noise" />
            <feColorMatrix in="noise" type="saturate" values="0" result="desaturatedNoise" />
            <feComponentTransfer in="desaturatedNoise" result="lightGrain">
              <feFuncA type="linear" slope="0.3" />
            </feComponentTransfer>
            <feBlend in="SourceGraphic" in2="lightGrain" mode="overlay" />
          </filter>
          <filter id="cinematic-grain-dark">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="4" result="noise" />
            <feColorMatrix in="noise" type="saturate" values="0" result="desaturatedNoise" />
            <feComponentTransfer in="desaturatedNoise" result="darkGrain">
              <feFuncA type="linear" slope="0.5" />
            </feComponentTransfer>
            <feBlend in="SourceGraphic" in2="darkGrain" mode="overlay" />
          </filter>
        </defs>
      </svg>

      {/* Tombol switch sinematik yang aksesibel */}
      <button
        ref={toggleRef}
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={isDark ? "Beralih ke mode terang" : "Beralih ke mode malam"}
        onClick={handleToggle}
        className="relative flex h-[38px] w-[68px] sm:h-[42px] sm:w-[76px] items-center rounded-full p-[4px] cursor-pointer transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 active:scale-95"
        style={{
          background: isDark
            ? "radial-gradient(ellipse at top left, #1e293b 0%, #0f172a 40%, #020617 100%)"
            : "radial-gradient(ellipse at top left, #ffffff 0%, #f1f5f9 40%, #cbd5e1 100%)",
          boxShadow: isDark
            ? "inset 3px 3px 8px rgba(0, 0, 0, 0.9), inset -3px -3px 8px rgba(71, 85, 105, 0.4), 0 2px 8px rgba(0, 0, 0, 0.4)"
            : "inset 3px 3px 8px rgba(148, 163, 184, 0.5), inset -3px -3px 8px rgba(255, 255, 255, 1), 0 2px 8px rgba(0, 0, 0, 0.08)",
          border: isDark ? "1.5px solid rgba(51, 65, 85, 0.6)" : "1.5px solid rgba(203, 213, 225, 0.6)",
        }}
      >
        {/* Ikon latar belakang Sun & Moon */}
        <div className="absolute inset-0 flex items-center justify-between px-2.5 pointer-events-none">
          <Sun size={15} className={`transition-colors duration-200 ${isDark ? "text-slate-500" : "text-amber-500"}`} />
          <Moon size={15} className={`transition-colors duration-200 ${isDark ? "text-amber-300" : "text-slate-400"}`} />
        </div>

        {/* Thumb lingkaran dengan fisika pegas */}
        <div
          className="relative z-10 flex h-[28px] w-[28px] sm:h-[32px] sm:w-[32px] items-center justify-center rounded-full overflow-hidden transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
          style={{
            transform: isDark ? "translateX(30px) sm:translateX(34px)" : "translateX(0px)",
            background: isDark
              ? "linear-gradient(145deg, #64748b 0%, #475569 50%, #334155 100%)"
              : "linear-gradient(145deg, #ffffff 0%, #fefefe 50%, #f8fafc 100%)",
            boxShadow: isDark
              ? "inset 1px 1px 2px rgba(100, 116, 139, 0.4), inset -1px -1px 2px rgba(0, 0, 0, 0.8), 0 4px 12px rgba(0, 0, 0, 0.5)"
              : "inset 1px 1px 2px rgba(203, 213, 225, 0.3), inset -1px -1px 2px rgba(255, 255, 255, 1), 0 4px 12px rgba(0, 0, 0, 0.12)",
            border: isDark ? "1.5px solid rgba(148, 163, 184, 0.3)" : "1.5px solid rgba(255, 255, 255, 0.9)",
          }}
        >
          {isDark ? (
            <Moon size={14} className="text-yellow-200" />
          ) : (
            <Sun size={14} className="text-amber-500" />
          )}
        </div>
      </button>
    </div>
  )
}

export default CinematicThemeSwitcher
