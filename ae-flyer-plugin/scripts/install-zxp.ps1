# Instala FlyerMotion desde un .zxp en Windows.
# Uso: clic derecho > "Ejecutar con PowerShell", o:
#   powershell -ExecutionPolicy Bypass -File install-zxp.ps1 [ruta\FlyerMotion-x.y.z.zxp]
# Sin ruta, usa el FlyerMotion-*.zxp mas reciente de Descargas.
param([string]$Zxp = "")
$ErrorActionPreference = "Stop"

if (-not $Zxp) {
    $dl = Join-Path $env:USERPROFILE "Downloads"
    $f = Get-ChildItem -Path $dl -Filter "FlyerMotion-*.zxp" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $f) { throw "No encontre FlyerMotion-*.zxp en $dl. Pasa la ruta del archivo." }
    $Zxp = $f.FullName
}
Write-Host "Archivo: $Zxp"

# 1. Quitar la instalacion de desarrollo (enlace en la carpeta de extensiones del usuario).
$dev = Join-Path $env:APPDATA "Adobe\CEP\extensions\com.aeflyer.panel"
if (Test-Path $dev) {
    $item = Get-Item $dev -Force
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        cmd /c rmdir "$dev" | Out-Null   # borra solo el enlace, no tu carpeta de codigo
        Write-Host "Quitada la instalacion de desarrollo."
    } else {
        Write-Host "Hay una copia en $dev. Cierra After Effects y borrala antes de instalar el .zxp."
        exit 1
    }
}

# 2. Instalar con el instalador de Adobe (viene con Creative Cloud).
$upia = Join-Path $env:CommonProgramFiles "Adobe\Adobe Desktop Common\RemoteComponents\UPI\UnifiedPluginInstallerAgent\UnifiedPluginInstallerAgent.exe"
if (Test-Path $upia) {
    & $upia /install "$Zxp"
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Instalado. Abre After Effects: Ventana > Extensiones > FlyerMotion."
        exit 0
    }
    Write-Host "El instalador de Adobe devolvio el codigo $LASTEXITCODE."
} else {
    Write-Host "No encontre el instalador de Adobe (UPIA)."
}
Write-Host "Alternativa: instala el .zxp con ZXP Installer (aescripts.com, gratis): arrastra el archivo a la ventana."
exit 1
