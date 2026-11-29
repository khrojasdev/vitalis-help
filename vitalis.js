/* Vitalis Help · capa de voz sobre la ficha clínica
   La ficha clínica (ingreso, lista de pacientes y atención) es el sistema de la clínica.
   Vitalis Help es el producto de este proyecto: un asistente de voz que se enciende con su botón
   (presente en todas las vistas) y ayuda a llenar la ficha. Todo lo que es de Vitalis Help usa su
   color y su logo; lo demás es la ficha.

   Apagado: la ficha se usa a mano, sin micrófonos.
   Encendido: aparecen el dictado de la atención completa, los comandos de voz, el micrófono de cada
   recuadro, el diagnóstico asistido (SNOMED CT y CIE-11) y la búsqueda de pacientes por voz.
   El estado se recuerda mientras dure la sesión del navegador. */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  var fab = $("vhFab"), panel = $("vhPanel");
  if (!fab || !panel) return;
  var CLAVE = "vitalis_help_activo";
  function leer() { try { return sessionStorage.getItem(CLAVE) === "1"; } catch (e) { return false; } }
  function guardar(v) { try { sessionStorage.setItem(CLAVE, v ? "1" : "0"); } catch (e) {} }
  var activo = leer();

  /* ---- Encendido / apagado ---- */
  function pintar() {
    document.body.classList.toggle("vh-on", activo);
    fab.classList.toggle("on", activo);
    $("vhFabEstado").textContent = activo ? "Activo" : "Apagado";
    $("vhEstadoTxt").textContent = activo ? "Activo: la voz puede llenar la ficha" : "Apagado: la ficha se usa a mano";
    $("vhToggle").textContent = activo ? "Apagar" : "Encender";
    fab.setAttribute("aria-label", "Vitalis Help, " + (activo ? "activo" : "apagado") + ". Abrir panel");
  }
  function detenerVoz() {
    if (window.VitalisDictado) window.VitalisDictado.detener();
    if (window.VitalisFicha) window.VitalisFicha.detenerTodo();
    if (buscarRec) { try { buscarRec.abort(); } catch (e) {} buscarRec = null; }
  }
  function encender(v) {
    if (activo === v) return;
    activo = v; guardar(v); if (!v) detenerVoz(); pintar();
  }
  window.VitalisHelp = { encender: function () { encender(true); }, activo: function () { return activo; } };

  /* ---- Panel ---- */
  function abrir(ver) {
    panel.hidden = !ver; fab.setAttribute("aria-expanded", String(ver));
    document.body.classList.toggle("vh-panel-abierto", ver);
    if (ver) { pestaña(pestañaActual); var x = $("vhCerrar"); if (x) x.focus(); }
  }
  // Al pulsar el botón se enciende todo y se abre el panel; si ya está abierto, se cierra (sigue encendido)
  fab.addEventListener("click", function () { if (panel.hidden) { encender(true); abrir(true); } else abrir(false); });
  $("vhCerrar").addEventListener("click", function () { abrir(false); fab.focus(); });
  $("vhToggle").addEventListener("click", function () { encender(!activo); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { abrir(false); fab.focus(); } });

  /* ---- Pestañas (solo en la ficha) ---- */
  var pestañaActual = (panel.querySelector(".vh-tabs [aria-selected=true]") || {}).getAttribute ? panel.querySelector(".vh-tabs [aria-selected=true]").getAttribute("data-tab") : null;
  function pestaña(nombre) {
    if (!nombre) return; pestañaActual = nombre;
    panel.querySelectorAll(".vh-tabs [data-tab]").forEach(function (b) { b.setAttribute("aria-selected", String(b.getAttribute("data-tab") === nombre)); });
    panel.querySelectorAll(".vh-tab").forEach(function (t) { t.hidden = t.getAttribute("data-panel") !== nombre; });
    if (nombre === "dictado" && window.VitalisDictado) window.VitalisDictado.preparar();
    if (nombre === "micro" && window.VitalisMicrofono) window.VitalisMicrofono.listar();
    if (nombre === "dx") estadoCie();
  }
  panel.querySelectorAll(".vh-tabs [data-tab]").forEach(function (b) { b.addEventListener("click", function () { pestaña(b.getAttribute("data-tab")); }); });

  /* ---- Ficha: lo que usa la voz enciende Vitalis Help ---- */
  var F = window.VitalisFicha;
  if (F) {
    // Tecla L o botón del micrófono de dictado: enciende Vitalis Help y app.js empieza a grabar
    window.addEventListener("keydown", function (e) {
      var t = e.target, escribiendo = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (!activo && !escribiendo && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "l" || e.key === "L")) encender(true);
    }, true);
    // «Analizar con Vitalis Help» y los micrófonos del diagnóstico también lo encienden
    document.addEventListener("click", function (e) { if (!activo && e.target.closest && e.target.closest("#analyze, #mic, #sampleBtn")) encender(true); }, true);
    $("vhIrDx").addEventListener("click", function () { F.showSec("diagnostico"); if (innerWidth < 1100) abrir(false); });
    // En pantallas chicas, «Revisar» cierra el panel para ver la ficha
    panel.addEventListener("click", function (e) { if (e.target.closest("[data-ir]") && innerWidth < 1100) abrir(false); });
  }
  function estadoCie() {
    var el = $("vhCie"); if (!el || !F) return;
    var est = F.cie11Estado(), txt = {
      "on": "CIE-11 conectada: los códigos se piden a la OMS a través del servidor.",
      "sin clave": "CIE-11: el servidor está iniciado, pero falta la clave de la OMS en el archivo .env.",
      "sin conexion": "CIE-11 no disponible aquí: se necesita el servidor con la clave de la OMS (iniciar.bat en el computador, o el servidor publicado). SNOMED CT funciona igual.",
      "probando": "Revisando la conexión con la CIE-11…"
    }[est] || "Revisando la conexión con la CIE-11…";
    el.textContent = txt; el.className = "vh-cie " + (est === "on" ? "ok" : est === "probando" ? "" : "warn");
    if (est === "probando") setTimeout(estadoCie, 800);
  }

  /* ---- Lista de pacientes: buscar y atender por voz ---- */
  var buscarRec = null, micB = $("vhBuscarMic");
  if (micB) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    function estadoB(t, warn) { var e = $("vhBuscarEstado"); e.textContent = t; e.className = "dict-estado" + (warn ? " warn" : ""); }
    function normal(t) { return String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[.,;:!?]/g, " ").replace(/\s+/g, " ").trim(); }
    micB.addEventListener("click", function () {
      if (buscarRec) { try { buscarRec.stop(); } catch (e) {} return; }
      if (!SR) { estadoB("Este navegador no permite dictado por voz. Use Google Chrome o Microsoft Edge.", true); return; }
      encender(true);
      var r = new SR(); r.lang = "es-CL"; r.interimResults = true; r.continuous = false; buscarRec = r;
      micB.classList.add("on"); estadoB("Escuchando…");
      r.onresult = function (e) {
        var x = e.results[e.results.length - 1], dicho = x[0].transcript;
        estadoB("«" + dicho + "»");
        if (!x.isFinal) return;
        var n = normal(dicho), atender = /^(?:atender|atiende|atienda|abrir|abre|abra)(?: a| al| la| el| ficha de| a la paciente| al paciente)?\s+/.test(n);
        var q = n.replace(/^(?:atender|atiende|atienda|abrir|abre|abra|buscar|busca|busque)(?: a| al| la| el| ficha de| a la paciente| al paciente)?\s+/, "").replace(/\bguion\b/g, "-");
        var inp = $("buscar"); inp.value = q; inp.dispatchEvent(new Event("input", { bubbles: true }));
        var filas = Array.prototype.filter.call(document.querySelectorAll("[data-atender]"), function (b) { return b.offsetParent !== null; });
        if (atender && filas.length === 1) { estadoB("Abriendo la atención…"); filas[0].click(); }
        else if (atender && filas.length > 1) estadoB("Hay " + filas.length + " pacientes con «" + q + "». Diga el apellido o el RUT.", true);
        else if (!filas.length) estadoB("No encontré pacientes con «" + q + "».", true);
        else estadoB(filas.length === 1 ? "Encontré 1 paciente. Diga «atender a " + q + "» o pulse Atender." : "Encontré " + filas.length + " pacientes.");
      };
      r.onerror = function (e) { if (e.error !== "no-speech" && e.error !== "aborted") estadoB(e.error === "not-allowed" ? "No hay permiso para usar el micrófono." : "Error de reconocimiento: " + e.error, true); };
      r.onend = function () { buscarRec = null; micB.classList.remove("on"); };
      try { r.start(); } catch (err) { buscarRec = null; micB.classList.remove("on"); }
    });
  }

  if (document.querySelector(".demo")) document.body.classList.add("con-demo");
  pintar();
  // La primera vez que se ve, el botón llama la atención con un pulso suave
  try { if (!localStorage.getItem("vitalis_help_visto")) { fab.classList.add("pulso"); localStorage.setItem("vitalis_help_visto", "1"); } } catch (e) {}
})();
