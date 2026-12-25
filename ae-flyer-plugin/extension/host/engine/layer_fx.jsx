/*
 * Animaci\u00F3n por capa sin keyframes.
 *
 * Cada animaci\u00F3n es un GRUPO de controles en la capa ("[FM] Entrada: Tipo", "[FM] Entrada: Duraci\u00F3n"...).
 * Cada propiedad (Opacidad, Escala, Posici\u00F3n, Desenfoque) lleva UNA expresi\u00F3n generada que combina
 * todos los grupos presentes. Al a\u00F1adir o quitar un grupo se regeneran las expresiones (rebuildLayer).
 *
 * Grupos de capa:
 *   Entrada / Salida : Tipo (men\u00FA Fade/Slide/Scale/Blur/Bounce), Inicio, Retraso, Duraci\u00F3n, Intensidad, Direcci\u00F3n
 *   Wiggle           : Frecuencia, Amplitud, Inicio, Duraci\u00F3n (0 = hasta el final)
 *   Parallax         : Nivel (+ atr\u00E1s / - adelante; profundidad y margen globales en el rig)
 * "Inicio" se mide desde el startTime de la capa: si mueves la capa en el tiempo, la animaci\u00F3n va con ella.
 */
(function (AEF) {

    var G_IN = "Entrada", G_OUT = "Salida", G_WIG = "Wiggle", G_PLX = "Parallax", G_CAM = "C\u00E1mara";
    var P_TYPE = "Tipo", P_START = "Inicio", P_DELAY = "Retraso", P_DUR = "Duraci\u00F3n", P_INT = "Intensidad",
        P_DIR = "Direcci\u00F3n", P_FREQ = "Frecuencia", P_AMP = "Amplitud", P_LEVEL = "Nivel";

    var PRESET_ITEMS = ["Fade", "Slide", "Scale", "Blur", "Bounce"];
    var PRESET_INDEX = { fade: 1, slide: 2, scale: 3, blur: 4, bounce: 5 };
    var DIR_DEG = { up: 0, right: 90, down: 180, left: 270 };

    AEF.DIR_DEG = DIR_DEG;

    function cn(group, param) { return AEF.controlName(group, param); }
    function gp(group) { return AEF.controlName(group, ""); }   // "[FM] Entrada: "
    function blurName() { return "[" + AEF.config.prefix + "] Desenfoque"; }

    // Literal de cadena seguro para meter dentro de una expresi\u00F3n.
    function q(s) { return "\"" + String(s).replace(/\\/g, "\\\\").replace(/"/g, "\\\"") + "\""; }
    AEF.exprQuote = q;

    AEF.canAnimate = function (layer) {
        return !(layer instanceof CameraLayer) && !(layer instanceof LightLayer) && !!AEF.transformProp(layer, "ADBE Scale");
    };

    /* ---------- Qu\u00E9 grupos tiene la capa ---------- */

    function rigOf(layer) {
        var comp = layer.containingComp;
        return comp ? AEF.findLayer(comp, AEF.rigName()) : null;
    }

    AEF.layerGroups = function (layer) {
        var rig = rigOf(layer);
        return {
            "in": !!AEF.findEffect(layer, cn(G_IN, P_TYPE)),
            out: !!AEF.findEffect(layer, cn(G_OUT, P_TYPE)),
            wig: !!AEF.findEffect(layer, cn(G_WIG, P_FREQ)),
            plx: !!AEF.findEffect(layer, cn(G_PLX, P_LEVEL)) && !!rig && !!AEF.findEffect(rig, cn(G_PLX, "Profundidad"))
        };
    };

    /* ---------- Generaci\u00F3n de expresiones ---------- */

    function prelude() {
        return [
            AEF.EXPR_MARK + " Generada por el plugin: aj\u00FAstala con los controles [" + AEF.config.prefix + "] en Controles de efectos.",
            "function c(n) { return effect(n)(1); }",
            "function cl(x) { return Math.min(Math.max(x, 0), 1); }",
            "function eo(p) { return 1 - Math.pow(1 - p, 3); }",
            "function ei(p) { return p * p * p; }",
            "function bo(p, s) { var q = p - 1; return p >= 1 ? 1 : 1 + (s + 1) * q * q * q + s * q * q; }",
            "function bi(p, s) { return p <= 0 ? 0 : (s + 1) * p * p * p - s * p * p; }",
            "function pr(g) { var t0 = thisLayer.startTime + c(g + " + q(P_START) + ") + c(g + " + q(P_DELAY) + ");" +
                " return cl((time - t0) / Math.max(0.01, c(g + " + q(P_DUR) + "))); }"
        ];
    }

    function animVars(tag, group) {
        var g = "g" + tag;
        return "var " + g + " = " + q(gp(group)) + ", p" + tag + " = pr(" + g + "), t" + tag + " = Math.round(c(" + g + " + " + q(P_TYPE) + "))," +
            " k" + tag + " = c(" + g + " + " + q(P_INT) + ") / 100, a" + tag + " = c(" + g + " + " + q(P_DIR) + ") * Math.PI / 180;";
    }

    function wiggleVars() {
        var g = q(gp(G_WIG));
        return [
            "var gW = " + g + ", t0W = thisLayer.startTime + c(gW + " + q(P_START) + "), dW = c(gW + " + q(P_DUR) + ");",
            "var aW = (time < t0W || (dW > 0 && time > t0W + dW)) ? 0 : c(gW + " + q(P_AMP) + ") * cl((time - t0W) / 0.3) * (dW > 0 ? cl((t0W + dW - time) / 0.3) : 1);"
        ].join("\n");
    }

    function parallaxVars() {
        return [
            "var RG = thisComp.layer(" + q(AEF.rigName()) + ");",
            "function rc(n) { return RG.effect(n)(1); }",
            "var D = Math.max(1, rc(" + q(cn(G_CAM, "Distancia")) + "));",
            "var lv = c(" + q(cn(G_PLX, P_LEVEL)) + ");",
            "var zP = lv * rc(" + q(cn(G_PLX, "Profundidad")) + ") / 100 * D;",
            "var mg = rc(" + q(cn(G_PLX, "Margen")) + ") / 100;",
            "var pf = Math.max(0.05, (D + zP) / D);"
        ].join("\n");
    }

    function header(g, needIn, needOut, needWig, needPlx) {
        var L = prelude();
        if (needIn && g["in"]) { L.push(animVars("I", G_IN)); }
        if (needOut && g.out) { L.push(animVars("O", G_OUT)); }
        if (needWig && g.wig) { L.push(wiggleVars()); }
        if (needPlx && g.plx) { L.push(parallaxVars()); }
        return L;
    }

    AEF.opacityExpression = function (g) {
        if (!g["in"] && !g.out) { return ""; }
        var L = header(g, true, true, false, false);
        L.push("var f = 1;");
        if (g["in"]) { L.push("f *= tI == 1 ? eo(pI) : (tI == 5 ? cl(pI * 4) : cl(pI * 2.5));"); }
        if (g.out) { L.push("f *= tO == 1 ? 1 - ei(pO) : (tO == 5 ? 1 - cl((pO - 0.75) * 4) : 1 - cl((pO - 0.6) * 2.5));"); }
        L.push("value * f;");
        return L.join("\n");
    };

    AEF.scaleExpression = function (g) {
        if (!g["in"] && !g.out && !g.plx) { return ""; }
        var L = header(g, true, true, false, true);
        L.push("var f = 1;");
        if (g["in"]) { L.push("if (tI == 3) { f *= (1 - kI) + kI * eo(pI); } else if (tI == 5) { f *= Math.max(0, bo(pI, kI * 3.4)); }"); }
        if (g.out) { L.push("if (tO == 3) { f *= 1 - kO * ei(pO); } else if (tO == 5) { f *= Math.max(0, 1 - bi(pO, kO * 3.4)); }"); }
        if (g.plx) { L.push("f *= pf * (1 + (lv > 0 ? mg * lv : 0));"); }
        L.push("mul(value, f);");
        return L.join("\n");
    };

    function offsetLines(g) {
        var L = ["var o = [0, 0], M = Math.max(thisComp.width, thisComp.height) * 0.5;"];
        if (g["in"]) { L.push("if (tI == 2) { var dI = kI * M * (1 - eo(pI)); o = [o[0] - Math.sin(aI) * dI, o[1] + Math.cos(aI) * dI]; }"); }
        if (g.out) { L.push("if (tO == 2) { var dO = kO * M * ei(pO); o = [o[0] + Math.sin(aO) * dO, o[1] - Math.cos(aO) * dO]; }"); }
        return L;
    }

    // Posici\u00F3n unida (un solo vector).
    AEF.positionExpression = function (g) {
        if (!g["in"] && !g.out && !g.wig && !g.plx) { return ""; }
        var L = header(g, true, true, true, true).concat(offsetLines(g));
        // sub() en vez de "-": restar arrays con operadores no es seguro en los dos motores de expresiones.
        if (g.wig) { L.push("var w = sub(wiggle(c(gW + " + q(P_FREQ) + "), aW), value); o = [o[0] + w[0], o[1] + w[1]];"); }
        L.push("var r = value.length > 2 ? [value[0] + o[0], value[1] + o[1], value[2]] : [value[0] + o[0], value[1] + o[1]];");
        if (g.plx) {
            L.push("var cx = thisComp.width / 2, cy = thisComp.height / 2;");
            L.push("r[0] = cx + (r[0] - cx) * pf; r[1] = cy + (r[1] - cy) * pf; if (r.length > 2) { r[2] = r[2] + zP; }");
        }
        L.push("r;");
        return L.join("\n");
    };

    // Posici\u00F3n con dimensiones separadas: una expresi\u00F3n por eje (0 = X, 1 = Y, 2 = Z).
    AEF.axisExpression = function (g, axis) {
        var moves = g["in"] || g.out || g.wig;
        if (axis === 2 ? !g.plx : (!moves && !g.plx)) { return ""; }
        var L = header(g, axis < 2, axis < 2, axis < 2, true);
        if (axis < 2) {
            L = L.concat(offsetLines(g));
            L.push("var r = value + o[" + axis + "];");
            if (g.wig) { L.push("r += wiggle(c(gW + " + q(P_FREQ) + "), aW) - value;"); }
            if (g.plx) { L.push("var cc = thisComp." + (axis === 0 ? "width" : "height") + " / 2; r = cc + (r - cc) * pf;"); }
        } else {
            L.push("var r = value + zP;");
        }
        L.push("r;");
        return L.join("\n");
    };

    AEF.blurExpression = function (g) {
        if (!g["in"] && !g.out) { return ""; }
        var L = header(g, true, true, false, false);
        L.push("var b = 0;");
        if (g["in"]) { L.push("if (tI == 4) { b += kI * 120 * (1 - eo(pI)); }"); }
        if (g.out) { L.push("if (tO == 4) { b += kO * 120 * ei(pO); }"); }
        L.push("b;");
        return L.join("\n");
    };

    /* ---------- Regenerar expresiones de una capa ---------- */

    AEF.rebuildLayer = function (layer, warnings) {
        var name = layer.name, g, pos, fx;

        // Migraci\u00F3n: quita los controles del Pop de la Fase 1 (sus expresiones se reemplazan abajo).
        AEF.removeEffectsStartingWith(layer, gp("Pop"));

        g = AEF.layerGroups(layer);

        // El desenfoque solo existe mientras haya Entrada o Salida.
        if (g["in"] || g.out) {
            AEF.ensureEffect(layer, "ADBE Gaussian Blur 2", blurName());
        }

        // Pedir propiedades DESPU\u00C9S de a\u00F1adir efectos (a\u00F1adir invalida referencias).
        AEF.writeExpression(AEF.transformProp(layer, "ADBE Opacity"), AEF.opacityExpression(g), name, warnings);
        AEF.writeExpression(AEF.transformProp(layer, "ADBE Scale"), AEF.scaleExpression(g), name, warnings);

        pos = AEF.transformProp(layer, "ADBE Position");
        if (pos && pos.dimensionsSeparated) {
            AEF.writeExpression(AEF.transformProp(layer, "ADBE Position_0"), AEF.axisExpression(g, 0), name, warnings);
            AEF.writeExpression(AEF.transformProp(layer, "ADBE Position_1"), AEF.axisExpression(g, 1), name, warnings);
            if (layer.threeDLayer) {
                AEF.writeExpression(AEF.transformProp(layer, "ADBE Position_2"), AEF.axisExpression(g, 2), name, warnings);
            }
        } else if (pos) {
            AEF.writeExpression(pos, AEF.positionExpression(g), name, warnings);
        }

        fx = AEF.findEffect(layer, blurName());
        if (fx) {
            if (g["in"] || g.out) {
                AEF.writeExpression(fx.property(1), AEF.blurExpression(g), name, warnings);
            } else {
                fx.remove();
            }
        }
        return g;
    };

    /* ---------- Aplicar grupos ---------- */

    // kind: "in" | "out". o: { preset, direction, duration, intensity, delay, start (s desde startTime) }
    AEF.applyAnimate = function (layer, kind, o, warnings) {
        var group = kind === "in" ? G_IN : G_OUT;
        AEF.ensureDropdown(layer, cn(group, P_TYPE), PRESET_ITEMS, PRESET_INDEX[o.preset] || 1);
        AEF.ensureSlider(layer, cn(group, P_START), o.start);
        AEF.ensureSlider(layer, cn(group, P_DELAY), o.delay);
        AEF.ensureSlider(layer, cn(group, P_DUR), o.duration);
        AEF.ensureSlider(layer, cn(group, P_INT), o.intensity);
        AEF.ensureAngle(layer, cn(group, P_DIR), (AEF.own(DIR_DEG, o.direction) ? DIR_DEG[o.direction] : 0));
        AEF.rebuildLayer(layer, warnings);
    };

    // o: { frequency, amplitude, start, duration }
    AEF.applyWiggle = function (layer, o, warnings) {
        AEF.ensureSlider(layer, cn(G_WIG, P_FREQ), o.frequency);
        AEF.ensureSlider(layer, cn(G_WIG, P_AMP), o.amplitude);
        AEF.ensureSlider(layer, cn(G_WIG, P_START), o.start);
        AEF.ensureSlider(layer, cn(G_WIG, P_DUR), o.duration);
        AEF.rebuildLayer(layer, warnings);
    };

    AEF.setParallaxLevel = function (layer, level, warnings) {
        AEF.ensureSlider(layer, cn(G_PLX, P_LEVEL), level);
        AEF.rebuildLayer(layer, warnings);
    };

    AEF.hasParallaxLevel = function (layer) { return !!AEF.findEffect(layer, cn(G_PLX, P_LEVEL)); };

    AEF.removeParallaxLevel = function (layer, warnings) {
        AEF.removeEffectsStartingWith(layer, gp(G_PLX));
        AEF.rebuildLayer(layer, warnings);
    };

    // Quita todo lo del plugin de una capa: controles, desenfoque y expresiones propias.
    AEF.removeOwn = function (layer, warnings) {
        var n = AEF.removeEffectsStartingWith(layer, "[" + AEF.config.prefix + "] ");
        AEF.rebuildLayer(layer, warnings);
        return n;
    };

}($.global.AEF));
