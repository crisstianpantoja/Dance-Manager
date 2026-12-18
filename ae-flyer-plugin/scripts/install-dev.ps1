# Instala el panel en modo desarrollo en Windows (sin firmar, sin admin).
# Uso (desde la carpeta ae-flyer-plugin):
#   powershell -ExecutionPolicy Bypass -File scripts\install-dev.ps1
$ErrorActionPreference = "Stop"
$BundleId = "com.aeflyer.panel"
$src = (Resolve-Path (Join-Path $PSScriptRoot "..\extension")).Path
$extDir = Join-Path $env:APPDATA "Adobe\CEP\extensions"
$dest = Join-Path $extDir $BundleId

# 1) Permitir extensiones sin firmar (AE 2021 = CSXS.10, 2022-2024 = CSXS.11, 2025+ = CSXS.12)
foreach ($v in 9..13) {
  $key = "HKCU:\Software\Adobe\CSXS.$v"
  New-Item -Path $key -Force | Out-Null
  Set-ItemProperty -Path $key -Name "PlayerDebugMode" -Value "1" -Type String
}

# 2) Enlazar (junction) la carpeta del proyecto: lo que edites se ve al reabrir el panel
New-Item -ItemType Directory -Force -Path $extDir | Out-Null
if (Test-Path $dest) {
  $item = Get-Item $dest -Force
  if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { cmd /c rmdir "$dest" | Out-Null }
  else { throw "Ya existe una copia real en $dest. Borrala a mano y vuelve a ejecutar." }
}
cmd /c mklink /J "$dest" "$src" | Out-Null

Write-Host "Listo: $dest -> $src"
Write-Host "Reinicia After Effects y abre Ventana > Extensiones > FlyerMotion"
