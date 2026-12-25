/*
 * Rig de c\u00E1mara: "[FM] Rig c\u00E1mara" (nulo 3D en el centro) + "[FM] C\u00E1mara" (un nodo, hija del rig).
 * La c\u00E1mara est\u00E1 a distancia D = su zoom, as\u00ED las capas en Z = 0 se ven al 100%: el flyer no cambia
 * al crearla. Todo se controla con grupos de controles en el rig (sin keyframes):
 *
 *   C\u00E1mara: Distancia          base de la c\u00E1mara (la usa tambi\u00E9n Parallax)
 *   Parallax: Profundidad, Margen
 *   Cam N: Tipo (Dolly in/out, Pan, Zoom in/out, \u00D3rbita), Inicio, Duraci\u00F3n, Intensidad, Direcci\u00F3n
 *   Shake: Frecuencia, Amplitud, Inicio, Duraci\u00F3n
 *   Corte: Inicio, Duraci\u00F3n por plano, Transici\u00F3n, Acercamiento  (+ lista de capas en el comentario del rig)
 */
(function (AEF) {

    var G_CAM = "C\u00E1mara", G_PLX = "Parallax", G_SHAKE = "Shake", G_CUT = "Corte";
    var P_DUR = "Duraci\u00F3n", P_DIR = "Direcci\u00F3n", P_HOLD = "Duraci\u00F3n por plano", P_TR = "Transici\u00F3n";
    var MOVE_ITEMS = ["Dolly in", "Dolly out", "Pan", "Zoom in", "Zoom out", "\u00D3rbita"];
    var MAX_MOVES = 30;

    var q = AEF.exprQuote;
    function cn(group, param) { return AEF.controlName(group, param); }
    function gp(group) { return AEF.controlName(group, ""); }
    function moveGroup(i) { return "Cam " + i; }

    /* ---------- Estado guardado en el comentario del rig ---------- */

    AEF.rigState = function (rig) {
        var m = /AEF(\{[\s\S]*\})\s*$/.exec(rig.comment || "");
        if (!m) { return {}; }
        try { return JSON.parse(m[1]) || {}; } catch (e) { return {}; }
    };

    AEF.setRigState = function (rig, state) {
        rig.comment = "Rig del plugin (no borrar este comentario) AEF" + JSON.aefStringify(state);
    };

    /* ---------- Crear / encontrar el rig ---------- */

    function compCenter(comp) { return [comp.width / 2, comp.height / 2]; }

    AEF.ensureRig = function (comp, warnings) {
        var rig = AEF.findLayer(comp, AEF.rigName());
        var cam = AEF.findLayer(comp, AEF.cameraName());
        var c = compCenter(comp), zoom, i, l, created = false;

        if (!rig) {
            rig = comp.layers.addNull(comp.duration);
            rig.name = AEF.rigName();
            rig.threeDLayer = true;
            AEF.transformProp(rig, "ADBE Position").setValue([c[0], c[1], 0]);
            AEF.setRigState(rig, {});
            created = true;
        }
        if (!cam) {
            cam = comp.layers.addCamera(AEF.cameraName(), c);
            cam.autoOrient = AutoOrientType.NO_AUTO_ORIENT;
            zoom = cam.property("ADBE Camera Options Group").property("ADBE Camera Zoom").value;
            AEF.transformProp(cam, "ADBE Position").setValue([c[0], c[1], -zoom]);
            cam.parent = rig;   // queda en [0, 0, -zoom] respecto al rig
            if (!AEF.findEffect(rig, cn(G_CAM, "Distancia"))) { AEF.ensureSlider(rig, cn(G_CAM, "Distancia"), zoom); }
            created = true;
        }
        if (!AEF.findEffect(rig, cn(G_CAM, "Distancia"))) {
            AEF.ensureSlider(rig, cn(G_CAM, "Distancia"),
                cam.property("ADBE Camera Options Group").property("ADBE Camera Zoom").value);
        }

        // Rig y c\u00E1mara arriba (la c\u00E1mara activa es la primera de la lista).
        rig.moveToBeginning();
        cam.moveToBeginning();

        for (i = 1; i <= comp.numLayers; i++) {
            l = comp.layer(i);
            if (l instanceof CameraLayer && l.name !== AEF.cameraName() && l.enabled) {
                warnings.push({ layer: l.name, code: "OTHER_CAMERA" });
            }
        }
        return { rig: rig, cam: cam, created: created };
    };

    /* ---------- Grupos presentes ---------- */

    function moveGroups(rig) {
        var list = [], i;
        for (i = 1; i <= MAX_MOVES; i++) {
            if (AEF.findEffect(rig, cn(moveGroup(i), "Tipo"))) { list.push(gp(moveGroup(i))); }
        }
        return list;
    }

    function nextMoveIndex(rig) {
        for (var i = 1; i <= MAX_MOVES; i++) {
            if (!AEF.findEffect(rig, cn(moveGroup(i), "Tipo"))) { return i; }
        }
        AEF.fail("TOO_MANY_MOVES", { max: MAX_MOVES });
    }

    function quoteList(arr) {
        var out = [], i;
        for (i = 0; i < arr.length; i++) { out.push(q(arr[i])); }
        return "[" + out.join(", ") + "]";
    }

    function rectList(rects, n) {
        var out = [], i, r;
        for (i = 0; i < n; i++) {
            r = rects && rects[i];
            out.push(r ? "[" + r.join(", ") + "]" : "0");
        }
        return "[" + out.join(", ") + "]";
    }

    /* ---------- Expresiones del rig y de la c\u00E1mara ---------- */

    function rigPrelude(selfRef) {
        // selfRef: "" en el rig (lee sus propios efectos); en la c\u00E1mara lee los del rig.
        var L = [AEF.EXPR_MARK + " Generada por el plugin: aj\u00FAstala con los controles del rig de c\u00E1mara."];
        if (selfRef) {
            L.push("var RG = thisComp.layer(" + q(AEF.rigName()) + ");");
            L.push("function c(n) { return RG.effect(n)(1); }");
            L.push("var T0 = RG.startTime;");
        } else {
            L.push("function c(n) { return effect(n)(1); }");
            L.push("var T0 = thisLayer.startTime;");
        }
        L.push("function cl(x) { return Math.min(Math.max(x, 0), 1); }");
        L.push("function eio(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }");
        L.push("function pg(g) { return cl((time - T0 - c(g + \"Inicio\")) / Math.max(0.01, c(g + " + q(P_DUR) + "))); }");
        L.push("var D = Math.max(1, c(" + q(cn(G_CAM, "Distancia")) + "));");
        return L;
    }

    function rigPositionExpression(moves, cut) {
        if (!moves.length && !cut) { return ""; }
        var L = rigPrelude(false);
        L.push("var o = [0, 0, 0];");
        if (moves.length) {
            L.push("var G = " + quoteList(moves) + ", M = Math.min(thisComp.width, thisComp.height) * 0.35;");
            L.push("for (var i = 0; i < G.length; i++) {");
            L.push("  var t = Math.round(c(G[i] + \"Tipo\")), p = eio(pg(G[i])), k = c(G[i] + \"Intensidad\") / 100, a = c(G[i] + " + q(P_DIR) + ") * Math.PI / 180;");
            L.push("  if (t == 1) { o[2] += k * D * 0.6 * p; } else if (t == 2) { o[2] -= k * D * 0.6 * p; }");
            L.push("  else if (t == 3) { o[0] += Math.sin(a) * k * M * p; o[1] -= Math.cos(a) * k * M * p; }");
            L.push("}");
        }
        if (cut) {
            L.push("var N = " + quoteList(cut.names) + ", R = " + rectList(cut.rects, cut.names.length) + ", W = " + (cut.wide ? "true" : "false") + ", gC = " + q(gp(G_CUT)) + ";");
            L.push("var t0C = T0 + c(gC + \"Inicio\"), hC = Math.max(0.1, c(gC + " + q(P_HOLD) + ")), trC = Math.min(c(gC + " + q(P_TR) + "), hC), kC = c(gC + \"Acercamiento\") / 100;");
            L.push("function tg(j) {");
            L.push("  if (j < 0 || j >= N.length) { return [0, 0, 0]; }");
            // R[j]: contenido medido al aplicar (precomps); si no hay, el rect de la capa en vivo.
            L.push("  var L = thisComp.layer(N[j]), r = R[j] ? { left: R[j][0], top: R[j][1], width: R[j][2], height: R[j][3] } : L.sourceRectAtTime(time, false);");
            L.push("  var w = L.toWorld([r.left + r.width / 2, r.top + r.height / 2]);");
            L.push("  var d = D * (r.height * Math.abs(L.scale[1]) / 100) / thisComp.height;");
            L.push("  return [w[0] - value[0], w[1] - value[1], (w.length > 2 ? w[2] : 0) + kC * (D - d) - value[2]];");
            L.push("}");
            L.push("if (time >= t0C) {");
            L.push("  var n = N.length + (W ? 1 : 0), u = Math.min(Math.floor((time - t0C) / hC), n - 1), tin = time - t0C - u * hC;");
            L.push("  var A = tg(u - 1), B = tg(u), m = (trC > 0 && tin < trC) ? eio(tin / trC) : 1;");
            L.push("  o = [o[0] + A[0] + (B[0] - A[0]) * m, o[1] + A[1] + (B[1] - A[1]) * m, o[2] + A[2] + (B[2] - A[2]) * m];");
            L.push("}");
        }
        L.push("[value[0] + o[0], value[1] + o[1], value[2] + o[2]];");
        return L.join("\n");
    }

    function rigRotationExpression(moves) {
        if (!moves.length) { return ""; }
        var L = rigPrelude(false);
        L.push("var G = " + quoteList(moves) + ", y = 0;");
        L.push("for (var i = 0; i < G.length; i++) {");
        L.push("  if (Math.round(c(G[i] + \"Tipo\")) == 6) { var a = c(G[i] + " + q(P_DIR) + ") * Math.PI / 180;");
        L.push("    y += (Math.sin(a) >= 0 ? 1 : -1) * c(G[i] + \"Intensidad\") / 100 * 35 * eio(pg(G[i])); }");
        L.push("}");
        L.push("value + y;");
        return L.join("\n");
    }

    function cameraZoomExpression(moves) {
        var L = rigPrelude(true);
        L.push("var z = D;");
        if (moves.length) {
            L.push("var G = " + quoteList(moves) + ";");
            L.push("for (var i = 0; i < G.length; i++) {");
            L.push("  var t = Math.round(c(G[i] + \"Tipo\")), p = eio(pg(G[i])), k = c(G[i] + \"Intensidad\") / 100;");
            L.push("  if (t == 4) { z *= 1 + k * 0.6 * p; } else if (t == 5) { z /= 1 + k * 0.6 * p; }");
            L.push("}");
        }
        L.push("z;");
        return L.join("\n");
    }

    function shakeLines() {
        return [
            "var gS = " + q(gp(G_SHAKE)) + ", t0S = T0 + c(gS + \"Inicio\"), dS = c(gS + " + q(P_DUR) + ");",
            "var aS = (time < t0S || (dS > 0 && time > t0S + dS)) ? 0 : c(gS + \"Amplitud\") * cl((time - t0S) / 0.2) * (dS > 0 ? cl((t0S + dS - time) / 0.2) : 1);"
        ];
    }

    function cameraPositionExpression(shake) {
        var L = rigPrelude(true);
        L.push("var p = [value[0], value[1], -D];");
        if (shake) {
            L = L.concat(shakeLines());
            L.push("var w = sub(wiggle(c(gS + \"Frecuencia\"), aS), value); p = [p[0] + w[0], p[1] + w[1], p[2]];");
        }
        L.push("p;");
        return L.join("\n");
    }

    function cameraRollExpression(shake) {
        if (!shake) { return ""; }
        var L = rigPrelude(true).concat(shakeLines());
        L.push("value + (wiggle(c(gS + \"Frecuencia\"), aS * 0.04) - value);");
        return L.join("\n");
    }

    AEF.rebuildCamera = function (comp, warnings) {
        var rig = AEF.findLayer(comp, AEF.rigName()), cam = AEF.findLayer(comp, AEF.cameraName());
        if (!rig || !cam) { return; }
        var moves = moveGroups(rig);
        var shake = !!AEF.findEffect(rig, cn(G_SHAKE, "Frecuencia"));
        var state = AEF.rigState(rig);
        var cut = (AEF.findEffect(rig, cn(G_CUT, "Inicio")) && state.cut && state.cut.names && state.cut.names.length) ? state.cut : null;

        AEF.writeExpression(AEF.transformProp(rig, "ADBE Position"), rigPositionExpression(moves, cut), rig.name, warnings);
        AEF.writeExpression(AEF.transformProp(rig, "ADBE Rotate Y"), rigRotationExpression(moves), rig.name, warnings);
        AEF.writeExpression(cam.property("ADBE Camera Options Group").property("ADBE Camera Zoom"),
            cameraZoomExpression(moves), cam.name, warnings);
        AEF.writeExpression(AEF.transformProp(cam, "ADBE Position"), cameraPositionExpression(shake), cam.name, warnings);
        AEF.writeExpression(AEF.transformProp(cam, "ADBE Rotate Z"), cameraRollExpression(shake), cam.name, warnings);
    };

    /* ---------- Capas 3D para que la c\u00E1mara tenga efecto ---------- */

    // Las capas 2D ignoran la c\u00E1mara. Si nadie tiene parallax todav\u00EDa, se pasan a 3D "planas"
    // (profundidad 0): se ven igual, pero ya reaccionan a la c\u00E1mara.
    AEF.ensureContent3D = function (comp, rig, warnings) {
        var i, l, any = false, list = [];
        for (i = 1; i <= comp.numLayers; i++) {
            l = comp.layer(i);
            if (AEF.isContentLayer(l)) {
                list.push(l);
                if (AEF.hasParallaxLevel(l)) { any = true; }
            }
        }
        if (any || !list.length) { return 0; }
        if (!AEF.findEffect(rig, cn(G_PLX, "Profundidad"))) { AEF.ensureSlider(rig, cn(G_PLX, "Profundidad"), 0); }
        if (!AEF.findEffect(rig, cn(G_PLX, "Margen"))) { AEF.ensureSlider(rig, cn(G_PLX, "Margen"), 0); }
        for (i = 0; i < list.length; i++) {
            list[i].threeDLayer = true;
            AEF.setParallaxLevel(list[i], DSL.depthForRole(AEF.detectRole(list[i].name)), warnings);
        }
        warnings.push({ layer: "", code: "AUTO_3D", count: list.length });
        return list.length;
    };

    /* ---------- Aplicar ---------- */

    // Parallax: o = { depth (%), margin (%) }
    AEF.applyParallax = function (comp, layers, o, warnings) {
        var r = AEF.ensureRig(comp, warnings), applied = [], i, l, level, role, photo = 0;
        AEF.ensureSlider(r.rig, cn(G_PLX, "Profundidad"), o.depth);
        AEF.ensureSlider(r.rig, cn(G_PLX, "Margen"), o.margin);
        for (i = 0; i < layers.length; i++) {
            l = layers[i];
            if (!AEF.isContentLayer(l)) { warnings.push({ layer: l.name, code: "NOT_CONTENT" }); continue; }
            role = AEF.detectRole(l.name);
            level = DSL.depthForRole(role);
            if (role === "photo") { level += 0.06 * (photo % 3); photo++; }   // fotos en planos ligeramente distintos
            if (l.parent) { warnings.push({ layer: l.name, code: "PARENTED" }); }
            l.threeDLayer = true;
            AEF.setParallaxLevel(l, Math.round(level * 100) / 100, warnings);
            applied.push({ layer: l.name, index: l.index, level: Math.round(level * 100) / 100 });
        }
        AEF.rebuildCamera(comp, warnings);
        return applied;
    };

    var MOVE_MAP = {
        dolly_in: [1, 0], dolly_out: [2, 0], pan_left: [3, 270], pan_right: [3, 90], pan_up: [3, 0], pan_down: [3, 180],
        zoom_in: [4, 0], zoom_out: [5, 0], orbit_left: [6, 270], orbit_right: [6, 90]
    };

    // o = { move, start (s de comp), duration, intensity, frequency }
    AEF.applyCameraMove = function (comp, o, warnings) {
        var r = AEF.ensureRig(comp, warnings), g, m;
        AEF.ensureContent3D(comp, r.rig, warnings);
        if (o.move === "shake") {
            AEF.ensureSlider(r.rig, cn(G_SHAKE, "Frecuencia"), o.frequency);
            AEF.ensureSlider(r.rig, cn(G_SHAKE, "Amplitud"), Math.round(o.intensity / 100 * Math.min(comp.width, comp.height) * 0.03 * 10) / 10);
            AEF.ensureSlider(r.rig, cn(G_SHAKE, "Inicio"), o.start - r.rig.startTime);
            AEF.ensureSlider(r.rig, cn(G_SHAKE, P_DUR), o.duration);
            g = G_SHAKE;
        } else {
            if (!AEF.own(MOVE_MAP, o.move)) { AEF.fail("INVALID_PROGRAM", { errors: [{ field: "move", message: o.move }] }); }
            m = MOVE_MAP[o.move];
            g = moveGroup(nextMoveIndex(r.rig));
            AEF.ensureDropdown(r.rig, cn(g, "Tipo"), MOVE_ITEMS, m[0]);
            AEF.ensureSlider(r.rig, cn(g, "Inicio"), o.start - r.rig.startTime);
            AEF.ensureSlider(r.rig, cn(g, P_DUR), Math.max(0.1, o.duration));
            AEF.ensureSlider(r.rig, cn(g, "Intensidad"), o.intensity);
            AEF.ensureAngle(r.rig, cn(g, P_DIR), m[1]);
        }
        AEF.rebuildCamera(comp, warnings);
        return g;
    };

    // Cortes: la c\u00E1mara salta (o se desliza) a cada capa. o = { start, hold, transition, zoom, return_wide }
    AEF.applyCameraCut = function (comp, layers, o, warnings) {
        var r = AEF.ensureRig(comp, warnings), names = [], rects = [], seen = {}, i, n, state, l, cr;
        AEF.ensureContent3D(comp, r.rig, warnings);
        for (i = 0; i < layers.length; i++) {
            l = layers[i];
            n = l.name;
            if (AEF.own(seen, "k" + n)) { warnings.push({ layer: n, code: "DUPLICATE_NAME" }); continue; }
            seen["k" + n] = true;
            names.push(n);
            // Precomps: se encuadra lo que hay adentro, no el lienzo completo.
            cr = null;
            if (l.source && l.source instanceof CompItem) {
                cr = AEF.contentRect(l, comp.time);
                cr = [Math.round(cr.left), Math.round(cr.top), Math.max(1, Math.round(cr.width)), Math.max(1, Math.round(cr.height))];
            }
            rects.push(cr);
        }
        AEF.ensureSlider(r.rig, cn(G_CUT, "Inicio"), o.start - r.rig.startTime);
        AEF.ensureSlider(r.rig, cn(G_CUT, P_HOLD), o.hold);
        AEF.ensureSlider(r.rig, cn(G_CUT, P_TR), o.transition);
        AEF.ensureSlider(r.rig, cn(G_CUT, "Acercamiento"), o.zoom);
        state = AEF.rigState(r.rig);
        state.cut = { names: names, rects: rects, wide: !!o.return_wide };
        AEF.setRigState(r.rig, state);
        AEF.rebuildCamera(comp, warnings);
        return names;
    };

    // Quita rig, c\u00E1mara y parallax; las capas vuelven a 2D. Devuelve cu\u00E1ntas capas se limpiaron.
    AEF.removeCamera = function (comp, warnings) {
        var i, l, cleaned = 0, rig, cam;
        for (i = 1; i <= comp.numLayers; i++) {
            l = comp.layer(i);
            if (AEF.hasParallaxLevel(l)) {
                AEF.removeParallaxLevel(l, warnings);
                l.threeDLayer = false;
                AEF.rebuildLayer(l, warnings);
                cleaned++;
            }
        }
        cam = AEF.findLayer(comp, AEF.cameraName());
        if (cam) { cam.remove(); }
        rig = AEF.findLayer(comp, AEF.rigName());
        if (rig) { rig.remove(); }
        return { layers: cleaned, removedRig: !!rig, removedCamera: !!cam };
    };

}($.global.AEF));
