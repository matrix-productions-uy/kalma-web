// Panel /editar de Kalma. Lee y guarda productos.json y precios.json a través de /api/editar.
(() => {
  const $ = (s) => document.querySelector(s);
  const CATS = ["Souvenirs", "Velas y aromas", "Jabones y yeso"];
  const EVENTOS = ["Baby shower", "Bautismo y comunión", "Cumpleaños", "Fechas especiales"];
  const AROMAS = ["Sin aroma", "Frutilla", "Lavanda", "Vainilla", "Limón dulce", "Jazmín", "Rosas", "Tilo y magnolias", "Menta", "Durazno", "Chocolate y café", "Sandía", "Té verde y rosas", "Almendras e hibiscos", "Otro (consultanos)"];
  let clave = ""; // se pide siempre al abrir la página; no se guarda en el navegador
  sessionStorage.removeItem("kalmaClave");
  let P = null, G = null;
  const sucio = { "productos.json": false, "precios.json": false };

  async function api(accion, extra = {}) {
    const r = await fetch("/api/editar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion, clave, ...extra }) });
    const d = await r.json().catch(() => ({ error: "Respuesta inválida" }));
    if (!r.ok) throw Object.assign(new Error(d.error || "Error"), { status: r.status });
    return d;
  }

  function msg(t, tipo) { const m = $("#msg"); m.textContent = t; m.className = tipo || ""; }
  function marcar(archivo) { sucio[archivo] = true; $("#guardar").disabled = false; msg("Tenés cambios sin guardar", ""); }
  window.addEventListener("beforeunload", (e) => { if (sucio["productos.json"] || sucio["precios.json"]) { e.preventDefault(); e.returnValue = ""; } });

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
      img.onerror = () => rej(new Error("No se pudo leer la foto"));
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
    const sumImg = el("img", { src: "/" + (p.fotos?.[0] || ""), alt: "" });
    const sumNom = el("b", {}, p.nombre || "Producto nuevo");
    const sumPre = el("small", {}, p.precio || "");
    const det = el("details", { class: "card" }, el("summary", {}, sumImg, el("div", {}, sumNom, sumPre)), cuerpo);

    cuerpo.append(
      ...campo("Nombre", p.nombre, (v) => { p.nombre = v; sumNom.textContent = v; A(); }),
      ...campo("Precio (ej: $90 · con aroma $110, o Consultanos por WhatsApp)", p.precio, (v) => { p.precio = v; sumPre.textContent = v; A(); }),
      ...campo("Descripción corta", p.texto, (v) => { p.texto = v; A(); }, "textarea"),
    );
    const idSel = uid();
    const sel = el("select", { id: idSel, onchange: () => { p.cat = sel.value; A(); } }, CATS.map((c) => el("option", { value: c, selected: c === p.cat }, c)));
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
      p.fotos.forEach((f, j) => caja.append(el("figure", {}, el("img", { src: "/" + f, alt: "" }),
        el("button", { type: "button", title: "Quitar foto", onclick: () => { p.fotos.splice(j, 1); sumImg.src = "/" + (p.fotos[0] || ""); pintar(); A(); } }, "✕"))));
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
      return el("details", { class: "card" }, el("summary", {}, el("div", {}, el("b", {}, g.titulo), el("small", {}, g.items.length + " productos"))),
        el("table", { class: "pl" }, el("thead", {}, head), tb),
        el("button", { type: "button", style: "margin-top:8px", onclick: () => { g.items.push({ nombre: "", precio1: "", ...(g.col2 ? { precio2: "" } : {}) }); pintarFilas(); A(); } }, "+ Agregar fila"));
    }));
    function inp(v, f, ph) { const i = el("input", { type: "text", placeholder: ph, "aria-label": ph }); i.value = v || ""; i.addEventListener("input", () => f(i.value)); return i; }
  }

  // ---------- Pestañas y guardado ----------
  function pestaña(prod) {
    $("#tProd").setAttribute("aria-pressed", prod); $("#tPrec").setAttribute("aria-pressed", !prod);
    $("#secProd").classList.toggle("hidden", !prod); $("#secPrec").classList.toggle("hidden", prod);
  }
  $("#tProd").addEventListener("click", () => pestaña(true));
  $("#tPrec").addEventListener("click", () => pestaña(false));

  function limpiarProductos() {
    for (const p of P.productos) { if (!p.promo) delete p.promo; if (!p.eventos?.length) p.eventos = []; }
  }
  $("#guardar").addEventListener("click", async () => {
    const b = $("#guardar"); b.disabled = true; msg("Guardando…", "");
    try {
      if (sucio["productos.json"]) { limpiarProductos(); await api("guardar", { archivo: "productos.json", datos: P }); sucio["productos.json"] = false; }
      if (sucio["precios.json"]) { await api("guardar", { archivo: "precios.json", datos: G }); sucio["precios.json"] = false; }
      msg("¡Guardado! La web se actualiza en 1 o 2 minutos.", "okk");
    } catch (e) {
      b.disabled = false;
      msg(e.status === 401 ? "La contraseña cambió. Volvé a entrar." : e.message, "err");
    }
  });

  // ---------- Entrar ----------
  async function cargar() {
    const d = await api("leer");
    P = d["productos.json"]; G = d["precios.json"];
    pintarProductos(); pintarGrupos();
    $("#login").classList.add("hidden"); $("#app").classList.remove("hidden");
  }
  $("#fLogin").addEventListener("submit", async (e) => {
    e.preventDefault();
    clave = $("#clave").value; $("#loginMsg").textContent = "Entrando…";
    try { await cargar(); $("#clave").value = ""; }
    catch (err) { $("#loginMsg").textContent = err.message; }
  });
  $("#salir").addEventListener("click", () => {
    if ((sucio["productos.json"] || sucio["precios.json"]) && !confirm("Tenés cambios sin guardar. ¿Salir igual?")) return;
    sucio["productos.json"] = sucio["precios.json"] = false;
    clave = ""; location.href = "/";
  });
})();
