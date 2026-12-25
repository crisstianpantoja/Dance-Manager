/*
 * Pruebas del motor (Fase 2). Ejecutar: node tests/host.test.js
 * Corre los .jsx en un After Effects simulado con entorno ES3 estricto y evalúa las
 * expresiones generadas en el tiempo para comprobar el movimiento real.
 */
const assert = require("assert");
const path = require("path");
const M = require("./ae-mock");
const DSL = require(path.join(M.EXT, "shared", "dsl.js"));
const { makeComp, makeContext, evalProp, evalTransform, cameraView, tp, AVLayer, CameraLayer, TextLayer } = M;

const FLYER = [
  ["LUZ", AVLayer, { position: [540, 200] }],
  ["[MAIN TEXT]", TextLayer, { position: [540, 900] }],
  ["[Artista]", AVLayer, { position: [540, 400] }],
  ["[DATE AN DTIME]", AVLayer, { position: [900, 180] }],
  ["FOTO 01", AVLayer, { position: [300, 600], rect: { left: 0, top: 0, width: 400, height: 500 } }],
  ["FOTO 02", AVLayer, { position: [780, 650], rect: { left: 0, top: 0, width: 300, height: 450 } }],
  ["[BACKGROUND]", AVLayer, { position: [540, 675], rect: { left: 0, top: 0, width: 1080, height: 1350 } }],
];
const flyer = (opts = {}) => makeContext({ comp: makeComp({ names: FLYER, ...opts }) });
const L = (comp, name) => comp._list.find((l) => l.name === name);
const fxNames = (layer) => layer._effects.children.map((e) => e.name);
const fx = (layer, name) => layer._effects.children.find((e) => e.name === name);
const near = (a, b, eps = 0.05, msg = "") => assert.ok(Math.abs(a - b) <= eps, `${msg} esperado ${b}, obtenido ${a}`);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

/* ================= DSL ================= */

test("DSL: valores por defecto, sinónimos y parámetros sueltos", () => {
  const v = DSL.validate({ actions: [{ type: "animate_in", target: "FECHA", preset: "Deslizar", direction: "arriba" }] });
  assert.ok(v.ok, JSON.stringify(v.errors));
  const a = v.program.actions[0];
  assert.deepStrictEqual(a.target, ["FECHA"]);
  assert.strictEqual(a.at, 0);
  assert.deepStrictEqual(a.params, { preset: "slide", direction: "up", duration: 0.6, intensity: 40, delay: 0, stagger: 0.08 });
});

test("DSL: acota números con aviso, rechaza enums y acciones desconocidas", () => {
  const v = DSL.validate([
    { type: "animate_in", params: { duration: 99, intensity: -5, color: "rojo" } },
    { type: "camera_move", params: { move: "volar" } },
    { type: "explotar" },
  ]);
  assert.strictEqual(v.ok, false);
  assert.deepStrictEqual(v.errors.map((e) => [e.index, e.code]), [[1, "BAD_ENUM"], [2, "UNKNOWN_ACTION"]]);
  assert.deepStrictEqual(v.warnings.map((w) => w.code).sort(), ["CLAMPED", "CLAMPED", "UNKNOWN_PARAM"]);
  assert.strictEqual(v.program.actions[0].params.duration, 10);
});

test("DSL: roles válidos, rol desconocido es error, target por defecto según acción", () => {
  assert.ok(DSL.validate([{ type: "animate_in", target: ["@Fotos", "@textos", 3] }]).ok);
  assert.strictEqual(DSL.validate([{ type: "animate_in", target: "@perros" }]).errors[0].code, "BAD_TARGET");
  const v = DSL.validate([{ type: "parallax" }, { type: "camera_cut" }, { type: "animate_in" }]);
  assert.deepStrictEqual(v.program.actions.map((a) => a.target), [["@todas"], ["@fotos"], undefined]);
});

test("DSL: programa vacío, demasiado largo o con forma rara", () => {
  assert.strictEqual(DSL.validate({ actions: [] }).errors[0].code, "EMPTY");
  assert.strictEqual(DSL.validate("hola").errors[0].code, "NOT_A_PROGRAM");
  assert.strictEqual(DSL.validate(new Array(41).fill({ type: "flash" })).errors[0].code, "TOO_MANY");
});

test("DSL: describe() en español legible", () => {
  const v = DSL.validate([{ type: "animate_in", params: { preset: "slide", direction: "left", stagger: 0.1 } }, { type: "camera_move", params: { move: "shake", duration: 0 } }]);
  assert.strictEqual(DSL.describe(v.program.actions[0]), "Entrada Slide ← · 0.6 s · 40% · stagger 0.1 s");
  assert.strictEqual(DSL.describe(v.program.actions[1]), "Cámara Shake · hasta el final · 40%");
});

/* ================= Diagnóstico y capas ================= */

test("ping y roles con nombres reales de PSD", () => {
  const { call } = flyer();
  const roles = Object.fromEntries(call("ping").data.comp.layers.map((l) => [l.name, l.role]));
  assert.deepStrictEqual(roles, {
    LUZ: "light", "[MAIN TEXT]": "title", "[Artista]": "artist", "[DATE AN DTIME]": "date",
    "FOTO 01": "photo", "FOTO 02": "photo", "[BACKGROUND]": "background",
  });
  assert.deepStrictEqual(makeContext({ withComp: false }).call("comp_brief").data, { comp: null });
});

test("selectores de rol: @fotos, @textos, @todas (sin cámaras, nulos ni capas del plugin)", () => {
  const comp = makeComp({ names: [...FLYER, ["Cam user", CameraLayer], ["Nulo", AVLayer, { nullLayer: true }]] });
  const { ctx } = makeContext({ comp });
  const names = (t) => Array.from(ctx.AEF.resolveLayers(comp, t)).map((l) => l.name);
  assert.deepStrictEqual(names(["@fotos"]), ["FOTO 01", "FOTO 02"]);
  assert.deepStrictEqual(names(["@textos"]), ["[MAIN TEXT]", "[Artista]", "[DATE AN DTIME]"]);
  assert.strictEqual(names(["@todas"]).length, 7);
  assert.throws(() => names(["fondo*"]), /LAYER_NOT_FOUND/);
});

test("Nombres con operadores (\"RESERVA..89 - 314\", \"A+B\", \"x*y\"): roles, Ordenar y Cortes funcionan", () => {
  const comp = makeComp({ names: ["RESERVA..89 - 314 451 5708", "Promo 2x1 + cover", "a*b / c%", "[Artista]", "[BACKGROUND]"] });
  const { ctx, call, run } = makeContext({ comp });
  assert.strictEqual(ctx.AEF.normalizeName("Dirección - Sede"), "DIRECCION SEDE");
  assert.strictEqual(ctx.AEF.detectRole("RESERVA..89 - 314 451 5708"), "info");
  assert.ok(call("tool_sort").ok);
  const r = run([{ type: "parallax" }, { type: "camera_cut", target: ["Artista", "RESERVA..89 - 314 451 5708"] }]);
  assert.ok(r.ok, JSON.stringify(r.error));
  assert.ok(call("ping").ok);
});

/* ================= Roles para cualquier PSD ================= */

// Un PSD "cualquiera": nombres genéricos, sin seguir ninguna convención (1080x1350).
const GENERIC = () => makeComp({ names: [
  ["Capa 9", AVLayer, { blend: M.BlendingMode.SCREEN, position: [540, 700], rect: { left: 0, top: 0, width: 700, height: 700 } }],
  ["Capa 8", AVLayer, { position: [880, 130], rect: { left: 0, top: 0, width: 330, height: 120 } }],        // texto angosto arriba a la derecha
  ["Capa 7", AVLayer, { position: [140, 90], rect: { left: 0, top: 0, width: 160, height: 90 } }],         // logo en la esquina
  ["Capa 6", AVLayer, { position: [540, 1000], rect: { left: 0, top: 0, width: 900, height: 220 } }],      // texto grande
  ["Capa 5", AVLayer, { position: [540, 1180], rect: { left: 0, top: 0, width: 700, height: 70 } }],       // texto pequeño abajo
  ["Capa 4", AVLayer, { blend: M.BlendingMode.OVERLAY, position: [540, 675], rect: { left: 0, top: 0, width: 1080, height: 1350 } }],
  ["Capa 3", AVLayer, { position: [520, 560], rect: { left: 0, top: 0, width: 560, height: 760 } }],       // persona
  ["Capa 2", AVLayer, { position: [860, 640], rect: { left: 0, top: 0, width: 300, height: 420 } }],       // otra persona
  ["Capa 1", AVLayer, { position: [540, 675], rect: { left: 0, top: 0, width: 1200, height: 1500 } }],     // fondo
] });

test("PSD sin nombres: detecta fondo, fotos, título, fecha, info, logo, luz y elementos por el contenido", () => {
  const comp = GENERIC();
  const { call } = makeContext({ comp });
  const layers = call("ping").data.comp.layers;
  const roles = Object.fromEntries(layers.map((l) => [l.name, l.role + "/" + l.roleSource]));
  assert.deepStrictEqual(roles, {
    "Capa 9": "light/auto", "Capa 8": "date/auto", "Capa 7": "logo/auto", "Capa 6": "title/auto", "Capa 5": "info/auto",
    "Capa 4": "elements/auto", "Capa 3": "photo/auto", "Capa 2": "photo/auto", "Capa 1": "background/auto",
  });
});

test("PSD sin nombres: @fotos, @textos, Parallax y Ordenar usan los roles detectados", () => {
  const comp = GENERIC();
  const { ctx, run, call } = makeContext({ comp });
  const names = (t) => Array.from(ctx.AEF.resolveLayers(comp, t)).map((l) => l.name);
  assert.deepStrictEqual(names(["@fotos"]), ["Capa 3", "Capa 2"]);
  assert.deepStrictEqual(names(["@textos"]), ["Capa 8", "Capa 6", "Capa 5"]);
  const r = run([{ type: "parallax" }]);
  const lv = Object.fromEntries(r.data.results[0].applied.map((a) => [a.layer, a.level]));
  assert.strictEqual(lv["Capa 1"], 1);
  assert.ok(lv["Capa 6"] < 0 && lv["Capa 3"] > 0);
  assert.ok(call("tool_sort").ok);
  const order = comp._list.filter((l) => /^Capa/.test(l.name)).map((l) => l.name);
  assert.strictEqual(order[0], "Capa 9");
  assert.strictEqual(order[order.length - 1], "Capa 1");
});

test("El nombre manda sobre lo automático, y lo manual sobre todo (se guarda en el comentario)", () => {
  const comp = makeComp({ names: [
    ["FOTO 01", AVLayer, { rect: { left: 0, top: 0, width: 900, height: 120 } }],   // forma de texto, pero se llama FOTO
    ["Capa 3", AVLayer, { position: [520, 560], rect: { left: 0, top: 0, width: 560, height: 760 } }],
    ["Capa 1", AVLayer, { rect: { left: 0, top: 0, width: 1080, height: 1350 } }],
  ] });
  const { call } = makeContext({ comp });
  const role = (n) => call("ping").data.comp.layers.find((l) => l.name === n);
  assert.strictEqual(role("FOTO 01").role, "photo");
  comp._list[1].comment = "nota del diseñador";
  const r = call("set_role", { index: 2, role: "artist" });
  assert.ok(r.ok, JSON.stringify(r.error));
  assert.deepStrictEqual([role("Capa 3").role, role("Capa 3").roleSource], ["artist", "manual"]);
  assert.ok(comp._list[1].comment.startsWith("nota del diseñador AEF{"), "conserva el comentario");
  call("set_role", { index: 2, role: null });   // volver a automático
  assert.deepStrictEqual([role("Capa 3").role, role("Capa 3").roleSource], ["photo", "auto"]);
  assert.strictEqual(comp._list[1].comment, "nota del diseñador");
  assert.strictEqual(call("set_role", { index: 2, role: "gato" }).error.code, "INVALID_PROGRAM");
});

test("Precomp de lienzo completo con texto adentro: se mide el contenido y se detecta como texto", () => {
  const inner = makeComp({ names: [["t", AVLayer, { position: [540, 1000], rect: { left: 0, top: 0, width: 900, height: 200 } }]] });
  const comp = makeComp({ names: [
    ["Grupo 2", AVLayer, { source: inner, rect: { left: 0, top: 0, width: 1080, height: 1350 } }],
    ["Grupo 1", AVLayer, { rect: { left: 0, top: 0, width: 1080, height: 1350 } }],
  ] });
  const { call } = makeContext({ comp });
  const roles = call("ping").data.comp.layers.map((l) => l.role);
  assert.deepStrictEqual(roles, ["title", "background"]);
});

test("Nombres típicos de PSD en inglés/español (Header, Footer, Textura, Model, Body...) y precomp de ajustes", () => {
  const adj = makeComp({ names: [["Curves 1", AVLayer, {}], ["Levels 1", AVLayer, {}]] });
  adj._list.forEach((l) => { l.adjustmentLayer = true; });
  const comp = makeComp({ names: [
    "Luces", "Textos", "Footer", "Header", "Logo Matiz", "Logo King", "elementos",
    ["Adjustments copia", AVLayer, { source: adj, rect: { left: 0, top: 0, width: 1080, height: 1350 } }],
    "Back Text", "Imagenes", "Textura luz", "textura K", "Body Title", "Model", "Alex foto", "Background",
  ] });
  const { call } = makeContext({ comp });
  const roles = Object.fromEntries(call("ping").data.comp.layers.filter((l) => l.content).map((l) => [l.name, l.role]));
  assert.deepStrictEqual(roles, {
    Luces: "light", Textos: "info", Footer: "info", Header: "info", "Logo Matiz": "logo", "Logo King": "logo", elementos: "elements",
    "Back Text": "elements", Imagenes: "photo", "Textura luz": "elements", "textura K": "elements", "Body Title": "info",
    Model: "photo", "Alex foto": "photo", Background: "background",
  });
});

/* ================= Animar ================= */

test("Entrada Slide ↑ con stagger: 1 Undo Group, controles, menú desplegable con nombre correcto", () => {
  const { comp, run, undo } = flyer();
  comp._selected = ["[DATE AN DTIME]", "[Artista]"];
  const r = run([{ type: "animate_in", params: { preset: "slide", direction: "up", duration: 1, intensity: 50, stagger: 0.25 } }]);
  assert.ok(r.ok, JSON.stringify(r.error));
  assert.deepStrictEqual(undo, ["begin:[FM] Entrada", "end"]);
  const res = r.data.results[0];
  assert.deepStrictEqual(res.applied.map((a) => [a.layer, a.start]), [["[Artista]", 2], ["[DATE AN DTIME]", 2.25]]);
  assert.strictEqual(res.summary, "Entrada Slide ↑ · 1 s · 50% · stagger 0.25 s — [Artista], [DATE AN DTIME]");
  const d = L(comp, "[DATE AN DTIME]");
  assert.deepStrictEqual(fxNames(d), ["[FM] Entrada: Tipo", "[FM] Entrada: Inicio", "[FM] Entrada: Retraso", "[FM] Entrada: Duración",
    "[FM] Entrada: Intensidad", "[FM] Entrada: Dirección", "[FM] Desenfoque"]);
  assert.deepStrictEqual(fx(d, "[FM] Entrada: Tipo").items, ["Fade", "Slide", "Scale", "Blur", "Bounce"]);
  assert.strictEqual(fx(d, "[FM] Entrada: Tipo").children[0].value, 2);
  assert.strictEqual(fx(d, "[FM] Entrada: Retraso").children[0].value, 0.25);
});

test("Entrada Slide ↑: entra desde abajo, termina exacto, opacidad 0 → 1", () => {
  const { comp, run } = flyer();
  run([{ type: "animate_in", target: "[DATE AN DTIME]", params: { preset: "slide", direction: "up", duration: 1, intensity: 50 } }]);
  const d = L(comp, "[DATE AN DTIME]");
  const dist = 0.5 * 1350 * 0.5;   // k * M
  const at = (t) => evalTransform(d, t);
  assert.deepStrictEqual(at(1).position.slice(0, 2), [900, 180 + dist]);   // antes del playhead: abajo e invisible
  assert.strictEqual(at(1).opacity, 0);
  near(at(2.5).position[1], 180 + dist * 0.125, 0.01, "a la mitad (ease out)");
  assert.deepStrictEqual(at(3).position.slice(0, 2), [900, 180]);
  assert.strictEqual(at(3).opacity, 100);
  assert.deepStrictEqual(at(3).scale, [100, 100, 100]);
});

test("Entrada + Salida en la misma capa se combinan; mover la capa en el tiempo arrastra la animación", () => {
  const { comp, run } = flyer();
  run([
    { type: "animate_in", target: "LUZ", params: { preset: "fade", duration: 1 } },
    { type: "animate_out", target: "LUZ", at: 5, params: { preset: "fade", duration: 1 } },
  ]);
  const l = L(comp, "LUZ");
  const op = (t) => evalTransform(l, t).opacity;
  assert.deepStrictEqual([op(1.9), op(3), op(6.9), op(8.1)].map(Math.round), [0, 100, 100, 0]);
  l.startTime = 1;   // el usuario desliza la capa 1 s
  assert.deepStrictEqual([op(2.9), op(4)].map(Math.round), [0, 100]);
});

test("Bounce: escala con rebote > 100%; Blur: desenfoque 0 al final", () => {
  const { comp, run } = flyer();
  run([
    { type: "animate_in", target: "[Artista]", params: { preset: "bounce", duration: 1, intensity: 30 } },
    { type: "animate_in", target: "LUZ", params: { preset: "blur", duration: 1, intensity: 50 } },
  ]);
  const a = L(comp, "[Artista]");
  const peak = Math.max(...Array.from({ length: 40 }, (_, i) => evalTransform(a, 2 + i / 40).scale[0]));
  assert.ok(peak > 102 && peak < 115, "pico " + peak);
  assert.strictEqual(evalTransform(a, 2).scale[0], 0);
  const blur = fx(L(comp, "LUZ"), "[FM] Desenfoque").children[0];
  near(evalProp(L(comp, "LUZ"), blur, 2), 60, 0.001);
  near(evalProp(L(comp, "LUZ"), blur, 3), 0, 0.001);
});

test("Wiggle: se suma a la posición solo desde su inicio", () => {
  const { comp, run } = flyer();
  run([{ type: "wiggle", target: "LUZ", at: 1, params: { frequency: 2, amplitude: 20 } }]);
  const l = L(comp, "LUZ");
  assert.deepStrictEqual(evalTransform(l, 2.9).position.slice(0, 2), [540, 200]);
  const p = evalTransform(l, 3.6).position;
  assert.ok(Math.abs(p[0] - 540) > 1 || Math.abs(p[1] - 200) > 1, "debería moverse");
});

test("No pisa expresiones del usuario: las deja y avisa", () => {
  const { comp, run } = flyer();
  tp(L(comp, "LUZ"), "ADBE Opacity").expression = "wiggle(5, 20)";
  const r = run([{ type: "animate_in", target: "LUZ" }]);
  assert.strictEqual(tp(L(comp, "LUZ"), "ADBE Opacity").expression, "wiggle(5, 20)");
  assert.deepStrictEqual(r.data.results[0].warnings, [{ layer: "LUZ", code: "EXPRESSION_CONFLICT", property: "Opacity" }]);
});

test("Migra el Pop de la Fase 1: quita sus controles y reemplaza su expresión", () => {
  const { comp, run } = flyer();
  const l = L(comp, "LUZ");
  ["Inicio", "Retraso", "Duración", "Intensidad"].forEach((p) => { l._effects.addProperty("ADBE Slider Control").name = "[FM] Pop: " + p; });
  tp(l, "ADBE Scale").expression = "// [FM] Pop · ajústalo\nmul(value, 1);";
  run([{ type: "animate_in", target: "LUZ", params: { preset: "fade" } }]);
  assert.ok(!fxNames(l).some((n) => n.includes("Pop")));
  assert.ok(tp(l, "ADBE Scale").expression.startsWith("// [AEF]"));
});

test("Cámaras y luces se omiten con aviso", () => {
  const comp = makeComp({ names: [...FLYER, ["Cam user", CameraLayer]] });
  const { run } = makeContext({ comp });
  comp._selected = ["LUZ", "Cam user"];
  const r = run([{ type: "animate_in" }]);
  assert.deepStrictEqual(r.data.results[0].warnings, [{ layer: "Cam user", code: "NO_TRANSFORM" }]);
});

/* ================= Errores del programa ================= */

test("Capa inexistente: falla ANTES de tocar el proyecto (sin Undo Group)", () => {
  const { run, undo, comp } = flyer();
  const r = run([{ type: "animate_in", target: "LUZ" }, { type: "animate_in", target: "LOGO" }]);
  assert.strictEqual(r.error.code, "LAYER_NOT_FOUND");
  assert.deepStrictEqual(r.error.details.missing, ["LOGO"]);
  assert.deepStrictEqual(undo, []);
  assert.strictEqual(L(comp, "LUZ")._effects.children.length, 0);
});

test("Programa inválido y acciones de fases futuras", () => {
  const { run } = flyer();
  assert.strictEqual(run([{ type: "animate_in", params: { preset: "explosion" } }]).error.code, "INVALID_PROGRAM");
  assert.strictEqual(run([{ type: "flash" }]).error.code, "NOT_IMPLEMENTED");
  const r = run([{ type: "flash" }, { type: "animate_in", target: "LUZ" }]);
  assert.deepStrictEqual(r.data.skipped, [{ type: "flash", label: "Flash", phase: 3 }]);
});

test("Sin selección / sin composición", () => {
  assert.strictEqual(flyer().run([{ type: "animate_in" }]).error.code, "NO_SELECTION");
  assert.strictEqual(makeContext({ withComp: false }).run([{ type: "set_timing" }]).error.code, "NO_COMP");
});

/* ================= Parallax y cámara ================= */

function screenOf(comp, layer, t) {
  const view = cameraView(comp, t);
  const x = evalTransform(layer, t);
  const s = view.project(x.position);
  return { x: s.x, y: s.y, scale: x.scale[0] * s.k, opacity: x.opacity };
}

test("Parallax: crea rig + cámara (un nodo, arriba), capas 3D con nivel por rol", () => {
  const { comp, run } = flyer();
  const r = run([{ type: "parallax", params: { depth: 50 } }]);
  assert.ok(r.ok, JSON.stringify(r.error));
  assert.deepStrictEqual(comp._list.slice(0, 2).map((l) => l.name), ["[FM] Cámara", "[FM] Rig cámara"]);
  const cam = comp._list[0], rig = comp._list[1];
  assert.strictEqual(cam.autoOrient, "NO_AUTO_ORIENT");
  assert.strictEqual(cam.parent, rig);
  const levels = Object.fromEntries(r.data.results[0].applied.map((a) => [a.layer, a.level]));
  assert.deepStrictEqual(levels, { LUZ: -0.05, "[MAIN TEXT]": -0.35, "[Artista]": -0.3, "[DATE AN DTIME]": -0.25, "FOTO 01": 0.45, "FOTO 02": 0.51, "[BACKGROUND]": 1 });
  assert.ok(FLYER.every(([n]) => L(comp, n).threeDLayer));
});

test("Parallax: con la cámara quieta el flyer se ve EXACTAMENTE igual (posición y tamaño)", () => {
  const { comp, run } = flyer();
  run([{ type: "parallax", params: { depth: 80, margin: 0 } }]);
  for (const [name, , opts] of FLYER) {
    const s = screenOf(comp, L(comp, name), 1);
    near(s.x, opts.position[0], 1e-6, name + " x");
    near(s.y, opts.position[1], 1e-6, name + " y");
    near(s.scale, 100, 1e-6, name + " escala");
  }
});

test("Dolly in: la cámara avanza y el fondo se mueve menos que los textos (parallax real)", () => {
  const { comp, run } = flyer();
  run([{ type: "parallax", params: { depth: 80, margin: 0 } }, { type: "camera_move", params: { move: "dolly_in", duration: 2, intensity: 50 } }]);
  const grow = (n) => screenOf(comp, L(comp, n), 4).scale / screenOf(comp, L(comp, n), 2).scale;
  assert.ok(grow("[MAIN TEXT]") > grow("FOTO 01") && grow("FOTO 01") > grow("[BACKGROUND]"), "más cerca = crece más");
  assert.ok(grow("[BACKGROUND]") > 1);
});

test("Pan, Zoom y Órbita escriben en el rig/cámara; Shake mueve la cámara", () => {
  const { comp, run } = flyer();
  const r = run([
    { type: "camera_move", params: { move: "pan_right", duration: 1 } },
    { type: "camera_move", params: { move: "zoom_in", duration: 1 } },
    { type: "camera_move", params: { move: "orbit_left", duration: 1 } },
    { type: "camera_move", params: { move: "shake", duration: 0, intensity: 50 } },
  ]);
  assert.ok(r.ok, JSON.stringify(r.error));
  const rig = L(comp, "[FM] Rig cámara"), cam = L(comp, "[FM] Cámara");
  assert.deepStrictEqual(fxNames(rig).filter((n) => n.endsWith("Tipo")), ["[FM] Cam 1: Tipo", "[FM] Cam 2: Tipo", "[FM] Cam 3: Tipo"]);
  assert.ok(evalProp(rig, tp(rig, "ADBE Position"), 4)[0] > 540, "pan a la derecha");
  const zoom = cam._options.property("ADBE Camera Zoom");
  assert.ok(evalProp(cam, zoom, 4) > evalProp(cam, zoom, 1.5), "zoom in");
  assert.ok(evalProp(rig, tp(rig, "ADBE Rotate Y"), 4) < 0, "órbita a la izquierda");
  assert.ok(tp(cam, "ADBE Rotate Z").expression.includes("wiggle"), "shake en rotación");
  // Sin parallax previo, la cámara pasa las capas a 3D planas para que tenga efecto.
  assert.ok(r.data.results[0].warnings.some((w) => w.code === "AUTO_3D"));
  assert.ok(L(comp, "LUZ").threeDLayer);
});

test("Cámara sobre capas 3D planas (AUTO_3D): el flyer quieto se ve igual", () => {
  const { comp, run } = flyer();
  run([{ type: "camera_move", at: 5, params: { move: "dolly_in" } }]);
  const s = screenOf(comp, L(comp, "[DATE AN DTIME]"), 1);
  near(s.x, 900, 1e-6); near(s.y, 180, 1e-6); near(s.scale, 100, 1e-6);
});

test("Cortes de cámara: centra cada FOTO y la acerca; al final vuelve al plano general", () => {
  const { comp, run } = flyer();
  const r = run([
    { type: "parallax", params: { depth: 50, margin: 0 } },
    { type: "camera_cut", at: 1, params: { hold: 1, transition: 0.25, zoom: 100 } },
  ]);
  assert.ok(r.ok, JSON.stringify(r.error));
  assert.deepStrictEqual(r.data.results[1].applied.map((a) => [a.layer, a.start]), [["FOTO 01", 3], ["FOTO 02", 4]]);
  const centerOf = (name, t) => {
    const layer = L(comp, name), x = evalTransform(layer, t), rc = layer.rect;
    const world = M.layerProxy(comp, name, t).toWorld([rc.left + rc.width / 2, rc.top + rc.height / 2]);
    const s = cameraView(comp, t).project(world);
    return { x: s.x, y: s.y, h: rc.height * x.scale[1] / 100 * s.k };
  };
  // Antes del corte: plano general (FOTO 01 en su sitio).
  near(centerOf("FOTO 01", 2.5).x, 300, 1e-6);
  // Plano 1 (después de la transición): FOTO 01 centrada y llenando el alto.
  const a = centerOf("FOTO 01", 3.6);
  near(a.x, 540, 1e-6); near(a.y, 675, 1e-6); near(a.h, 1350, 1e-6, "alto en pantalla");
  // Plano 2: FOTO 02 centrada.
  const b = centerOf("FOTO 02", 4.6);
  near(b.x, 540, 1e-6); near(b.y, 675, 1e-6);
  // Plano general al final.
  near(centerOf("FOTO 01", 5.6).x, 300, 1e-6);
});

test("Quitar cámara: borra rig y cámara, capas vuelven a 2D sin expresiones colgando", () => {
  const { comp, run, call } = flyer();
  run([{ type: "parallax" }, { type: "camera_cut" }, { type: "animate_in", target: "LUZ" }]);
  const r = call("camera_remove");
  assert.ok(r.ok, JSON.stringify(r.error));
  assert.ok(!comp._list.some((l) => /Rig|\] Cámara/.test(l.name)));
  for (const l of comp._list) {
    assert.strictEqual(l.threeDLayer, false, l.name);
    assert.ok(!fxNames(l).some((n) => n.includes("Parallax")), l.name);
    for (const p of l._transform.children) assert.ok(!p.expression.includes("Rig"), l.name + " " + p.name);
  }
  assert.ok(tp(L(comp, "LUZ"), "ADBE Opacity").expression.includes("Entrada"), "la entrada se conserva");
  assert.strictEqual(call("camera_remove").error.code, "NOTHING_TO_REMOVE");
});

test("Cortes en precomps de lienzo completo: encuadra el contenido de adentro, no el lienzo", () => {
  // Como un PSD importado: la precomp mide lo mismo que el flyer y la foto está en una esquina.
  const inner = makeComp({ width: 1080, height: 1350, names: [
    ["foto", AVLayer, { position: [300, 400], rect: { left: 0, top: 0, width: 400, height: 500 } }],
    ["guía", AVLayer, { position: [900, 1200] }],
  ] });
  inner._list[1].guideLayer = true;   // las guías no cuentan
  const comp = makeComp({ names: [
    ["[Artista]", AVLayer, { source: inner, rect: { left: 0, top: 0, width: 1080, height: 1350 } }],
    ["[BACKGROUND]", AVLayer, { rect: { left: 0, top: 0, width: 1080, height: 1350 } }],
  ] });
  const { run } = makeContext({ comp });
  const r = run([{ type: "camera_cut", target: "Artista", at: 1, params: { hold: 1, transition: 0, zoom: 100, return_wide: false } }]);
  assert.ok(r.ok, JSON.stringify(r.error));
  // Centro del contenido real: (300, 400) en la precomp = mismo punto en la comp.
  // playhead del simulador = 2 s, at = +1 s -> el corte empieza en 3 s
  const view = cameraView(comp, 3.5);
  const s = view.project(M.layerProxy(comp, "[Artista]", 3.5).toWorld([300, 400]));
  near(s.x, 540, 1e-6); near(s.y, 675, 1e-6);
  near(500 * s.k, 1350, 1e-6, "la foto llena el alto");
});

test("Centrar una precomp usa su contenido real", () => {
  const inner = makeComp({ names: [["x", AVLayer, { position: [200, 300], rect: { left: 0, top: 0, width: 200, height: 200 } }]] });
  const comp = makeComp({ names: [["P", AVLayer, { source: inner, rect: { left: 0, top: 0, width: 1080, height: 1350 } }]] });
  const { call } = makeContext({ comp });
  comp._selected = ["P"];
  assert.ok(call("tool_center").ok);
  assert.deepStrictEqual(tp(comp._list[0], "ADBE Anchor Point").value, [200, 300, 0]);
});

test("Si AE rechaza una expresión, no se cae todo: avisa con capa y propiedad", () => {
  const { comp, run } = flyer();
  const op = tp(L(comp, "LUZ"), "ADBE Opacity");
  let stored = "";
  Object.defineProperty(op, "expression", {
    get: () => stored,
    set: (v) => { stored = v; if (v) throw new Error("Object of type Function found where a Number, Array, or Property is needed"); },
  });
  const r = run([{ type: "animate_in", target: ["LUZ", "[Artista]"], params: { preset: "fade" } }]);
  assert.ok(r.ok, JSON.stringify(r.error));
  assert.deepStrictEqual(r.data.results[0].warnings.map((w) => [w.layer, w.code, w.property]), [["LUZ", "EXPRESSION_ERROR", "Opacity"]]);
  assert.ok(tp(L(comp, "[Artista]"), "ADBE Opacity").expression.startsWith("// [AEF]"), "la otra capa sí quedó");
});

/* ================= Tiempos ================= */

test("set_timing: duración, alarga las capas que llegaban al final y área de trabajo", () => {
  const { comp, run } = flyer();
  L(comp, "LUZ").outPoint = 5;   // esta no llegaba al final: no se toca
  const r = run([{ type: "set_timing", params: { duration: 20 } }]);
  assert.ok(r.ok);
  assert.strictEqual(comp.duration, 20);
  assert.strictEqual(L(comp, "FOTO 01").outPoint, 20);
  assert.strictEqual(L(comp, "LUZ").outPoint, 5);
  assert.deepStrictEqual([comp.workAreaStart, comp.workAreaDuration], [0, 20]);
});

/* ================= Herramientas ================= */

test("Centrar: ancla al centro del contenido y capa al centro de la composición", () => {
  const { comp, call } = flyer();
  comp._selected = ["FOTO 01"];
  assert.ok(call("tool_center").ok);
  const f = L(comp, "FOTO 01");
  assert.deepStrictEqual(tp(f, "ADBE Anchor Point").value, [200, 250, 0]);
  assert.deepStrictEqual(tp(f, "ADBE Position").value, [540, 675, 0]);
});

test("Ordenar: luz arriba, textos, fotos por número, fondo abajo", () => {
  const comp = makeComp({ names: ["[BACKGROUND]", "FOTO 02", "[Artista]", "FOTO 01", "LUZ", "[MAIN TEXT]", "Otra"] });
  const { call } = makeContext({ comp });
  assert.ok(call("tool_sort").ok);
  assert.deepStrictEqual(comp._list.map((l) => l.name), ["LUZ", "[MAIN TEXT]", "[Artista]", "Otra", "FOTO 01", "FOTO 02", "[BACKGROUND]"]);
});

test("Precomponer y nulo controlador", () => {
  const { comp, call } = flyer();
  comp._selected = ["FOTO 01", "FOTO 02"];
  const n = call("tool_null");
  assert.ok(n.ok, JSON.stringify(n.error));
  const nul = L(comp, "[FM] Control");
  assert.strictEqual(L(comp, "FOTO 01").parent, nul);
  assert.deepStrictEqual(tp(nul, "ADBE Position").value.slice(0, 2), [540, 625]);
  assert.strictEqual(nul.index, L(comp, "FOTO 01").index - 1);
  comp._selected = ["FOTO 01", "FOTO 02"];
  const p = call("tool_precompose");
  assert.strictEqual(p.data.summary, "Precompuesta: [FM] Precomp 2 capas");
});

test("Separar dimensiones: la animación sigue igual, ahora por eje", () => {
  const { comp, run, call } = flyer();
  run([{ type: "parallax", params: { depth: 60 } }, { type: "animate_in", target: "[Artista]", params: { preset: "slide", direction: "left", duration: 1 } }]);
  const a = L(comp, "[Artista]");
  const before = [2.3, 2.7, 4].map((t) => evalTransform(a, t).position);
  comp._selected = ["[Artista]"];
  assert.ok(call("tool_separate").ok);
  assert.ok(tp(a, "ADBE Position").dimensionsSeparated);
  assert.strictEqual(tp(a, "ADBE Position").expression, "");
  const after = [2.3, 2.7, 4].map((t) => evalTransform(a, t).position);
  before.forEach((p, i) => p.forEach((v, d) => near(after[i][d], v, 1e-6, `t${i} eje ${d}`)));
});

test("Quitar animaciones: sin controles ni expresiones del plugin", () => {
  const { comp, run, call } = flyer();
  run([{ type: "animate_in", target: "LUZ", params: { preset: "blur" } }, { type: "wiggle", target: "LUZ" }]);
  comp._selected = ["LUZ"];
  assert.ok(call("tool_remove").ok);
  const l = L(comp, "LUZ");
  assert.deepStrictEqual(fxNames(l), []);
  assert.ok(l._transform.children.every((p) => p.expression === ""));
});

/* ================= Expresiones: compatibles con los dos motores de AE ================= */

test("Todas las expresiones generadas usan sintaxis común (sin let/const/=>/`)", () => {
  const { comp, run } = flyer();
  run([
    { type: "parallax" }, { type: "animate_in", target: "@textos", params: { preset: "slide" } },
    { type: "animate_out", target: "@fotos", at: 6, params: { preset: "bounce" } }, { type: "wiggle", target: "LUZ" },
    { type: "camera_move", params: { move: "orbit_right" } }, { type: "camera_move", params: { move: "shake" } }, { type: "camera_cut" },
  ]);
  let count = 0;
  for (const l of comp._list) {
    const props = [...l._transform.children, ...l._effects.children.flatMap((e) => e.children)];
    if (l._options) props.push(...l._options.children);
    for (const p of props) {
      if (!p.expression) continue;
      count++;
      assert.ok(!/\blet\b|\bconst\b|=>|`/.test(p.expression), `${l.name} ${p.name}`);
      assert.ok(p.expression.startsWith("// [AEF]"), `${l.name} ${p.name} sin marca`);
      for (const t of [0, 2.5, 3.3, 8]) {   // que corra sin errores ni NaN (p. ej. restar arrays con "-")
        const v = evalProp(l, p, t);
        assert.ok([].concat(v).every(Number.isFinite), `${l.name} ${p.name} t=${t} → ${v}`);
      }
    }
  }
  assert.ok(count >= 20, "expresiones: " + count);
});

/* ================= Runner ================= */

let failed = 0;
for (const t of tests) {
  try { t.fn(); console.log("  \u2713 " + t.name); }
  catch (e) {
    failed++; console.log("  \u2717 " + t.name + "\n    " + (e.stack || e.message).split("\n").slice(0, 3).join("\n    "));
  }
}
console.log(`\n${tests.length - failed}/${tests.length} pruebas OK`);
process.exit(failed ? 1 : 0);
