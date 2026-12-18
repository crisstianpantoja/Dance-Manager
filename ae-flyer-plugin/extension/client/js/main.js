/*
 * Arranque del panel: barra lateral, navegación entre módulos y chip de composición.
 */
window.App = (function () {
  var cfg = window.APP_CONFIG;
  var current = null;

  function moduleById(id) {
    for (var i = 0; i < window.Modules.length; i++) { if (window.Modules[i].id === id) { return window.Modules[i]; } }
    return window.Modules[0];
  }

  function buildRail() {
    var top = document.getElementById("rail-items");
    var bottom = document.getElementById("rail-bottom");
    window.Modules.forEach(function (m) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "rail-item";
      b.setAttribute("data-id", m.id);
      b.setAttribute("data-label", m.label);
      b.setAttribute("aria-label", m.label);
      b.innerHTML = window.Icons.svg(m.id) + '<span class="rail-label">' + window.UI.esc(m.label) + "</span>";
      b.addEventListener("click", function () { show(m.id); });
      (m.bottom ? bottom : top).appendChild(b);
    });
    var brand = document.getElementById("brand-mark");
    brand.textContent = cfg.prefix.substr(0, 2);
    brand.title = cfg.name + " v" + cfg.version;
  }

  function show(id) {
    var m = moduleById(id);
    current = m.id;
    localStorage.setItem("aef.module", m.id);
    var items = document.querySelectorAll(".rail-item");
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle("active", items[i].getAttribute("data-id") === m.id);
    }
    document.getElementById("view-title").textContent = m.label;
    document.getElementById("view-phase").textContent = m.phase > 1 ? "Fase " + m.phase : "";
    var view = document.getElementById("view");
    view.scrollTop = 0;
    view.innerHTML = "";
    window.Views.get(m.id)(view, m);
  }

  function refreshComp() {
    var chip = document.getElementById("comp-chip");
    var label = document.getElementById("comp-label");
    return window.Bridge.call("ping", {}).then(function (res) {
      chip.classList.remove("on", "mock");
      if (res.ok && res.data.comp) {
        var c = res.data.comp;
        label.textContent = c.name + " \u00B7 " + c.width + "\u00D7" + c.height;
        chip.classList.add(window.Bridge.inCEP ? "on" : "mock");
        chip.title = window.Bridge.inCEP ? "Composici\u00F3n activa" : "Vista previa: composici\u00F3n simulada";
      } else {
        label.textContent = res.ok ? "Sin composici\u00F3n" : "Sin conexi\u00F3n";
        chip.title = res.ok ? "Abre una composici\u00F3n" : window.Errors.format(res.error);
      }
    });
  }

  function start() {
    window.UI.init();
    buildRail();
    show(localStorage.getItem("aef.module") || "ia");
    document.getElementById("comp-chip").addEventListener("click", refreshComp);
    window.addEventListener("focus", refreshComp);

    window.Bridge.call("init", { prefix: cfg.prefix }).then(function (res) {
      if (!res.ok) {
        window.UI.toast("error", "Motor no disponible", window.Errors.format(res.error));
        return;
      }
      if (!window.Bridge.inCEP) {
        window.UI.toast("", "Vista previa", "Est\u00E1s viendo el panel fuera de After Effects (datos simulados).");
      }
      refreshComp();
    });
  }

  document.addEventListener("DOMContentLoaded", start);
  return { show: show, refreshComp: refreshComp, current: function () { return current; } };
})();
