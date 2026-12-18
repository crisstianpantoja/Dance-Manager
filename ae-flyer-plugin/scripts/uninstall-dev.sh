#!/usr/bin/env bash
# Quita el enlace de desarrollo en macOS (no borra tu carpeta del proyecto).
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/com.aeflyer.panel"
if [ -L "$DEST" ]; then rm "$DEST"; echo "Eliminado: $DEST"; else echo "No estaba instalado como enlace."; fi
