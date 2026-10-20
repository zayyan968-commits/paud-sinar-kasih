<#
.SYNOPSIS
  Skrip otomasi build dan deploy pratinjau ke Cloudflare Workers dengan Aset Statis.
.DESCRIPTION
  1. Memeriksa kebersihan status Git (peringatan jika ada uncommitted changes).
  2. Menjalankan proses build Astro (npm run build).
  3. Memindai folder dist sebelum diunggah (mencegah kebocoran kunci rahasia, file .env/.dev.vars, nama variabel rahasia dengan nilainya, dan string berpola kunci).
  4. Menjalankan pemeriksaan rilis data & status WhatsApp sementara (scripts/cek-dummy.mjs).
  5. Meminta konfirmasi pengguna sebelum menjalankan npx wrangler deploy.
.PARAMETER ProjectName
  Nama Worker Cloudflare. Nilai bawaan: 'paud-sinar-kasih'.
#>
[CmdletBinding()]
param(
    [string]$ProjectName = "paud-sinar-kasih"
)

$ErrorActionPreference = "Stop"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "    BUILD & DEPLOY WORKER - PAUD SINAR KASIH (SSR + D1)     " -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

# 1. Peringatkan jika git status tidak bersih, minta konfirmasi untuk lanjut
try {
    $gitStatus = git status --porcelain
    if ($LASTEXITCODE -eq 0 -and $gitStatus) {
        Write-Host ""
        Write-Host "PERINGATAN: Working tree Git tidak bersih (ada file yang belum di-commit):" -ForegroundColor Yellow
        Write-Host ($gitStatus | Out-String) -ForegroundColor Yellow
        $lanjutGit = Read-Host "Apakah Anda ingin tetap melanjutkan proses build dan deploy? (y/N)"
        if ($lanjutGit -notmatch '^(y|ya|yes)$') {
            Write-Host "Deploy dibatalkan oleh pengguna." -ForegroundColor Red
            exit 1
        }
    }
}
catch {
    Write-Host "Catatan: Tidak dapat memeriksa status Git (mengabaikan langkah ini)." -ForegroundColor Gray
}

# 2. Menjalankan npm run build
Write-Host ""
Write-Host "==> [1/4] Menjalankan: npm run build..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Error "Proses build Astro gagal. Deploy dihentikan."
    exit 1
}

# 3. Pindai folder dist sebelum mengunggah
$distPath = Join-Path $PSScriptRoot "..\dist"
$distResolved = [System.IO.Path]::GetFullPath($distPath)

if (-not (Test-Path $distResolved)) {
    Write-Error "Folder dist tidak ditemukan di: $distResolved"
    exit 1
}

Write-Host ""
Write-Host "==> [2/4] Memindai folder dist untuk memverifikasi keamanan..." -ForegroundColor Cyan
$violations = @()

$allFiles = Get-ChildItem -Path $distResolved -Recurse -File -Force

foreach ($file in $allFiles) {
    $relPath = $file.FullName.Substring($distResolved.Length).TrimStart('\', '/')

    # Pengecekan nama file (.env atau .dev.vars)
    if ($file.Name -match '^\.env' -or $file.Name -match '^\.dev\.vars' -or $file.FullName -match '[\/\\](\.env|\.dev\.vars)') {
        $violations += "Nama file rahasia ditemukan di dist: $relPath"
    }

    # Pengecekan isi file
    try {
        $content = [System.IO.File]::ReadAllText($file.FullName)

        # Pola kunci Resend (re_ diikuti 20 karakter atau lebih)
        if ($content -match 're_[A-Za-z0-9_-]{20,}') {
            $violations += "File '$relPath' terdeteksi memuat string berpola API Key Resend."
        }

        # Nama variabel rahasia dengan nilainya
        if ($content -match '(?m)^(EMAIL_API_KEY|RESEND_API_KEY|EMAIL_PENERIMA|WHATSAPP_TUJUAN_SEMENTARA)\s*=\s*\S+') {
            $violations += "File '$relPath' terdeteksi memuat deklarasi variabel rahasia dengan nilainya."
        }

        # Kata 'simulasi'
        if ($content -match '(?i)simulasi') {
            $violations += "File '$relPath' terdeteksi memuat kata 'simulasi'."
        }
    }
    catch {
        # Abaikan file biner yang tidak bisa dibaca sebagai teks UTF-8
    }
}

if ($violations.Count -gt 0) {
    Write-Host ""
    Write-Host "[BATAL] Pemindaian folder dist menemukan pelanggaran keamanan:" -ForegroundColor Red
    foreach ($item in $violations) {
        Write-Host "  [X] $item" -ForegroundColor Red
    }
    Write-Host ""
    Write-Host "Deploy dibatalkan demi keamanan! Periksa isi dist sebelum melanjutkan." -ForegroundColor Red
    exit 1
}

Write-Host "  [OK] Hasil pemindaian: BERSIH (0 file rahasia, 0 deklarasi rahasia, 0 kunci API)." -ForegroundColor Green

# 4. Tampilkan Pemeriksaan Rilis Data & WhatsApp Sebelum Konfirmasi
Write-Host ""
Write-Host "==> [3/4] Menjalankan pemeriksaan rilis..." -ForegroundColor Cyan
node scripts/cek-dummy.mjs

# 5. Minta konfirmasi pengguna sebelum menjalankan wrangler deploy
Write-Host ""
Write-Host "==> [4/4] Kesiapan Deploy Cloudflare Worker (dengan Aset Statis)" -ForegroundColor Cyan
Write-Host "Nama Worker  : $ProjectName" -ForegroundColor Yellow
Write-Host "Konfigurasi  : dist/server/wrangler.json" -ForegroundColor Yellow
Write-Host ""

$konfirmasi = Read-Host "Apakah Anda yakin ingin mengunggah ke Cloudflare Worker sekarang? (y/N)"
if ($konfirmasi -notmatch '^(y|ya|yes)$') {
    Write-Host "Pengunggahan dibatalkan oleh pengguna." -ForegroundColor Yellow
    exit 0
}

Write-Host "==> Menjalankan: npx wrangler deploy --config dist/server/wrangler.json" -ForegroundColor Cyan
npx wrangler deploy --config dist/server/wrangler.json
