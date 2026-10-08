<#
.SYNOPSIS
  Skrip otomasi build dan deploy versi demo ke Cloudflare Pages.
.DESCRIPTION
  1. Memeriksa kebersihan status Git (peringatan & konfirmasi jika ada uncommitted changes).
  2. Menyetel PENDAFTARAN_AKTIF=true dan MODE_DEMO=true khusus untuk sesi build Astro (lalu mengembalikannya).
  3. Memindai folder dist sebelum diunggah (mencegah kebocoran kunci Resend, file .env/.dev.vars, dan kata "simulasi").
  4. Meminta konfirmasi pengguna sebelum menjalankan 'npx wrangler pages deploy'.
.PARAMETER ProjectName
  Nama proyek Cloudflare Pages. Nilai bawaan: 'paud-sinar-kasih'.
#>
[CmdletBinding()]
param(
    [string]$ProjectName = "paud-sinar-kasih"
)

$ErrorActionPreference = "Stop"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "      DEPLOY DEMO — PAUD SINAR KASIH (CLOUDFLARE PAGES)     " -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

# 1. Peringatkan jika git status tidak bersih, minta konfirmasi untuk lanjut
try {
    $gitStatus = git status --porcelain
    if ($LASTEXITCODE -eq 0 -and $gitStatus) {
        Write-Host ""
        Write-Host "PERINGATAN: Working tree Git tidak bersih (ada file yang belum di-commit):" -ForegroundColor Yellow
        Write-Host ($gitStatus | Out-String) -ForegroundColor Yellow
        $lanjutGit = Read-Host "Apakah Anda ingin tetap melanjutkan proses build dan deploy demo? (y/N)"
        if ($lanjutGit -notmatch '^(y|ya|yes)$') {
            Write-Host "Deploy demo dibatalkan oleh pengguna." -ForegroundColor Red
            exit 1
        }
    }
}
catch {
    Write-Host "Catatan: Tidak dapat memeriksa status Git (mengabaikan langkah ini)." -ForegroundColor Gray
}

# 2. Set PENDAFTARAN_AKTIF=true dan MODE_DEMO=true hanya untuk proses build, lalu npm run build
$prevPendaftaran = $env:PENDAFTARAN_AKTIF
$prevModeDemo = $env:MODE_DEMO

try {
    Write-Host ""
    Write-Host "==> [1/3] Menyiapkan variabel build (PENDAFTARAN_AKTIF=true, MODE_DEMO=true)..." -ForegroundColor Cyan
    $env:PENDAFTARAN_AKTIF = "true"
    $env:MODE_DEMO = "true"

    Write-Host "==> Menjalankan: npm run build..." -ForegroundColor Cyan
    npm run build
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Proses build Astro gagal. Deploy demo dihentikan."
        exit 1
    }
}
finally {
    # Kembalikan variabel lingkungan ke kondisi awal
    $env:PENDAFTARAN_AKTIF = $prevPendaftaran
    $env:MODE_DEMO = $prevModeDemo
}

# 3. Pindai folder dist sebelum mengunggah
$distPath = Join-Path $PSScriptRoot "..\dist"
$distResolved = [System.IO.Path]::GetFullPath($distPath)

if (-not (Test-Path $distResolved)) {
    Write-Error "Folder dist tidak ditemukan di: $distResolved"
    exit 1
}

Write-Host ""
Write-Host "==> [2/3] Memindai folder dist untuk memverifikasi keamanan..." -ForegroundColor Cyan
$violations = @()

$allFiles = Get-ChildItem -Path $distResolved -Recurse -File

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
            $violations += "File '$relPath' terdeteksi memuat string berpola API Key Resend (kunci tidak ditampilkan demi keamanan)."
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

Write-Host "  [OK] Hasil pemindaian: BERSIH (0 kunci Resend, 0 file env, 0 kata 'simulasi')." -ForegroundColor Green

# 4. Minta konfirmasi pengguna sebelum menjalankan wrangler deploy
Write-Host ""
Write-Host "==> [3/3] Kesiapan Deploy Cloudflare Pages" -ForegroundColor Cyan
Write-Host "Nama Proyek : $ProjectName" -ForegroundColor Yellow
Write-Host "Folder Build: $distResolved" -ForegroundColor Yellow
Write-Host ""

$konfirmasi = Read-Host "Apakah Anda yakin ingin mengunggah ke Cloudflare Pages sekarang? (y/N)"
if ($konfirmasi -notmatch '^(y|ya|yes)$') {
    Write-Host "Pengunggahan dibatalkan oleh pengguna." -ForegroundColor Yellow
    exit 0
}

Write-Host "==> Menjalankan: npx wrangler pages deploy dist --project-name=$ProjectName" -ForegroundColor Cyan
npx wrangler pages deploy dist --project-name=$ProjectName
