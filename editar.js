const url = p => /^https?:/.test(p) ? p : "/" + p;
// Panel /editar de Kalma. Lee y guarda productos.json y precios.json a través de /api/editar.
(() => {
  const $ = (s) => document.querySelector(s);
  const CATS = ["Souvenirs", "Velas y aromas", "Jabones y yeso"];
  // el nombre visible de cada categoría se edita en Página → Inicio → "Sección N: nombre"
  const CAT_K = { "Souvenirs": "cat1.titulo", "Velas y aromas": "cat2.titulo", "Jabones y yeso": "cat3.titulo" };
  const nomCat = (c) => (W && (W.textos.find((t) => t.id === CAT_K[c]) || {}).valor) || c;
  const EVENTOS = ["Baby shower", "Bautismo y comunión", "Cumpleaños", "Fechas especiales"];
  const AROMAS = ["Sin aroma", "Frutilla", "Lavanda", "Vainilla", "Limón dulce", "Jazmín", "Rosas", "Tilo y magnolias", "Menta", "Durazno", "Chocolate y café", "Sandía", "Té verde y rosas", "Almendras e hibiscos", "Otro (consultanos)"];
  let clave = ""; // se pide siempre al abrir la página; no se guarda en el navegador
  sessionStorage.removeItem("kalmaClave");
  let P = null, G = null, W = null;
  const sucio = { "productos.json": false, "precios.json": false, "pagina.json": false };
  const ver = { "productos.json": 0, "precios.json": 0, "pagina.json": 0 }; // sube con cada cambio
  let SHA = {}; // versión de cada archivo que abrimos (para no pisar cambios de otra persona)

  async function api(accion, extra = {}) {
    const r = await fetch("/api/editar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion, clave, ...extra }) });
    const d = await r.json().catch(() => ({ error: "Respuesta inválida" }));
    if (!r.ok) throw Object.assign(new Error(d.error || "Error"), { status: r.status });
    return d;
  }

  function msg(t, tipo) { const m = $("#msg"); m.textContent = t; m.className = tipo || ""; }
  function marcar(archivo) { sucio[archivo] = true; ver[archivo]++; $("#guardar").disabled = false; msg("Tenés cambios sin guardar", ""); }
  window.addEventListener("beforeunload", (e) => { if (Object.values(sucio).some(Boolean)) { e.preventDefault(); e.returnValue = ""; } });

  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (k === "class") n.className = v;
      else if (v === true) n.setAttribute(k, "");
      else if (v !== false && v != null) n.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null) n.append(c.nodeType ? c : document.createTextNode(c));
    return n;
  }
  const uid = () => "f" + Math.random().toString(36).slice(2, 8);

  function campo(etiqueta, valor, alCambiar, tipo = "text") {
    const id = uid();
    const inp = tipo === "textarea" ? el("textarea", { id }) : el("input", { id, type: "text" });
    inp.value = valor || "";
    inp.addEventListener("input", () => alCambiar(inp.value));
    return [el("label", { for: id }, etiqueta), inp];
  }
  function check(etiqueta, valor, alCambiar) {
    const id = uid();
    const c = el("input", { id, type: "checkbox" });
    c.checked = !!valor;
    c.addEventListener("change", () => alCambiar(c.checked));
    return el("div", { class: "chk" }, c, el("label", { for: id, style: "margin:0;font-weight:400;color:var(--ink);font-size:15px" }, etiqueta));
  }

  // ---------- Fotos ----------
  function achicar(file) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const max = 1200, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => rej(new Error("No se pudo leer la foto. Probá con una foto JPG o PNG (las fotos HEIC del iPhone a veces no se pueden abrir en la computadora)."));
      img.src = URL.createObjectURL(file);
    });
  }
  function pedirFoto() {
    return new Promise((res) => {
      const f = $("#filePick");
      f.value = "";
      f.onchange = () => res(f.files[0] || null);
      f.click();
    });
  }

  // ---------- Productos ----------
  function tarjetaProducto(p, i) {
    const A = () => marcar("productos.json");
    const cuerpo = el("div");
    const sumImg = el("img", { src: url(p.fotos?.[0] || ""), alt: "" });
    const sumNom = el("b", {}, p.nombre || "Producto nuevo");
    const sumPre = el("small", {}, p.precio || "");
    const det = el("details", { class: "card" }, el("summary", {}, sumImg, el("div", {}, sumNom, sumPre)), cuerpo);

    cuerpo.append(
      ...campo("Nombre", p.nombre, (v) => { p.nombre = v; sumNom.textContent = v; A(); }),
      ...campo("Precio (ej: $90 · con aroma $110, o Consultanos por WhatsApp)", p.precio, (v) => { p.precio = v; sumPre.textContent = v; A(); }),
      ...campo("Descripción corta", p.texto, (v) => { p.texto = v; A(); }, "textarea"),
    );
    const idSel = uid();
    const sel = el("select", { id: idSel, onchange: () => { p.cat = sel.value; A(); } }, CATS.map((c) => el("option", { value: c, selected: c === p.cat }, nomCat(c))));
    cuerpo.append(el("label", { for: idSel }, "Sección"), sel);
    cuerpo.append(...campo("Etiqueta de promo (opcional, ej: Pack x10)", p.promo, (v) => { p.promo = v || undefined; A(); }));
    cuerpo.append(check("Lo más pedido (aparece destacado)", p.mas, (v) => { p.mas = v; A(); }));

    cuerpo.append(el("label", {}, "Eventos"));
    p.eventos = p.eventos || [];
    for (const ev of EVENTOS) cuerpo.append(check(ev, p.eventos.includes(ev), (v) => { p.eventos = v ? [...new Set([...p.eventos, ev])] : p.eventos.filter((x) => x !== ev); A(); }));

    p.op = p.op || { colores: true, aromas: null, cantidad: "Unidades", tarjeta: false };
    cuerpo.append(check("Lleva aroma (se elige al pedir)", Array.isArray(p.op.aromas) && p.op.aromas.length, (v) => { p.op.aromas = v ? AROMAS.slice() : null; A(); }));
    cuerpo.append(check("Se elige color", p.op.colores, (v) => { p.op.colores = v; A(); }));
    cuerpo.append(check("Lleva tarjetita", p.op.tarjeta, (v) => { p.op.tarjeta = v; A(); }));

    // fotos
    cuerpo.append(el("label", {}, "Fotos (la primera es la portada)"));
    const caja = el("div", { class: "fotos" });
    const pintar = () => {
      caja.replaceChildren();
      p.fotos = p.fotos || [];
      p.fotos.forEach((f, j) => caja.append(el("figure", {}, el("img", { src: url(f), alt: "" }),
        el("button", { type: "button", title: "Quitar foto", onclick: () => { p.fotos.splice(j, 1); sumImg.src = url(p.fotos[0] || ""); pintar(); A(); } }, "✕"))));
      const add = el("button", { type: "button", class: "addfoto", title: "Agregar foto" }, "+");
      add.addEventListener("click", async () => {
        const file = await pedirFoto(); if (!file) return;
        try {
          msg("Subiendo foto…", "");
          const data = await achicar(file);
          const r = await api("foto", { imagen: data });
          p.fotos.push(r.ruta);
          // la foto nueva todavía no está publicada: se muestra la copia local
          pintar(); caja.querySelectorAll("img")[p.fotos.length - 1].src = data;
          if (p.fotos.length === 1) sumImg.src = data;
          A(); msg("Foto subida. Acordate de guardar los cambios.", "okk");
        } catch (e) { msg(e.message, "err"); }
      });
      caja.append(add);
    };
    pintar();
    cuerpo.append(caja);

    cuerpo.append(el("div", { style: "margin-top:14px;text-align:right" },
      el("button", { type: "button", class: "del", onclick: () => {
        if (!confirm("¿Borrar «" + (p.nombre || "este producto") + "» de la web?")) return;
        P.productos.splice(i, 1); pintarProductos(); A();
      } }, "Borrar producto")));
    return det;
  }
  function pintarProductos() {
    $("#prods").replaceChildren(...P.productos.map(tarjetaProducto));
  }
  $("#addProd").addEventListener("click", () => {
    const nombre = prompt("Nombre del producto nuevo:");
    if (!nombre) return;
    let id = nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "producto";
    while (P.productos.some((x) => x.id === id)) id += "-2";
    P.productos.push({ id, nombre, cat: CATS[0], eventos: [], precio: "Consultanos por WhatsApp", mas: false, texto: "", fotos: [], op: { colores: true, aromas: null, cantidad: "Unidades", tarjeta: false } });
    pintarProductos();
    const last = $("#prods").lastElementChild; last.open = true; last.scrollIntoView({ behavior: "smooth" });
    marcar("productos.json");
  });

  async function subirFoto() {
    const file = await pedirFoto(); if (!file) return null;
    msg("Subiendo foto…", "");
    const data = await achicar(file);
    const r = await api("foto", { imagen: data });
    msg("Foto subida. Acordate de guardar los cambios.", "okk");
    return { ruta: r.ruta, data };
  }
  const leerArchivo = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  function fotoDeVideo(url) {
    return new Promise((res) => {
      const v = document.createElement("video"); v.muted = true; v.src = url; v.playsInline = true;
      v.addEventListener("loadeddata", () => { v.currentTime = Math.min(1, (v.duration || 2) / 2); });
      v.addEventListener("seeked", () => {
        const k = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight));
        const c = document.createElement("canvas"); c.width = v.videoWidth * k; c.height = v.videoHeight * k;
        c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.85));
      });
      v.addEventListener("error", () => res(null));
    });
  }

  // ---------- Página ----------
  function pintarPagina() {
    const A = () => marcar("pagina.json");
    const ini = W.inicio, raiz = $("#pag");
    raiz.replaceChildren();
    const tarjeta = (titulo, abierta, ...hijos) => { const d = el("details", { class: "card" }, el("summary", {}, el("div", {}, el("b", {}, titulo))), ...hijos); d.open = abierta; raiz.append(d); return d; };

    // orden del inicio
    const ol = el("ul", { class: "orden" });
    const pintarOrden = () => ol.replaceChildren(...ini.orden.map((s, i) => {
      const li = el("li", { class: s.visible === false ? "off" : "" }, el("span", {}, s.nombre));
      const vis = el("input", { type: "checkbox", title: "Mostrar", "aria-label": "Mostrar " + s.nombre }); vis.checked = s.visible !== false;
      vis.addEventListener("change", () => { s.visible = vis.checked; pintarOrden(); A(); });
      const mover = (d) => { const j = i + d; if (j < 0 || j >= ini.orden.length) return; [ini.orden[i], ini.orden[j]] = [ini.orden[j], ini.orden[i]]; pintarOrden(); A(); };
      li.append(el("label", { class: "chk", style: "margin:0" }, vis, "Ver"), el("button", { type: "button", title: "Subir", onclick: () => mover(-1) }, "↑"), el("button", { type: "button", title: "Bajar", onclick: () => mover(1) }, "↓"));
      return li;
    }));
    pintarOrden();
    tarjeta("Orden de la página de inicio", false, el("p", { class: "hint" }, "Con ↑ y ↓ cambiás el orden. Si destildás \"Ver\", esa parte no se muestra."), ol);

    // video
    const prev = el("video", { class: "prev", src: url(ini.video.src), poster: ini.video.poster ? url(ini.video.poster) : "", muted: true, controls: true, playsinline: true });
    const bVid = el("button", { type: "button", class: "pri", style: "margin-top:10px" }, "Cambiar video");
    bVid.addEventListener("click", () => {
      const f = $("#vidPick"); f.value = "";
      f.onchange = async () => {
        const file = f.files[0]; if (!file) return;
        if (file.size > 4 * 1024 * 1024) { msg("El video pesa " + (file.size / 1048576).toFixed(1) + " MB. Tiene que pesar menos de 4 MB: probá uno más corto.", "err"); return; }
        try {
          bVid.disabled = true; msg("Subiendo video… puede tardar un poco", "");
          const data = await leerArchivo(file);
          const r = await api("video", { video: data.replace(/^data:video\/[^;]+/, "data:" + (file.type || "video/mp4")) });
          ini.video.src = r.ruta;
          const local = URL.createObjectURL(file); prev.src = local;
          const poster = await fotoDeVideo(local);
          if (poster) { const rp = await api("foto", { imagen: poster }); ini.video.poster = rp.ruta; prev.poster = poster; }
          A(); msg("Video subido. Acordate de guardar los cambios.", "okk");
        } catch (e) { msg(e.message, "err"); } finally { bVid.disabled = false; }
      };
      f.click();
    });
    tarjeta("Video de arriba (portada)", false, prev, el("p", { class: "hint" }, "Video corto, de menos de 4 MB. Se reproduce solo y sin sonido."), bVid);

    // carrusel
    const lc = el("div");
    const pintarCarr = () => lc.replaceChildren(...ini.carrusel.map((c, i) => {
      const t = el("input", { type: "text", placeholder: "Texto sobre la foto (opcional)" }); t.value = c.texto || "";
      t.addEventListener("input", () => { c.texto = t.value; A(); });
      const mover = (d) => { const j = i + d; if (j < 0 || j >= ini.carrusel.length) return; [ini.carrusel[i], ini.carrusel[j]] = [ini.carrusel[j], ini.carrusel[i]]; pintarCarr(); A(); };
      return el("div", { class: "carr" }, el("img", { src: c._data || url(c.foto), alt: "" }), t,
        el("button", { type: "button", onclick: () => mover(-1), title: "Subir" }, "↑"), el("button", { type: "button", onclick: () => mover(1), title: "Bajar" }, "↓"),
        el("button", { type: "button", class: "del", title: "Quitar", onclick: () => { ini.carrusel.splice(i, 1); pintarCarr(); A(); } }, "✕"));
    }));
    pintarCarr();
    tarjeta("Carrusel de fotos", false, lc, el("button", { type: "button", onclick: async () => {
      try { const r = await subirFoto(); if (!r) return; ini.carrusel.push({ foto: r.ruta, texto: "", _data: r.data }); pintarCarr(); A(); } catch (e) { msg(e.message, "err"); }
    } }, "+ Agregar foto"));

    // pedidos
    const gp = el("div", { class: "fotos" });
    const locales = {};
    const pintarPed = () => {
      gp.replaceChildren(...ini.pedidos.map((f, j) => el("figure", {}, el("img", { src: locales[f] || url(f), alt: "" }),
        el("button", { type: "button", title: "Quitar foto", onclick: () => { ini.pedidos.splice(j, 1); pintarPed(); A(); } }, "✕"))));
      const add = el("button", { type: "button", class: "addfoto", title: "Agregar foto" }, "+");
      add.addEventListener("click", async () => { try { const r = await subirFoto(); if (!r) return; locales[r.ruta] = r.data; ini.pedidos.push(r.ruta); pintarPed(); A(); } catch (e) { msg(e.message, "err"); } });
      gp.append(add);
    };
    pintarPed();
    tarjeta("Fotos de \"Pedidos que armamos\"", false, gp);

    // textos por página
    const paginas = [...new Set(W.textos.map((c) => c.pagina))];
    for (const pg of paginas) {
      const cuerpo = el("div");
      for (const c of W.textos.filter((x) => x.pagina === pg)) {
        const id = uid();
        if (c.tipo === "linea" || c.tipo === "parrafo") cuerpo.append(...campo(/^cat[123]\.titulo$/.test(c.id) ? c.etiqueta.replace("Sección", "Categoría") + " (cambia también el menú, el pie de página y la categoría de los productos)" : c.etiqueta, c.valor, (v) => { c.valor = v; A(); }, c.tipo === "parrafo" ? "textarea" : "text"));
        else if (c.tipo === "lista") {
          const ta = el("textarea", { id }); ta.value = (c.valor || []).join("\n");
          ta.addEventListener("input", () => { c.valor = ta.value.split("\n").map((x) => x.trim()).filter(Boolean); A(); });
          cuerpo.append(el("label", { for: id }, c.etiqueta), ta, el("p", { class: "hint" }, "Un renglón por cada punto. Para negrita: **así**."));
        } else if (c.tipo === "imagen") {
          const im = el("img", { src: url(c.valor), alt: "", style: "width:120px;height:90px;object-fit:cover;border-radius:8px;display:block;margin:4px 0" });
          cuerpo.append(el("label", {}, c.etiqueta), im, el("button", { type: "button", onclick: async () => {
            try { const r = await subirFoto(); if (!r) return; c.valor = r.ruta; im.src = r.data; A(); } catch (e) { msg(e.message, "err"); }
          } }, "Cambiar foto"));
        } else if (c.tipo === "faq") {
          const caja = el("div");
          const pintarFaq = () => caja.replaceChildren(...c.valor.map((q, i) => el("div", { style: "border-top:1px solid var(--line);margin-top:10px;padding-top:6px" },
            ...campo("Pregunta " + (i + 1), q.pregunta, (v) => { q.pregunta = v; A(); }),
            ...campo("Respuesta", q.respuesta, (v) => { q.respuesta = v; A(); }, "textarea"),
            el("button", { type: "button", class: "del", onclick: () => { c.valor.splice(i, 1); pintarFaq(); A(); } }, "Quitar pregunta"))));
          pintarFaq();
          cuerpo.append(el("label", {}, c.etiqueta), caja, el("button", { type: "button", style: "margin-top:8px", onclick: () => { c.valor.push({ pregunta: "", respuesta: "" }); pintarFaq(); A(); } }, "+ Agregar pregunta"));
        }
      }
      tarjeta("Textos: " + pg, false, cuerpo);
    }
  }

  // ---------- Precios ----------
  function pintarGrupos() {
    const A = () => marcar("precios.json");
    $("#grupos").replaceChildren(...G.grupos.map((g) => {
      const tb = el("tbody");
      const fila = (it, k) => el("tr", {},
        el("td", {}, inp(it.nombre, (v) => { it.nombre = v; A(); }, "Producto")),
        el("td", { style: "width:26%" }, inp(it.precio1, (v) => { it.precio1 = v; A(); }, g.col1 || "Precio")),
        g.col2 ? el("td", { style: "width:26%" }, inp(it.precio2, (v) => { it.precio2 = v; A(); }, g.col2)) : null,
        el("td", {}, el("button", { type: "button", class: "del", title: "Quitar", onclick: () => { g.items.splice(k, 1); pintarGrupos(); A(); } }, "✕")));
      const pintarFilas = () => tb.replaceChildren(...g.items.map(fila));
      pintarFilas();
      const head = el("tr", {}, el("td", {}, el("small", {}, "Producto")), el("td", {}, el("small", {}, g.col1 || "Precio")), g.col2 ? el("td", {}, el("small", {}, g.col2)) : null, el("td"));
      const tit = el("b", {}, g.titulo);
      return el("details", { class: "card" }, el("summary", {}, el("div", {}, tit, el("small", {}, g.items.length + " productos"))),
        ...campo("Título de la lista", g.titulo, (v) => { g.titulo = v; tit.textContent = v; A(); }),
        el("table", { class: "pl" }, el("thead", {}, head), tb),
        el("button", { type: "button", style: "margin-top:8px", onclick: () => { g.items.push({ nombre: "", precio1: "", ...(g.col2 ? { precio2: "" } : {}) }); pintarFilas(); A(); } }, "+ Agregar fila"));
    }));
    function inp(v, f, ph) { const i = el("input", { type: "text", placeholder: ph, "aria-label": ph }); i.value = v || ""; i.addEventListener("input", () => f(i.value)); return i; }
  }

  // ---------- Pestañas y guardado ----------
  function pestaña(cual) {
    for (const [t, s] of [["#tProd", "#secProd"], ["#tPrec", "#secPrec"], ["#tPag", "#secPag"]]) {
      $(t).setAttribute("aria-pressed", t === cual); $(s).classList.toggle("hidden", t !== cual);
    }
  }
  $("#tProd").addEventListener("click", () => pestaña("#tProd"));
  $("#tPrec").addEventListener("click", () => pestaña("#tPrec"));
  $("#tPag").addEventListener("click", () => pestaña("#tPag"));

  function limpiarProductos() {
    for (const p of P.productos) { if (!p.promo) delete p.promo; if (!p.eventos?.length) p.eventos = []; }
  }
  async function guardarArchivo(archivo, datos) {
    const v = ver[archivo];
    const r = await api("guardar", { archivo, datos, base: SHA[archivo] });
    if (r.sha) SHA[archivo] = r.sha;
    if (ver[archivo] === v) sucio[archivo] = false; // si cambiaron algo mientras guardaba, queda pendiente
  }
  $("#guardar").addEventListener("click", async () => {
    const b = $("#guardar"); b.disabled = true; msg("Guardando…", "");
    try {
      const vacia = CATS.find((c) => W.textos.some((t) => t.id === CAT_K[c] && !String(t.valor || "").trim()));
      if (vacia) throw new Error("Una categoría quedó sin nombre (Página → Textos: Inicio → Categoría). Escribile un nombre antes de guardar.");
      if (sucio["productos.json"]) { limpiarProductos(); await guardarArchivo("productos.json", P); }
      if (sucio["precios.json"]) {
        let quitadas = 0;
        for (const g of G.grupos) { const n = g.items.length; g.items = g.items.filter((it) => [it.nombre, it.precio1, it.precio2].some((x) => String(x || "").trim())); quitadas += n - g.items.length; }
        await guardarArchivo("precios.json", G); if (quitadas) pintarGrupos();
      }
      if (sucio["pagina.json"]) await guardarArchivo("pagina.json", JSON.parse(JSON.stringify(W, (k, v) => (k === "_data" ? undefined : v))));
      if (Object.values(sucio).some(Boolean)) { b.disabled = false; msg("Guardado, pero hiciste cambios mientras guardaba: tocá Guardar otra vez.", ""); return; }
      msg("¡Guardado! La web se actualiza en unos minutos (hasta 5).", "okk");
    } catch (e) {
      b.disabled = false;
      msg(e.status === 401 ? "La contraseña cambió. Volvé a entrar." : e.message, "err");
    }
  });

  // ---------- Entrar ----------
  async function cargar() {
    const d = await api("leer");
    P = d["productos.json"]; G = d["precios.json"]; W = d["pagina.json"]; SHA = d._sha || {};
    pintarProductos(); pintarGrupos(); pintarPagina();
    $("#login").classList.add("hidden"); $("#app").classList.remove("hidden");
  }
  $("#fLogin").addEventListener("submit", async (e) => {
    e.preventDefault();
    clave = $("#clave").value; $("#loginMsg").textContent = "Entrando…";
    try { await cargar(); $("#clave").value = ""; }
    catch (err) { $("#loginMsg").textContent = err.message; }
  });
  $("#salir").addEventListener("click", () => {
    if (Object.values(sucio).some(Boolean) && !confirm("Tenés cambios sin guardar. ¿Salir igual?")) return;
    for (const k in sucio) sucio[k] = false;
    clave = ""; location.href = "/";
  });
})();
