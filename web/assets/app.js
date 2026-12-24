/* Web del estudio de vivienda: capa interactiva (JavaScript propio, sin dependencias).
   La copia el generador (src/v19/sitio_informes.py) a assets/app.js. Todo el contenido es legible sin JavaScript: esta capa
   redibuja los gráficos al ancho del contenedor (ResizeObserver), añade descripciones emergentes al pasar o tocar, leyendas que
   activan series, selectores de supuestos, tablas filtrables y ordenables con descarga del CSV filtrado, los exploradores de
   provincias y de cifras y el menú en móvil. Solo usa los datos que la página ya incluye (JSON exportado de CSV versionados). */
(function () {
  'use strict';
  var d = document, R = d.documentElement;
  R.classList.add('js');
  var NS = 'http://www.w3.org/2000/svg';
  var C = { marino: '#051C2C', azul: '#2251FF', cian: '#00A9F4', azulc: '#9CC3FF', azulcc: '#DCE8FF', tinta: '#0B1A2E',
    texto2: '#4A5568', regla: '#D9DEE5', sup: '#F4F6F9', gris: '#A0AEC0', rejilla: '#E8ECF1' };
  var QS = new URLSearchParams(location.search);

  /* ---------------------------------------------------------------- utilidades */
  function fmt(v, dec) {
    if (v === null || v === undefined || isNaN(v)) return '—';
    dec = dec || 0;
    var neg = v < 0; v = Math.abs(v);
    if (dec < 0) { var f = Math.pow(10, -dec); v = Math.round(v / f) * f; dec = 0; }
    var s = v.toFixed(dec).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '−' : '') + s[0] + (s[1] ? ',' + s[1] : '');
  }
  function fmtAuto(v) {
    if (v === null || v === undefined || isNaN(v)) return '';
    if (Math.abs(v) >= 100 || Math.round(v) === v) return fmt(v, 0);
    var t = fmt(v, 2);
    return t.indexOf(',') > -1 ? t.replace(/0+$/, '').replace(/,$/, '') : t;
  }
  function el(tag, at, padre, txt) {
    var svg = /^(svg|g|path|line|rect|circle|text|tspan|title|desc)$/.test(tag);
    var n = svg ? d.createElementNS(NS, tag) : d.createElement(tag);
    if (at) for (var k in at) if (at[k] !== null && at[k] !== undefined) n.setAttribute(k, at[k]);
    if (txt !== undefined) n.textContent = txt;
    if (padre) padre.appendChild(n);
    return n;
  }
  function vacia(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function observa(nodo, fn) {
    var w0 = 0;
    function mide(w) { w = Math.round(w); if (w > 0 && w !== w0) { w0 = w; fn(w); } }
    if ('ResizeObserver' in window) new ResizeObserver(function (es) { mide(es[0].contentRect.width); }).observe(nodo);
    else { window.addEventListener('resize', function () { mide(nodo.clientWidth); }); }
    mide(nodo.clientWidth);
  }
  function normaliza(s) { return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function urlPon(k, v) {
    if (v === '' || v === null || v === undefined) QS.delete(k); else QS.set(k, v);
    var q = QS.toString();
    try { history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) { /* visor sin direcciones */ }
  }
  function copia(btn, url) {
    url = url || location.href;
    var hecho = function () { var t = btn.textContent; btn.textContent = 'Enlace copiado'; setTimeout(function () { btn.textContent = t; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(hecho, function () { prompt('Enlace a esta vista', url); });
    else prompt('Enlace a esta vista', url);
  }
  function descarga(nombre, filas) {
    var csv = filas.map(function (f) {
      return f.map(function (c) { c = c === null || c === undefined ? '' : String(c); return /[",;\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',');
    }).join('\r\n');
    var b = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    var a = el('a', { href: URL.createObjectURL(b), download: nombre }, d.body);
    a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function boton(padre, txt, cls, at) {
    var b = el('button', Object.assign({ type: 'button', 'class': cls || 'btn' }, at || {}), padre, txt);
    return b;
  }

  /* ---------------------------------------------------------------- descripción emergente (una para toda la página) */
  var tip = el('div', { 'class': 'tip', role: 'tooltip', hidden: '' }, d.body);
  var tipDueno = null;
  function tipMuestra(x, y, filas, dueno) {
    vacia(tip);
    filas.forEach(function (f, i) {
      var p = el('div', { 'class': i === 0 && f.cab ? 'tip-cab' : 'tip-fila' }, tip);
      if (f.col) el('i', { style: 'border-color:' + f.col + (f.d ? ';border-top-style:dashed' : '') }, p);
      if (f.v !== undefined) el('b', null, p, f.v);
      if (f.t) el('span', null, p, f.t);
    });
    tip.hidden = false;
    tipDueno = dueno || null;
    var w = tip.offsetWidth, h = tip.offsetHeight, vw = R.clientWidth;
    var lx = x + 14, ly = y + 14;
    if (lx + w > window.scrollX + vw - 8) lx = Math.max(window.scrollX + 8, x - w - 14);
    if (ly + h > window.scrollY + window.innerHeight - 8) ly = Math.max(window.scrollY + 8, y - h - 14);
    tip.style.left = lx + 'px'; tip.style.top = ly + 'px';
  }
  function tipOculta() { tip.hidden = true; tipDueno = null; }
  d.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') tipOculta(); });
  d.addEventListener('pointerdown', function (ev) { if (!tip.hidden && tipDueno && !tipDueno.contains(ev.target)) tipOculta(); });
  function enPagina(ev) { return { x: ev.pageX, y: ev.pageY }; }
  function centro(n) { var r = n.getBoundingClientRect(); return { x: r.left + window.scrollX + r.width / 2, y: r.top + window.scrollY }; }
  /* Asocia una descripción a un nodo: ratón, toque y foco de teclado */
  function conTip(n, filas, dueno) {
    var f = typeof filas === 'function' ? filas : function () { return filas; };
    n.addEventListener('pointerenter', function (ev) { var p = enPagina(ev); tipMuestra(p.x, p.y, f(), dueno || n); n.classList.add('activo'); });
    n.addEventListener('pointermove', function (ev) { if (ev.pointerType === 'mouse') { var p = enPagina(ev); tipMuestra(p.x, p.y, f(), dueno || n); } });
    n.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') tipOculta(); n.classList.remove('activo'); });
    n.addEventListener('focus', function () { var p = centro(n); tipMuestra(p.x, p.y, f(), dueno || n); n.classList.add('activo'); });
    n.addEventListener('blur', function () { tipOculta(); n.classList.remove('activo'); });
  }

  /* ---------------------------------------------------------------- menú en móvil y tableta */
  (function () {
    var cab = d.querySelector('.cab'), b = cab && cab.querySelector('.menu-btn'), nav = cab && cab.querySelector('nav');
    if (!b || !nav) return;
    b.hidden = false;
    function pon(abre) { cab.classList.toggle('abierta', abre); b.setAttribute('aria-expanded', abre ? 'true' : 'false'); }
    b.addEventListener('click', function () { pon(!cab.classList.contains('abierta')); if (cab.classList.contains('abierta')) { var a = nav.querySelector('a'); if (a) a.focus(); } });
    d.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && cab.classList.contains('abierta')) { pon(false); b.focus(); } });
    nav.addEventListener('click', function (ev) { if (ev.target.closest('a')) pon(false); });
  })();

  /* ---------------------------------------------------------------- descripciones de los SVG y gráficos HTML del informe */
  function tipsEstaticos(raiz) {
    raiz.querySelectorAll('svg title').forEach(function (t) {
      var n = t.parentNode;
      if (!n || n.tagName.toLowerCase() === 'svg' || n.closest('.viz')) return;
      var txt = t.textContent;
      n.setAttribute('aria-label', txt);
      n.classList.add('con-tip');
      t.remove();
      conTip(n, [{ t: txt }]);
      /* los mapas tienen miles de polígonos: no son paradas de tabulador (los valores están en las tablas de datos) */
      if (n.closest('svg.map')) n.setAttribute('tabindex', '-1');
    });
    raiz.querySelectorAll('.ej .col[title], .ej [data-tip]').forEach(function (n) {
      var txt = n.getAttribute('title') || n.getAttribute('data-tip');
      n.removeAttribute('title'); n.setAttribute('data-tip', txt); n.classList.add('con-tip');
      conTip(n, [{ t: txt }]);
    });
  }

  /* ---------------------------------------------------------------- leyenda que activa y desactiva series */
  function leyenda(padre, items, cambio, linea) {
    if (items.length < 2) return null;
    var ley = el('div', { 'class': 'v-ley', role: 'group', 'aria-label': 'Series del gráfico: pulse para mostrar u ocultar' }, padre);
    items.forEach(function (it, i) {
      var b = boton(ley, '', 'v-ley-b', { 'aria-pressed': it.on ? 'true' : 'false' });
      el('i', { 'class': linea ? 'l' + (it.d ? ' rayada' : '') : 'r', style: (linea ? 'border-color:' : 'background:') + it.c }, b);
      el('span', null, b, it.k);
      b.addEventListener('click', function () {
        var activos = items.filter(function (x) { return x.on; }).length;
        if (it.on && activos === 1) return;
        it.on = !it.on; b.setAttribute('aria-pressed', it.on ? 'true' : 'false'); cambio();
      });
    });
    return ley;
  }

  /* ---------------------------------------------------------------- gráfico de líneas */
  function linea(fig, D, caja) {
    var ser = D.s.map(function (s) { return { k: s.k, c: s.c, d: s.d, v: s.v, on: s.on === undefined ? true : !!s.on }; });
    var cont = el('div', { 'class': 'v-svg' });
    var w0 = 0;
    leyenda(caja, ser, function () { dibuja(w0); }, true);
    caja.appendChild(cont);
    function per(i) { if (D.per) return D.per[i]; var a = D.x[i]; return a % 1 ? Math.floor(a) + 'T' + (Math.round((a % 1) * 4) + 1) : String(a); }
    function dibuja(w) {
      w0 = w; vacia(cont);
      var vis = ser.filter(function (s) { return s.on; });
      var estrecho = w < 560, h = estrecho ? 290 : 360;
      var fin = !estrecho && vis.length <= 4 && vis.length > 1;
      var ml = (estrecho ? 42 : 56) + (estrecho && D.y.max >= 10000 ? 18 : 0), mr = fin ? 158 : 14, mt = 18, mb = 30;
      var vals = []; vis.forEach(function (s) { s.v.forEach(function (v) { if (v !== null) vals.push(v); }); });
      var st = D.y.step, lo, hi;
      if (D.y.auto) { lo = Math.min(0, Math.floor(Math.min.apply(null, vals) / st) * st); hi = Math.ceil(Math.max.apply(null, vals) / st) * st; }
      else { lo = D.y.min; hi = D.y.max; }
      var paso = st; while ((hi - lo) / paso > (estrecho ? 5 : 8)) paso *= 2;
      var x0 = D.x[0], x1 = D.x[D.x.length - 1];
      var X = function (a) { return ml + (a - x0) / (x1 - x0) * (w - ml - mr); };
      var Y = function (v) { return mt + (hi - v) / (hi - lo) * (h - mt - mb); };
      var svg = el('svg', { viewBox: '0 0 ' + w + ' ' + h, width: w, height: h, role: 'img', 'aria-label': D.t }, cont);
      for (var v = Math.ceil(lo / paso) * paso; v <= hi + 1e-9; v += paso) {
        var fuerte = (v === 0 && D.zero) || (D.base !== undefined && v === D.base);
        el('line', { x1: ml, x2: w - mr, y1: Y(v), y2: Y(v), stroke: fuerte ? C.tinta : C.rejilla }, svg);
        el('text', { x: ml - 8, y: Y(v) + 4, 'text-anchor': 'end', 'class': 'v-eje' }, svg, hi >= 10000 ? (v === 0 ? '0' : fmt(v / 1000, 0) + ' mil') : fmt(v, 0));
      }
      if (D.base !== undefined && (D.base - lo) % paso) { el('line', { x1: ml, x2: w - mr, y1: Y(D.base), y2: Y(D.base), stroke: C.tinta }, svg); }
      var xt = D.xt.slice();
      if (estrecho && xt.length > 4) { var k = Math.ceil(xt.length / 4); xt = xt.filter(function (a, i) { return i % k === 0 || i === xt.length - 1; }); if (xt.length > 1 && X(xt[xt.length - 1]) - X(xt[xt.length - 2]) < 48) xt.splice(xt.length - 2, 1); }
      xt.forEach(function (a) {
        var anc = a >= x1 - 0.5 ? 'end' : a <= x0 ? 'start' : 'middle';
        el('text', { x: X(a), y: h - 8, 'text-anchor': anc, 'class': 'v-eje' }, svg, String(a));
      });
      (D.marks || []).forEach(function (m, i) {
        el('line', { x1: X(m.x), x2: X(m.x), y1: mt, y2: h - mb, stroke: C.gris, 'stroke-dasharray': '3 4' }, svg);
        if (!estrecho) el('text', { x: X(m.x) + 5, y: mt + 10 + i * 16, 'class': 'v-eje' }, svg, m.t);
      });
      var finales = [];
      vis.forEach(function (s) {
        var dd = '', pen = false, li = -1;
        s.v.forEach(function (v, i) { if (v === null) { pen = false; return; } dd += (pen ? 'L' : 'M') + X(D.x[i]).toFixed(1) + ',' + Y(v).toFixed(1); pen = true; li = i; });
        el('path', { d: dd, fill: 'none', stroke: s.c, 'stroke-width': s.c === C.azul ? 2.75 : 2.25, 'stroke-dasharray': s.d === 1 ? '7 5' : s.d === 2 ? '2 4' : null, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
        if (li >= 0) { el('circle', { cx: X(D.x[li]), cy: Y(s.v[li]), r: 4, fill: s.c, stroke: '#fff', 'stroke-width': 2 }, svg); finales.push({ y: Y(s.v[li]), s: s, v: s.v[li], x: X(D.x[li]) }); }
      });
      if (fin) {
        finales.sort(function (a, b) { return a.y - b.y; });
        var p = finales.map(function (f) { return f.y; });
        for (var it = 0; it < 60; it++) for (var i = 1; i < p.length; i++) { var dd2 = p[i - 1] + (finales[i - 1].s.k.length > 22 ? 47 : 32) - p[i]; if (dd2 > 0) { p[i - 1] -= dd2 / 2; p[i] += dd2 / 2; } }
        /* la última etiqueta, de hasta tres líneas, no baja del borde del gráfico */
        var tope = h - 38; for (var q = p.length - 1; q >= 0 && p[q] > tope; q--) { p[q] = tope; tope -= (q > 0 && finales[q - 1].s.k.length > 22 ? 47 : 32); }
        finales.forEach(function (f, i) {
          var lx = w - mr + 16;
          el('line', { x1: f.x + 6, y1: f.y, x2: lx - 4, y2: p[i], stroke: C.regla }, svg);
          var t = el('text', { x: lx, y: p[i] + 4, 'class': 'v-fin' }, svg, fmt(f.v, D.dec));
          /* nombre completo, en una o dos líneas */
          var lin = [f.s.k];
          if (f.s.k.length > 22) { var c = f.s.k.lastIndexOf(' ', 22); if (c > 0) lin = [f.s.k.slice(0, c), f.s.k.slice(c + 1)]; }
          lin.slice(0, 2).forEach(function (x) { el('tspan', { x: lx, dy: 15, 'class': 'v-fin-k' }, t, x.length > 24 ? x.slice(0, 23) + '…' : x); });
        });
      } else if (vis.length === 1 && finales.length) {
        var f = finales[0];
        el('text', { x: f.x - 6, y: f.y - 10, 'text-anchor': 'end', 'class': 'v-fin' }, svg, fmt(f.v, D.dec));
      }
      /* retícula que sigue al puntero o al teclado */
      var cruz = el('line', { y1: mt, y2: h - mb, stroke: C.tinta, 'stroke-width': 1, visibility: 'hidden' }, svg);
      var marcas = el('g', null, svg);
      var capa = el('rect', { x: ml, y: mt, width: Math.max(1, w - ml - mr), height: h - mt - mb, fill: 'transparent', tabindex: 0, 'class': 'v-capa',
        'aria-label': 'Valores del gráfico: use las flechas izquierda y derecha' }, svg);
      var idx = D.x.length - 1;
      function cerca(px) { var best = 0, bd = 1e9; D.x.forEach(function (a, i) { var dd3 = Math.abs(X(a) - px); if (dd3 < bd) { bd = dd3; best = i; } }); return best; }
      function marca(i, pos) {
        idx = i; var xx = X(D.x[i]);
        cruz.setAttribute('x1', xx); cruz.setAttribute('x2', xx); cruz.setAttribute('visibility', 'visible');
        vacia(marcas);
        var filas = [{ cab: 1, v: per(i), t: D.u ? ' · ' + D.u : '' }];
        vis.slice().sort(function (a, b) { return (b.v[i] === null ? -1e12 : b.v[i]) - (a.v[i] === null ? -1e12 : a.v[i]); }).forEach(function (s) {
          if (s.v[i] === null) return;
          el('circle', { cx: xx, cy: Y(s.v[i]), r: 4.5, fill: s.c, stroke: '#fff', 'stroke-width': 2 }, marcas);
          filas.push({ col: s.c, d: s.d, v: fmt(s.v[i], D.dec), t: s.k });
        });
        if (filas.length === 1) filas.push({ t: 'Sin dato en este periodo' });
        var r = svg.getBoundingClientRect();
        var py = pos ? pos.y : r.top + window.scrollY + mt;
        tipMuestra(pos ? pos.x : r.left + window.scrollX + xx * r.width / w, py, filas, cont);
      }
      function quita() { cruz.setAttribute('visibility', 'hidden'); vacia(marcas); tipOculta(); }
      capa.addEventListener('pointermove', function (ev) { var r = svg.getBoundingClientRect(); marca(cerca((ev.clientX - r.left) * w / r.width), enPagina(ev)); });
      capa.addEventListener('pointerdown', function (ev) { var r = svg.getBoundingClientRect(); marca(cerca((ev.clientX - r.left) * w / r.width), enPagina(ev)); });
      capa.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') quita(); });
      capa.addEventListener('focus', function () { marca(idx); });
      capa.addEventListener('blur', quita);
      capa.addEventListener('keydown', function (ev) {
        if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); marca(Math.max(0, Math.min(D.x.length - 1, idx + (ev.key === 'ArrowLeft' ? -1 : 1)))); }
        else if (ev.key === 'Home' || ev.key === 'End') { ev.preventDefault(); marca(ev.key === 'Home' ? 0 : D.x.length - 1); }
      });
    }
    observa(cont, dibuja);
  }

  /* ---------------------------------------------------------------- barras horizontales */
  function barras(fig, D, caja) {
    var cont = el('div', { 'class': 'v-svg' }, caja);
    observa(cont, function (w) {
      vacia(cont);
      var estrecho = w < 600, lbl = estrecho ? 0 : Math.round(w * 0.36);
      var x0 = estrecho ? 0 : lbl + 14, x1 = w - (estrecho ? 92 : 120);
      var px = function (v) { return x0 + (v - D.min) / (D.max - D.min) * (x1 - x0); };
      var svg = el('svg', { width: w, role: 'img', 'aria-label': D.t }, cont);
      var y = 8, g0 = el('g', null, svg);
      D.f.forEach(function (f) {
        var g = el('g', { tabindex: 0, 'class': 'v-barra', 'aria-label': f.et + ': ' + f.txt }, svg);
        var lineas = parte(f.et, estrecho ? Math.floor(w / 7.4) : Math.max(22, Math.floor(lbl / 7.6)));
        var alto, yb;
        if (estrecho) {
          lineas.forEach(function (ln, j) { el('text', { x: 0, y: y + 13 + j * 16, 'class': 'v-et' }, g, ln); });
          yb = y + 16 * lineas.length + 4; alto = 16 * lineas.length + 30;
        } else {
          alto = Math.max(36, 17 * lineas.length + 12); yb = y + alto / 2 - 11;
          var yy = y + alto / 2 - 17 * (lineas.length - 1) / 2 + 4.5;
          lineas.forEach(function (ln, j) { el('text', { x: lbl, y: yy + j * 17, 'text-anchor': 'end', 'class': 'v-et' }, g, ln); });
        }
        el('rect', { x: 0, y: y, width: w, height: alto, fill: 'transparent' }, g);
        var a = px(f.v), z = px(Math.max(D.min, 0));
        el('rect', { x: Math.min(a, z), y: yb, width: Math.max(Math.abs(a - z), 1), height: 22, rx: 3, fill: f.c, 'class': 'v-marca' }, g);
        el('text', { x: f.v >= 0 ? Math.max(a, z) + 7 : a - 7, y: yb + 16, 'text-anchor': f.v >= 0 ? 'start' : 'end', 'class': 'v-val' }, g, f.txt);
        conTip(g, [{ v: f.txt }, { t: f.et }], g);
        y += alto + (estrecho ? 6 : 4);
      });
      var h = y + 4, base = px(Math.max(D.min, 0));
      el('line', { x1: base, x2: base, y1: 2, y2: h - 2, stroke: C.tinta }, g0);
      if (D.marca !== null && D.marca !== undefined) {
        var xm = px(D.marca);
        el('line', { x1: xm, x2: xm, y1: 2, y2: h + 4, stroke: C.texto2, 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }, svg);
        el('text', { x: xm, y: h + 20, 'text-anchor': 'middle', 'class': 'v-eje' }, svg, D.marca_t);
        h += 26;
      }
      svg.setAttribute('height', h); svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    });
  }
  function parte(t, ancho) {
    var out = [], cur = '';
    t.split(' ').forEach(function (p) { if (cur && cur.length + 1 + p.length > ancho) { out.push(cur); cur = p; } else cur = (cur + ' ' + p).trim(); });
    if (cur) out.push(cur);
    return out;
  }

  /* ---------------------------------------------------------------- columnas de la portada */
  function columnas(fig, D, caja) {
    var kinds = [{ k: D.ley.h, c: D.col.h, id: 'h', on: true }, { k: D.ley.n, c: D.col.n, id: 'n', on: true }, { k: D.ley.p, c: D.col.p, id: 'p', on: true }];
    var fija = fig.querySelector('.g-leyfija'); if (fija) fija.hidden = true;
    var cont = el('div', { 'class': 'v-svg' });
    var w0 = 0;
    var ley = leyenda(caja, kinds.map(function (x) { return x; }), function () { dibuja(w0); }, false);
    if (ley) { var nota = el('span', { 'class': 'v-ley-nota' }, ley); el('i', { 'class': 'l rayada', style: 'border-color:' + C.texto2 }, nota); el('span', null, nota, D.ley.l); }
    caja.appendChild(cont);
    var on = function (k) { return kinds.filter(function (x) { return x.id === k; })[0].on; };
    function dibuja(w) {
      w0 = w; vacia(cont);
      var estrecho = w < 600, h = estrecho ? 300 : 390, top = 700000;
      var ml = estrecho ? 62 : 66, mr = 8, mt = 36, mb = 28;
      var bw = (w - ml - mr) / D.ser.length;
      var Y = function (v) { return mt + (top - v) / top * (h - mt - mb); };
      var svg = el('svg', { viewBox: '0 0 ' + w + ' ' + h, width: w, height: h, role: 'img', 'aria-label': D.t }, cont);
      for (var v = 0; v <= top; v += estrecho ? 200000 : 100000) {
        el('line', { x1: ml, x2: w - mr, y1: Y(v), y2: Y(v), stroke: v === 0 ? C.tinta : C.rejilla }, svg);
        el('text', { x: ml - 8, y: Y(v) + 4, 'text-anchor': 'end', 'class': 'v-eje' }, svg, fmt(v / 1000, 0) + ' mil');
      }
      var ultH = null;
      D.ser.forEach(function (s, i) {
        var x = ml + i * bw, a = s[0], val = s[1], k = s[2];
        if (k === 'h') ultH = i;
        var g = el('g', { 'class': 'v-col' }, svg);
        if (on(k)) el('rect', { x: x + bw * 0.12, y: Y(val), width: Math.max(1, bw * 0.76), height: Y(0) - Y(val), rx: 1.5, fill: D.col[k], 'class': 'v-marca' }, g);
        el('rect', { x: x, y: mt, width: bw, height: h - mt - mb, fill: 'transparent' }, g);
        if (a % (estrecho ? 10 : 5) === 0) el('text', { x: x + bw / 2, y: h - 8, 'text-anchor': 'middle', 'class': 'v-eje' }, svg, String(a));
        var kl = k === 'h' ? 'Viviendas terminadas' : k === 'n' ? 'Necesarias para cerrar la brecha en 2041 (escenario)' : 'Tras el cierre, reposición mínima (escenario)';
        conTip(g, [{ cab: 1, v: String(a) }, { col: D.col[k], v: fmt(val, -3) + ' viviendas', t: kl }], g);
      });
      var xi = D.ser.map(function (s) { return s[0]; }).indexOf(2041);
      if (xi > -1) el('line', { x1: ml + xi * bw, x2: w - mr, y1: Y(D.post_hi), y2: Y(D.post_hi), stroke: C.texto2, 'stroke-width': 2, 'stroke-dasharray': '5 4' }, svg);
      D.notas.forEach(function (n, j) {
        if (estrecho && j === 1) return;
        var i = D.ser.map(function (s) { return s[0]; }).indexOf(n[0]); if (i < 0) return;
        var k = D.ser[i][2]; if (!on(k)) return;
        var x = ml + i * bw + bw / 2, yv = Y(D.ser[i][1]);
        var anc = j === 0 ? 'start' : j === 1 ? 'end' : 'middle';
        el('line', { x1: x, x2: x, y1: yv - 4, y2: yv - 14, stroke: C.tinta }, svg);
        el('text', { x: x, y: yv - 19, 'text-anchor': anc, 'class': 'v-nota' }, svg, estrecho && j === 2 ? n[1].replace('Necesarias desde ', '').replace(/^(\d+): (.*)$/, '$2 desde $1') : n[1]);
      });
    }
    observa(cont, dibuja);
  }

  /* ---------------------------------------------------------------- provincias frente a su coste (puntos con banda) */
  function puntos(fig, D, caja) {
    var est = { tr: QS.get('tramo') || '', ca: QS.get('ccaa-pc') || '', fijo: false };
    var ctl = el('div', { 'class': 'v-ctl', role: 'group', 'aria-label': 'Filtros del gráfico' }, caja);
    var gr = el('div', { 'class': 'seg', role: 'group', 'aria-label': 'Tramo' }, ctl);
    [['', 'Todas'], ['alto', '> 1,25'], ['medio', '0,75–1,25'], ['bajo', '< 0,75']].forEach(function (o) {
      var b = boton(gr, o[1], 'seg-b', { 'aria-pressed': est.tr === o[0] ? 'true' : 'false', 'data-v': o[0] });
      b.addEventListener('click', function () { est.tr = o[0]; gr.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); urlPon('tramo', o[0]); dibuja(w0); });
    });
    var lab = el('label', { 'class': 'v-sel' }, ctl); el('span', null, lab, 'Comunidad');
    var sel = el('select', null, lab); el('option', { value: '' }, sel, 'Todas');
    Object.keys(D.ca).sort(function (a, b) { return D.ca[a].localeCompare(D.ca[b], 'es'); }).forEach(function (k) {
      if (D.f.some(function (f) { return f.ca === k; })) el('option', { value: k }, sel, D.ca[k]);
    });
    sel.value = est.ca;
    sel.addEventListener('change', function () { est.ca = sel.value; urlPon('ccaa-pc', sel.value); dibuja(w0); });
    var lc = el('label', { 'class': 'v-chk' }, ctl); var chk = el('input', { type: 'checkbox' }, lc); el('span', null, lc, 'Solo las que no cambian de tramo');
    chk.addEventListener('change', function () { est.fijo = chk.checked; dibuja(w0); });
    var res = el('p', { 'class': 'v-res', 'aria-live': 'polite' }, caja);
    var cont = el('div', { 'class': 'v-svg' }, caja);
    var w0 = 0, col = { alto: C.azul, medio: C.texto2, bajo: C.azulc };
    function dibuja(w) {
      w0 = w; vacia(cont);
      var fs = D.f.filter(function (f) { return (!est.tr || f.tr === est.tr) && (!est.fijo || f.est); });
      var n = fs.length, nca = fs.filter(function (f) { return f.ca === est.ca; }).length;
      res.textContent = n + (n === 1 ? ' provincia' : ' provincias') + (est.ca ? ' · ' + nca + ' de ' + D.ca[est.ca] + ' resaltadas' : '');
      var estrecho = w < 560, lbl = estrecho ? 108 : 190, top = 2.6;
      var x0 = lbl + 10, x1 = w - (estrecho ? 12 : 30);
      var X = function (v) { return x0 + Math.min(v, top) / top * (x1 - x0); };
      var fila = estrecho ? 22 : 20, mt = 34, h = mt + fila * Math.max(n, 1) + 26;
      var svg = el('svg', { viewBox: '0 0 ' + w + ' ' + h, width: w, height: h, role: 'img', 'aria-label': D.t }, cont);
      [0, 0.5, 1, 1.5, 2, 2.5].forEach(function (v) {
        if (estrecho && (v === 0.5 || v === 1.5)) return;
        el('line', { x1: X(v), x2: X(v), y1: mt - 6, y2: h - 22, stroke: C.rejilla }, svg);
        el('text', { x: X(v), y: h - 6, 'text-anchor': 'middle', 'class': 'v-eje' }, svg, fmt(v, 1));
      });
      [[0.75, '0,75'], [1.25, '1,25']].forEach(function (u) {
        el('line', { x1: X(u[0]), x2: X(u[0]), y1: mt - 14, y2: h - 22, stroke: C.tinta, 'stroke-dasharray': '4 3' }, svg);
        el('text', { x: X(u[0]), y: mt - 18, 'text-anchor': 'middle', 'class': 'v-nota' }, svg, u[1]);
      });
      fs.forEach(function (f, i) {
        var y = mt + i * fila + fila / 2, apaga = est.ca && f.ca !== est.ca;
        var g = el('g', { tabindex: 0, 'class': 'v-fila' + (apaga ? ' apagada' : ''), 'aria-label': f.n + ': ' + fmt(f.q, 2) + ' veces el coste' }, svg);
        el('rect', { x: 0, y: y - fila / 2, width: w, height: fila, fill: 'transparent' }, g);
        var nom = f.n.split('/')[0].split(',')[0]; if (estrecho && nom.indexOf('Santa Cruz') === 0) nom = 'S. C. de Tenerife';
        el('text', { x: lbl, y: y + 4, 'text-anchor': 'end', 'class': 'v-et' + (f.est ? ' fuerte' : '') }, g, nom);
        el('line', { x1: X(f.lo), x2: X(f.hi), y1: y, y2: y, stroke: f.est ? C.azulc : C.azulcc, 'stroke-width': estrecho ? 5 : 6, 'stroke-linecap': 'round' }, g);
        el('circle', { cx: X(f.q), cy: y, r: estrecho ? 4.5 : 5, fill: col[f.tr], stroke: f.tr === 'bajo' ? C.tinta : '#fff', 'stroke-width': 1, 'class': 'v-marca' }, g);
        conTip(g, [{ cab: 1, v: f.n, t: ' · ' + D.ca[f.ca] }, { col: col[f.tr], v: fmt(f.q, 2) + ' veces el coste', t: D.nom[f.tr] },
          { t: 'De ' + fmt(f.lo, 2) + ' a ' + fmt(f.hi, 2) + ' según coste y suelo' + (f.est ? '; mismo tramo con cualquier supuesto' : '') }], g);
      });
    }
    observa(cont, dibuja);
  }

  /* ---------------------------------------------------------------- cierre según la combinación de supuestos */
  function rejilla(fig, D, caja) {
    var est = { h: parseFloat(QS.get('hogares') || '1'), r: parseFloat(QS.get('reposicion') || '1'), a: QS.get('atraso') || 'central' };
    var ctl = el('div', { 'class': 'v-ctl v-ctl-sup' }, caja);
    function grupo(nombre, clave, ops, url) {
      var g = el('div', { 'class': 'seg', role: 'group', 'aria-label': nombre }, ctl);
      el('span', { 'class': 'seg-t' }, g, nombre);
      ops.forEach(function (o) {
        var b = boton(g, o[1], 'seg-b', { 'aria-pressed': est[clave] === o[0] ? 'true' : 'false' });
        b.addEventListener('click', function () { est[clave] = o[0]; g.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); urlPon(url, String(o[0])); dibuja(w0); });
      });
    }
    grupo('Hogares del INE', 'h', [[0.8, '×0,8'], [1, '×1'], [1.2, '×1,2']], 'hogares');
    grupo('Reposición', 'r', [[1, '×1'], [3, '×3'], [5, '×5']], 'reposicion');
    grupo('Atraso', 'a', [['min', 'Mínimo'], ['central', 'Central'], ['max', 'Máximo']], 'atraso');
    var res = el('div', { 'class': 'v-lectura', 'aria-live': 'polite' }, caja);
    var cont = el('div', { 'class': 'v-svg' }, caja);
    var w0 = 0;
    var anios = []; for (var a = 2031; a <= 2041; a++) anios.push(a); anios.push('sin');
    var txtA = { min: 'mínimo', central: 'central', max: 'máximo' };
    function dibuja(w) {
      w0 = w; vacia(cont); vacia(res);
      var estrecho = w < 600, lbl = estrecho ? 0 : 200, x0 = lbl + 16, x1 = w - 14;
      var paso = (x1 - x0) / anios.length, X = function (a) { return x0 + (anios.indexOf(a) + 0.5) * paso; };
      var r_ = estrecho ? Math.min(5, paso / 2 - 1) : 6, y = 10;
      var svg = el('svg', { width: w, role: 'img', 'aria-label': D.t }, cont);
      var fondo = el('g', null, svg);
      D.formas.forEach(function (fm, j) {
        var sub = D.f.filter(function (f) { return f[3] === fm[0]; });
        var pilas = {}; anios.forEach(function (a) { pilas[a] = []; });
        sub.forEach(function (f) { pilas[f[4] === null ? 'sin' : f[4]].push(f); });
        var maxp = Math.max.apply(null, anios.map(function (a) { return pilas[a].length; }));
        var alto = maxp * (2 * r_ + 2) + 30;
        if (estrecho) { el('text', { x: 0, y: y + 12, 'class': 'v-et fuerte' }, svg, fm[1]); y += 18; }
        else el('text', { x: lbl, y: y + alto - 26, 'text-anchor': 'end', 'class': 'v-et fuerte' }, svg, fm[1]);
        var base = y + alto - 26, elegido = null;
        anios.forEach(function (a) {
          pilas[a].forEach(function (f, k) {
            var sel = f[0] === est.h && f[1] === est.r && f[2] === est.a;
            var colr = a === 'sin' ? C.gris : (fm[0] === 'rampa' ? C.azul : C.marino);
            var c = el('circle', { cx: X(a), cy: base - k * (2 * r_ + 2), r: r_, fill: sel ? colr : (a === 'sin' ? '#CBD3DD' : (fm[0] === 'rampa' ? C.azulc : '#8C99AA')),
              tabindex: sel ? null : null, 'class': 'v-punto' + (sel ? ' elegido' : '') }, svg);
            if (sel) { c.setAttribute('stroke', C.tinta); c.setAttribute('stroke-width', 2.5); elegido = { x: X(a), y: base - k * (2 * r_ + 2), a: a }; }
            conTip(c, [{ cab: 1, v: a === 'sin' ? 'Sin cierre antes de 2041' : 'Cierre en ' + a, t: ' · ' + fm[1] },
              { t: 'Hogares ×' + fmt(f[0], 1) + ' · reposición ×' + fmt(f[1], 0) + ' · atraso ' + txtA[f[2]] }], c);
          });
        });
        el('line', { x1: x0, x2: x1, y1: base + r_ + 3, y2: base + r_ + 3, stroke: C.tinta }, svg);
        if (elegido) {
          var p = el('p', { 'class': 'v-lect-f' }, res);
          el('span', null, p, fm[1] + ': ');
          el('b', null, p, elegido.a === 'sin' ? 'no cierra antes de 2041' : 'cierra en ' + elegido.a);
        }
        y = base + r_ + 16;
      });
      anios.forEach(function (a) {
        if (estrecho && a !== 'sin' && [2031, 2034, 2037].indexOf(a) < 0) return;
        if (!estrecho && w < 900 && a === 2041) return;   /* roza con «Sin cierre» */
        el('text', { x: X(a), y: y + 8, 'text-anchor': 'middle', 'class': 'v-eje' }, svg, a === 'sin' ? (estrecho ? 'Sin' : 'Sin cierre') : String(a));
      });
      el('rect', { x: X('sin') - paso / 2, y: 0, width: paso, height: y - 2, fill: C.sup }, fondo);
      var h = y + 16; svg.setAttribute('height', h); svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      var nota = el('p', { 'class': 'v-lect-n' }, res);
      nota.textContent = 'Supuestos elegidos: hogares del INE ×' + fmt(est.h, 1) + ', reposición ×' + fmt(est.r, 0) + ', atraso ' + txtA[est.a] + '. Punto con borde: esta combinación.';
    }
    observa(cont, dibuja);
  }

  /* ---------------------------------------------------------------- rejilla de sensibilidad (coste y suelo) */
  function calor(fig, D, caja) {
    var sel = D.centro.slice();
    var mx = Math.max.apply(null, D.f.map(function (f) { return f[2]; }));
    var res = el('p', { 'class': 'v-lectura', 'aria-live': 'polite' }, caja);
    var t = el('div', { 'class': 'calor', role: 'group', 'aria-label': D.t, style: 'grid-template-columns:auto repeat(' + D.suelos.length + ',minmax(0,1fr))' }, caja);
    el('span', { 'class': 'calor-esq' }, t, 'Coste · suelo');
    D.suelos.forEach(function (s) { el('span', { 'class': 'calor-cab' }, t, fmt(s * 100, 0) + ' %'); });
    var botones = [];
    D.costes.forEach(function (c) {
      el('span', { 'class': 'calor-fila' }, t, fmt(c, 0) + ' €/m²');
      D.suelos.forEach(function (s) {
        var f = D.f.filter(function (x) { return x[0] === c && x[1] === s; })[0];
        var k = f[2] / mx, fondo = k > 0.66 ? C.azul : k > 0.4 ? '#5B7FFF' : k > 0.2 ? C.azulc : C.azulcc;
        var b = boton(t, '', 'calor-b', { style: 'background:' + fondo + ';color:' + (k > 0.4 ? '#fff' : C.tinta), 'aria-pressed': 'false',
          'aria-label': 'Coste ' + fmt(c, 0) + ' €/m², suelo ' + fmt(s * 100, 0) + ' %: ' + f[2] + ' provincias por encima de 1,25 y ' + f[3] + ' por debajo de 0,75' });
        el('b', null, b, String(f[2])); el('small', null, b, f[3] + ' bajo');
        b.addEventListener('click', function () { sel = [c, s]; pinta(); });
        botones.push([b, c, s, f]);
      });
    });
    function pinta() {
      botones.forEach(function (x) { x[0].setAttribute('aria-pressed', x[1] === sel[0] && x[2] === sel[1] ? 'true' : 'false'); });
      var f = botones.filter(function (x) { return x[1] === sel[0] && x[2] === sel[1]; })[0][3];
      vacia(res);
      el('span', null, res, 'Coste de ' + fmt(sel[0], 0) + ' €/m² y suelo del ' + fmt(sel[1] * 100, 0) + ' %' + (sel[0] === D.centro[0] && sel[1] === D.centro[1] ? ' (supuesto central)' : '') + ': ');
      el('b', null, res, f[2] + ' provincias por encima de 1,25 veces el coste');
      el('span', null, res, ' y ' + f[3] + ' por debajo de 0,75.');
    }
    pinta();
  }

  /* ---------------------------------------------------------------- arranque de los gráficos */
  var TIPOS = { linea: linea, barras: barras, columnas: columnas, puntos: puntos, rejilla: rejilla, calor: calor };
  d.querySelectorAll('figure[data-viz]').forEach(function (fig) {
    var s = fig.querySelector('script.viz-datos'), fn = TIPOS[fig.getAttribute('data-viz')];
    if (!s || !fn) return;
    try {
      var D = JSON.parse(s.textContent);
      var caja = el('div', { 'class': 'viz' });
      var cap = fig.querySelector('.g-ancho');
      fig.insertBefore(caja, cap);
      fig.classList.add('viva');
      fn(fig, D, caja);
    } catch (err) { fig.classList.remove('viva'); if (window.console) console.error(err); }
  });
  tipsEstaticos(d);

  /* ---------------------------------------------------------------- texto de los SVG del informe: nunca por debajo de 13 px */
  function texto13() {
    d.querySelectorAll('main svg').forEach(function (svg) {
      if (svg.closest('.viz') || !svg.viewBox || !svg.viewBox.baseVal || !svg.viewBox.baseVal.width) return;
      var r = svg.getBoundingClientRect(); if (!r.width) return;
      var k = r.width / svg.viewBox.baseVal.width;
      svg.querySelectorAll('text').forEach(function (t) {
        var base = parseFloat(t.getAttribute('data-fs') || getComputedStyle(t).fontSize);
        if (!t.getAttribute('data-fs')) t.setAttribute('data-fs', base);
        t.style.fontSize = base * k < 13 ? (13 / k).toFixed(2) + 'px' : '';
        /* rótulos de mapa: el fondo blanco se ajusta al texto ya agrandado */
        var fondo = t.previousElementSibling;
        if (t.classList.contains('mrot') && fondo && fondo.tagName.toLowerCase() === 'rect') {
          var b = t.getBBox(), px = b.height * 0.3;
          if (b.width) { fondo.setAttribute('x', b.x - px); fondo.setAttribute('width', b.width + 2 * px); fondo.setAttribute('y', b.y - 1); fondo.setAttribute('height', b.height + 2); }
        }
      });
    });
  }
  texto13();
  var t13 = null; window.addEventListener('resize', function () { clearTimeout(t13); t13 = setTimeout(texto13, 150); });
  d.addEventListener('toggle', function () { texto13(); }, true);

  /* ---------------------------------------------------------------- veredictos del debate: filtro por veredicto */
  d.querySelectorAll('.ej .cls.deb').forEach(function (cont, ix) {
    var tarjetas = Array.prototype.slice.call(cont.querySelectorAll(':scope > .cl'));
    var vds = []; tarjetas.forEach(function (t) { var v = t.querySelector('.vd'); var k = v ? v.textContent.trim() : ''; t.setAttribute('data-vd', k); if (k && vds.indexOf(k) < 0) vds.push(k); });
    if (vds.length < 2) return;
    var bar = el('div', { 'class': 'v-ctl', role: 'group', 'aria-label': 'Filtrar las afirmaciones por veredicto' });
    cont.parentNode.insertBefore(bar, cont);
    var seg = el('div', { 'class': 'seg' }, bar);
    el('span', { 'class': 'seg-t' }, seg, 'Veredicto');
    var res = el('p', { 'class': 'v-res', 'aria-live': 'polite' }, bar);
    var url = 'vd' + (ix + 1), elegido = QS.get(url) || '';
    function aplica() {
      var n = 0; tarjetas.forEach(function (t) { var v = !elegido || t.getAttribute('data-vd') === elegido; t.hidden = !v; if (v) n++; });
      res.textContent = n + ' de ' + tarjetas.length + ' afirmaciones';
      seg.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-v') === elegido ? 'true' : 'false'); });
    }
    [''].concat(vds).forEach(function (v) {
      var n = v ? tarjetas.filter(function (t) { return t.getAttribute('data-vd') === v; }).length : tarjetas.length;
      var b = boton(seg, (v || 'Todas') + ' (' + n + ')', 'seg-b', { 'data-v': v });
      b.addEventListener('click', function () { elegido = v; urlPon(url, v); aplica(); });
    });
    aplica();
  });

  /* ---------------------------------------------------------------- tablas: búsqueda, orden, descarga y enlace */
  function numCelda(t) {
    t = t.trim().replace(/\s/g, '').replace(/−/g, '-').replace(/[+%]/g, '').replace(/€\/m²|viviendas/g, '');
    if (!/^-?[\d.]+(,\d+)?$/.test(t)) return NaN;
    return parseFloat(t.replace(/\./g, '').replace(',', '.'));
  }
  d.querySelectorAll('table[data-tabla]').forEach(function (t) {
    var nombre = t.getAttribute('data-tabla'), cont = t.closest('.tabla') || t;
    var filas = Array.prototype.slice.call(t.tBodies[0].rows);
    var bar = el('div', { 'class': 'filtro' });
    cont.parentNode.insertBefore(bar, cont);
    var idq = 'q-' + nombre;
    var lb = el('label', { 'for': 'b-' + nombre }, bar, 'Buscar');
    var inp = el('input', { id: 'b-' + nombre, type: 'search', autocomplete: 'off' }, bar);
    var cuenta = el('span', { 'class': 'filtro-n', 'aria-live': 'polite' }, bar);
    var bcsv = boton(bar, 'Descargar CSV', 'btn sec');
    var blink = boton(bar, 'Copiar enlace', 'btn sec');
    var cab = Array.prototype.map.call(t.tHead.rows[0].cells, function (c) { return c.textContent.trim(); });
    function aplica() {
      var q = normaliza(inp.value), n = 0;
      filas.forEach(function (r) { var v = normaliza(r.textContent).indexOf(q) > -1; r.hidden = !v; if (v) n++; });
      cuenta.textContent = n + ' de ' + filas.length;
    }
    inp.addEventListener('input', function () { aplica(); urlPon(idq, inp.value); });
    if (QS.get(idq)) { inp.value = QS.get(idq); var det = t.closest('details'); if (det) det.open = true; }
    aplica();
    bcsv.addEventListener('click', function () {
      var out = [cab];
      filas.forEach(function (r) { if (!r.hidden) out.push(Array.prototype.map.call(r.cells, function (c) { return c.textContent.trim(); })); });
      descarga(nombre + '_filtrado.csv', out);
    });
    blink.addEventListener('click', function () { copia(blink); });
    Array.prototype.forEach.call(t.tHead.rows[0].cells, function (th, j) {
      var b = el('button', { type: 'button', 'class': 'orden' });
      while (th.firstChild) b.appendChild(th.firstChild);
      th.appendChild(b);
      th.setAttribute('aria-sort', 'none');
      b.addEventListener('click', function () {
        var asc = th.getAttribute('aria-sort') !== 'ascending';
        Array.prototype.forEach.call(t.tHead.rows[0].cells, function (x) { x.setAttribute('aria-sort', 'none'); });
        th.setAttribute('aria-sort', asc ? 'ascending' : 'descending');
        filas.sort(function (a, b2) {
          var x = a.cells[j].textContent, y = b2.cells[j].textContent, nx = numCelda(x), ny = numCelda(y);
          if (!isNaN(nx) || !isNaN(ny)) { if (isNaN(nx)) return 1; if (isNaN(ny)) return -1; return asc ? nx - ny : ny - nx; }
          return asc ? x.localeCompare(y, 'es') : y.localeCompare(x, 'es');
        });
        filas.forEach(function (r) { t.tBodies[0].appendChild(r); });
      });
    });
  });

  /* ---------------------------------------------------------------- explorador provincial */
  (function () {
    var nodo = d.getElementById('exp-datos'); if (!nodo) return;
    var D = JSON.parse(nodo.textContent);
    var porC = {}; D.prov.forEach(function (p) { porC[p.c] = p; });
    var selP = d.getElementById('exp-prov'), selCa = d.getElementById('exp-ca'), ficha = d.getElementById('exp-ficha'), mapa = d.getElementById('exp-mapa');
    var est = { p: QS.get('p') || '', ca: QS.get('ca') || '' };
    if (!est.p && !est.ca) est.p = '28';
    var colT = function (p) { return p.tr ? D.col[p.tr] : D.col.nd; };
    /* mapa */
    var svg = el('svg', { viewBox: D.vb, role: 'img', 'aria-label': 'Mapa de las provincias coloreado según salga o no a cuenta construir: precio de la vivienda de hasta 5 años dividido entre lo que cuesta construirla. Pulse una provincia para ver su ficha.' }, mapa);
    var trazos = {};
    Object.keys(D.paths).forEach(function (c) {
      var p = porC[c];
      var t = el('path', { d: D.paths[c], fill: colT(p), stroke: '#fff', 'stroke-width': 0.6, 'class': 'exp-p' }, svg);
      trazos[c] = t;
      t.addEventListener('click', function () { elige(c, ''); });
      conTip(t, function () { return [{ cab: 1, v: p.n }, { col: colT(p), v: p.q === null ? 'Sin precio publicado' : fmt(p.q, 2) + ' €', t: p.q === null ? '' : 'de precio por cada euro de coste' }]; }, t);
    });
    el('rect', { x: D.caja[0], y: D.caja[1], width: D.caja[2], height: D.caja[3], fill: 'none', stroke: C.gris, 'stroke-width': 0.8 }, svg);
    var ley = el('div', { 'class': 'exp-ley' }, mapa);
    [['bajo', 'No sale a cuenta construir (menos de 0,75)'], ['medio', 'Precio en torno al coste (0,75 a 1,25)'], ['alto', 'Sale a cuenta construir (más de 1,25)'], ['nd', 'Sin precio publicado']].forEach(function (x) {
      var s = el('span', null, ley); el('i', { style: 'background:' + D.col[x[0]] }, s); el('span', null, s, x[1]);
    });
    function resalta(cs) {
      Object.keys(trazos).forEach(function (c) {
        var on = cs.indexOf(c) > -1;
        trazos[c].classList.toggle('elegida', on);
        trazos[c].classList.toggle('apagada', cs.length > 1 && !on);
        if (on) trazos[c].parentNode.appendChild(trazos[c]);
      });
    }
    /* franja que sitúa la provincia entre todas */
    function franja(padre, clave, dec, c) {
      var vals = D.prov.filter(function (p) { return p[clave] !== null && p[clave] !== undefined; });
      if (!vals.length) return;
      var mn = Math.min.apply(null, vals.map(function (p) { return p[clave]; })), mx = Math.max.apply(null, vals.map(function (p) { return p[clave]; }));
      var f = el('div', { 'class': 'franja-m', 'aria-hidden': 'true' }, padre);
      vals.forEach(function (p) {
        var x = mx === mn ? 50 : (p[clave] - mn) / (mx - mn) * 100;
        el('i', { 'class': p.c === c ? 'yo' : '', style: 'left:' + x.toFixed(2) + '%' }, f);
      });
      var orden = vals.slice().sort(function (a, b) { return b[clave] - a[clave]; });
      var pos = orden.map(function (p) { return p.c; }).indexOf(c);
      var t = el('p', { 'class': 'franja-t' }, padre);
      el('span', null, t, 'Mín. ' + fmt(mn, dec));
      el('span', null, t, pos > -1 ? 'Puesto ' + (pos + 1) + ' de ' + vals.length : 'Sin dato');
      el('span', null, t, 'Máx. ' + fmt(mx, dec));
    }
    function calendario(padre, p) {
      var cal = el('div', { 'class': 'cal' }, padre);
      el('h3', null, cal, 'Año en que dejarían de faltar viviendas, según cuánto se construya');
      var ej = el('div', { 'class': 'cal-eje', 'aria-hidden': 'true' }, cal);
      (window.innerWidth < 480 ? [2026, 2031, 2036] : [2026, 2031, 2036, 2041]).forEach(function (a) { el('span', { style: 'left:' + ((a - 2026) / 16 * 88).toFixed(1) + '%' }, ej, String(a)); });
      el('span', { style: 'left:94%' }, ej, 'No cierra');
      D.ritmos.forEach(function (r, i) {
        var a = p.ci[i], f = el('div', { 'class': 'cal-f' }, cal);
        el('span', { 'class': 'cal-r' }, f, r);
        var pista = el('span', { 'class': 'cal-p' }, f);
        var x = a === null ? 94 : (a - 2026) / 16 * 88;
        el('i', { 'class': a === null ? 'no' : '', style: 'left:' + x.toFixed(1) + '%' }, pista);
        el('b', { 'class': 'cal-v' }, f, a === null ? 'No cierra' : String(a));
      });
    }
    function fichaProv(c) {
      var p = porC[c]; if (!p) return;
      vacia(ficha);
      el('p', { 'class': 'exp-ca-t' }, ficha, D.ca[p.ca]);
      el('h2', null, ficha, p.n);
      var tr = el('p', { 'class': 'exp-tramo' }, ficha);
      el('i', { style: 'background:' + colT(p) }, tr);
      el('span', null, tr, p.tr ? 'El precio de la vivienda nueva ' + (p.tr === 'alto' ? 'cubre con holgura lo que cuesta construirla' : p.tr === 'bajo' ? 'queda claramente por debajo de lo que cuesta construirla' : 'está en torno a lo que cuesta construirla') : 'Sin precio publicado de la vivienda de hasta 5 años');
      var kp = el('div', { 'class': 'exp-kpi' }, ficha);
      function kpi(v, t) { var k = el('div', null, kp); el('b', null, k, v); el('span', null, k, t); }
      kpi(p.q === null ? 's. d.' : fmt(p.q, 2) + ' €', 'de precio por cada euro que cuesta construir una vivienda nueva, con suelo y margen');
      kpi(fmt(p.at, -2), 'viviendas que faltan en la provincia');
      kpi(p.ci[4] === null ? 'No' : String(p.ci[4]), p.ci[4] === null ? 'se cierra la brecha antes de 2041, ni siquiera construyendo el triple' : 'año en que se cierra la brecha si se construye el triple');
      if (p.so) {
        var so = el('div', { 'class': 'exp-so' }, ficha);
        var lista = function (xs) { var lu = el('ul', null, so); xs.forEach(function (x) { var li = el('li', null, lu); el('b', null, li, x[0]); el('span', { 'class': 'ev ev-' + x[2] }, li, x[3]); el('span', null, li, x[1] + '.'); }); };
        var med = p.so.filter(function (x) { return !x[4]; }), vigor = p.so.filter(function (x) { return x[4]; });
        el('h3', null, so, 'Qué medidas encajan aquí');
        if (med.length) lista(med); else el('p', null, so, 'No hay datos suficientes para asignar medidas.');
        if (vigor.length) { el('h4', null, so, 'Ya en vigor aquí; no es una recomendación'); lista(vigor); }
        el('a', { href: 'horizonte.html?p=' + p.c + '#soluciones' }, so, 'Qué está probado de cada medida');
      }
      calendario(ficha, p);
      var bloques = {};
      D.met.forEach(function (m) { (bloques[m[4]] = bloques[m[4]] || []).push(m); });
      Object.keys(bloques).forEach(function (b) {
        var det = el('details', { 'class': 'exp-bloque', open: '' }, ficha);
        el('summary', null, det, b);
        var dl = el('dl', null, det);
        bloques[b].forEach(function (m) {
          var dv = el('div', { 'class': 'exp-m' }, dl);
          el('dt', null, dv, m[1]);
          var dd = el('dd', null, dv);
          var v = el('p', { 'class': 'exp-v' }, dd);
          el('b', null, v, p[m[0]] === null || p[m[0]] === undefined ? 'Sin dato' : fmt(p[m[0]], m[3]));
          if (p[m[0]] !== null && p[m[0]] !== undefined) el('span', null, v, ' ' + m[2]);
          franja(dd, m[0], m[3] < 0 ? m[3] : Math.min(m[3], 1), c);
        });
      });
    }
    function fichaCa(ca) {
      vacia(ficha);
      var ps = D.prov.filter(function (p) { return p.ca === ca; });
      el('p', { 'class': 'exp-ca-t' }, ficha, 'Comunidad autónoma');
      el('h2', null, ficha, D.ca[ca]);
      el('p', { 'class': 'exp-nota' }, ficha, ps.length === 1 ? 'Tiene una sola provincia. Pulse su nombre para ver la ficha completa.' : 'Tiene ' + ps.length + ' provincias. Pulse una para ver su ficha.');
      var tw = el('div', { 'class': 'tabla' }, ficha);
      var t = el('table', { 'class': 'fprov exp-t' }, tw);
      var hr = el('tr', null, el('thead', null, t));
      ['Provincia', 'Precio por euro de coste', 'Viviendas que faltan', 'Cierre si se construye el triple', 'Crecimiento anual del empleo, 2014-2025 (%)'].forEach(function (x) { el('th', { scope: 'col' }, hr, x); });
      var tb = el('tbody', null, t);
      ps.forEach(function (p) {
        var r = el('tr', null, tb);
        var b = boton(el('td', { 'data-l': 'Provincia' }, r), p.n, 'enl');
        b.addEventListener('click', function () { elige(p.c, ''); });
        el('td', { 'data-l': 'Precio por euro de coste' }, r, p.q === null ? 's. d.' : fmt(p.q, 2));
        el('td', { 'data-l': 'Viviendas que faltan' }, r, fmt(p.at, -2));
        el('td', { 'data-l': 'Cierre si se construye el triple' }, r, p.ci[4] === null ? 'no cierra' : String(p.ci[4]));
        el('td', { 'data-l': 'Crecimiento anual del empleo, 2014-2025 (%)' }, r, fmt(p.crec, 1));
      });
    }
    function elige(p, ca) {
      est.p = p; est.ca = ca;
      selP.value = p; selCa.value = ca;
      urlPon('p', p); urlPon('ca', ca);
      if (p) { resalta([p]); fichaProv(p); }
      else if (ca) { resalta(D.prov.filter(function (x) { return x.ca === ca; }).map(function (x) { return x.c; })); fichaCa(ca); }
    }
    selP.addEventListener('change', function () { if (selP.value) elige(selP.value, ''); });
    selCa.addEventListener('change', function () { if (selCa.value) elige('', selCa.value); });
    var bc = d.getElementById('exp-comp'); if (bc) bc.addEventListener('click', function () { copia(bc); });
    elige(est.p, est.p ? '' : est.ca);
  })();

  /* ---------------------------------------------------------------- tu municipio */
  window.addEventListener('DOMContentLoaded', function () {
    var nodo = d.getElementById('mu-datos'), M = window.MUNICIPIOS; if (!nodo || !M) return;
    var G = JSON.parse(nodo.textContent), inp = d.getElementById('mu-q'), lis = d.getElementById('mu-l'), ficha = d.getElementById('mu-ficha'), caja = d.getElementById('mu-mapa');
    var casa = {}; M.casa.forEach(function (c) { casa[c] = 1; });
    var porC = {}, T = M.m.map(function (f) { var o = {}; M.k.forEach(function (k, i) { o[k] = f[i]; }); o.p = o.c.slice(0, 2); o.q = normaliza(o.n); o.qs = o.q.split('/').concat(o.q.replace(/^(l'|(el|la|los|las|els|les|es|sa|ses|a|o|as|os) )/, '')); porC[o.c] = o; return o; });
    T.sort(function (a, b) { return b.poblacion - a.poblacion; });
    var hay = function (v) { return v !== null && v !== undefined; }, act = null, met = 'anios_renta';
    var MET = { anios_renta: ['Comprar', 'Años de renta bruta que cuesta una vivienda de 90 m²', ['Menos de 3', '3 a 4,5', '4,5 a 6', 'Más de 6'], 1, ' años'],
      alquiler_sobre_renta_pct: ['Alquilar', 'Parte de la renta neta que se lleva el alquiler de 90 m²', ['Menos del 15 %', '15 a 20 %', '20 a 25 %', 'Más del 25 %'], 0, ' %'] };
    function color(v) { var i = 0; M.cortes[met].forEach(function (c) { if (v >= c) i++; }); return M.col[i]; }

    /* mapa: un punto por municipio con dato; el elegido lleva un anillo aunque no lo tenga */
    var seg = el('div', { 'class': 'seg mu-t', role: 'group', 'aria-label': 'Dato del mapa' }, caja), bs = {};
    Object.keys(MET).forEach(function (k) { bs[k] = boton(seg, MET[k][0], 'seg-b'); bs[k].addEventListener('click', function () { met = k; puntos(); }); });
    var tit = el('p', { 'class': 'gt' }, caja), svg = el('svg', { viewBox: G.vb, role: 'img', 'aria-label': 'Mapa de municipios; el buscador da los mismos datos' }, caja);
    Object.keys(G.paths).forEach(function (c) { el('path', { d: G.paths[c], 'class': 'mu-p' }, svg); });
    el('rect', { x: G.caja[0], y: G.caja[1], width: G.caja[2], height: G.caja[3], fill: 'none', stroke: C.gris, 'stroke-width': 0.8 }, svg);
    var gp = el('g', null, svg), yo = el('circle', { r: 7, 'class': 'mu-yo' }, svg), ley = el('div', { 'class': 'exp-ley' }, caja);
    function puntos() {
      Object.keys(bs).forEach(function (k) { bs[k].setAttribute('aria-pressed', k === met ? 'true' : 'false'); });
      vacia(gp); vacia(ley); tit.textContent = MET[met][1];
      var xs = T.filter(function (m) { return hay(m[met]); }), r = xs.length > 1000 ? 2.1 : 3.6;
      xs.slice().sort(function (a, b) { return a[met] - b[met]; }).forEach(function (m) {
        var t = el('circle', { cx: m.mapa_x, cy: m.mapa_y, r: r, fill: color(m[met]), 'class': 'mu-c' }, gp);
        t.addEventListener('click', function () { elige(m); });
        conTip(t, function () { return [{ cab: 1, v: m.n }, { col: color(m[met]), v: fmt(m[met], MET[met][3]) + MET[met][4], t: '' }]; }, t);
      });
      MET[met][2].forEach(function (x, i) { var q = el('span', null, ley); el('i', { style: 'background:' + M.col[i] }, q); el('span', null, q, x); });
    }

    /* compartir: la dirección de m/ lleva el título y la imagen del municipio (compartir_municipios.py, que hace la misma cuenta) y abre su ficha */
    var WEB = d.querySelector('link[rel=canonical]').href, NAVEGA = window.matchMedia('(pointer:coarse)').matches && navigator.canShare;
    function corto(m) { return m.n.split('/')[0]; }
    function enlace(m) { return new URL('m/' + normaliza(corto(m)).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + m.c + '.html', WEB).href; }
    function mensaje(m) {
      var a = hay(m.anios_renta) ? 'comprar una vivienda de 90 m² cuesta ' + fmt(m.anios_renta, 1) + ' años de la renta media de un hogar' : '', b = hay(m.alquiler_sobre_renta_pct) ? 'alquilarla se lleva el ' + fmt(m.alquiler_sobre_renta_pct) + ' %' : '';
      if (!a && b) b = b.replace('alquilarla', 'alquilar 90 m²') + ' de la renta media de un hogar';
      return (a || b ? 'En ' + corto(m) + ', ' + [a, b].filter(Boolean).join(' y ') + '.' : 'Así está la vivienda en ' + corto(m) + ', con datos oficiales.') + ' ¿Y en tu municipio?';
    }
    function bloques(m) {
      var r = [];
      if (hay(m.anios_renta)) r.push([fmt(m.anios_renta, 1) + ' años', 'de la renta bruta media de un hogar cuesta comprar una vivienda de 90 m²', fmt(m.valor_tasado) + ' € por m²']);
      if (hay(m.alquiler_sobre_renta_pct)) r.push([fmt(m.alquiler_sobre_renta_pct) + ' %', 'de la renta neta media de un hogar se va en alquilar ' + (casa[m.c] ? 'una casa' : 'un piso') + ' de 90 m²', fmt(m.alquiler_m2, 1) + ' € por m² al mes en los contratos en vigor']);
      if (!r.length && hay(m.no_principales_pct)) r.push([fmt(m.no_principales_pct) + ' %', 'de las viviendas no es residencia habitual', 'Censo de 2021']);
      if (!hay(m.anios_renta)) r.push(['', 'Compra: sin dato', 'El Ministerio no publica el precio de compra de este municipio']);
      if (!hay(m.alquiler_sobre_renta_pct)) r.push(['', 'Alquiler: sin dato', 'Hay menos de 30 alquileres declarados, muy pocos para un dato fiable']);
      return r;
    }
    function lugar(m) { var pr = G.prov[m.p][0]; return (/^(07|51|52)$/.test(m.p) ? pr : 'Provincia de ' + pr) + ' · ' + fmt(m.poblacion) + (m.poblacion === 1 ? ' habitante' : ' habitantes'); }
    /* imagen vertical de 1080 × 1350, dibujada en el navegador: no se envía nada a ningún servidor */
    function imagen(m) {
      var F = { t: '600 {}px "Source Serif 4",Georgia,serif', b: '600 {}px Inter,Arial,sans-serif', r: '400 {}px Inter,Arial,sans-serif' }, W = 1080, H = 1350, X = 72;
      var carga = d.fonts ? Promise.all(['t', 'b', 'r'].map(function (k) { return d.fonts.load(F[k].replace('{}', 40), 'áñ€²'); })) : Promise.resolve();
      return carga.catch(function () { /* sin las fuentes de la web se usan las del sistema */ }).then(function () {
        var cv = el('canvas', { width: W, height: H }), g = cv.getContext('2d'), y = 128;
        function letra(k, px, c) { g.font = F[k].replace('{}', px); g.fillStyle = c; }
        function parte(tx) {
          var l = [''];
          tx.split(' ').forEach(function (p) { var u = l.length - 1, x = (l[u] + ' ' + p).trim(); if (l[u] && g.measureText(x).width > W - 2 * X) l.push(p); else l[u] = x; });
          return l;
        }
        function pon(tx, alto) { parte(tx).forEach(function (x) { g.fillText(x, X, y); y += alto; }); }
        g.fillStyle = '#051C2C'; g.fillRect(0, 0, W, H);
        g.save(); g.translate(560, 935); g.scale(0.82, 0.82); g.lineWidth = 1;
        Object.keys(G.paths).forEach(function (c) { var p = new Path2D(G.paths[c]); g.fillStyle = '#1B3547'; g.strokeStyle = '#3A5468'; g.fill(p); g.stroke(p); });
        g.strokeRect(G.caja[0], G.caja[1], G.caja[2], G.caja[3]);
        g.beginPath(); g.arc(m.mapa_x, m.mapa_y, 17, 0, 7); g.lineWidth = 3.5; g.strokeStyle = '#fff'; g.stroke(); g.beginPath(); g.arc(m.mapa_x, m.mapa_y, 8, 0, 7); g.fillStyle = '#00A9F4'; g.fill(); g.restore();
        var px = 112; letra('t', px, '#fff'); while (px > 64 && parte(m.n).length > 1) { px -= 8; letra('t', px, '#fff'); }
        pon(m.n, px * 1.1); y += 34 - px * 0.42; letra('b', 32, '#C9D6E2'); pon(lugar(m), 40); y += 114;
        bloques(m).forEach(function (b) {
          if (b[0]) { letra('t', 132, '#00A9F4'); g.fillText(b[0], X, y); y += 62; letra('b', 36, '#fff'); pon(b[1] + '.', 48); letra('r', 32, '#C9D6E2'); pon(b[2] + '.', 44); y += 112; }
          else { y -= 40; letra('b', 40, '#fff'); g.fillText(b[1], X, y); y += 50; letra('r', 32, '#C9D6E2'); pon(b[2] + '.', 44); y += 70; }
        });
        y = 1150; letra('t', 50, '#fff'); g.fillText('¿Y en tu municipio?', X, y);
        letra('r', 26, '#C9D6E2'); ['Datos oficiales de 2021 a 2026'].concat(WEB.replace(/^https?:\/\/|[^\/]*$/g, '').replace(/\/$/, '').split('/')).forEach(function (x, i) { g.fillText(x + (i === 1 ? '/' : ''), X, 1200 + 36 * i); });
        return new Promise(function (si) { cv.toBlob(si, 'image/png'); });
      });
    }
    function comparte(m) {
      var c = el('div', { 'class': 'mu-sh', role: 'group', 'aria-label': 'Compartir la ficha de ' + m.n }, ficha), u = enlace(m), tx = mensaje(m), nom = u.slice(u.lastIndexOf('/') + 1).replace('.html', '.png');
      el('a', { 'class': 'btn', href: 'https://wa.me/?text=' + encodeURIComponent(tx + '\n' + u), target: '_blank', rel: 'noopener' }, c, 'Enviar por WhatsApp');
      var bc = boton(c, 'Copiar enlace', 'btn sec'), bi = boton(c, NAVEGA ? 'Compartir imagen' : 'Descargar imagen', 'btn sec');
      bc.addEventListener('click', function () { copia(bc, u); });
      bi.addEventListener('click', function () {
        bi.disabled = true;
        imagen(m).then(function (b) {
          var f = NAVEGA && new File([b], nom, { type: 'image/png' });
          if (f && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], text: tx + '\n' + u }).catch(function (er) { if (er.name !== 'AbortError') baja(b); });
          baja(b);
        }).then(function () { bi.disabled = false; }, function () { bi.disabled = false; });
      });
      function baja(b) { var a = el('a', { href: URL.createObjectURL(b), download: nom }, d.body); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
    }

    /* ficha */
    function barras(padre, filas, dec, uni) {
      var mx = Math.max.apply(null, filas.map(function (f) { return f[1]; }));
      filas.forEach(function (f, i) { var r = el('div', { 'class': 'mu-f' + (i ? '' : ' yo') }, padre); el('span', null, r, f[0]); el('i', { style: 'width:' + Math.max(0.5, 100 * f[1] / mx).toFixed(1) + '%' }, el('span', null, r)); el('b', null, r, fmt(f[1], dec) + uni); });
    }
    function puesto(padre, k, m, tx) {
      var xs = T.filter(function (x) { return hay(x[k]); }).sort(function (a, b) { return b[k] - a[k]; }), i = xs.indexOf(m) + 1;
      if (i) el('p', null, padre, 'De los ' + fmt(xs.length) + ' municipios con dato, ocupa el puesto ' + fmt(i) + ' ' + tx + '; el 1 es el que más esfuerzo pide.');
    }
    function sec(t) { var x = el('section', { 'class': 'mu-s' }, ficha); el('h3', null, x, t); return x; }
    function pinta(m) {
      var pr = G.prov[m.p][0], rp = M.ref[m.p], es = M.ref.ES, tipo = casa[m.c] ? 'una casa' : 'un piso', dv = m.viviendas_nuevas, dp = m.poblacion - m.poblacion_2021;
      vacia(ficha);
      el('p', { 'class': 'exp-ca-t' }, ficha, lugar(m));
      el('h2', null, ficha, m.n);
      if (m.z) el('p', { 'class': 'mu-et' }, ficha, (m.z === 1 ? 'Zona tensionada' : 'Zona tensionada en una parte del municipio') + ': los contratos nuevos tienen límite de precio');
      var fr = [];
      if (hay(m.anios_renta)) fr.push('Comprar una vivienda de 90 m² cuesta ' + fmt(m.anios_renta, 1) + ' años de la renta bruta media de un hogar.');
      if (hay(m.alquiler_sobre_renta_pct)) fr.push('Alquilar ' + tipo + ' de 90 m² se lleva el ' + fmt(m.alquiler_sobre_renta_pct) + ' % de su renta neta.');
      if (!fr.length && hay(m.no_principales_pct)) fr.push('El ' + fmt(m.no_principales_pct) + ' % de las viviendas no es la residencia habitual de nadie. Hay muy pocos alquileres declarados para dar un precio fiable.');
      el('p', { 'class': 'mu-lead' }, ficha, fr.join(' '));
      var kp = [], ratio = hay(dv) && dv >= 50 && dp > 0 ? dp / dv : null;
      if (hay(m.valor_tasado)) kp.push([fmt(m.valor_tasado) + ' €', 'por metro cuadrado al comprar']);
      if (hay(m.alquiler_m2)) kp.push([fmt(m.alquiler_m2, 1) + ' €', 'por metro cuadrado al mes de alquiler, contratos en vigor']);
      if (hay(m.renta_neta_hogar)) kp.push([fmt(m.renta_neta_hogar) + ' €', 'de renta neta media por hogar en 2024']);
      if (kp.length < 3 && hay(m.no_principales_pct)) kp.push([fmt(m.no_principales_pct) + ' %', 'de las viviendas no son residencia habitual (2021)']);
      if (kp.length < 3 && hay(m.poblacion_var_pct)) kp.push([(m.poblacion_var_pct > 0 ? '+' : '') + fmt(m.poblacion_var_pct, 1) + ' %', 'de población entre 2021 y 2026']);
      if (kp.length < 3 && hay(m.compraventas_12m)) kp.push([fmt(m.compraventas_12m), 'viviendas vendidas en un año']);
      var kc = el('div', { 'class': 'exp-kpi' }, ficha);
      kp.slice(0, 3).forEach(function (k) { var x = el('div', null, kc); el('b', null, x, k[0]); el('span', null, x, k[1]); });
      comparte(m);

      var a = sec('Comprar, € por m²');
      if (hay(m.valor_tasado)) {
        barras(a, [[m.n.split('/')[0], m.valor_tasado], ['Provincia', rp[0]], ['España', es[0]]], 0, ' €');
        el('p', null, a, (hay(m.valor_tasado_var5_pct) ? 'Ha subido un ' + fmt(m.valor_tasado_var5_pct) + ' % en cinco años, sin descontar la inflación. ' : '') + 'Se basa en ' + fmt(m.tasaciones) + ' tasaciones' + (m.tasaciones < 100 ? '; con tan pocas, puede oscilar de un trimestre a otro.' : '.'));
        puesto(a, 'anios_renta', m, 'en años de renta para comprar');
        el('p', null, a, 'Los ' + G.bde + ' años de renta que damos para España son otra medida, del Banco de España: usa la renta del hogar mediano, que gana menos que la media. No compares las dos cifras.');
      } else {
        barras(a, [['Provincia', rp[0]], ['España', es[0]]], 0, ' €'); a.querySelector('.yo').classList.remove('yo');
        el('p', null, a, 'El Ministerio no publica el precio de este municipio. La media de la provincia incluye la capital y puede ser muy distinta.');
      }
      if (hay(m.compraventas_12m) && m.compraventas_12m > 0) el('p', null, a, 'En los doce meses hasta septiembre de 2026 ' + (m.compraventas_12m === 1 ? 'se vendió 1 vivienda.' : 'se vendieron ' + fmt(m.compraventas_12m) + ' viviendas.'));

      var b = sec('Alquilar, € por m² al mes');
      if (hay(m.alquiler_m2)) {
        barras(b, [[m.n.split('/')[0], m.alquiler_m2], ['Provincia', casa[m.c] ? rp[2] : rp[1]]], 1, ' €');
        el('p', null, b, 'La mitad de los alquileres está entre ' + fmt(m.alquiler_p25, 1) + ' y ' + fmt(m.alquiler_p75, 1) + ' €. ' + (casa[m.c] ? 'Son casas unifamiliares, porque hay pocos pisos alquilados. ' : '') + 'Sale de ' + fmt(m.alquiler_viviendas) + ' viviendas alquiladas' + (m.alquiler_viviendas < 100 ? '; tómalo como orientación.' : '.'));
        if (hay(m.alquiler_var_pct)) el('p', null, b, 'El alquiler de las mismas viviendas ' + (m.alquiler_var_pct < 0 ? 'bajó' : 'subió') + ' un ' + fmt(Math.abs(m.alquiler_var_pct), 1) + ' % entre 2021 y 2024.');
        puesto(b, 'alquiler_sobre_renta_pct', m, 'en parte de la renta que se va en el alquiler');
      } else {
        barras(b, [['Provincia, pisos', rp[1]], ['Provincia, casas', rp[2]]], 1, ' €'); b.querySelector('.yo').classList.remove('yo');
        el('p', null, b, 'Aquí hay menos de 30 viviendas alquiladas en las declaraciones de la renta, muy pocas para dar un precio fiable.');
      }

      var v = sec('Vecinos y viviendas, 2021-2025');
      if (hay(dv) && dv > 0 && dp > 0) {
        barras(v, [['Vecinos más', dp], ['Viviendas más', dv]], 0, '');
        if (ratio) el('p', null, v, 'Son ' + fmt(ratio, 1) + ' vecinos por cada vivienda añadida. En España, sin contar el País Vasco y Navarra, ' + fmt(M.ratio, 1) + '.');
      } else {
        var tx = !hay(m.poblacion_2021) ? 'El municipio se creó después de 2021.' : dp === 0 ? 'Tiene los mismos habitantes que en 2021.' : 'Tiene ' + fmt(Math.abs(dp)) + (Math.abs(dp) === 1 ? ' habitante ' : ' habitantes ') + (dp > 0 ? 'más' : 'menos') + ' que en 2021' + (hay(m.poblacion_var_pct) ? ' (' + (dp > 0 ? '+' : '') + fmt(m.poblacion_var_pct, 1) + ' %)' : '') + '.';
        if (m.c === '48036') tx = 'Usansolo se separó de Galdakao en estos años, así que la población no se puede comparar con la de 2021.';
        el('p', null, v, tx + (hay(dv) && dv > 0 ? ' El Catastro cuenta ' + fmt(dv) + ' viviendas más.' : ''));
      }
      if (hay(m.no_principales_pct)) el('p', null, v, 'El ' + fmt(m.no_principales_pct) + ' % de las viviendas no era residencia habitual en 2021: segundas residencias, vacías o de otro uso.');
      if (hay(m.turisticas)) el('p', null, v, m.turisticas === 0 ? 'El INE no encontró viviendas turísticas anunciadas en mayo de 2026.' : (m.turisticas === 1 ? 'Se anunciaba 1 vivienda turística' : 'Se anunciaban ' + fmt(m.turisticas) + ' viviendas turísticas') + ' en mayo de 2026, el ' + fmt(m.turisticas_pct, 1) + ' % del total.');
      var f = el('p', { 'class': 'd-sig' }, ficha); el('a', { href: 'explorador.html?p=' + m.p }, f, 'Cuántas viviendas faltan en la provincia: ' + pr);
      yo.setAttribute('cx', m.mapa_x); yo.setAttribute('cy', m.mapa_y);
    }
    function elige(m) { act = m; inp.value = m.n; cierra(); urlPon('m', m.c); pinta(m); }

    /* buscador */
    var ops = [], sel = -1;
    function cierra() { lis.hidden = true; vacia(lis); ops = []; sel = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
    function marca(i) { sel = i; Array.prototype.forEach.call(lis.children, function (x, j) { x.setAttribute('aria-selected', j === i ? 'true' : 'false'); }); if (i > -1) inp.setAttribute('aria-activedescendant', 'mu-o' + i); }
    function busca() {
      var q = normaliza(inp.value).trim(); if (!q) { cierra(); return; }
      var a = [], b = [], c = [];
      T.forEach(function (m) { if (m.qs.indexOf(q) > -1) a.push(m); else if (m.qs.some(function (x) { return x.indexOf(q) === 0; })) b.push(m); else if (m.q.indexOf(q) > -1) c.push(m); });
      cierra(); ops = a.concat(b, c).slice(0, 8);
      if (!ops.length) el('span', { role: 'option', 'aria-disabled': 'true', 'aria-selected': 'false' }, lis, 'Ningún municipio con ese nombre');
      ops.forEach(function (m, i) { var o = el('span', { role: 'option', id: 'mu-o' + i, 'aria-selected': 'false' }, lis, m.n); el('small', null, o, G.prov[m.p][0]); o.addEventListener('pointerdown', function (ev) { ev.preventDefault(); }); o.addEventListener('click', function () { elige(m); }); });
      lis.hidden = false; inp.setAttribute('aria-expanded', 'true');
    }
    inp.addEventListener('input', busca);
    inp.addEventListener('focus', function () { inp.select(); });
    inp.addEventListener('blur', function () { cierra(); if (act) inp.value = act.n; });
    inp.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown' && ops.length) { ev.preventDefault(); marca((sel + 1) % ops.length); }
      else if (ev.key === 'ArrowUp' && ops.length) { ev.preventDefault(); marca((sel + ops.length - 1) % ops.length); }
      else if (ev.key === 'Enter' && ops.length) { ev.preventDefault(); elige(ops[Math.max(sel, 0)]); }
      else if (ev.key === 'Escape') { cierra(); }
    });
    puntos(); act = porC[QS.get('m')] || porC['28079']; inp.value = act.n; pinta(act);
  });

  /* ---------------------------------------------------------------- tablero de soluciones: fichas, provincia y detalle que se pasa como una historia */
  (function () {
    var nodo = d.getElementById('tb-datos'), dl = d.createElement('dialog'); if (!nodo || !dl.showModal) return;
    var D = JSON.parse(nodo.textContent), fs = Array.prototype.slice.call(d.querySelectorAll('.tb-f')), xs = Array.prototype.slice.call(d.querySelectorAll('.tb-x'));
    var sel = d.getElementById('tb-p'), nota = d.querySelector('.tb-n'), casa = d.getElementById('fichas'), grupo = '', act = -1;
    d.documentElement.classList.add('js'); d.querySelector('.tb-ctl').hidden = false;

    function encaja(k) { return !D.s[k] || !!D.s[k][sel.value]; }
    function pinta() {
      var p = sel.value, m = 0;
      fs.forEach(function (f) {
        var k = f.getAttribute('data-k'), g = !grupo || f.getAttribute('data-g') === grupo, vigor = p && k === 'topes' && encaja(k), si = p && D.s[k] && k !== 'topes' && encaja(k);
        f.classList.toggle('fuera', !g || !!(p && !encaja(k))); f.classList.toggle('dentro', !!(g && si)); f.classList.toggle('vigor', !!(g && vigor));
        if (si) m++;
      });
      nota.textContent = !p ? 'Toca una medida para ver los estudios.' : m ? 'En ' + D.n[p] + (m === 1 ? ' encaja 1 medida' : ' encajan ' + m + ' medidas') + '. Tócalas para ver por qué.' : 'No hay datos suficientes para asignar medidas a ' + D.n[p] + '.';
    }
    sel.addEventListener('change', function () { pinta(); urlPon('p', sel.value); });
    xs.forEach(function (x) { x.addEventListener('click', function () { grupo = x.getAttribute('data-g'); xs.forEach(function (y) { y.setAttribute('aria-pressed', y === x ? 'true' : 'false'); }); pinta(); }); });

    dl.className = 'hist'; d.querySelector('.d-tema').appendChild(dl);
    var barra = el('div', { 'class': 'hist-p', 'aria-hidden': 'true' }, dl), cont = el('div', { 'class': 'hist-c', tabindex: '-1' }, dl), pie = el('div', { 'class': 'hist-b' }, dl);
    D.o.forEach(function () { el('i', null, barra); });
    var ant = el('button', { type: 'button' }, pie, 'Anterior'), cierra = el('button', { type: 'button' }, pie, 'Cerrar'), sig = el('button', { type: 'button', 'class': 'sig' }, pie, 'Siguiente');
    function mapa(caja, k) {
      if (caja.firstChild) vacia(caja);
      var svg = el('svg', { viewBox: D.vb, role: 'img', 'aria-label': 'Provincias donde encaja: ' + Object.keys(D.s[k]).map(function (c) { return D.n[c]; }).join(', ') }, caja);
      Object.keys(D.paths).forEach(function (c) {
        var si = D.s[k][c], t = el('path', { d: D.paths[c], fill: si ? '#1F5C99' : '#DDE2E8', stroke: c === sel.value ? '#051C2C' : '#fff', 'stroke-width': c === sel.value ? 2 : 0.6 }, svg);
        el('title', null, t, D.n[c] + ': ' + (si || 'no se dan las condiciones'));
      });
      el('rect', { x: D.caja[0], y: D.caja[1], width: D.caja[2], height: D.caja[3], fill: 'none', stroke: C.gris, 'stroke-width': 0.8 }, svg);
    }
    function guarda() { if (act > -1 && cont.firstChild) casa.appendChild(cont.firstChild); }
    function abre(i) {
      guarda(); act = (i + D.o.length) % D.o.length;
      var k = D.o[act], a = d.getElementById('s-' + k), m = a.querySelector('.fd-m'), por = a.querySelector('.fd-pq');
      cont.appendChild(a); if (m) mapa(m, k);
      if (por) por.remove();
      if (m && sel.value) { por = el('p', { 'class': 'fd-pq' }, null, D.n[sel.value] + ': ' + (D.s[k][sel.value] || 'no se dan las condiciones, o falta el dato') + '.'); m.parentNode.insertBefore(por, m); }
      Array.prototype.forEach.call(barra.children, function (x, j) { x.className = j <= act ? 'ya' : ''; });
      dl.setAttribute('aria-label', a.querySelector('h3').textContent);
      if (!dl.open) { dl.showModal(); d.documentElement.style.overflow = 'hidden'; }
      cont.scrollTop = 0; urlPon('s', k);
    }
    ant.addEventListener('click', function () { abre(act - 1); }); sig.addEventListener('click', function () { abre(act + 1); }); cierra.addEventListener('click', function () { dl.close(); });
    dl.addEventListener('close', function () { var k = D.o[act]; guarda(); act = -1; d.documentElement.style.overflow = ''; urlPon('s', ''); fs.forEach(function (f) { if (f.getAttribute('data-k') === k) f.focus({ preventScroll: true }); }); });
    dl.addEventListener('click', function (ev) { if (ev.target === dl) dl.close(); });
    dl.addEventListener('keydown', function (ev) { if (ev.key === 'ArrowRight') abre(act + 1); if (ev.key === 'ArrowLeft') abre(act - 1); });
    var x0 = null, y0 = 0;
    cont.addEventListener('touchstart', function (ev) { x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; }, { passive: true });
    cont.addEventListener('touchend', function (ev) { if (x0 === null) return; var dx = ev.changedTouches[0].clientX - x0, dy = ev.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) abre(act + (dx < 0 ? 1 : -1)); }, { passive: true });
    fs.forEach(function (f) { f.addEventListener('click', function (ev) { if (ev.metaKey || ev.ctrlKey) return; ev.preventDefault(); abre(D.o.indexOf(f.getAttribute('data-k'))); }); });
    var p0 = QS.get('p'), k0 = QS.get('s') || (location.hash.indexOf('#s-') === 0 ? location.hash.slice(3) : '');
    if (p0 && D.n[p0]) sel.value = p0;
    pinta(); if (D.o.indexOf(k0) > -1) abre(D.o.indexOf(k0));
  })();

  /* ---------------------------------------------------------------- explorador de cifras */
  (function () {
    var nodo = d.getElementById('cif-datos'); if (!nodo) return;
    var D = JSON.parse(nodo.textContent), F = D.f;
    var q = d.getElementById('cif-q'), st = d.getElementById('cif-t'), sp = d.getElementById('cif-p');
    var chips = Array.prototype.slice.call(d.querySelectorAll('.cif-capas .chip'));
    var nres = d.querySelector('.cif-n'), graf = d.getElementById('cif-graf'), tabla = d.getElementById('t-cifras');
    var tb = tabla.tBodies[0], lim = 60, orden = { k: null, asc: true };
    q.value = QS.get('q') || ''; st.value = QS.get('t') || ''; sp.value = QS.get('per') || '';
    var capasUrl = QS.get('capa'); if (capasUrl) { var cs = capasUrl.split(','); chips.forEach(function (c) { c.setAttribute('aria-pressed', cs.indexOf(c.getAttribute('data-capa')) > -1 ? 'true' : 'false'); }); }
    function capasOn() { return chips.filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; }).map(function (c) { return c.getAttribute('data-capa'); }); }
    function enPer(f, per) {
      if (!per) return true; if (f.a === null) return false;
      var m = per.split('-'), a = m[0] ? +m[0] : -1e9, b = m[1] ? +m[1] : 1e9;
      if (per.charAt(0) === '-') { a = -1e9; b = +m[1]; }
      return f.a >= a && f.a <= b;
    }
    function filtra(sinTema) {
      var t = normaliza(q.value), caps = capasOn(), per = sp.value;
      return F.filter(function (f) {
        return (sinTema || !st.value || f.t === st.value) && caps.indexOf(f.ca) > -1 && enPer(f, per) &&
          (!t || normaliza(f.i + ' ' + f.co + ' ' + f.p + ' ' + f.u + ' ' + f.id).indexOf(t) > -1);
      });
    }
    var cols = [['i', 'Indicador'], ['v', 'Valor'], ['u', 'Unidad'], ['p', 'Periodo'], ['co', 'Ámbito'], ['ca', 'Capa'], ['t', 'Tema']];
    Array.prototype.forEach.call(tabla.tHead.rows[0].cells, function (th, j) {
      var b = el('button', { type: 'button', 'class': 'orden' }); while (th.firstChild) b.appendChild(th.firstChild); th.appendChild(b);
      th.setAttribute('aria-sort', 'none');
      b.addEventListener('click', function () {
        orden.asc = orden.k === cols[j][0] ? !orden.asc : true; orden.k = cols[j][0];
        Array.prototype.forEach.call(tabla.tHead.rows[0].cells, function (x) { x.setAttribute('aria-sort', 'none'); });
        th.setAttribute('aria-sort', orden.asc ? 'ascending' : 'descending'); pinta();
      });
    });
    var mas = el('p', { 'class': 'cif-mas' }); tabla.closest('.tabla').after(mas);
    var bmas = boton(mas, 'Mostrar más', 'btn sec'); bmas.addEventListener('click', function () { lim += 120; pinta(); });
    function valor(f) {
      if (/^año( \(|$)/.test(f.u)) return f.v === null ? '—' : String(Math.round(f.v)) + (f.mn !== null && f.mx !== null && f.mn !== f.mx ? ' (' + Math.round(f.mn) + ' a ' + Math.round(f.mx) + ')' : '');   /* un año no lleva separador de miles */
      var s = fmtAuto(f.v);
      if (f.mn !== null && f.mx !== null && (f.mn !== f.v || f.mx !== f.v)) s += ' (' + fmtAuto(f.mn) + ' a ' + fmtAuto(f.mx) + ')';
      return s || '—';
    }
    function pinta() {
      var fs = filtra(false);
      if (orden.k) fs.sort(function (a, b) {
        var x = a[orden.k], y = b[orden.k];
        if (typeof x === 'number' || typeof y === 'number') { if (x === null) return 1; if (y === null) return -1; return orden.asc ? x - y : y - x; }
        return orden.asc ? String(x).localeCompare(String(y), 'es') : String(y).localeCompare(String(x), 'es');
      });
      nres.textContent = fs.length + ' de ' + F.length + ' cifras';
      vacia(tb);
      fs.slice(0, lim).forEach(function (f) {
        var r = el('tr', { title: f.id }, tb);
        el('td', { 'data-l': 'Indicador' }, r, f.i);
        el('td', { 'data-l': 'Valor', 'class': 'num' }, r, valor(f));
        el('td', { 'data-l': 'Unidad' }, r, f.u);
        el('td', { 'data-l': 'Periodo' }, r, f.p);
        el('td', { 'data-l': 'Ámbito' }, r, f.co);
        el('td', { 'data-l': 'Capa' }, r, f.ca);
        el('td', { 'data-l': 'Tema' }, r, f.t);
      });
      mas.hidden = fs.length <= lim;
      bmas.textContent = 'Mostrar ' + Math.min(120, fs.length - lim) + ' más';
      /* recuento por tema con los demás filtros: barras que también filtran */
      vacia(graf);
      var todas = filtra(true), cuenta = {};
      todas.forEach(function (f) { cuenta[f.t] = (cuenta[f.t] || 0) + 1; });
      var mx = Math.max.apply(null, D.temas.map(function (t) { return cuenta[t] || 0; }).concat([1]));
      el('p', { 'class': 'cif-g-t' }, graf, 'Cifras por tema (pulse para filtrar)');
      D.temas.forEach(function (t) {
        if (!F.some(function (f) { return f.t === t; })) return;
        var n = cuenta[t] || 0;
        var b = boton(graf, '', 'cif-b', { 'aria-pressed': st.value === t ? 'true' : 'false' });
        el('span', { 'class': 'cif-b-t' }, b, t);
        var pista = el('span', { 'class': 'cif-b-p' }, b); el('i', { style: 'width:' + (n / mx * 100).toFixed(1) + '%' }, pista);
        el('b', null, b, String(n));
        b.addEventListener('click', function () { st.value = st.value === t ? '' : t; cambio(); });
      });
    }
    function cambio() {
      urlPon('q', q.value); urlPon('t', st.value); urlPon('per', sp.value);
      var caps = capasOn(); urlPon('capa', caps.length === chips.length ? '' : caps.join(','));
      lim = 60; pinta();
    }
    q.addEventListener('input', cambio); st.addEventListener('change', cambio); sp.addEventListener('change', cambio);
    chips.forEach(function (c) { c.addEventListener('click', function () { c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); cambio(); }); });
    d.getElementById('cif-csv').addEventListener('click', function () {
      var out = [['id', 'indicador', 'valor', 'min', 'max', 'unidad', 'periodo', 'ambito', 'capa', 'fecha_dato', 'tema']];
      filtra(false).forEach(function (f) { out.push([f.id, f.i, f.v, f.mn, f.mx, f.u, f.p, f.co, f.ca, f.f, f.t]); });
      descarga('cifras_filtradas.csv', out);
    });
    var bl = d.getElementById('cif-link'); bl.addEventListener('click', function () { copia(bl); });
    pinta();
  })();

  /* ---------------------------------------------------------------- relato: aparición al entrar en pantalla, contadores, hilo y «mi provincia»
     Sin JavaScript (o con prefers-reduced-motion) todo el contenido está visible y con su valor final: esta capa solo anima la entrada. */
  (function () {
    var quieto = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    d.querySelectorAll('figure.graf').forEach(function (f) { if (!f.closest('.rv')) f.classList.add('rv'); });
    var rvs = [].slice.call(d.querySelectorAll('.rv'));
    function cuenta(n) {
      var v = parseFloat(n.getAttribute('data-v')), dec = +n.getAttribute('data-dec') || 0, fin = n.textContent, t0 = null, dur = 1300;
      if (!(v > 0)) return;
      function paso(t) {
        if (t0 === null) t0 = t;
        var p = Math.min(1, (t - t0) / dur), k = 1 - Math.pow(1 - p, 3);
        n.textContent = p < 1 ? fmt(v * k, dec) : fin;
        if (p < 1) requestAnimationFrame(paso);
      }
      requestAnimationFrame(paso);
    }
    function trazos(r) {
      r.querySelectorAll('figure.graf svg path').forEach(function (p) {
        if (p.getAttribute('fill') !== 'none' || p.getAttribute('stroke-dasharray') || !p.getAttribute('stroke')) return;
        p.setAttribute('pathLength', '1'); p.classList.add('ln');
      });
    }
    function ver(r) {
      if (r.classList.contains('visto')) return;
      if (!quieto) trazos(r);
      r.classList.add('visto');
      if (!quieto) r.querySelectorAll('.cnt').forEach(function (n) { if (n.closest('.rv') === r) cuenta(n); });
      setTimeout(function () { r.classList.add('hecho'); }, 2600);
    }
    if (quieto || !('IntersectionObserver' in window)) rvs.forEach(function (r) { r.classList.add('visto', 'hecho'); });
    else {
      R.classList.add('anima');
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (x) { if (x.isIntersecting) { ver(x.target); io.unobserve(x.target); } });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0 });
      rvs.forEach(function (r) { io.observe(r); });
      /* un enlace a un ancla revela su destino aunque el observador aún no lo haya visto */
      if (location.hash) { var dst = d.getElementById(location.hash.slice(1)); if (dst) { var rr = dst.closest('.rv'); if (rr) ver(rr); } }
    }

    /* hilo de la portada: la pregunta en curso según el desplazamiento */
    var hl = d.querySelector('.hilo[data-portada="1"]');
    if (hl && 'IntersectionObserver' in window) {
      var links = [].slice.call(hl.querySelectorAll('ol a')), segs = [].slice.call(hl.querySelectorAll('.hilo-seg i'));
      var mt = hl.querySelector('.hm-t'), ma = hl.querySelector('.hm-a'), ms = hl.querySelector('.hm-s'), tit0 = mt.textContent, N = links.length;
      var cortos = links.map(function (a) { return a.querySelector('.h-t').textContent; });
      var pon = function (i) {
        links.forEach(function (a, j) {
          if (j + 1 === i) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
          a.parentNode.classList.toggle('hecho', j + 1 < i);
        });
        segs.forEach(function (s, j) { s.classList.toggle('on', j < i); });
        mt.textContent = i ? i + ' de ' + N + ' · ' + cortos[i - 1] : tit0;
        ma.setAttribute('href', i > 1 ? '#p' + (i - 1) : '#arriba');
        ms.setAttribute('href', i < N ? '#p' + (i + 1) : 'metodologia.html');
      };
      var mira = function (n, i) {
        new IntersectionObserver(function (es) { if (es[0].isIntersecting) pon(i); }, { rootMargin: '-35% 0px -60% 0px' }).observe(n);
      };
      d.querySelectorAll('section.preg[data-i]').forEach(function (s) { mira(s, +s.getAttribute('data-i')); });
      var arr = d.getElementById('arriba'); if (arr) mira(arr, 0);
    }

    /* «¿Y en mi provincia?»: la provincia elegida en la franja de precio/coste y su calendario de cierre */
    var mp = d.getElementById('mp-datos');
    if (mp) {
      var MP = JSON.parse(mp.textContent), sel = d.getElementById('mp-sel'), res = d.querySelector('.mp-res');
      var puntos = [].slice.call(d.querySelectorAll('.fp-pts i')), porC = {}, res0 = res.innerHTML;
      MP.p.forEach(function (p) { porC[p.c] = p; });
      var muestra = function (c) {
        puntos.forEach(function (i) { i.classList.toggle('sel', i.getAttribute('data-c') === c); });
        var p = porC[c];
        if (!p) { res.innerHTML = res0; return; }
        vacia(res);
        el('p', { 'class': 'mp-n' }, res, p.n);
        el('p', null, res, p.q === null ? 'Sin precio publicado de la vivienda de hasta 5 años: no figura en la franja.' :
          'Su vivienda de hasta 5 años vale ' + fmt(p.q, 2) + ' veces el coste de reposición: ' + MP.tramos[p.tr] + '.');
        var cal = el('div', { 'class': 'mp-cal' }, res);
        [[0, 'al ritmo actual'], [2, 'con el doble'], [4, 'con el triple']].forEach(function (r) {
          var v = p.ci[r[0]], dv = el('div', null, cal);
          el('b', null, dv, v === null || v === undefined ? 'Después' : String(v));
          el('span', null, dv, (v === null || v === undefined ? 'de 2041, ' : 'cierra su atraso ') + r[1]);
        });
        el('a', { href: 'explorador.html?p=' + c, 'class': 'p-cap' }, res, 'Ficha completa de ' + p.n);
      };
      sel.addEventListener('change', function () { muestra(sel.value); });
      puntos.forEach(function (i) {
        var t = i.getAttribute('title'); i.removeAttribute('title');
        conTip(i, [{ t: t }]);   /* atajo con ratón o toque; el selector es la vía accesible */
        i.addEventListener('click', function () { sel.value = i.getAttribute('data-c'); muestra(sel.value); });
      });
    }
  })();
})();
