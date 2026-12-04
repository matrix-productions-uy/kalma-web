// fotos: en el panel se muestran las versiones chicas (WebP, desde jsDelivr) para no gastar ancho de banda de Netlify.
// VAR = commit con las versiones livianas de las fotos de img/p (el mismo que en app.js).
const REPO_F = "matrix-productions-uy/kalma-web";
const VAR_F = "https://cdn.jsdelivr.net/gh/" + REPO_F + "@618f1cf7cfcfa8413788b3a9c391be59a91c54da/";
const MED_F = "https://cdn.jsdelivr.net/gh/" + REPO_F + "@8ece86ec42833a6f8a193ac9d6c1fbe6799a4ca5/";
const url = (p) => {
  if (!p) return "";
  if (/^(data:|blob:)/.test(p)) return p;
  const m = /^(?:https:\/\/cdn\.jsdelivr\.net\/gh\/matrix-productions-uy\/kalma-web@([0-9a-f]{40})\/|\/?)(img\/p\/[^/?#]+?)\.(jpe?g|png|webp)$/.exec(p);
  if (!m || /\.s$/.test(m[2])) return /^https?:/.test(p) ? p : MED_F + p.replace(/^\//, "");
  if (/^img\/p\/k_/.test(m[2])) return m[1] ? "https://cdn.jsdelivr.net/gh/" + REPO_F + "@" + m[1] + "/" + m[2] + ".s." + m[3] : p;
  return VAR_F.includes("VAR_SHA") ? MED_F + m[2] + "." + m[3] : VAR_F + m[2] + ".s.webp";
};
// si la versión chica no existe, se muestra la original
const orig = (p) => /^https?:/.test(p) ? p : MED_F + String(p).replace(/^\//, "");
document.addEventListener("error", (e) => { const im = e.target; if (im.tagName === "IMG" && im.dataset.f && im.src !== orig(im.dataset.f)) im.src = orig(im.dataset.f); }, true);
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
  // achica la foto antes de subirla: una grande (lado mayor 1200 px) y una chica (lado menor 600 px), en WebP
  // si el navegador puede (Safari no puede: ahí van en JPG)
  const WEBP = (() => { try { const c = document.createElement("canvas"); c.width = c.height = 1; return c.toDataURL("image/webp").startsWith("data:image/webp"); } catch { return false; } })();
  function achicar(file) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const tipo = WEBP ? "image/webp" : "image/jpeg";
        const hacer = (k, q) => {
          k = Math.min(1, k);
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          return c.toDataURL(tipo, q);
        };
        res({ data: hacer(1200 / Math.max(img.width, img.height), WEBP ? 0.8 : 0.85), chica: hacer(600 / Math.min(img.width, img.height), WEBP ? 0.78 : 0.8) });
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
    const sumImg = el("img", { src: url(p.fotos?.[0] || ""), "data-f": p.fotos?.[0] || null, alt: "" });
    const sumNom = el("b", {}, p.nombre || "Producto nuevo");
    const sumPre = el("small", {}, p.precio || "");
    const det = el("details", { class: "card" }, el("summary", {}, sumImg, el("div", {}, sumNom, sumPre)), cuerpo);

    cuerpo.append(
      ...campo("Nombre", p.nombre, (v) => { p.nombre = v; sumNom.textContent = v; A(); }),
      ...campo("Precio (ej: $90 · con aroma $110, o Consultanos por WhatsApp)", p.precio, (v) => { p.precio = v; sumEst(); A(); }),
      ...campo("Descripción corta", p.texto, (v) => { p.texto = v; A(); }, "textarea"),
    );
    const idSel = uid();
    const sel = el("select", { id: idSel, onchange: () => { p.cat = sel.value; A(); } }, CATS.map((c) => el("option", { value: c, selected: c === p.cat }, nomCat(c))));
    cuerpo.append(el("label", { for: idSel }, "Sección"), sel);
    cuerpo.append(...campo("Etiqueta de promo (opcional, ej: Pack x10)", p.promo, (v) => { p.promo = v || undefined; A(); }));
    cuerpo.append(check("Lo más pedido (aparece destacado)", p.mas, (v) => { p.mas = v; A(); }));
    const idEst = uid();
    const est = el("select", { id: idEst, onchange: () => { p.estado = est.value || undefined; sumEst(); A(); } },
      [["", "Disponible"], ["encargo", "Por encargo (se hace al pedir)"], ["agotado", "Agotado por ahora"]].map(([v, t]) => el("option", { value: v, selected: (p.estado || "") === v }, t)));
    const sumEst = () => { sumPre.textContent = (p.precio || "") + (p.estado === "agotado" ? " · Agotado" : p.estado === "encargo" ? " · Por encargo" : ""); };
    sumEst();
    cuerpo.append(el("label", { for: idEst }, "Disponibilidad"), est);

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
      p.fotos.forEach((f, j) => caja.append(el("figure", {}, el("img", { src: url(f), "data-f": f, alt: "" }),
        el("button", { type: "button", title: "Quitar foto", onclick: () => { p.fotos.splice(j, 1); sumImg.src = url(p.fotos[0] || ""); sumImg.dataset.f = p.fotos[0] || ""; pintar(); A(); } }, "✕"))));
      const add = el("button", { type: "button", class: "addfoto", title: "Agregar foto" }, "+");
      add.addEventListener("click", async () => {
        const file = await pedirFoto(); if (!file) return;
        try {
          msg("Subiendo foto…", "");
          const { data, chica } = await achicar(file);
          const r = await api("foto", { imagen: data, chica, donde: p.nombre });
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

  async function subirFoto(donde) {
    const file = await pedirFoto(); if (!file) return null;
    msg("Subiendo foto…", "");
    const { data, chica } = await achicar(file);
    const r = await api("foto", { imagen: data, chica, donde });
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
      return el("div", { class: "carr" }, el("img", { src: c._data || url(c.foto), "data-f": c._data ? null : c.foto, alt: "" }), t,
        el("button", { type: "button", onclick: () => mover(-1), title: "Subir" }, "↑"), el("button", { type: "button", onclick: () => mover(1), title: "Bajar" }, "↓"),
        el("button", { type: "button", class: "del", title: "Quitar", onclick: () => { ini.carrusel.splice(i, 1); pintarCarr(); A(); } }, "✕"));
    }));
    pintarCarr();
    tarjeta("Carrusel de fotos", false, lc, el("button", { type: "button", onclick: async () => {
      try { const r = await subirFoto("Carrusel"); if (!r) return; ini.carrusel.push({ foto: r.ruta, texto: "", _data: r.data }); pintarCarr(); A(); } catch (e) { msg(e.message, "err"); }
    } }, "+ Agregar foto"));

    // pedidos
    const gp = el("div", { class: "fotos" });
    const locales = {};
    const pintarPed = () => {
      gp.replaceChildren(...ini.pedidos.map((f, j) => el("figure", {}, el("img", { src: locales[f] || url(f), "data-f": locales[f] ? null : f, alt: "" }),
        el("button", { type: "button", title: "Quitar foto", onclick: () => { ini.pedidos.splice(j, 1); pintarPed(); A(); } }, "✕"))));
      const add = el("button", { type: "button", class: "addfoto", title: "Agregar foto" }, "+");
      add.addEventListener("click", async () => { try { const r = await subirFoto("Fotos de pedidos"); if (!r) return; locales[r.ruta] = r.data; ini.pedidos.push(r.ruta); pintarPed(); A(); } catch (e) { msg(e.message, "err"); } });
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
          const im = el("img", { src: url(c.valor), "data-f": c.valor || null, alt: "", style: "width:120px;height:90px;object-fit:cover;border-radius:8px;display:block;margin:4px 0" });
          cuerpo.append(el("label", {}, c.etiqueta), im, el("button", { type: "button", onclick: async () => {
            try { const r = await subirFoto(c.etiqueta); if (!r) return; c.valor = r.ruta; im.src = r.data; A(); } catch (e) { msg(e.message, "err"); }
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
    for (const [t, s] of [["#tProd", "#secProd"], ["#tPrec", "#secPrec"], ["#tPag", "#secPag"], ["#tEst", "#secEst"]]) {
      $(t).setAttribute("aria-pressed", t === cual); $(s).classList.toggle("hidden", t !== cual);
    }
    document.querySelector(".bar").classList.toggle("hidden", cual === "#tEst");
    if (cual === "#tEst") estadisticas();
  }
  $("#tEst").addEventListener("click", () => pestaña("#tEst"));

  // ---------- Estadísticas ----------
  let dias = 7;
  $("#periodo").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    dias = +b.dataset.d;
    for (const x of $("#periodo").children) x.setAttribute("aria-pressed", x === b);
    estadisticas();
  });
  const NOM_PAG = { index: "Inicio", souvenirs: "Souvenirs", velas: "Velas y aromas", "jabones-yeso": "Jabones y yeso", producto: "Productos (fichas)", precios: "Lista de precios", "como-comprar": "Cómo comprar", "sobre-kalma": "Sobre Kalma", buscar: "Buscar", editar: "Panel" };
  const NOM_SEC = { portada: "Portada y video", carrusel: "Carrusel de fotos", mas: "Lo más pedido", buscar: "Buscador", categorias: "Categorías", pedidos: "Pedidos que armamos", contacto: "Contacto" };
  const NOM_EV = { whatsapp: "WhatsApp", catalogo_wa: "Catálogo de WhatsApp", instagram: "Instagram", facebook: "Facebook" };
  const nomPag = (k) => NOM_PAG[k] || k;
  const nomProd = (id) => (P && P.productos.find((x) => x.id === id) || {}).nombre || id;
  const dur = (ms) => { const s = Math.round((ms || 0) / 1000); return s < 60 ? s + " s" : s < 3600 ? Math.floor(s / 60) + " min " + (s % 60) + " s" : Math.floor(s / 3600) + " h " + Math.round((s % 3600) / 60) + " min"; };
  const fecha = (ts) => new Date(ts).toLocaleString("es-UY", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  // tabla con barritas: filas = [nombre, valor para la barra, texto a la derecha]
  function barras(filas, vacio) {
    if (!filas.length) return el("p", { class: "hint" }, vacio || "Todavía no hay datos.");
    const max = Math.max(...filas.map((f) => f[1]), 1);
    return el("table", { class: "barras" }, el("tbody", {}, filas.map(([n, v, t]) => el("tr", {},
      el("td", { style: "width:42%" }, n), el("td", {}, el("div", { class: "b", style: "width:" + Math.round(100 * v / max) + "%" })), el("td", { class: "n" }, t)))));
  }
  const bloque = (titulo, ...hijos) => el("div", { class: "card" }, el("h2", {}, titulo), ...hijos);
  async function estadisticas() {
    const caja = $("#est");
    caja.replaceChildren(el("p", { class: "hint", style: "color:#fff" }, "Cargando…"));
    let d;
    try { d = await api("estadisticas", { dias }); }
    catch (e) { caja.replaceChildren(el("div", { class: "card" }, el("p", {}, e.message))); return; }
    const r = d.resumen || {};
    const pt = d.panel || {}, tot = Object.fromEntries((pt.totales || []).map((x) => [x.tipo, x.veces]));
    const scroll = Object.fromEntries((d.scroll || []).map((x) => [x.pagina, x.scroll]));
    const secs = (d.secciones || []).filter((x) => x.pagina === "index");
    caja.replaceChildren(
      bloque("Resumen", el("div", { class: "nums" },
        el("div", {}, el("b", {}, r.visitas || 0), el("small", {}, "visitas")),
        el("div", {}, el("b", {}, r.personas || 0), el("small", {}, "personas distintas")),
        el("div", {}, el("b", {}, r.vistas || 0), el("small", {}, "páginas vistas")),
        el("div", {}, el("b", {}, dur(r.visitas ? r.ms / r.visitas : 0)), el("small", {}, "tiempo promedio por visita"))),
        el("p", { class: "hint" }, "Una visita es cada vez que alguien entra a la web. Una misma persona puede hacer varias visitas. Las visitas de quienes usan este panel no se cuentan.")),
      bloque("Visitas por día", barras((d.porDia || []).map((x) => [new Date(x.dia + "T12:00:00").toLocaleDateString("es-UY", { weekday: "short", day: "numeric", month: "short" }), x.visitas, x.visitas + " visitas · " + x.personas + " personas"]))),
      bloque("Páginas más vistas", barras((d.paginas || []).map((x) => [nomPag(x.pagina), x.vistas, x.vistas + " · " + dur(x.vistas ? x.ms / x.vistas : 0) + (scroll[x.pagina] != null ? " · baja " + scroll[x.pagina] + "%" : "")])),
        el("p", { class: "hint" }, "Veces que se abrió · tiempo promedio en la página · hasta dónde bajan en promedio.")),
      bloque("Productos más vistos", barras((d.productos || []).map((x) => [nomProd(x.producto), x.vistas, x.vistas + " · " + dur(x.vistas ? x.ms / x.vistas : 0)]))),
      bloque("Secciones del inicio", barras(secs.map((x) => [NOM_SEC[x.seccion] || x.seccion, x.ms / Math.max(x.vistas, 1), dur(x.ms / Math.max(x.vistas, 1)) + " promedio"])),
        el("p", { class: "hint" }, "Cuánto tiempo, en promedio, estuvo cada sección a la vista de quienes llegaron hasta ella.")),
      bloque("Botones tocados", barras((d.eventos || []).map((x) => [(NOM_EV[x.tipo] || x.tipo) + " · " + (nomPag(x.donde) !== x.donde ? nomPag(x.donde) : nomProd(x.donde)), x.veces, x.veces + " veces"]))),
      bloque("Lo que buscaron", barras((d.busquedas || []).map((x) => [x.texto, x.veces, x.veces + " veces"]), "Nadie usó el buscador en este período.")),
      bloque("De dónde vienen", barras((d.origen || []).map((x) => [x.origen, x.visitas, x.visitas + " visitas"])),
        el("p", { class: "hint" }, "WhatsApp casi nunca avisa de dónde viene la persona, por eso aparece junto con «Directo».")),
      bloque("Celular o computadora", barras((d.disp || []).map((x) => [x.disp, x.visitas, x.visitas + " visitas"]))),
      bloque("Actividad del panel", el("div", { class: "nums" },
        el("div", {}, el("b", {}, tot.entrada || 0), el("small", {}, "veces que entraron")),
        el("div", {}, el("b", {}, tot.guardado || 0), el("small", {}, "veces que guardaron")),
        el("div", {}, el("b", {}, (tot.foto || 0) + (tot.video || 0)), el("small", {}, "fotos y videos subidos")),
        el("div", {}, el("b", {}, tot.fallo || 0), el("small", {}, "contraseñas equivocadas"))),
        el("h3", { class: "grp" }, "Qué se modificó más"), barras((pt.porTipo || []).map((x) => [x.tipo, x.veces, x.veces + " veces"]), "Nadie modificó nada en este período."),
        el("h3", { class: "grp" }, "Lo que más se tocó"), barras((pt.masCambiado || []).map((x) => [x.objeto, x.veces, x.veces + " veces"]), "—"),
        el("h3", { class: "grp" }, "Últimos cambios"),
        (pt.ultimos || []).length ? el("table", { class: "barras" }, el("tbody", {}, pt.ultimos.map((x) => el("tr", {},
          el("td", { class: "n" }, fecha(x.ts)), el("td", {}, el("b", {}, x.tipo === "guardado" ? "Guardaron " + ({ "productos.json": "productos", "precios.json": "precios", "pagina.json": "la página" }[x.objeto] || x.objeto) : x.tipo === "foto" ? "Foto subida" : x.tipo === "video" ? "Video subido" : x.tipo),
            x.objeto && !["guardado"].includes(x.tipo) ? " · " + x.objeto : "", x.detalle ? el("div", { class: "hint" }, x.detalle) : null))))) : el("p", { class: "hint" }, "—")),
    );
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
    try { await cargar(); $("#clave").value = ""; try { localStorage.setItem("kalmaAdmin", "1"); } catch {} }
    catch (err) { $("#loginMsg").textContent = err.message; }
  });
  $("#salir").addEventListener("click", () => {
    if (Object.values(sucio).some(Boolean) && !confirm("Tenés cambios sin guardar. ¿Salir igual?")) return;
    for (const k in sucio) sucio[k] = false;
    clave = ""; location.href = "/";
  });
})();
