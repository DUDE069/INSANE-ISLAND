@echo off
cd /d "%~dp0"

:: Terminate previous notch instances
taskkill /F /IM "INSANE-Notch.exe" /IM "rea-notch.exe" /IM "REA-Notch.exe" >nul 2>&1

:: Launch INSANE Notch
start "" "%~dp0INSANE-Notch.exe"
exit
