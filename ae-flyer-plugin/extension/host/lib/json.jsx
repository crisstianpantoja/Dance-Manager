/*
 * JSON mínimo para ExtendScript (ES3 no trae JSON nativo).
 * Solo se define si el motor no lo tiene. Escapa todo lo que no es ASCII
 * como \uXXXX para que tildes y ñ viajen sin problemas de codificación.
 */
if (typeof JSON !== "object") { JSON = {}; }

(function () {
    function pad4(n) { var s = n.toString(16); while (s.length < 4) { s = "0" + s; } return s; }

    function quote(str) {
        var out = "\"", i, c, code;
        for (i = 0; i < str.length; i++) {
            c = str.charAt(i);
            code = str.charCodeAt(i);
            if (c === "\"") { out += "\\\""; }
            else if (c === "\\") { out += "\\\\"; }
            else if (c === "\n") { out += "\\n"; }
            else if (c === "\r") { out += "\\r"; }
            else if (c === "\t") { out += "\\t"; }
            else if (code < 32 || code > 126) { out += "\\u" + pad4(code); }
            else { out += c; }
        }
        return out + "\"";
    }

    function isArray(v) { return Object.prototype.toString.call(v) === "[object Array]"; }

    function str(v) {
        var t = typeof v, parts, k, i, s;
        if (v === null || t === "undefined" || t === "function") { return "null"; }
        if (t === "number") { return isFinite(v) ? String(v) : "null"; }
        if (t === "boolean") { return v ? "true" : "false"; }
        if (t === "string") { return quote(v); }
        if (isArray(v)) {
            parts = [];
            for (i = 0; i < v.length; i++) { parts.push(str(v[i])); }
            return "[" + parts.join(",") + "]";
        }
        parts = [];
        for (k in v) {
            if (Object.prototype.hasOwnProperty.call(v, k)) {
                if (typeof v[k] === "function" || typeof v[k] === "undefined") { continue; }
                s = str(v[k]);
                parts.push(quote(k) + ":" + s);
            }
        }
        return "{" + parts.join(",") + "}";
    }

    // Siempre usamos nuestro stringify (garantiza el escape ASCII).
    JSON.aefStringify = str;
    if (typeof JSON.stringify !== "function") { JSON.stringify = str; }

    if (typeof JSON.parse !== "function") {
        JSON.parse = function (text) {
            var s = String(text);
            // Validación al estilo json2: solo se evalúa si es JSON puro.
            var check = s.replace(/\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4})/g, "@")
                .replace(/"[^"\\\n\r]*"|true|false|null|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?/g, "]")
                .replace(/(?:^|:|,)(?:\s*\[)+/g, "");
            if (!/^[\],:{}\s]*$/.test(check)) { throw new Error("JSON inv\u00E1lido"); }
            return eval("(" + s + ")");
        };
    }
}());
