/*
 * Identidad del producto en un solo lugar.
 * Cambia aquí nombre, prefijo de controles, color de acento y tipografía.
 * (El nombre del menú de AE está en CSXS/manifest.xml > <Menu>.)
 * Compatibilidad: sin optional chaining ni "??" (AE 2021 usa Chromium 74).
 */
window.APP_CONFIG = {
  name: "FlyerMotion",
  prefix: "FM",          // => controles "[FM] Pop: Intensidad". Solo letras/números, máx. 8.
  accent: "#FF2E7E",
  font: "Inter",
  version: "0.2.2",
  hostVersion: "0.2.2", // debe coincidir con AEF.VERSION en host/core.jsx
  language: "es"
};

(function applyBrand(cfg) {
  var hex = cfg.accent.replace("#", "");
  var r = parseInt(hex.substr(0, 2), 16), g = parseInt(hex.substr(2, 2), 16), b = parseInt(hex.substr(4, 2), 16);
  var root = document.documentElement.style;
  root.setProperty("--accent", cfg.accent);
  root.setProperty("--accent-soft", "rgba(" + r + "," + g + "," + b + ",0.16)");
  root.setProperty("--accent-line", "rgba(" + r + "," + g + "," + b + ",0.45)");
  root.setProperty("--font", '"' + cfg.font + '"');
  document.title = cfg.name;
})(window.APP_CONFIG);
