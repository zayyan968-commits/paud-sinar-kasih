@echo off
setlocal

rem Pindah ke direktori tempat skrip ini berada
cd /d "%~dp0"

echo ========================================================
echo   PAUD Sinar Kasih - Menyiapkan Server Lokal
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

rem 4. Periksa apakah port 4321 sedang dipakai
powershell -NoProfile -Command "$busy = $false; if (Get-NetTCPConnection -LocalPort 4321 -State Listen -ErrorAction SilentlyContinue) { $busy = $true } else { try { $l = New-Object System.Net.Sockets.TcpListener ([System.Net.IPAddress]::Any, 4321); $l.Start(); $l.Stop(); } catch { $busy = $true } }; if ($busy) { exit 1 } else { exit 0 }"
if %errorlevel% neq 0 (
    echo [ERROR] Port 4321 sedang dipakai.
    echo Kemungkinan server sebelumnya masih menyala, tutup dulu lalu coba lagi.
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

rem 7. Buka browser default dan tampilkan alamat akses
start "" "http://localhost:4321"

echo.
echo ========================================================
echo   Server Berhasil Dijalankan!
echo ========================================================
echo.
echo Alamat situs yang dapat diakses:
echo   - Komputer ini (Lokal) : http://localhost:4321/
powershell -NoProfile -Command "$ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -ne '127.0.0.1' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -ExpandProperty IPAddress -ErrorAction SilentlyContinue; if ($ips) { foreach ($ip in $ips) { Write-Host ('  - HP / Jaringan WiFi   : http://' + $ip + ':4321/') } }"
echo.
echo Catatan:
echo   - Log server berjalan di jendela terminal terpisah.
echo   - Untuk menghentikan server, tekan Ctrl+C di jendela server
echo     atau tutup jendela terminal server tersebut.
echo.
echo Tekan tombol apa saja untuk menutup jendela peluncur ini...
pause >nul
