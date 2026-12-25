/* Módulo Herramientas: utilidades rápidas sobre las capas seleccionadas. */
window.Views.register("herramientas", function (el) {
  var K = window.Kit, esc = window.UI.esc;
  var TOOLS = [
    { id: "tool_center", label: "Centrar", desc: "Ancla al centro del contenido y capa al centro de la composición." },
    { id: "tool_sort", label: "Ordenar capas", desc: "Luz arriba, textos, logo, elementos, fotos y fondo abajo (toda la composición)." },
    { id: "tool_precompose", label: "Precomponer", desc: "Junta las capas seleccionadas en una precomposición." },
    { id: "tool_null", label: "Nulo controlador", desc: "Crea un nulo en el centro de las capas y las emparenta a él." },
    { id: "tool_separate", label: "Separar dimensiones", desc: "Posición en X/Y/Z por separado (si ya lo están, las une)." },
    { id: "tool_remove", label: "Quitar animaciones", desc: "Borra los controles y expresiones del plugin de las capas seleccionadas." }
  ];

  el.innerHTML = '<div class="tools" id="tl-grid">' + TOOLS.map(function (t) {
    return '<button type="button" class="tool" data-id="' + t.id + '"><b>' + esc(t.label) + "</b><span>" + esc(t.desc) + "</span></button>";
  }).join("") + "</div><div style=\"height:12px\"></div>";
  var roles = K.rolesCard(el);
  K.resultsCard(el);

  el.querySelector("#tl-grid").addEventListener("click", function (e) {
    var b = e.target.closest("[data-id]");
    if (!b || b.disabled) { return; }
    var t = TOOLS.filter(function (x) { return x.id === b.getAttribute("data-id"); })[0];
    K.busy(b, window.UI.run({ action: t.id, label: t.label })).then(roles.reload);
  });
});
