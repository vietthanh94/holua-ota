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
  function count() { return reduced() ? 26 : 55; }
  /* six-armed snowflake pictures, drawn once (Owner 1209: "bông tuyết, không phải chấm nhỏ") */
  var SPR = 64, sprites = [];
  function arm(g, len, kind) {
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len);
    var b = kind === 0 ? [0.45, 0.72] : kind === 1 ? [0.35, 0.6, 0.82] : [0.55];
    for (var i = 0; i < b.length; i++) {
      var y = -len * b[i], w = len * (kind === 2 ? 0.34 : 0.26) * (1 - b[i] * 0.45);
      g.moveTo(0, y); g.lineTo(-w, y - w * 0.9); g.moveTo(0, y); g.lineTo(w, y - w * 0.9);
    }
    g.stroke();
    if (kind === 2) { g.beginPath(); g.arc(0, -len, 2.2, 0, 6.2832); g.fill(); }
  }
  function makeSprites() {
    for (var k = 0; k < 3; k++) {
      var c = doc.createElement('canvas'); c.width = c.height = SPR;
      var g = c.getContext('2d'), h = SPR / 2, len = h - 6;
      g.translate(h, h); g.lineCap = 'round'; g.fillStyle = '#ffffff';
      for (var pass = 0; pass < 2; pass++) {                    /* soft blue-white glow, then the crisp line */
        g.strokeStyle = pass ? '#ffffff' : 'rgba(190,220,255,0.45)'; g.lineWidth = pass ? 2.4 : 6;
        for (var a = 0; a < 6; a++) { g.save(); g.rotate(a * 1.0472); arm(g, len, k); g.restore(); }
      }
      g.beginPath(); g.arc(0, 0, 3.2, 0, 6.2832); g.fill();
      sprites.push(c);
    }
  }
  function flake(top) {
    var big = Math.random() < 0.55, r = big ? 9 + Math.random() * 11 : 4 + Math.random() * 3;  /* radius in CSS px; bigger = nearer, faster */
    return { x: Math.random() * W, y: top ? -20 - Math.random() * 60 : Math.random() * H, r: r, k: (Math.random() * 3) | 0,
      v: 16 + r * 5 + Math.random() * 12, a: 0.65 + Math.random() * 0.35, ph: Math.random() * 6.28, sw: 8 + Math.random() * 18,
      rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 1.2 };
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
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.v * dt; f.ph += dt * 1.3; f.rot += f.spin * dt;
      var x = f.x + Math.sin(f.ph) * f.sw, d = f.r * 2;
      if (f.y > H + 20) { flakes[i] = flake(true); continue; }
      ctx.globalAlpha = f.a;
      if (red) ctx.drawImage(sprites[f.k], x - f.r, f.y - f.r, d, d);          /* reduced mode: no spin */
      else {
        var c = Math.cos(f.rot) * dpr, sn = Math.sin(f.rot) * dpr;
        ctx.setTransform(c, sn, -sn, c, x * dpr, f.y * dpr);
        ctx.drawImage(sprites[f.k], -f.r, -f.r, d, d);
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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


  /* ---------- background (V1.5.6b): Christmas night picture drawn by Codex (assets/xmas/bg.jpg, approved by
   * the Owner), shown behind the tiger in #xmasBg (z 0); one static image, the cheapest thing for the T2 ---------- */
  var bg = null;
  function decorOn() {
    bg = bg || doc.getElementById('xmasBg');
    if (!bg) return;
    bg.style.display = '';
    doc.body.className += /\bxmas\b/.test(doc.body.className) ? '' : ' xmas';
  }
  function decorOff() {
    if (bg) bg.style.display = 'none';
    doc.body.className = doc.body.className.replace(/\s*\bxmas\b/g, '');
  }

  /* ---------- "Ho ho ho! Merry Christmas!" (V1.5.7, Owner 2026-12-09: every 15 s, out loud) ----------
   * Said after 15 s with no line playing, so it never talks over the tiger, a customer's conversation (Talk.quiet:
   * a touch in the last 20 s, answer chips, a clip), Xin quẻ / Xem mệnh / the intro video (engine.modal), the
   * open microphone, or a sleeping tiger. Sound Tắt: bubble only (Speech.say handles it). */
  var HOHO_MS = 15000, hohoT = 0, lastHoho = 0;
  function hohoTick() {
    var S = FT.Speech, e = FT.engine, T = FT.Talk;
    if (!season || doc.hidden || !S || !e || e.modal) return;
    if (e.sm && e.sm.is && e.sm.is('SLEEP')) return;
    if (FT.Mic && FT.Mic.active && FT.Mic.active()) return;
    if (S.busy() || S.since() < HOHO_MS || Date.now() - lastHoho < HOHO_MS) return;
    if (T && T.quiet && T.quiet()) return;
    lastHoho = Date.now();
    S.say('hoho', 0, { prio: 0 });
  }
  function hohoOn() { if (!hohoT) { lastHoho = Date.now(); hohoT = setInterval(hohoTick, 1000); } }
  function hohoOff() { if (hohoT) { clearInterval(hohoT); hohoT = 0; } }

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
    if (season) { wordsOn(); decorOn(); hohoOn(); if (snowOn) start(); }
    else { wordsOff(); decorOff(); hohoOff(); stop(); }
    var e = FT.engine;                                          /* refresh the idle bubble with the season's words */
    if (e && !e.modal && e.sm && e.sm.is('IDLE') && e.greet && !(FT.Talk && FT.Talk.quiet && FT.Talk.quiet())) e.greet();
    renderRow();
  }

  function boot() {
    canvas = doc.getElementById('snow');
    if (!canvas || !canvas.getContext) return;
    ctx = canvas.getContext('2d');
    makeSprites();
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
    HAT: 'assets/xmas/hat.png',                               /* Codex drawing; puppet.js puts it on the head bone */
    _hohoTick: hohoTick,
    _inSeason: inSeason
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})(window, document);
