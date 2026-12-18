/* Traduce los códigos de error del motor a mensajes claros en español. */
window.Errors = (function () {
  var MESSAGES = {
    NO_HOST: "No hay conexión con After Effects. Cierra y vuelve a abrir el panel.",
    HOST_LOAD_FAILED: "No se pudo cargar el motor ExtendScript del plugin. Revisa la instalación.",
    NO_PROJECT: "No hay un proyecto abierto en After Effects.",
    NO_COMP: "No hay una composición activa. Abre tu composición y haz clic en su línea de tiempo.",
    NO_SELECTION: "No hay capas seleccionadas. Selecciona al menos una capa en la línea de tiempo.",
    LAYER_NOT_FOUND: "No encontré estas capas en la composición: {missing}. Revisa que los nombres del PSD coincidan.",
    NOTHING_APPLIED: "Ninguna de las capas seleccionadas se puede animar (cámaras o luces no tienen escala).",
    UNKNOWN_ACTION: "Acción desconocida: {action}.",
    SCRIPT_ERROR: "Error de ExtendScript{line}: {message}"
  };

  function format(err) {
    var code = (err && err.code) || "SCRIPT_ERROR";
    var d = (err && err.details) || {};
    var tpl = MESSAGES[code] || MESSAGES.SCRIPT_ERROR;
    return tpl
      .replace("{missing}", (d.missing || []).map(function (m) { return "\u201C" + m + "\u201D"; }).join(", "))
      .replace("{action}", d.action || "")
      .replace("{line}", err && err.line ? " (l\u00EDnea " + err.line + ")" : "")
      .replace("{message}", (err && err.message) || "desconocido");
  }

  return { format: format };
})();
