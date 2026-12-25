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
      ["ELEMENTOS", "av"], ["FOTO 01", "av"], ["FOTO 02", "av"], ["FOTO 03", "av"], ["FONDO", "av"]
    ]
  };
  var ROLES = [
    [/^FONDO/, "background"], [/^FOTO/, "photo"], [/^(NOMBRE ARTISTA|ARTISTA)/, "artist"],
    [/^FECHA/, "date"], [/^DIRECCI(O|\u00D3)N/, "address"], [/^ELEMENTO/, "elements"], [/^(LUZ|LUCES)/, "light"]
  ];
  var selected = { 2: true, 3: true };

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
            return { index: i + 1, name: l[0], type: l[1], role: role(l[0]), threeD: false, selected: !!selected[i + 1] };
          })
        }
      };
    },
    comp_brief: function () { return { comp: { name: comp.name, width: comp.width, height: comp.height } }; },
    test_pop: function (a) {
      var applied = [];
      Object.keys(selected).forEach(function (idx, i) {
        applied.push({ layer: comp.layers[idx - 1][0], index: +idx, start: comp.time + i * a.stagger });
      });
      if (!applied.length) { throw { code: "NO_SELECTION" }; }
      return {
        action: "test_pop", summary: "Pop de entrada en " + applied.length + " capa(s)",
        applied: applied, warnings: [], params: a
      };
    }
  };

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
