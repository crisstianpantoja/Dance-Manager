# Quita el enlace de desarrollo en Windows (no borra tu carpeta del proyecto).
$dest = Join-Path $env:APPDATA "Adobe\CEP\extensions\com.aeflyer.panel"
if (Test-Path $dest) { cmd /c rmdir "$dest" | Out-Null; Write-Host "Eliminado: $dest" } else { Write-Host "No estaba instalado." }
