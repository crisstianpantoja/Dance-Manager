# Construye y firma la extension como .zxp (certificado autofirmado, para pruebas).
# Uso (Windows, PowerShell):  powershell -ExecutionPolicy Bypass -File scripts\build-zxp.ps1
# Resultado: dist\FlyerMotion-<version>.zxp
# El certificado de pruebas se crea en build\ y NUNCA se sube al repositorio.
param([string]$Password = "flyermotion-dev")
$ErrorActionPreference = "Stop"

$root  = Split-Path -Parent $PSScriptRoot
$ext   = Join-Path $root "extension"
$work  = Join-Path $root "build"
$dist  = Join-Path $root "dist"
$tools = Join-Path $work "tools"
New-Item -ItemType Directory -Force -Path $work, $dist, $tools | Out-Null

[xml]$manifest = Get-Content (Join-Path $ext "CSXS\manifest.xml")
$version = $manifest.ExtensionManifest.ExtensionBundleVersion
Write-Host "FlyerMotion $version"

# 1. ZXPSignCmd (herramienta de Adobe) desde el paquete npm zxp-provider.
$exe = Join-Path $tools "ZXPSignCmd.exe"
if (-not (Test-Path $exe)) {
    $tgz = Join-Path $tools "zxp-provider.tgz"
    Invoke-WebRequest "https://registry.npmjs.org/zxp-provider/-/zxp-provider-2.0.0.tgz" -OutFile $tgz
    tar -xzf $tgz -C $tools
    Copy-Item (Join-Path $tools "package\bin\4.1.1\win64\ZXPSignCmd.exe") $exe
}

# 2. Copia limpia de la extension (sin .debug: eso es solo para desarrollo).
$stage = Join-Path $work "FlyerMotion"
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
Copy-Item -Recurse $ext $stage
Remove-Item -Force (Join-Path $stage ".debug") -ErrorAction SilentlyContinue

# 3. Certificado autofirmado (se reutiliza si ya existe).
$cert = Join-Path $work "flyermotion-dev.p12"
if (-not (Test-Path $cert)) {
    & $exe -selfSignedCert US NA FlyerMotion "FlyerMotion Dev" $Password $cert -validityDays 3650
    if ($LASTEXITCODE -ne 0) { throw "No se pudo crear el certificado" }
}

# 4. Firmar (con sello de tiempo; si el servidor no responde, sin el).
$out = Join-Path $dist ("FlyerMotion-" + $version + ".zxp")
if (Test-Path $out) { Remove-Item -Force $out }
& $exe -sign $stage $out $cert $Password -tsa http://timestamp.digicert.com
if ($LASTEXITCODE -ne 0) {
    Write-Host "Sello de tiempo no disponible, firmando sin el"
    & $exe -sign $stage $out $cert $Password
    if ($LASTEXITCODE -ne 0) { throw "No se pudo firmar el .zxp" }
}

& $exe -verify $out -certinfo
if ($LASTEXITCODE -ne 0) { throw "La firma del .zxp no es valida" }
Write-Host "Listo: $out"
