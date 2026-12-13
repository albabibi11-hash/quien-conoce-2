{
'use strict';
const D = window.QDATA, PL = D.PLAYERS, L = D.LETTERS, NF = D.FLASH.length;
const BROKERS = [
  { name: 'Servidor 1 (EMQX)', url: 'wss://broker.emqx.io:8084/mqtt' },
  { name: 'Servidor 2 (HiveMQ)', url: 'wss://broker.hivemq.com:8884/mqtt' }
];
const PREFIX = 'quien-conoce/v1/';
const params = new URLSearchParams(location.search);
const $app = document.getElementById('app');
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
const rnd = (n, abc) => { let s = ''; for (const x of crypto.getRandomValues(new Uint8Array(n))) s += abc[x % abc.length]; return s; };
const rid = () => rnd(12, 'abcdefghijkmnpqrstuvwxyz23456789');
const newCode = () => rnd(4, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
const brokerUrl = i => params.get('broker') || BROKERS[i || 0].url;
const col = n => D.COLORS[n] || '#fff';
const MASC = { Jorge: true };
const ao = (n, a, o) => MASC[n] ? o : a; // terminación según la persona
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (arr, seed) => { let h = 0; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return arr[h % arr.length]; };
const avatar = (n, cls = '') => `<span class="av ${cls}" style="--c:${col(n)}">${esc(n[0])}</span>`;
const nameList = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];

/* ---------- Conexión en tiempo real (MQTT sobre WebSocket seguro) ---------- */
function setConn(s) {
  const el = $('#conn'); el.classList.remove('hidden', 'ok', 'bad');
  if (s === 'ok') el.classList.add('ok');
  if (s === 'bad') el.classList.add('bad');
  el.querySelector('span').textContent = s === 'ok' ? 'Conectado' : s === 'bad' ? 'Sin conexión, reintentando…' : 'Conectando…';
}
function connect(url, subs, onMsg, onConnect, onStatus, will) {
  const opt = { clientId: 'qc_' + rid(), clean: true, reconnectPeriod: 2000, connectTimeout: 10000, keepalive: 15, protocolVersion: 4 };
  if (will) opt.will = { topic: will.topic, payload: JSON.stringify(will.payload), qos: 1, retain: true };
  const c = mqtt.connect(url, opt);
  c.on('connect', () => { onStatus && onStatus('ok'); c.subscribe(subs, { qos: 1 }); onConnect && onConnect(); });
  c.on('reconnect', () => onStatus && onStatus('wait'));
  c.on('offline', () => onStatus && onStatus('bad'));
  c.on('error', e => console.warn('mqtt', e && e.message));
  c.on('message', (t, m) => {
    let d = null;
    if (m && m.length) { try { d = JSON.parse(new TextDecoder().decode(m)); } catch { return; } }
    onMsg(t, d);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !c.connected) c.reconnect(); });
  return c;
}
const pub = (c, t, o, retain = true) => c && c.publish(t, o == null ? '' : JSON.stringify(o), { qos: 1, retain });

/* ---------- Sonidos (sintetizados, sin archivos) ---------- */
const SND = (() => {
  let ctx = null, muted = store.get('qc_mute', false);
  const ac = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  addEventListener('pointerdown', ac, { once: true }); addEventListener('keydown', ac, { once: true });
  function tone(f, d, type = 'sine', vol = .2, when = 0, f2) {
    if (muted) return; const a = ac(); if (!a) return;
    const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .05);
  }
  function noise(d, vol = .15, when = 0) {
    if (muted) return; const a = ac(); if (!a) return;
    const b = a.createBuffer(1, a.sampleRate * d, a.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
    const s = a.createBufferSource(), g = a.createGain(), fl = a.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 900;
    s.buffer = b; g.gain.value = vol; s.connect(fl).connect(g).connect(a.destination); s.start(a.currentTime + when);
  }
  return {
    get muted() { return muted; },
    toggle() { muted = !muted; store.set('qc_mute', muted); return muted; },
    tick() { tone(1200, .06, 'square', .06); },
    beep() { tone(660, .18, 'square', .12); },
    go() { tone(990, .45, 'square', .14); },
    pop() { tone(500, .12, 'triangle', .2, 0, 900); },
    whoosh() { noise(.5, .2); tone(200, .5, 'sine', .1, 0, 900); },
    good() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .25, 'triangle', .2, i * .09)); },
    bad() { tone(180, .5, 'sawtooth', .14, 0, 90); tone(140, .55, 'square', .06, .05, 70); },
    drum(sec = 2) { for (let i = 0; i < sec * 14; i++) noise(.05, .05 + i / (sec * 140), i / 14); },
    fanfare() { [[523, 0], [659, .15], [784, .3], [1047, .45], [784, .7], [1047, .85]].forEach(([f, w]) => tone(f, .35, 'sawtooth', .1, w)); },
    join() { tone(700, .1, 'sine', .15); tone(1050, .2, 'sine', .15, .1); }
  };
})();

/* ---------- Confeti ---------- */
const FX = (() => {
  const cv = $('#fx'), cx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, burst = [], running = false;
  const size = () => { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; };
  size(); addEventListener('resize', size);
  function frame() {
    cx.clearRect(0, 0, W, H);
    burst = burst.filter(p => p.life > 0);
    for (const p of burst) {
      p.x += p.vx; p.y += p.vy; p.vy += .14 * devicePixelRatio; p.vx *= .99; p.life--; p.a += p.va;
      cx.globalAlpha = Math.min(1, p.life / 40); cx.fillStyle = p.c;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore();
    }
    cx.globalAlpha = 1;
    if (burst.length) requestAnimationFrame(frame); else running = false;
  }
  return {
    confetti(cols, x = .5, n = 200) {
      if (reduce) return;
      const d = devicePixelRatio; cols = cols || ['#ff4fa3', '#22d3ee', '#ffd23f', '#a78bfa', '#ffffff'];
      for (let i = 0; i < n; i++) burst.push({ x: W * (x - .25 + Math.random() * .5), y: H * .55, vx: (Math.random() - .5) * 24 * d, vy: (-Math.random() * 18 - 7) * d, w: (6 + Math.random() * 9) * d, h: (4 + Math.random() * 6) * d, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: cols[i % cols.length], life: 140 + Math.random() * 90 });
      if (!running) { running = true; requestAnimationFrame(frame); }
    }
  };
})();

function countUp(el, from, to, ms = 1200) {
  if (!el) return;
  if (from === to) { el.textContent = to; return; }
  const t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / ms); el.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function overlay(html, ms, cls = '') {
  const o = document.createElement('div'); o.className = 'overlay ' + cls; o.innerHTML = '<div class="ov-in">' + html + '</div>';
  document.body.appendChild(o);
  return new Promise(r => setTimeout(() => { o.classList.add('out'); setTimeout(() => { o.remove(); r(); }, 380); }, ms));
}
const LOGO = `<div class="logo"><span class="l1">¿Quién</span><span class="l2">conoce</span><span class="l3">mejor</span><span class="l4">a quién?</span></div>`;

/* ---------- Lógica del juego compartida ---------- */
// Pregunta del turno actual a partir del estado del presentador
function qInfo(st) {
  if (st.phase === 'q' || st.phase === 'roundIntro') {
    const R = D.ROUNDS[st.r], q = R.q[st.k];
    return { key: st.gen + 'm' + st.r + st.k, who: R.who, t: q.t, o: q.open ? null : q.o, open: !!q.open, dur: q.open ? D.TIME_OPEN : D.TIME_CLOSED, kind: 'm', need: PL.slice() };
  }
  if (st.phase === 'flash') {
    const q = D.FLASH[st.flashOrder[st.f]], who = q.who;
    return { key: st.gen + 'f' + st.f, who, t: q.t, o: q.o, open: false, dur: D.TIME_FLASH, kind: 'f', need: PL.slice() };
  }
  if (st.phase === 'tie') {
    const T = st.tie, q = D.TIE[T.qi % D.TIE.length];
    return { key: st.gen + 't' + T.n, who: T.protag, t: q.t.replaceAll('{P}', T.protag), o: q.o, open: false, dur: D.TIME_TIE, kind: 't', need: [T.protag, ...T.guessers], scale: true };
  }
  return null;
}
function totals(st) {
  const t = {}; PL.forEach(n => t[n] = 0);
  for (const k in st.pts) if (k.startsWith(st.gen)) for (const n in st.pts[k]) t[n] += st.pts[k][n] || 0;
  return t;
}

/* =================================================================
   PANTALLA DEL PRESENTADOR (ordenador / tele)
   ================================================================= */
const H = { st: null, c: null, bots: [], busy: false, pubT: 0, tick: null, on: {}, prevTot: null, lastLeft: null };
const base = () => PREFIX + H.st.code;
const saveHost = () => store.set('qc_host', H.st);
const joinUrl = () => {
  const u = new URL(location.href); u.search = ''; u.hash = '';
  u.searchParams.set('join', H.st.code);
  if (H.st.b) u.searchParams.set('s', H.st.b);
  if (params.get('broker')) u.searchParams.set('broker', params.get('broker'));
  return u.toString();
};
const allOn = () => PL.every(n => H.st.seats[n] && H.on[H.st.seats[n]]);

function landing() {
  document.body.dataset.mode = 'host';
  const saved = store.get('qc_host', null);
  $app.innerHTML = `<section class="screen center"><div class="land">
    ${LOGO}
    <p class="sub">«${esc(D.SUB)}»</p>
    <div class="row">
      <button class="btn big" id="bNew">Crear partida en esta pantalla</button>
      <button class="btn ghost" id="bTest">Partida de prueba (3 móviles simulados)</button>
    </div>
    ${saved ? `<p><button class="btn pink" id="bResume">Continuar la partida ${esc(saved.code)}</button></p>` : ''}
    <small class="muted">¿Eres concursante? <a href="?join=">Entra desde tu móvil</a></small>
    <small class="muted">Conexión: <select id="bSel">${BROKERS.map((b, i) => `<option value="${i}">${esc(b.name)}</option>`).join('')}</select></small>
    ${location.protocol === 'file:' ? '<p class="warn">Abre la versión publicada (el enlace https), no el archivo: los móviles no pueden entrar en un archivo de tu ordenador.</p>' : ''}
  </div></section>`;
  const sel = () => +$('#bSel').value;
  $('#bNew').onclick = () => createGame(false, sel());
  $('#bTest').onclick = () => createGame(true, sel());
  if (saved) $('#bResume').onclick = () => { H.st = saved; startHost(); };
}

function freshGame(st) {
  Object.assign(st, { phase: 'lobby', stage: '', r: 0, k: 0, f: 0, ans: {}, at: {}, late: {}, pts: {}, msg: {}, flashOrder: null, tie: null, tieLog: [], champion: null, fstep: 0, opened: 0 });
  return st;
}
function createGame(test, b) {
  H.st = freshGame({ code: newCode(), b, test, gen: 1, seats: {} });
  saveHost(); startHost();
}

function startHost() {
  const st = H.st;
  $('#testBanner').classList.toggle('hidden', !st.test);
  H.c = connect(brokerUrl(st.b), [base() + '/join/+', base() + '/ans/+', base() + '/pres/+'], onHostMsg, () => publishState(true), setConn);
  if (st.test) setTimeout(() => PL.forEach(n => addBot(n)), 500);
  clearInterval(H.tick); H.tick = setInterval(hostTick, 250);
  resumeStage();
}

// tras recargar la tele, retomar donde estaba
function resumeStage() {
  const st = H.st;
  H.busy = false;
  if (st.phase === 'q' || st.phase === 'flash' || st.phase === 'tie') {
    if (st.stage === 'spin' || st.stage === '') return startAsk();
    if (st.stage === 'lock' || st.stage === 'reveal') return finishReveal(true);
  }
  if (st.phase === 'roundIntro') { st.phase = 'q'; return startAsk(); }
  renderHost();
}

function onHostMsg(t, d) {
  const parts = t.split('/'), pid = parts.pop(), kind = parts.pop(), st = H.st;
  if (!/^[a-z0-9_]{6,24}$/.test(pid)) return;
  if (kind === 'pres') {
    const on = !!(d && d.on);
    if (H.on[pid] === on) return;
    H.on[pid] = on;
  } else if (kind === 'join') {
    if (!d || !PL.includes(d.name)) return;
    const cur = st.seats[d.name];
    if (cur && cur !== pid) return publishState(); // asiento ocupado por otro móvil
    for (const n of PL) if (st.seats[n] === pid && n !== d.name) return publishState(); // ya tiene otro nombre
    if (!cur) { st.seats[d.name] = pid; SND.join(); }
    H.on[pid] = true;
  } else if (kind === 'ans') {
    const name = PL.find(n => st.seats[n] === pid);
    if (!name || !d || typeof d.a !== 'object') return;
    onAnswer(name, d.a);
  } else return;
  saveHost(); publishState(); refreshHost();
}

function onAnswer(name, map) {
  const st = H.st, qi = qInfo(st);
  if (!qi) return;
  // valoración de la protagonista en preguntas abiertas
  const jv = map['j' + qi.key];
  if (st.phase === 'q' && st.stage === 'judge' && name === qi.who && jv && typeof jv === 'object' && !H.busy) {
    const g = qi.need.filter(n => n !== qi.who), res = {};
    for (const n of g) { const v = jv[n]; if (![0, 1, 2].includes(v)) return; res[n] = v; }
    st.pts[qi.key] = res; scoreMessage(qi);
    st.stage = 'scored'; saveHost(); publishState(true); renderReveal(); playScored(qi);
    return;
  }
  if (st.stage !== 'ask' || !qi.need.includes(name)) return;
  const v = map[qi.key];
  if (v == null) return;
  const A = st.ans[qi.key] || (st.ans[qi.key] = {});
  if (A[name] != null) return; // ya respondida: queda bloqueada
  if ((st.late[qi.key] || []).includes(name)) return;
  if (qi.open) { if (typeof v !== 'string' || !v.trim()) return; A[name] = v.trim().slice(0, 160); }
  else { if (!Number.isInteger(v) || v < 0 || v > 3) return; A[name] = v; }
  (st.at[qi.key] || (st.at[qi.key] = {}))[name] = Date.now() - st.opened;
  SND.pop();
  saveHost(); publishState(true); updateAskUI();
  checkAll();
}

function checkAll() {
  const st = H.st, qi = qInfo(st);
  if (!qi || st.stage !== 'ask' || H.busy) return;
  const A = st.ans[qi.key] || {}, late = st.late[qi.key] || [];
  if (A[qi.who] == null) return;
  if (qi.need.every(n => A[n] != null || late.includes(n))) reveal();
}

function hostTick() {
  const st = H.st; if (!st) return;
  const qi = qInfo(st);
  if (!qi || st.stage !== 'ask' || !st.opened) return;
  const left = Math.max(0, qi.dur - (Date.now() - st.opened) / 1000);
  const ring = $('#ring');
  if (ring) {
    ring.style.setProperty('--p', left / qi.dur);
    const s = Math.ceil(left); $('#ringN').textContent = s > 0 ? s : '¡Ya!';
    ring.classList.toggle('hot', left <= 5);
    if (H.lastLeft !== s && s <= 5 && s > 0) SND.tick();
    if (H.lastLeft !== s && s === 0) SND.beep();
    H.lastLeft = s;
  }
  if (left <= 0) {
    $('#timeup') && $('#timeup').classList.remove('hidden');
    // en la ronda final y el desempate, quien no conteste a tiempo pierde el turno
    if (qi.kind !== 'm' && left <= -0) {
      const A = st.ans[qi.key] || {}, late = st.late[qi.key] || (st.late[qi.key] = []);
      let ch = false;
      qi.need.forEach(n => { if (n !== qi.who && A[n] == null && !late.includes(n) && Date.now() - st.opened > qi.dur * 1000 + 1500) { late.push(n); ch = true; } });
      if (ch) { saveHost(); publishState(true); updateAskUI(); checkAll(); }
    }
  }
}

function publishState(now) {
  const send = () => {
    H.pubT = 0;
    const st = H.st, qi = qInfo(st), tot = totals(st);
    const seats = {}; PL.forEach(n => { const p = st.seats[n]; seats[n] = p ? { tag: p.slice(0, 5), on: !!H.on[p] } : null; });
    const o = { phase: st.phase, stage: st.stage, gen: st.gen, test: !!st.test, seats, totals: tot, r: st.r, k: st.k, t: Date.now() };
    if (qi && st.phase !== 'roundIntro') {
      const A = st.ans[qi.key] || {};
      o.q = { key: qi.key, who: qi.who, t: qi.t, o: qi.o, open: qi.open, kind: qi.kind, need: qi.need, dur: qi.dur };
      o.answered = Object.keys(A);
      o.late = st.late[qi.key] || [];
      if (st.stage === 'ask' && st.opened) o.left = Math.max(0, qi.dur - (Date.now() - st.opened) / 1000);
      if (['reveal', 'judge', 'scored'].includes(st.stage)) o.rv = { ans: A, pts: st.stage === 'scored' ? (st.pts[qi.key] || {}) : null, msg: st.msg[qi.key] || null };
      if (qi.kind === 't') o.tie = { guessers: st.tie.guessers, wins: st.tie.wins };
    }
    if (st.phase === 'final') o.fin = finalData();
    pub(H.c, base() + '/state', o);
  };
  clearTimeout(H.pubT);
  if (now) return send();
  H.pubT = setTimeout(send, 120);
}

/* ---- render ---- */
function renderHost() {
  const st = H.st;
  if (st.phase === 'lobby') return renderLobby();
  if (st.phase === 'q' || st.phase === 'flash' || st.phase === 'tie') {
    if (st.stage === 'ask') return renderAsk();
    if (['reveal', 'judge', 'scored'].includes(st.stage)) return renderReveal();
  }
  if (st.phase === 'roundEnd') return renderRoundEnd();
  if (st.phase === 'flashIntro') return renderFlashIntro();
  if (st.phase === 'tieIntro') return renderTieIntro();
  if (st.phase === 'final') return renderFinal();
}
function refreshHost() {
  const st = H.st;
  if (st.phase === 'lobby') return renderLobby(true);
  if (st.stage === 'ask') return updateAskUI();
  updateTopbar();
}

function topbar(label) {
  return `<header class="topbar"><div class="tb-l">${LOGO.replace('class="logo"', 'class="logo mini"')}<span class="pill">${label}</span></div>
    <div class="tb-r" id="tbScore">${scoreChips()}</div></header>`;
}
function scoreChips(hl) {
  const st = H.st, tot = totals(st);
  return PL.map(n => `<div class="sc ${hl === n ? 'hl' : ''}" style="--c:${col(n)}">${avatar(n, 'sm')}<span class="sn">${esc(n)}</span><b data-tot="${esc(n)}">${tot[n]}</b>${H.on[st.seats[n]] ? '' : '<i class="off" title="Sin conexión"></i>'}</div>`).join('');
}
function updateTopbar() { const el = $('#tbScore'); if (el) el.innerHTML = scoreChips(); }
const ctrlBar = (btn, hint = 'Espacio o → para seguir') => `<div class="ctrl">${hostTools()}<span class="hint">${hint}</span>${btn}</div>`;
const hostTools = () => `<div class="tools"><button class="ib" id="bMute" title="Sonido (M)">${SND.muted ? '🔇' : '🔊'}</button><button class="ib" id="bFull" title="Pantalla completa (F)">⛶</button><button class="ib" id="bMenu" title="Opciones">⚙</button></div>`;
function bindTools() {
  $('#bMute') && ($('#bMute').onclick = () => { SND.toggle(); $('#bMute').textContent = SND.muted ? '🔇' : '🔊'; });
  $('#bFull') && ($('#bFull').onclick = fullscreen);
  $('#bMenu') && ($('#bMenu').onclick = openMenu);
  $('#bNext') && ($('#bNext').onclick = next);
}

function renderLobby(partial) {
  const st = H.st, url = joinUrl();
  const seatHtml = PL.map(n => {
    const p = st.seats[n], on = p && H.on[p];
    return `<div class="seat ${p ? 'taken' : ''} ${on ? 'on' : ''}" style="--c:${col(n)}">${avatar(n, 'xl')}<b>${esc(n)}</b><span>${on ? '¡Dentro!' : p ? 'Reconectando…' : 'Esperando…'}</span></div>`;
  }).join('');
  if (partial && $('#seats')) {
    $('#seats').innerHTML = seatHtml;
    $('#bStart').disabled = !allOn();
    $('#lobbyHint').textContent = allOn() ? '¡Ya estáis los tres! Que empiece el espectáculo.' : 'Esperando a que entren los tres concursantes…';
    return;
  }
  const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
  $app.innerHTML = `<section class="screen lobby">
    <div class="lb-main">
      ${LOGO}
      <p class="sub">«${esc(D.SUB)}»</p>
      <p class="intro">${esc(D.INTRO)}</p>
      <div class="seats" id="seats">${seatHtml}</div>
      <p class="hint big" id="lobbyHint">${allOn() ? '¡Ya estáis los tres! Que empiece el espectáculo.' : 'Esperando a que entren los tres concursantes…'}</p>
      <button class="btn mega" id="bStart" ${allOn() ? '' : 'disabled'}>EMPEZAR EL CONCURSO</button>
    </div>
    <aside class="joinbox">
      <div class="qr">${qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true })}</div>
      <p>Escanea con el móvil o entra con el código</p>
      <div class="code">${esc(st.code)}</div>
      <div class="url">${esc(url)}</div>
    </aside>
    ${hostTools()}
  </section>`;
  $('#bStart').onclick = startGame;
  bindTools();
}

function openMenu() {
  const st = H.st;
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="mbox"><h3>Opciones del presentador</h3>
    <p class="muted">Si un móvil se ha roto o se ha quedado sin batería, libera su nombre y entra desde otro móvil: no se pierde nada.</p>
    <div class="mrow">${PL.map(n => `<button class="btn ghost" data-free="${n}" ${st.seats[n] ? '' : 'disabled'}>Liberar ${esc(n)}</button>`).join('')}</div>
    <div class="mrow"><button class="btn ghost" id="mReset">Borrar la partida y volver a la portada</button></div>
    <div class="mrow"><button class="btn" id="mClose">Cerrar</button></div></div>`;
  document.body.appendChild(m);
  m.onclick = e => {
    const f = e.target.dataset && e.target.dataset.free;
    if (f) { const pid = st.seats[f]; delete st.seats[f]; pub(H.c, base() + '/join/' + pid, null); saveHost(); publishState(true); refreshHost(); e.target.disabled = true; e.target.textContent = f + ' liberado'; }
    if (e.target.id === 'mClose' || e.target === m) m.remove();
    if (e.target.id === 'mReset') {
      if (e.target.dataset.armed) {
        PL.forEach(n => { const p = st.seats[n]; if (p) { pub(H.c, base() + '/join/' + p, null); pub(H.c, base() + '/ans/' + p, null); } });
        pub(H.c, base() + '/state', null); stopBots();
        setTimeout(() => { H.c.end(); store.del('qc_host'); location.href = location.pathname + (params.get('broker') ? '?broker=' + encodeURIComponent(params.get('broker')) : ''); }, 600);
      } else { e.target.dataset.armed = 1; e.target.textContent = 'Pulsa otra vez para borrarla del todo'; }
    }
  };
}
function fullscreen() { const d = document.documentElement; const p = document.fullscreenElement ? document.exitFullscreen() : d.requestFullscreen && d.requestFullscreen(); p && p.catch && p.catch(() => {}); }

/* ---- flujo ---- */
async function startGame() {
  if (!allOn() || H.busy) return;
  await roundStart(0);
}
async function roundStart(r) {
  const st = H.st; H.busy = true;
  st.phase = 'roundIntro'; st.r = r; st.k = 0; st.stage = ''; saveHost(); publishState(true);
  const who = D.ROUNDS[r].who;
  $app.innerHTML = '<section class="screen"></section>';
  SND.whoosh();
  await overlay(`<div class="kick">Ronda ${r + 1} de 3</div><div class="bigav">${avatar(who, 'xxl')}</div><h2 style="color:${col(who)}">${esc(who)}</h2><p>${ao(who, 'La protagonista', 'El protagonista')} contesta la verdad.<br>Los otros dos tienen que adivinar qué ha dicho.</p>`, 4200, 'round');
  st.phase = 'q'; H.busy = false;
  startAsk();
}
async function startAsk() {
  const st = H.st, qi = qInfo(st);
  H.busy = true;
  if (st.phase === 'flash' && st.stage !== 'ask') { st.stage = 'spin'; saveHost(); publishState(true); await roulette(qi.who); }
  if (st.phase === 'tie' && st.stage !== 'ask') { st.stage = 'spin'; saveHost(); publishState(true); SND.whoosh(); await overlay(`<div class="kick">Desempate · pregunta sorpresa ${st.tie.n + 1}</div><h2>Sobre ${esc(qi.who)}</h2><p>Compiten: ${esc(nameList(st.tie.guessers))}</p>`, 2600, 'tie'); }
  if (st.stage !== 'ask') {
    st.stage = 'ask'; st.opened = Date.now(); H.lastLeft = null;
    if (st.phase === 'q' && st.k > 0) { SND.whoosh(); await overlay(`<div class="kick">Ronda de ${esc(qi.who)}</div><h2>Pregunta ${st.k + 1} de 5</h2>${qi.open ? '<p>Respuesta abierta: ¡a escribir!</p>' : ''}`, 1300); st.opened = Date.now(); }
  }
  saveHost(); publishState(true); H.busy = false;
  renderAsk(); checkAll();
}
async function roulette(who) {
  $app.innerHTML = `<section class="screen center flashbg"><div class="roul"><div class="kick">El todo o nada ⚡ · pregunta ${H.st.f + 1} de ${NF}</div><h2>¿A quién hay que adivinar?</h2><div class="wheel" id="wheel"></div></div></section>`;
  const w = $('#wheel'); let i = 0, delay = 70;
  const seq = shuffle(PL);
  for (let t = 0; t < 18; t++) { const n = seq[i++ % 3]; w.innerHTML = `${avatar(n, 'xxl')}<b style="color:${col(n)}">${esc(n)}</b>`; SND.tick(); await sleep(delay); delay *= 1.13; }
  w.innerHTML = `${avatar(who, 'xxl')}<b style="color:${col(who)}">${esc(who)}</b>`; w.classList.add('land'); SND.go();
  await sleep(1600);
}

function renderAsk() {
  const st = H.st, qi = qInfo(st);
  const label = qi.kind === 'm' ? `Ronda ${st.r + 1} · ${qi.who}` : qi.kind === 'f' ? `El todo o nada ⚡ · ${st.f + 1} de ${NF}` : `Desempate · sorpresa ${st.tie.n + 1}`;
  const num = qi.kind === 'm' ? `Pregunta ${st.k + 1} de 5` : qi.kind === 'f' ? `¡Solo ${D.TIME_FLASH} segundos!` : `Compiten ${nameList(st.tie.guessers)}`;
  $app.innerHTML = `<section class="screen ask ${qi.kind !== 'm' ? 'flashbg' : ''}">
    ${topbar(label)}
    <div class="ask-main">
      <div class="who-tag" style="--c:${col(qi.who)}">${avatar(qi.who)}<span>${ao(qi.who, 'Protagonista', 'Protagonista')}: <b>${esc(qi.who)}</b></span><em>${esc(num)}</em>${qi.open ? '<em class="open">Respuesta abierta</em>' : ''}</div>
      <h1 class="qtext">${esc(qi.t)}</h1>
      ${qi.o ? `<div class="opts4">${qi.o.map((o, i) => `<div class="card" style="animation-delay:${.15 + i * .12}s"><span class="l">${L[i]}</span><span>${esc(o)}</span></div>`).join('')}</div>`
        : `<div class="openhint">✍️ Cada uno escribe su respuesta en el móvil. ${esc(qi.who)} escribe la de verdad.</div>`}
    </div>
    <footer class="askfoot">
      <div class="chips" id="chips"></div>
      <div class="cnt" id="counter"></div>
      <div class="ring" id="ring" style="--p:1"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle class="fg" cx="50" cy="50" r="44"/></svg><span id="ringN">${qi.dur}</span></div>
    </footer>
    <div id="timeup" class="timeup hidden">${qi.kind === 'm' ? '¡Se acabó el tiempo! Venga, que esperamos…' : '¡Tiempo!'}</div>
    ${hostTools()}
  </section>`;
  bindTools(); updateAskUI(); hostTick();
}
function updateAskUI() {
  const st = H.st, qi = qInfo(st); if (!qi || !$('#chips')) return;
  const A = st.ans[qi.key] || {}, late = st.late[qi.key] || [];
  $('#chips').innerHTML = qi.need.map(n => {
    const done = A[n] != null, lt = late.includes(n), off = !H.on[st.seats[n]];
    return `<span class="chip ${done ? 'done' : ''} ${lt ? 'late' : ''}" style="--c:${col(n)}">${avatar(n, 'sm')}${esc(n)}${n === qi.who ? ' <small>(la verdad)</small>' : ''}<i>${done ? '✓' : lt ? '⌛' : off ? '📵' : '…'}</i></span>`;
  }).join('');
  const nd = qi.need.filter(n => A[n] != null).length;
  $('#counter').innerHTML = `<b>${nd}</b> de ${qi.need.length} respuestas`;
  updateTopbar();
}

/* ---- revelación ---- */
async function reveal() {
  const st = H.st; H.busy = true;
  st.stage = 'lock'; saveHost(); publishState(true);
  SND.whoosh();
  await overlay('<div class="lockico">🔒</div><h2>¡Respuestas bloqueadas!</h2>', 1200, 'lock');
  for (const n of [3, 2, 1]) { SND.beep(); await overlay(`<div class="cd">${n}</div>`, 650, 'cdov'); }
  SND.go();
  finishReveal(false);
}
async function finishReveal(resumed) {
  const st = H.st, qi = qInfo(st); H.busy = true;
  st.stage = 'reveal'; saveHost(); publishState(true);
  renderReveal(); if (!resumed) { SND.drum(1.4); }
  await sleep(resumed ? 300 : 4300);
  if (qi.open) { st.stage = 'judge'; saveHost(); publishState(true); renderReveal(); H.busy = false; return; }
  autoScore(qi);
  st.stage = 'scored'; saveHost(); publishState(true); H.busy = false;
  renderReveal(); playScored(qi);
}
function autoScore(qi) {
  const st = H.st, A = st.ans[qi.key] || {}, truth = A[qi.who], res = {};
  const g = qi.need.filter(n => n !== qi.who);
  if (qi.kind === 't') {
    const dist = {}; g.forEach(n => dist[n] = A[n] == null ? 99 : Math.abs(A[n] - truth));
    const min = Math.min(...g.map(n => dist[n])), best = g.filter(n => dist[n] === min && min < 99);
    const winner = best.length === 1 ? best[0] : null;
    if (winner) st.tie.wins[winner] = (st.tie.wins[winner] || 0) + 1;
    st.tie.last = { winner, dist };
    st.msg[qi.key] = winner ? (dist[winner] === 0 ? `¡${winner} lo ha clavado!` : `${winner} se ha acercado más`) : '¡Empate otra vez! Toca otra pregunta…';
    st.pts[qi.key] = {}; // el desempate no suma puntos, decide el campeón
    return;
  }
  const win = qi.kind === 'f' ? 3 : 2;
  g.forEach(n => res[n] = A[n] != null && A[n] === truth ? win : 0);
  st.pts[qi.key] = res; scoreMessage(qi);
}
function scoreMessage(qi) {
  const st = H.st, p = st.pts[qi.key], g = Object.keys(p), who = qi.who, max = qi.kind === 'f' ? 3 : 2;
  const full = g.filter(n => p[n] === max), some = g.filter(n => p[n] > 0), zero = g.filter(n => !p[n]);
  let m;
  if (full.length === 2) m = pick(['No se puede negar que hay confianza.', `${who} es un libro abierto.`], qi.key);
  else if (full.length === 1) m = zero.length ? `¡${full[0]} te tiene ${ao(who, 'estudiadísima', 'estudiadísimo')}, ${who}! Y ${zero[0]}… ¿pero tú conoces a ${who}?` : `¡${full[0]} te tiene ${ao(who, 'estudiadísima', 'estudiadísimo')}!`;
  else if (some.length) m = pick(['Casi, casi… pero no.', 'Se nota que algo os suena.', 'Ni tan mal, ni tan bien.'], qi.key);
  else m = pick(['Esto ha dolido.', 'Tenemos un infiltrado en la familia.', 'Mucho decir que sois hermanos, pero...', `¿Pero vosotros conocéis a ${who}?`], qi.key);
  st.msg[qi.key] = m;
}
function playScored(qi) {
  const st = H.st, p = st.pts[qi.key] || {};
  const anyHit = qi.kind === 't' ? !!(st.tie.last && st.tie.last.winner) : Object.values(p).some(v => v > 0);
  if (anyHit) { SND.good(); FX.confetti(); } else SND.bad();
  document.querySelectorAll('[data-tot]').forEach(el => { const n = el.dataset.tot; countUp(el, +el.dataset.from || 0, totals(st)[n]); });
}
function ansHtml(qi, v) {
  if (v == null) return '<span class="none">Sin respuesta a tiempo</span>';
  if (qi.open) return `<span class="otext">«${esc(v)}»</span>`;
  return `<span class="l">${L[v]}</span><span>${esc(qi.o[v])}</span>`;
}
function renderReveal() {
  const st = H.st, qi = qInfo(st), A = st.ans[qi.key] || {}, stage = st.stage;
  const scored = stage === 'scored', P = st.pts[qi.key] || {};
  const g = qi.need.filter(n => n !== qi.who);
  const prev = {}; const tot = totals(st); g.forEach(n => prev[n] = tot[n] - (scored ? (P[n] || 0) : 0));
  const label = qi.kind === 'm' ? `Ronda ${st.r + 1} · ${qi.who} · pregunta ${st.k + 1}/5` : qi.kind === 'f' ? `El todo o nada ⚡ · ${st.f + 1} de ${NF}` : `Desempate · sorpresa ${st.tie.n + 1}`;
  const flashy = qi.kind !== 'm';
  const winner = qi.kind === 't' && scored && st.tie.last ? st.tie.last.winner : null;
  const card = n => {
    const pts = P[n], hit = scored && (qi.kind === 't' ? n === winner : pts > 0), miss = scored && !hit;
    const badge = !scored ? '' : qi.kind === 't' ? (hit ? '<span class="badge ok">¡Gana!</span>' : '') : `<span class="badge ${pts ? 'ok' : 'ko'}">${pts ? '+' + pts : '0'}</span>`;
    const same = !qi.open && A[n] != null && A[n] === A[qi.who];
    return `<div class="gcard ${hit ? 'hit' : ''} ${miss ? 'miss' : ''} ${same && scored ? 'same' : ''}" style="--c:${col(n)};animation-delay:${flashy ? .2 : 1.6 + g.indexOf(n) * .9}s">
      <div class="gh">${avatar(n, 'sm')}<b>${esc(n)}</b> <small>creía que…</small></div>
      <div class="gv">${ansHtml(qi, A[n])}</div>${badge}</div>`;
  };
  let mid = '';
  if (stage === 'judge') mid = `<div class="judging" style="--c:${col(qi.who)}">⚖️ <b>${esc(qi.who)}</b> está decidiendo en su móvil quién se ha acercado más…</div>`;
  if (scored && st.msg[qi.key]) mid = `<div class="verdict">${esc(st.msg[qi.key])}</div>`;
  const isLast = qi.kind === 'm' && st.k === 4;
  const nextLbl = qi.kind === 'm' ? (isLast ? `Ver cómo ha ido la ronda de ${qi.who}` : 'Siguiente pregunta') : qi.kind === 'f' ? (st.f < NF - 1 ? 'Siguiente pregunta relámpago' : 'Ver resultado') : 'Continuar';
  $app.innerHTML = `<section class="screen reveal ${flashy ? 'flashbg' : ''} ${stage === 'reveal' ? '' : 'static'}">
    ${topbar(label)}
    <div class="rv-main">
      <h2 class="rq">${esc(qi.t)}</h2>
      <div class="truth ${flashy ? 'sim' : ''}" style="--c:${col(qi.who)}">
        <div class="th">${avatar(qi.who)}<span>La respuesta real de <b>${esc(qi.who)}</b></span></div>
        <div class="tv">${ansHtml(qi, A[qi.who])}</div>
      </div>
      <div class="guesses">${g.map(card).join('')}</div>
      ${mid}
    </div>
    ${ctrlBar(`<button class="btn" id="bNext" ${scored ? '' : 'disabled'}>${nextLbl} →</button>`, scored ? 'Espacio o → para seguir' : stage === 'judge' ? 'Esperando la decisión…' : '¡Atentos!')}
  </section>`;
  // contador de puntos desde el valor anterior
  document.querySelectorAll('[data-tot]').forEach(el => { const n = el.dataset.tot; el.dataset.from = n in prev ? prev[n] : tot[n]; el.textContent = el.dataset.from; });
  bindTools();
}

/* ---- avanzar ---- */
async function next() {
  const st = H.st;
  if (H.busy) return;
  if ($('.modal')) return;
  if (st.phase === 'lobby') return startGame();
  if ((st.phase === 'q' || st.phase === 'flash' || st.phase === 'tie') && st.stage !== 'scored') return;
  if (st.phase === 'q') {
    if (st.k < 4) { st.k++; st.stage = ''; return startAsk(); }
    st.phase = 'roundEnd'; st.stage = ''; saveHost(); publishState(true); SND.fanfare(); return renderRoundEnd();
  }
  if (st.phase === 'roundEnd') {
    if (st.r < 2) return roundStart(st.r + 1);
    st.phase = 'flashIntro'; saveHost(); publishState(true); SND.whoosh(); return renderFlashIntro();
  }
  if (st.phase === 'flashIntro') { st.flashOrder = shuffle(D.FLASH.map((_, i) => i)); st.f = 0; st.phase = 'flash'; st.stage = ''; return startAsk(); }
  if (st.phase === 'flash') {
    if (st.f < NF - 1) { st.f++; st.stage = ''; return startAsk(); }
    return afterFlash();
  }
  if (st.phase === 'tieIntro') { st.phase = 'tie'; st.stage = ''; setupTieQ(); return startAsk(); }
  if (st.phase === 'tie') return afterTieQ();
  if (st.phase === 'final') { if (st.fstep < 1) { st.fstep++; saveHost(); publishState(true); renderFinal(); } }
}
function leaders() { const t = totals(H.st), mx = Math.max(...PL.map(n => t[n])); return PL.filter(n => t[n] === mx); }
function afterFlash() {
  const st = H.st, top = leaders();
  if (top.length > 1) {
    st.tie = { mode: top.length, tied: top, guessers: [], wins: {}, n: -1, qi: Math.floor(Math.random() * D.TIE.length) - 1, protag: null };
    st.phase = 'tieIntro'; saveHost(); publishState(true); SND.drum(1.5); return renderTieIntro();
  }
  st.champion = top[0]; return goFinal();
}
function setupTieQ() {
  const T = H.st.tie; T.n++; T.qi++;
  if (T.mode === 2) { T.protag = PL.find(n => !T.tied.includes(n)); T.guessers = T.tied.slice(); }
  else { T.protag = T.tied[T.n % 3]; T.guessers = T.tied.filter(n => n !== T.protag); }
  T.last = null;
}
function afterTieQ() {
  const st = H.st, T = st.tie;
  st.tieLog.push({ n: T.n, protag: T.protag, winner: T.last && T.last.winner });
  if (T.mode === 2) {
    if (T.last && T.last.winner) { st.champion = T.last.winner; return goFinal(); }
  } else if ((T.n + 1) % 3 === 0) {
    const mx = Math.max(...T.tied.map(n => T.wins[n] || 0)), top = T.tied.filter(n => (T.wins[n] || 0) === mx);
    if (top.length === 1) { st.champion = top[0]; return goFinal(); }
    if (top.length === 2) { T.mode = 2; T.tied = top; T.wins = {}; }
  }
  st.stage = ''; setupTieQ(); return startAsk();
}
function goFinal() {
  const st = H.st; st.phase = 'final'; st.fstep = 0; st.stage = ''; saveHost(); publishState(true); stopBotsLater(); renderFinal();
}

function renderRoundEnd() {
  const st = H.st, R = D.ROUNDS[st.r], who = R.who, g = PL.filter(n => n !== who);
  const rp = {}; g.forEach(n => rp[n] = 0);
  for (let k = 0; k < 5; k++) { const p = st.pts[st.gen + 'm' + st.r + k] || {}; g.forEach(n => rp[n] += p[n] || 0); }
  const given = g.reduce((s, n) => s + rp[n], 0);
  const verdict = given >= 14 ? `${who} es un libro abierto: no tiene secretos para esta familia.` : given >= 8 ? `A ${who} se ${ao(who, 'la', 'le')} conoce… a medias.` : `${who} es todo un misterio. ¿Quién es ${ao(who, 'esta mujer', 'este hombre')}?`;
  const tot = totals(st), order = PL.slice().sort((a, b) => tot[b] - tot[a]);
  $app.innerHTML = `<section class="screen center roundend">
    <div class="re">
      <div class="kick">Fin de la ronda ${st.r + 1}</div>
      <h1 class="g-title">La ronda de <span style="color:${col(who)}">${esc(who)}</span></h1>
      <p class="g-sub">${esc(verdict)} (${given} de 20 puntos repartidos)</p>
      <div class="rp">${g.map((n, i) => `<div class="rpc" style="--c:${col(n)};animation-delay:${.3 + i * .4}s">${avatar(n, 'xl')}<b>${esc(n)}</b><span>+${rp[n]} en esta ronda</span></div>`).join('')}</div>
      <h3 class="lbt">Clasificación</h3>
      <div class="board">${order.map((n, i) => `<div class="brow" style="--c:${col(n)};--w:${tot[order[0]] ? tot[n] / tot[order[0]] * 100 : 0}%;animation-delay:${1 + i * .25}s"><span class="pos">${i + 1}º</span>${avatar(n, 'sm')}<b>${esc(n)}</b><span class="bar"><i></i></span><span class="pt">${tot[n]}</span></div>`).join('')}</div>
    </div>
    ${ctrlBar(`<button class="btn" id="bNext">${st.r < 2 ? `Empezar la ronda de ${D.ROUNDS[st.r + 1].who}` : '¡A por la ronda final!'} →</button>`)}
  </section>`;
  bindTools(); FX.confetti(null, .5, 90);
}
function renderFlashIntro() {
  $app.innerHTML = `<section class="screen center flashbg">
    <div class="fi"><div class="bolt">⚡</div><h1 class="g-title">EL TODO O NADA</h1>
    <p class="g-sub">La ronda final. Seis preguntas relámpago, dos sobre cada uno. La ruleta decide el orden.</p>
    <ul class="rules"><li><b>${D.TIME_FLASH} segundos</b> para responder. Si no contestas, pierdes el turno.</li><li>Acierto: <b>3 puntos</b>. Fallo: 0.</li><li>Las tres respuestas se revelan a la vez.</li><li>Si hay empate al final… pregunta sorpresa.</li></ul></div>
    ${ctrlBar('<button class="btn mega" id="bNext">¡Que empiece! ⚡</button>')}
  </section>`;
  bindTools();
}
function renderTieIntro() {
  const T = H.st.tie;
  $app.innerHTML = `<section class="screen center flashbg">
    <div class="fi"><div class="bolt">🤝</div><h1 class="g-title">¡EMPATE!</h1>
    <p class="g-sub">${esc(nameList(T.tied))} ${T.tied.length === 3 ? 'estáis los tres' : 'estáis'} empatados a ${totals(H.st)[T.tied[0]]} puntos.</p>
    <ul class="rules"><li>Pregunta sorpresa: ${T.mode === 2 ? `${esc(PL.find(n => !T.tied.includes(n)))} dice la verdad` : 'cada vez uno dice la verdad'} y los empatados intentan adivinarla.</li><li>Gana quien más se acerque. Si seguís empatados, otra pregunta.</li></ul></div>
    ${ctrlBar('<button class="btn mega" id="bNext">Pregunta sorpresa ⚡</button>')}
  </section>`;
  bindTools();
}

/* ---- gran final ---- */
function finalData() {
  const st = H.st, tot = totals(st), g = st.gen;
  const order = PL.slice().sort((a, b) => (b === st.champion) - (a === st.champion) || tot[b] - tot[a]);
  const S = {}; PL.forEach(n => S[n] = { pts: 0, exact: 0, zero: 0, tries: 0, open: 0, flash: 0, ms: [], conceded: 0 });
  D.ROUNDS.forEach((R, r) => R.q.forEach((q, k) => {
    const key = g + 'm' + r + k, p = st.pts[key] || {}, at = st.at[key] || {};
    for (const n in p) { S[n].pts += p[n]; S[n].tries++; if (p[n] === 2) S[n].exact++; if (!p[n]) S[n].zero++; if (q.open) S[n].open += p[n]; S[R.who].conceded += p[n]; }
    for (const n in at) S[n].ms.push(at[n]);
  }));
  for (let f = 0; f < NF; f++) {
    const key = g + 'f' + f, p = st.pts[key] || {}, who = st.flashOrder && D.FLASH[st.flashOrder[f]].who;
    for (const n in p) { S[n].pts += p[n]; S[n].flash += p[n]; S[n].tries++; if (p[n]) S[n].exact++; else S[n].zero++; if (who) S[who].conceded += p[n]; }
  }
  const avg = n => S[n].ms.length ? S[n].ms.reduce((a, b) => a + b, 0) / S[n].ms.length : 0;
  const best = (fn, hi) => { const v = PL.map(fn), m = hi ? Math.max(...v) : Math.min(...v); return PL.filter((n, i) => v[i] === m); };
  const t1 = best(n => S[n].pts * 100 + S[n].exact, true);
  const t2 = best(n => S[n].zero, true);
  const t3 = best(n => avg(n), true);
  const t4 = best(n => S[n].conceded, false);
  const t5 = best(n => S[n].flash * 1000 + S[n].open, false);
  const pl = a => a.length > 1;
  const titles = [
    { t: '«El que mejor conoce a la familia»', w: t1, why: `${S[t1[0]].pts} puntos adivinando a los demás, ${S[t1[0]].exact} aciertos de lleno` },
    { t: '«El que más se ha columpiado»', w: t2, why: `${S[t2[0]].zero} respuestas fallidas de ${S[t2[0]].tries}` },
    { t: '«El que parece que no escucha nunca»', w: t3, why: (() => { const sec = Math.max(1, Math.round(avg(t3[0]) / 1000)); return `${pl(t3) ? 'Tardan' : 'Tarda'} de media ${sec} segundo${sec === 1 ? '' : 's'} en contestar`; })() },
    { t: '«El que más ha sorprendido»', w: t4, why: `Los demás solo sacaron ${S[t4[0]].conceded} puntos intentando adivinar${pl(t4) ? 'les' : 'le'}` },
    { t: '«El auténtico infiltrado familiar»', w: t5, why: `Solo ${S[t5[0]].flash} puntos en la ronda relámpago, cuando más importaba` }
  ];
  return { order, tot, champion: st.champion, titles, tieLog: st.tieLog };
}
function renderFinal() {
  const st = H.st, F = finalData(), [a, b, c] = F.order;
  const tied23 = F.tot[b] === F.tot[c];
  if (st.fstep === 0) {
    $app.innerHTML = `<section class="screen center final">
      <div class="kick">La gran final</div><h1 class="g-title">Y el que mejor conoce a quién es…</h1>
      <div class="podium">
        <div class="pod p2" style="--c:${col(b)}">${avatar(b, 'xl')}<b>${esc(b)}</b><span>${F.tot[b]} puntos</span><div class="blk">${tied23 ? '2º=' : '2º'}</div></div>
        <div class="pod p1" style="--c:${col(a)}"><div class="crown">👑</div>${avatar(a, 'xxl')}<b>${esc(a)}</b><span>${F.tot[a]} puntos${F.tieLog.length ? ' · ganó el desempate' : ''}</span><div class="blk">1º</div></div>
        <div class="pod p3" style="--c:${col(c)}">${avatar(c, 'xl')}<b>${esc(c)}</b><span>${F.tot[c]} puntos</span><div class="blk">${tied23 ? '2º=' : '3º'}</div></div>
      </div>
      <p class="g-sub champ" style="--c:${col(a)}">¡${esc(a)}, ${ao(a, 'campeona absoluta', 'campeón absoluto')}!</p>
      ${ctrlBar('<button class="btn" id="bNext">Ver los premios →</button>')}
    </section>`;
    bindTools();
    SND.drum(2.6); setTimeout(() => { SND.fanfare(); FX.confetti([col(a), '#fff', '#ffd23f']); }, 3200); setTimeout(() => FX.confetti([col(a), '#fff', '#ffd23f'], .3), 3900); setTimeout(() => FX.confetti([col(a), '#fff', '#ffd23f'], .7), 4500);
    return;
  }
  $app.innerHTML = `<section class="screen center final">
    <div class="kick">Entrega de premios</div><h1 class="g-title" style="font-size:clamp(40px,5vw,80px)">Los títulos de la noche</h1>
    <div class="titles">${F.titles.map((t, i) => `<div class="tit" style="animation-delay:${.4 + i * .9}s;--c:${col(t.w[0])}"><div class="tt">${esc(t.t)}</div><div class="tw">${t.w.map(n => avatar(n, 'sm')).join('')}<b>${esc(nameList(t.w))}</b></div><div class="ty">${esc(t.why)}</div></div>`).join('')}</div>
    ${ctrlBar('<button class="btn pink" id="bAgain">Volver a jugar</button>', 'Volver a jugar borra todos los puntos y respuestas')}
  </section>`;
  bindTools();
  $('#bAgain').onclick = e => {
    if (!e.target.dataset.armed) { e.target.dataset.armed = 1; e.target.textContent = 'Pulsa otra vez para empezar de cero'; return; }
    const seats = st.seats, gen = st.gen + 1;
    freshGame(st); st.seats = seats; st.gen = gen; saveHost(); publishState(true);
    if (st.test) PL.forEach(n => { if (!H.bots.some(b => b.name === n)) addBot(n); });
    renderHost();
  };
  F.titles.forEach((t, i) => setTimeout(() => SND.pop(), 400 + i * 900));
}

addEventListener('keydown', e => {
  if (document.body.dataset.mode !== 'host' || !H.st) return;
  if (e.target.closest && e.target.closest('input,select,textarea')) return;
  const m = $('.modal');
  if (e.key === 'Escape' && m) return m.remove();
  if ([' ', 'Enter', 'ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); if (!m) next(); }
  if (e.key === 'f' || e.key === 'F') fullscreen();
  if (e.key === 'm' || e.key === 'M') { SND.toggle(); $('#bMute') && ($('#bMute').textContent = SND.muted ? '🔇' : '🔊'); }
});

/* ---- Móviles simulados (partida de prueba): clientes reales conectados por internet ---- */
const BOT_OPEN = ['Algo con mucho drama, seguro', 'Ni idea, pero me la juego', 'Lo de siempre', 'Una cosa que no pienso decir en voz alta', 'Fijo que la de la cena de Navidad'];
function addBot(name) {
  const st = H.st;
  if (st.seats[name] && !st.seats[name].startsWith('bot')) return; // el asiento es de un móvil real
  const id = st.seats[name] || 'bot' + rid().slice(0, 8);
  const bot = { id, name, a: {}, planned: {} };
  bot.c = connect(brokerUrl(st.b), [base() + '/state'], (t, s) => {
    if (!s || !s.q) return;
    const q = s.q, key = q.key;
    if (s.stage === 'ask' && q.need.includes(name) && !bot.planned[key] && !(s.answered || []).includes(name)) {
      bot.planned[key] = true;
      const fast = q.kind !== 'm';
      setTimeout(() => {
        bot.a[key] = q.open ? BOT_OPEN[Math.floor(Math.random() * BOT_OPEN.length)] : Math.floor(Math.random() * 4);
        pub(bot.c, base() + '/ans/' + id, { a: bot.a });
      }, fast ? 800 + Math.random() * 5000 : 1500 + Math.random() * 6000);
    }
    if (s.stage === 'judge' && q.who === name && !bot.planned['j' + key]) {
      bot.planned['j' + key] = true;
      setTimeout(() => {
        const v = {}; q.need.filter(n => n !== name).forEach(n => v[n] = Math.floor(Math.random() * 3));
        bot.a['j' + key] = v; pub(bot.c, base() + '/ans/' + id, { a: bot.a });
      }, 2500);
    }
  }, () => { pub(bot.c, base() + '/pres/' + id, { on: 1 }); pub(bot.c, base() + '/join/' + id, { name }); }, null, { topic: base() + '/pres/' + id, payload: { on: 0 } });
  H.bots.push(bot);
}
function stopBots() { H.bots.forEach(b => { pub(b.c, base() + '/pres/' + b.id, { on: 0 }); setTimeout(() => b.c.end(true), 300); }); H.bots = []; }
function stopBotsLater() { /* los simulados siguen conectados para poder volver a jugar */ }

/* =================================================================
   PANTALLA DEL JUGADOR (móvil)
   ================================================================= */
const P = { code: '', pid: '', name: '', c: null, s: null, mine: {}, view: '', sel: null, judge: null, gen: 0, draft: '', joinT: 0 };
const pbase = () => PREFIX + P.code;
const myKey = () => 'qc_p_' + P.code;
const saveMe = () => store.set(myKey(), { pid: P.pid, name: P.name, mine: P.mine, gen: P.gen });

function playerEntry() {
  document.body.dataset.mode = 'player';
  const code = (params.get('join') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length === 4) return playerStart(code);
  $app.innerHTML = `<section class="screen center pl"><div class="pbox">
    ${LOGO}
    <p class="sub">Escribe el código que aparece en la tele</p>
    <input id="iCode" class="inp code" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="ABCD">
    <button class="btn big" id="bGo">Entrar</button>
  </div></section>`;
  const go = () => { const v = $('#iCode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v.length === 4) { const u = new URL(location.href); u.searchParams.set('join', v); location.href = u; } };
  $('#bGo').onclick = go; $('#iCode').onkeydown = e => e.key === 'Enter' && go();
  $('#iCode').focus();
}
function playerStart(code) {
  P.code = code;
  const me = store.get(myKey(), null);
  P.pid = me && me.pid || 'p' + rid(); P.name = me && me.name || ''; P.mine = me && me.mine || {}; P.gen = me && me.gen || 0;
  saveMe();
  $app.innerHTML = `<section class="screen center pl"><div class="pbox">${LOGO}<p class="sub">Conectando con la partida ${esc(code)}…</p><div class="spinner"></div></div></section>`;
  P.c = connect(brokerUrl(+params.get('s') || 0), [pbase() + '/state', pbase() + '/ans/' + P.pid], onPlayerMsg, () => {
    pub(P.c, pbase() + '/pres/' + P.pid, { on: 1 });
    if (P.name) { P.joinT = Date.now(); pub(P.c, pbase() + '/join/' + P.pid, { name: P.name }); }
    if (Object.keys(P.mine).length) pub(P.c, pbase() + '/ans/' + P.pid, { a: P.mine });
  }, setConn, { topic: pbase() + '/pres/' + P.pid, payload: { on: 0 } });
  setTimeout(() => { if (!P.s) $app.querySelector('.sub') && ($app.querySelector('.sub').innerHTML = 'No encuentro la partida <b>' + esc(code) + '</b>. ¿Está abierta en la tele? <a href="?join=">Cambiar código</a>'); }, 9000);
}
function onPlayerMsg(t, d) {
  if (t.endsWith('/ans/' + P.pid)) { // recuperar mis respuestas si el móvil se recargó
    if (d && d.a && typeof d.a === 'object') { for (const k in d.a) if (P.mine[k] == null) P.mine[k] = d.a[k]; saveMe(); }
    return;
  }
  if (!d) { P.s = null; $app.innerHTML = `<section class="screen center pl"><div class="pbox">${LOGO}<p class="sub">Esta partida ya no existe.</p><a class="btn" href="?join=">Entrar con otro código</a></div></section>`; return; }
  const prev = P.s; P.s = d;
  if (d.gen !== P.gen) { P.gen = d.gen; P.mine = {}; saveMe(); }
  const mine = P.name && d.seats[P.name] && d.seats[P.name].tag === P.pid.slice(0, 5);
  if (P.name && d.seats[P.name] && !mine) { P.name = ''; saveMe(); }
  if (!mine) return renderPick();
  renderPlayer(prev);
}
function renderPick() {
  const s = P.s;
  const v = 'pick:' + PL.map(n => s.seats[n] ? s.seats[n].tag : '-').join(',') + P.name;
  if (P.view === v) return; P.view = v;
  const waiting = P.name && !s.seats[P.name] && Date.now() - P.joinT < 8000;
  if (P.name && !s.seats[P.name] && !waiting) { P.name = ''; saveMe(); }
  $app.innerHTML = `<section class="screen center pl"><div class="pbox">
    ${LOGO}
    <p class="sub">${waiting ? 'Entrando…' : '¿Quién eres?'}</p>
    <div class="picks">${PL.map(n => { const taken = !!s.seats[n]; return `<button class="pick" data-n="${n}" style="--c:${col(n)}" ${taken ? 'disabled' : ''}>${avatar(n)}<b>${esc(n)}</b><small>${taken ? 'ya está dentro' : 'soy yo'}</small></button>`; }).join('')}</div>
    <p class="muted small">Cada concursante solo puede entrar una vez. Si tu nombre aparece ocupado y no eres tú, pide al presentador que lo libere (botón ⚙ de la tele).</p>
  </div></section>`;
  $app.querySelector('.picks').onclick = e => {
    const b = e.target.closest('.pick'); if (!b || b.disabled) return;
    P.name = b.dataset.n; P.joinT = Date.now(); saveMe();
    pub(P.c, pbase() + '/join/' + P.pid, { name: P.name });
    b.querySelector('small').textContent = 'entrando…';
  };
}
function phoneHeader() {
  const s = P.s, tot = s.totals || {};
  return `<header class="ph" style="--c:${col(P.name)}">${avatar(P.name, 'sm')}<b>${esc(P.name)}</b><span class="pts">${tot[P.name] || 0} pts</span></header>`;
}
function phoneScreen(inner, cls = '') {
  return `<section class="screen pl ${cls}" style="--c:${col(P.name)}">${phoneHeader()}<div class="pmain">${inner}</div></section>`;
}
function renderPlayer(prev) {
  const s = P.s, q = s.q, me = P.name;
  // vista: evitar repintar (y perder lo que se está escribiendo) si no cambia nada relevante
  const answered = q && (P.mine[q.key] != null || (s.answered || []).includes(me));
  const v = [s.phase, s.stage, q && q.key, answered, (s.late || []).includes(me), s.totals && s.totals[me], s.phase === 'final' && s.fin && s.fin.champion, q && s.stage === 'ask' && answered ? (s.answered || []).join() : ''].join('|');
  if (P.view === v) return; P.view = v;
  if (s.phase === 'lobby') return void ($app.innerHTML = phoneScreen(`<div class="big-emoji">🎬</div><h2>¡Estás dentro, ${esc(me)}!</h2><p>Mira la tele. Cuando estéis los tres, el presentador empezará el concurso.</p><p class="muted small">No cierres esta página. Si se te cierra, vuelve a abrir el enlace y entrarás solo.</p>`));
  if (s.phase === 'roundIntro') { const who = D.ROUNDS[s.r].who; return void ($app.innerHTML = phoneScreen(`<div class="kick">Ronda ${s.r + 1}</div>${avatar(who, 'xl')}<h2>${who === me ? '¡Te toca ser protagonista!' : 'Hay que adivinar a ' + esc(who)}</h2><p>${who === me ? 'Contesta siempre lo que harías o piensas de verdad.' : 'Contesta lo que crees que diría ' + esc(who) + '.'}</p>`)); }
  if (s.phase === 'roundEnd') return void ($app.innerHTML = phoneScreen(`<div class="big-emoji">📊</div><h2>Fin de la ronda</h2><p>Llevas <b>${s.totals[me]}</b> puntos. Mira la clasificación en la tele.</p>`));
  if (s.phase === 'flashIntro') return void ($app.innerHTML = phoneScreen(`<div class="big-emoji">⚡</div><h2>El todo o nada</h2><p>Prepárate: <b>${D.TIME_FLASH} segundos</b> por pregunta. Acierto = 3 puntos.</p>`, 'flash'));
  if (s.phase === 'tieIntro') return void ($app.innerHTML = phoneScreen(`<div class="big-emoji">🤝</div><h2>¡Empate!</h2><p>Mira la tele: llega la pregunta sorpresa.</p>`, 'flash'));
  if (s.phase === 'final') return renderPlayerFinal();
  if (!q) return;
  if (s.stage === 'spin' || s.stage === '') return void ($app.innerHTML = phoneScreen(`<div class="big-emoji spin">🎡</div><h2>${q.kind === 't' ? 'Pregunta sorpresa…' : q.kind === 'f' ? 'La ruleta está eligiendo…' : 'Atentos a la tele…'}</h2>`, q.kind !== 'm' ? 'flash' : ''));
  if (!q.need.includes(me)) return void ($app.innerHTML = phoneScreen(`<div class="big-emoji">🍿</div><h2>Te toca mirar</h2><p>Desempate entre ${esc(nameList(s.tie ? s.tie.guessers : []))}. ¡Sufre con ellos en la tele!</p>`, 'flash'));
  if (s.stage === 'ask') return answered ? renderLocked() : renderQuestion();
  if (s.stage === 'lock') return void ($app.innerHTML = phoneScreen(`<div class="big-emoji">🔒</div><h2>¡Respuestas bloqueadas!</h2><p>Mira la tele 👀</p>`));
  if (s.stage === 'reveal') return void ($app.innerHTML = phoneScreen(`<div class="big-emoji">📺</div><h2>¡Mira la tele!</h2><p>Llega la revelación…</p>`));
  if (s.stage === 'judge') return q.who === me ? renderJudge() : void ($app.innerHTML = phoneScreen(`<div class="big-emoji">⚖️</div><h2>${esc(q.who)} está decidiendo…</h2><p>¿Quién se ha acercado más a su respuesta?</p>`));
  if (s.stage === 'scored') {
    const pts = s.rv && s.rv.pts || {};
    if (q.who === me) { const tot = Object.values(pts).reduce((a, b) => a + b, 0); return void ($app.innerHTML = phoneScreen(`<div class="big-emoji">🎯</div><h2>${q.kind === 't' ? 'Eras quien decía la verdad' : 'Has repartido ' + tot + ' puntos'}</h2><p>${esc(s.rv.msg || '')}</p>`)); }
    if (q.kind === 't') { const won = s.rv.msg && s.rv.msg.includes(me); return void ($app.innerHTML = phoneScreen(`<div class="big-emoji">${won ? '🏆' : '😬'}</div><h2>${won ? '¡Has ganado el desempate de esta pregunta!' : 'Esta no ha sido…'}</h2><p>${esc(s.rv.msg || '')}</p>`, 'flash')); }
    const p = pts[me] || 0;
    return void ($app.innerHTML = phoneScreen(`<div class="big-emoji">${p ? '🎉' : '💀'}</div><h2 class="${p ? 'win' : ''}">${p ? '+' + p + ' puntos' : '0 puntos'}</h2><p>${p ? '¡Bien visto!' : 'Esto ha dolido…'}</p>`, p ? 'good' : ''));
  }
}
function timerHtml() { return `<div class="ptimer" id="pt"><i></i><span></span></div>`; }
function runTimer() {
  const s = P.s, q = s.q; if (!q || s.left == null) return;
  const end = performance.now() + s.left * 1000, el = $('#pt'); if (!el) return;
  clearInterval(P.ti);
  const f = () => {
    const e = $('#pt'); if (!e) return clearInterval(P.ti);
    const left = Math.max(0, (end - performance.now()) / 1000);
    e.querySelector('i').style.width = (left / q.dur * 100) + '%';
    e.querySelector('span').textContent = left > 0 ? Math.ceil(left) + ' s' : (q.kind === 'm' ? '¡Tiempo! Contesta ya' : q.who === P.name ? '¡Tiempo! Pero tú contesta' : '¡Tiempo!');
    e.classList.toggle('hot', left <= 5);
    if (left <= 0 && q.kind !== 'm' && q.who !== P.name) { clearInterval(P.ti); document.querySelectorAll('.opt').forEach(b => b.disabled = true); }
  };
  f(); P.ti = setInterval(f, 200);
}
function roleLine(q) {
  if (q.who === P.name) return `<div class="role truth">🎤 Eres ${ao(P.name, 'la protagonista', 'el protagonista')}: contesta lo que piensas o harías <b>de verdad</b>.</div>`;
  return `<div class="role" style="--c:${col(q.who)}">🕵️ Adivina: ¿qué ha contestado <b>${esc(q.who)}</b>?</div>`;
}
function renderQuestion() {
  const s = P.s, q = s.q;
  if ((s.late || []).includes(P.name)) return void ($app.innerHTML = phoneScreen(`<div class="big-emoji">⌛</div><h2>¡Se te pasó el tiempo!</h2><p>Esta vez no puntúas. Mira la tele.</p>`, 'flash'));
  P.sel = null;
  const inner = `${roleLine(q)}${timerHtml()}<h2 class="pq">${esc(q.t)}</h2>
    ${q.open ? `<textarea id="ta" class="inp ta" maxlength="160" placeholder="${q.who === P.name ? 'Tu respuesta de verdad…' : '¿Qué habrá puesto ' + esc(q.who) + '?'}">${esc(P.draft)}</textarea><button class="btn big send" id="bSend" disabled>Enviar respuesta</button>`
    : `<div class="popts">${q.o.map((o, i) => `<button class="opt" data-i="${i}"><span class="l">${L[i]}</span><span>${esc(o)}</span></button>`).join('')}</div><button class="btn big send" id="bSend" disabled>Enviar</button>`}
    <p class="muted small">Una vez enviada no se puede cambiar. Nadie más la ve hasta la revelación.</p>`;
  $app.innerHTML = phoneScreen(inner, q.kind !== 'm' ? 'flash' : '');
  runTimer();
  if (q.open) {
    const ta = $('#ta');
    ta.oninput = () => { P.draft = ta.value; $('#bSend').disabled = !ta.value.trim(); };
    ta.oninput();
    $('#bSend').onclick = () => send(ta.value.trim().slice(0, 160));
  } else {
    $app.querySelector('.popts').onclick = e => {
      const b = e.target.closest('.opt'); if (!b || b.disabled) return;
      document.querySelectorAll('.opt').forEach(x => x.classList.toggle('sel', x === b));
      P.sel = +b.dataset.i; $('#bSend').disabled = false;
      if (q.kind !== 'm') send(P.sel); // en la ronda relámpago, un toque y listo
    };
    $('#bSend').onclick = () => P.sel != null && send(P.sel);
  }
}
function send(v) {
  const q = P.s.q; if (P.mine[q.key] != null || v === '' || v == null) return;
  P.mine[q.key] = v; P.draft = ''; saveMe();
  pub(P.c, pbase() + '/ans/' + P.pid, { a: P.mine });
  if (navigator.vibrate) navigator.vibrate(40);
  renderLocked();
}
function renderLocked() {
  const s = P.s, q = s.q, v = P.mine[q.key];
  const waiting = q.need.filter(n => !(s.answered || []).includes(n) && !(s.late || []).includes(n) && n !== P.name);
  const confirmed = (s.answered || []).includes(P.name);
  $app.innerHTML = phoneScreen(`<div class="big-emoji">🔒</div><h2>Respuesta ${confirmed ? 'enviada y bloqueada' : 'enviándose…'}</h2>
    ${v != null ? `<div class="mine">${q.open ? '«' + esc(v) + '»' : `<b>${L[v]}</b> ${esc(q.o[v])}`}</div>` : ''}
    <p>${waiting.length ? 'Esperando a ' + esc(nameList(waiting)) + '…' : '¡Ya estáis todos! Mira la tele.'}</p>`, q.kind !== 'm' ? 'flash' : '');
}
function renderJudge() {
  const s = P.s, q = s.q, A = s.rv.ans, g = q.need.filter(n => n !== P.name);
  P.judge = P.judge && P.judge.key === q.key ? P.judge : { key: q.key, step: 1, pick: null, v: {} };
  const J = P.judge;
  if (P.mine['j' + q.key]) return void ($app.innerHTML = phoneScreen(`<div class="big-emoji">✅</div><h2>Decisión enviada</h2><p>Mira la tele.</p>`));
  let inner = `<div class="role truth">⚖️ Tú decides. Tu respuesta fue: <b>«${esc(A[P.name])}»</b></div>
    <div class="jlist">${g.map(n => `<div class="jans" style="--c:${col(n)}">${avatar(n, 'sm')}<b>${esc(n)}</b><span>«${esc(A[n] || '—')}»</span></div>`).join('')}</div>`;
  if (J.step === 1) {
    inner += `<h3>¿Quién se ha acercado más?</h3><div class="jbtns">${g.map(n => `<button class="btn big" data-p="${n}" style="background:${col(n)}">La respuesta de ${esc(n)} se acerca más</button>`).join('')}
      <button class="btn big ghost" data-p="both">Las dos se parecen</button><button class="btn big dark" data-p="none">Ninguna se parece</button></div>`;
  } else {
    const who = J.pick === 'both' ? g : [J.pick];
    inner += `<h3>¿Cuánto se parece${who.length > 1 ? 'n' : ''}?</h3>${who.map(n => `<div class="jq"><b style="color:${col(n)}">${esc(n)}</b><div class="seg">
      <button class="${J.v[n] === 2 ? 'on' : ''}" data-n="${n}" data-v="2">Prácticamente igual<br><small>2 puntos</small></button>
      <button class="${J.v[n] === 1 ? 'on' : ''}" data-n="${n}" data-v="1">Equivalente<br><small>1 punto</small></button></div></div>`).join('')}
      <button class="btn big" id="jOk" ${who.every(n => J.v[n]) ? '' : 'disabled'}>Confirmar</button><button class="btn ghost" id="jBack">← Volver</button>`;
  }
  $app.innerHTML = phoneScreen(inner);
  $app.querySelector('.pmain').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.p) {
      if (b.dataset.p === 'none') { const v = {}; g.forEach(n => v[n] = 0); return sendJudge(v); }
      J.pick = b.dataset.p; J.step = 2; J.v = {}; return renderJudge();
    }
    if (b.dataset.n) { J.v[b.dataset.n] = +b.dataset.v; return renderJudge(); }
    if (b.id === 'jBack') { J.step = 1; return renderJudge(); }
    if (b.id === 'jOk') { const v = {}; g.forEach(n => v[n] = J.v[n] || 0); sendJudge(v); }
  };
}
function sendJudge(v) {
  const q = P.s.q; P.mine['j' + q.key] = v; saveMe();
  pub(P.c, pbase() + '/ans/' + P.pid, { a: P.mine });
  $app.innerHTML = phoneScreen(`<div class="big-emoji">✅</div><h2>Decisión enviada</h2><p>Mira la tele.</p>`);
}
function renderPlayerFinal() {
  const F = P.s.fin, me = P.name; if (!F) return;
  const pos = F.order.indexOf(me) + 1, mine = F.titles.filter(t => t.w.includes(me));
  $app.innerHTML = phoneScreen(`<div class="big-emoji">${pos === 1 ? '👑' : pos === 2 ? '🥈' : '🥉'}</div>
    <h2>${pos === 1 ? `¡${ao(me, 'Eres la campeona', 'Eres el campeón')}!` : `Puesto ${pos}`}</h2><p><b>${F.tot[me]}</b> puntos</p>
    ${mine.length ? `<div class="mytitles">${mine.map(t => `<div>${esc(t.t)}</div>`).join('')}</div>` : ''}
    <p class="muted small">Mira la tele para ver todos los premios.</p>`, pos === 1 ? 'good' : '');
  if (pos === 1) FX.confetti([col(me), '#fff']);
}

/* ---------- arranque ---------- */
if (params.has('join')) playerEntry(); else landing();
}
