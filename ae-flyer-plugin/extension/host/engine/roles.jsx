/*
 * Rol de cada capa (fondo, foto, título...) para CUALQUIER PSD, sin exigir nombres.
 * Prioridad:
 *   1. manual  : el usuario lo eligi\u00F3 en el panel (se guarda en el comentario de la capa)
 *   2. name    : el nombre lo dice (FOTO 01, [BACKGROUND], Fechas...)
 *   3. auto    : se deduce del contenido: tama\u00F1o, forma, posici\u00F3n, modo de fusi\u00F3n, tipo de capa
 *                y lugar en la pila. Se mide el contenido real (tambi\u00E9n dentro de precomps).
 * Se calcula para toda la composici\u00F3n a la vez (el t\u00EDtulo es "el texto m\u00E1s grande", el fondo
 * "la capa grande de m\u00E1s abajo") y se guarda en cach\u00E9 durante una llamada.
 */
(function (AEF) {

    var ROLES = ["background", "photo", "artist", "date", "address", "elements", "light", "title", "logo", "info"];
    AEF.ROLES = ROLES;

    function isRole(r) {
        for (var i = 0; i < ROLES.length; i++) { if (ROLES[i] === r) { return true; } }
        return false;
    }

    var BLEND_NAMES = ["SCREEN", "ADD", "LINEAR_DODGE", "COLOR_DODGE", "CLASSIC_COLOR_DODGE", "LIGHTEN", "LIGHTER_COLOR",
        "OVERLAY", "SOFT_LIGHT", "MULTIPLY", "HARD_LIGHT", "COLOR_BURN", "LINEAR_BURN", "DARKEN"];

    // Nombre del modo de fusi\u00F3n (solo los que importan aqu\u00ED); "" si es Normal u otro.
    function blendName(l) {
        var i, bm;
        try {
            if (typeof BlendingMode === "undefined") { return ""; }
            bm = l.blendingMode;
            for (i = 0; i < BLEND_NAMES.length; i++) {
                if (typeof BlendingMode[BLEND_NAMES[i]] !== "undefined" && BlendingMode[BLEND_NAMES[i]] === bm) { return BLEND_NAMES[i]; }
            }
        } catch (e) { /* sin modo */ }
        return "";
    }

    var LIGHT_BLENDS = { SCREEN: 1, ADD: 1, LINEAR_DODGE: 1, COLOR_DODGE: 1, CLASSIC_COLOR_DODGE: 1, LIGHTEN: 1, LIGHTER_COLOR: 1 };
    var TEXTURE_BLENDS = { OVERLAY: 1, SOFT_LIGHT: 1, MULTIPLY: 1, HARD_LIGHT: 1, COLOR_BURN: 1, LINEAR_BURN: 1, DARKEN: 1 };

    // Caja del contenido en la composici\u00F3n, recortada al lienzo, en fracciones (0..1).
    function geometry(comp, l) {
        var r, pts, i, p, minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, W = comp.width, H = comp.height;
        try {
            r = AEF.contentRect(l, comp.time);
            pts = [[r.left, r.top], [r.left + r.width, r.top], [r.left + r.width, r.top + r.height], [r.left, r.top + r.height]];
            for (i = 0; i < 4; i++) {
                p = AEF.toCompSpace(l, pts[i]);
                minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
                minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
            }
        } catch (e) { return null; }
        minX = Math.max(0, minX); minY = Math.max(0, minY); maxX = Math.min(W, maxX); maxY = Math.min(H, maxY);
        if (!(maxX > minX && maxY > minY)) { return { a: 0, w: 0, h: 0, cx: 0.5, cy: 0.5, ar: 1 }; }
        return {
            a: (maxX - minX) * (maxY - minY) / (W * H),
            w: (maxX - minX) / W, h: (maxY - minY) / H,
            cx: (minX + maxX) / 2 / W, cy: (minY + maxY) / 2 / H,
            ar: (maxX - minX) / (maxY - minY)
        };
    }

    function textLike(it) {
        var g = it.g;
        if (it.isText) { return true; }
        return !!g && g.ar >= 2.2 && g.a <= 0.3 && g.h <= 0.25;
    }

    function detectAll(comp) {
        var items = [], i, l, it, meta, out = {}, hasRole = {}, bottom = null, best = null, g;

        for (i = 1; i <= comp.numLayers; i++) {
            l = comp.layer(i);
            if (!AEF.isContentLayer(l)) {
                out[i] = { role: AEF.detectRole(l.name), source: "name" };
                continue;
            }
            meta = AEF.getMeta(l);
            it = { layer: l, index: i, manual: isRole(meta.role) ? meta.role : null, byName: AEF.detectRole(l.name),
                   isText: l instanceof TextLayer, blend: blendName(l) };
            it.g = geometry(comp, l);
            items.push(it);
            if (it.manual || it.byName) { hasRole[it.manual || it.byName] = true; }
        }

        // 1-2. Manual y por nombre.
        for (i = 0; i < items.length; i++) {
            it = items[i];
            if (it.manual) { it.role = it.manual; it.source = "manual"; }
            else if (it.byName) { it.role = it.byName; it.source = "name"; }
        }

        // 3. Autom\u00E1tico para el resto.
        // Fondo: la capa de m\u00E1s abajo si es grande (o la grande m\u00E1s baja), si nadie es fondo ya.
        if (!hasRole.background) {
            for (i = items.length - 1; i >= 0; i--) {
                it = items[i];
                if (it.role || !it.g) { continue; }
                if (it.g.a >= 0.5 && !LIGHT_BLENDS[it.blend]) { bottom = it; }
                break;
            }
            if (!bottom) {
                for (i = items.length - 1; i >= 0; i--) {
                    it = items[i];
                    if (!it.role && it.g && it.g.a >= 0.85 && !LIGHT_BLENDS[it.blend] && !TEXTURE_BLENDS[it.blend]) { bottom = it; break; }
                }
            }
            if (bottom) { bottom.role = "background"; bottom.source = "auto"; }
        }

        // T\u00EDtulo: el texto m\u00E1s alto (en pantalla), si nadie es t\u00EDtulo ya.
        if (!hasRole.title) {
            for (i = 0; i < items.length; i++) {
                it = items[i];
                if (!it.role && it.g && textLike(it) && (!best || it.g.h > best.g.h)) { best = it; }
            }
            if (best) { best.role = "title"; best.source = "auto"; }
        }

        for (i = 0; i < items.length; i++) {
            it = items[i];
            if (it.role) { continue; }
            g = it.g;
            it.source = "auto";
            if (LIGHT_BLENDS[it.blend]) { it.role = "light"; }
            else if (!g) { it.role = "elements"; }
            else if (textLike(it)) { it.role = (g.cy < 0.3 && g.w <= 0.45) ? "date" : "info"; }
            else if (g.a <= 0.05 && (g.cy <= 0.2 || g.cy >= 0.85)) { it.role = "logo"; }
            else if (g.a >= 0.06 && g.a < 0.85 && g.ar >= 0.35 && g.ar <= 1.8 && !TEXTURE_BLENDS[it.blend]) { it.role = "photo"; }
            else { it.role = "elements"; }
        }

        for (i = 0; i < items.length; i++) { out[items[i].index] = { role: items[i].role, source: items[i].source }; }
        return out;
    }

    var cache = { key: null, roles: null };

    AEF.compRoles = function (comp) {
        // Se recalcula en cada llamada del panel y si cambia el n\u00FAmero de capas (rig, precomponer...).
        var key = comp.id + ":" + AEF.callId + ":" + comp.numLayers;
        if (cache.key !== key) { cache.key = key; cache.roles = detectAll(comp); }
        return cache.roles;
    };

    AEF.invalidateRoles = function () { cache.key = null; };

    AEF.layerRole = function (layer) {
        var r = AEF.compRoles(layer.containingComp)[layer.index];
        return r || { role: AEF.detectRole(layer.name), source: "name" };
    };

    // Cambia (o devuelve a autom\u00E1tico con role = null) el rol de una capa.
    AEF.register("set_role", function (args) {
        var comp = AEF.activeComp(), idx = AEF.num(args.index, 0, 1, comp.numLayers), role = args.role || null;
        if (role !== null && !isRole(role)) { AEF.fail("INVALID_PROGRAM", { errors: [{ field: "role", message: String(role) }] }); }
        var layer = comp.layer(Math.round(idx));
        return AEF.withUndo("Rol de capa", function () {
            var meta = AEF.getMeta(layer);
            meta.role = role;
            AEF.setMeta(layer, meta);
            AEF.invalidateRoles();
            var r = AEF.layerRole(layer);
            return { action: "set_role", layer: layer.name, index: layer.index, role: r.role, source: r.source,
                     summary: layer.name + " \u2192 " + r.role + (role ? "" : " (autom\u00E1tico)") };
        });
    });

}($.global.AEF));
