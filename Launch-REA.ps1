# PowerShell launcher for REA Dynamic Island Notch
$PSScriptRoot = Split-Path -Parent -Path $MyInvocation.MyCommand.Definition
Set-Location $PSScriptRoot
Write-Host "Launching REA Dynamic Island Notch..." -ForegroundColor Cyan
Start-Process -FilePath "$PSScriptRoot\REA-Notch.exe"
