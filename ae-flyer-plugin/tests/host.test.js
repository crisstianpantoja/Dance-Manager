/*
 * Pruebas del motor ExtendScript fuera de AE: se cargan los .jsx en un contexto
 * vm de Node con un modelo mínimo de After Effects (app, CompItem, capas, efectos).
 * Ejecutar: node tests/host.test.js
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const HOST = path.join(__dirname, "..", "extension", "host");

/* ---------- Mock de After Effects ---------- */
function makeProp(name, matchName, value) {
  return { name, matchName, value, expression: "", setValue(v) { this.value = v; } };
}
function makeGroup(name, matchName, children) {
  const g = {
    name, matchName, children: children || [],
    get numProperties() { return this.children.length; },
    property(k) {
      if (typeof k === "number") return this.children[k - 1] || null;
      return this.children.find((c) => c.matchName === k || c.name === k) || null;
    },
    addProperty(matchName) {
      if (matchName !== "ADBE Slider Control") throw new Error("mock: efecto no soportado " + matchName);
      const fx = makeGroup("Slider Control", matchName, [makeProp("Slider", "ADBE Slider Control-0001", 0)]);
      this.children.push(fx);
      return fx;
    },
  };
  return g;
}
class CompItem {}
class AVLayer {}
class CameraLayer extends AVLayer {}
class LightLayer extends AVLayer {}
class TextLayer extends AVLayer {}
class ShapeLayer extends AVLayer {}

function makeLayer(index, name, Kind = AVLayer) {
  const l = new Kind();
  l.index = index;
  l.name = name;
  l.threeDLayer = false;
  l.nullLayer = false;
  l.adjustmentLayer = false;
  const transform = Kind === CameraLayer
    ? makeGroup("Transform", "ADBE Transform Group", [makeProp("Position", "ADBE Position", [0, 0, 0])])
    : makeGroup("Transform", "ADBE Transform Group", [
        makeProp("Scale", "ADBE Scale", [100, 100]),
        makeProp("Opacity", "ADBE Opacity", 100),
      ]);
  const effects = makeGroup("Effects", "ADBE Effect Parade", []);
  l.property = (k) => (k === "ADBE Transform Group" ? transform : k === "ADBE Effect Parade" ? effects : null);
  return l;
}

function makeContext({ withComp = true, selected = [], forceJsonPolyfill = false } = {}) {
  const names = ["LUZ", "NOMBRE ARTISTA", "FECHA", "Dirección", "ELEMENTOS", "FOTO 01", "FOTO 02", "FOTO 10", "FONDO", "Cámara 1"];
  const layers = names.map((n, i) => makeLayer(i + 1, n, n.startsWith("Cámara") ? CameraLayer : AVLayer));
  const comp = Object.assign(new CompItem(), {
    name: "Flyer", width: 1080, height: 1350, frameRate: 30, duration: 15, time: 2,
    layers,
    get numLayers() { return layers.length; },
    layer(i) { return layers[i - 1]; },
    get selectedLayers() { return selected.map((i) => layers[i - 1]); },
  });
  const undo = [];
  const ctx = {
    app: {
      version: "24.0.0", project: { activeItem: withComp ? comp : null, file: null, expressionEngine: "javascript-1.0" },
      beginUndoGroup: (n) => undo.push("begin:" + n), endUndoGroup: () => undo.push("end"),
    },
    CompItem, AVLayer, CameraLayer, LightLayer, TextLayer, ShapeLayer,
    File: function (p) { return { parent: { fsName: HOST }, fsName: p }; },
  };
  ctx.$ = {
    os: "mock", global: ctx, fileName: path.join(HOST, "index.jsx"),
    evalFile(f) { vm.runInContext(fs.readFileSync(f.fsName || f, "utf8"), ctx, { filename: f.fsName || f }); },
  };
  vm.createContext(ctx);
  if (forceJsonPolyfill) vm.runInContext("JSON = undefined;", ctx);
  vm.runInContext(fs.readFileSync(path.join(HOST, "index.jsx"), "utf8"), ctx);
  return { ctx, comp, layers, undo, call: (a, args) => JSON.parse(ctx.AEF.call(a, JSON.stringify(args || {}))) };
}

/* ---------- Pruebas ---------- */
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test("ping sin composición devuelve comp:null", () => {
  const { call } = makeContext({ withComp: false });
  const r = call("ping");
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.data.comp, null);
});

test("ping detecta los roles del PSD (sin importar tildes)", () => {
  const { call } = makeContext();
  const roles = Object.fromEntries(call("ping").data.comp.layers.map((l) => [l.name, l.role]));
  assert.deepStrictEqual(roles, {
    LUZ: "light", "NOMBRE ARTISTA": "artist", FECHA: "date", "Dirección": "address", ELEMENTOS: "elements",
    "FOTO 01": "photo", "FOTO 02": "photo", "FOTO 10": "photo", FONDO: "background", "Cámara 1": null,
  });
});

test("roles con nombres reales de PSD: corchetes, inglés, plurales", () => {
  const { ctx } = makeContext();
  const cases = {
    "[BACKGROUND]": "background", "[Artista]": "artist", "[DATE AN DTIME]": "date", "[LOCATION]": "address",
    "[MAIN TEXT]": "title", "Fechas": "date", "Logo Letras SLD": "logo", "RESERVA..89 - 314 451 5708": "info",
    "Photo 3": "photo", "[Back Text]": null, "Coupon 3": null,
  };
  for (const [name, role] of Object.entries(cases)) assert.strictEqual(ctx.AEF.detectRole(name), role, name);
});

test("comp_brief: liviano, con y sin composición", () => {
  assert.deepStrictEqual(makeContext({ withComp: false }).call("comp_brief").data, { comp: null });
  assert.strictEqual(makeContext().call("comp_brief").data.comp.name, "Flyer");
});

test("test_pop sin composición => NO_COMP", () => {
  assert.strictEqual(makeContext({ withComp: false }).call("test_pop").error.code, "NO_COMP");
});

test("test_pop sin selección => NO_SELECTION", () => {
  assert.strictEqual(makeContext().call("test_pop").error.code, "NO_SELECTION");
});

test("test_pop con nombres inexistentes => LAYER_NOT_FOUND con la lista", () => {
  const r = makeContext().call("test_pop", { targets: ["FECHA", "LOGO", "FOTO 99"] });
  assert.strictEqual(r.error.code, "LAYER_NOT_FOUND");
  assert.deepStrictEqual(r.error.details.missing, ["LOGO", "FOTO 99"]);
});

test("'FOTO' encuentra FOTO 01/02/10; 'direccion' encuentra 'Dirección'", () => {
  const r = makeContext().call("test_pop", { targets: ["foto", "direccion"] });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.deepStrictEqual(r.data.applied.map((a) => a.layer), ["Dirección", "FOTO 01", "FOTO 02", "FOTO 10"]);
});

test("test_pop: 1 Undo Group, nace en el playhead, stagger, controles y expresiones", () => {
  const { call, layers, undo } = makeContext({ selected: [3, 2] });
  const r = call("test_pop", { intensity: 50, duration: 1, stagger: 0.25 });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.deepStrictEqual(undo, ["begin:[FM] Pop de entrada", "end"]);
  // Orden de línea de tiempo (2 antes que 3) y stagger desde el playhead (2 s)
  assert.deepStrictEqual(r.data.applied.map((a) => [a.layer, a.start]), [["NOMBRE ARTISTA", 2], ["FECHA", 2.25]]);
  const fx = layers[2].property("ADBE Effect Parade").children.map((c) => [c.name, c.property(1).value]);
  assert.deepStrictEqual(fx, [["[FM] Pop: Inicio", 2.25], ["[FM] Pop: Retraso", 0], ["[FM] Pop: Duración", 1], ["[FM] Pop: Intensidad", 50]]);
  const scale = layers[2].property("ADBE Transform Group").property("ADBE Scale");
  assert.ok(scale.expression.includes('effect("[FM] Pop: Duración")(1)'));
});

test("reaplicar no duplica controles; prefijo configurable con init", () => {
  const { call, layers } = makeContext({ selected: [3] });
  call("init", { prefix: "XY" });
  call("test_pop", {});
  call("test_pop", { intensity: 80 });
  const names = layers[2].property("ADBE Effect Parade").children.map((c) => c.name);
  assert.deepStrictEqual(names, ["[XY] Pop: Inicio", "[XY] Pop: Retraso", "[XY] Pop: Duración", "[XY] Pop: Intensidad"]);
});

test("init rechaza prefijos inválidos", () => {
  const { call } = makeContext();
  assert.strictEqual(call("init", { prefix: "<script>" }).data.prefix, "FM");
});

test("cámaras se omiten con aviso; si solo hay cámaras => NOTHING_APPLIED", () => {
  const mixed = makeContext({ selected: [3, 10] }).call("test_pop");
  assert.deepStrictEqual(mixed.data.warnings, [{ layer: "Cámara 1", code: "NO_SCALE" }]);
  assert.strictEqual(makeContext({ selected: [10] }).call("test_pop").error.code, "NOTHING_APPLIED");
});

test("parámetros fuera de rango se acotan", () => {
  const r = makeContext({ selected: [3] }).call("test_pop", { intensity: 500, duration: -3, delay: "abc" });
  assert.deepStrictEqual([r.data.params.intensity, r.data.params.duration, r.data.params.delay], [100, 0.05, 0]);
});

test("acción desconocida => UNKNOWN_ACTION", () => {
  assert.strictEqual(makeContext().call("borrar_todo").error.code, "UNKNOWN_ACTION");
});

test("polyfill JSON (ES3): ida y vuelta con tildes escapadas a ASCII", () => {
  const { ctx } = makeContext({ forceJsonPolyfill: true });
  const out = ctx.AEF.call("ping", '{"x":"Direcci\\u00f3n"}');
  assert.ok(/^[\x20-\x7e]*$/.test(out), "la salida debe ser ASCII puro");
  assert.strictEqual(JSON.parse(out).data.comp.layers[3].name, "Dirección");
  assert.throws(() => ctx.JSON.parse("alert(1)"));
});

test("la expresión de escala va de 0 a 100% con rebote y termina exacta", () => {
  const { call, layers } = makeContext({ selected: [3] });
  call("test_pop", { intensity: 30, duration: 1 });
  const fx = Object.fromEntries(layers[2].property("ADBE Effect Parade").children.map((c) => [c.name, c.property(1).value]));
  const expr = layers[2].property("ADBE Transform Group").property("ADBE Scale").expression;
  const evalAt = (time) => vm.runInNewContext(expr, {
    time, value: [100, 100], Math,
    effect: (n) => () => fx[n],
    mul: (v, k) => v.map((x) => x * k),
  });
  assert.deepStrictEqual(evalAt(1.9), [0, 0]); // antes del playhead: invisible
  assert.deepStrictEqual(evalAt(2), [0, 0]);
  const peak = Math.max(...Array.from({ length: 50 }, (_, i) => evalAt(2 + i / 50)[0]));
  assert.ok(peak > 100 && peak < 115, "rebote esperado, pico=" + peak);
  assert.deepStrictEqual(evalAt(3), [100, 100]);
  assert.deepStrictEqual(evalAt(9), [100, 100]);
});

let failed = 0;
for (const t of tests) {
  try { t.fn(); console.log("  \u2713 " + t.name); }
  catch (e) { failed++; console.log("  \u2717 " + t.name + "\n    " + e.message); }
}
console.log(`\n${tests.length - failed}/${tests.length} pruebas OK`);
process.exit(failed ? 1 : 0);
