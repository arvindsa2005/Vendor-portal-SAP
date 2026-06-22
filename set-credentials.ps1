# ============================================================
# set-credentials.ps1
# Run this script once to store your SAP credentials into
# sap-credentials.json, which proxy.conf.js reads at startup.
#
# Usage:  .\set-credentials.ps1
# ============================================================

$user = Read-Host "Enter SAP username"
$pass = Read-Host "Enter SAP password" -AsSecureString
$plainPass = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
  [Runtime.InteropServices.Marshal]::SecureStringToBSTR($pass)
)

$credFile = Join-Path $PSScriptRoot "sap-credentials.json"
$json = @{ username = $user; password = $plainPass } | ConvertTo-Json
Set-Content -Path $credFile -Value $json -Encoding UTF8

Write-Host ""
Write-Host "Credentials saved to sap-credentials.json" -ForegroundColor Green
Write-Host "Restart 'npm start' for changes to take effect." -ForegroundColor Yellow
Write-Host ""
Write-Host "NOTE: sap-credentials.json is in .gitignore and will NOT be committed." -ForegroundColor Cyan
