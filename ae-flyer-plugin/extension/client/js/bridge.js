/*
 * Puente panel <-> ExtendScript.
 *   Bridge.call("test_pop", { intensity: 30 }) -> Promise<{ ok, data } | { ok:false, error }>
 * - Todo lo que no es ASCII viaja como \uXXXX (tildes, ñ, rutas con acentos).
 * - Si el motor no está cargado (o es otra versión) lo carga con $.evalFile.
 * - Fuera de AE usa MockHost (vista previa en navegador).
 */
window.Bridge = (function () {
  var cfg = window.APP_CONFIG;
  var inCEP = !!(window.__adobe_cep__ && window.CSInterface);
  var cs = inCEP ? new CSInterface() : null;
  var ready = null;

  function toAscii(s) {
    return s.replace(/[\u007f-\uffff]/g, function (c) {
      return "\\u" + ("0000" + c.charCodeAt(0).toString(16)).slice(-4);
    });
  }

  function evalRaw(script) {
    return new Promise(function (resolve) { cs.evalScript(toAscii(script), resolve); });
  }

  function ensureHost() {
    if (ready) { return ready; }
    ready = evalRaw('(typeof AEF === "object" && AEF.VERSION) ? AEF.VERSION : ""').then(function (v) {
      if (v === cfg.hostVersion) { return true; }
      return reloadHost();
    });
    ready.catch(function () { ready = null; });
    return ready;
  }

  function reloadHost() {
    var root = cs.getSystemPath(SystemPath.EXTENSION).replace(/\\/g, "/");
    return evalRaw("$.evalFile(" + JSON.stringify(root + "/host/index.jsx") + '); AEF.VERSION').then(function (v) {
      if (v !== cfg.hostVersion) {
        ready = null;
        throw { code: "HOST_LOAD_FAILED", message: String(v) };
      }
      return true;
    });
  }

  function call(action, args) {
    if (!inCEP) { return window.MockHost.call(action, args); }
    return ensureHost().then(function () {
      var script = "AEF.call(" + JSON.stringify(action) + "," + JSON.stringify(JSON.stringify(args || {})) + ")";
      return evalRaw(script);
    }).then(function (raw) {
      if (!raw || raw === "EvalScript error.") {
        return { ok: false, error: { code: "NO_HOST", message: String(raw) } };
      }
      try { return JSON.parse(raw); }
      catch (e) { return { ok: false, error: { code: "SCRIPT_ERROR", message: String(raw) } }; }
    }, function (err) {
      return { ok: false, error: { code: (err && err.code) || "NO_HOST", message: err && err.message } };
    });
  }

  return {
    inCEP: inCEP,
    call: call,
    reloadHost: function () { if (!inCEP) { return Promise.resolve(true); } ready = null; return reloadHost(); }
  };
})();
