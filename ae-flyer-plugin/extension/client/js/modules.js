/*
 * Registro de módulos de la barra lateral y de sus vistas.
 * Cada vista: Views.register(id, function render(container) { ... return cleanupFn? })
 */
window.Modules = [
  { id: "ia", label: "IA", phase: 4,
    desc: "Describe la animaci\u00F3n con tus palabras y el plugin la construye sobre las capas del flyer.",
    features: ["Estilos: Creativo, Sutil, Animado, Din\u00E1mico", "Prompt que entiende FONDO, FOTO 01, FECHA\u2026", "\u201CDecidir por m\u00ED\u201D con visi\u00F3n: Animar flyer o Armar guion", "Biblioteca de prompts"] },
  { id: "herramientas", label: "Herramientas", phase: 2,
    desc: "Utilidades r\u00E1pidas para preparar el flyer.",
    features: ["Centrar", "Ordenar capas", "Precomponer", "Crear nulo controlador", "Separar dimensiones"] },
  { id: "animar", label: "Animar", phase: 2,
    desc: "Entradas y salidas en 1 clic con stagger entre capas.",
    features: ["Fade, Slide, Scale, Blur, Bounce", "Entrada y salida", "Stagger entre capas seleccionadas"] },
  { id: "texto", label: "Texto", phase: 6,
    desc: "Animadores por letra o por palabra.",
    features: ["Typewriter", "Wave", "Flicker", "Glow"] },
  { id: "parallax", label: "Parallax", phase: 2,
    desc: "Separa las capas en Z seg\u00FAn su rol y crea la c\u00E1mara.",
    features: ["Fondo atr\u00E1s, fotos al medio, textos adelante", "C\u00E1mara autom\u00E1tica", "Profundidad editable con sliders"] },
  { id: "camara", label: "C\u00E1mara", phase: 2,
    desc: "Movimientos de c\u00E1mara y cortes entre capas.",
    features: ["Dolly, Pan, Zoom, Shake", "Cortes de c\u00E1mara con foco en cada FOTO"] },
  { id: "transiciones", label: "Transiciones", phase: 3,
    desc: "Biblioteca de transiciones con vista previa animada.",
    features: ["Favoritos, Cartoon, Zoom, Blur, Flash, Slide, Shake, Spin, Distortion, Glitch, Light leaks", "Velocidad Suave / Normal / R\u00E1pida", "Entre capas seleccionadas o en el playhead"] },
  { id: "curvas", label: "Curvas", phase: 3,
    desc: "Editor visual de bezier para los keyframes seleccionados.",
    features: ["Presets ease in / out / in-out / lineal", "Influencia de entrada y salida", "Invertir \u00B7 Guardar curva \u00B7 Crear nulo", "Curvas favoritas"] },
  { id: "assets", label: "Assets", phase: 6,
    desc: "Overlays, texturas, part\u00EDculas y elementos listos para arrastrar.",
    features: ["Overlays", "Texturas", "Part\u00EDculas", "Elementos"] },
  { id: "paths", label: "Paths", phase: 5,
    desc: "Dibuja un trazo en el panel y convi\u00E9rtelo en una shape layer animada.",
    features: ["Trazo limpio, L\u00EDquido, Pincel, Rabisco, Rayo el\u00E9ctrico", "Dibujar, Pasar, Ida y vuelta, Dibuja y borra", "\u201CDibujar en After\u201D con Trim Paths"] },
  { id: "sonidos", label: "Sonidos", phase: 6,
    desc: "SFX listos para el playhead o sincronizados con las transiciones.",
    features: ["Whoosh", "Impacto", "Riser", "Glitch"] },
  { id: "soporte", label: "Soporte", phase: 1, bottom: true,
    desc: "Diagn\u00F3stico de la conexi\u00F3n con After Effects." },
  { id: "ajustes", label: "Ajustes", phase: 1, bottom: true,
    desc: "Idioma, licencia, actualizaciones y carpeta de assets." }
];

window.Views = (function () {
  var registry = {};
  return {
    register: function (id, render) { registry[id] = render; },
    get: function (id) { return registry[id] || registry.__placeholder; },
    has: function (id) { return !!registry[id]; }
  };
})();
