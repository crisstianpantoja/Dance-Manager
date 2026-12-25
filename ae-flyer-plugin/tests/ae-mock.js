/*
 * After Effects simulado para probar el motor fuera de AE.
 * - Modelo de objetos mínimo: proyecto, composición, capas, transformaciones, efectos, cámara.
 * - Entorno ES3 estricto: se borran forEach/map/indexOf/Object.keys/JSON... dentro del contexto,
 *   igual que en ExtendScript, para detectar código que no correría en AE.
 * - Evaluador de expresiones: ejecuta las expresiones generadas con un runtime parecido al de AE
 *   (effect, thisComp, thisLayer, wiggle determinista, mul, toWorld, sourceRectAtTime).
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const EXT = path.join(__dirname, "..", "extension");
const HOST = path.join(EXT, "host");

/* ---------- Propiedades y efectos ---------- */

class Prop {
  constructor(name, matchName, value, parent) {
    this.name = name; this.matchName = matchName; this.value = value;
    this.expression = ""; this.numKeys = 0; this._parent = parent; this.expressionError = "";
  }
  get expressionEnabled() { return this.expression !== ""; }
  // Los arrays que llegan del contexto ES3 son de otro realm: se copian a arrays normales.
  setValue(v) { this.value = Array.isArray(v) ? Array.from(v) : v; }
  propertyGroup() { return this._parent; }
}

class Group {
  constructor(name, matchName, owner) { this.name = name; this.matchName = matchName; this.children = []; this._owner = owner; }
  get numProperties() { return this.children.length; }
  property(k) {
    if (typeof k === "number") return this.children[k - 1] || null;
    return this.children.find((c) => c.matchName === k || c.name === k) || null;
  }
  add(p) { p._parent = this; this.children.push(p); return p; }
}

const EFFECTS = {
  "ADBE Slider Control": ["Slider Control", () => [["Slider", 0]]],
  "ADBE Angle Control": ["Angle Control", () => [["Angle", 0]]],
  "ADBE Checkbox Control": ["Checkbox Control", () => [["Checkbox", 0]]],
  "ADBE Dropdown Control": ["Dropdown Menu Control", () => [["Menu", 1]]],
  "ADBE Gaussian Blur 2": ["Gaussian Blur", () => [["Blurriness", 0], ["Blur Dimensions", 1], ["Repeat Edge Pixels", 0]]],
};

class Effect extends Group {
  constructor(matchName, parade) {
    const def = EFFECTS[matchName];
    super(def[0], matchName, parade._owner);
    this._parade = parade;
    def[1]().forEach(([n, v], i) => this.add(new Prop(n, matchName + "-000" + (i + 1), v)));
    const menu = this.children[0];
    if (matchName === "ADBE Dropdown Control") {
      const eff = this;
      menu.setPropertyParameters = function (items) {
        if (!items.length) throw new Error("items vacíos");
        eff.items = Array.from(items);
        eff.name = "Dropdown Menu Control";   // bug real de AE: el nombre se resetea
        return menu;
      };
    }
  }
  remove() { const a = this._parade.children; a.splice(a.indexOf(this), 1); }
}

class Parade extends Group {
  constructor(owner) { super("Effects", "ADBE Effect Parade", owner); }
  addProperty(matchName) {
    if (!EFFECTS[matchName]) throw new Error("mock: efecto no soportado " + matchName);
    const fx = new Effect(matchName, this);
    this.children.push(fx);
    return fx;
  }
}

/* ---------- Capas ---------- */

const BlendingMode = { NORMAL: 5212, SCREEN: 5220, ADD: 5221, OVERLAY: 5228, MULTIPLY: 5216, SOFT_LIGHT: 5229 };
let compIds = 1;

class CompItem {}
class AVLayer {
  constructor(comp, name, opts = {}) {
    this.containingComp = comp; this.name = name;
    this.startTime = 0; this.inPoint = 0; this.outPoint = comp.duration;
    this.threeDLayer = false; this.nullLayer = !!opts.nullLayer; this.adjustmentLayer = false; this.guideLayer = false;
    this.hasVideo = true; this.enabled = true; this.locked = false; this._parent = null; this.comment = "";
    this.rect = opts.rect || { left: 0, top: 0, width: 400, height: 300 };
    this.source = opts.source || null;   // CompItem si es una precomp
    this.blendingMode = opts.blend || BlendingMode.NORMAL;
    const t = new Group("Transform", "ADBE Transform Group", this);
    const pos = opts.position || [comp.width / 2, comp.height / 2];
    t.add(new Prop("Anchor Point", "ADBE Anchor Point", [this.rect.left + this.rect.width / 2, this.rect.top + this.rect.height / 2, 0]));
    const P = t.add(new Prop("Position", "ADBE Position", [pos[0], pos[1], 0]));
    P.dimensionsSeparated = false;
    t.add(new Prop("X Position", "ADBE Position_0", pos[0]));
    t.add(new Prop("Y Position", "ADBE Position_1", pos[1]));
    t.add(new Prop("Z Position", "ADBE Position_2", 0));
    t.add(new Prop("Scale", "ADBE Scale", [100, 100, 100]));
    t.add(new Prop("Opacity", "ADBE Opacity", 100));
    t.add(new Prop("Y Rotation", "ADBE Rotate Y", 0));
    t.add(new Prop("Z Rotation", "ADBE Rotate Z", 0));
    this._transform = t;
    this._effects = new Parade(this);
  }
  get index() { return this.containingComp._list.indexOf(this) + 1; }
  get parent() { return this._parent; }
  // Como AE: al emparentar se compensa para no mover la capa (aquí sin rotación ni escala).
  set parent(p) {
    const P = this._transform.property("ADBE Position");
    const world = (l) => { let v = l._transform.property("ADBE Position").value.slice(); for (let q = l._parent; q; q = q._parent) { const pv = q._transform.property("ADBE Position").value; v = v.map((x, i) => x + (pv[i] || 0)); } return v; };
    const w = world(this);
    const pw = p ? world(p) : [0, 0, 0];
    P.value = w.map((x, i) => x - (pw[i] || 0));
    this._parent = p;
  }
  property(k) {
    if (k === "ADBE Transform Group") return this._transform;
    if (k === "ADBE Effect Parade") return this._effects;
    return null;
  }
  sourceRectAtTime() { return Object.assign({}, this.rect); }
  moveToBeginning() { this._move(0); }
  moveToEnd() { this._move(this.containingComp._list.length - 1); }
  moveBefore(other) { const l = this.containingComp._list; l.splice(l.indexOf(this), 1); l.splice(l.indexOf(other), 0, this); }
  _move(i) { const l = this.containingComp._list; l.splice(l.indexOf(this), 1); l.splice(i, 0, this); }
  remove() { const l = this.containingComp._list; l.splice(l.indexOf(this), 1); }
}
class CameraLayer extends AVLayer {
  constructor(comp, name) {
    super(comp, name);
    this.autoOrient = "TWO_NODE";
    this._transform.children = this._transform.children.filter((p) => !["ADBE Scale", "ADBE Opacity", "ADBE Anchor Point"].includes(p.matchName));
    const opts = new Group("Camera Options", "ADBE Camera Options Group", this);
    opts.add(new Prop("Zoom", "ADBE Camera Zoom", comp.width * 50 / 36));
    this._options = opts;
    this.threeDLayer = true;
  }
  property(k) { return k === "ADBE Camera Options Group" ? this._options : super.property(k); }
}
class LightLayer extends AVLayer {}
class TextLayer extends AVLayer {}
class ShapeLayer extends AVLayer {}

/* ---------- Composición ---------- */

function makeComp({ names, width = 1080, height = 1350, duration = 15, time = 2 } = {}) {
  const comp = Object.assign(new CompItem(), {
    id: compIds++, name: "Flyer", width, height, frameRate: 30, frameDuration: 1 / 30, duration, time,
    workAreaStart: 3, workAreaDuration: 4, _list: [], _selected: [],
  });
  Object.defineProperty(comp, "numLayers", { get() { return comp._list.length; } });
  comp.layer = (i) => comp._list[i - 1];
  Object.defineProperty(comp, "selectedLayers", { get() { return comp._selected.map((n) => comp._list.find((l) => l.name === n)).filter(Boolean); } });
  comp.layers = {
    addNull(dur) { const l = new AVLayer(comp, "Null 1", { nullLayer: true, rect: { left: 0, top: 0, width: 100, height: 100 } }); l.outPoint = dur; comp._list.unshift(l); return l; },
    addCamera(name, center) {
      const c = new CameraLayer(comp, name);
      const z = c._options.property("ADBE Camera Zoom").value;
      c._transform.property("ADBE Position").setValue([center[0], center[1], -z]);
      comp._list.unshift(c);
      return c;
    },
    precompose(indices, name) {
      const sorted = Array.from(indices).sort((a, b) => a - b);
      const moved = sorted.map((i) => comp._list[i - 1]);
      moved.forEach((l) => l.remove());
      const pre = Object.assign(new CompItem(), { name });
      const layer = new AVLayer(comp, name);
      comp._list.splice(sorted[0] - 1, 0, layer);
      return pre;
    },
  };
  (names || []).forEach((spec) => {
    const [n, Kind, opts] = Array.isArray(spec) ? spec : [spec, AVLayer, {}];
    if (Kind === CameraLayer) comp._list.push(new CameraLayer(comp, n));
    else comp._list.push(new Kind(comp, n, opts || {}));
  });
  return comp;
}

/* ---------- Contexto ExtendScript (ES3 estricto) ---------- */

const ES5_REMOVALS = `
  delete Array.prototype.forEach; delete Array.prototype.map; delete Array.prototype.filter;
  delete Array.prototype.indexOf; delete Array.prototype.lastIndexOf; delete Array.prototype.reduce;
  delete Array.prototype.some; delete Array.prototype.every; delete Array.prototype.find; delete Array.prototype.includes;
  delete Object.keys; delete Object.create; delete Array.isArray;
  delete String.prototype.trim; delete Function.prototype.bind; delete Date.now;
  JSON = undefined;
  // ExtendScript: los objetos responden a nombres de operador con funciones (sobrecarga de operadores).
  // obj["-"], obj["+"]... no son undefined. Aquí, además, usarlas en una operación truena como en AE.
  (function () {
    var ops = ["+", "-", "*", "/", "%", "<", "<=", "==", "===", "~", "&", "|", "^", "<<", ">>", ">>>"];
    for (var i = 0; i < ops.length; i++) {
      (function (op) {
        var fn = function () { return this; };
        fn.valueOf = fn.toString = function () { throw new Error("Object of type Function found where a Number, Array, or Property is needed"); };
        Object.defineProperty(Object.prototype, op, { value: fn, enumerable: false, configurable: true, writable: true });
      }(ops[i]));
    }
  }());
  delete Object.defineProperty;
`;

function makeContext({ comp, withComp = true, strict = true } = {}) {
  comp = comp || makeComp();
  const undo = [];
  const ctx = {
    app: {
      version: "27.0.0",
      project: { activeItem: withComp ? comp : null, file: null, expressionEngine: "javascript-1.0" },
      beginUndoGroup: (n) => undo.push("begin:" + n),
      endUndoGroup: () => undo.push("end"),
    },
    CompItem, AVLayer, CameraLayer, LightLayer, TextLayer, ShapeLayer,
    AutoOrientType: { NO_AUTO_ORIENT: "NO_AUTO_ORIENT" },
    BlendingMode,
    File: function (p) {
      const fsName = path.resolve(p);
      return { fsName, get parent() { return new ctx.File(path.dirname(fsName)); } };
    },
  };
  ctx.$ = {
    os: "mock", global: ctx, fileName: path.join(HOST, "index.jsx"),
    evalFile(f) { vm.runInContext(fs.readFileSync(f.fsName, "utf8"), ctx, { filename: f.fsName }); },
  };
  vm.createContext(ctx);
  if (strict) vm.runInContext(ES5_REMOVALS, ctx);
  vm.runInContext(fs.readFileSync(path.join(HOST, "index.jsx"), "utf8"), ctx, { filename: "index.jsx" });
  const call = (action, args) => {
    const out = ctx.AEF.call(action, JSON.stringify(args || {}));
    if (!/^[\x20-\x7e]*$/.test(out)) throw new Error("La respuesta del host no es ASCII puro");
    return JSON.parse(out);
  };
  const run = (actions) => call("run_program", { program: { version: 1, actions } });
  return { ctx, comp, undo, call, run };
}

/* ---------- Evaluador de expresiones ---------- */

function fxValue(layer, name) {
  const fx = layer._effects.children.find((e) => e.name === name);
  if (!fx) throw new Error(`expresión: no existe el efecto "${name}" en ${layer.name}`);
  return fx.children[0].value;
}

const tp = (l, m) => l._transform.property(m);

// Valor de una propiedad en el tiempo t (aplicando su expresión si tiene).
function evalProp(layer, prop, t) {
  if (!prop.expression) return prop.value;
  const comp = layer.containingComp;
  const sandbox = {
    Math, time: t, value: Array.isArray(prop.value) ? prop.value.slice() : prop.value,
    thisLayer: { startTime: layer.startTime },
    thisComp: { width: comp.width, height: comp.height, layer: (n) => layerProxy(comp, n, t) },
    effect: (n) => () => fxValue(layer, n),
    mul: (v, k) => v.map((x) => x * k),
    add: (a, b) => a.map((x, i) => x + (b[i] || 0)),
    sub: (a, b) => a.map((x, i) => x - (b[i] || 0)),
    // Ruido determinista: suficiente para comprobar que el wiggle se suma y se apaga.
    wiggle(f, a) {
      const v = sandbox.value;
      const n = (d) => a * Math.sin(t * f * 6.283 + d * 1.7);
      return Array.isArray(v) ? v.map((x, d) => x + n(d)) : v + n(0);
    },
  };
  const r = vm.runInNewContext(prop.expression, sandbox);
  return Array.isArray(r) ? Array.from(r) : r;
}

function evalTransform(layer, t) {
  const P = tp(layer, "ADBE Position");
  let pos;
  if (P.dimensionsSeparated) {
    pos = [0, 1, 2].map((i) => evalProp(layer, tp(layer, "ADBE Position_" + i), t));
  } else {
    pos = evalProp(layer, P, t);
  }
  const S = tp(layer, "ADBE Scale");
  const O = tp(layer, "ADBE Opacity");
  return {
    position: pos,
    scale: S ? evalProp(layer, S, t) : null,
    opacity: O ? evalProp(layer, O, t) : null,
    anchor: tp(layer, "ADBE Anchor Point") ? tp(layer, "ADBE Anchor Point").value : [0, 0, 0],
  };
}

function layerProxy(comp, name, t) {
  const L = comp._list.find((l) => l.name === name);
  if (!L) throw new Error(`expresión: no existe la capa "${name}"`);
  const tr = () => evalTransform(L, t);
  return {
    startTime: L.startTime,
    effect: (n) => () => fxValue(L, n),
    get scale() { return tr().scale; },
    sourceRectAtTime: () => L.sourceRectAtTime(),
    // Sin rotación ni padre: mundo = posición + (punto - ancla) * escala.
    toWorld(pt) {
      const x = tr();
      const z = L.threeDLayer ? (x.position[2] || 0) : 0;
      return [x.position[0] + (pt[0] - x.anchor[0]) * x.scale[0] / 100, x.position[1] + (pt[1] - x.anchor[1]) * x.scale[1] / 100, z];
    },
  };
}

// Proyección de la cámara del plugin (sin rotación): punto de mundo -> punto en pantalla y factor de escala.
function cameraView(comp, t) {
  const rig = comp._list.find((l) => / Rig c/.test(l.name));
  const cam = comp._list.find((l) => l instanceof CameraLayer && /\] C/.test(l.name));
  const r = evalProp(rig, tp(rig, "ADBE Position"), t);
  const c = evalProp(cam, tp(cam, "ADBE Position"), t);
  const zoom = evalProp(cam, cam._options.property("ADBE Camera Zoom"), t);
  const eye = [r[0] + c[0], r[1] + c[1], r[2] + c[2]];
  return {
    eye, zoom,
    project(world) {
      const k = zoom / (world[2] - eye[2]);
      return { x: comp.width / 2 + (world[0] - eye[0]) * k, y: comp.height / 2 + (world[1] - eye[1]) * k, k };
    },
  };
}

module.exports = { BlendingMode, makeComp, makeContext, evalProp, evalTransform, cameraView, layerProxy, AVLayer, CameraLayer, TextLayer, LightLayer, tp, EXT };
