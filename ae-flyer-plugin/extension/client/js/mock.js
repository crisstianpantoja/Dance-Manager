/*
 * Simulador de After Effects para abrir el panel en un navegador normal
 * (diseño y pruebas de UI sin AE). En AE nunca se usa.
 */
window.MockHost = (function () {
  var comp = {
    name: "Flyer Salsa Fest",
    width: 1080, height: 1350, fps: 30, duration: 15, time: 1.5,
    layers: [
      ["LUZ", "av"], ["NOMBRE ARTISTA", "av"], ["FECHA", "av"], ["DIRECCI\u00D3N", "av"],
      ["Capa 12 copia", "av"], ["FOTO 01", "av"], ["FOTO 02", "av"], ["FOTO 03", "av"], ["FONDO", "av"]
    ]
  };
  var ROLES = [
    [/^FONDO/, "background"], [/^FOTO/, "photo"], [/^(NOMBRE ARTISTA|ARTISTA)/, "artist"],
    [/^FECHA/, "date"], [/^DIRECCI(O|\u00D3)N/, "address"], [/^ELEMENTO/, "elements"], [/^(LUZ|LUCES)/, "light"]
  ];
  var selected = { 2: true, 3: true };
  var manual = {};
  // Como el motor: manual > nombre > automático (aquí, un ejemplo fijo para las capas sin nombre conocido).
  function roleOf(i) {
    if (manual[i]) { return { role: manual[i], source: "manual" }; }
    var byName = role(comp.layers[i - 1][0]);
    return byName ? { role: byName, source: "name" } : { role: "elements", source: "auto" };
  }

  function role(name) {
    for (var i = 0; i < ROLES.length; i++) { if (ROLES[i][0].test(name)) { return ROLES[i][1]; } }
    return null;
  }

  var actions = {
    init: function (a) { return { version: window.APP_CONFIG.hostVersion, prefix: a.prefix }; },
    ping: function () {
      return {
        pluginVersion: window.APP_CONFIG.hostVersion, prefix: window.APP_CONFIG.prefix,
        aeVersion: "vista previa", os: navigator.platform, expressionEngine: "javascript-1.0", projectName: "demo.aep",
        comp: {
          name: comp.name, width: comp.width, height: comp.height, fps: comp.fps, duration: comp.duration, time: comp.time,
          layers: comp.layers.map(function (l, i) {
            var r = roleOf(i + 1);
            return { index: i + 1, name: l[0], type: l[1], role: r.role, roleSource: r.source, content: true, own: false, threeD: false, selected: !!selected[i + 1] };
          })
        }
      };
    },
    set_role: function (a) {
      if (a.role) { manual[a.index] = a.role; } else { delete manual[a.index]; }
      var r = roleOf(a.index);
      return { action: "set_role", summary: comp.layers[a.index - 1][0] + " \u2192 " + r.role, results: [] };
    },
    comp_brief: function () { return { comp: { name: comp.name, width: comp.width, height: comp.height } }; },
    // Corre el programa con el mismo validador del motor y devuelve resúmenes realistas.
    run_program: function (a) {
      var v = window.DSL.validate(a.program);
      if (!v.ok) { throw { code: "INVALID_PROGRAM", details: { errors: v.errors } }; }
      var results = [], skipped = [];
      v.program.actions.forEach(function (act) {
        var spec = window.DSL.ACTIONS[act.type];
        if (spec.phase > 2) { skipped.push({ type: act.type, label: spec.label, phase: spec.phase }); return; }
        var names = spec.target === "none" ? [] : pick(act.target);
        if (spec.target === "layers" && !names.length) { throw { code: act.target ? "LAYER_NOT_FOUND" : "NO_SELECTION", details: { missing: act.target } }; }
        var warnings = act.type === "camera_move" ? [{ code: "AUTO_3D", count: comp.layers.length }] : [];
        results.push({
          type: act.type, warnings: warnings,
          summary: window.DSL.describe(act) + (names.length ? " \u2014 " + names.join(", ") : ""),
          applied: names.map(function (n) { return { layer: n }; })
        });
      });
      if (!results.length) { throw { code: "NOT_IMPLEMENTED", details: { skipped: skipped } }; }
      return { action: "run_program", summary: results.map(function (r) { return r.summary; }).join(" \u00B7 "), results: results, skipped: skipped };
    },
    camera_remove: function () { return { action: "camera_remove", summary: "C\u00E1mara y parallax quitados (9 capas a 2D)", results: [] }; }
  };

  ["tool_center", "tool_sort", "tool_precompose", "tool_null", "tool_separate", "tool_remove"].forEach(function (t) {
    actions[t] = function () {
      var names = pick(null);
      if (!names.length && t !== "tool_sort") { throw { code: "NO_SELECTION" }; }
      return { action: t, summary: t.replace("tool_", "Herramienta: ") + " (" + names.join(", ") + ")", results: [] };
    };
  });

  // Resuelve target como el motor (selección, @rol o nombre).
  function pick(target) {
    if (!target) { return Object.keys(selected).map(function (i) { return comp.layers[i - 1][0]; }); }
    var out = [];
    target.forEach(function (t) {
      var sel = window.DSL.ROLE_SELECTORS[String(t).toLowerCase()];
      comp.layers.forEach(function (l, i) {
        var r = role(l[0]);
        var hit = sel === "all" || (sel === "selected" && selected[i + 1]) ||
          (sel && typeof sel === "object" && sel.indexOf(r) !== -1) || (!sel && l[0].toUpperCase() === String(t).toUpperCase());
        if (hit && out.indexOf(l[0]) === -1) { out.push(l[0]); }
      });
    });
    return out;
  }

  function call(action, args) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        try {
          var fn = actions[action];
          if (!fn) { throw { code: "UNKNOWN_ACTION", details: { action: action } }; }
          resolve({ ok: true, data: fn(args || {}) });
        } catch (e) {
          resolve({ ok: false, error: { code: e.code || "SCRIPT_ERROR", message: e.message, details: e.details || null } });
        }
      }, 350);
    });
  }

  return { call: call };
})();
