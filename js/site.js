// Moving between pages.
// Links: a black circle grows from where you clicked, the page changes behind it, then it shrinks into the top left corner.
// Back: a short crossfade.
// The next page is fetched and swapped into this one, so the music never stops. If that isn't possible
// (for example when the files are opened from a folder), the browser loads the page normally and the music picks up again.
(() => {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const file = u => u.pathname.split('/').pop() || 'index.html';
  const frame = () => new Promise(r => requestAnimationFrame(r));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const inApp = !!window.PAGES;                       // the in-app preview brings its own pages and has no address bar
  let current = inApp ? 'index.html' : file(location), cover = null, turn = 0;
  const clear = () => { cover?.remove(); cover = null; };

  // Fetching pages
  const pages = new Map();
  const getPage = name => {
    if (!pages.has(name)) pages.set(name, (async () => {
      let html = window.PAGES?.[name];
      if (!html) {
        if (location.protocol === 'file:') throw 0;
        const r = await fetch(name); if (!r.ok) throw 0;
        html = await r.text();
      }
      const doc = new DOMParser().parseFromString(html, 'text/html');
      if (!doc.querySelector('.nav')) throw 0;
      return doc;
    })().catch(() => { pages.delete(name); return null; }));
    return pages.get(name);
  };

  // Each history entry remembers how far down it was scrolled
  let entry = 0, busy = false, spots = {};
  const mark = () => { entry = Date.now() + Math.random(); return { entry }; };
  if (!inApp) {
    history.scrollRestoration = 'manual';
    try { spots = JSON.parse(sessionStorage.getItem('spots')) || {}; } catch {}
    if (history.state?.entry) { entry = history.state.entry; if (spots[entry]) scrollTo({ top: spots[entry], behavior: 'instant' }); }
    else history.replaceState(mark(), '');
    addEventListener('scroll', () => { if (!busy) spots[entry] = scrollY; }, { passive: true });
    addEventListener('pagehide', () => { try { sessionStorage.setItem('spots', JSON.stringify(spots)); } catch {} });
    addEventListener('popstate', e => {
      if (!e.state?.entry) return history.replaceState(mark(), '');    // a jump within the page: the browser scrolls
      entry = e.state.entry;
      const y = spots[entry] ?? null;
      if (file(location) === current) return y === null ? null : scrollTo({ top: y, behavior: 'instant' });
      clear(); go(location.href, 'fade', { back: true, y });
    });
  }

  const put = (doc, url, y) => {
    const player = document.querySelector('.music'), next = document.importNode(doc.body, true);
    current = file(url);
    document.title = doc.title;
    const desc = document.querySelector('meta[name=description]'), d2 = doc.querySelector('meta[name=description]');
    if (desc && d2) desc.content = d2.content;
    [...document.body.childNodes].forEach(n => { if (n !== player) n.remove(); });
    document.body.className = next.className;
    player?.classList.remove('fresh');
    const skip = next.querySelector('.skip');
    if (player) { player.before(skip); player.after(...next.childNodes); } else document.body.append(...next.childNodes);
    root.style.overflow = '';
    const target = url.hash && document.getElementById(url.hash.slice(1));
    const land = () => target && y == null ? target.scrollIntoView({ behavior: 'instant' }) : scrollTo({ top: y || 0, behavior: 'instant' });
    land(); window.initPage(); land();
    const main = document.getElementById('main'); main.tabIndex = -1; main.focus({ preventScroll: true });
  };
  const ready = () => {
    const inView = [...document.images].filter(i => { const r = i.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
    return Promise.race([Promise.allSettled(inView.map(i => i.decode())), wait(350)]);
  };

  async function go(href, how, { back = false, y = null } = {}) {
    const url = new URL(href, inApp ? 'https://preview.local/' : location.href), me = ++turn;
    const doc = await getPage(file(url));
    if (me !== turn) return;
    if (!doc) {                                       // couldn't fetch: load it the normal way
      if (inApp) return clear();
      try { sessionStorage.setItem('arrive', how); } catch {}
      window.music?.save();
      if (back) location.reload(); else location.href = href;
      return void setTimeout(clear, 5000);
    }
    busy = true;
    if (!back && !inApp) history.pushState(mark(), '', url);
    if (how === 'circle') {                           // the circle already covers the screen
      root.classList.remove('circle', 'fade');
      put(doc, url, y);
      await ready(); await frame(); await frame();
      root.classList.add('circle'); clear();
    } else {
      const swap = async () => { root.classList.remove('circle'); root.classList.add('fade'); put(doc, url, y); await ready(); };
      if (document.startViewTransition && !calm) await document.startViewTransition(swap).updateCallbackDone.catch(() => {}); else await swap();
    }
    if (me === turn) busy = false;
  }

  window.leave = (href, x = innerWidth / 2, y = innerHeight / 2) => {
    if (cover) return;
    getPage(file(new URL(href, inApp ? 'https://preview.local/' : location.href)));       // start fetching while the circle grows
    if (calm) return go(href, 'fade');
    cover = document.createElement('div');
    cover.className = 'cover';
    root.append(cover);
    cover.animate(
      { clipPath: [`circle(0% at ${x}px ${y}px)`, `circle(150% at ${x}px ${y}px)`] },
      { duration: 480, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' }
    ).onfinish = () => cover && go(href, 'circle');
  };

  // Fetch a page as soon as a link to it is hovered or touched, so it is ready by the click
  ['pointerover', 'touchstart', 'focusin'].forEach(t => addEventListener(t, e => {
    const h = e.target.closest?.('a[href]')?.getAttribute('href');
    if (h && /^[^:]*\.html(#.*)?$/.test(h) && !navigator.connection?.saveData) getPage(file(new URL(h, inApp ? 'https://preview.local/' : location.href)));
  }, { passive: true }));

  addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target) return;
    const href = a.getAttribute('href');
    if (!/^[^:]*\.html(#.*)?$/.test(href)) return;
    e.preventDefault();
    const u = new URL(href, inApp ? 'https://preview.local/' : location.href);
    if (file(u) === current) {                        // already on this page: just scroll
      const t = u.hash && document.querySelector(u.hash);
      return t ? t.scrollIntoView() : scrollTo({ top: 0 });
    }
    if (a.classList.contains('back')) return cover ? null : go(href, 'fade');
    const r = a.getBoundingClientRect(), key = !e.clientX && !e.clientY;
    leave(href, key ? r.left + r.width / 2 : e.clientX, key ? r.top + r.height / 2 : e.clientY);
  });

  // For normal page loads: the circle replaces the crossfade, so the two never play together
  addEventListener('pageswap', e => { if (cover) e.viewTransition?.skipTransition(); });
  addEventListener('pageshow', e => { if (e.persisted) clear(); });

  // Smooth scrolling starts after the page has landed, so arriving at Projects doesn't scroll there visibly
  addEventListener('load', () => setTimeout(() => root.classList.add('smooth'), 400));
})();

// Music player, top left. It stays in place while pages change, so the song keeps going.
(() => {
  const PLAY = 'Tap to play music', PAUSE = 'Pause';
  const audio = new Audio('audio/music.mp3');
  audio.loop = true; audio.preload = 'none';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const letters = t => [...t].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('');

  const b = document.createElement('button');
  b.type = 'button'; b.className = 'music fresh';
  b.innerHTML = `<span class="music-icon" aria-hidden="true">
    <svg class="play" viewBox="0 0 100 100"><path fill-rule="evenodd" d="M50 0a50 50 0 1 1 0 100a50 50 0 1 1 0-100zM36.1 28.4v43.4q0 2.4 2.1 1.2l37-21.5q2.4-1.4 0-2.8l-37-21.5q-2.1-1.2-2.1 1.2z"/></svg>
    <svg class="pause" viewBox="0 0 100 100"><path fill-rule="evenodd" d="M50 0a50 50 0 1 1 0 100a50 50 0 1 1 0-100zM37 31.2a2.8 2.8 0 0 0-2.8 2.8v32a2.8 2.8 0 0 0 2.8 2.8h6.5a2.8 2.8 0 0 0 2.8-2.8v-32a2.8 2.8 0 0 0-2.8-2.8zM56.5 31.2a2.8 2.8 0 0 0-2.8 2.8v32a2.8 2.8 0 0 0 2.8 2.8h6.5a2.8 2.8 0 0 0 2.8-2.8v-32a2.8 2.8 0 0 0-2.8-2.8z"/></svg>
  </span><span class="music-label" aria-hidden="true"><span><b></b></span></span>`;
  const label = b.querySelector('b');
  document.querySelector('.skip').after(b);

  const show = () => {
    const on = !audio.paused, t = on ? PAUSE : PLAY;
    b.classList.toggle('on', on);
    b.setAttribute('aria-label', on ? 'Pause music' : PLAY);
    if (label.dataset.t === t) return;
    const first = !label.dataset.t;
    label.dataset.t = t; label.innerHTML = letters(t);
    if (!first && !calm) [...label.children].forEach(i => i.animate({ transform: ['translateY(110%)', 'none'] }, { duration: 500, easing: 'cubic-bezier(.16,1,.3,1)' }));
  };
  show();
  audio.addEventListener('play', show); audio.addEventListener('pause', show);
  b.addEventListener('pointerenter', () => { audio.preload = 'auto'; }, { once: true });
  b.addEventListener('click', () => { held = false; audio.paused ? audio.play().catch(show) : audio.pause(); });

  // The three videos pause the song. It comes back when the video closes, if it was playing before.
  let held = false;
  window.music = {
    hold() { if (!audio.paused) { held = true; audio.pause(); } },
    release() { if (held) { held = false; audio.play().catch(show); } },
    save() { if (!audio.paused || held) try { sessionStorage.setItem('music', audio.currentTime); } catch {} }
  };
  // After a normal page load (see transition.js), pick the song up where it was
  try {
    const t = sessionStorage.getItem('music');
    if (t !== null) { sessionStorage.removeItem('music'); audio.currentTime = +t; audio.play().catch(show); }
  } catch {}
})();

// Stickers: grab one and it peels off from the side you hold, tilts as you move it, and sticks where you let go.
// The peel is drawn with WebGL. Without it (or when the files are opened from a folder) the sticker just lifts and tilts.
window.initStickers = signal => {
  const PEEL = 1.92, TILT = 9.2, MAX = 30, EASE = .05, LIFT = .12, SHEEN = .6, PAD = .32, GRID = 32;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let front = 1;

  const VERT = `attribute vec2 at; uniform float peel, press, fit; uniform vec2 axis; varying vec2 uv; varying float lit, dim;
    void main() {
      uv = at; vec2 p = at * 2. - 1.; lit = dim = 0.;
      if (peel > 0.) {
        float d = .5 - dot(at - .5, axis), line = peel * 2. - .3, k = smoothstep(line - .6, line, d);
        p *= 1. + (1. - k) * ${LIFT};
        float bend = smoothstep(line - .6, line - .3, d) * (1. - smoothstep(line - .18, line + .05, d));
        p -= axis * bend * mix(.12, .06, press);
        lit = bend * .75 * pow(1. - k, 1.2); dim = bend * .75 * pow(k, 1.2);
      }
      gl_Position = vec4(p.x * fit, -p.y * fit, 0., 1.);
    }`;
  const FRAG = `precision mediump float; uniform sampler2D pic; uniform vec2 tilt; varying vec2 uv; varying float lit, dim;
    void main() {
      vec4 t = texture2D(pic, uv); if (t.a < .01) discard;
      vec3 c = t.rgb / t.a;
      float g = fract((uv.x + uv.y) * .5 + (tilt.x + tilt.y) * .05);
      float sweep = smoothstep(.2, .5, g) * (1. - smoothstep(.5, .8, g));
      c = mix(c, vec3(1.), sweep * ${SHEEN} * smoothstep(.035, 1., min(1., length(tilt) / ${MAX}.)));
      c = mix(c, vec3(1.), lit * .4);
      c *= 1. - dim * .55;
      gl_FragColor = vec4(c, 1.) * t.a;
    }`;

  // Made the first time a sticker is picked up
  const peeler = (img, holder) => {
    const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: true });
    if (!gl) return null;
    const part = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, part(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, part(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const pts = [], idx = [], n = GRID + 1;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) pts.push(x / GRID, y / GRID);
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) { const i = y * n + x; idx.push(i, i + 1, i + n, i + 1, i + n + 1, i + n); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(prog, 'at'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); } catch { return null; }
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const u = Object.fromEntries(['peel', 'press', 'fit', 'axis', 'tilt'].map(k => [k, gl.getUniformLocation(prog, k)]));
    canvas.setAttribute('aria-hidden', 'true'); holder.append(canvas);
    signal.addEventListener('abort', () => gl.getExtension('WEBGL_lose_context')?.loseContext());
    let fit = 1;
    return {
      canvas,
      size() {
        const w = img.offsetWidth, h = img.offsetHeight, side = 1 + PAD * 2, dpr = Math.min(2, devicePixelRatio || 1);
        canvas.width = w * side * dpr; canvas.height = h * side * dpr; fit = 1 / side;
        gl.viewport(0, 0, canvas.width, canvas.height);
      },
      draw(s) {
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(u.peel, s.peel); gl.uniform1f(u.press, s.held ? 0 : 1); gl.uniform1f(u.fit, fit);
        gl.uniform2f(u.axis, Math.cos(s.angle), Math.sin(s.angle)); gl.uniform2f(u.tilt, s.tx, s.ty);
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      }
    };
  };

  document.querySelectorAll('.sticker').forEach(li => {
    const move = li.firstElementChild, tilt = move.firstElementChild, turn = tilt.firstElementChild, img = turn.firstElementChild;
    const lean = (parseFloat(getComputedStyle(li).getPropertyValue('--t')) || 0) * Math.PI / 180;
    const s = { x: 0, y: 0, peel: 0, tx: 0, ty: 0, angle: 0, held: false };
    let peel, raf = 0, t0 = 0, grab = null, last = null;
    const middle = () => { const r = li.getBoundingClientRect(); return [r.left + r.width / 2 + s.x, r.top + r.height / 2 + s.y]; };

    const paint = () => {
      const e = s.peel * s.peel * (3 - 2 * s.peel), up = s.peel > 0;
      if (peel) { if (up) peel.draw(s); turn.classList.toggle('peeling', up); }
      else img.style.scale = 1 + e * LIFT;
      turn.style.filter = `drop-shadow(0 ${1 + 12 * e}px ${2 + 12 * e}px rgba(0,0,0,${.3 + .2 * e}))`;
      tilt.style.transform = s.tx || s.ty ? `rotateX(${s.tx}deg) rotateY(${s.ty}deg)` : '';
    };
    const tick = t => {
      const d = Math.min(.1, (t - t0) / 1000); t0 = t;
      s.peel = clamp(s.peel + (s.held ? 1 : -1) * PEEL * d, 0, 1);
      if (!s.held) { s.tx *= .9; s.ty *= .9; if (Math.abs(s.tx) + Math.abs(s.ty) < .1) s.tx = s.ty = 0; }
      paint();
      raf = s.held || s.peel > 0 || s.tx || s.ty ? requestAnimationFrame(tick) : 0;
    };

    move.addEventListener('pointerdown', e => {
      if (e.button || grab) return;
      e.preventDefault(); move.setPointerCapture(e.pointerId); move.classList.add('held');
      li.style.zIndex = ++front;
      grab = [e.clientX - s.x, e.clientY - s.y]; last = [e.clientX, e.clientY, performance.now()];
      if (calm) return;
      if (peel === undefined) peel = img.complete && img.naturalWidth ? peeler(img, turn) : null;
      peel?.size();
      const [cx, cy] = middle(), r = li.getBoundingClientRect();
      tilt.style.transformOrigin = `${e.clientX - r.left - s.x}px ${e.clientY - r.top - s.y}px`;
      s.angle = Math.atan2(e.clientY - cy, e.clientX - cx) - lean;
      s.held = true; s.peel = 0;
      if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(tick); }
    });
    move.addEventListener('pointermove', e => {
      if (!grab) return;
      const r = li.getBoundingClientRect(), now = performance.now(), f = 16 / Math.max(1, now - last[2]);
      s.x = clamp(e.clientX - grab[0], -r.left - r.width / 2, document.documentElement.clientWidth - r.left - r.width / 2);
      s.y = e.clientY - grab[1];
      move.style.transform = `translate(${s.x}px,${s.y}px)`;
      if (calm) return;
      s.tx += (clamp(-(e.clientY - last[1]) * f * TILT, -MAX, MAX) - s.tx) * EASE;
      s.ty += (clamp((e.clientX - last[0]) * f * TILT, -MAX, MAX) - s.ty) * EASE;
      last = [e.clientX, e.clientY, now];
    });
    const drop = () => {
      if (!grab) return;
      grab = null; move.classList.remove('held');
      if (s.held && s.peel >= .95) { const [cx, cy] = middle(); s.angle = Math.atan2(cy - last[1], cx - last[0]) - lean; }   // press down from the held side
      s.held = false;
    };
    move.addEventListener('pointerup', drop); move.addEventListener('pointercancel', drop);
  });
};

// Runs once per page. transition.js calls it again after swapping in the next page.
window.initPage = () => {
  window.endPage?.abort();
  const { signal } = window.endPage = new AbortController();
  const $ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // Rolling letters
  const letters = t => [...t].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('');
  $('.roll').forEach(el => {
    const t = el.textContent;
    el.innerHTML = `<span class="a" aria-hidden="true">${letters(t)}</span><span class="b" aria-hidden="true">${letters(t)}</span>`;
    const host = el.closest('a,button');
    if (!host.hasAttribute('aria-label')) host.setAttribute('aria-label', host.textContent === t + t ? t : el.dataset.label || t);
  });
  $('.name span').forEach(el => { el.setAttribute('aria-hidden', 'true'); el.innerHTML = letters(el.textContent); });

  // Reveal on scroll
  const seen = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  $('.rise').forEach(el => seen.observe(el));

  // Bio: words light up as you scroll
  const bio = document.querySelector('.bio');
  let words = [];
  if (bio) {
    const walk = n => [...n.childNodes].forEach(c => {
      if (c.nodeType === 1) return walk(c);
      if (c.nodeType !== 3) return;
      const f = document.createDocumentFragment();
      c.textContent.split(/(\s+)/).forEach(w => {
        if (!w.trim()) return f.append(w ? ' ' : '');
        const s = document.createElement('span'); s.className = 'w'; s.textContent = w; f.append(s);
      });
      c.replaceWith(f);
    });
    walk(bio); words = $('.w', bio);
    if (calm) words.forEach(w => w.classList.add('lit'));
  }

  // Nav, hero layers. Each layer: how much of the scroll it resists, and how far it drifts with the mouse.
  const nav = document.querySelector('.nav'), bars = [...$('.nav'), ...$('.music')], top = document.querySelector('.hero,.head');
  const layers = [['.sky', .55, -6], ['.disc', .3, 10], ['.figure', -.35, 26], ['.hero-text', .12, 0]]
    .map(([s, k, m]) => ({ el: document.querySelector(s), k, m })).filter(l => l.el);
  let last = scrollY, y = scrollY, mx = 0, my = 0, tx = 0, ty = 0, raf = 0;

  const frame = () => {
    raf = 0;
    y += (scrollY - y) * .14; mx += (tx - mx) * .06; my += (ty - my) * .06;
    if (y < innerHeight * 1.3) layers.forEach(({ el, k, m }) => {
      const grow = el.className.includes('disc') ? ` scale(${1 + clamp(y / innerHeight, 0, 1) * .14})` : '';
      el.style.transform = `translate3d(${mx * m}px,${y * k + my * m}px,0)${grow}`;
    });
    if (Math.abs(scrollY - y) > .3 || Math.abs(tx - mx) + Math.abs(ty - my) > .004) run();
  };
  const run = () => { if (!raf) raf = requestAnimationFrame(frame); };

  const measure = () => document.documentElement.style.setProperty('--navw', nav.offsetWidth + 'px');
  measure(); document.fonts?.ready.then(measure); addEventListener('resize', measure, { signal });

  const onScroll = () => {
    const s = scrollY;
    nav.classList.toggle('solid', s > top.offsetHeight - 70);
    bars[1]?.classList.toggle('solid', s > (top.matches('.hero') ? innerHeight * .1 : 24));       // the page's own text passes under the player sooner
    if (Math.abs(s - last) > 6) { bars.forEach(b => b.classList.toggle('away', s > last && s > 120)); last = s; }
    if (words.length && !calm) {
      const r = bio.getBoundingClientRect(), p = (innerHeight * .88 - r.top) / (r.height + innerHeight * .3);
      words.forEach((w, i) => w.classList.toggle('lit', i < p * words.length));
    }
    if (layers.length && !calm) run();
  };
  addEventListener('scroll', onScroll, { passive: true, signal });
  addEventListener('resize', onScroll, { signal });
  bars.forEach(b => b.classList.remove('away'));
  onScroll();
  if (layers.length && mouse && !calm) top.addEventListener('pointermove', e => {
    tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; run();
  });

  // Projects: square and matching text light up together
  const pair = $('[data-field]');
  const light = f => pair.forEach(el => el.classList.toggle('on', el.dataset.field === f));
  pair.forEach(el => {
    el.addEventListener('focus', () => light(el.dataset.field));
    el.addEventListener('blur', () => light(null));
    if (mouse) {
      el.addEventListener('pointerenter', () => light(el.dataset.field));
      el.addEventListener('pointerleave', () => light(null));
    } else el.addEventListener('click', e => {      // touch: show the effect, then open
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault(); light(el.dataset.field);
      setTimeout(() => leave(el.getAttribute('href'), e.clientX, e.clientY), calm ? 0 : 300);
    });
  });
  addEventListener('pageshow', () => light(null), { signal });

  // Label that follows the cursor over thumbnails
  if (mouse) $('.follow').forEach(card => {
    const box = card.querySelector('.thumb') || card, pill = card.querySelector('.pill');
    let x = 0, yy = 0, gx = 0, gy = 0, id = 0;
    const tick = () => {
      x += (gx - x) * .16; yy += (gy - yy) * .16;
      pill.style.transform = `translate(${x}px,${yy}px)`;
      id = Math.abs(gx - x) + Math.abs(gy - yy) > .3 ? requestAnimationFrame(tick) : 0;
    };
    const aim = (e, jump) => {
      const r = box.getBoundingClientRect(), w = pill.offsetWidth, h = pill.offsetHeight;
      gx = clamp(e.clientX - r.left - w / 2, 8, r.width - w - 8);
      gy = clamp(e.clientY - r.top - h / 2, 8, r.height - h - 8);
      if (jump || calm) { x = gx; yy = gy; }
      if (!id) id = requestAnimationFrame(tick);
    };
    card.addEventListener('pointerenter', e => aim(e, true));
    card.addEventListener('pointermove', e => aim(e));
  });

  // Images and videos: no right-click, long-press or drag saving. Text and plain links keep their normal menu.
  const overImage = e => {
    if (!e.target.closest) return false;
    if (e.target.closest('.guard')) return true;
    if (e.target.closest('h1,h2,h3,p,nav')) return false;
    return [...document.images].some(i => {
      const r = i.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
  };
  document.oncontextmenu = document.ondragstart = e => { if (overImage(e)) e.preventDefault(); };

  window.initStickers?.(signal);

  // Photo viewer
  const viewer = document.querySelector('.viewer:not(.player)');
  if (viewer) {
    const shots = $('.photos button'), img = viewer.querySelector('img'), count = viewer.querySelector('output');
    let n = 0;
    const show = (i, dir) => {
      n = (i + shots.length) % shots.length;
      const src = shots[n].querySelector('img');
      const full = shots[n].dataset.full;
      img.src = src.currentSrc || src.src;                     // the small version shows at once
      if (full) {
        const big = new Image(), at = n;
        big.onload = () => { if (n === at) img.src = full; };  // then the sharp one replaces it
        big.src = full;
        [1, -1].forEach(d => { new Image().src = shots[(n + d + shots.length) % shots.length].dataset.full; });
      }
      img.alt = src.alt; count.textContent = `${n + 1} / ${shots.length}`;
      img.style.setProperty('--dir', dir); img.classList.remove('go'); void img.offsetWidth; img.classList.add('go');
    };
    shots.forEach((b, i) => b.addEventListener('click', () => { show(i, 0); viewer.showModal(); document.documentElement.style.overflow = 'hidden'; }));
    viewer.addEventListener('close', () => { document.documentElement.style.overflow = ''; shots[n].focus({ preventScroll: false }); });
    viewer.addEventListener('click', e => {
      const b = e.target.closest('[data-go]');
      if (b) return b.dataset.go === '0' ? viewer.close() : show(n + +b.dataset.go, +b.dataset.go);
    });
    viewer.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') show(n + 1, 1);
      if (e.key === 'ArrowLeft') show(n - 1, -1);
    });
    let sx = null;
    viewer.addEventListener('touchstart', e => { sx = e.touches.length === 1 && (window.visualViewport?.scale ?? 1) < 1.05 ? e.touches[0].clientX : null; }, { passive: true });
    viewer.addEventListener('touchend', e => {
      if (sx === null) return;
      const d = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(d) > 50) show(n + (d < 0 ? 1 : -1), d < 0 ? 1 : -1);
    });
  }

  // Video player
  const player = document.querySelector('.player');
  if (player) {
    const video = player.querySelector('video'), title = player.querySelector('output');
    let from = null;
    // The cards carry no link to the file, so there is nothing to "save link as"
    $('[data-video]').forEach(a => a.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a.click(); }
    }));
    $('[data-video]').forEach(a => a.addEventListener('click', () => {
      from = a;
      title.textContent = a.dataset.video;
      video.loop = 'loop' in a.dataset;
      video.src = a.dataset.src;
      player.showModal(); document.documentElement.style.overflow = 'hidden';
      window.music?.hold();
      video.play().catch(() => {});                 // if the browser blocks it, the play button is there
    }));
    player.querySelector('button').addEventListener('click', () => player.close());
    player.addEventListener('close', () => {
      video.pause(); video.removeAttribute('src'); video.load();
      window.music?.release();
      document.documentElement.style.overflow = ''; from?.focus({ preventScroll: true });
    });
  }
  window.music?.release();                          // left the page with a video open
};
initPage();
