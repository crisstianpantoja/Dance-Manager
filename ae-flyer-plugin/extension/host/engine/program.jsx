/*
 * Motor DSL: run_program.
 *   1) Valida con DSL.validate (el mismo validador que usa el panel y usar\u00E1 el backend).
 *   2) Resuelve TODAS las capas destino antes de tocar nada (si falta una, no se aplica nada).
 *   3) Ejecuta las acciones en orden dentro de UN Undo Group.
 * Las acciones de fases siguientes se omiten con aviso (no rompen el programa).
 */
(function (AEF) {

    var EX = {};
    AEF.executors = EX;

    function namesOf(items) {
        var out = [], i;
        for (i = 0; i < items.length && i < 4; i++) { out.push(items[i].layer); }
        if (items.length > 4) { out.push("y " + (items.length - 4) + " m\u00E1s"); }
        return out.join(", ");
    }

    function animate(kind) {
        return function (comp, layers, p, base, warnings) {
            var applied = [], i, l, k = 0;
            for (i = 0; i < layers.length; i++) {
                l = layers[i];
                if (!AEF.canAnimate(l)) { warnings.push({ layer: l.name, code: "NO_TRANSFORM" }); continue; }
                AEF.applyAnimate(l, kind, {
                    preset: p.preset, direction: p.direction, duration: p.duration, intensity: p.intensity,
                    delay: p.delay + k * p.stagger, start: base - l.startTime
                }, warnings);
                applied.push({ layer: l.name, index: l.index, start: base + p.delay + k * p.stagger });
                k++;
            }
            return applied;
        };
    }

    EX.animate_in = animate("in");
    EX.animate_out = animate("out");

    EX.wiggle = function (comp, layers, p, base, warnings) {
        var applied = [], i, l;
        for (i = 0; i < layers.length; i++) {
            l = layers[i];
            if (!AEF.canAnimate(l)) { warnings.push({ layer: l.name, code: "NO_TRANSFORM" }); continue; }
            AEF.applyWiggle(l, { frequency: p.frequency, amplitude: p.amplitude, start: base - l.startTime, duration: p.duration }, warnings);
            applied.push({ layer: l.name, index: l.index, start: base });
        }
        return applied;
    };

    EX.parallax = function (comp, layers, p, base, warnings) {
        return AEF.applyParallax(comp, layers, { depth: p.depth, margin: p.margin }, warnings);
    };

    EX.camera_move = function (comp, layers, p, base, warnings) {
        var g = AEF.applyCameraMove(comp, { move: p.move, start: base, duration: p.duration, intensity: p.intensity, frequency: p.frequency }, warnings);
        return [{ layer: AEF.rigName() + " \u00B7 " + g, start: base }];
    };

    EX.camera_cut = function (comp, layers, p, base, warnings) {
        var names = AEF.applyCameraCut(comp, layers, { start: base, hold: p.hold, transition: p.transition, zoom: p.zoom, return_wide: p.return_wide }, warnings);
        var out = [], i;
        for (i = 0; i < names.length; i++) { out.push({ layer: names[i], start: base + i * p.hold }); }
        return out;
    };

    EX.set_timing = function (comp, layers, p, base, warnings) {
        var old = comp.duration, i, l, frame = comp.frameDuration, changed = [];
        if (p.duration > 0 && Math.abs(p.duration - old) > frame / 2) {
            comp.duration = p.duration;
            changed.push({ layer: comp.name + " \u2192 " + p.duration + " s" });
            if (p.fit_layers) {
                for (i = 1; i <= comp.numLayers; i++) {
                    l = comp.layer(i);
                    // Solo las capas que terminaban en el final anterior (o lo pasaban).
                    if (l.outPoint >= old - frame) {
                        try { l.outPoint = p.duration; } catch (e) { warnings.push({ layer: l.name, code: "CANNOT_EXTEND" }); }
                        if (l.outPoint < p.duration - frame) { warnings.push({ layer: l.name, code: "CANNOT_EXTEND" }); }
                    }
                }
            }
        }
        if (p.work_area) {
            comp.workAreaStart = 0;
            comp.workAreaDuration = comp.duration;
        }
        return changed;
    };

    AEF.register("run_program", function (args) {
        var v = DSL.validate(args.program), comp, base0, plan = [], skipped = [], i, a, spec, label;
        if (!v.ok) { AEF.fail("INVALID_PROGRAM", { errors: v.errors }); }
        comp = AEF.activeComp();
        base0 = comp.time;

        for (i = 0; i < v.program.actions.length; i++) {
            a = v.program.actions[i];
            spec = DSL.ACTIONS[a.type];
            if (!EX[a.type]) { skipped.push({ type: a.type, label: spec.label, phase: spec.phase }); continue; }
            plan.push({ a: a, layers: spec.target === "layers" ? AEF.resolveLayers(comp, a.target) : null });
        }
        if (!plan.length) { AEF.fail("NOT_IMPLEMENTED", { skipped: skipped }); }

        label = plan.length === 1 ? DSL.ACTIONS[plan[0].a.type].label : plan.length + " acciones";

        return AEF.withUndo(label, function () {
            var results = [], j, step, warnings, applied, summary;
            for (j = 0; j < plan.length; j++) {
                step = plan[j];
                warnings = [];
                applied = EX[step.a.type](comp, step.layers, step.a.params, base0 + step.a.at, warnings);
                summary = DSL.describe(step.a);
                if (step.layers && applied.length) { summary += " \u2014 " + namesOf(applied); }
                results.push({ type: step.a.type, summary: summary, at: base0 + step.a.at, applied: applied, warnings: warnings });
            }
            return {
                action: "run_program",
                summary: plan.length === 1 ? results[0].summary : plan.length + " acciones aplicadas",
                results: results,
                skipped: skipped,
                validation: v.warnings
            };
        });
    });

    AEF.register("camera_remove", function () {
        var comp = AEF.activeComp();
        return AEF.withUndo("Quitar c\u00E1mara y parallax", function () {
            var warnings = [], r = AEF.removeCamera(comp, warnings);
            if (!r.removedRig && !r.removedCamera && !r.layers) { AEF.fail("NOTHING_TO_REMOVE"); }
            return {
                action: "camera_remove",
                summary: "C\u00E1mara y parallax quitados" + (r.layers ? " (" + r.layers + " capas vuelven a 2D)" : ""),
                results: [], warnings: warnings
            };
        });
    });

}($.global.AEF));
