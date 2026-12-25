/*
 * DSL de acciones: lista cerrada, parámetros tipados con valores por defecto,
 * destino por nombre / índice / rol. Un solo archivo para todos:
 *   - ExtendScript (host): valida antes de tocar el proyecto
 *   - Panel (client):      valida antes de enviar y describe acciones en "Resultado"
 *   - Backend (Fase 4):    valida la respuesta del LLM y genera el JSON Schema
 * Escrito en ES3 (sin forEach, map, Object.keys, JSON...) para que corra en ExtendScript.
 *
 * Programa:
 *   { "version": 1, "actions": [
 *       { "type": "animate_in", "target": ["@textos"], "at": 0, "params": { "preset": "slide", "direction": "up" } },
 *       { "type": "camera_cut", "target": ["@fotos"], "at": 1.5, "params": { "hold": 1.2 } } ] }
 *   - at: segundos desde el playhead (por defecto 0)
 *   - target: nombre ("FECHA"), comodín ("FOTO*"), índice (3) o rol ("@fotos"). Sin target = capas seleccionadas.
 */
var DSL = (function () {

    var MAX_ACTIONS = 40;

    function num(min, max, def, label) { return { type: "number", min: min, max: max, "default": def, label: label }; }
    function oneOf(values, def, label) { return { type: "enum", values: values, "default": def, label: label }; }
    function bool(def, label) { return { type: "bool", "default": def, label: label }; }
    function str(max, def, label) { return { type: "string", max: max, "default": def, label: label }; }

    var PRESETS = ["fade", "slide", "scale", "blur", "bounce"];
    var DIRS = ["up", "down", "left", "right"];

    /* target: "layers" => usa capas (sin target = selección); "none" => no usa capas.
       defaultTarget: rol que se usa si no viene target (en vez de la selección). */
    var ACTIONS = {
        animate_in: {
            phase: 2, label: "Entrada", target: "layers",
            params: {
                preset: oneOf(PRESETS, "fade", "Tipo"),
                direction: oneOf(DIRS, "up", "Direcci\u00F3n"),
                duration: num(0.05, 10, 0.6, "Duraci\u00F3n (s)"),
                intensity: num(0, 100, 40, "Intensidad (%)"),
                delay: num(0, 30, 0, "Retraso (s)"),
                stagger: num(0, 5, 0.08, "Stagger (s)")
            }
        },
        animate_out: {
            phase: 2, label: "Salida", target: "layers",
            params: {
                preset: oneOf(PRESETS, "fade", "Tipo"),
                direction: oneOf(DIRS, "up", "Direcci\u00F3n"),
                duration: num(0.05, 10, 0.5, "Duraci\u00F3n (s)"),
                intensity: num(0, 100, 40, "Intensidad (%)"),
                delay: num(0, 30, 0, "Retraso (s)"),
                stagger: num(0, 5, 0.05, "Stagger (s)")
            }
        },
        wiggle: {
            phase: 2, label: "Wiggle", target: "layers",
            params: {
                frequency: num(0.1, 30, 2, "Frecuencia (/s)"),
                amplitude: num(0, 500, 12, "Amplitud (px)"),
                duration: num(0, 600, 0, "Duraci\u00F3n (s, 0 = hasta el final)")
            }
        },
        parallax: {
            phase: 2, label: "Parallax", target: "layers", defaultTarget: "@todas",
            params: {
                depth: num(0, 200, 50, "Profundidad (% de la distancia de c\u00E1mara)"),
                margin: num(0, 100, 10, "Margen extra del fondo (%)")
            }
        },
        camera_move: {
            phase: 2, label: "C\u00E1mara", target: "none",
            params: {
                move: oneOf(["dolly_in", "dolly_out", "pan_left", "pan_right", "pan_up", "pan_down",
                    "zoom_in", "zoom_out", "orbit_left", "orbit_right", "shake"], "dolly_in", "Movimiento"),
                duration: num(0, 120, 3, "Duraci\u00F3n (s, 0 = hasta el final en shake)"),
                intensity: num(0, 100, 40, "Intensidad (%)"),
                frequency: num(0.1, 30, 2, "Frecuencia del shake (/s)")
            }
        },
        camera_cut: {
            phase: 2, label: "Cortes de c\u00E1mara", target: "layers", defaultTarget: "@fotos",
            params: {
                hold: num(0.2, 30, 1.5, "Duraci\u00F3n por plano (s)"),
                transition: num(0, 5, 0.35, "Transici\u00F3n (s, 0 = corte seco)"),
                zoom: num(0, 100, 60, "Acercamiento (%)"),
                return_wide: bool(true, "Volver al plano general")
            }
        },
        set_timing: {
            phase: 2, label: "Tiempos", target: "none",
            params: {
                duration: num(0, 3600, 0, "Duraci\u00F3n de la composici\u00F3n (s, 0 = no cambiar)"),
                fit_layers: bool(true, "Alargar capas hasta el final"),
                work_area: bool(true, "\u00C1rea de trabajo = toda la composici\u00F3n")
            }
        },

        /* Definidas para que el esquema est\u00E9 completo; se ejecutan en fases siguientes. */
        light_sweep: { phase: 3, label: "Light sweep", target: "layers",
            params: { duration: num(0.1, 10, 0.8, "Duraci\u00F3n (s)"), angle: num(-180, 180, 30, "\u00C1ngulo"), intensity: num(0, 100, 70, "Intensidad (%)") } },
        flash: { phase: 3, label: "Flash", target: "none",
            params: { duration: num(0.05, 2, 0.25, "Duraci\u00F3n (s)"), intensity: num(0, 100, 80, "Intensidad (%)") } },
        flicker: { phase: 3, label: "Flicker", target: "layers",
            params: { duration: num(0.1, 10, 0.8, "Duraci\u00F3n (s)"), frequency: num(1, 30, 12, "Frecuencia (/s)"), intensity: num(0, 100, 70, "Intensidad (%)") } },
        glow: { phase: 3, label: "Glow", target: "layers",
            params: { intensity: num(0, 100, 50, "Intensidad (%)"), radius: num(0, 500, 40, "Radio (px)") } },
        apply_transition: { phase: 3, label: "Transici\u00F3n", target: "layers",
            params: { name: str(60, "zoom_blur", "Nombre"), speed: oneOf(["suave", "normal", "rapida"], "normal", "Velocidad") } },
        apply_easing: { phase: 3, label: "Curva", target: "layers",
            params: { preset: oneOf(["ease_in", "ease_out", "ease_in_out", "linear"], "ease_in_out", "Curva"),
                influence_in: num(0.1, 100, 33, "Influencia entrada (%)"), influence_out: num(0.1, 100, 33, "Influencia salida (%)") } },
        text_animate: { phase: 6, label: "Texto", target: "layers",
            params: { style: oneOf(["typewriter", "wave", "flicker", "glow"], "typewriter", "Estilo"),
                by: oneOf(["letter", "word"], "letter", "Por"), duration: num(0.1, 20, 1.2, "Duraci\u00F3n (s)") } },
        add_overlay: { phase: 6, label: "Overlay", target: "none",
            params: { asset: str(120, "", "Asset"), blend: oneOf(["screen", "add", "overlay", "normal"], "screen", "Fusi\u00F3n") } },
        add_sfx: { phase: 6, label: "Sonido", target: "none",
            params: { sound: str(120, "whoosh", "Sonido"), volume: num(-48, 12, 0, "Volumen (dB)") } }
    };

    /* Sinónimos aceptados en enums (la IA o el usuario pueden escribir en español). */
    var ALIASES = {
        arriba: "up", abajo: "down", izquierda: "left", derecha: "right",
        desvanecer: "fade", fundido: "fade", deslizar: "slide", deslizamiento: "slide", escala: "scale",
        desenfoque: "blur", rebote: "bounce", pop: "bounce",
        rapido: "rapida", "r\u00E1pida": "rapida", "r\u00E1pido": "rapida"
    };

    /* Selectores de rol (para target). Rol = el que detecta el host por nombre de capa. */
    var ROLE_SELECTORS = {
        "@seleccion": "selected", "@selected": "selected",
        "@todas": "all", "@all": "all",
        "@fondo": ["background"], "@background": ["background"],
        "@fotos": ["photo"], "@photos": ["photo"],
        "@textos": ["title", "artist", "date", "address", "info"], "@texts": ["title", "artist", "date", "address", "info"],
        "@titulo": ["title"], "@artista": ["artist"], "@fecha": ["date"], "@direccion": ["address"],
        "@elementos": ["elements"], "@luz": ["light"], "@logo": ["logo"], "@info": ["info"]
    };

    /* Profundidad por rol para Parallax (+ = atr\u00E1s, - = adelante). La usan host y panel. */
    var ROLE_DEPTH = {
        background: 1, photo: 0.45, elements: 0.2, light: -0.05, logo: -0.15,
        info: -0.2, address: -0.2, date: -0.25, artist: -0.3, title: -0.35
    };
    var DEFAULT_DEPTH = 0.15;

    function isArray(v) { return Object.prototype.toString.call(v) === "[object Array]"; }
    function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

    function lowerAscii(s) {
        return String(s).toLowerCase().replace(/^\s+|\s+$/g, "");
    }

    function normalizeParam(key, spec, raw, ctx) {
        var v, i, s;
        if (typeof raw === "undefined" || raw === null) { return spec["default"]; }
        if (spec.type === "number") {
            v = (typeof raw === "number") ? raw : parseFloat(raw);
            if (isNaN(v)) {
                ctx.warn("BAD_NUMBER", key, "valor no num\u00E9rico, uso " + spec["default"]);
                return spec["default"];
            }
            if (v < spec.min) { ctx.warn("CLAMPED", key, v + " \u2192 " + spec.min); v = spec.min; }
            if (v > spec.max) { ctx.warn("CLAMPED", key, v + " \u2192 " + spec.max); v = spec.max; }
            return v;
        }
        if (spec.type === "enum") {
            s = lowerAscii(raw);
            if (has(ALIASES, s)) { s = ALIASES[s]; }
            for (i = 0; i < spec.values.length; i++) { if (spec.values[i] === s) { return s; } }
            ctx.error("BAD_ENUM", key, "\u201C" + raw + "\u201D no es v\u00E1lido (" + spec.values.join(", ") + ")");
            return spec["default"];
        }
        if (spec.type === "bool") {
            if (raw === true || raw === "true" || raw === 1 || raw === "si" || raw === "s\u00ED") { return true; }
            if (raw === false || raw === "false" || raw === 0 || raw === "no") { return false; }
            ctx.warn("BAD_BOOL", key, "uso " + spec["default"]);
            return spec["default"];
        }
        if (spec.type === "string") {
            s = String(raw);
            if (s.length > spec.max) { s = s.substr(0, spec.max); ctx.warn("TRUNCATED", key, ""); }
            return s;
        }
        return spec["default"];
    }

    function normalizeTarget(raw, ctx) {
        var list, out = [], i, t;
        if (typeof raw === "undefined" || raw === null || raw === "") { return undefined; }
        list = isArray(raw) ? raw : [raw];
        for (i = 0; i < list.length; i++) {
            t = list[i];
            if (typeof t === "number" && t >= 1 && Math.floor(t) === t) { out.push(t); }
            else if (typeof t === "string" && t.replace(/\s+/g, "") !== "") {
                if (t.charAt(0) === "@" && !has(ROLE_SELECTORS, lowerAscii(t))) {
                    ctx.error("BAD_TARGET", "target", "rol desconocido \u201C" + t + "\u201D");
                } else {
                    out.push(t.charAt(0) === "@" ? lowerAscii(t) : t);
                }
            } else {
                ctx.error("BAD_TARGET", "target", "destino inv\u00E1lido");
            }
        }
        return out.length ? out : undefined;
    }

    /*
     * Devuelve { ok, program: { version, actions:[{type, target, at, params}] }, errors:[], warnings:[] }.
     * Nunca lanza: los problemas van en errors (bloquean) o warnings (se corrigieron solos).
     */
    function validate(input) {
        var errors = [], warnings = [], out = [], list, i, a, spec, key, src, norm, ctx;

        list = isArray(input) ? input : (input && typeof input === "object" ? input.actions : null);
        if (!isArray(list)) {
            errors.push({ index: -1, code: "NOT_A_PROGRAM", field: "", message: "Se esperaba { actions: [...] }" });
            return { ok: false, program: null, errors: errors, warnings: warnings };
        }
        if (!list.length) { errors.push({ index: -1, code: "EMPTY", field: "", message: "No hay acciones" }); }
        if (list.length > MAX_ACTIONS) {
            errors.push({ index: -1, code: "TOO_MANY", field: "", message: "M\u00E1ximo " + MAX_ACTIONS + " acciones" });
        }

        for (i = 0; i < list.length && i < MAX_ACTIONS; i++) {
            a = list[i];
            ctx = (function (idx) {
                return {
                    error: function (code, field, msg) { errors.push({ index: idx, code: code, field: field, message: msg }); },
                    warn: function (code, field, msg) { warnings.push({ index: idx, code: code, field: field, message: msg }); }
                };
            }(i));

            if (!a || typeof a !== "object" || isArray(a)) { ctx.error("BAD_ACTION", "", "acci\u00F3n inv\u00E1lida"); continue; }
            if (typeof a.type !== "string" || !has(ACTIONS, a.type)) {
                ctx.error("UNKNOWN_ACTION", "type", "acci\u00F3n desconocida \u201C" + a.type + "\u201D");
                continue;
            }
            spec = ACTIONS[a.type];
            norm = { type: a.type, at: normalizeParam("at", num(0, 600, 0), a.at, ctx), params: {} };

            if (spec.target === "layers") {
                norm.target = normalizeTarget(a.target, ctx);
                if (!norm.target && spec.defaultTarget) { norm.target = [spec.defaultTarget]; }
            } else if (typeof a.target !== "undefined") {
                ctx.warn("IGNORED", "target", "esta acci\u00F3n no usa capas");
            }

            // Par\u00E1metros en "params" o sueltos en la acci\u00F3n (la IA a veces los aplana).
            src = (a.params && typeof a.params === "object") ? a.params : a;
            for (key in spec.params) {
                if (has(spec.params, key)) { norm.params[key] = normalizeParam(key, spec.params[key], src[key], ctx); }
            }
            for (key in src) {
                if (has(src, key) && !has(spec.params, key) &&
                        !(src === a && (key === "type" || key === "target" || key === "at" || key === "params"))) {
                    ctx.warn("UNKNOWN_PARAM", key, "par\u00E1metro ignorado");
                }
            }
            out.push(norm);
        }

        return { ok: errors.length === 0, program: { version: 1, actions: out }, errors: errors, warnings: warnings };
    }

    /* Descripci\u00F3n legible de una acci\u00F3n ya normalizada (para "Resultado"). */
    var WORDS = {
        fade: "Fade", slide: "Slide", scale: "Scale", blur: "Blur", bounce: "Bounce",
        up: "\u2191", down: "\u2193", left: "\u2190", right: "\u2192",
        dolly_in: "Dolly in", dolly_out: "Dolly out", pan_left: "Pan \u2190", pan_right: "Pan \u2192",
        pan_up: "Pan \u2191", pan_down: "Pan \u2193", zoom_in: "Zoom in", zoom_out: "Zoom out",
        orbit_left: "\u00D3rbita \u2190", orbit_right: "\u00D3rbita \u2192", shake: "Shake"
    };
    function w(k) { return has(WORDS, k) ? WORDS[k] : k; }
    function s1(n) { return (Math.round(n * 100) / 100) + " s"; }

    function describe(a) {
        var p = a.params || {}, spec = ACTIONS[a.type], d;
        if (!spec) { return a.type; }
        switch (a.type) {
            case "animate_in":
            case "animate_out":
                d = spec.label + " " + w(p.preset) + (p.preset === "slide" ? " " + w(p.direction) : "") +
                    " \u00B7 " + s1(p.duration) + " \u00B7 " + p.intensity + "%";
                if (p.stagger) { d += " \u00B7 stagger " + s1(p.stagger); }
                return d;
            case "wiggle": return "Wiggle " + p.frequency + "/s \u00B7 " + p.amplitude + " px";
            case "parallax": return "Parallax \u00B7 profundidad " + p.depth + "%";
            case "camera_move":
                return "C\u00E1mara " + w(p.move) + " \u00B7 " + (p.move === "shake" && !p.duration ? "hasta el final" : s1(p.duration)) +
                    " \u00B7 " + p.intensity + "%";
            case "camera_cut":
                return "Cortes de c\u00E1mara \u00B7 " + s1(p.hold) + " por plano" + (p.transition ? " \u00B7 transici\u00F3n " + s1(p.transition) : " \u00B7 corte seco");
            case "set_timing":
                return "Tiempos" + (p.duration ? " \u00B7 composici\u00F3n de " + s1(p.duration) : "");
            default: return spec.label;
        }
    }

    function depthForRole(role) {
        return (role && has(ROLE_DEPTH, role)) ? ROLE_DEPTH[role] : DEFAULT_DEPTH;
    }

    return {
        VERSION: 1,
        MAX_ACTIONS: MAX_ACTIONS,
        ACTIONS: ACTIONS,
        ROLE_SELECTORS: ROLE_SELECTORS,
        ROLE_DEPTH: ROLE_DEPTH,
        validate: validate,
        describe: describe,
        depthForRole: depthForRole
    };
}());

if (typeof module !== "undefined" && module.exports) { module.exports = DSL; }
