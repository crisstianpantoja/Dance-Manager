/*
 * Genera las plantillas PSD de plantillas/ (capas con los nombres que reconoce el plugin).
 * Uso (fuera del repo, en una carpeta temporal):
 *   npm install ag-psd @napi-rs/canvas
 *   node generar-plantillas-psd.js <carpeta de salida>
 */
const fs = require("fs");
const path = require("path");
const { createCanvas, GlobalFonts } = require("@napi-rs/canvas");
const { writePsdBuffer } = require("ag-psd");

const FONT_DIR = path.join(__dirname, "..", "extension", "client", "fonts");
GlobalFonts.registerFromPath(path.join(FONT_DIR, "Inter-Variable.woff2"), "Inter");
const OUT = process.argv[2];
const ACCENT = "#FF2E7E";

// Cada capa: nombre EXACTO (el plugin lo reconoce), caja en fracciones del lienzo, color, pista.
// Orden de arriba hacia abajo, igual que en Photoshop.
const LAYERS = [
  { name: "LUZ", box: [0.18, 0.30, 0.64, 0.50], kind: "glow", blend: "screen", hint: "Destello o luz sobre negro · modo Trama" },
  { name: "LOGO", box: [0.08, 0.06, 0.26, 0.10], color: "#8FD3FF", hint: "Logo del organizador (PNG)" },
  { name: "FECHA", box: [0.73, 0.06, 0.19, 0.16], color: "#FFD36E", hint: "Día · mes · hora" },
  { name: "NOMBRE ARTISTA", box: [0.15, 0.595, 0.70, 0.05], color: "#FF9F5A", hint: "Nombre del artista o DJ" },
  { name: "TITULO", box: [0.08, 0.655, 0.84, 0.15], color: ACCENT, hint: "Nombre del evento (texto grande)" },
  { name: "INFO", box: [0.17, 0.815, 0.66, 0.045], color: "#B9A6FF", hint: "Precio · reservas · teléfono" },
  { name: "DIRECCION", box: [0.17, 0.87, 0.66, 0.06], color: "#7BE0B0", hint: "Lugar y dirección" },
  { name: "ELEMENTOS", box: [0.0, 0.0, 1.0, 1.0], kind: "sparkles", hint: "" },
  { name: "FOTO 02", box: [0.62, 0.30, 0.30, 0.30], kind: "person", color: "#C9C9D6", hint: "Persona recortada" },
  { name: "FOTO 01", box: [0.24, 0.14, 0.52, 0.47], kind: "person", color: "#E6E6EE", hint: "Artista principal recortado (PNG, sin fondo)" },
  { name: "FONDO", box: [0, 0, 1, 1], kind: "background", hint: "Imagen o textura a sangre, más grande que el lienzo" },
];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function fit(ctx, text, weight, size, maxW) {
  let f = size;
  do { ctx.font = `${weight} ${f}px Inter`; f -= 2; } while (ctx.measureText(text).width > maxW && f > 12);
  return f + 2;
}

function label(ctx, w, h, name, hint, color, scale) {
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const big = fit(ctx, name, 800, Math.min(h * 0.42, 140 * scale), w * 0.86);
  const twoLines = hint && h > big * 2.1;
  ctx.fillStyle = color; ctx.font = `800 ${big}px Inter`;
  ctx.fillText(name, w / 2, twoLines ? h / 2 - big * 0.32 : h / 2);
  if (twoLines) {
    const small = fit(ctx, hint, 500, Math.max(18, big * 0.3), w * 0.9);
    ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.font = `500 ${small}px Inter`;
    ctx.fillText(hint, w / 2, h / 2 + big * 0.5);
  }
}

function drawLayer(L, W, H, scale) {
  const x = Math.round(L.box[0] * W), y = Math.round(L.box[1] * H);
  const w = Math.round(L.box[2] * W), h = Math.round(L.box[3] * H);
  const c = createCanvas(w, h), ctx = c.getContext("2d");
  const lw = Math.max(4, 6 * scale);
  if (L.kind === "background") {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.42, h * 0.75);
    g.addColorStop(0, "#3a1426"); g.addColorStop(0.55, "#170910"); g.addColorStop(1, "#060407");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.05)"; ctx.lineWidth = 2;
    for (let i = -h; i < w; i += 120 * scale) { ctx.beginPath(); ctx.moveTo(i, h); ctx.lineTo(i + h, 0); ctx.stroke(); }
    ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.font = `600 ${36 * scale}px Inter`; ctx.textAlign = "left";
    ctx.fillText("FONDO · " + L.hint, 0.08 * W, (H > W * 1.5 ? 0.84 : 0.965) * H);
  } else if (L.kind === "glow") {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.min(w, h) / 2);
    g.addColorStop(0, "rgba(255,170,60,0.95)"); g.addColorStop(0.35, "rgba(255,90,40,0.45)"); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  } else if (L.kind === "sparkles") {
    let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 26; i++) {
      const sx = rnd() * w, sy = rnd() * h * 0.9, s = (8 + rnd() * 26) * scale;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(rnd() * Math.PI);
      ctx.fillStyle = i % 3 ? "rgba(255,210,120,0.8)" : "rgba(255,46,126,0.8)";
      ctx.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? s * 0.28 : s; const a = k * Math.PI / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
  } else if (L.kind === "person") {
    ctx.fillStyle = L.color + "55";
    const cx = w / 2, hr = Math.min(w, h) * 0.17;
    ctx.beginPath(); ctx.arc(cx, h * 0.28, hr, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - w * 0.42, h); ctx.quadraticCurveTo(cx - w * 0.38, h * 0.5, cx, h * 0.5);
    ctx.quadraticCurveTo(cx + w * 0.38, h * 0.5, cx + w * 0.42, h); ctx.closePath(); ctx.fill();
    ctx.setLineDash([lw * 3, lw * 2]); ctx.strokeStyle = L.color; ctx.lineWidth = lw;
    rr(ctx, lw, lw, w - 2 * lw, h - 2 * lw, 24 * scale); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "rgba(0,0,0,0.55)"; rr(ctx, w * 0.06, h * 0.80, w * 0.88, h * 0.15, 16 * scale); ctx.fill();
    ctx.save(); ctx.translate(0, h * 0.80); label(ctx, w, h * 0.15, L.name, L.hint, "#fff", scale); ctx.restore();
  } else {
    ctx.fillStyle = L.color + "30"; rr(ctx, 0, 0, w, h, 20 * scale); ctx.fill();
    ctx.setLineDash([lw * 3, lw * 2]); ctx.strokeStyle = L.color; ctx.lineWidth = lw;
    rr(ctx, lw / 2, lw / 2, w - lw, h - lw, 20 * scale); ctx.stroke(); ctx.setLineDash([]);
    label(ctx, w, h, L.name, L.hint, L.color, scale);
  }
  return { x, y, w, h, canvas: c };
}

function build(W, H, file, vertical) {
  const scale = W / 2160;
  const layers = LAYERS.map((L) => {
    if (!vertical || L.box[3] === 1) { return L; }
    // 9:16: todo entre el 7% y el 79% del alto (arriba y abajo los tapa la interfaz de la app).
    return Object.assign({}, L, { box: [L.box[0], 0.07 + L.box[1] * 0.77, L.box[2], L.box[3] * 0.77] });
  });
  const drawn = layers.map((L) => ({ L, ...drawLayer(L, W, H, scale) }));
  // Imagen compuesta (vista previa del PSD).
  const comp = createCanvas(W, H), cx = comp.getContext("2d");
  [...drawn].reverse().forEach((d) => {
    cx.globalCompositeOperation = d.L.blend === "screen" ? "screen" : "source-over";
    cx.drawImage(d.canvas, d.x, d.y);
  });
  cx.globalCompositeOperation = "source-over";
  const id = (c) => c.getContext("2d").getImageData(0, 0, c.width, c.height);
  const psd = {
    width: W, height: H, imageData: id(comp),
    children: [...drawn].reverse().map((d) => ({
      name: d.L.name, left: d.x, top: d.y, right: d.x + d.w, bottom: d.y + d.h,
      blendMode: d.L.blend === "screen" ? "screen" : "normal", opacity: 1, imageData: id(d.canvas),
    })),
  };
  fs.writeFileSync(file, writePsdBuffer(psd, { generateThumbnail: false, compress: true }));
  fs.writeFileSync(file.replace(/\.psd$/, ".png"), comp.toBuffer("image/png"));
  console.log(file, (fs.statSync(file).size / 1e6).toFixed(1) + " MB");
}

fs.mkdirSync(OUT, { recursive: true });
build(2160, 2700, path.join(OUT, "FlyerMotion-plantilla-4x5-2160x2700.psd"));
build(2160, 3840, path.join(OUT, "FlyerMotion-plantilla-9x16-2160x3840.psd"), true);
