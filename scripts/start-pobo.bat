@echo off
title POBO Arena Auto-Start
echo Menjalankan POBO Arena (Next.js + Cloudflare Quick Tunnel) di background...
wscript.exe "D:\pobo-arena\scripts\start-pobo-hidden.vbs"
echo.
echo Menunggu link publik aktif (sekitar 8 detik)...
timeout /t 8 /nobreak >nul
if exist "D:\pobo-arena\LIVE_URL.txt" (
  type "D:\pobo-arena\LIVE_URL.txt"
) else (
  echo LIVE_URL.txt belum tersedia, cek log di D:\pobo-arena\logs\autostart.log
)
echo.
pause
