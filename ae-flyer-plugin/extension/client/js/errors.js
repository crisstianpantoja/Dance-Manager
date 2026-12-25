/* Traduce códigos de error y avisos del motor a mensajes claros en español. */
window.Errors = (function () {
  var ROLE_WORDS = {
    "@fotos": "fotos", "@photos": "fotos", "@textos": "textos", "@texts": "textos", "@fondo": "fondo",
    "@titulo": "título", "@artista": "artista", "@fecha": "fecha", "@direccion": "dirección",
    "@elementos": "elementos", "@luz": "luz", "@logo": "logo", "@info": "info", "@todas": "contenido"
  };

  var MESSAGES = {
    NO_HOST: "No hay conexión con After Effects. Cierra y vuelve a abrir el panel.",
    HOST_LOAD_FAILED: "No se pudo cargar el motor ExtendScript del plugin. Revisa la instalación.",
    NO_PROJECT: "No hay un proyecto abierto en After Effects.",
    NO_COMP: "No hay una composición activa. Abre tu composición y haz clic en su línea de tiempo.",
    NO_SELECTION: "No hay capas seleccionadas. Selecciona al menos una capa en la línea de tiempo.",
    LAYER_NOT_FOUND: "No encontré {missing} en la composición. Revisa los nombres de las capas.",
    NOTHING_APPLIED: "Ninguna de las capas seleccionadas se puede usar para esto (cámaras, luces o capas con keyframes).",
    NOTHING_TO_REMOVE: "No hay cámara ni parallax del plugin en esta composición.",
    INVALID_PROGRAM: "La lista de acciones no es válida: {errors}",
    NOT_IMPLEMENTED: "Esas acciones llegan en una fase siguiente: {skipped}.",
    TOO_MANY_MOVES: "Hay demasiados movimientos de cámara en el rig. Quita algunos o usa Quitar cámara.",
    UNKNOWN_ACTION: "El motor no conoce la acción {action}. Ve a Ajustes → Recargar motor ExtendScript.",
    SCRIPT_ERROR: "Error de ExtendScript{line}: {message}. Si quedó algo a medias, pulsa Ctrl+Z una vez. Mándale una captura de esto a soporte."
  };

  function missingText(list) {
    return (list || []).map(function (m) {
      var k = String(m).toLowerCase();
      return ROLE_WORDS[k] ? "capas de " + ROLE_WORDS[k] : "\u201C" + m + "\u201D";
    }).join(", ");
  }

  function format(err) {
    var code = (err && err.code) || "SCRIPT_ERROR";
    var d = (err && err.details) || {};
    var tpl = MESSAGES[code] || MESSAGES.SCRIPT_ERROR;
    return tpl
      .replace("{missing}", missingText(d.missing))
      .replace("{action}", d.action || "")
      .replace("{errors}", (d.errors || []).map(function (e) { return (e.field ? e.field + ": " : "") + e.message; }).join("; "))
      .replace("{skipped}", (d.skipped || []).map(function (s) { return s.label + " (Fase " + s.phase + ")"; }).join(", "))
      .replace("{line}", err && err.line ? " (" + (err.file ? err.file + ", " : "") + "línea " + err.line + ")" : "")
      .replace("{message}", (err && err.message) || "desconocido");
  }

  var WARNINGS = {
    EXPRESSION_CONFLICT: "tiene una expresión propia en {property}: no la toqué",
    EXPRESSION_ERROR: "la expresión de {property} falló en AE y quedó desactivada: {message}",
    NO_TRANSFORM: "omitida (cámara o luz)",
    NOT_CONTENT: "omitida (no es una capa de contenido)",
    AUTO_3D: "Pasé {count} capas a 3D para que la cámara tenga efecto (usa Parallax para darles profundidad)",
    OTHER_CAMERA: "hay otra cámara activa: la del plugin quedó arriba y manda",
    PARENTED: "tiene padre: el resultado puede variar",
    REPARENTED: "ya tenía padre: ahora sigue al nulo",
    DUPLICATE_NAME: "nombre repetido: solo se usa la primera capa con ese nombre",
    CANNOT_EXTEND: "no se pudo alargar (su origen es más corto)",
    HAS_KEYFRAMES: "tiene keyframes de posición o ancla: no la moví",
    USE_CAMERA_REMOVE: "es del rig: usa Cámara → Quitar cámara y parallax"
  };

  function warning(w) {
    var tpl = WARNINGS[w.code] || w.code;
    var text = tpl.replace("{property}", w.property || "").replace("{count}", w.count || "").replace("{message}", w.message || "");
    return w.layer ? w.layer + " — " + text : text;
  }

  return { format: format, warning: warning };
})();
