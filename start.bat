@echo off
setlocal
rem INSANE Notch - space-safe launcher (delegates to Launch-INSANE.bat)
cd /d "%~dp0"
call "%~dp0Launch-INSANE.bat" %*
exit /b %ERRORLEVEL%
