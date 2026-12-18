#!/usr/bin/env bash
# Instala el panel en modo desarrollo en macOS (sin firmar).
# Uso (desde la carpeta ae-flyer-plugin):  bash scripts/install-dev.sh
set -euo pipefail
BUNDLE_ID="com.aeflyer.panel"
SRC="$(cd "$(dirname "$0")/../extension" && pwd)"
EXT_DIR="$HOME/Library/Application Support/Adobe/CEP/extensions"
DEST="$EXT_DIR/$BUNDLE_ID"

# 1) Permitir extensiones sin firmar (AE 2021 = CSXS.10, 2022-2024 = CSXS.11, 2025+ = CSXS.12)
for v in 9 10 11 12 13; do defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1; done
killall cfprefsd 2>/dev/null || true

# 2) Enlace simbólico a la carpeta del proyecto
mkdir -p "$EXT_DIR"
if [ -e "$DEST" ] && [ ! -L "$DEST" ]; then
  echo "Ya existe una copia real en $DEST. Bórrala a mano y vuelve a ejecutar." >&2
  exit 1
fi
ln -sfn "$SRC" "$DEST"

echo "Listo: $DEST -> $SRC"
echo "Reinicia After Effects y abre Ventana > Extensiones > FlyerMotion"
