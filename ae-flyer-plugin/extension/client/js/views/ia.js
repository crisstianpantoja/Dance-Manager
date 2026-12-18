/*
 * Módulo IA (interfaz). La conexión con el backend llega en la Fase 4;
 * aquí ya quedan el estilo, el borrador del prompt y el panel "Resultado".
 */
window.Views.register("ia", function (el) {
  var esc = window.UI.esc;
  var STYLES = ["Creativo", "Sutil", "Animado", "Din\u00E1mico"];
  var style = localStorage.getItem("aef.style") || "Creativo";
  var draft = localStorage.getItem("aef.promptDraft") || "";
  var example = "Abre con light sweep en FECHA, corte de c\u00E1mara a cada FOTO con flash, flicker en los textos, wiggle suave de c\u00E1mara y fade final";

  el.innerHTML =
    '<div class="notice">La IA se conecta en la Fase 4. Mientras tanto, prueba el motor en <b>Animar</b>.</div>' +
    '<div class="card">' +
      '<span class="label" style="margin-top:0">Estilo de entrada</span>' +
      '<div class="chips" id="ia-styles">' + STYLES.map(function (s) {
        return '<button type="button" class="chip' + (s === style ? " active" : "") + '" data-style="' + esc(s) + '">' + esc(s) + "</button>";
      }).join("") + "</div>" +
      '<span class="label">Prompt</span>' +
      '<textarea class="prompt" id="ia-prompt" placeholder="' + esc(example) + '">' + esc(draft) + "</textarea>" +
      '<div class="row" style="margin-top:10px">' +
        '<button class="btn primary grow" disabled>' + window.Icons.svg("play") + "Generar</button>" +
        '<button class="btn" disabled title="Fase 4">' + window.Icons.svg("magic") + "Decidir por m\u00ED</button>" +
      "</div>" +
      '<div class="row" style="margin-top:6px">' +
        '<button class="btn ghost" disabled>' + window.Icons.svg("undo") + "Deshacer</button>" +
        '<button class="btn ghost" disabled>' + window.Icons.svg("save") + "Guardar prompt</button>" +
        '<button class="btn ghost" disabled>' + window.Icons.svg("book") + "Biblioteca</button>" +
      "</div>" +
    "</div>" +
    '<div class="card"><h2>Resultado</h2><div id="ia-results"></div></div>';

  el.querySelector("#ia-styles").addEventListener("click", function (e) {
    var b = e.target.closest("[data-style]");
    if (!b) { return; }
    style = b.getAttribute("data-style");
    localStorage.setItem("aef.style", style);
    var chips = el.querySelectorAll(".chip");
    for (var i = 0; i < chips.length; i++) { chips[i].classList.toggle("active", chips[i] === b); }
  });
  el.querySelector("#ia-prompt").addEventListener("input", function (e) {
    localStorage.setItem("aef.promptDraft", e.target.value);
  });

  var box = el.querySelector("#ia-results");
  box.innerHTML = window.Kit.resultsHTML(window.Store.results);
});
