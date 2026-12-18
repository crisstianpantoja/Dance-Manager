/*
 * Punto de entrada ExtendScript. Lo carga el manifiesto (ScriptPath) y,
 * por seguridad, también el panel si detecta que AEF no existe.
 * Volver a ejecutarlo recarga todo (útil en desarrollo: Ajustes > Recargar motor).
 */
(function () {
    var root = File($.fileName).parent.fsName;
    var files = [
        "lib/json.jsx",
        "core.jsx",
        "actions/diagnostics.jsx",
        "actions/test_pop.jsx"
    ];
    for (var i = 0; i < files.length; i++) {
        $.evalFile(new File(root + "/" + files[i]));
    }
}());
