# El PSD óptimo para FlyerMotion

**El plugin funciona con cualquier PSD.** Reconoce el rol de cada capa (fondo, foto, título, fecha…) en este orden:

1. **Manual:** lo que elijas en **Capas y roles** (Parallax o Herramientas). Se guarda en el proyecto, sin renombrar.
2. **Por nombre:** si el nombre lo dice (`FOTO 01`, `[BACKGROUND]`, `Fechas`…).
3. **Automático:** por el contenido. La capa grande de más abajo es el fondo; modo Trama/Añadir es luz; los bloques anchos y bajos son texto (el más grande, el título); los recortes medianos son fotos; lo pequeño en las esquinas, logo; el resto, elementos.

Esta guía es para que todo salga bien a la primera, sin corregir nada. Plantillas listas en `plantillas/`:

| Archivo | Para |
|---|---|
| `FlyerMotion-plantilla-4x5-2160x2700.psd` | Feed de Instagram/Facebook (4:5) |
| `FlyerMotion-plantilla-9x16-2160x3840.psd` | Reels, Historias, TikTok (9:16) |

Ábrela en Photoshop, pega tu contenido en cada capa (o encima, con el mismo nombre) y borra el recuadro guía.

## 1. Lienzo

- **2160 × 2700** (4:5) o **2160 × 3840** (9:16). Es el doble de 1080: deja margen para que la cámara acerque sin pixelar. Exportas a 1080 desde AE.
- Para impresos (carta 2550 × 3300) haz un PSD aparte: para video pesa más sin ganar nada.
- **RGB, 8 bits, sRGB.**
- **Zona segura:** deja los textos a un 8 % de los bordes. En 9:16, entre el 7 % y el 80 % del alto: arriba y abajo los tapa la interfaz de la app.

## 2. Nombres de capa (opcional, pero lo más preciso)

Sin estos nombres el plugin adivina por el contenido; con ellos acierta siempre. Lee **la primera palabra** del nombre. Puedes agregar detalle después: `FOTO 01 Alex`, `FECHA sábado`.

| Rol | Nombre | También acepta | Profundidad en Parallax |
|---|---|---|---|
| Luz | `LUZ` | LUCES, LIGHT | adelante |
| Título del evento | `TITULO` | TITLE, MAIN TEXT, TEXTO PRINCIPAL | muy adelante |
| Artista | `NOMBRE ARTISTA` | ARTISTA, ARTIST, DJ | adelante |
| Fecha y hora | `FECHA` | FECHAS, DATE, HORA, HORARIO | adelante |
| Lugar | `DIRECCION` | LOCATION, LUGAR, ADDRESS, SEDE | adelante |
| Precio, reservas | `INFO` | RESERVAS, PRECIO, CONTACTO, TELEFONO | adelante |
| Logo | `LOGO` | LOGOS | adelante |
| Adornos | `ELEMENTOS` | ELEMENTS, DECO | medio |
| Fotos | `FOTO 01`, `FOTO 02`… | FOTOS, PHOTO | medio-atrás |
| Fondo | `FONDO` | BACKGROUND, BG | atrás |

Reglas:
- **Un nombre por capa, sin repetir.** Dos capas `TITULO` confunden los cortes de cámara: usa `TITULO` y `TITULO 2`.
- Tildes y corchetes no importan (`[DIRECCIÓN]` = `DIRECCION`).
- **Evita `-  +  *  /  %`** en los nombres. Desde la versión 0.2.2 ya no rompen nada, pero son la causa más común de errores en scripts de AE. Usa espacios.
- Las capas sin rol reconocido también se animan, pero el parallax las deja a profundidad media.

## 3. Orden (de arriba hacia abajo)

`LUZ` → `LOGO` → `FECHA` → `NOMBRE ARTISTA` → `TITULO` → `INFO` → `DIRECCION` → `ELEMENTOS` → `FOTO 02` → `FOTO 01` → `FONDO`

Si llega desordenado, **Herramientas → Ordenar capas** lo acomoda en AE.

## 4. Cada tipo de capa

**FONDO**
- Una sola capa, a sangre, **más grande que el lienzo** si puedes (10–15 %). Con la cámara (pan, órbita, shake) se verían los bordes. El slider **Margen extra del fondo** de Parallax lo agranda en AE.
- Sin textos encima: si el texto queda "pegado" al fondo, no tendrá parallax.

**FOTO 01, 02…**
- **Persona recortada (sin fondo)**, una persona por capa.
- Resolución alta: en los cortes de cámara la foto llega a llenar el alto del video. Mínimo el alto del lienzo.
- Nada pegado a la foto (sombras, marcos): ponlo en una capa aparte o fusiónalo con la foto.

**Textos (TITULO, NOMBRE ARTISTA, FECHA, DIRECCION, INFO)**
- **Un bloque por capa.** Si la fecha tiene día, mes y hora, puede ir en una sola capa `FECHA` o en `FECHA DIA`, `FECHA HORA`…
- Déjalos como **capas de texto** (no convertidas a forma) si vas a usar el módulo Texto (Fase 6). En AE: clic derecho → Crear → Convertir en texto editable.
- **Sin deformar texto (Warp):** AE no lo importa como editable.

**LUZ**
- Destellos o luces **sobre negro** con modo **Trama (Screen)** o Sobreexponer lineal (Add). Así el plugin podrá animarla (barridos y parpadeos, Fase 3).

**ELEMENTOS**
- Estrellas, líneas, partículas. Puedes hacer varias capas: `ELEMENTOS 1`, `ELEMENTOS 2`.

## 5. Qué evitar (o aplanar antes de guardar)

| En el PSD | Problema en AE | Qué hacer |
|---|---|---|
| **Grupos (carpetas)** | Se vuelven precomposiciones del tamaño de todo el lienzo; el plugin anima el grupo entero | Sin grupos, o un grupo solo si quieres que se anime como una pieza (nómbralo por su rol) |
| **Estilos de capa** (sombra, resplandor, trazo) | No se cruzan bien con capas 3D (cámara y parallax) | Clic derecho → **Rasterizar estilo de capa**, o al importar elige *Merge Layer Styles into Footage* |
| **Máscaras de recorte** (clipping) | Llegan como mates y complican el orden | Combínalas con la capa base (Ctrl+E) |
| **Capas de ajuste** (curvas, tono) | Afectan todo lo de abajo y cambian al mover capas en 3D | Aplícalas a cada capa o al fondo |
| **Objetos inteligentes con filtros** | Se importan rasterizados de todas formas | Rasteriza antes |
| **Capas ocultas o vacías** | Ensucian la composición | Bórralas |
| **Máscaras de capa** | Funcionan, pero pesan más | Aplícalas (clic derecho → Aplicar máscara) |

## 6. Importar en After Effects

1. **Archivo → Importar → Archivo…** y elige el PSD.
2. **Import As: Composition – Retain Layer Sizes** (cada capa del tamaño de su contenido: así los cortes y Centrar encuadran exacto).
3. **Merge Layer Styles into Footage.**
4. Abre la composición y revisa **Soporte → Diagnóstico**: cada capa debe mostrar su rol.

## Lista rápida

- [ ] 2160 × 2700 (o 2160 × 3840), RGB 8 bits
- [ ] Nombres de la tabla, sin repetir, sin `- + * / %`
- [ ] Sin grupos, sin estilos sin rasterizar, sin máscaras de recorte
- [ ] Fotos recortadas, una persona por capa
- [ ] Fondo a sangre, sin textos encima
- [ ] Textos a 8 % de los bordes (9:16: entre 7 % y 80 % del alto)
- [ ] Importar como *Composition – Retain Layer Sizes*
