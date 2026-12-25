/*
 * Herramientas r\u00E1pidas. Cada una es un Undo Group y trabaja sobre las capas seleccionadas
 * (Ordenar trabaja sobre toda la composici\u00F3n).
 */
(function (AEF) {

    function result(action, summary, applied, warnings) {
        return { action: action, summary: summary, results: [{ type: action, summary: summary, applied: applied, warnings: warnings }] };
    }

    function hasKeys(prop) { return prop && prop.numKeys > 0; }

    function setPosition(layer, xy) {
        var pos = AEF.transformProp(layer, "ADBE Position"), v;
        if (pos.dimensionsSeparated) {
            AEF.transformProp(layer, "ADBE Position_0").setValue(xy[0]);
            AEF.transformProp(layer, "ADBE Position_1").setValue(xy[1]);
        } else {
            v = pos.value;
            pos.setValue(v.length > 2 ? [xy[0], xy[1], v[2]] : [xy[0], xy[1]]);
        }
    }

    function positionHasKeys(layer) {
        var pos = AEF.transformProp(layer, "ADBE Position");
        if (pos.dimensionsSeparated) {
            return hasKeys(AEF.transformProp(layer, "ADBE Position_0")) || hasKeys(AEF.transformProp(layer, "ADBE Position_1"));
        }
        return hasKeys(pos);
    }

    // Centrar: ancla en el centro del contenido y capa en el centro de la composici\u00F3n.
    AEF.register("tool_center", function () {
        var comp = AEF.activeComp(), layers = AEF.resolveLayers(comp);
        return AEF.withUndo("Centrar", function () {
            var applied = [], warnings = [], i, l, r, anchor, a;
            for (i = 0; i < layers.length; i++) {
                l = layers[i];
                if (!AEF.canAnimate(l)) { warnings.push({ layer: l.name, code: "NO_TRANSFORM" }); continue; }
                anchor = AEF.transformProp(l, "ADBE Anchor Point");
                if (hasKeys(anchor) || positionHasKeys(l)) { warnings.push({ layer: l.name, code: "HAS_KEYFRAMES" }); continue; }
                if (l.parent) { warnings.push({ layer: l.name, code: "PARENTED" }); }
                r = AEF.contentRect(l, comp.time);   // en precomps: el contenido real
                a = anchor.value;
                anchor.setValue(a.length > 2 ? [r.left + r.width / 2, r.top + r.height / 2, a[2]] : [r.left + r.width / 2, r.top + r.height / 2]);
                setPosition(l, [comp.width / 2, comp.height / 2]);
                applied.push({ layer: l.name, index: l.index });
            }
            if (!applied.length) { AEF.fail("NOTHING_APPLIED", { warnings: warnings }); }
            return result("tool_center", "Centradas " + applied.length + " capa(s)", applied, warnings);
        });
    });

    // Ordenar: luz arriba, textos, logo, elementos, fotos (por n\u00FAmero) y fondo abajo.
    var RANK = { light: 1, title: 2, artist: 3, date: 4, address: 5, info: 6, logo: 7, elements: 8, photo: 10, background: 11 };

    function photoNumber(name) {
        var m = /(\d+)/.exec(name);
        return m ? parseInt(m[1], 10) : 0;
    }

    AEF.register("tool_sort", function () {
        var comp = AEF.activeComp();
        return AEF.withUndo("Ordenar capas", function () {
            var items = [], i, l, role, rank, locked = [], applied = [];
            for (i = 1; i <= comp.numLayers; i++) {
                l = comp.layer(i);
                role = AEF.detectRole(l.name);
                rank = AEF.isOwnLayer(l) || l instanceof CameraLayer ? 0 : (role && AEF.own(RANK, role) ? RANK[role] : 9);
                items.push({ layer: l, rank: rank, sub: role === "photo" ? photoNumber(l.name) : 0, orig: i });
            }
            // Orden estable: rango, n\u00FAmero de foto, posici\u00F3n original.
            items.sort(function (a, b) { return (a.rank - b.rank) || (a.sub - b.sub) || (a.orig - b.orig); });
            for (i = 0; i < items.length; i++) {
                l = items[i].layer;
                if (l.locked) { l.locked = false; locked.push(l); }
                l.moveToEnd();
                applied.push({ layer: l.name, index: i + 1 });
            }
            for (i = 0; i < locked.length; i++) { locked[i].locked = true; }
            return result("tool_sort", "Capas ordenadas por rol (" + items.length + ")", applied, []);
        });
    });

    AEF.register("tool_precompose", function () {
        var comp = AEF.activeComp(), layers = AEF.resolveLayers(comp);
        return AEF.withUndo("Precomponer", function () {
            var idx = [], i, name, pre;
            for (i = 0; i < layers.length; i++) { idx.push(layers[i].index); }
            name = "[" + AEF.config.prefix + "] Precomp " + (layers.length === 1 ? layers[0].name : layers.length + " capas");
            pre = comp.layers.precompose(idx, name, true);
            return result("tool_precompose", "Precompuesta: " + pre.name, [{ layer: pre.name }], []);
        });
    });

    // Nulo controlador en el centro de las capas, todas emparentadas a \u00E9l.
    AEF.register("tool_null", function () {
        var comp = AEF.activeComp(), layers = AEF.resolveLayers(comp);
        return AEF.withUndo("Nulo controlador", function () {
            var sx = 0, sy = 0, n = 0, any3D = false, top = layers[0], i, l, p, nul, applied = [], warnings = [];
            for (i = 0; i < layers.length; i++) {
                l = layers[i];
                if (l instanceof CameraLayer || AEF.isOwnLayer(l)) { continue; }
                p = AEF.transformProp(l, "ADBE Position").value;
                sx += p[0]; sy += p[1]; n++;
                if (l.threeDLayer) { any3D = true; }
                if (l.index < top.index) { top = l; }
            }
            if (!n) { AEF.fail("NOTHING_APPLIED"); }
            nul = comp.layers.addNull(comp.duration);
            nul.name = "[" + AEF.config.prefix + "] Control";
            if (any3D) { nul.threeDLayer = true; }
            AEF.transformProp(nul, "ADBE Position").setValue(any3D ? [sx / n, sy / n, 0] : [sx / n, sy / n]);
            nul.moveBefore(top);
            for (i = 0; i < layers.length; i++) {
                l = layers[i];
                if (l instanceof CameraLayer || AEF.isOwnLayer(l)) { continue; }
                if (l.parent) { warnings.push({ layer: l.name, code: "REPARENTED" }); }
                l.parent = nul;
                applied.push({ layer: l.name });
            }
            return result("tool_null", "Nulo \u201C" + nul.name + "\u201D controla " + applied.length + " capa(s)", applied, warnings);
        });
    });

    // Separar / unir dimensiones de Posici\u00F3n. Las expresiones del plugin se regeneran por eje.
    AEF.register("tool_separate", function () {
        var comp = AEF.activeComp(), layers = AEF.resolveLayers(comp);
        return AEF.withUndo("Separar dimensiones", function () {
            var allSep = true, i, l, pos, applied = [], warnings = [], target;
            for (i = 0; i < layers.length; i++) {
                pos = AEF.transformProp(layers[i], "ADBE Position");
                if (pos && !pos.dimensionsSeparated) { allSep = false; }
            }
            target = !allSep;   // si todas ya est\u00E1n separadas, se unen
            for (i = 0; i < layers.length; i++) {
                l = layers[i];
                pos = AEF.transformProp(l, "ADBE Position");
                if (!pos || l instanceof CameraLayer) { warnings.push({ layer: l.name, code: "NO_TRANSFORM" }); continue; }
                // Antes de cambiar, quitamos nuestras expresiones para que AE no las deje hu\u00E9rfanas.
                if (pos.dimensionsSeparated) {
                    AEF.writeExpression(AEF.transformProp(l, "ADBE Position_0"), "", l.name, warnings);
                    AEF.writeExpression(AEF.transformProp(l, "ADBE Position_1"), "", l.name, warnings);
                    if (l.threeDLayer) { AEF.writeExpression(AEF.transformProp(l, "ADBE Position_2"), "", l.name, warnings); }
                } else {
                    AEF.writeExpression(pos, "", l.name, warnings);
                }
                pos.dimensionsSeparated = target;
                AEF.rebuildLayer(l, warnings);
                applied.push({ layer: l.name });
            }
            return result("tool_separate", (target ? "Dimensiones separadas" : "Dimensiones unidas") + " en " + applied.length + " capa(s)", applied, warnings);
        });
    });

    // Quitar todo lo del plugin de las capas seleccionadas.
    AEF.register("tool_remove", function () {
        var comp = AEF.activeComp(), layers = AEF.resolveLayers(comp);
        return AEF.withUndo("Quitar animaciones", function () {
            var applied = [], warnings = [], i, l, n;
            for (i = 0; i < layers.length; i++) {
                l = layers[i];
                if (AEF.isOwnLayer(l)) { warnings.push({ layer: l.name, code: "USE_CAMERA_REMOVE" }); continue; }
                n = AEF.removeOwn(l, warnings);
                applied.push({ layer: l.name, removed: n });
            }
            return result("tool_remove", "Animaciones del plugin quitadas de " + applied.length + " capa(s)", applied, warnings);
        });
    });

}($.global.AEF));
