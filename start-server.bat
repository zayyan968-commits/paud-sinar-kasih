@echo off
setlocal EnableDelayedExpansion

rem Pindah ke direktori tempat skrip ini berada
cd /d "%~dp0"

echo ========================================================
echo   PAUD Sinar Kasih - Menyiapkan Website dan Admin
echo ========================================================
echo.

rem 1. Periksa ketersediaan Node.js
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js belum terpasang di komputer ini.
    echo Silakan unduh dan pasang Node.js LTS dari https://nodejs.org/
    echo lalu coba jalankan kembali file ini.
    echo.
    echo Tekan tombol apa saja untuk keluar...
    pause >nul
    exit /b 1
)

rem 2. Periksa ketersediaan npm
where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] npm belum terpasang di komputer ini.
    echo Silakan pasang Node.js LTS dari https://nodejs.org/
    echo lalu coba jalankan kembali file ini.
    echo.
    echo Tekan tombol apa saja untuk keluar...
    pause >nul
    exit /b 1
)

rem 3. Periksa apakah folder node_modules ada
if not exist "node_modules\" (
    echo Folder node_modules belum ditemukan.
    echo Menjalankan npm install, mohon tunggu sebentar...
    echo.
    call npm install
    if errorlevel 1 (
        echo.
        echo [ERROR] Gagal menjalankan npm install.
        echo Periksa koneksi internet atau izin folder Anda, lalu coba lagi.
        echo.
        echo Tekan tombol apa saja untuk keluar...
        pause >nul
        exit /b 1
    )
    echo.
)

rem 4. Periksa apakah port 4321 sedang dipakai dan apakah itu server Astro kita
powershell -NoProfile -Command "$busy = $false; $isAstro = $false; if (Get-NetTCPConnection -LocalPort 4321 -State Listen -ErrorAction SilentlyContinue) { $busy = $true; try { $r = Invoke-WebRequest -Uri 'http://localhost:4321' -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop; if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { $isAstro = $true } } catch {} }; if ($isAstro) { exit 2 } elseif ($busy) { exit 1 } else { exit 0 }"
set PORT_STATUS=%errorlevel%

if %PORT_STATUS% equ 2 (
    echo [INFO] Server Astro sudah aktif dan merespons di port 4321.
    echo Langsung membuka Beranda dan Dashboard Admin di peramban...
    goto :buka_browser
)

if %PORT_STATUS% equ 1 (
    echo [ERROR] Port 4321 sedang dipakai oleh aplikasi lain.
    echo Silakan tutup aplikasi yang memakai port 4321 terlebih dahulu lalu coba lagi.
    echo.
    echo Tekan tombol apa saja untuk keluar...
    pause >nul
    exit /b 1
)

rem 5. Jalankan server dev Astro di jendela terminal terpisah
echo Memulai server Astro dev di port 4321...
start "PAUD Sinar Kasih - Server Dev" cmd /k "npm run dev -- --port 4321 --strictPort --host"

rem 6. Tunggu hingga server benar-benar merespons (maksimal 60 detik)
echo Menunggu server siap di http://localhost:4321 ...
powershell -NoProfile -Command "$ready = $false; for ($i = 0; $i -lt 60; $i++) { try { $r = Invoke-WebRequest -Uri 'http://localhost:4321' -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop; if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { $ready = $true; break } } catch {}; Start-Sleep -Seconds 1 }; if ($ready) { exit 0 } else { exit 1 }"
if %errorlevel% neq 0 (
    echo.
    echo [PERINGATAN] Batas waktu tunggu 60 detik telah habis. Server belum siap merespons.
    echo Silakan periksa jendela server Astro untuk melihat log atau pesan kesalahan.
    echo.
    echo Tekan tombol apa saja untuk keluar...
    pause >nul
    exit /b 1
)

:buka_browser
rem 7. Buka Beranda Website dan Dashboard Admin sekaligus di peramban
echo.
echo Membuka Beranda Website...
start "" "http://localhost:4321"

powershell -NoProfile -Command "Start-Sleep -Milliseconds 800"

echo Membuka Dashboard Admin...
start "" "http://localhost:4321/admin"

echo.
echo ========================================================
echo   Server dan Dashboard Admin Berhasil Dibuka!
echo ========================================================
echo.
echo Tab yang telah dibuka di peramban Anda:
echo   1. Beranda Website : http://localhost:4321/
echo   2. Dashboard Admin : http://localhost:4321/admin
echo.
powershell -NoProfile -Command "$ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -ne '127.0.0.1' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -ExpandProperty IPAddress -ErrorAction SilentlyContinue; if ($ips) { foreach ($ip in $ips) { Write-Host ('Akses dari HP / WiFi: http://' + $ip + ':4321/') } Write-Host '' }"
echo Catatan:
echo   - Log server berjalan di jendela terminal 'PAUD Sinar Kasih - Server Dev'.
echo   - Untuk menghentikan server, tekan Ctrl+C pada jendela terminal tersebut.
echo.
echo Tekan tombol apa saja untuk menutup jendela peluncur ini...
pause >nul
