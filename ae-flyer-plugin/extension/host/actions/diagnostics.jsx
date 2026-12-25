/*
 * Diagnóstico: versión de AE, composición activa y capas detectadas con su rol.
 * No modifica el proyecto (no abre Undo Group). Sin composición devuelve comp:null.
 */
(function (AEF) {

    function compInfo(comp) {
        var layers = [], i, l, selected = {}, sel = comp.selectedLayers;
        for (i = 0; i < sel.length; i++) { selected[sel[i].index] = true; }
        var roles = AEF.compRoles(comp), r;
        for (i = 1; i <= comp.numLayers; i++) {
            l = comp.layer(i);
            r = roles[i] || { role: null, source: "name" };
            layers.push({
                index: l.index,
                name: l.name,
                type: AEF.layerType(l),
                role: r.role,
                roleSource: r.source,
                own: AEF.isOwnLayer(l),
                content: AEF.isContentLayer(l),
                threeD: !!l.threeDLayer,
                selected: !!selected[l.index]
            });
        }
        return {
            name: comp.name,
            width: comp.width,
            height: comp.height,
            fps: comp.frameRate,
            duration: comp.duration,
            time: comp.time,
            layers: layers
        };
    }

    AEF.register("ping", function () {
        var comp = null, item;
        if (app.project) {
            item = app.project.activeItem;
            if (item && item instanceof CompItem) { comp = compInfo(item); }
        }
        var engine = null;
        try { engine = app.project ? app.project.expressionEngine : null; } catch (e) { engine = null; }
        return {
            pluginVersion: AEF.VERSION,
            prefix: AEF.config.prefix,
            aeVersion: app.version,
            os: $.os,
            expressionEngine: engine,
            projectName: (app.project && app.project.file) ? app.project.file.name : null,
            comp: comp
        };
    });

    // Versión liviana para refrescar el chip de composición cada pocos segundos.
    AEF.register("comp_brief", function () {
        var item = app.project ? app.project.activeItem : null;
        if (!item || !(item instanceof CompItem)) { return { comp: null }; }
        return { comp: { name: item.name, width: item.width, height: item.height, id: item.id } };
    });

}($.global.AEF));
