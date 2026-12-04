{
const WA = '59898588035';
const page = document.body.dataset.page;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const waUrl = m => 'https://wa.me/' + WA + '?text=' + encodeURIComponent(m || '¡Hola Kalma! Quería hacerles una consulta ✨');
const WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2s.2-1.1.1-1.2l-.4-.3z"/></svg>';
// las 3 categorías: la clave interna (p.cat) no cambia; el nombre visible sale del panel (Inicio → Sección N: nombre)
const CATS = [['Souvenirs','souvenirs.html','cat1.titulo'],['Velas y aromas','velas.html','cat2.titulo'],['Jabones y yeso','jabones-yeso.html','cat3.titulo']];
const catName = {}; CATS.forEach(([c]) => catName[c] = c);
const PAGES = [['index.html','Inicio'],...CATS.map(([c,h,k]) => [h,c,k]),['precios.html','Lista de precios'],['como-comprar.html','Cómo comprar'],['sobre-kalma.html','Sobre Kalma']];
const here = location.pathname.split('/').pop() || 'index.html';

// header + menu + footer, shared by every page
document.body.insertAdjacentHTML('afterbegin', `
<header class="top"><div class="wrap">
  <a class="brand" href="index.html"><b>KALMA</b><small>ARTESANÍAS</small></a>
  <a class="ico" href="buscar.html" aria-label="Buscar"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg></a>
  <button class="ico" id="open" aria-label="Abrir menú" aria-expanded="false" aria-controls="menu"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
</div></header>
<div class="menu" id="menu" aria-hidden="true">
  <div class="row"><a class="brand" href="index.html"><b>KALMA</b><small>ARTESANÍAS</small></a>
  <button class="ico" id="close" aria-label="Cerrar menú"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
  <nav>${PAGES.map(([h,t,k]) => `<a href="${h}"${k?` data-k="${k}"`:''}${h===here?' aria-current="page"':''}>${t}</a>`).join('')}<a href="buscar.html">Buscar</a></nav>
  <a class="btn" href="${waUrl()}" target="_blank" rel="noopener">${WA_ICON}Escribinos</a>
  <a class="btn line" style="margin-top:10px;align-self:start;color:var(--cream);border-color:var(--cream)" href="https://wa.me/c/59898588035" target="_blank" rel="noopener">Ver catálogo de WhatsApp</a>
</div>`);
document.body.insertAdjacentHTML('beforeend', `
<footer><div class="wrap">
  <div><div class="hand" data-k="pie.frase">Pura calma, puro hogar</div><p data-k="pie.texto">Velas, jabones, yeso y souvenirs hechos a mano en Las Piedras, Canelones. Envíos a todo el país ✨</p></div>
  <div><small>WhatsApp</small><a href="${waUrl()}" target="_blank" rel="noopener">098 588 035</a><br><br><small>Instagram</small><a href="https://www.instagram.com/kalma.artesanias.uy/" target="_blank" rel="noopener">@kalma.artesanias.uy</a></div>
  <div><small>Facebook</small><a href="https://www.facebook.com/profile.php?id=61584758971663" target="_blank" rel="noopener">Kalma Artesanías</a><br><br><small>Secciones</small>${PAGES.map(([h,t,k]) => `<a href="${h}"${k?` data-k="${k}"`:''}>${t}</a>`).join(' · ')}</div>
</div><div class="wrap" style="display:block;margin-top:24px;font-size:13px;opacity:.8"><a href="editar.html" rel="nofollow">🔒 Acceso Kalma</a></div></footer>
<a class="btn float" href="${waUrl()}" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp">${WA_ICON}</a>`);
const menu = document.getElementById('menu'), openB = document.getElementById('open');
const setMenu = on => { menu.classList.toggle('open', on); menu.setAttribute('aria-hidden', !on); openB.setAttribute('aria-expanded', on); document.body.style.overflow = on ? 'hidden' : ''; };
openB.addEventListener('click', () => setMenu(true));
document.getElementById('close').addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
for (const a of document.querySelectorAll('[data-wa]')) { a.href = waUrl(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener'; }

// disponibilidad que marcan desde el panel: "agotado" o "encargo" (vacío = disponible)
const EST = { agotado: ['Agotado por ahora', 'off'], encargo: ['Por encargo', 'soft'] };
const estTag = (p, c = '') => EST[p.estado] ? `<span class="tag ${EST[p.estado][1]}${c}">${EST[p.estado][0]}</span>` : '';
// product card: price only for promos and packs, the rest shows it inside
const card = p => `<a class="card" href="producto.html?p=${encodeURIComponent(p.id)}">
  <div class="im"><img ${imgAttr((p.fotos || [])[0], 's')} alt="${esc(p.nombre)}" loading="lazy">${p.promo ? `<span class="tag">${esc(p.promo)}</span>` : p.mas ? '<span class="tag soft">Lo más pedido</span>' : ''}${estTag(p, ' est')}</div>
  <div class="tx"><h3>${esc(p.nombre)}</h3>${p.promo ? `<div class="pr">${esc(p.precio)}</div>` : '<div class="more">Ver precio y opciones →</div>'}</div></a>`;
const grid = (el, list) => { el.innerHTML = list.length ? list.map(card).join('') : '<p class="empty">No encontramos productos. Escribinos y lo vemos juntas ✨</p>'; };

// fotos y video se sirven desde jsDelivr (gratis) para no gastar ancho de banda de Netlify.
// Fijado a un commit: si se agregan fotos nuevas desde el código, actualizar este sha.
const REPO = 'matrix-productions-uy/kalma-web';
const MED = 'https://cdn.jsdelivr.net/gh/' + REPO + '@8ece86ec42833a6f8a193ac9d6c1fbe6799a4ca5/';
// versiones livianas (WebP) de las fotos de img/p: "chica" (.s.webp, para tarjetas y miniaturas) y "grande" (.webp).
// VAR = commit donde se agregaron. Las fotos que sube el panel nuevo (img/p/k_...) traen sus dos versiones en su propio commit.
const VAR = 'https://cdn.jsdelivr.net/gh/' + REPO + '@618f1cf7cfcfa8413788b3a9c391be59a91c54da/';
const SIN_FOTO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#efe7da"/><text x="200" y="212" font-family="Georgia,serif" font-size="40" letter-spacing="6" fill="#9da89b" text-anchor="middle">KALMA</text></svg>');
const med = p => !p ? SIN_FOTO : /^(https?:|data:|blob:)/.test(p) ? p : MED + p.replace(/^\//, '');
// foto en tamaño t ('s' chica, 'g' grande); si la versión liviana no existe se usa la original (ver "error" más abajo)
function foto(p, t) {
  const orig = med(p);
  const m = /^(?:https:\/\/cdn\.jsdelivr\.net\/gh\/matrix-productions-uy\/kalma-web@([0-9a-f]{40})\/|\/?)(img\/p\/[^/?#]+?)\.(jpe?g|png|webp)$/.exec(p || '');
  if (!m || /\.s$/.test(m[2])) return orig;
  const chica = t === 's' ? '.s' : '';
  if (/^img\/p\/k_/.test(m[2])) return m[1] ? 'https://cdn.jsdelivr.net/gh/' + REPO + '@' + m[1] + '/' + m[2] + chica + '.' + m[3] : orig;
  return VAR.includes('VAR_SHA') ? orig : VAR + m[2] + chica + '.webp';
}
// el video original del inicio tiene una versión liviana (229 KB en vez de 740 KB); los que suba el panel se usan tal cual
const vid = p => /^\/?video\/kalma-promo\.mp4$/.test(p || '') ? 'https://cdn.jsdelivr.net/gh/' + REPO + '@9e5556c360987d9681045a35f21535b8ca136f75/video/kalma-promo-liviano.mp4' : med(p);
const imgAttr = (p, t) => { const s = foto(p, t), o = med(p); return `src="${esc(s)}"` + (s !== o ? ` data-o="${esc(o)}"` : ''); };
document.addEventListener('error', e => { const im = e.target; if (im.tagName === 'IMG' && im.dataset.o && im.src !== im.dataset.o) im.src = im.dataset.o; }, true);
// fotos de respaldo del inicio (antes estaban en extra.json; ahora van acá para ahorrar un pedido a Netlify)
const EXTRA = {"carrusel": ["img/p/DTsa4tcjuEN_1.jpg", "img/p/DXcvAXTj0Vp_6.jpg", "img/p/DXdH_hmjkrF_1.jpg", "img/p/DTc-6P7jgYP_2.jpg", "img/p/DVx7cAvjkt7_1.jpg", "img/p/DWZl_EKD_Xd_3.jpg"], "pedidos": ["img/p/DXdH_hmjkrF_1.jpg", "img/p/DXdH_hmjkrF_6.jpg", "img/p/DSuqxP3Di5e_1.jpg", "img/p/DSuqxP3Di5e_2.jpg", "img/p/DVx7cAvjkt7_1.jpg", "img/p/DVx7cAvjkt7_2.jpg", "img/p/DUiwApQDmnE_2.jpg", "img/p/DTsa4tcjuEN_2.jpg", "img/p/DTsa4tcjuEN_3.jpg", "img/p/DWT2HvVDksK_1.jpg"]};
// productos, precios y textos se leen directo de GitHub (lo que guarda el panel aparece sin volver a publicar la web)
const RAW = 'https://raw.githubusercontent.com/matrix-productions-uy/kalma-web/main/';
const datos = f => fetch(RAW + f + '?v=' + Math.floor(Date.now() / 60000)).then(r => r.ok ? r.json() : Promise.reject())
  .catch(() => fetch(f, { cache: 'no-cache' }).then(r => r.json()));
// textos, fotos y orden editables desde el panel (pagina.json)
const fmt = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
function applyPage(G) {
  for (const c of G.textos || []) {
    const k = CATS.find(x => x[2] === c.id);
    if (k) { if (!String(c.valor || '').trim()) continue; catName[k[0]] = c.valor; }
    for (const el of document.querySelectorAll(`[data-k="${c.id}"]`)) {
      if (c.tipo === 'imagen') { const t = el.closest('.tile') ? 's' : 'g', f = foto(c.valor, t), o = med(c.valor); if (f !== o) el.dataset.o = o; else delete el.dataset.o; if (el.src !== f) el.src = f; }
      else if (c.tipo === 'lista') el.innerHTML = (c.valor || []).filter(Boolean).map(i => `<li>${fmt(i)}</li>`).join('');
      else if (c.tipo === 'faq') el.innerHTML = (c.valor || []).filter(q => q.pregunta).map(q => `<details><summary>${esc(q.pregunta)}</summary><p>${fmt(q.respuesta || '')}</p></details>`).join('');
      else el.textContent = c.valor;
      el.hidden = c.tipo !== 'imagen' && !(Array.isArray(c.valor) ? c.valor.length : c.valor);
    }
  }
  const cn = page.startsWith('cat:') && catName[page.slice(4)];
  if (cn) document.title = cn + ' · Kalma Artesanías';
  const ini = G.inicio, main = document.querySelector('main');
  if (page === 'home' && ini && main) {
    for (const s of ini.orden || []) {
      const sec = main.querySelector(`[data-sec="${s.id}"]`);
      if (sec) { main.append(sec); sec.hidden = s.visible === false; }
    }
    const v = document.getElementById('promo');
    if (v && ini.video && ini.video.src && v.src !== vid(ini.video.src)) { v.poster = med(ini.video.poster || ''); v.src = vid(ini.video.src); }
  }
}
const pageData = datos('pagina.json').catch(() => ({}));
pageData.then(G => { try { applyPage(G); } finally { document.body.classList.add('pg'); } });
Promise.all([datos('productos.json'), Promise.resolve(EXTRA), pageData]).then(([P, X, G]) => {
  P = Array.isArray(P) ? P : (P && P.productos) || [];
  if (G && G.inicio) X = { ...X, carrusel: (G.inicio.carrusel || []).map(c => c.foto), caps: (G.inicio.carrusel || []).map(c => c.texto), pedidos: G.inicio.pedidos || X.pedidos };
  const run = { home, cat, product, search, prices }[page.split(':')[0]];
  if (run) run(P, X);
}).catch(() => {
  const m = document.querySelector('main');
  if (m) m.insertAdjacentHTML('afterbegin', '<p class="wrap empty">No se pudo cargar el catálogo. Escribinos por WhatsApp al 098 588 035.</p>');
});

function home(P, X) {
  // carousel every 10 s, no clicks needed
  const car = document.getElementById('car'), dots = document.getElementById('dots');
  const caps = X.caps || ['Reina del mar 🌊', 'Vasos aromáticos', 'Ositos con corazón 🐻', 'Bubbles ✨', 'Flores en tul 💜', 'Cada número, un deseo 🎂'];
  if (!X.carrusel.length) car.closest('[data-sec]').hidden = true;
  if (!X.pedidos.length) document.getElementById('gal').closest('[data-sec]').hidden = true;
  car.innerHTML = X.carrusel.map((s, i) => `<img ${imgAttr(s, 'g')} alt="${esc(caps[i] || 'Kalma')}"${i ? ' loading="lazy"' : ''} class="${i ? '' : 'on'}">`).join('') + '<div class="cap" id="cap"></div>';
  dots.innerHTML = X.carrusel.map((_, i) => `<button type="button" aria-label="Foto ${i + 1}"></button>`).join('');
  const imgs = car.querySelectorAll('img'), cap = document.getElementById('cap');
  let i = 0, timer;
  const show = n => { i = (n + imgs.length) % imgs.length; imgs.forEach((im, k) => im.classList.toggle('on', k === i)); [...dots.children].forEach((d, k) => d.setAttribute('aria-current', k === i)); cap.textContent = caps[i] || ''; };
  const auto = () => { clearInterval(timer); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show(i + 1), 10000); };
  dots.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { show([...dots.children].indexOf(b)); auto(); } });
  show(0); auto();
  grid(document.getElementById('mas'), P.filter(p => p.mas || p.promo).slice(0, 8));
  document.getElementById('gal').innerHTML = X.pedidos.map(s => `<img ${imgAttr(s, 's')} alt="Pedido armado por Kalma" loading="lazy">`).join('');
  const v = document.getElementById('promo');
  v.addEventListener('error', () => v.removeAttribute('src'), true);
}

function cat(P) {
  const name = page.split(':')[1];
  const list = P.filter(p => p.cat === name);
  const el = document.getElementById('grid'), chips = document.getElementById('chips');
  const evs = [...new Set(list.flatMap(p => p.eventos))];
  if (!evs.length) { chips.remove(); grid(el, list); return; }
  let cur = 'Todos';
  chips.innerHTML = ['Todos', ...evs].map(e => `<button type="button" data-e="${esc(e)}">${esc(e)}</button>`).join('');
  const draw = () => { [...chips.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.e === cur)); grid(el, cur === 'Todos' ? list : list.filter(p => p.eventos.includes(cur))); };
  chips.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { cur = b.dataset.e; draw(); } });
  draw();
}

function search(P) {
  const q = document.getElementById('q'), el = document.getElementById('grid');
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const go = () => { const t = norm(q.value.trim()); grid(el, t ? P.filter(p => norm(p.nombre + ' ' + p.texto + ' ' + p.cat + ' ' + (catName[p.cat] || '') + ' ' + p.eventos.join(' ')).includes(t)) : P); };
  q.value = new URLSearchParams(location.search).get('q') || '';
  q.addEventListener('input', go);
  document.getElementById('sf').addEventListener('submit', e => { e.preventDefault(); go(); });
  go();
}

function product(P) {
  const id = new URLSearchParams(location.search).get('p');
  const p = P.find(x => x.id === id);
  const box = document.getElementById('pp');
  if (!p) { box.innerHTML = '<p class="empty">No encontramos ese producto. <a href="index.html">Volver al inicio</a></p>'; return; }
  document.title = p.nombre + ' · Kalma Artesanías';
  const back = (CATS.find(x => x[0] === p.cat) || [])[1] || 'index.html';
  const o = p.op || {};
  const sel = (k, label, opts) => opts ? `<label>${label}<select id="${k}">${opts.map(x => `<option>${esc(x)}</option>`).join('')}</select></label>` : '';
  box.innerHTML = `
  <div><img class="main-img" id="big" ${imgAttr((p.fotos || [])[0], 'g')} alt="${esc(p.nombre)}">
    ${p.fotos.length > 1 ? `<div class="thumbs" id="th">${p.fotos.map((f, k) => `<button type="button" aria-label="Foto ${k + 1}" aria-current="${!k}" data-g="${esc(foto(f, 'g'))}" data-o="${esc(med(f))}"><img ${imgAttr(f, 's')} alt="" loading="lazy"></button>`).join('')}</div>` : ''}</div>
  <div>
    <div class="crumbs"><a href="${back}">${esc(catName[p.cat] || p.cat)}</a></div>
    ${p.promo ? `<span class="tag">${esc(p.promo)}</span> ` : ''}${p.mas ? '<span class="tag soft">Lo más pedido</span>' : ''} ${estTag(p)}
    <h1 style="margin-top:8px">${esc(p.nombre)}</h1>
    <div class="price${/consult/i.test(p.precio) ? ' ask' : ''}">${esc(p.precio)}</div>
    <p>${esc(p.texto)}</p>
    ${p.estado === 'agotado' ? '<p class="aviso">Ahora no tenemos stock de este producto. Escribinos y te avisamos cuando vuelva, o te proponemos algo parecido.</p>' : p.estado === 'encargo' ? '<p class="aviso">Lo hacemos cuando lo pedís. Consultanos el tiempo de entrega.</p>' : ''}
    <form class="form" id="f">
      <div class="hand" style="font-size:22px">Armá tu pedido</div>
      ${o.colores ? '<label>Color <span class="hint">El que quieras</span><input id="color" placeholder="Ej: rosa pastel"></label>' : ''}${sel('aroma', 'Aroma', o.aromas)}${o.aromas ? '<span class="hint">¿Otro aroma? Consultanos.</span>' : ''}
      <label>Cantidad <span class="hint">${esc(o.cantidad || 'Unidades')}</span><input id="cant" type="number" min="1" value="${1}" inputmode="numeric"></label>
      ${o.tarjeta ? '<label>Texto de la tarjeta <span class="hint">Nombre, fecha o el mensaje que quieras</span><textarea id="tarj" placeholder="Ej: Mi bautismo · Sofi · 12/12"></textarea></label>' : ''}
      <label>Algo más que quieras contarnos <span class="hint">Opcional</span><input id="nota" placeholder="Ej: es para un baby shower el 20 de diciembre"></label>
      <div class="preview" id="prev"></div>
      <button class="btn" type="submit">${WA_ICON}${p.estado === 'agotado' ? 'Consultar por WhatsApp' : 'Enviar pedido por WhatsApp'}</button>
    </form>
  </div>`;
  const $ = s => document.getElementById(s);
  const msg = () => [p.estado === 'agotado' ? '¡Hola Kalma! ✨ Vi que está agotado, ¿cuándo vuelve a haber?' : '¡Hola Kalma! ✨ Quiero pedir:', '• ' + p.nombre + (p.estado === 'encargo' ? ' (por encargo)' : ''),
    $('color') && $('color').value.trim() && '• Color: ' + $('color').value.trim(), $('aroma') && '• Aroma: ' + $('aroma').value,
    '• Cantidad: ' + ($('cant').value || 1) + ' (' + (o.cantidad || 'unidades').toLowerCase() + ')',
    $('tarj') && $('tarj').value.trim() && '• Tarjeta: ' + $('tarj').value.trim(),
    $('nota').value.trim() && '• Nota: ' + $('nota').value.trim()].filter(Boolean).join('\n');
  const upd = () => { $('prev').textContent = msg(); };
  $('f').addEventListener('input', upd); upd();
  $('f').addEventListener('submit', e => { e.preventDefault(); window.open(waUrl(msg()), '_blank', 'noopener'); });
  const th = $('th');
  if (th) th.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const big = $('big'); big.dataset.o = b.dataset.o; big.src = b.dataset.g; [...th.children].forEach(x => x.setAttribute('aria-current', x === b)); });
  grid($('rel'), P.filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 4));
  // datos del producto para Google (nombre, fotos, precio si es un número claro, disponibilidad)
  const num = /^\$\s?(\d+(?:[.,]\d+)?)\b/.exec(String(p.precio || '').trim());
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.nombre, description: p.texto || undefined,
    image: (p.fotos || []).slice(0, 4).map(f => foto(f, 'g')), category: catName[p.cat] || p.cat,
    brand: { '@type': 'Brand', name: 'Kalma Artesanías' }, url: location.origin + location.pathname + '?p=' + encodeURIComponent(p.id) };
  if (num) ld.offers = { '@type': 'Offer', priceCurrency: 'UYU', price: num[1].replace(',', '.'), url: ld.url,
    availability: 'https://schema.org/' + (p.estado === 'agotado' ? 'OutOfStock' : p.estado === 'encargo' ? 'PreOrder' : 'InStock') };
  const sc = document.createElement('script'); sc.type = 'application/ld+json'; sc.textContent = JSON.stringify(ld).replace(/</g, '\\u003c'); document.head.append(sc);
}

function prices() {
  datos('precios.json').then(D => {
    const G = (D && D.grupos) || [];
    const wa = n => waUrl('¡Hola Kalma! Quería consultar por: ' + n + ' ✨');
    const na = v => v ? esc(v) : '<span class="na">—</span>';
    document.getElementById('jump').innerHTML = G.map(g => `<a href="#${esc(g.id)}">${esc(g.titulo)}</a>`).join('');
    document.getElementById('pl').innerHTML = G.map(g => `<h2 id="${esc(g.id)}">${esc(g.titulo)}</h2>
      <table class="pl"><thead><tr><th>Producto</th><th>${esc(g.col1 || 'Precio')}</th>${g.col2 ? `<th>${esc(g.col2)}</th>` : ''}</tr></thead><tbody>
      ${(g.items || []).filter(it => it && (it.nombre || it.precio1 || it.precio2)).map(it => `<tr><td><a href="${wa(it.nombre)}" target="_blank" rel="noopener">${esc(it.nombre)}</a></td><td>${na(it.precio1)}</td>${g.col2 ? `<td>${na(it.precio2)}</td>` : ''}</tr>`).join('')}
      </tbody></table>`).join('');
    if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  });
}

// ---------- contador de visitas ----------
// Anónimo: no usa cookies ni guarda nombres, teléfonos o IP. Manda los datos a un contador
// propio en Cloudflare (no a Netlify, así no gasta créditos). Las estadísticas se ven en /editar.
(() => {
  const CONTADOR = 'https://kalma-contador.facusiendra.workers.dev';
  if (CONTADOR.includes('CONTADOR_') || navigator.webdriver || !window.IntersectionObserver) return;
  const rnd = () => Math.random().toString(36).slice(2, 12);
  let v, s, nueva = 0, admin = 0;
  try {
    v = localStorage.getItem('kv') || (localStorage.setItem('kv', v = rnd()), v);
    s = sessionStorage.getItem('ks') || (nueva = 1, sessionStorage.setItem('ks', s = rnd()), s);
    admin = localStorage.getItem('kalmaAdmin') ? 1 : 0; // las visitas de quienes usan el panel no se cuentan
  } catch { v = rnd(); s = rnd(); nueva = 1; }
  const qs = new URLSearchParams(location.search);
  const base = {
    v, s, vista: rnd(), p: here.replace(/\.html$/, '') || 'index', pr: page === 'product' ? qs.get('p') || '' : '',
    ref: nueva && document.referrer && !document.referrer.includes(location.host) ? document.referrer : '',
    utm: qs.get('utm_source') || '', nueva, admin,
    cel: matchMedia('(pointer: coarse)').matches ? 1 : 0,
    prueba: location.hostname === 'kalma-artesanias.netlify.app' ? 0 : 1,
  };
  let n = 0, ms = 0, desde = document.visibilityState === 'visible' ? Date.now() : 0, scroll = 0, ev = [];
  const secs = {}, mirando = new Map(); // sección → desde cuándo está a la vista
  const corte = () => { // suma el tiempo a la vista hasta ahora
    const t = Date.now();
    if (desde) { ms += t - desde; desde = t; }
    for (const [k, d] of mirando) { if (d) { secs[k] = (secs[k] || 0) + t - d; mirando.set(k, t); } }
  };
  // una sección cuenta como "a la vista" si ocupa al menos media pantalla o se ve más de la mitad de ella
  const io = new IntersectionObserver(es => {
    corte();
    for (const e of es) {
      const k = e.target.dataset.sec, on = e.isIntersecting && (e.intersectionRatio >= .5 || e.intersectionRect.height >= innerHeight / 2);
      mirando.set(k, on && desde ? Date.now() : 0);
    }
  }, { threshold: [0, .25, .5, .75, 1] });
  const observar = () => document.querySelectorAll('[data-sec]').forEach(el => io.observe(el));
  observar(); setTimeout(observar, 3000);
  addEventListener('scroll', () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    if (h > 0) scroll = Math.max(scroll, Math.round(100 * scrollY / h));
  }, { passive: true });
  // clics que importan
  document.addEventListener('click', e => {
    const a = e.target.closest('a,button[type=submit]');
    if (!a) return;
    const h = a.getAttribute('href') || '';
    const donde = base.pr || base.p;
    if (/wa\.me\/c\//.test(h)) ev.push(['catalogo_wa', donde]);
    else if (/wa\.me/.test(h) || (a.type === 'submit' && a.closest('#f'))) ev.push(['whatsapp', donde]);
    else if (/instagram\.com/.test(h)) ev.push(['instagram', donde]);
    else if (/facebook\.com/.test(h)) ev.push(['facebook', donde]);
  }, true);
  const q = document.getElementById('q');
  let busco = '';
  if (q) q.addEventListener('change', () => { busco = q.value.trim(); });
  const enviar = () => {
    corte();
    if (busco.length > 1) { ev.push(['busqueda', busco]); busco = ''; }
    if (n && ms < 500 && !ev.length) return;
    const datos = JSON.stringify({ ...base, n, ms, scroll, secs, ev });
    n++; ms = 0; ev = []; for (const k in secs) delete secs[k];
    try { navigator.sendBeacon(CONTADOR + '/v', datos) || fetch(CONTADOR + '/v', { method: 'POST', body: datos, keepalive: true }); } catch {}
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { enviar(); desde = 0; for (const k of mirando.keys()) mirando.set(k, 0); }
    else { desde = Date.now(); io.disconnect(); observar(); }
  });
  addEventListener('pagehide', () => { if (document.visibilityState !== 'hidden') enviar(); });
})();
}
