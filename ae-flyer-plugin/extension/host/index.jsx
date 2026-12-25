/*
 * Punto de entrada ExtendScript. Lo carga el manifiesto (ScriptPath) y,
 * por seguridad, también el panel si detecta que AEF no existe o es otra versión.
 * Volver a ejecutarlo recarga todo (Ajustes > Recargar motor).
 */
(function () {
    var hostDir = File($.fileName).parent;
    var files = [
        hostDir.parent.fsName + "/shared/dsl.js",   // DSL compartido con el panel y el backend
        hostDir.fsName + "/lib/json.jsx",
        hostDir.fsName + "/core.jsx",
        hostDir.fsName + "/engine/roles.jsx",
        hostDir.fsName + "/engine/layer_fx.jsx",
        hostDir.fsName + "/engine/camera.jsx",
        hostDir.fsName + "/engine/program.jsx",
        hostDir.fsName + "/actions/diagnostics.jsx",
        hostDir.fsName + "/actions/tools.jsx"
    ];
    for (var i = 0; i < files.length; i++) {
        $.evalFile(new File(files[i]));
    }
}());
