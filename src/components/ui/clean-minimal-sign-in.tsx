"use client"

import * as React from "react"
import { useState } from "react"
import { User, Lock, Eye, EyeOff, ArrowRight, Loader2 } from "lucide-react"

export interface SignIn2Props {
  /** Mode demo (menampilkan alert simulasi tanpa mutasi server) */
  isDemo?: boolean
  /** URL pengalihan setelah login sukses */
  redirectUrl?: string
  /** Judul form login */
  title?: string
  /** Subjudul form login */
  subtitle?: string
}

const SignIn2: React.FC<SignIn2Props> = ({
  isDemo = false,
  redirectUrl = "/admin",
  title = "Masuk ke Panel Admin",
  subtitle = "Pusat kendali website berbasis peran (Superadmin & Admin Sekolah).",
}) => {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const handleSignIn = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()

    const userTrimmed = username.trim()
    const passTrimmed = password.trim()

    if (!userTrimmed || !passTrimmed) {
      setError("Username dan kata sandi wajib diisi.")
      return
    }

    if (isDemo) {
      setError("")
      alert("Sign in successful! (Demo)")
      return
    }

    setError("")
    setIsLoading(true)

    try {
      const res = await fetch("/api/admin/masuk", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: userTrimmed,
          kataSandi: passTrimmed,
        }),
      })

      const data = await res.json().catch(() => null)

      if (res.ok && data?.ok) {
        window.location.href = data.redirect || redirectUrl
      } else {
        setError(data?.pesan || "Username atau kata sandi salah, atau akun sedang dinonaktifkan.")
        setIsLoading(false)
      }
    } catch {
      setError("Terjadi gangguan koneksi ke server. Periksa jaringan Anda.")
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-sm sm:max-w-md bg-gradient-to-b from-sky-50/60 via-white to-white rounded-3xl shadow-[0_20px_50px_-15px_rgba(15,23,42,0.08),0_1px_3px_rgba(15,23,42,0.04)] p-6 sm:p-9 flex flex-col items-center border border-blue-100 text-slate-800 relative transition-all">
        
        {/* Logo Resmi PAUD Sinar Kasih */}
        <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-white mb-4 shadow-lg shadow-slate-200/60 border border-slate-100 p-2.5 transition-transform hover:scale-105 duration-200">
          <img
            src="/images/logo-paud.png"
            alt="Logo PAUD Sinar Kasih"
            className="w-full h-full object-contain"
            loading="eager"
          />
        </div>

        {/* Badge Indikator Ruang Kendali */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-950 border border-amber-300/60 mb-2.5 shadow-2xs">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>Ruang Kendali Pengelola</span>
        </div>

        {/* Judul & Subjudul */}
        <h2 className="text-2xl font-bold mb-1.5 text-center text-slate-900 tracking-tight">
          {title}
        </h2>
        <p className="text-slate-500 text-sm mb-6 text-center leading-relaxed">
          {subtitle}
        </p>

        {/* Pesan Galat Dinamis */}
        {error && (
          <div
            className="w-full mb-4 p-3 bg-red-50 border border-red-200/80 rounded-xl text-[13px] text-red-800 font-medium flex items-center gap-2 animate-shake"
            role="alert"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0"></span>
            <span>{error}</span>
          </div>
        )}

        {/* Formulir Kredensial */}
        <form onSubmit={handleSignIn} className="w-full flex flex-col gap-3.5 mb-2" noValidate>
          {/* Input Username */}
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              <User className="w-4 h-4" />
            </span>
            <input
              id="username"
              name="username"
              placeholder="Username akun..."
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={username}
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-200 focus:border-sky-400 bg-slate-50/70 text-slate-900 text-[15px] sm:text-sm placeholder:text-slate-400 transition"
              onChange={(e) => setUsername(e.target.value)}
              disabled={isLoading}
            />
          </div>

          {/* Input Kata Sandi */}
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              <Lock className="w-4 h-4" />
            </span>
            <input
              id="kataSandi"
              name="kataSandi"
              placeholder="Ketik kata sandi..."
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={password}
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-200 focus:border-sky-400 bg-slate-50/70 text-slate-900 text-[15px] sm:text-sm placeholder:text-slate-400 transition"
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer transition select-none"
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              title={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {/* Informasi Lupa Sandi */}
          <div className="w-full flex justify-between items-center text-xs text-slate-400 px-0.5">
            <span>Lupa kata sandi? Hubungi Superadmin</span>
          </div>

          {/* Tombol Masuk Bersih Minimalis */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-gradient-to-b from-slate-800 to-slate-950 hover:from-slate-700 hover:to-slate-900 text-white font-medium py-2.5 rounded-xl shadow-md hover:shadow-lg hover:brightness-105 active:scale-[0.99] cursor-pointer transition mt-2 mb-2 flex items-center justify-center gap-2 disabled:opacity-75 disabled:cursor-wait"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                <span>Memverifikasi kredensial...</span>
              </>
            ) : (
              <>
                <span>Masuk ke Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Tautan Kembali ke Beranda */}
        <div className="w-full border-t border-slate-100 pt-3.5 mt-1 text-center">
          <a
            href="/"
            className="text-xs font-medium text-slate-500 hover:text-slate-900 inline-flex items-center gap-1.5 transition py-1"
          >
            <span>&larr;</span>
            <span>Kembali ke Halaman Utama</span>
          </a>
        </div>
      </div>
    </div>
  )
}

export { SignIn2 }
export default SignIn2
