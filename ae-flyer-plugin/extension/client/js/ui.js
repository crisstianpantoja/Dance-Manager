/*
 * Utilidades de interfaz: estado "Pensando -> Aplicando -> Listo", toasts,
 * escape de HTML y el ejecutor común de acciones (UI.run).
 */
window.UI = (function () {
  var STEPS = ["thinking", "applying", "done"];
  var bar, msgEl, toasts, doneTimer;

  function init() {
    bar = document.getElementById("statusbar");
    msgEl = document.getElementById("status-msg");
    toasts = document.getElementById("toasts");
    setState("idle");
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // state: idle | thinking | applying | done | error
  function setState(state, message) {
    clearTimeout(doneTimer);
    var activeIdx = STEPS.indexOf(state === "error" ? bar.getAttribute("data-step") : state);
    bar.classList.toggle("is-done", state === "done");
    bar.classList.toggle("is-error", state === "error");
    if (state !== "error") { bar.setAttribute("data-step", state); }
    var items = bar.querySelectorAll(".pipeline li");
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle("active", i === activeIdx);
      items[i].classList.toggle("passed", activeIdx > -1 && i < activeIdx);
    }
    msgEl.textContent = message || "";
    if (state === "done") {
      doneTimer = setTimeout(function () { setState("idle", ""); }, 4000);
    }
  }

  function toast(kind, title, text) {
    var t = document.createElement("div");
    t.className = "toast " + (kind || "");
    t.innerHTML = "<b>" + esc(title) + "</b>" + (text ? esc(text) : "");
    toasts.appendChild(t);
    setTimeout(function () { if (t.parentNode) { t.parentNode.removeChild(t); } }, kind === "error" ? 7000 : 3500);
    t.addEventListener("click", function () { if (t.parentNode) { t.parentNode.removeChild(t); } });
  }

  /*
   * Ejecuta una acción del motor mostrando el estado.
   * opts: { action, args, label }. ("Pensando" lo marcará la IA en la Fase 4.)
   */
  function run(opts) {
    setState("applying", opts.label || "");
    return window.Bridge.call(opts.action, opts.args).then(function (res) {
      if (res.ok) {
        setState("done", (res.data && res.data.summary) || "Listo");
        if (window.Store) { window.Store.pushResult(res.data); }
      } else {
        var msg = window.Errors.format(res.error);
        setState("error", msg);
        toast("error", "No se pudo aplicar", msg);
      }
      return res;
    });
  }

  /*
   * Ejecuta un programa DSL: lo valida aquí con el mismo validador del motor
   * (errores claros sin ir a AE) y luego lo manda a run_program.
   */
  function runProgram(actions, label) {
    var v = window.DSL.validate({ version: 1, actions: actions });
    if (!v.ok) {
      var msg = window.Errors.format({ code: "INVALID_PROGRAM", details: { errors: v.errors } });
      setState("error", msg);
      toast("error", "No se pudo aplicar", msg);
      return Promise.resolve({ ok: false });
    }
    return run({ action: "run_program", args: { program: v.program }, label: label });
  }

  return { init: init, esc: esc, setState: setState, toast: toast, run: run, runProgram: runProgram };
})();

/* Estado compartido mínimo (historial de resultados para el panel "Resultado"). */
window.Store = (function () {
  var results = [];
  var listeners = [];
  return {
    results: results,
    pushResult: function (r) {
      if (!r) { return; }
      results.unshift({ at: new Date(), data: r });
      if (results.length > 30) { results.pop(); }
      listeners.forEach(function (fn) { fn(results); });
    },
    onResults: function (fn) { listeners.push(fn); }
  };
})();

/* Piezas de vista reutilizables. */
window.Kit = (function () {
  var esc = function (s) { return window.UI.esc(s); };

  function slider(id, label, min, max, step, value, unit) {
    return '<div class="slider"><div class="slider-head"><span>' + esc(label) + '</span><b id="' + id + '-val">' +
      value + (unit || "") + '</b></div><input type="range" id="' + id + '" min="' + min + '" max="' + max +
      '" step="' + step + '" value="' + value + '" data-unit="' + (unit || "") + '"></div>';
  }

  // Conecta los sliders de un contenedor para que muestren su valor.
  function bindSliders(root) {
    var inputs = root.querySelectorAll('input[type="range"]');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener("input", function (e) {
        var el = document.getElementById(e.target.id + "-val");
        if (el) { el.textContent = e.target.value + e.target.getAttribute("data-unit"); }
      });
    }
  }

  function val(id) { return parseFloat(document.getElementById(id).value); }

  function resultsHTML(results) {
    if (!results.length) { return '<p class="empty">Aún no se ha aplicado nada.</p>'; }
    var html = '<ul class="result-list">';
    results.slice(0, 10).forEach(function (r) {
      var d = r.data, time = r.at.toTimeString().substr(0, 8);
      var steps = d.results && d.results.length ? d.results : [{ summary: d.summary, applied: d.applied, warnings: d.warnings }];
      steps.forEach(function (s, i) {
        html += "<li>" + esc(s.summary || d.action) + (i === 0 ? " <small>\u00B7 " + time + "</small>" : "") + "</li>";
        (s.warnings || []).forEach(function (w) {
          html += '<li class="warn"><small>' + esc(window.Errors.warning(w)) + "</small></li>";
        });
      });
      (d.skipped || []).forEach(function (sk) {
        html += '<li class="skip"><small>' + esc(sk.label) + " \u00B7 llega en la Fase " + sk.phase + "</small></li>";
      });
    });
    return html + "</ul>";
  }

  // Tarjeta "Resultado" que se actualiza sola.
  function resultsCard(el) {
    var box = document.createElement("div");
    box.className = "card";
    box.innerHTML = '<h2>Resultado</h2><div class="results-body"></div>';
    el.appendChild(box);
    var body = box.querySelector(".results-body");
    function paint() { if (document.body.contains(body)) { body.innerHTML = resultsHTML(window.Store.results); } }
    paint();
    window.Store.onResults(paint);
  }

  // Mosaicos seleccionables: items [{ id, label, glyph, fx }]; onPick(id)
  function tiles(id, items, selected) {
    return '<div class="tiles" id="' + id + '">' + items.map(function (t) {
      return '<button type="button" class="tile' + (t.id === selected ? " active" : "") + '" data-id="' + t.id + '">' +
        '<span class="glyph ' + (t.fx ? "fx-" + t.fx : "") + '">' + t.glyph + "</span>" + esc(t.label) + "</button>";
    }).join("") + "</div>";
  }

  function bindPick(root, selector, onPick) {
    root.querySelector(selector).addEventListener("click", function (e) {
      var b = e.target.closest("[data-id]");
      if (!b) { return; }
      var all = b.parentNode.querySelectorAll("[data-id]");
      for (var i = 0; i < all.length; i++) { all[i].classList.toggle("active", all[i] === b); }
      onPick(b.getAttribute("data-id"));
    });
  }

  function check(id, label, on) {
    return '<label class="check"><input type="checkbox" id="' + id + '"' + (on ? " checked" : "") + ">" + esc(label) + "</label>";
  }

  // Botón que se bloquea mientras corre la acción.
  function busy(btn, promise) {
    btn.disabled = true;
    return promise.then(function (r) { btn.disabled = false; return r; }, function (e) { btn.disabled = false; throw e; });
  }

  /*
   * Tarjeta "Capas y roles": lo que el plugin entiende de cada capa (por nombre, automático o
   * elegido a mano) con un menú para corregirlo. Funciona con cualquier PSD.
   * opts.depth: muestra la barra de profundidad de Parallax.
   */
  var ROLE_LABEL = {
    background: "Fondo", photo: "Foto", artist: "Artista", date: "Fecha", address: "Dirección",
    elements: "Elementos", light: "Luz", title: "Título", logo: "Logo", info: "Info"
  };
  var ROLE_ORDER = ["background", "photo", "title", "artist", "date", "address", "info", "logo", "elements", "light"];
  var SOURCE_LABEL = { name: "por nombre", auto: "auto", manual: "manual" };

  function rolesCard(el, opts) {
    opts = opts || {};
    var esc = window.UI.esc;
    var box = document.createElement("div");
    box.className = "card";
    box.innerHTML = '<div class="card-head"><h2>Capas y roles</h2><button type="button" class="btn small" data-act="refresh">Actualizar</button></div>' +
      '<p class="hint">Detecto el rol de cada capa por su nombre o, si no lo dice, por su contenido (tamaño, forma, posición, modo de fusión). Si algo no cuadra, cámbialo aquí: no hace falta renombrar.</p>' +
      '<div class="roles-body"><p class="empty">Cargando capas…</p></div>';
    el.appendChild(box);
    var body = box.querySelector(".roles-body");

    function row(l) {
      var opt = '<option value="">' + (l.roleSource === "manual" ? "Automático" : "Auto: " + (ROLE_LABEL[l.role] || "—")) + "</option>";
      ROLE_ORDER.forEach(function (r) {
        opt += '<option value="' + r + '"' + (l.roleSource === "manual" && l.role === r ? " selected" : "") + ">" + ROLE_LABEL[r] + "</option>";
      });
      var depth = "";
      if (opts.depth) {
        var lv = window.DSL.depthForRole(l.role), left = Math.round((lv + 0.5) / 1.5 * 100);
        depth = '<span class="depth-bar" title="' + (lv > 0 ? "atrás" : "adelante") + '"><i style="left:' + left + '%"></i></span>';
      }
      return '<div class="depth-row role-row"><span class="name" title="' + esc(l.name) + '">' + esc(l.name) + "</span>" +
        '<span class="role-ctrl"><span class="tag src-' + l.roleSource + '">' + (SOURCE_LABEL[l.roleSource] || "") + "</span>" +
        '<select class="role-select" data-index="' + l.index + '">' + opt + "</select>" + depth + "</span></div>";
    }

    function load() {
      window.Bridge.call("ping", {}).then(function (res) {
        if (!document.body.contains(body)) { return; }
        if (!res.ok) { body.innerHTML = '<p class="empty">' + esc(window.Errors.format(res.error)) + "</p>"; return; }
        if (!res.data.comp) { body.innerHTML = '<p class="empty">Abre una composición para ver sus capas.</p>'; return; }
        var rows = res.data.comp.layers.filter(function (l) { return l.content !== false && !l.own; });
        body.innerHTML = rows.length ? rows.map(row).join("") + (opts.depth ? '<p class="hint">← adelante · atrás →</p>' : "")
          : '<p class="empty">No hay capas de contenido.</p>';
      });
    }

    box.querySelector('[data-act="refresh"]').addEventListener("click", load);
    body.addEventListener("change", function (e) {
      var sel = e.target;
      if (!sel.classList.contains("role-select")) { return; }
      sel.disabled = true;
      window.UI.run({ action: "set_role", args: { index: +sel.getAttribute("data-index"), role: sel.value || null }, label: "Rol de capa", quiet: true })
        .then(load, load);
    });
    load();
    return { reload: load };
  }

  return {
    rolesCard: rolesCard, ROLE_LABEL: ROLE_LABEL,
    slider: slider, bindSliders: bindSliders, val: val, resultsHTML: resultsHTML, resultsCard: resultsCard,
    tiles: tiles, bindPick: bindPick, check: check, busy: busy
  };
})();
