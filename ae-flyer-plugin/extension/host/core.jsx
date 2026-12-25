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
    VERSION: "0.3.1",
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
        AEF.callId = (AEF.callId || 0) + 1;   // invalida cachés de una llamada (roles)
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
                    file: e.fileName ? String(e.fileName).replace(/^.*[\\\/]/, "") : null,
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

    // Tildes por posici\u00F3n en dos cadenas. NO usar un objeto {letra: reemplazo}: en ExtendScript los
    // objetos responden a nombres de operador ("+", "-", "*"...) con funciones (sobrecarga de
    // operadores), y una capa llamada "RESERVA - 314..." romp\u00EDa todo.
    var ACC_FROM = "\u00C1\u00C9\u00CD\u00D3\u00DA\u00DC\u00D1\u00C0\u00C8\u00CC\u00D2\u00D9\u00C7";
    var ACC_TO = "AEIOUUNAEIOUC";

    // Busca una clave de texto libre (nombres de capa, valores de la IA) solo en las propias del objeto.
    AEF.own = function (obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); };

    // "  Dirección  " -> "DIRECCION"
    AEF.normalizeName = function (s) {
        var up = String(s).toUpperCase(), out = "", i, c, k;
        for (i = 0; i < up.length; i++) {
            c = up.charAt(i);
            k = ACC_FROM.indexOf(c);
            out += k >= 0 ? ACC_TO.charAt(k) : c;
        }
        return out.replace(/[_\-\[\]\(\)\{\}]+/g, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
    };

    /* ---------- Roles de capa del flyer ---------- */

    // Acepta los nombres del flujo (FONDO, FOTO 01...) y los habituales en PSD reales
    // (ingl\u00E9s, plurales, entre corchetes): "[BACKGROUND]", "[DATE AN DTIME]", "Logo Letras"...
    var ROLE_RULES = [
        { re: /^(FONDO|BACKGROUND|BACK GROUND|BG)\b/, role: "background" },
        { re: /^(ELEMENTOS?|ELEMENTS?|DECOS?|DECORACION|TEXTURAS?|TEXTURES?|BACK TEXT|TEXTO FONDO|GRAIN|GRANO|OVERLAYS?|PARTICULAS|PARTICLES|ADORNOS?|SHAPES?|FORMAS?)\b/, role: "elements" },
        { re: /^(FOTOS?|PHOTOS?|IMAGEN|IMAGENES|IMAGES?|MODELOS?|MODELS?|PERSONAS?|PEOPLE|PERSON|CUTOUT|RECORTES?)\s*\d*\b/, role: "photo" },
        { re: /^(NOMBRE ARTISTA|ARTISTAS?|ARTISTS?|DJS?|INVITADOS?|GUESTS?)\b/, role: "artist" },
        { re: /^(FECHAS?|DATES?|HORA|HORARIO|DIA)\b/, role: "date" },
        { re: /^(DIRECCION|LOCATION|LUGAR|ADDRESS|UBICACION|SEDE|VENUE)\b/, role: "address" },
        { re: /^(LUZ|LUCES|LIGHTS?|GLOWS?|BRILLOS?|DESTELLOS?|FLARES?|RAYOS?|BOKEH)\b/, role: "light" },
        { re: /^(TITULO|TITLE|MAIN TEXT|TEXTO PRINCIPAL|HEADLINE)\b/, role: "title" },
        { re: /^LOGOS?\b/, role: "logo" },
        { re: /^(RESERVAS?|PRECIOS?|PRICE|INFO|CONTACTO|TELEFONO|HEADER|ENCABEZADO|FOOTER|PIE|BODY|COPY|TEXTOS?|TEXTS?|LINE UP|LINEUP|NOMBRES)\b/, role: "info" }
    ];

    // Si la primera palabra no dice nada, se busca la palabra clave en cualquier parte ("Alex foto").
    var ROLE_RULES_ANY = [];
    (function () {
        for (var i = 0; i < ROLE_RULES.length; i++) {
            ROLE_RULES_ANY.push({ re: new RegExp("(^|\\s)" + ROLE_RULES[i].re.source.substr(1)), role: ROLE_RULES[i].role });
        }
    }());

    AEF.detectRole = function (layerName) {
        var n = AEF.normalizeName(layerName), i;
        for (i = 0; i < ROLE_RULES.length; i++) {
            if (ROLE_RULES[i].re.test(n)) { return ROLE_RULES[i].role; }
        }
        for (i = 0; i < ROLE_RULES_ANY.length; i++) {
            if (ROLE_RULES_ANY[i].re.test(n)) { return ROLE_RULES_ANY[i].role; }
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

    // Capas que el plugin crea (rig y c\u00E1mara): nunca se animan como contenido.
    AEF.isOwnLayer = function (layer) {
        return layer.name === AEF.rigName() || layer.name === AEF.cameraName();
    };

    // Capas "de contenido" para @todas: con imagen, sin c\u00E1maras, luces, nulos, ajuste ni gu\u00EDas.
    AEF.isContentLayer = function (layer) {
        if (AEF.isOwnLayer(layer)) { return false; }
        if (layer instanceof CameraLayer || layer instanceof LightLayer) { return false; }
        if (layer.nullLayer || layer.adjustmentLayer || layer.guideLayer) { return false; }
        if (layer.hasVideo === false) { return false; }
        if (onlyAdjustments(layer)) { return false; }
        return true;
    };

    // Precomp que solo tiene capas de ajuste (t\u00EDpico de grupos "Adjustments" de un PSD): no es contenido.
    function onlyAdjustments(layer) {
        var src = layer.source, i, l, n = 0;
        if (!src || !(src instanceof CompItem) || !src.numLayers) { return false; }
        for (i = 1; i <= src.numLayers; i++) {
            l = src.layer(i);
            if (!l.enabled || l.guideLayer) { continue; }
            if (!l.adjustmentLayer) { return false; }
            n++;
        }
        return n > 0;
    }

    function selectorRoles(sel) {
        var map = DSL.ROLE_SELECTORS;
        return Object.prototype.hasOwnProperty.call(map, sel) ? map[sel] : null;
    }

    function inList(list, v) {
        for (var i = 0; i < list.length; i++) { if (list[i] === v) { return true; } }
        return false;
    }

    /*
     * targets: undefined / [] => capas seleccionadas.
     *          [ "FECHA", "FOTO*", 3, "@fotos", "@textos", "@todas", "@seleccion" ]
     *          por nombre (sin tildes ni may\u00FAsculas), comod\u00EDn, \u00EDndice (1 = arriba) o rol.
     * Devuelve las capas en orden de la l\u00EDnea de tiempo, sin duplicados.
     */
    AEF.resolveLayers = function (comp, targets) {
        var result = [], seen = {}, missing = [], i, j, t, found, layer, norm, roles, sel;

        function add(l) {
            if (!seen[l.index]) { seen[l.index] = true; result.push(l); }
        }
        function addSelection() {
            var s = comp.selectedLayers, k;
            if (!s || !s.length) { AEF.fail("NO_SELECTION"); }
            for (k = 0; k < s.length; k++) { add(s[k]); }
        }

        if (!targets || !targets.length) {
            addSelection();
        } else {
            for (i = 0; i < targets.length; i++) {
                t = targets[i];
                found = false;
                if (typeof t === "number") {
                    if (t >= 1 && t <= comp.numLayers) { add(comp.layer(t)); found = true; }
                } else if (String(t).charAt(0) === "@") {
                    roles = selectorRoles(String(t).toLowerCase());
                    if (roles === "selected") { addSelection(); found = true; }
                    else if (roles) {
                        for (j = 1; j <= comp.numLayers; j++) {
                            layer = comp.layer(j);
                            if (!AEF.isContentLayer(layer)) { continue; }
                            if (roles === "all" || inList(roles, AEF.layerRole(layer).role)) { add(layer); found = true; }
                        }
                    }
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

    AEF.findLayer = function (comp, name) {
        for (var i = 1; i <= comp.numLayers; i++) {
            if (comp.layer(i).name === name) { return comp.layer(i); }
        }
        return null;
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

    function ensureNamed(layer, matchName, name) {
        var fx = AEF.findEffect(layer, name);
        if (!fx) {
            fx = effectsOf(layer).addProperty(matchName);
            fx.name = name;
        }
        return fx;
    }

    AEF.ensureAngle = function (layer, name, deg) {
        ensureNamed(layer, "ADBE Angle Control", name).property(1).setValue(deg);
        return name;
    };

    AEF.ensureCheckbox = function (layer, name, on) {
        ensureNamed(layer, "ADBE Checkbox Control", name).property(1).setValue(on ? 1 : 0);
        return name;
    };

    // Efecto real (no control) con nombre propio, p. ej. Desenfoque gaussiano "[FM] Desenfoque".
    AEF.ensureEffect = function (layer, matchName, name) {
        ensureNamed(layer, matchName, name);
        return name;
    };

    /*
     * Men\u00FA desplegable (Dropdown Menu Control) con las opciones dadas; index empieza en 1.
     * setPropertyParameters invalida la referencia y resetea el nombre (bug conocido de AE),
     * por eso se recupera el efecto desde la propiedad devuelta y se renombra despu\u00E9s.
     * Si algo falla, cae a un Slider con el mismo nombre: la expresi\u00F3n lee igual effect(n)(1).
     */
    AEF.ensureDropdown = function (layer, name, items, index) {
        var fx = AEF.findEffect(layer, name), created, p;
        if (!fx) {
            try {
                created = effectsOf(layer).addProperty("ADBE Dropdown Control");
                p = created.property(1).setPropertyParameters(items);
                fx = p.propertyGroup(1);
                fx.name = name;
            } catch (e) {
                try { if (created) { created.remove(); } } catch (e2) { /* ya inv\u00E1lido */ }
                fx = AEF.findEffect(layer, name);
                if (!fx) {
                    fx = effectsOf(layer).addProperty("ADBE Slider Control");
                    fx.name = name;
                }
            }
        }
        fx.property(1).setValue(index);
        return name;
    };

    // Borra los efectos cuyo nombre empieza con el texto dado (p. ej. "[FM] Entrada: ").
    AEF.removeEffectsStartingWith = function (layer, start) {
        var fx = effectsOf(layer), i, removed = 0;
        if (!fx) { return 0; }
        for (i = fx.numProperties; i >= 1; i--) {
            if (fx.property(i).name.indexOf(start) === 0) { fx.property(i).remove(); removed++; }
        }
        return removed;
    };

    AEF.transformProp = function (layer, matchName) {
        var tr = layer.property("ADBE Transform Group");
        return tr ? tr.property(matchName) : null;
    };

    /* ---------- Expresiones generadas ---------- */

    AEF.EXPR_MARK = "// [AEF]";

    // Nuestras expresiones empiezan con la marca; las del Pop de la Fase 1 tambi\u00E9n cuentan como nuestras.
    AEF.isOwnExpression = function (text) {
        return text.indexOf(AEF.EXPR_MARK) === 0 || /^\/\/ \[[A-Za-z0-9]+\] Pop/.test(text);
    };

    /*
     * Escribe (o limpia, si code es "") la expresi\u00F3n de una propiedad.
     * Nunca pisa una expresi\u00F3n escrita por el usuario: la deja y avisa.
     */
    AEF.writeExpression = function (prop, code, layerName, warnings) {
        if (!prop) { return false; }
        var current = prop.expression || "";
        if (current !== "" && !AEF.isOwnExpression(current)) {
            if (code !== "") { warnings.push({ layer: layerName, code: "EXPRESSION_CONFLICT", property: prop.name }); }
            return false;
        }
        if (current === code && (code === "" || prop.expressionEnabled)) { return true; }
        // AE evalúa la expresión al escribirla y lanza un error si falla. No dejamos que una
        // expresión rota tumbe toda la acción: se avisa con capa, propiedad y mensaje de AE, y la
        // expresión queda escrita pero desactivada (en AE se ve la línea exacta del error).
        try {
            prop.expression = code;
        } catch (e) {
            warnings.push({ layer: layerName, code: "EXPRESSION_ERROR", property: prop.name, message: String(e.message || e) });
            return false;
        }
        if (code !== "" && prop.expressionError) {
            warnings.push({ layer: layerName, code: "EXPRESSION_ERROR", property: prop.name, message: String(prop.expressionError) });
            return false;
        }
        return true;
    };

    /*
     * Rectángulo del contenido real de una capa, en su propio espacio.
     * Para una precomp, sourceRectAtTime da el tamaño de toda la precomp (en flyers de PSD casi
     * siempre el lienzo completo). Aquí se mide la unión de las capas visibles de adentro.
     */
    function rectCorners(r) {
        return [[r.left, r.top], [r.left + r.width, r.top], [r.left + r.width, r.top + r.height], [r.left, r.top + r.height]];
    }

    function vec2(layer, matchName, sepPrefix) {
        var pr = AEF.transformProp(layer, matchName), v;
        if (!pr) { return null; }
        if (sepPrefix && pr.dimensionsSeparated) {
            return [AEF.transformProp(layer, sepPrefix + "_0").value, AEF.transformProp(layer, sepPrefix + "_1").value];
        }
        v = pr.value;
        return typeof v === "number" ? [v, v] : [v[0], v[1]];
    }

    // Punto en el espacio de la capa -> espacio de su composición (2D, con padres, sin 3D).
    AEF.toCompSpace = toCompSpace;
    function toCompSpace(layer, pt) {
        var l = layer, x = pt[0], y = pt[1], a, p, s, rz, rad, dx, dy, guard = 0;
        while (l && guard++ < 20) {
            a = vec2(l, "ADBE Anchor Point") || [0, 0];
            p = vec2(l, "ADBE Position", "ADBE Position") || [0, 0];
            s = vec2(l, "ADBE Scale") || [100, 100];
            rz = AEF.transformProp(l, "ADBE Rotate Z");
            rad = (rz ? rz.value : 0) * Math.PI / 180;
            dx = (x - a[0]) * s[0] / 100;
            dy = (y - a[1]) * s[1] / 100;
            x = p[0] + dx * Math.cos(rad) - dy * Math.sin(rad);
            y = p[1] + dx * Math.sin(rad) + dy * Math.cos(rad);
            l = l.parent;
        }
        return [x, y];
    }

    function isVisibleContent(l) {
        if (!l.enabled || l.guideLayer || l.adjustmentLayer || l.nullLayer || !l.hasVideo) { return false; }
        if (l instanceof CameraLayer || l instanceof LightLayer) { return false; }
        var op = AEF.transformProp(l, "ADBE Opacity");
        if (op && op.value === 0 && op.numKeys === 0 && !op.expressionEnabled) { return false; }
        return true;
    }

    AEF.contentRect = function (layer, t, depth) {
        var r = layer.sourceRectAtTime(t, false);
        depth = depth || 0;
        if (depth > 3 || !layer.source || !(layer.source instanceof CompItem)) { return r; }
        var comp = layer.source, tt = t - layer.startTime, i, l, rr, cs, j, pt;
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        try {
            for (i = 1; i <= comp.numLayers; i++) {
                l = comp.layer(i);
                if (!isVisibleContent(l)) { continue; }
                rr = AEF.contentRect(l, Math.min(Math.max(tt, l.inPoint), l.outPoint), depth + 1);
                if (!rr || rr.width <= 0 || rr.height <= 0) { continue; }
                cs = rectCorners(rr);
                for (j = 0; j < 4; j++) {
                    pt = toCompSpace(l, cs[j]);
                    if (pt[0] < minX) { minX = pt[0]; } if (pt[0] > maxX) { maxX = pt[0]; }
                    if (pt[1] < minY) { minY = pt[1]; } if (pt[1] > maxY) { maxY = pt[1]; }
                }
            }
        } catch (e) { return r; }
        // Lo que queda fuera del lienzo de la precomp no se ve.
        minX = Math.max(minX, 0); minY = Math.max(minY, 0);
        maxX = Math.min(maxX, comp.width); maxY = Math.min(maxY, comp.height);
        if (!(maxX > minX && maxY > minY)) { return r; }
        return { left: minX, top: minY, width: maxX - minX, height: maxY - minY };
    };

    /*
     * Metadatos del plugin en el comentario de la capa: "<texto del usuario> AEF{json}".
     * El texto del usuario se conserva.
     */
    AEF.getMeta = function (layer) {
        var m = /AEF(\{[\s\S]*\})\s*$/.exec(layer.comment || "");
        if (!m) { return {}; }
        try { return JSON.parse(m[1]) || {}; } catch (e) { return {}; }
    };

    AEF.setMeta = function (layer, meta) {
        var base = String(layer.comment || "").replace(/\s*AEF\{[\s\S]*\}\s*$/, ""), k, empty = true;
        for (k in meta) { if (AEF.own(meta, k) && meta[k] !== null && typeof meta[k] !== "undefined") { empty = false; } }
        layer.comment = empty ? base : (base ? base + " " : "") + "AEF" + JSON.aefStringify(meta);
    };

    // Nombres de las capas que crea el plugin.
    AEF.rigName = function () { return "[" + AEF.config.prefix + "] Rig c\u00E1mara"; };
    AEF.cameraName = function () { return "[" + AEF.config.prefix + "] C\u00E1mara"; };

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
