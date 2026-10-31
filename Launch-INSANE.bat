@echo off
cd /d "%~dp0"
taskkill /F /IM "INSANE-Notch.exe" /IM "rea-notch.exe" /IM "REA-Notch.exe" >nul 2>&1
start "" "%~dp0INSANE-Notch.exe"
exit
