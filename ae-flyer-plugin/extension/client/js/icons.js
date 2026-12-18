/* Iconos de trazo (24x24). Icons.svg("ia") devuelve el <svg> como texto. */
window.Icons = (function () {
  var P = {
    ia: "M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z",
    herramientas: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z",
    animar: "M7 4.5l12 7.5-12 7.5z M3 8h2 M2 12h3 M3 16h2",
    texto: "M5 7V5h14v2 M12 5v14 M9 19h6",
    parallax: "M12 3l9 4.5-9 4.5-9-4.5z M3 12l9 4.5 9-4.5 M3 16.5l9 4.5 9-4.5",
    camara: "M3 7h12v10H3z M15 10.5l6-3.5v10l-6-3.5",
    transiciones: "M4 8h12l-3-3 M20 16H8l3 3",
    curvas: "M4 20C9 20 8 4 20 4 M4 20l5-9 M20 4l-5 9 M9 11a1 1 0 1 0 0 .01 M15 13a1 1 0 1 0 0 .01",
    assets: "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z",
    paths: "M3 17c3-6 6 2 9-4s5-6 9-3 M3 17a1.5 1.5 0 1 0 0 .01 M21 10a1.5 1.5 0 1 0 0 .01",
    sonidos: "M4 9h4l5-4v14l-5-4H4z M16.5 9a4 4 0 0 1 0 6 M19 6.5a7.5 7.5 0 0 1 0 11",
    soporte: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9.2a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7 M12 16.8v.2",
    ajustes: "M4 6h9 M17 6h3 M4 12h3 M11 12h9 M4 18h11 M19 18h1 M15 4v4 M9 10v4 M17 16v4",
    play: "M7 4.5l12 7.5-12 7.5z",
    refresh: "M20 11a8 8 0 1 0-2.3 5.7 M20 4v7h-7",
    undo: "M9 14L4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3",
    save: "M5 4h11l3 3v13H5z M8 4v5h7V4 M8 20v-6h8v6",
    book: "M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z M5 16a4 4 0 0 1 4-4h10",
    magic: "M5 19L15 9 M13 5l1-2 1 2 2 1-2 1-1 2-1-2-2-1z M18 12l.7-1.3L20 10l-1.3-.7L18 8l-.7 1.3L16 10l1.3.7z"
  };
  function svg(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (P[name] || "") + '"/></svg>';
  }
  return { svg: svg };
})();
