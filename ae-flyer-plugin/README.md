# FlyerMotion: panel de After Effects para motion flyers

Panel CEP para After Effects 2021 o superior (Windows y Mac). Anima flyers de eventos (fiestas, congresos de baile, conciertos) con IA por prompt y con herramientas manuales. Todo lo que genera queda editable en AE.

> `FlyerMotion`, el prefijo `[FM]`, el acento `#FF2E7E` y la tipografía Inter son valores provisionales. Se cambian en un solo lugar (ver **Identidad**).

## Estado

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Estructura, panel con barra lateral, motor ExtendScript, acción de prueba | ✅ |
| 2 | Motor DSL, Herramientas, Animar, Parallax, Cámara con controles `[FM]` | ✅ (esperando prueba en AE) |
| 3 | Transiciones (10 presets) y Curvas | pendiente |
| 4 | Backend, IA, "Decidir por mí" con visión, biblioteca de prompts | pendiente |
| 5 | Paths | pendiente |
| 6 | Texto, Assets, Sonidos | pendiente |
| 7 | Licencias, pagos, .zxp e instaladores | pendiente |

## Tu PSD

Funciona con cualquier PSD: el rol de cada capa sale del nombre o, si no lo dice, del contenido, y se corrige a mano en **Capas y roles** (Parallax o Herramientas). Para que salga perfecto a la primera, usa las plantillas de `plantillas/` (4:5 y 9:16) y [docs/PSD_OPTIMO.md](docs/PSD_OPTIMO.md).

## Estructura

```
ae-flyer-plugin/
├─ extension/                 ← carpeta que se instala en AE (bundle CEP)
│  ├─ CSXS/manifest.xml       ← host AEFT [18.0,99.9] = AE 2021+
│  ├─ .debug                  ← DevTools en http://localhost:8088
│  ├─ shared/dsl.js           ← DSL: acciones, parámetros, validador (panel, motor y backend)
│  ├─ client/                 ← panel HTML/CSS/JS (Chromium 74+: sin ?. ni ??)
│  │  ├─ index.html
│  │  ├─ css/styles.css
│  │  ├─ fonts/               ← Inter (OFL) embebida
│  │  └─ js/
│  │     ├─ config.js         ← IDENTIDAD: nombre, prefijo, color, fuente
│  │     ├─ bridge.js         ← panel ⇄ ExtendScript (JSON, tildes seguras)
│  │     ├─ mock.js           ← AE simulado para vista previa en navegador
│  │     ├─ ui.js, errors.js, icons.js, modules.js, main.js
│  │     └─ views/            ← una vista por módulo
│  └─ host/                   ← ExtendScript (ES3)
│     ├─ index.jsx            ← carga todo (y se puede recargar en caliente)
│     ├─ core.jsx             ← AEF.call, Undo Group, capas por nombre, controles
│     ├─ lib/json.jsx
│     ├─ engine/              ← layer_fx (entradas/salidas/wiggle), camera (rig, parallax, cortes), program (run_program)
│     └─ actions/             ← diagnóstico y herramientas
├─ scripts/                   ← instalación de desarrollo Win/Mac
├─ tests/host.test.js         ← pruebas del motor con un AE simulado (node)
└─ docs/ARQUITECTURA.md       ← decisiones (CEP vs UXP) y límites de ExtendScript
```

## Instalar como .zxp (recomendado)

Cada cambio en la rama genera un `.zxp` firmado (certificado de prueba) en **GitHub → Releases** (`flyermotion-vX.Y.Z`).

1. Cierra After Effects.
2. Descarga `FlyerMotion-X.Y.Z.zxp` de Releases.
3. En Windows, ejecuta `scripts\install-zxp.ps1`: quita la instalación de desarrollo e instala el `.zxp` con el instalador de Adobe (UPIA). Alternativa en Windows y Mac: **ZXP Installer** de aescripts (gratis), arrastrando el archivo.
4. Abre After Effects: **Ventana → Extensiones → FlyerMotion**.

Para actualizar, instala el `.zxp` nuevo encima. Para generarlo en tu PC: `scripts\build-zxp.ps1` (deja el archivo en `dist\`).

Instalación `.zxp` y de desarrollo no deben convivir (mismo identificador): usa una u otra.

## Probar la Fase 1 en tu After Effects

### 1. Descarga el código

```bash
git clone https://github.com/crisstianpantoja/dance-manager.git
cd dance-manager
git checkout claude/kind-fermi-6a9dcd
cd ae-flyer-plugin
```

### 2. Instala en modo desarrollo (cierra AE antes)

**Windows** (PowerShell, dentro de `ae-flyer-plugin`):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install-dev.ps1
```

**Mac** (Terminal, dentro de `ae-flyer-plugin`):

```bash
bash scripts/install-dev.sh
```

El script activa `PlayerDebugMode` (permite extensiones sin firmar en CSXS 9 a 13) y enlaza la carpeta `extension/` en la carpeta de extensiones CEP de tu usuario. Si después cambias el código, cierra y vuelve a abrir el panel.

### 3. Abre el panel

1. Abre After Effects.
2. Ve a **Ventana → Extensiones → FlyerMotion**.
3. El chip de arriba a la derecha debe decir `Sin composición` (punto gris).

### 4. Prueba el diagnóstico

1. Importa tu flyer PSD como **Composición: conservar tamaños de capa** y abre esa composición.
2. Haz clic en la línea de tiempo y luego en el chip de arriba a la derecha. Debe mostrar `Nombre · ancho×alto` con punto verde.
3. En el panel ve a **Soporte → Ejecutar diagnóstico**. Debe mostrar:
   - tu versión de AE y el motor de expresiones;
   - la lista de capas, con etiqueta de rol en FONDO, FOTO 01…, NOMBRE ARTISTA, FECHA, DIRECCIÓN, ELEMENTOS y LUZ;
   - un aviso con los roles que falten, si alguno no está.

### 5. Prueba la Fase 2

Ver **Probar la Fase 2** más abajo.

### Si algo falla

- **El panel no aparece en Extensiones.** Reinicia AE después del script. En Windows revisa que exista `%APPDATA%\Adobe\CEP\extensions\com.aeflyer.panel`.
- **El panel aparece en blanco.** Abre `http://localhost:8088` en Chrome con el panel abierto y revisa la consola (DevTools).
- **"No hay una composición activa" con la composición abierta.** Haz clic en su línea de tiempo y vuelve a intentarlo (AE toma como activa la última que tuvo foco).
- **Cambiaste un `.jsx`.** Ve a **Ajustes → Recargar motor ExtendScript**. No hace falta reiniciar AE.

Para desinstalar: `scripts\uninstall-dev.ps1` o `bash scripts/uninstall-dev.sh`.

## Probar la Fase 2

Todo nace en el playhead, es **un solo Ctrl+Z** y queda editable con controles `[FM] …` en **Controles de efectos** (sin keyframes).

1. **Animar → Entrada.** Selecciona 2–3 textos, playhead en 1 s, elige **Slide ↑** y pulsa **Aplicar entrada**. Entran desde abajo, una tras otra. Con la capa seleccionada pulsa **E**: verás `[FM] Entrada: Tipo` (menú desplegable), `Inicio`, `Retraso`, `Duración`, `Intensidad`, `Dirección`. Cambia **Tipo** a *Bounce* en el menú: la animación cambia sin volver al panel.
2. **Animar → Salida.** Playhead en 6 s, misma selección, **Salida · Fade**. Entrada y salida conviven en la capa.
3. **Parallax.** Pulsa **Aplicar parallax y crear cámara**. Aparecen `[FM] Cámara` y `[FM] Rig cámara` arriba; las capas pasan a 3D **y el flyer se ve idéntico** en el cuadro actual.
4. **Cámara.** Playhead en 0, **Dolly in**, 3 s. Reproduce: el fondo se mueve menos que los textos. Prueba también **Shake** y **Órbita**.
5. **Cortes.** Playhead en 4 s, capas `@fotos` (o nombres separados por coma), **Aplicar cortes**. La cámara encuadra cada foto y vuelve al plano general.
6. **Herramientas.** Prueba **Ordenar capas**, **Centrar**, **Nulo controlador**, **Separar dimensiones** (la animación sigue igual) y **Quitar animaciones**.
7. **Cámara → Quitar cámara y parallax.** Se borra el rig, las capas vuelven a 2D y las entradas se conservan.

| Haz esto | Debe decir |
|---|---|
| Animar sin capas seleccionadas | "No hay capas seleccionadas…" |
| Cortes con una capa que no existe (ej. `LOGO2`) | "No encontré “LOGO2”…" (y no toca nada) |
| Una capa con expresión propia en Opacidad | La deja intacta y avisa en Resultado |

## Vista previa sin After Effects

Abre `extension/client/index.html` en Chrome. El panel usa una composición simulada para revisar el diseño (chip con punto naranja).

## Pruebas del motor

```bash
cd ae-flyer-plugin && npm test
```

Cargan los `.jsx` en Node con un After Effects simulado. Corren en un entorno ES3 estricto (sin `forEach`, `indexOf`, `JSON`…, como ExtendScript) y **evalúan las expresiones generadas en el tiempo**: que el slide termine exacto, que el parallax no cambie el encuadre con la cámara quieta, que los cortes centren cada foto, que separar dimensiones no altere el movimiento, etc.

## Identidad (cambiar nombre, prefijo, color y fuente)

| Qué | Dónde |
|---|---|
| Nombre, prefijo de controles, color de acento, fuente | `extension/client/js/config.js` |
| Nombre en el menú Ventana → Extensiones | `extension/CSXS/manifest.xml` → `<Menu>` |
| Id del bundle (solo antes de publicar) | `manifest.xml`, `.debug` y los `scripts/*` (`com.aeflyer.panel`) |
| Fuente embebida | `extension/client/fonts/` + `@font-face` en `styles.css` |
