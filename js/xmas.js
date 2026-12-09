/* xmas.js (V1.5.6) — Christmas season: gentle snowfall over the shop scene and Christmas wishes.
 * Season: 1–26 December (tablet's local date). Outside it this file does nothing; inside it, it is checked
 * again every 10 minutes, so the page that runs for days turns the season on and off by itself.
 * - Snow: its own 2D canvas (#snow) above the embers, below the header and panels; no touch, ~30 fps cap,
 *   fewer flakes when the tiger runs in reduced mode; paused while the page is hidden or the intro video plays.
 *   ⚙ menu row "Tuyết rơi": Bật / Tắt (remembered on this tablet when storage works).
 * - Words: the idle bubble and a few idle thoughts become Christmas wishes; the first-touch greeting uses the
 *   recorded "greetXmas" clips (talk.js asks FT.Xmas.on()); saying "Giáng sinh" / "Noel" plays "xmasWish".
 * - Character design is unchanged (no hat, no costume). No selling lines.
 * Test in a browser: index.html?xmas=1 forces the season. ES5 (Chrome 62). */
(function (root, doc) {
  'use strict';
  var FT = root.FT = root.FT || {};
  var KEY = 'ft.xmas.snow', CHECK_MS = 600000, FRAME_MS = 33;
  var forced = /[?&]xmas=1\b/.test(root.location.search);
  var canvas = null, ctx = null, flakes = [], raf = 0, lastT = 0, W = 0, H = 0, dpr = 1;
  var season = false, snowOn = true, saved = null, wait = 0, red = false;

  function inSeason(d) { d = d || new Date(); return forced || (d.getMonth() === 11 && d.getDate() <= 26); }
  function load() { try { return root.localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
  function store(v) { try { root.localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { } }

  /* ---------- words ---------- */
  var VI = {
    idle: 'Giáng sinh an lành! Hổ Lửa Phước Lộc chào anh/chị 🎄',
    talk: ['Phước Lộc chúc anh/chị một mùa Giáng sinh an lành và ấm áp 🎄',
      'Tuyết rơi rồi nè, Hổ Lửa vẫn giữ ngọn lửa ấm cho anh/chị đó ❄️🔥',
      'Anh/chị nói "Giáng sinh" với Hổ Lửa để nhận lời chúc nhé 🎁']
  };
  var EN = {
    idle: 'Merry Christmas! The Phước Lộc Fire Tiger says hello 🎄',
    talk: ['Phước Lộc wishes you a peaceful, warm Christmas 🎄',
      'It is snowing, and the Fire Tiger keeps a warm flame for you ❄️🔥',
      'Say "Christmas" to the Fire Tiger for a holiday wish 🎁']
  };
  function wordsOn() {
    var B = FT.BRAND, BE = FT.BRAND_EN;
    if (saved || !B || !B.lines) return;
    saved = { idle: B.lines.IDLE[0], talk: B.idleTalk ? B.idleTalk.slice() : null,
      idleEn: BE && BE.lines ? BE.lines.IDLE[0] : null, talkEn: BE && BE.idleTalk ? BE.idleTalk.slice() : null };
    B.lines.IDLE[0] = VI.idle;
    if (B.idleTalk) B.idleTalk.unshift.apply(B.idleTalk, VI.talk);
    if (BE && BE.lines) BE.lines.IDLE[0] = EN.idle;
    if (BE && BE.idleTalk) BE.idleTalk.unshift.apply(BE.idleTalk, EN.talk);
  }
  function wordsOff() {
    var B = FT.BRAND, BE = FT.BRAND_EN;
    if (!saved) return;
    B.lines.IDLE[0] = saved.idle;
    if (saved.talk) { B.idleTalk.length = 0; B.idleTalk.push.apply(B.idleTalk, saved.talk); }
    if (BE && BE.lines && saved.idleEn !== null) BE.lines.IDLE[0] = saved.idleEn;
    if (BE && saved.talkEn) { BE.idleTalk.length = 0; BE.idleTalk.push.apply(BE.idleTalk, saved.talkEn); }
    saved = null;
  }

  /* ---------- snow ---------- */
  function reduced() { var r = FT.engine && FT.engine.rig; return !!(r && r.reduced); }
  function count() { return reduced() ? 32 : 70; }
  function flake(top) {
    var r = 1.8 + Math.random() * 3.2;                       /* bigger flakes fall faster: a little depth */
    return { x: Math.random() * W, y: top ? -10 - Math.random() * 40 : Math.random() * H, r: r,
      v: 18 + r * 14 + Math.random() * 12, a: 0.6 + Math.random() * 0.35, ph: Math.random() * 6.28, sw: 8 + Math.random() * 18 };
  }
  function resize() {
    if (!canvas) return;
    red = reduced();
    dpr = red ? 1 : Math.min(root.devicePixelRatio || 1, 1.5);     /* reduced mode: cheaper clear and fill */
    W = root.innerWidth; H = root.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function paused() { return doc.hidden || (FT.Intro && FT.Intro.open && FT.Intro.open()); }
  function frame(t) {
    raf = 0;
    if (!season || !snowOn) return;
    if (paused()) {                                             /* no frames at all; look again in 1 s */
      ctx.clearRect(0, 0, W, H); lastT = 0;
      later();
      return;
    }
    if (reduced() !== red) resize();
    if (lastT && t - lastT < (red ? 50 : FRAME_MS)) { raf = root.requestAnimationFrame(frame); return; }
    var dt = lastT ? Math.min(0.1, (t - lastT) / 1000) : 0.033; lastT = t;
    var n = count();
    while (flakes.length < n) flakes.push(flake(true));
    if (flakes.length > n) flakes.length = n;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.v * dt; f.ph += dt * 1.3;
      var x = f.x + Math.sin(f.ph) * f.sw;
      if (f.y > H + 10) { flakes[i] = flake(true); continue; }
      ctx.globalAlpha = f.a;
      ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    raf = root.requestAnimationFrame(frame);
  }
  function later() { if (!wait) wait = setTimeout(function () { wait = 0; start(); }, 1000); }
  function start() {
    if (!canvas || raf || !season || !snowOn) return;
    if (paused()) { later(); return; }                         /* still hidden / intro open: only the 1 s check */
    if (wait) { clearTimeout(wait); wait = 0; }
    canvas.style.display = '';
    while (flakes.length < count()) flakes.push(flake(false));   /* start with the whole screen snowing */
    lastT = 0; raf = root.requestAnimationFrame(frame);
  }
  function stop() {
    if (raf) { root.cancelAnimationFrame(raf); raf = 0; }
    if (wait) { clearTimeout(wait); wait = 0; }
    if (canvas) { ctx.clearRect(0, 0, W, H); canvas.style.display = 'none'; }
    flakes.length = 0;
  }

  /* ---------- ⚙ menu row ---------- */
  function renderRow() {
    var row = doc.getElementById('menuSnowRow'), seg = doc.getElementById('menuSnow');
    if (!row || !seg) return;
    row.style.display = season ? '' : 'none';
    var bs = seg.getElementsByTagName('button');
    for (var i = 0; i < bs.length; i++) bs[i].className = (bs[i].getAttribute('data-snow') === '1') === snowOn ? 'on' : '';
  }
  function setSnow(v) {
    snowOn = !!v; store(snowOn);
    if (season && snowOn) start(); else stop();
    renderRow();
  }

  /* ---------- season switch ---------- */
  function apply() {
    var now = inSeason();
    if (now === season) return;
    season = now;
    if (season) { wordsOn(); if (snowOn) start(); }
    else { wordsOff(); stop(); }
    var e = FT.engine;                                          /* refresh the idle bubble with the season's words */
    if (e && !e.modal && e.sm && e.sm.is('IDLE') && e.greet && !(FT.Talk && FT.Talk.quiet && FT.Talk.quiet())) e.greet();
    renderRow();
  }

  function boot() {
    canvas = doc.getElementById('snow');
    if (!canvas || !canvas.getContext) return;
    ctx = canvas.getContext('2d');
    canvas.style.display = 'none';
    snowOn = load();
    resize();
    root.addEventListener('resize', resize);
    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) { if (raf) { root.cancelAnimationFrame(raf); raf = 0; } later(); }
      else { if (wait) { clearTimeout(wait); wait = 0; } start(); }
    });
    var seg = doc.getElementById('menuSnow');
    if (seg) seg.onclick = function (e) {
      var v = e.target && e.target.getAttribute ? e.target.getAttribute('data-snow') : null;
      if (v === null) return;
      setSnow(v === '1');
      if (FT.Sound) FT.Sound.play('tick');
    };
    apply();
    setInterval(apply, CHECK_MS);
  }

  FT.Xmas = {
    on: function () { return season; },                       /* talk.js: Christmas greeting clips */
    snow: function () { return season && snowOn && !!(raf || wait); },
    setSnow: setSnow,
    _inSeason: inSeason
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})(window, document);
