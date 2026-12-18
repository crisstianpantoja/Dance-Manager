/*
 * Acción de prueba (Fase 1): "Pop de entrada".
 * Demuestra el patrón que usará todo el motor:
 *   1) 1 ejecución = 1 Undo Group
 *   2) la animación nace en el playhead (comp.time)
 *   3) NO crea keyframes: crea controles "[PREFIJO] Pop: ..." y una expresión
 *      en Escala y Opacidad que los lee => se ajusta con sliders.
 *
 * args: { targets?: (string|number)[], intensity?: 0-100, duration?: s, delay?: s, stagger?: s }
 */
(function (AEF) {

    var GROUP = "Pop";
    var P_START = "Inicio";
    var P_DELAY = "Retraso";
    var P_DUR = "Duraci\u00F3n";
    var P_INT = "Intensidad";

    function scaleExpression(n) {
        return [
            "// " + n(GROUP) + " \u00B7 aj\u00FAstalo desde los controles del efecto",
            "var t0 = effect(\"" + n(P_START) + "\")(1) + effect(\"" + n(P_DELAY) + "\")(1);",
            "var d = Math.max(0.01, effect(\"" + n(P_DUR) + "\")(1));",
            "var k = effect(\"" + n(P_INT) + "\")(1) / 100;",
            "var p = Math.min(Math.max((time - t0) / d, 0), 1);",
            "var s = k * 3.4;",
            "var q = p - 1;",
            "var e = (p >= 1) ? 1 : 1 + (s + 1) * q * q * q + s * q * q;",
            "mul(value, e);"
        ].join("\n");
    }

    function opacityExpression(n) {
        return [
            "// " + n(GROUP) + " \u00B7 fundido de entrada",
            "var t0 = effect(\"" + n(P_START) + "\")(1) + effect(\"" + n(P_DELAY) + "\")(1);",
            "var d = Math.max(0.01, effect(\"" + n(P_DUR) + "\")(1)) * 0.4;",
            "value * Math.min(Math.max((time - t0) / d, 0), 1);"
        ].join("\n");
    }

    AEF.register("test_pop", function (args) {
        var comp = AEF.activeComp();
        var layers = AEF.resolveLayers(comp, args.targets);
        var intensity = AEF.num(args.intensity, 30, 0, 100);
        var duration = AEF.num(args.duration, 0.6, 0.05, 10);
        var delay = AEF.num(args.delay, 0, 0, 30);
        var stagger = AEF.num(args.stagger, 0.08, 0, 5);
        var playhead = comp.time;
        var n = function (param) { return AEF.controlName(GROUP, param); };

        return AEF.withUndo("Pop de entrada", function () {
            var applied = [], warnings = [], i, layer, start, scale, opacity;

            for (i = 0; i < layers.length; i++) {
                layer = layers[i];
                if (!AEF.transformProp(layer, "ADBE Scale")) {
                    warnings.push({ layer: layer.name, code: "NO_SCALE" });
                    continue;
                }
                start = playhead + i * stagger;

                // 1) Controles primero (añadir efectos invalida referencias previas)
                AEF.ensureSlider(layer, n(P_START), start);
                AEF.ensureSlider(layer, n(P_DELAY), delay);
                AEF.ensureSlider(layer, n(P_DUR), duration);
                AEF.ensureSlider(layer, n(P_INT), intensity);

                // 2) Luego las propiedades y sus expresiones
                scale = AEF.transformProp(layer, "ADBE Scale");
                opacity = AEF.transformProp(layer, "ADBE Opacity");
                scale.expression = scaleExpression(n);
                opacity.expression = opacityExpression(n);

                applied.push({ layer: layer.name, index: layer.index, start: start });
            }

            if (!applied.length) { AEF.fail("NOTHING_APPLIED", { warnings: warnings }); }

            return {
                action: "test_pop",
                summary: "Pop de entrada en " + applied.length + " capa(s)",
                applied: applied,
                warnings: warnings,
                params: { intensity: intensity, duration: duration, delay: delay, stagger: stagger, playhead: playhead }
            };
        });
    });

}($.global.AEF));
