/*
 * Núcleo del lado ExtendScript (ES3).
 * - Registro de acciones y un único punto de entrada: AEF.call(nombre, argsJson)
 * - Respuesta siempre en JSON: { ok, data } o { ok:false, error:{ code, message, details } }
 * - Undo Group único por ejecución, composición activa, búsqueda de capas por nombre/índice
 * - Controles editables con prefijo (Expression Controls)
 *
 * Nota: los textos con tilde van como \uXXXX para no depender de la codificación del .jsx.
 */
$.global.AEF = {
    VERSION: "0.1.1",
    config: { prefix: "FM" },
    actions: {}
};

(function (AEF) {

    /* ---------- Registro y despacho ---------- */

    AEF.register = function (name, fn) { AEF.actions[name] = fn; };

    AEF.fail = function (code, details, message) {
        var e = new Error(message || code);
        e.aefCode = code;
        e.details = details || null;
        throw e;
    };

    AEF.call = function (name, argsJson) {
        var res, fn, args;
        try {
            fn = AEF.actions[name];
            if (typeof fn !== "function") { AEF.fail("UNKNOWN_ACTION", { action: name }); }
            args = argsJson ? JSON.parse(argsJson) : {};
            res = { ok: true, data: fn(args || {}) };
            if (typeof res.data === "undefined") { res.data = null; }
        } catch (e) {
            res = {
                ok: false,
                error: {
                    code: e.aefCode || "SCRIPT_ERROR",
                    message: String(e.message || e),
                    line: e.line || null,
                    details: e.details || null
                }
            };
        }
        return JSON.aefStringify(res);
    };

    /* ---------- Undo ---------- */

    // Toda acción que modifica el proyecto pasa por aquí: 1 ejecución = 1 Ctrl+Z.
    AEF.withUndo = function (label, fn) {
        app.beginUndoGroup("[" + AEF.config.prefix + "] " + label);
        try {
            return fn();
        } finally {
            app.endUndoGroup();
        }
    };

    /* ---------- Contexto ---------- */

    AEF.activeComp = function () {
        if (!app.project) { AEF.fail("NO_PROJECT"); }
        var item = app.project.activeItem;
        if (!item || !(item instanceof CompItem)) { AEF.fail("NO_COMP"); }
        return item;
    };

    /* ---------- Utilidades de texto ---------- */

    var ACCENTS = {
        "\u00C1": "A", "\u00C9": "E", "\u00CD": "I", "\u00D3": "O", "\u00DA": "U", "\u00DC": "U", "\u00D1": "N",
        "\u00C0": "A", "\u00C8": "E", "\u00CC": "I", "\u00D2": "O", "\u00D9": "U", "\u00C7": "C"
    };

    // "  Dirección  " -> "DIRECCION"
    AEF.normalizeName = function (s) {
        var up = String(s).toUpperCase(), out = "", i, c;
        for (i = 0; i < up.length; i++) {
            c = up.charAt(i);
            out += ACCENTS[c] || c;
        }
        return out.replace(/[_\-\[\]\(\)\{\}]+/g, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
    };

    /* ---------- Roles de capa del flyer ---------- */

    // Acepta los nombres del flujo (FONDO, FOTO 01...) y los habituales en PSD reales
    // (ingl\u00E9s, plurales, entre corchetes): "[BACKGROUND]", "[DATE AN DTIME]", "Logo Letras"...
    var ROLE_RULES = [
        { re: /^(FONDO|BACKGROUND|BACK GROUND|BG)\b/, role: "background" },
        { re: /^(FOTOS?|PHOTOS?)\s*\d*\b/, role: "photo" },
        { re: /^(NOMBRE ARTISTA|ARTISTAS?|ARTISTS?|DJ)\b/, role: "artist" },
        { re: /^(FECHAS?|DATES?|HORA|HORARIO)\b/, role: "date" },
        { re: /^(DIRECCION|LOCATION|LUGAR|ADDRESS|UBICACION|SEDE)\b/, role: "address" },
        { re: /^(ELEMENTOS?|ELEMENTS?|DECO)\b/, role: "elements" },
        { re: /^(LUZ|LUCES|LIGHTS?)\b/, role: "light" },
        { re: /^(TITULO|TITLE|MAIN TEXT|TEXTO PRINCIPAL)\b/, role: "title" },
        { re: /^LOGOS?\b/, role: "logo" },
        { re: /^(RESERVAS?|PRECIO|INFO|CONTACTO|TELEFONO)\b/, role: "info" }
    ];

    AEF.detectRole = function (layerName) {
        var n = AEF.normalizeName(layerName), i;
        for (i = 0; i < ROLE_RULES.length; i++) {
            if (ROLE_RULES[i].re.test(n)) { return ROLE_RULES[i].role; }
        }
        return null;
    };

    AEF.layerType = function (layer) {
        if (layer instanceof CameraLayer) { return "camera"; }
        if (layer instanceof LightLayer) { return "light"; }
        if (layer instanceof TextLayer) { return "text"; }
        if (layer instanceof ShapeLayer) { return "shape"; }
        if (layer.nullLayer) { return "null"; }
        if (layer.adjustmentLayer) { return "adjustment"; }
        return "av";
    };

    /* ---------- Resolver capas destino ---------- */

    function wildcardToRegExp(pattern) {
        var esc = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
        return new RegExp("^" + esc + "$");
    }

    function matchesName(normLayer, normTarget) {
        if (normTarget.indexOf("*") !== -1) { return wildcardToRegExp(normTarget).test(normLayer); }
        if (normLayer === normTarget) { return true; }
        // "FOTO" encuentra "FOTO 01", "FOTO 2"...: prefijo seguido de espacio o dígito.
        if (normLayer.indexOf(normTarget) === 0) {
            return /^[\s\d]/.test(normLayer.substr(normTarget.length));
        }
        return false;
    }

    /*
     * targets: undefined / [] => capas seleccionadas.
     *          [ "FECHA", "FOTO*", 3 ] => por nombre (sin tildes ni mayúsculas), comodín o índice (1 = arriba).
     * Devuelve las capas en orden de la línea de tiempo, sin duplicados.
     */
    AEF.resolveLayers = function (comp, targets) {
        var result = [], seen = {}, missing = [], i, j, t, found, layer, norm;

        function add(l) {
            if (!seen[l.index]) { seen[l.index] = true; result.push(l); }
        }

        if (!targets || !targets.length) {
            var sel = comp.selectedLayers;
            if (!sel || !sel.length) { AEF.fail("NO_SELECTION"); }
            for (i = 0; i < sel.length; i++) { add(sel[i]); }
        } else {
            for (i = 0; i < targets.length; i++) {
                t = targets[i];
                found = false;
                if (typeof t === "number") {
                    if (t >= 1 && t <= comp.numLayers) { add(comp.layer(t)); found = true; }
                } else {
                    norm = AEF.normalizeName(t);
                    for (j = 1; j <= comp.numLayers; j++) {
                        layer = comp.layer(j);
                        if (matchesName(AEF.normalizeName(layer.name), norm)) { add(layer); found = true; }
                    }
                }
                if (!found) { missing.push(t); }
            }
            if (missing.length) { AEF.fail("LAYER_NOT_FOUND", { missing: missing }); }
        }

        result.sort(function (a, b) { return a.index - b.index; });
        return result;
    };

    /* ---------- Controles editables [PREFIJO] ---------- */

    // "[FM] Pop: Intensidad"
    AEF.controlName = function (group, param) {
        return "[" + AEF.config.prefix + "] " + group + ": " + param;
    };

    function effectsOf(layer) { return layer.property("ADBE Effect Parade"); }

    AEF.findEffect = function (layer, name) {
        var fx = effectsOf(layer), i;
        if (!fx) { return null; }
        for (i = 1; i <= fx.numProperties; i++) {
            if (fx.property(i).name === name) { return fx.property(i); }
        }
        return null;
    };

    /*
     * Crea (o reutiliza) un Slider Control con ese nombre y le pone el valor.
     * OJO: añadir efectos invalida referencias a propiedades obtenidas antes;
     * por eso se crean todos los controles primero y luego se piden las propiedades.
     */
    AEF.ensureSlider = function (layer, name, value) {
        var fx = AEF.findEffect(layer, name);
        if (!fx) {
            fx = effectsOf(layer).addProperty("ADBE Slider Control");
            fx.name = name;
        }
        fx.property(1).setValue(value);
        return name;
    };

    AEF.transformProp = function (layer, matchName) {
        var tr = layer.property("ADBE Transform Group");
        return tr ? tr.property(matchName) : null;
    };

    // Valida y normaliza números que llegan del panel / IA.
    AEF.num = function (v, def, min, max) {
        var n = (typeof v === "number") ? v : parseFloat(v);
        if (isNaN(n)) { n = def; }
        if (typeof min === "number" && n < min) { n = min; }
        if (typeof max === "number" && n > max) { n = max; }
        return n;
    };

    /* ---------- Acciones base ---------- */

    AEF.register("init", function (args) {
        if (args && typeof args.prefix === "string" && /^[A-Za-z0-9]{1,8}$/.test(args.prefix)) {
            AEF.config.prefix = args.prefix;
        }
        return { version: AEF.VERSION, prefix: AEF.config.prefix };
    });

}($.global.AEF));
