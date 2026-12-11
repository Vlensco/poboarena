@echo off
title Hentikan POBO Arena Auto-Start
echo Menghentikan watchdog POBO Arena dan Cloudflare Tunnel...
if exist "D:\pobo-arena\scripts\.pobo-autostart.lock" (
  set /p POBO_PID=<"D:\pobo-arena\scripts\.pobo-autostart.lock"
  if not "%POBO_PID%"=="" (
    taskkill /PID %POBO_PID% /T /F >nul 2>&1
  )
  del /f /q "D:\pobo-arena\scripts\.pobo-autostart.lock" >nul 2>&1
)
taskkill /IM cloudflared.exe /F >nul 2>&1
echo Selesai.
pause
