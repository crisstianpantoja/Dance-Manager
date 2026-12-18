# FlyerMotion: panel de After Effects para motion flyers

Panel CEP para After Effects 2021 o superior (Windows y Mac). Anima flyers de eventos (fiestas, congresos de baile, conciertos) con IA por prompt y con herramientas manuales. Todo lo que genera queda editable en AE.

> `FlyerMotion`, el prefijo `[FM]`, el acento `#FF2E7E` y la tipografía Inter son valores provisionales. Se cambian en un solo lugar (ver **Identidad**).

## Estado

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Estructura, panel con barra lateral, motor ExtendScript, acción de prueba | ✅ |
| 2 | Motor DSL, Animar, Parallax, Cámara con controles `[FM]` | pendiente |
| 3 | Transiciones (10 presets) y Curvas | pendiente |
| 4 | Backend, IA, "Decidir por mí" con visión, biblioteca de prompts | pendiente |
| 5 | Paths | pendiente |
| 6 | Texto, Assets, Sonidos | pendiente |
| 7 | Licencias, pagos, .zxp e instaladores | pendiente |

## Estructura

```
ae-flyer-plugin/
├─ extension/                 ← carpeta que se instala en AE (bundle CEP)
│  ├─ CSXS/manifest.xml       ← host AEFT [18.0,99.9] = AE 2021+
│  ├─ .debug                  ← DevTools en http://localhost:8088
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
│     └─ actions/             ← acciones probadas (la IA solo podrá elegir entre estas)
├─ scripts/                   ← instalación de desarrollo Win/Mac
├─ tests/host.test.js         ← pruebas del motor con un AE simulado (node)
└─ docs/ARQUITECTURA.md       ← decisiones (CEP vs UXP) y límites de ExtendScript
```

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

### 5. Prueba la acción del motor (Pop de entrada)

1. Selecciona 2 o 3 capas (por ejemplo FECHA y NOMBRE ARTISTA).
2. Pon el playhead en 1 s.
3. Ve a **Animar**, deja los valores por defecto y pulsa **Aplicar a capas seleccionadas**.
4. Comprueba en el panel:
   - la barra de abajo pasa por **Aplicando → Listo**;
   - **Resultado** lista las capas y el segundo en que inicia cada una (con stagger de 0.08 s).
5. Comprueba en AE:
   - con la capa seleccionada, pulsa **E**. Debe tener `[FM] Pop: Inicio`, `Retraso`, `Duración` e `Intensidad`;
   - pulsa **EE**. Escala y Opacidad tienen expresión y no hay keyframes;
   - reproduce desde el segundo 0. Las capas aparecen desde el segundo 1 con rebote;
   - mueve el slider **Intensidad** a 80 y **Duración** a 1.5 en Controles de efectos. La animación cambia sin tocar keyframes.
6. Pulsa **Ctrl+Z** (Win) o **Cmd+Z** (Mac) **una sola vez**. Debe desaparecer todo; el historial muestra `[FM] Pop de entrada`.

### 6. Prueba los errores

| Haz esto | Debe decir |
|---|---|
| Crea un proyecto nuevo vacío (Archivo → Nuevo → Nuevo proyecto) y pulsa Aplicar | "No hay una composición activa…" |
| Abre la composición sin capas seleccionadas y pulsa Aplicar | "No hay capas seleccionadas…" |
| Selecciona solo una cámara y pulsa Aplicar | "Ninguna de las capas seleccionadas se puede animar…" |

### Si algo falla

- **El panel no aparece en Extensiones.** Reinicia AE después del script. En Windows revisa que exista `%APPDATA%\Adobe\CEP\extensions\com.aeflyer.panel`.
- **El panel aparece en blanco.** Abre `http://localhost:8088` en Chrome con el panel abierto y revisa la consola (DevTools).
- **"No hay una composición activa" con la composición abierta.** Haz clic en su línea de tiempo y vuelve a intentarlo (AE toma como activa la última que tuvo foco).
- **Cambiaste un `.jsx`.** Ve a **Ajustes → Recargar motor ExtendScript**. No hace falta reiniciar AE.

Para desinstalar: `scripts\uninstall-dev.ps1` o `bash scripts/uninstall-dev.sh`.

## Vista previa sin After Effects

Abre `extension/client/index.html` en Chrome. El panel usa una composición simulada para revisar el diseño (chip con punto naranja).

## Pruebas del motor

```bash
cd ae-flyer-plugin && npm test
```

Cargan los `.jsx` en Node con un After Effects simulado. Cubren errores, búsqueda de capas por nombre (sin tildes, `FOTO` → `FOTO 01…`), Undo Group único, controles `[FM]`, el polyfill JSON de ES3 y la curva de la expresión.

## Identidad (cambiar nombre, prefijo, color y fuente)

| Qué | Dónde |
|---|---|
| Nombre, prefijo de controles, color de acento, fuente | `extension/client/js/config.js` |
| Nombre en el menú Ventana → Extensiones | `extension/CSXS/manifest.xml` → `<Menu>` |
| Id del bundle (solo antes de publicar) | `manifest.xml`, `.debug` y los `scripts/*` (`com.aeflyer.panel`) |
| Fuente embebida | `extension/client/fonts/` + `@font-face` en `styles.css` |
