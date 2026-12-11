(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ─── Cursor ─── */
  const cursor = $('.cursor');
  if (fine && cursor) {
    document.body.classList.add('has-cursor');
    const dot = $('.cursor__dot'), ring = $('.cursor__ring');
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
    (function loop() {
      rx = reduce ? mx : lerp(rx, mx, .18); ry = reduce ? my : lerp(ry, my, .18); // con movimiento reducido el anillo no se queda atrás
      dot.style.transform = `translate(${mx}px,${my}px)`;
      ring.style.transform = `translate(${rx}px,${ry}px)`;
      requestAnimationFrame(loop);
    })();
    document.addEventListener('pointerover', e => {
      const t = e.target.closest('[data-cursor]');
      cursor.classList.toggle('is-link', t?.dataset.cursor === 'link');
      cursor.classList.toggle('is-view', t?.dataset.cursor === 'view');
    });
  }

  /* ─── Botones magnéticos ─── */
  if (fine && !reduce) {
    $$('.magnetic').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * .3, y = (e.clientY - r.top - r.height / 2) * .4;
        el.style.transform = `translate(${x}px,${y}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; el.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1)'; setTimeout(() => el.style.transition = '', 500); });
    });
  }

  /* ─── Revelado + contadores + tarjetas ─── */
  const countUp = el => {
    const to = +el.dataset.count; if (reduce) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 1600;
    (function step(t) {
      const p = clamp((t - t0) / dur);
      el.textContent = Math.round(+el.dataset.count * (1 - Math.pow(1 - p, 4))); // relee el objetivo: GitHub puede actualizarlo a mitad
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  };
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    en.target.classList.add('is-in');
    $$('[data-count]', en.target).forEach(countUp);
    io.unobserve(en.target);
  }), { threshold: .25 });
  $$('.title, .eyebrow, .steps li, .bench__lead, .diary__p, .case, .case__facts').forEach(el => el.classList.add('reveal'));
  $$('.reveal').forEach(el => io.observe(el));

  /* ─── Cifras de GitHub: las del HTML son de respaldo; si la API pública responde, se actualizan ─── */
  const ghStat = (key, url, pick) => {
    const el = $(`[data-gh=${key}]`); if (!el) return;
    fetch(url, { headers: { Accept: 'application/vnd.github+json' } })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        const v = d && pick(d);
        if (!Number.isFinite(v) || v <= 0) return;
        el.dataset.count = v;
        if (el.closest('.is-in')) el.textContent = v;
      })
      .catch(() => {});
  };
  ghStat('commits', 'https://api.github.com/search/commits?q=author:vextremera&per_page=1', d => d.total_count);
  ghStat('repos', 'https://api.github.com/users/vextremera', d => d.public_repos);

  /* ─── Texto que se ilumina palabra a palabra ─── */
  const st = $('[data-words]');
  const words = st.textContent.trim().split(/\s+/).map(w => `<span class="statement__word">${w}</span>`);
  st.innerHTML = words.join(' ');
  const wEls = $$('.statement__word', st);

  /* ─── Tilt 3D en la foto ─── */
  const tilt = $('[data-tilt]');
  if (fine && !reduce) {
    const img = $('img', tilt);
    tilt.addEventListener('pointermove', e => {
      const r = tilt.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      img.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg) scale(1.03)`;
    });
    tilt.addEventListener('pointerleave', () => img.style.transform = '');
  }

  /* ─── Navegación: sección activa, se esconde al bajar, color sobre el acento ─── */
  const nav = $('[data-nav]'), navLinks = $$('.nav__links a'), accentZones = $$('[data-accent-zone]');
  const secIO = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    navLinks.forEach(a => a.getAttribute('href') === '#' + en.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main > section[id]').forEach(sec => secIO.observe(sec));
  let lastY = scrollY, menuOpen = false;
  nav.addEventListener('focusin', () => nav.classList.remove('is-hidden'));

  const burger = $('[data-burger]'), menu = $('#menu'), menuLinks = $$('a', menu);
  menuLinks.forEach((a, k) => a.style.setProperty('--k', k));
  const openMenu = () => {
    menuOpen = true; menu.hidden = false; nav.classList.remove('is-hidden');
    requestAnimationFrame(() => menu.classList.add('is-open'));
    document.body.classList.add('is-menu-open');
    burger.setAttribute('aria-expanded', 'true'); $('.sr-only', burger).textContent = 'Cerrar menú';
    menuLinks[0].focus();
  };
  const closeMenu = (refocus = true) => {
    menuOpen = false; menu.classList.remove('is-open');
    document.body.classList.remove('is-menu-open');
    burger.setAttribute('aria-expanded', 'false'); $('.sr-only', burger).textContent = 'Abrir menú';
    setTimeout(() => { if (!menuOpen) menu.hidden = true; }, 350);
    if (refocus) burger.focus();
  };
  burger.addEventListener('click', () => menuOpen ? closeMenu() : openMenu());
  menuLinks.forEach(a => a.addEventListener('click', () => closeMenu(false)));
  document.addEventListener('keydown', e => {
    if (!menuOpen) return;
    if (e.key === 'Escape') { closeMenu(); return; }
    if (e.key === 'Tab') { // el foco no sale del menú mientras está abierto
      const f = [burger, ...menuLinks], i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });

  /* ─── Scroll: progreso, nav, texto, imagen del caso, proceso ─── */
  const bar = $('.progress');
  const parallax = $$('[data-parallax]');
  const steps = $('.steps'), stepEls = $$('li', steps);

  const isMobile = () => matchMedia('(max-width: 900px)') /* mismo corte que styles.css */.matches;
  const measure = () => {
    if (!isMobile() && menuOpen) closeMenu(false);
  };

  const onScroll = () => {
    const y = scrollY, H = innerHeight;
    const max = document.documentElement.scrollHeight - H;
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

    // nav: se esconde al bajar y vuelve al subir; cambia de color sobre los bloques con fondo de acento
    if (!menuOpen) {
      if (y > lastY + 6 && y > 300) nav.classList.add('is-hidden');
      else if (y < lastY - 6 || y <= 300) nav.classList.remove('is-hidden');
    }
    lastY = y;
    const navMid = nav.offsetHeight * .5;
    nav.classList.toggle('is-on-accent', accentZones.some(z => { const r = z.getBoundingClientRect(); return r.top <= navMid && r.bottom > navMid; }));

    // texto
    const sr = st.getBoundingClientRect();
    const sp = clamp((H * .85 - sr.top) / (sr.height + H * .45));
    const lit = Math.floor(sp * wEls.length * 1.15);
    wEls.forEach((w, i) => w.classList.toggle('is-on', i < lit));

    // las imágenes de los casos se desplazan un poco más despacio que la página
    if (!reduce) parallax.forEach(img => {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom > 0 && r.top < H) img.style.translate = `0 ${((r.top + r.height / 2 - H / 2) / H * -5).toFixed(2)}%`;
    });

    // proceso
    const pr = steps.getBoundingClientRect();
    const pp = clamp((H * .6 - pr.top) / pr.height);
    steps.style.setProperty('--p', pp.toFixed(3));
    stepEls.forEach((li, i) => li.classList.toggle('is-on', pp >= (i / stepEls.length) + .02));
  };
  let ticking = false;
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); } }, { passive: true });
  addEventListener('resize', () => { measure(); onScroll(); });
  addEventListener('load', () => { measure(); onScroll(); });
  measure(); onScroll();

  /* ─── Tema claro / oscuro (botón de la navegación) ─── */
  const sw = $('[data-theme-toggle]');
  sw.addEventListener('click', () => {
    const flip = () => {
      const light = sw.getAttribute('aria-pressed') !== 'true';
      sw.setAttribute('aria-pressed', light);
      root.dataset.theme = light ? 'light' : 'dark';
      $('.sr-only', sw).textContent = light ? 'Tema oscuro' : 'Tema claro';
      window.dispatchEvent(new Event('tokens'));
    };
    if (!document.startViewTransition || reduce) { flip(); return; }
    const r = sw.getBoundingClientRect();
    root.style.setProperty('--vx', r.left + r.width / 2 + 'px');
    root.style.setProperty('--vy', r.top + r.height / 2 + 'px');
    document.startViewTransition(flip);
  });

  /* ─── Banco de pruebas: una web de muestra que el visitante pone a prueba ───
     Nada se mueve solo. Cada prueba deja una línea en el registro con lo que ha pasado de verdad. */
  const bench = $('.bench');
  if (bench) {
    const rig = $('.rig', bench), track = $('.rig__track', bench), site = $('[data-site]', bench);
    const range = $('[data-bench-width]', bench), grip = $('[data-bench-grip]', bench);
    const pxEl = $('[data-bench-px]', bench), devEl = $('[data-bench-device]', bench), log = $('[data-bench-log]', bench);
    const nf = (v, d = 1) => v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });

    const note = (what, detail) => {
      const empty = $('.log__empty', log);
      if (empty) empty.hidden = true;
      const li = document.createElement('li');
      li.innerHTML = '<p><b></b> <span></span></p>';
      $('b', li).textContent = what; $('span', li).textContent = detail;
      log.append(li);
      const items = $$('li:not(.log__empty)', log);
      if (items.length > 3) log.removeChild(items[0]);
    };

    // 01 · Pantalla. Los cortes coinciden con los @container de .site en styles.css (640 y 480).
    const MIN = 280;
    let maxW = 1000, w = 1000, lastBand = null;
    const device = v => v < 480 ? 'Móvil' : v < 768 ? 'Tablet' : 'Ordenador';
    const band = v => v < 480 ? 0 : v < 640 ? 1 : 2;
    const BAND_NOTE = [
      'El menú se recoge en un botón y todo cabe en una columna.',
      'La foto baja debajo del texto y la carta pasa a lista.',
      'Menú completo y la carta en tres columnas.',
    ];
    const setW = v => {
      w = Math.round(clamp(v, MIN, maxW));
      rig.style.setProperty('--w', w + 'px');
      range.value = w;
      range.setAttribute('aria-valuetext', `${w} píxeles, ${device(w).toLowerCase()}`);
      pxEl.textContent = w + ' px'; devEl.textContent = device(w);
    };
    const logWidth = () => {
      const b = band(w); if (b === lastBand) return; lastBand = b;
      const fits = site.scrollWidth <= site.clientWidth + 1; // comprobado en el momento, no supuesto
      note(`${w} px · ${device(w)}.`, BAND_NOTE[b] + (fits ? ' Nada se sale por los lados.' : ''));
    };
    const fit = () => {
      const was = w >= maxW, cs = getComputedStyle(rig);
      maxW = Math.max(MIN, Math.floor(rig.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)));
      range.max = maxW; range.disabled = maxW < 480; rig.classList.toggle('is-fixed', range.disabled);
      $('[data-bench-hint]', bench).textContent = range.disabled ? 'Ya la estás viendo a tamaño móvil. En un ordenador puedes estirarla.' : 'Arrastra la barra o el borde de la web.';
      setW(was ? maxW : w);
    };
    fit(); lastBand = band(w);
    addEventListener('resize', fit);
    range.addEventListener('input', () => setW(+range.value));
    range.addEventListener('change', logWidth);
    grip.addEventListener('pointerdown', e => {
      grip.setPointerCapture(e.pointerId); grip.classList.add('is-drag');
      const left = track.getBoundingClientRect().left;
      const move = ev => setW(ev.clientX - left);
      const up = () => { grip.classList.remove('is-drag'); grip.removeEventListener('pointermove', move); logWidth(); };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up, { once: true });
      grip.addEventListener('pointercancel', up, { once: true });
    });

    // 02 · Conexión. Lo que pesa esta página se mide en el navegador del visitante.
    // Perfiles: fibra; «Fast 4G» de Chrome DevTools; «Slow 4G», el que usa Lighthouse para móvil.
    const NET = {
      fibra: { name: 'Fibra', bps: 100e6, rtt: .01 },
      '4g': { name: '4G', bps: 9e6, rtt: .06 },
      lenta: { name: 'Mala cobertura', bps: 1.6e6, rtt: .15 },
    };
    const AVG = 2559 * 1024; // mediana de una página de inicio en móvil, Web Almanac 2025 (HTTP Archive)
    const pageBytes = () => {
      const all = [performance.getEntriesByType('navigation')[0], ...performance.getEntriesByType('resource')];
      const t = all.reduce((s, e) => s + (e ? (e.transferSize || e.encodedBodySize || 0) : 0), 0);
      return t > 20000 ? t : 260000; // respaldo si el navegador no da tamaños
    };
    const secs = (b, n) => 4 * n.rtt + b * 8 / n.bps; // cuatro idas y vueltas para conectar y pedir, más la descarga
    const race = $('[data-race]', bench), meBar = $('[data-race-me]', race), themBar = $('[data-race-them]', race);
    const meT = $('[data-race-me-t]', race), themT = $('[data-race-them-t]', race), raceNote = $('[data-race-note]', race);
    const parts = $$('[data-at]', site);
    let run = 0;
    const runNet = key => {
      const n = NET[key], mine = pageBytes(), tMe = secs(mine, n), tThem = secs(AVG, n);
      const speed = Math.min(1, 6 / tThem); // como mucho seis segundos de animación; las dos barras van a la misma escala
      raceNote.textContent = `Esta página pesa ${nf(mine / 1024, 0)} KB, medido ahora en tu navegador. La web media en móvil pesa ${nf(AVG / 1024, 0)} KB (Web Almanac 2025).` + (speed < 1 ? ` Animación acelerada ×${nf(1 / speed)}.` : '');
      const id = ++run, t0 = performance.now();
      const paint = sim => {
        const fMe = clamp(sim / tMe), fThem = clamp(sim / tThem);
        meBar.style.setProperty('--f', fMe); themBar.style.setProperty('--f', fThem);
        meT.textContent = nf(Math.min(sim, tMe)) + ' s'; themT.textContent = nf(Math.min(sim, tThem)) + ' s';
        parts.forEach(el => el.classList.toggle('is-wait', fMe < +el.dataset.at));
      };
      const done = () => note(`${n.name}.`, `Esta página carga en ${nf(tMe)} s. La web media, en ${nf(tThem)} s.`);
      if (reduce) { paint(tThem); done(); return; }
      (function step(now) {
        if (id !== run) return;
        const sim = (now - t0) / 1000 * (1 / speed);
        paint(sim);
        if (sim < tThem) requestAnimationFrame(step); else done();
      })(t0);
    };
    $$('[data-bench-net] input', bench).forEach(r => r.addEventListener('change', () => runNet(r.value)));

    // 03 · Idioma
    const TEXTS = {
      es: { nav1: 'Carta', nav2: 'Reservas', nav3: 'Dónde estamos', kicker: 'Lloret de Mar · desde 1987', h: 'Tapas frente al mar', p: 'Cocina de siempre, vermut a mediodía y la mesa con vistas que te guardamos.', cta: 'Reservar mesa', d1: 'Patatas bravas', d2: 'Pulpo a la brasa', d3: 'Vermut de la casa', foot: 'Abierto todos los días de 12 a 24 h' },
      ca: { nav1: 'Carta', nav2: 'Reserves', nav3: 'On som', kicker: 'Lloret de Mar · des de 1987', h: 'Tapes davant del mar', p: 'Cuina de sempre, vermut al migdia i la taula amb vistes que et guardem.', cta: 'Reservar taula', d1: 'Patates braves', d2: 'Pop a la brasa', d3: 'Vermut de la casa', foot: 'Obert cada dia de 12 a 24 h' },
      en: { nav1: 'Menu', nav2: 'Bookings', nav3: 'Find us', kicker: 'Lloret de Mar · since 1987', h: 'Tapas by the sea', p: 'Classic cooking, vermouth at noon and the table with a view we keep for you.', cta: 'Book a table', d1: 'Patatas bravas', d2: 'Grilled octopus', d3: 'House vermouth', foot: 'Open every day, 12 pm to midnight' },
    };
    const LANG = { es: 'Español', ca: 'Català', en: 'English' };
    const slots = $$('[data-t]', site);
    $$('[data-bench-lang] input', bench).forEach(r => r.addEventListener('change', () => {
      const k = r.value; site.lang = k;
      slots.forEach(el => { el.textContent = TEXTS[k][el.dataset.t]; });
      note(`${LANG[k]}.`, `${slots.length} textos cambiados y la página marcada como lang="${k}" para Google y los lectores de pantalla.`);
    }));
  }

  /* ─── Formulario de contacto ───
     Se envía por fetch a la dirección de data-endpoint (Formspree) sin salir de la página.
     Si el envío falla, se avisa y se ofrece el email directo. */
  const form = $('[data-form]');
  if (form) {
    const MAIL = 'vicres43@gmail.com';
    const err = $('[data-form-err]', form), done = $('[data-form-done]', form), send = $('[data-form-send]', form);
    const val = n => form.elements[n].value.trim();
    const fail = (name, msg) => { const f = form.elements[name]; f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', err.id); err.textContent = msg; f.focus(); };
    const finish = (title, text) => {
      $('[data-form-done-title]', form).textContent = title; $('[data-form-done-text]', form).textContent = text;
      form.classList.add('is-done'); done.hidden = false; done.focus();
    };
    form.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); e.target.removeAttribute('aria-describedby'); err.textContent = ''; });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (val('_gotcha')) return; // campo trampa: solo lo rellenan los bots
      if (!val('nombre')) return fail('nombre', 'Dime cómo te llamas.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('email'))) return fail('email', 'Revisa el email: lo necesito para contestarte.');
      if (!val('mensaje')) return fail('mensaje', 'Cuéntame aunque sea en una línea qué necesitas.');
      form.elements._subject.value = `Nuevo proyecto · ${val('tipo')} · ${val('nombre')}`;
      const label = send.innerHTML; send.disabled = true; send.textContent = 'Enviando…';
      try {
        const r = await fetch(form.dataset.endpoint, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) });
        if (!r.ok) throw new Error(r.status);
        finish('Mensaje enviado.', 'Gracias. Te contesto en cuanto lo lea.');
      } catch {
        err.textContent = `No se ha podido enviar. Escríbeme directamente a ${MAIL}.`;
        send.disabled = false; send.innerHTML = label;
      }
    });
  }

  /* ─── Hero: tu nombre hecho de partículas que huyen del cursor ─── */
  const cv = $('.hero__canvas'), ctx = cv.getContext('2d');
  const hero = $('.hero');
  let parts = [], W = 0, H = 0, dpr = 1, visible = true, color = '#c6ff3d';
  const ptr = { x: -9999, y: -9999 };
  const hint = $('[data-hint]'), slot = $('[data-name-slot]');
  let ripples = [], lastMove = 0, lastRipple = 0;

  const readColor = () => { color = getComputedStyle(root).getPropertyValue('--accent-text').trim() || color; };
  readColor();
  addEventListener('tokens', () => { readColor(); });

  const build = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const o = off.getContext('2d');
    // El nombre se dibuja dentro de .hero__name: en una línea si el hueco es ancho, en dos si no.
    const cr = cv.getBoundingClientRect(), sr = slot.getBoundingClientRect();
    const box = { x: sr.left - cr.left, y: sr.top - cr.top, w: sr.width, h: sr.height };
    const lines = box.w / box.h > 5 ? ['VICTOR EXTREMERA'] : ['VICTOR', 'EXTREMERA'];
    const font = s => `800 ${s}px "Bricolage Grotesque", system-ui, sans-serif`;
    let fs = box.h / lines.length * 1.18;
    o.font = font(fs);
    const widest = Math.max(...lines.map(l => o.measureText(l).width));
    fs = Math.min(fs, fs * box.w / widest);
    o.font = font(fs);
    o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillStyle = '#fff';
    const lh = fs * .9, cy = box.y + box.h / 2;
    lines.forEach((l, i) => o.fillText(l, box.x + box.w / 2, cy + (i - (lines.length - 1) / 2) * lh));

    const gap = Math.max(4, Math.round(fs / 34));
    const data = o.getImageData(0, 0, W, H).data;
    const next = [];
    for (let y = 0; y < H; y += gap) for (let x = 0; x < W; x += gap) {
      if (data[(y * W + x) * 4 + 3] > 128) next.push({ hx: x, hy: y });
    }
    parts = next.map((p, i) => {
      const old = parts[i];
      return { hx: p.hx, hy: p.hy, x: old ? old.x : Math.random() * W, y: old ? old.y : Math.random() * H, vx: 0, vy: 0, ph: Math.random() * 6.283 };
    });
    parts.size = gap > 5 ? 3 : 2.4;
  };

  const addRipple = (x, y, str) => ripples.push({ x, y, t0: performance.now(), str });
  const draw = t => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = color;
    const R = Math.max(90, W * .08), R2 = R * R, s = parts.size;
    // si nadie toca nada, una onda recorre el nombre de vez en cuando
    if (t - lastMove > 3000 && t - lastRipple > 4200 && parts.length) {
      const p = parts[(Math.random() * parts.length) | 0];
      addRipple(p.hx, p.hy, 1.4); lastRipple = t;
    }
    const maxR = Math.hypot(W, H);
    ripples = ripples.filter(r => (t - r.t0) * .55 < maxR);
    for (const p of parts) {
      // respiración: cada partícula oscila un poco alrededor de su sitio
      const hx = p.hx + Math.cos(t * .0011 + p.ph) * .9, hy = p.hy + Math.sin(t * .0016 + p.ph) * 1.1;
      const dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy;
      if (d2 < R2) { const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 5; p.vx += dx / d * f; p.vy += dy / d * f; }
      for (const r of ripples) {
        const rx = p.x - r.x, ry = p.y - r.y, d = Math.hypot(rx, ry) || 1, off = Math.abs(d - (t - r.t0) * .55);
        if (off < 36) { const f = (1 - off / 36) * r.str; p.vx += rx / d * f; p.vy += ry / d * f; }
      }
      p.vx += (hx - p.x) * .05; p.vy += (hy - p.y) * .05;
      p.vx *= .86; p.vy *= .86;
      p.x += p.vx; p.y += p.vy;
      ctx.fillRect(p.x, p.y, s, s);
    }
  };
  const drawStatic = () => { ctx.clearRect(0, 0, W, H); ctx.fillStyle = color; for (const p of parts) ctx.fillRect(p.hx, p.hy, parts.size, parts.size); };

  const setPtr = (cx, cy) => { const r = cv.getBoundingClientRect(); ptr.x = cx - r.left; ptr.y = cy - r.top; lastMove = performance.now(); };
  const resetPtr = () => { ptr.x = ptr.y = -9999; };
  hero.addEventListener('pointermove', e => setPtr(e.clientX, e.clientY), { passive: true });
  hero.addEventListener('pointerleave', resetPtr);
  // en táctil el dedo también empuja, incluso mientras se hace scroll
  hero.addEventListener('touchmove', e => setPtr(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  hero.addEventListener('touchend', resetPtr, { passive: true });
  // clic o toque: explosión y onda expansiva
  hero.addEventListener('pointerdown', e => {
    if (reduce || e.target.closest('a, button')) return;
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, R = Math.max(160, W * .14);
    for (const p of parts) {
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < R) { const f = (1 - d / R) * 22; p.vx += dx / d * f; p.vy += dy / d * f; }
    }
    addRipple(x, y, 3); lastMove = performance.now();
    hint?.classList.add('is-gone');
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(hero);

  const start = () => {
    build();
    if (reduce) { parts.forEach(p => { p.x = p.hx; p.y = p.hy; }); drawStatic(); return; }
    (function loop(t) { if (visible) draw(t || performance.now()); requestAnimationFrame(loop); })();
  };
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { build(); if (reduce) { parts.forEach(p => { p.x = p.hx; p.y = p.hy; }); drawStatic(); } }, 150); });
  (document.fonts?.ready || Promise.resolve()).then(start);
})();
