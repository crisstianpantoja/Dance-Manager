# Arquitectura y decisiones

## CEP o UXP (diciembre de 2026)

**Decisión: CEP + ExtendScript.**

- **UXP en After Effects todavía no es estable.** La beta privada empezó en octubre de 2026 y la beta pública en noviembre de 2026. Necesita AE 27.1 o superior.
- **El requisito "AE 2021 o superior" descarta UXP.** UXP nunca va a correr en AE 2021 a 2026. CEP sí funciona en todas esas versiones, en Windows y Mac.
- **CEP tiene fecha de salida.** Adobe anunció que lo desactivará por defecto en AE en diciembre de 2028 y lo quitará desde diciembre de 2029. Los scripts ExtendScript sueltos seguirán funcionando.

**Cómo nos preparamos para migrar:**

- La lógica que toca AE vive en acciones pequeñas y probadas (`host/actions/*`), detrás de un único punto de entrada: `AEF.call(nombre, json)`.
- El panel solo conoce el puente (`client/js/bridge.js`).
- Para migrar a UXP se cambia el puente y se portan las acciones. La UI, el DSL, el backend y las licencias no cambian.
- Cuando UXP para AE sea estable (y si dejas de necesitar AE 2021 a 2026), el plan es sacar una versión UXP en paralelo.

## Flujo de una ejecución

```
Panel (JS) ──Bridge.call(acción, args)──▶ evalScript ──▶ AEF.call (ExtendScript)
                                                         ├─ valida y acota parámetros
                                                         ├─ comp activa / capas por nombre o selección
                                                         ├─ app.beginUndoGroup("[FM] …")
                                                         ├─ crea controles [FM] + expresiones / keys
                                                         └─ endUndoGroup → JSON { ok, data | error{code} }
Panel ◀── JSON ── muestra Resultado o un error claro en español
```

- **Todo viaja en ASCII.** Tildes, ñ y rutas con acentos van como `\uXXXX` en las dos direcciones, así no dependemos de la codificación de AE.
- **Errores por código.** El motor devuelve códigos como `NO_COMP`, `NO_SELECTION` o `LAYER_NOT_FOUND` con detalles. El panel los traduce al español en `errors.js`.
- **La IA nunca ejecuta código.** Desde la Fase 4, el backend devuelve un JSON de acciones del DSL validado con un esquema. El panel lo vuelve a validar y llama una por una a acciones de `host/actions`. Toda la ejecución va dentro de un Undo Group.

## Controles editables `[PREFIJO]`

En la Fase 1 cada animación crea **Expression Controls (Slider)** con nombre `[FM] Grupo: Parámetro`. Las propiedades leen esos controles por expresión, así que no hay keyframes y todo se ajusta con sliders. La animación nace en el playhead porque guarda `Inicio = comp.time`.

**Límite de ExtendScript:** no puede crear pseudo-efectos agrupados en tiempo de ejecución. Un pseudo-efecto necesita un `.ffx` hecho de antemano (o editar `PresetEffects.xml`, que no sirve para distribuir).

**Propuesta para la Fase 2:**

1. Por defecto, sliders con prefijo. Funcionan en AE 2021+ sin instalar nada.
2. Como mejora, un `.ffx` por tipo de animación con su pseudo-efecto agrupado, por ejemplo "[FM] Animación" con Entrada, Intensidad, Duración y Retraso. Se aplica con `layer.applyPreset(File)` y las expresiones lo leen igual. Los `.ffx` se construyen una vez y viajan dentro del plugin.

## Otros límites de ExtendScript y alternativas (fases futuras)

| Necesidad | Límite | Alternativa |
|---|---|---|
| "Decidir por mí": exportar el frame | `comp.saveFrameToPng()` no está documentado y escribe el archivo de forma asíncrona | Llamarlo y esperar desde el panel (Node `fs`) a que el PNG exista y tenga tamaño estable. Necesita "Permitir que los scripts escriban archivos y accedan a la red" |
| Llamar al backend / LLM | ExtendScript no tiene HTTP útil | Las llamadas salen del panel (fetch o Node en CEP), nunca del `.jsx`. La API key vive solo en el backend |
| Arrastrar assets del panel al timeline | CEP no admite arrastrar al timeline de forma fiable | Clic o doble clic: importa y coloca en el playhead sobre la capa seleccionada. Arrastrar solo dentro del panel |
| Miniaturas webm animadas | — | Funciona: el Chromium de CEP reproduce VP8/VP9 |
| Curvas en keyframes seleccionados | — | `prop.selectedKeys` y `setTemporalEaseAtKey` con `KeyframeEase`. Funciona |
| Deshacer desde el panel | El menú tiene otro nombre según el idioma | `app.executeCommand(16)` (Deshacer) funciona en todos los idiomas |
| ID de equipo para licencias | ExtendScript no lo da | Node en CEP: `os` y un hash de identificadores del sistema, validado en el backend |
| Expresiones | Dos motores (Legacy y JavaScript) | Solo usamos sintaxis común a los dos (`mul()` en vez de operadores sobre arrays, sin `if` final sin `else`) |
