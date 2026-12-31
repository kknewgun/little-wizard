// 魔法特效：發光粒子、魔法陣、火球、護盾、煙火、飄浮光柱、風之絲帶。
// 座標都是螢幕 CSS 像素；顏色用 'r,g,b' 字串。

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const clamp01 = v => Math.max(0, Math.min(1, v));
const easeOut = k => 1 - (1 - k) ** 3;
const easeIn = k => k * k * k;
const easeBack = k => { const c = 1.70158; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };

function hsl(h, s, l) {             // → 'r,g,b'
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return `${f(0)},${f(8)},${f(4)}`;
}

const FIRE = ['255,244,170', '255,205,80', '255,150,40', '255,90,20', '255,45,10'];
const CYAN = '110,225,255', ICE = '200,245,255', GOLD = '255,215,110', VIOLET = '190,130,255', PINK = '255,140,225', MINT = '190,255,225';
const MAGIC = [GOLD, PINK, CYAN, VIOLET, '255,255,255'];

export function makeFx(ctx, env) {   // env: { W(), H(), tone(), whoosh(), shake(px) }
  const P = [], E = [], sprites = new Map();
  let flashA = 0, flashC = '255,255,255';
  // 交給 WebGL 圖層畫的發光體；沒有 WebGL 時回傳 false，改用 2D 畫法
  const emit = (type, x, y, r, a, k, c) => env.emit ? env.emit(type, x, y, r, a, k, c) : false;

  function sprite(kind, c) {
    const key = kind + c;
    let s = sprites.get(key);
    if (s) return s;
    s = document.createElement('canvas'); s.width = s.height = 64;
    const g = s.getContext('2d');
    if (kind === 'g') {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.16, `rgba(${c},.95)`);
      gr.addColorStop(0.42, `rgba(${c},.32)`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    } else {                          // 四芒星
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 20);
      gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.3, `rgba(${c},.5)`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      g.translate(32, 32);
      for (const [len, w, a] of [[31, 4.5, 1], [15, 3, 0.75]]) {
        g.fillStyle = `rgba(255,255,255,${a})`;
        for (let i = 0; i < 4; i++) {
          g.beginPath(); g.moveTo(0, -len); g.quadraticCurveTo(w * 0.35, -w * 0.35, w, 0); g.lineTo(-w, 0); g.quadraticCurveTo(-w * 0.35, -w * 0.35, 0, -len); g.fill();
          g.rotate(TAU / 4);
        }
        g.rotate(TAU / 8);
      }
    }
    sprites.set(key, s);
    return s;
  }

  // t: 'g' 光點 / 's' 星芒 / 'e' 表情符號 / 'l' 葉子花瓣
  function spawn(o) {
    if (P.length > 450) return;
    P.push(Object.assign({ t: 'g', x: 0, y: 0, vx: 0, vy: 0, grav: 0, drag: 1, life: 1, size: 6, c: GOLD, rot: rnd(0, TAU), vr: 0,
      fade: 2, alpha: 1, tw: 0, ph: rnd(0, TAU), streak: 0, shrink: 1, delay: 0, sway: 0 }, o, { max: o.life || 1 }));
  }
  function burst(x, y, n, speed, colors = MAGIC, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), v = rnd(speed * 0.15, speed);
      spawn(Object.assign({ t: Math.random() < 0.35 ? 's' : 'g', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.93, grav: 60,
        life: rnd(0.5, 1.1), size: rnd(4, 11), c: pick(colors), vr: rnd(-4, 4) }, o));
    }
  }
  function ring(x, y, r0, r1, dur, c, lw = 8) {
    E.push({ dur, draw(t) {
      const k = t / dur, r = r0 + (r1 - r0) * easeOut(k), a = (1 - k) ** 1.5;
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(${c},${a * 0.3})`; ctx.lineWidth = lw * 3 * (1 - k) + 2; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = lw * (1 - k) + 1; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    } });
  }
  function orb(x, y, r, c, a = 1) {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
    ctx.drawImage(sprite('g', c), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  // 魔法陣
  function rune(x, y, r, rot, a, c, sy = 1) {
    if (a <= 0.01) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, sy); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
    const circ = rr => { ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke(); };
    for (const [lw, al] of [[Math.min(14, r * 0.05), a * 0.16], [Math.max(1.5, Math.min(3.5, r * 0.014)), a]]) {
      ctx.lineWidth = lw; ctx.strokeStyle = `rgba(${c},${al})`;
      circ(r); circ(r * 0.87); circ(r * 0.46);
      ctx.save(); ctx.rotate(rot);
      ctx.beginPath();
      for (let i = 0; i < 36; i++) { const an = i * TAU / 36, r1 = i % 3 ? 0.92 : 0.89; ctx.moveTo(Math.cos(an) * r * r1, Math.sin(an) * r * r1); ctx.lineTo(Math.cos(an) * r * 0.98, Math.sin(an) * r * 0.98); }
      ctx.stroke();
      for (let tri = 0; tri < 2; tri++) {
        ctx.beginPath();
        for (let j = 0; j <= 3; j++) { const an = j * TAU / 3 + tri * Math.PI / 3; ctx[j ? 'lineTo' : 'moveTo'](Math.cos(an) * r * 0.87, Math.sin(an) * r * 0.87); }
        ctx.stroke();
      }
      ctx.restore();
      ctx.save(); ctx.rotate(-rot * 1.6);
      for (let i = 0; i < 6; i++) { const an = i * TAU / 6; ctx.beginPath(); ctx.arc(Math.cos(an) * r * 0.665, Math.sin(an) * r * 0.665, r * 0.065, 0, TAU); ctx.stroke(); }
      ctx.restore();
    }
    ctx.restore(); ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- 🔥 火球術 ----------
  function fire(c, r, tgt) {
    const W = env.W(), H = env.H();
    r = Math.max(80, Math.min(r, 230));
    const target = tgt || { x: c.x + (W / 2 - c.x) * 0.4, y: Math.max(H * 0.2, c.y - H * 0.38) };
    let boom = false;
    env.whoosh(0.7, 150, 900, 0.22); env.tone(90, 0.7, 'sawtooth', 0.07, 0, 240);
    E.push({ dur: 2.4, draw(t, dt, now) {
      rune(c.x, c.y, r * (1 + 0.04 * Math.sin(now / 90)), t * 2.6, clamp01(t / 0.15) * clamp01((1.5 - t) / 0.5), FIRE[2]);
      if (t < 0.6) {                                  // 火焰沿著圈圈往中心捲
        for (let i = 0; i < 3; i++) {
          const a = rnd(0, TAU), sp = r / 0.42;
          spawn({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, vx: -Math.cos(a) * sp - Math.sin(a) * sp * 0.8, vy: -Math.sin(a) * sp + Math.cos(a) * sp * 0.8,
            life: 0.42, size: rnd(8, 20), c: pick(FIRE), fade: 3, streak: 0.03 });
        }
      }
      if (t < 1.15) {                                 // 火球：先長大，再飛出去
        const fly = clamp01((t - 0.6) / 0.55), e = easeIn(fly);
        const x = c.x + (target.x - c.x) * e, y = c.y + (target.y - c.y) * e;
        const br = r * 0.5 * easeOut(clamp01(t / 0.6)) * (1 + 0.08 * Math.sin(now / 35));
        if (!emit(1, x, y, br * 1.45 + 6, clamp01(t / 0.25), 0, FIRE[2])) { orb(x, y, br * 3.2, FIRE[4], 0.55); orb(x, y, br * 2.1, FIRE[2], 0.9); orb(x, y, br * 1.25, FIRE[0], 1); }
        for (let i = 0; i < 2; i++) spawn({ x: x + rnd(-br, br) * 0.5, y: y + rnd(-br, br) * 0.5, vx: rnd(-50, 50), vy: rnd(-120, 30), grav: -160,
          life: rnd(0.35, 0.8), size: rnd(br * 0.3, br * 0.8), c: pick(FIRE), fade: 2.5 });
      } else if (!boom) {                             // 爆炸
        boom = true;
        const x = target.x, y = target.y;
        flashA = 0.3; flashC = '255,190,90'; env.shake(8);
        ring(x, y, r * 0.3, r * 3.0, 0.7, FIRE[1], 8);
        for (let i = 0; i < 60; i++) {
          const a = rnd(0, TAU), v = rnd(80, 680);
          spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.93, grav: 240, life: rnd(0.8, 1.9), size: rnd(5, 14), c: pick(FIRE), streak: 0.04, tw: 0.03 });
        }
        for (let i = 0; i < 8; i++) {
          const a = rnd(0, TAU), v = rnd(60, 420);
          spawn({ t: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.94, grav: 80, life: rnd(0.9, 1.7), size: rnd(10, 26), c: pick(FIRE), vr: rnd(-5, 5) });
        }
        for (let i = 0; i < 10; i++) spawn({ x: x + rnd(-r, r) * 1.6, y: y + rnd(-r, r) * 1.2, vx: rnd(-30, 30), vy: rnd(-90, -20), life: rnd(1.6, 2.8), size: rnd(3, 7),
          c: pick(FIRE), tw: 0.02, delay: rnd(0.2, 0.7) });
        env.whoosh(0.9, 1600, 120, 0.4); env.tone(140, 0.9, 'sawtooth', 0.14, 0, 38); env.tone(70, 1.1, 'sine', 0.2, 0, 30);
      }
      if (boom) {
        const k = clamp01((t - 1.15) / 1.0);
        if (!emit(2, target.x, target.y, r * (0.4 + 3.1 * easeOut(k)), (1 - k) ** 1.3, k, FIRE[2])) { const k2 = clamp01((t - 1.15) / 0.5); orb(target.x, target.y, r * (1.5 + k2 * 3), FIRE[1], (1 - k2) * 0.9); }
      }
    } });
  }

  // 凝在指尖的小火球（每一幀呼叫）
  function fireHold(x, y, r, now) {
    const rr = r * (1 + 0.07 * Math.sin(now / 40));
    if (!emit(1, x, y, rr * 1.45 + 4, 1, 0, FIRE[2])) { orb(x, y, rr * 3, FIRE[4], 0.5); orb(x, y, rr * 2, FIRE[2], 0.9); orb(x, y, rr * 1.2, FIRE[0], 1); }
    if (Math.random() < 0.35) spawn({ x: x + rnd(-rr, rr) * 0.5, y: y - rr * 0.3, vx: rnd(-25, 25), vy: rnd(-90, -30), grav: -120, life: rnd(0.3, 0.6), size: rnd(rr * 0.25, rr * 0.6), c: pick(FIRE), fade: 2.5 });
  }
  // 火球凝聚的那一下
  function fireForm(x, y, r) {
    env.whoosh(0.5, 200, 1200, 0.2); env.tone(110, 0.5, 'sawtooth', 0.06, 0, 300);
    for (let i = 0; i < 14; i++) { const a = rnd(0, TAU), d = r * rnd(2.5, 4); spawn({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d * 3, vy: -Math.sin(a) * d * 3, life: 0.33, size: rnd(5, 11), c: pick(FIRE), fade: 3, streak: 0.03 }); }
  }
  // 把火球丟出去：飛到目標後爆炸
  function fireThrow(from, r, target, boomR = 170) {
    const W = env.W(), H = env.H();
    const tg = target || { x: from.x + (W / 2 - from.x) * 0.5, y: Math.max(H * 0.16, from.y - H * 0.45) };
    let done = false;
    env.whoosh(0.5, 500, 2400, 0.25);
    E.push({ dur: 0.5, draw(t, dt, now) {
      const k = clamp01(t / 0.44), e = k * k, x = from.x + (tg.x - from.x) * e, y = from.y + (tg.y - from.y) * e, rr = r * (1 + 0.6 * k);
      if (k >= 1) { if (!done) { done = true; explosion(tg.x, tg.y, boomR); } return; }
      if (!emit(1, x, y, rr * 1.45 + 4, 1, 0, FIRE[2])) { orb(x, y, rr * 3, FIRE[4], 0.5); orb(x, y, rr * 2, FIRE[2], 0.9); orb(x, y, rr * 1.2, FIRE[0], 1); }
      for (let i = 0; i < 2; i++) spawn({ x: x + rnd(-rr, rr) * 0.5, y: y + rnd(-rr, rr) * 0.5, vx: rnd(-40, 40), vy: rnd(-60, 40), grav: -120, life: rnd(0.3, 0.7), size: rnd(rr * 0.3, rr * 0.8), c: pick(FIRE), fade: 2.5 });
    } });
  }
  // 爆炸：火團往外炸開、衝擊波、火星
  function explosion(x, y, r = 200) {
    flashA = Math.max(flashA, 0.28); flashC = '255,190,90'; env.shake(Math.min(12, r / 22));
    for (let i = 0; i < 46; i++) { const a = rnd(0, TAU), v = rnd(0.4, 3.2) * r;
      spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.92, grav: 240, life: rnd(0.7, 1.6), size: rnd(4, 12), c: pick(FIRE), streak: 0.04, tw: 0.03 }); }
    for (let i = 0; i < 6; i++) { const a = rnd(0, TAU), v = rnd(0.3, 2) * r;
      spawn({ t: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.94, grav: 80, life: rnd(0.8, 1.5), size: rnd(10, 24), c: pick(FIRE), vr: rnd(-5, 5) }); }
    env.whoosh(0.9, 1600, 120, 0.4); env.tone(140, 0.9, 'sawtooth', 0.14, 0, 38); env.tone(70, 1.1, 'sine', 0.2, 0, 30);
    E.push({ dur: 1.0, draw(t) {
      const k = clamp01(t / 1.0);
      if (!emit(2, x, y, r * (0.14 + 0.9 * easeOut(k)), (1 - k) ** 1.3, k, FIRE[2])) { const k2 = clamp01(t / 0.5); orb(x, y, r * (0.5 + k2), FIRE[1], (1 - k2) * 0.9); }
    } });
  }

  // ---------- 魔法世界裡的手：鏡頭畫面不顯示，用 21 個關節點畫一雙發光的手 ----------
  const FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]], FW = [0.33, 0.28, 0.29, 0.26, 0.22];
  // v49：整隻手先畫成「一個」形狀（掌心＋指蹼＋由粗到細的手指，全部不透明疊在一起），再一次上色、加光暈。
  // 以前手掌、每根手指各畫一次半透明，疊到的地方有接縫，加上中間亮線和指尖亮點，看起來像手掌插五根棒子
  const hcv = document.createElement('canvas'), hcx = hcv.getContext('2d');
  const ecv = document.createElement('canvas'), ecx = ecv.getContext('2d');
  function magicHand(p, hs, now, col = '150,205,255', glow = '90,150,255') {
    const pulse = 0.9 + 0.1 * Math.sin(now / 260), dpr = ctx.getTransform().a || 1, pad = hs * 0.6;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of p) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    const bw = Math.ceil((x1 - x0) * dpr), bh = Math.ceil((y1 - y0) * dpr); if (bw < 4 || bh < 4 || bw > 4000 || bh > 4000) return;
    if (hcv.width < bw || hcv.height < bh) { hcv.width = Math.max(bw, hcv.width); hcv.height = Math.max(bh, hcv.height); }
    const o = hcx, Q = p.map(q => ({ x: (q.x - x0) * dpr, y: (q.y - y0) * dpr })), u = hs * dpr;
    const mix = (a, b, k) => ({ x: Q[a].x + (Q[b].x - Q[a].x) * k, y: Q[a].y + (Q[b].y - Q[a].y) * k });
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1; o.clearRect(0, 0, bw, bh);
    o.lineCap = o.lineJoin = 'round';
    const c = { x: (Q[0].x + Q[9].x) / 2, y: (Q[0].y + Q[9].y) / 2 };
    // 整隻手的形狀。f：縮小比例（裡面那層用小一點的，剩下的邊就是一圈亮邊）
    const FW0 = [0.3, 0.24, 0.25, 0.23, 0.2];
    const shape = f => {
      const sh = q => ({ x: c.x + (q.x - c.x) * (0.6 + 0.4 * f), y: c.y + (q.y - c.y) * (0.6 + 0.4 * f) });
      // 掌心＋指蹼：手指根往上一點點才收口，手指跟手掌連成一片
      const web = [Q[0], Q[1], mix(2, 3, 0.15), Q[2], mix(5, 6, 0.3), mix(9, 10, 0.3), mix(13, 14, 0.3), mix(17, 18, 0.3), Q[17]].map(q => f < 1 ? sh(q) : q);
      o.beginPath(); web.forEach((q, k) => k ? o.lineTo(q.x, q.y) : o.moveTo(q.x, q.y)); o.closePath(); o.fill(); o.lineWidth = u * 0.2 * f; o.stroke();
      // 手指：每一節由粗到細，圓頭接起來就是一根完整的手指
      FINGERS.forEach((fg, fi) => { const ch = fi ? fg : [1, 2, 3, 4];
        for (let k = 0; k < 3; k++) { o.lineWidth = u * FW0[fi] * (1 - k * 0.14) * f; o.beginPath(); o.moveTo(Q[ch[k]].x, Q[ch[k]].y); o.lineTo(Q[ch[k + 1]].x, Q[ch[k + 1]].y); o.stroke(); } });
    };
    o.fillStyle = o.strokeStyle = '#fff'; shape(1);
    // 往內縮一圈的整隻手（把形狀往 8 個方向各挪一點取交集）：用來挖淡裡面，只留外圈一條亮邊，裡面不會有任何線
    if (ecv.width < bw || ecv.height < bh) { ecv.width = Math.max(bw, ecv.width); ecv.height = Math.max(bh, ecv.height); }
    const e = ecx, r = Math.max(2, u * 0.07);
    e.setTransform(1, 0, 0, 1, 0, 0); e.globalCompositeOperation = 'source-over'; e.clearRect(0, 0, ecv.width, ecv.height); e.drawImage(hcv, 0, 0);
    e.globalCompositeOperation = 'destination-in';
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; e.drawImage(hcv, Math.cos(a) * r, Math.sin(a) * r); }
    o.globalCompositeOperation = 'source-in';
    const gr = o.createRadialGradient(c.x, c.y, u * 0.1, c.x, c.y, u * 2.4);
    gr.addColorStop(0, 'rgba(240,250,255,1)'); gr.addColorStop(0.5, `rgba(${col},1)`); gr.addColorStop(1, `rgba(${glow},1)`);
    o.fillStyle = gr; o.fillRect(0, 0, bw, bh);
    // 裡面挖淡：中間半透明、邊緣亮，像光做成的手
    o.globalCompositeOperation = 'destination-out'; o.globalAlpha = 0.6; o.drawImage(ecv, 0, 0); o.globalAlpha = 1;
    o.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.globalAlpha = 0.95; ctx.shadowColor = `rgba(${glow},${pulse})`; ctx.shadowBlur = hs * 0.5 * dpr;
    ctx.drawImage(hcv, 0, 0, bw, bh, x0, y0, bw / dpr, bh / dpr);
    ctx.restore();
  }

  // ---------- 流星雨（畫五芒星召喚；素材圖是透明底，直接疊在畫面上）----------
  const loadImg = n => { const i = new Image(); i.src = new URL(`./fx_${n}.webp?v=1`, import.meta.url).href; return i; };
  const IMG = { meteor: loadImg('meteor'), pentagram: loadImg('pentagram'), bolt: loadImg('bolt'), zap: loadImg('zap'), hammer: loadImg('hammer'), heart: loadImg('heart'), kiball: loadImg('kiball'), frost: loadImg('frost'), icicle: loadImg('icicle') };
  const ready = i => i.complete && i.naturalWidth > 0;
  // ---------- 魔法世界的手（v47：卡通小朋友右手手背圖，取代發光手）----------
  // fx_hands.webp 一排 5 格（384×384）：張開、握拳、伸食指、比愛心、放鬆。HAND：每格裡手腕(wx,wy)、中指根(ky，跟手腕同一直線)的位置（格子的比例）
  const HAND_IMG = loadImg('hands'), HAND_ORDER = ['open', 'fist', 'point', 'love', 'relax'];
  const HAND = { open: [0.51, 0.586, 0.286], fist: [0.55, 0.65, 0.13], point: [0.49, 0.69, 0.35], love: [0.54, 0.65, 0.29], relax: [0.5, 0.63, 0.29] };   // 看圖量的
  // p：21 個點（螢幕座標），kind：上面五種之一。回傳 false＝圖還沒好（呼叫的人改畫發光手）
  function handSprite(p, kind, al = 1) {
    if (!ready(HAND_IMG)) return false;
    const i = Math.max(0, HAND_ORDER.indexOf(kind)), [wx, wy, ky] = HAND[HAND_ORDER[i]], C = HAND_IMG.naturalHeight;
    const dx = p[9].x - p[0].x, dy = p[9].y - p[0].y, L = Math.hypot(dx, dy); if (L < 2) return false;
    const ux = dx / L, uy = dy / L, side = (p[5].x - p[17].x) * -uy + (p[5].y - p[17].y) * ux;   // 食指在手的哪一邊：圖是右手手背，食指在左（<0）；另一邊就左右翻
    const s = L / ((wy - ky) * C);
    ctx.save(); ctx.globalAlpha = al; ctx.translate(p[0].x, p[0].y); ctx.rotate(Math.atan2(dx, -dy)); if (side > 0) ctx.scale(-1, 1); ctx.scale(s, s);
    ctx.drawImage(HAND_IMG, i * C, 0, C, C, -wx * C, -wy * C, C, C);
    ctx.restore(); return true;
  }
  const STAR = '170,215,255';
  // 畫星星時跟著手指的光線
  function starTrail(pts, prog) {
    if (pts.length < 2) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = `rgba(${STAR},${0.22 + 0.2 * prog})`; ctx.lineWidth = 16; ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.75 + 0.25 * prog})`; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
  }
  // 五芒星法陣亮起來，流星一顆一顆從天上砸下來。targets：要砸的位置（沒有就隨機）；回傳每顆落地的時間（秒）
  function meteors(c, r, targets) {
    const W = env.W(), H = env.H(), u = Math.min(W, H);
    c = c || { x: W / 2, y: H * 0.4 }; r = Math.max(u * 0.17, Math.min(u * 0.3, r || 0));
    const lean = (c.x < W / 2 ? 1 : -1) * rnd(0.32, 0.5);            // 整場流星往同一邊斜
    const tg = (targets || []).map(p => ({ x: p.x, y: p.y, hit: true }));
    while (tg.length < 9) tg.push({ x: rnd(0.1, 0.9) * W, y: rnd(0.38, 0.86) * H });
    const FLY = 0.5, ms = tg.map((p, i) => ({ p, t0: 0.55 + i * 0.17, len: u * rnd(0.5, 0.72), done: false }));
    const total = ms[ms.length - 1].t0 + FLY + 0.9;
    flashA = Math.max(flashA, 0.18); flashC = STAR;
    [523, 659, 784, 1047].forEach((f, i) => env.tone(f, 0.5, 'triangle', 0.09, i * 0.09));
    ring(c.x, c.y, r * 0.3, r * 1.3, 0.6, STAR, 6);
    E.push({ dur: total, draw(t, dt, now) {
      // 法陣
      const a = clamp01(t / 0.3) * clamp01((total - t) / 0.7), rr = r * (0.7 + 0.3 * easeOut(clamp01(t / 0.4)));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(c.x, c.y); ctx.rotate(t * 0.35);
      if (ready(IMG.pentagram)) { ctx.globalAlpha = a; ctx.drawImage(IMG.pentagram, -rr * 1.25, -rr * 1.25, rr * 2.5, rr * 2.5); }
      else {
        ctx.beginPath(); for (let k = 0; k <= 5; k++) { const an = -Math.PI / 2 + k * TAU * 0.4; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
        ctx.strokeStyle = `rgba(${STAR},${a})`; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, rr * 1.08, 0, TAU); ctx.stroke();
      }
      ctx.restore();
      emit(4, c.x, c.y, rr * 1.4, a * 0.3, 0, STAR);
      // 流星
      let lights = 0;
      for (const m of ms) {
        const k = (t - m.t0) / FLY;
        if (k < 0) continue;
        if (k >= 1) {
          if (!m.done) { m.done = true; impact(m.p.x, m.p.y, m.p.hit ? 1 : 0.7); }
          continue;
        }
        const e = k * k * 0.6 + k * 0.4, dy = m.p.y + H * 0.25, x = m.p.x - lean * dy * (1 - e), y = m.p.y - dy * (1 - e);
        if (k < 0.08 && !m.snd) { m.snd = true; env.whoosh(0.45, 2200, 500, 0.12); }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.rotate(Math.atan2(dy, lean * dy) - Math.PI / 2);
        if (ready(IMG.meteor)) ctx.drawImage(IMG.meteor, -m.len / 2, -m.len * 0.84, m.len, m.len);   // 圖裡流星頭在 (0.5, 0.84)
        else { const g = ctx.createLinearGradient(0, 0, 0, -m.len * 0.7); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(1, 'rgba(255,120,30,0)');
          ctx.strokeStyle = g; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -m.len * 0.7); ctx.stroke(); }
        ctx.restore();
        if (lights++ < 3) emit(4, x, y, m.len * 0.4, 0.55, 0, FIRE[2]);
      }
    } });
    return ms.map(m => m.t0 + FLY);
  }
  // 單獨一顆流星（給流星雨期間才走進來的怪）。回傳幾秒後打到
  function meteorAt(p) {
    const H = env.H(), u = Math.min(env.W(), H), FLY = 0.42, lean = rnd(-0.4, 0.4), len = u * rnd(0.45, 0.6), dy = p.y + H * 0.2; let done = false;
    env.whoosh(0.4, 2200, 500, 0.12);
    E.push({ dur: FLY + 0.1, draw(t) {
      const k = t / FLY; if (k >= 1) { if (!done) { done = true; impact(p.x, p.y, 1); } return; }
      const e = k * k * 0.6 + k * 0.4, x = p.x - lean * dy * (1 - e), y = p.y - dy * (1 - e);
      if (ready(IMG.meteor)) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.rotate(Math.atan2(dy, lean * dy) - Math.PI / 2); ctx.drawImage(IMG.meteor, -len / 2, -len * 0.84, len, len); ctx.restore(); }
      emit(4, x, y, len * 0.4, 0.55, 0, FIRE[2]);
    } });
    return FLY;
  }
  // 流星落地：比爆炸術小的火花，免得一次十顆太亂
  function impact(x, y, s = 1) {
    env.shake(4 * s); flashA = Math.max(flashA, 0.1); flashC = '255,190,90';
    ring(x, y, 8, 95 * s, 0.4, FIRE[1], 6);
    for (let i = 0; i < 12; i++) { const a = rnd(0, TAU), v = rnd(60, 380) * s;
      spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, drag: 0.92, grav: 300, life: rnd(0.4, 0.9), size: rnd(3, 9), c: pick(FIRE), streak: 0.04 }); }
    env.tone(110, 0.35, 'sine', 0.13, 0, 45);
    E.push({ dur: 0.45, draw(t) { const k = t / 0.45; if (!emit(2, x, y, 120 * s * (0.2 + 0.8 * easeOut(k)), (1 - k) ** 1.5, k, FIRE[2])) orb(x, y, 90 * s * (0.5 + k), FIRE[1], (1 - k) * 0.8); } });
  }

  // ---------- 雷電（落雷、連鎖閃電）----------
  const BOLT = '170,200,255';
  // 從 a 到 b 的一道閃電。有素材圖就把圖拉長轉向貼上去，再疊一條細的折線確保兩頭接得上
  function boltLine(a, b, w, al, seed) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.max(1, Math.hypot(dx, dy));
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(dy, dx) - Math.PI / 2);
    if (ready(IMG.bolt)) { ctx.globalAlpha = al; if (seed & 1) ctx.scale(-1, 1); ctx.drawImage(IMG.bolt, -w / 2, 0, w, d); if (seed & 1) ctx.scale(-1, 1); }
    // 折線（每次 seed 不同，形狀就不同，看起來在閃）
    let r = seed * 9301 + 49297; const rn = () => ((r = (r * 9301 + 49297) % 233280) / 233280 - 0.5);
    const n = Math.max(4, Math.round(d / 45)), jag = Math.min(34, d * 0.1);
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (let i = 1; i < n; i++) ctx.lineTo(rn() * 2 * jag, d * i / n);
    ctx.lineTo(0, d); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = 1;
    ctx.strokeStyle = `rgba(${BOLT},${0.35 * al})`; ctx.lineWidth = 12; ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.9 * al})`; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  function zapAt(x, y, r, al, rot) {
    if (!ready(IMG.zap)) { orb(x, y, r, BOLT, al); return; }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al; ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(IMG.zap, -r, -r, r * 2, r * 2); ctx.restore();
  }
  function sparks(x, y, n, v) {
    for (let i = 0; i < n; i++) { const a = rnd(0, TAU), s = rnd(0.3, 1) * v;
      spawn({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 0.9, grav: 200, life: rnd(0.25, 0.6), size: rnd(2, 6), c: pick(['255,255,255', BOLT, '120,160,255']), streak: 0.05 }); }
  }
  // 落雷：一道大雷從天上劈到 target，閃兩下
  function thunder(tg) {
    const W = env.W(), H = env.H();
    tg = tg || { x: W / 2, y: H * 0.7 };
    const top = { x: tg.x + rnd(-0.12, 0.12) * W, y: -30 }, w = Math.max(220, H * 0.42), rot = rnd(0, TAU);
    flashA = Math.max(flashA, 0.55); flashC = '215,230,255'; env.shake(15);
    env.whoosh(0.25, 6000, 900, 0.5); env.whoosh(1.5, 900, 60, 0.45, 0.05); env.tone(55, 1.4, 'sawtooth', 0.2, 0.03, 28); env.tone(2200, 0.08, 'square', 0.08);
    sparks(tg.x, tg.y, 30, 620); ring(tg.x, tg.y, 10, 220, 0.45, BOLT, 8);
    E.push({ dur: 0.75, draw(t) {
      // 0～0.18 秒第一下、0.26～0.5 秒第二下，之後留一點殘光
      const on = t < 0.18 ? 1 : t < 0.26 ? 0.15 : t < 0.5 ? 0.85 : Math.max(0, 1 - (t - 0.5) / 0.25) * 0.4;
      const seed = Math.floor(t / 0.05);
      boltLine(top, tg, w, on, seed);
      if (t > 0.26 && t < 0.5) boltLine({ x: top.x + w * 0.2, y: -30 }, tg, w * 0.7, on * 0.7, seed + 7);
      zapAt(tg.x, tg.y, 150 + 70 * easeOut(clamp01(t / 0.5)), on, rot + t * 2);
      emit(4, tg.x, tg.y, 340, on * 0.9, 0, BOLT); emit(4, (top.x + tg.x) / 2, tg.y * 0.45, 300, on * 0.5, 0, BOLT);
    } });
  }
  // 連鎖閃電：從 from 射出，一個點跳一個點。回傳每一跳打到的時間（秒）
  function chain(from, pts) {
    const W = env.W(), H = env.H();
    from = from || { x: W / 2, y: H * 0.7 };
    if (!pts || !pts.length) {                        // 沒有目標：往前面亂跳四下
      pts = []; let x = from.x, y = from.y;
      for (let i = 0; i < 4; i++) { x = Math.max(W * 0.1, Math.min(W * 0.9, x + rnd(-0.28, 0.28) * W)); y = Math.max(H * 0.12, y - rnd(0.1, 0.22) * H); pts.push({ x, y }); }
    }
    const nodes = [from, ...pts], STEP = 0.11, LIVE = 0.4, rots = pts.map(() => rnd(0, TAU)), hitDone = pts.map(() => false);
    env.whoosh(0.3, 5000, 1500, 0.3);
    E.push({ dur: STEP * pts.length + LIVE + 0.1, draw(t) {
      const seed = Math.floor(t / 0.045);
      for (let i = 0; i < pts.length; i++) {
        const k = (t - i * STEP) / LIVE;
        if (k < 0 || k >= 1) continue;
        if (!hitDone[i]) { hitDone[i] = true; sparks(pts[i].x, pts[i].y, 10, 380); env.tone(1400 + i * 180, 0.09, 'square', 0.06); env.shake(3); flashA = Math.max(flashA, 0.12); flashC = '215,230,255'; }
        const al = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5, a = nodes[i], b = nodes[i + 1], d = Math.hypot(b.x - a.x, b.y - a.y);
        boltLine(a, b, Math.max(70, Math.min(170, d * 0.4)), al, seed + i * 3);
        zapAt(b.x, b.y, 70, al, rots[i] + t * 3);
        if (i < 3) emit(4, b.x, b.y, 200, al * 0.7, 0, BOLT);
      }
    } });
    return pts.map((p, i) => i * STEP + 0.05);
  }

  // ---------- 🔨 雷神槌 ----------
  // 圖：槌頭在上、握把在下。以握把中段為中心畫（h＝整支槌子多高、rot＝0 是直立）
  function hammerImg(x, y, h, rot, al = 1) {
    ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y); ctx.rotate(rot);
    if (ready(IMG.hammer)) { const w = h * IMG.hammer.naturalWidth / IMG.hammer.naturalHeight; ctx.drawImage(IMG.hammer, -w / 2, -h * 0.7, w, h); }
    else { ctx.fillStyle = '#7a4a2a'; ctx.fillRect(-h * 0.05, -h * 0.4, h * 0.1, h * 0.7); ctx.fillStyle = '#b9c0cc'; ctx.fillRect(-h * 0.27, -h * 0.7, h * 0.54, h * 0.32); }
    ctx.restore();
  }
  // 拿在手上（每一幀呼叫）。k：0→1 出現的進度
  function hammerHold(x, y, hs, rot, k, now) {
    const h = hs * 2.7 * (0.4 + 0.6 * easeBack(clamp01(k))), hx = x + Math.sin(rot) * h * 0.52, hy = y - Math.cos(rot) * h * 0.52;
    orb(hx, hy, h * 0.62, BOLT, 0.55 + 0.15 * Math.sin(now / 90)); emit(4, hx, hy, h * 0.7, 0.45, 0, BOLT);
    if (k < 1) { orb(hx, hy, h * 0.9 * (1.2 - k), '255,255,255', 1 - k); if (k < 0.15) sparks(hx, hy, 5, 420); }
    hammerImg(x, y, h, rot, clamp01(k * 3));
    const s = Math.floor(now / 70);                   // 槌頭上跳動的小電光
    if (s % 3) { const a = s * 2.4, r = h * 0.3; boltLine({ x: hx + Math.cos(a) * r, y: hy + Math.sin(a) * r * 0.6 }, { x: hx + Math.cos(a + 2.2) * r * 1.2, y: hy + Math.sin(a + 2.2) * r * 0.8 }, h * 0.16, 0.8, s); }
  }
  // 槌子從手上砸向 tg，砸到的那一刻落雷。回傳打到的時間（秒）
  const SMASH = 0.24, SLAM = 0.2;
  function hammerStrike(from, tg, hs = 80) {
    const W = env.W(), H = env.H();
    from = from || { x: W / 2, y: H * 0.5 }; tg = tg || { x: from.x, y: H * 0.8 };
    const h0 = Math.max(150, hs * 2.7), dir = from.x < W / 2 ? 1 : -1, up = { x: tg.x - dir * h0 * 0.35, y: Math.min(from.y, tg.y) - h0 * 1.1 };
    let hit = false;
    env.whoosh(SMASH + 0.05, 400, 3000, 0.35);
    E.push({ dur: SMASH + 0.75, draw(t) {
      const k = clamp01(t / SMASH), e = k * k;
      const px = kk => { const u = 1 - kk; return { x: u * u * from.x + 2 * u * kk * up.x + kk * kk * tg.x, y: u * u * from.y + 2 * u * kk * up.y + kk * kk * (tg.y - h0 * 0.45) }; };
      if (k < 1) {
        for (let i = 3; i >= 0; i--) { const kk = Math.max(0, e - i * 0.09), p = px(kk); hammerImg(p.x, p.y, h0 * (1 + 0.25 * kk), dir * Math.PI * kk, i ? 0.16 * (4 - i) : 1); }
        const p = px(e); emit(4, p.x, p.y, h0, 0.6, 0, BOLT);
      } else {
        if (!hit) { hit = true; thunder(tg); }
        const p = px(1); hammerImg(p.x, p.y + rnd(-2, 2), h0 * 1.25, dir * Math.PI, clamp01((SMASH + 0.75 - t) / 0.3));   // 槌頭朝下砸在地上，慢慢淡掉
      }
    } });
    return SMASH + 0.1;
  }
  // 雷神槌從遠方天空轉著飛過來（每一幀呼叫）。to：手掌，k：0→1 飛行進度
  function hammerFly(to, hs, k, now) {
    const W = env.W(), H = env.H(), side = to.x < W / 2 ? -1 : 1, h1 = hs * 2.7;
    const from = { x: W * 0.5 + side * W * 0.3, y: H * 0.06 }, ctl = { x: (from.x + to.x) / 2 + side * W * 0.12, y: Math.min(from.y, to.y) - H * 0.05 };
    const at = kk => { const u = 1 - kk; return { x: u * u * from.x + 2 * u * kk * ctl.x + kk * kk * to.x, y: u * u * from.y + 2 * u * kk * ctl.y + kk * kk * (to.y - h1 * 0.25) }; };
    const e = clamp01(k) ** 1.6;                        // 越飛越快
    for (let i = 4; i >= 0; i--) {                    // 後面拖著幾個殘影
      const kk = Math.max(0, e - i * 0.07), p = at(kk), h = h1 * (0.18 + 0.82 * kk);
      if (!i) { orb(p.x, p.y, h * 0.8, BOLT, 0.7); emit(4, p.x, p.y, h, 0.5, 0, BOLT); }
      hammerImg(p.x, p.y, h, side * (1 - kk) * TAU * 2.5, i ? 0.12 * (5 - i) : 1);
    }
    if (Math.random() < 0.5) { const p = at(e); spawn({ x: p.x + rnd(-10, 10), y: p.y + rnd(-10, 10), vx: rnd(-40, 40), vy: rnd(-40, 40), life: rnd(0.2, 0.4), size: rnd(2, 5), c: pick([BOLT, '255,255,255']), streak: 0.03, fade: 3 }); }
    if (k >= 0.93 && !hammerFly.landed) { hammerFly.landed = true; sparks(to.x, to.y - h1 * 0.3, 14, 380); env.tone(880, 0.12, 'triangle', 0.08); env.tone(1320, 0.16, 'triangle', 0.06, 0.05); }
    if (k < 0.2) hammerFly.landed = false;
  }
  // 槌子停在張開的手上方，等小魔法師握拳抓住（每一幀呼叫）
  function hammerHover(x, y, hs, now) {
    const h = hs * 2.7, bob = Math.sin(now / 160) * hs * 0.08, cy = y - h * 0.3 + bob, hy = cy - h * 0.45;
    orb(x, hy, h * 0.65, BOLT, 0.55 + 0.2 * Math.sin(now / 100)); emit(4, x, hy, h * 0.7, 0.5, 0, BOLT);
    hammerImg(x, cy, h, 0.12 * Math.sin(now / 300));
    const s = Math.floor(now / 70);
    if (s % 2) { const a = s * 2.4, r = h * 0.32; boltLine({ x: x + Math.cos(a) * r, y: hy + Math.sin(a) * r * 0.6 }, { x: x + Math.cos(a + 2.2) * r * 1.2, y: hy + Math.sin(a + 2.2) * r * 0.8 }, h * 0.16, 0.8, s); }
    ctx.save(); ctx.font = `bold ${Math.round(Math.max(18, hs * 0.42))}px sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(20,10,50,.85)'; ctx.fillStyle = '#fff'; const ty = hy - h * 0.55 + Math.sin(now / 120) * 3;
    ctx.strokeText('✊ 握拳抓住！', x, ty); ctx.fillText('✊ 握拳抓住！', x, ty); ctx.restore();
  }
  // 握著雷神槌往下砸：槌子砸到手下方的地上，接著天上劈下好幾道雷，打一大片。
  // pts：雷要打到的點（怪物；沒有就隨機散開）。回傳每道雷打到的時間（秒）
  function hammerSlam(from, hs = 80, pts = null) {
    const W = env.W(), H = env.H();
    from = from || { x: W / 2, y: H * 0.5 };
    const h0 = Math.max(150, hs * 2.7), imp = { x: from.x, y: Math.min(H * 0.9, from.y + H * 0.28) }, dir = from.x < W / 2 ? 1 : -1;
    if (!pts || !pts.length) { pts = []; for (let i = 0; i < 6; i++) pts.push({ x: Math.max(W * 0.06, Math.min(W * 0.94, imp.x + (i - 2.5) * W * 0.11 + rnd(-30, 30))), y: imp.y + rnd(-0.1, 0.04) * H }); }
    const T = pts.map((p, i) => SLAM + 0.04 + i * 0.06), tops = pts.map(p => ({ x: p.x + rnd(-0.08, 0.08) * W, y: -30 })), rots = pts.map(() => rnd(0, TAU)), done = pts.map(() => false);
    let hit = false;
    env.whoosh(SLAM + 0.05, 400, 3000, 0.4);
    E.push({ dur: SLAM + 0.06 * pts.length + 1.0, draw(t) {
      const k = clamp01(t / SLAM), e = k * k;
      const hp = { x: from.x + (imp.x - from.x) * e, y: from.y - h0 * 0.3 * (1 - e) + (imp.y - h0 * 0.35 - from.y) * e };
      if (k < 1) for (let i = 3; i >= 0; i--) { const kk = Math.max(0, e - i * 0.1); hammerImg(from.x + (imp.x - from.x) * kk, from.y - h0 * 0.3 * (1 - kk) + (imp.y - h0 * 0.35 - from.y) * kk, h0 * (1 + 0.2 * kk), dir * (-0.5 + 3.6 * kk), i ? 0.15 * (4 - i) : 1); }
      else {
        if (!hit) {                                   // 砸到地上：大閃光、地震、一圈電波往外擴
          hit = true; flashA = Math.max(flashA, 0.8); flashC = '215,230,255'; env.shake(24);
          env.whoosh(0.3, 6000, 900, 0.55); env.whoosh(1.8, 900, 50, 0.5, 0.05); env.tone(45, 1.8, 'sawtooth', 0.22, 0.03, 25); env.tone(2400, 0.08, 'square', 0.08);
          sparks(imp.x, imp.y, 40, 750); ring(imp.x, imp.y, 20, Math.min(W, H) * 0.7, 0.6, BOLT, 10); ring(imp.x, imp.y, 10, Math.min(W, H) * 0.45, 0.45, '255,255,255', 5);
        }
        hammerImg(imp.x, imp.y - h0 * 0.35 + rnd(-2, 2), h0 * 1.2, dir * 3.1, clamp01((SLAM + 1.0 - t) / 0.35));
        const tt = t - SLAM, rx = Math.min(W * 0.48, 60 + tt * W * 1.6), al = clamp01(1 - tt / 0.7);
        if (al > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(${BOLT},${0.7 * al})`; ctx.lineWidth = 6 + 10 * al; ctx.beginPath(); ctx.ellipse(imp.x, imp.y, rx, rx * 0.22, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
      }
      const seed = Math.floor(t / 0.05);
      pts.forEach((p, i) => {                         // 一道一道雷劈下來
        const q = (t - T[i]) / 0.55; if (q < 0 || q >= 1) return;
        if (!done[i]) { done[i] = true; sparks(p.x, p.y, 16, 500); env.tone(1800 + i * 150, 0.07, 'square', 0.05); }
        const on = q < 0.3 ? 1 : q < 0.42 ? 0.2 : 1 - (q - 0.42) / 0.58;
        boltLine(tops[i], p, Math.max(160, H * 0.3), on, seed + i * 5); zapAt(p.x, p.y, 120, on, rots[i] + t * 2); emit(4, p.x, p.y, 260, on * 0.8, 0, BOLT);
      });
    } });
    return T;
  }

  // ---------- 🌊 龜派氣功 ----------
  const KI = '110,200,255';
  // 兩手中間集氣的光球（每一幀呼叫）。k：集氣進度
  function kiHold(x, y, r, k, now, pow = 0) {        // pow 0~1：集氣越久球越大、外圈亮得越滿
    const j = 1 + 0.06 * Math.sin(now / 38) + (k >= 1 ? 0.08 * Math.sin(now / 60) : 0), rr = r * (0.25 + 0.75 * k) * (1 + 1.1 * pow) * j;
    if (k >= 1) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(5, r * 0.14);
      ctx.strokeStyle = 'rgba(160,220,255,.22)'; ctx.beginPath(); ctx.arc(x, y, r * 2.9, 0, TAU); ctx.stroke();
      ctx.strokeStyle = pow >= 1 ? `rgba(255,225,120,${0.75 + 0.25 * Math.sin(now / 70)})` : 'rgba(150,225,255,.95)'; ctx.beginPath(); ctx.arc(x, y, r * 2.9, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, pow)); ctx.stroke(); ctx.restore();
    }
    orb(x, y, rr * 2.4, KI, 0.5 * k + 0.2); emit(4, x, y, rr * 3, 0.7 * k, 0, KI);
    if (ready(IMG.kiball)) for (const [q, a] of [[now / 420, 1], [-now / 300, 0.55]]) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(q); ctx.drawImage(IMG.kiball, -rr * 1.5, -rr * 1.5, rr * 3, rr * 3); ctx.restore(); }
    orb(x, y, rr * (1.1 - 0.45 * pow), '255,255,255', 0.9);
    if (Math.random() < 0.5) { const a = rnd(0, TAU), d = r * rnd(1.6, 2.6), v = 3.2;   // 周圍的光往中間吸
      spawn({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d * v, vy: -Math.sin(a) * d * v, life: 0.3, size: rnd(4, 9), c: pick([KI, '255,255,255']), streak: 0.05, fade: 3 }); }
  }
  // 光束從 from 打向 tg。回傳打到的時間（秒）
  function kame(from, tg, hs = 80, pow = 0.25) {
    const W = env.W(), H = env.H(), u = Math.min(W, H);
    from = from || { x: W / 2, y: H * 0.65 }; tg = tg || { x: W / 2 + (from.x - W / 2) * 0.2, y: H * 0.26 };
    if (Math.hypot(tg.x - from.x, tg.y - from.y) < u * 0.2) tg = { x: tg.x, y: Math.max(20, from.y - u * 0.35) };
    const L = Math.hypot(tg.x - from.x, tg.y - from.y), ux = (tg.x - from.x) / L, uy = (tg.y - from.y) / L, nx = -uy, ny = ux, w0 = Math.max(u * 0.12, Math.min(u * 0.2, hs * 1.1)) * (0.75 + 0.75 * pow), w1 = w0 * 0.5, GO = 0.16, DUR = 1 + 0.7 * pow;
    let hit = false;
    flashA = Math.max(flashA, 0.35); flashC = KI; env.shake(8 + 14 * pow); ring(from.x, from.y, 20, w0 * 3, 0.45, KI, 10);
    env.whoosh(1.2, 300, 2600, 0.5); env.tone(80, 1.2, 'sawtooth', 0.17, 0, 180); env.tone(440, 1, 'sine', 0.08, 0, 1300);
    E.push({ dur: DUR, draw(t, dt, now) {
      const k = easeOut(clamp01(t / GO)), a = clamp01((DUR - t) / 0.3), th = a * (1 + 0.07 * Math.sin(now / 22)), ex = from.x + ux * L * k, ey = from.y + uy * L * k;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [m, c, al] of [[2.1, KI, 0.16], [1.35, '70,150,255', 0.4], [0.95, '150,225,255', 0.6], [0.55 - 0.2 * pow, '255,255,255', 0.95]]) {
        const N = 14; ctx.beginPath();                 // 邊緣會抖的光束，越遠越細
        for (let i = 0; i <= N; i++) { const q = i / N, hw = (w0 + (w1 - w0) * q) * 0.5 * m * th * (1 + 0.09 * Math.sin(q * 16 - now / 28)); ctx.lineTo(from.x + ux * L * k * q + nx * hw, from.y + uy * L * k * q + ny * hw); }
        for (let i = N; i >= 0; i--) { const q = i / N, hw = (w0 + (w1 - w0) * q) * 0.5 * m * th * (1 + 0.09 * Math.sin(q * 16 - now / 28 + 1.7)); ctx.lineTo(from.x + ux * L * k * q - nx * hw, from.y + uy * L * k * q - ny * hw); }
        ctx.closePath(); ctx.fillStyle = `rgba(${c},${al * a})`; ctx.fill();
      }
      for (let i = 0; i < 3; i++) { const q = (t * 2.2 + i / 3) % 1; if (q > k) continue; const r = (w0 + (w1 - w0) * q) * 0.95 * th; ctx.save(); ctx.translate(from.x + ux * L * q, from.y + uy * L * q); ctx.rotate(Math.atan2(uy, ux)); ctx.strokeStyle = `rgba(200,240,255,${0.7 * a * (1 - q)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.3, r, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
      ctx.restore();
      for (const [x, y, r] of [[from.x, from.y, w0 * 1.1], [ex, ey, w0 * (hit ? 1.15 : 0.8)]]) {
        orb(x, y, r * 1.7 * th, KI, 0.8 * a);
        if (ready(IMG.kiball)) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(now / 160); ctx.drawImage(IMG.kiball, -r * th, -r * th, r * 2 * th, r * 2 * th); ctx.restore(); }
        orb(x, y, r * (0.8 - 0.3 * pow) * th, '255,255,255', a);
      }
      emit(4, from.x, from.y, w0 * 3, 0.8 * a, 0, KI); emit(4, ex, ey, w0 * 3.2, a, 0, KI);
      if (k >= 1 && !hit) { hit = true; env.shake(10); ring(tg.x, tg.y, 20, u * 0.3, 0.5, KI, 9); burst(tg.x, tg.y, 22, 560, [KI, '255,255,255', '90,150,255'], { streak: 0.04 }); env.tone(70, 0.9, 'sine', 0.2, 0, 32); }
      if (hit && a > 0.5) { const an = rnd(0, TAU), v = rnd(200, 520); spawn({ x: tg.x, y: tg.y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, drag: 0.92, life: rnd(0.3, 0.7), size: rnd(4, 10), c: pick([KI, '255,255,255']), streak: 0.04 }); }
    } });
    return GO + 0.05;
  }

  // 會轉向的龜派氣功：geom() 每一幀回傳 { from, to, w0, w1 }（to 是最遠處，w0/w1 是兩頭的寬度）；回傳 null 就提早收掉
  function kameBeam(geom, DUR, pow = 0.25) {
    const W = env.W(), H = env.H(), u = Math.min(W, H), GO = 0.14; let q0 = geom(), gone = 0;
    if (!q0) return;
    flashA = Math.max(flashA, 0.35); flashC = KI; env.shake(8 + 14 * pow); ring(q0.from.x, q0.from.y, 20, u * 0.5, 0.45, KI, 10);
    env.whoosh(DUR, 300, 2600, 0.5); env.tone(80, DUR, 'sawtooth', 0.17, 0, 180); env.tone(440, DUR, 'sine', 0.08, 0, 1300);
    E.push({ dur: DUR + 0.25, draw(t, dt, now) {
      const q = geom(); if (q) q0 = q; else gone += dt;
      const { from, to, w0, w1 } = q0, L = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)), ux = (to.x - from.x) / L, uy = (to.y - from.y) / L, nx = -uy, ny = ux;
      const k = easeOut(clamp01(t / GO)), a = clamp01((DUR + 0.25 - t) / 0.25) * clamp01(1 - gone / 0.25), th = a * (1 + 0.07 * Math.sin(now / 22));
      if (a <= 0) return;
      const at = f => { const p = 1 / (1 + 3 * f) , e = (1 - p) / 0.75; return { x: from.x + ux * L * k * e, y: from.y + uy * L * k * e, hw: (w0 + (w1 - w0) * e) * 0.5 * (0.3 + 0.7 * Math.sin(Math.min(1, e / 0.2) * Math.PI / 2)) }; };   // 從手心張開來，不要一開始就是方的   // 沿著地面的透視：同樣一段，越遠越短
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [m, c, al] of [[1.7, KI, 0.1], [1.2, '50,120,255', 0.3], [0.85, '90,190,255', 0.4], [0.36, '255,255,255', 0.8]]) {
        const N = 20, ed = [[], []];
        for (let i = 0; i <= N; i++) { const p = at(i / N); [1, -1].forEach((s, j) => { const w = p.hw * m * th * (1 + 0.09 * Math.sin(i * 0.9 - now / 28 + j * 1.7)); ed[j].push([p.x + nx * w * s, p.y + ny * w * s]); }); }
        ctx.beginPath(); for (const [x, y] of ed[0]) ctx.lineTo(x, y); for (const [x, y] of ed[1].reverse()) ctx.lineTo(x, y); ctx.closePath(); ctx.fillStyle = `rgba(${c},${al * a})`; ctx.fill();
      }
      for (let i = 0; i < 5; i++) {                   // 往前衝的光環，看得出方向
        const f = (t * 1.9 + i / 5) % 1; if (f > k) continue; const p = at(f), r = p.hw * 1.25 * th;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(uy, ux)); ctx.strokeStyle = `rgba(190,235,255,${0.5 * a * (1 - f * 0.5)})`; ctx.lineWidth = 1.5 + 4 * (1 - f); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.28, r, 0, 0, TAU); ctx.stroke(); ctx.restore();
      }
      ctx.restore();
      const e = at(1);
      for (const [x, y, r] of [[from.x, from.y, w0 * 0.42], [e.x, e.y, w1 * 0.8]]) {
        orb(x, y, r * 1.7 * th, KI, 0.8 * a);
        if (ready(IMG.kiball)) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(now / 160); ctx.drawImage(IMG.kiball, -r * th, -r * th, r * 2 * th, r * 2 * th); ctx.restore(); }
      }
      const mid = at(0.35); emit(4, from.x, from.y, w0 * 0.8, 0.4 * a, 0, KI); emit(4, mid.x, mid.y, w0 * 0.6, 0.45 * a, 0, KI); emit(4, e.x, e.y, u * 0.12, 0.7 * a, 0, KI);
      if (a > 0.6 && Math.random() < 0.7) { const p = at(Math.random()), s = Math.random() < 0.5 ? 1 : -1; spawn({ x: p.x + nx * p.hw * s, y: p.y + ny * p.hw * s, vx: nx * s * rnd(80, 300), vy: ny * s * rnd(80, 300) - 60, drag: 0.93, life: rnd(0.3, 0.7), size: rnd(4, 10), c: pick([KI, '255,255,255']), streak: 0.04 }); env.shake(2 + 3 * pow); }
    } });
  }

  // ---------- 💗 愛心 ----------
  const LOVE = '255,120,180';
  function heartAt(x, y, r, al = 1, rot = 0) {
    if (al <= 0.01) return;
    orb(x, y, r * 1.7, LOVE, 0.5 * al);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al; ctx.translate(x, y); ctx.rotate(rot);
    if (ready(IMG.heart)) ctx.drawImage(IMG.heart, -r * 1.35, -r * 1.35, r * 2.7, r * 2.7);
    else { ctx.fillStyle = `rgb(${LOVE})`; ctx.beginPath(); ctx.moveTo(0, r * 0.9); ctx.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.8, -r * 1.1, 0, -r * 0.4); ctx.bezierCurveTo(r * 0.8, -r * 1.1, r * 1.5, -r * 0.1, 0, r * 0.9); ctx.fill(); }
    ctx.restore();
  }
  // 手指愛心：一串愛心從指尖飛向 pts（沒有就往上飄）。回傳每個打到的時間（秒）
  function love(from, pts) {
    const W = env.W(), H = env.H(), u = Math.min(W, H);
    from = from || { x: W / 2, y: H * 0.6 };
    const has = pts && pts.length, tg = has ? pts : Array.from({ length: 5 }, (_, i) => ({ x: from.x + (i - 2) * W * 0.11, y: Math.max(H * 0.1, from.y - H * rnd(0.3, 0.45)) }));
    [784, 988, 1175].forEach((f, i) => env.tone(f, 0.35, 'sine', 0.1, i * 0.08)); ring(from.x, from.y, 8, u * 0.16, 0.45, LOVE, 6);
    const FLY = 0.55, hs = []; tg.forEach((p, i) => { for (let j = 0; j < 3; j++) hs.push({ p, t0: i * 0.1 + j * 0.09, r: u * (j ? 0.03 : 0.055), bend: (i % 2 ? 1 : -1) * rnd(0.1, 0.25) * (j - 1 || 0.4), end: !j }); });
    E.push({ dur: hs[hs.length - 1].t0 + FLY + 0.5, draw(t) {
      for (const h of hs) {
        const k = (t - h.t0) / FLY; if (k < 0) continue;
        if (k < 1) { const e = k * k * (3 - 2 * k), dx = h.p.x - from.x, dy = h.p.y - from.y, b = Math.sin(k * Math.PI) * h.bend; heartAt(from.x + dx * e - dy * b, from.y + dy * e + dx * b, h.r * (0.5 + 0.7 * k), 1, Math.sin(t * 9 + h.t0 * 20) * 0.25); continue; }
        if (!h.done) { h.done = true; if (h.end) { env.tone(1319, 0.2, 'sine', 0.07); burst(h.p.x, h.p.y, 8, 260, [LOVE, '255,200,225', '255,255,255']); } }
        if (h.end && k < 1.8) heartAt(h.p.x, h.p.y, h.r * 1.2 * (1 + (k - 1) * 1.4), 1 - (k - 1) / 0.8);
      }
    } });
    return tg.map((p, i) => i * 0.1 + FLY);
  }
  // 雙手大愛心：一顆大愛心從手上脹大，光暈往外推
  function bigHeart(c) {
    const W = env.W(), H = env.H(), u = Math.min(W, H);
    c = c || { x: W / 2, y: H * 0.45 };
    flashA = Math.max(flashA, 0.22); flashC = LOVE;
    [523, 659, 784, 1047, 1319].forEach((f, i) => env.tone(f, 0.6, 'sine', 0.09, i * 0.1));
    ring(c.x, c.y, u * 0.08, u * 0.6, 0.9, LOVE, 12); setTimeout(() => ring(c.x, c.y, u * 0.08, u * 0.75, 1, '255,200,225', 8), 180);
    const side = Array.from({ length: 10 }, (_, i) => ({ a: i * TAU / 10, v: rnd(0.3, 0.5) * u, r: u * rnd(0.022, 0.04) }));
    E.push({ dur: 1.9, draw(t) {
      const a = clamp01(t / 0.12) * clamp01((1.9 - t) / 0.5), r = u * (0.08 + 0.17 * easeBack(clamp01(t / 0.5))) * (1 + 0.06 * Math.sin(t * 11));
      heartAt(c.x, c.y, r, a); emit(4, c.x, c.y, r * 2.4, 0.7 * a, 0, LOVE);
      const k = easeOut(clamp01(t / 1.4)); for (const q of side) heartAt(c.x + Math.cos(q.a) * q.v * k * 1.3, c.y + Math.sin(q.a) * q.v * k - 40 * k * k, q.r, a * (1 - k * 0.6), Math.sin(t * 6 + q.a) * 0.3);
    } });
  }

  // ---------- 混沌能量（紅色，素材圖）----------
  const CHAOS = '255,45,70';
  // 握在手上的紅色能量球（每一幀呼叫）
  function chaos(x, y, r, a = 1) { if (!emit(6, x, y, r, a, 0, CHAOS)) orb(x, y, r * 1.5, CHAOS, a * 0.7); }
  // 紅色能量爆開（爆炸術）；沒有素材圖就用一般爆炸
  function hexBlast(x, y, r = 200) {
    if (!(env.tex && env.tex())) return explosion(x, y, r);
    flashA = Math.max(flashA, 0.22); flashC = CHAOS; env.shake(Math.min(12, r / 22));
    ring(x, y, r * 0.1, r * 1.1, 0.5, CHAOS, 7);
    for (let i = 0; i < 30; i++) { const an = rnd(0, TAU), v = rnd(0.4, 2.8) * r;
      spawn({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, drag: 0.92, grav: 60, life: rnd(0.5, 1.2), size: rnd(3, 9), c: pick([CHAOS, '255,120,140', '255,255,255']), streak: 0.04 }); }
    env.whoosh(0.8, 1400, 150, 0.4); env.tone(110, 0.9, 'sawtooth', 0.14, 0, 40); env.tone(660, 0.5, 'sine', 0.08, 0, 220);
    E.push({ dur: 0.9, draw(t) { const k = clamp01(t / 0.9); emit(6, x, y, r * (0.35 + 0.95 * easeOut(k)), (1 - k) ** 1.2 * 1.3, k, CHAOS); } });
  }

  // ---------- 🌀 風刃術 ----------
  // 兩隻食指之間拉出來的線（每一幀呼叫）
  function bladeLine(a, b, ready, now) {
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const j = ready ? 1 + 0.3 * Math.sin(now / 45) : 0.6;
    for (const [w, al, c] of [[ready ? 18 : 9, 0.25 * j, MINT], [ready ? 5 : 3, 0.9, '255,255,255']]) {
      ctx.strokeStyle = `rgba(${c},${Math.min(1, al)})`; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    if (ready && Math.random() < 0.3) { const k = Math.random(); spawn({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, vx: rnd(-30, 30), vy: rnd(-70, -20), life: rnd(0.3, 0.6), size: rnd(3, 6), c: MINT, fade: 3 }); }
  }
  // 砍出去的風刃：一道彎月往前飛（越飛越遠越小）
  // T：飛多久（闖關裡飛到面前地上，比較短）。then：落地後同一道彎月接著走 { dur, at(k) → { x, y, h } }（闖關貼地掃到最遠）
  function blade(a, b, tgt, T = 0.42, then = null) {
    const W = env.W(), H = env.H();
    a = a || { x: W * 0.36, y: H * 0.62 }; b = b || { x: W * 0.64, y: H * 0.62 };
    const m0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), half0 = Math.max(110, len / 2);
    const tg = tgt || { x: m0.x + (W / 2 - m0.x) * 0.5, y: Math.max(H * 0.14, m0.y - H * 0.5) };
    let ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    let nx = -uy, ny = ux; if (nx * (tg.x - m0.x) + ny * (tg.y - m0.y) < 0) { nx = -nx; ny = -ny; }
    env.whoosh(0.4, 2600, 500, 0.32); env.tone(1300, 0.18, 'triangle', 0.06, 0, 400);
    const moon = (k, al) => {
      const e = easeOut(k), cx = m0.x + (tg.x - m0.x) * e, cy = m0.y + (tg.y - m0.y) * e, h = half0 * (1.35 - 0.8 * e);
      return moonAt(cx, cy, h, al);
    };
    const moonAt = (cx, cy, h, al) => {
      const x0 = cx - ux * h, y0 = cy - uy * h, x1 = cx + ux * h, y1 = cy + uy * h;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx + nx * h * 0.75, cy + ny * h * 0.75, x1, y1); ctx.quadraticCurveTo(cx + nx * h * 0.3, cy + ny * h * 0.3, x0, y0);
      ctx.fillStyle = `rgba(${MINT},${al * 0.5})`; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx + nx * h * 0.75, cy + ny * h * 0.75, x1, y1);
      ctx.strokeStyle = `rgba(255,255,255,${al})`; ctx.lineWidth = 2 + 5 * al; ctx.stroke();
      return [cx, cy, h];
    };
    const tex = !!(env.tex && env.tex()), ang = Math.atan2(-nx, ny);   // 素材圖的彎月是「凸的那一面朝下」，所以圖的下方＝飛行方向
    E.push({ dur: T + 0.08 + (then ? then.dur : 0), draw(t) {
      const k = T > 0 ? clamp01(t / T) : 1;
      if (then && t >= T) {                            // 落地後：同一道彎月貼地往遠處走，越遠越小越淡（凸面朝前＝往畫面上方）
        const k2 = clamp01((t - T) / then.dur), p = then.at(k2), al = 1 - k2 * 0.6;
        if (k2 >= 1) return;
        if (tex) { emit(7, p.x, p.y, p.h * 1.25, al, Math.PI, MINT); return; }
        ux = 1; uy = 0; nx = 0; ny = -1;
        ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; moonAt(p.x, p.y, p.h, al); ctx.globalCompositeOperation = 'source-over';
        return;
      }
      if (tex) {                                      // 有素材圖：整道風刃交給著色器畫
        if (k < 1) { const e = easeOut(k); emit(7, m0.x + (tg.x - m0.x) * e, m0.y + (tg.y - m0.y) * e, half0 * (1.6 - 0.9 * e), 1 - k * 0.5, ang, MINT); }
        return;
      }
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = 3; i >= 0; i--) { const kk = k - i * 0.06; if (kk > 0 && kk < 1) { const [cx, cy, h] = moon(kk, (1 - i / 4) * (1 - k * 0.4)); if (!i) emit(4, cx, cy, h * 0.8, 0.5, 0, MINT); } }
      ctx.globalCompositeOperation = 'source-over';
      if (k < 1 && Math.random() < 0.6) { const e = easeOut(k); spawn({ x: m0.x + (tg.x - m0.x) * e + rnd(-40, 40), y: m0.y + (tg.y - m0.y) * e + rnd(-20, 20), vx: rnd(-60, 60), vy: rnd(-40, 40), life: rnd(0.3, 0.6), size: rnd(3, 7), c: pick([MINT, '255,255,255']), streak: 0.04, fade: 3 }); }
    } });
  }

  // ---------- 🛡️ 光之護盾 ----------
  function shield(getHand) {
    let c = null, r = 160;
    const tex = !!(env.tex && env.tex()), SC = tex ? FIRE[1] : CYAN, SC2 = tex ? FIRE[0] : ICE;   // 有素材圖：橘金色法陣護盾
    [392, 587, 784, 1175].forEach((f, i) => env.tone(f, 1.6, 'sine', 0.08, i * 0.06));
    env.whoosh(0.5, 2500, 500, 0.12);
    let pulsed = false;
    E.push({ dur: 3.8, draw(t, dt, now) {
      const h = getHand();
      if (h) { if (!c) { c = { x: h.x, y: h.y }; r = h.r; } else { c.x += (h.x - c.x) * 0.3; c.y += (h.y - c.y) * 0.3; r += (h.r - r) * 0.2; } }
      if (!c) c = { x: env.W() / 2, y: env.H() / 2 };
      const a = clamp01(t / 0.2) * clamp01((3.8 - t) / 0.7), rr = r * (0.3 + 0.7 * easeBack(clamp01(t / 0.4))) * (1 + 0.015 * Math.sin(now / 160));
      if (!pulsed) { pulsed = true; ring(c.x, c.y, r * 0.2, r * 2.0, 0.6, SC, 6); burst(c.x, c.y, 10, 420, [SC, SC2, '255,255,255']); }
      if (!emit(3, c.x, c.y, rr, a, 0, SC)) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(c.x - rr * 0.25, c.y - rr * 0.3, rr * 0.05, c.x, c.y, rr);
      g.addColorStop(0, `rgba(${ICE},${0.16 * a})`); g.addColorStop(0.7, `rgba(${CYAN},${0.1 * a})`); g.addColorStop(0.93, `rgba(${CYAN},${0.42 * a})`); g.addColorStop(1, `rgba(${ICE},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, rr, 0, TAU); ctx.fill();
      // 蜂巢能量格，亮度像水波一樣往外擴
      ctx.save(); ctx.beginPath(); ctx.arc(c.x, c.y, rr * 0.985, 0, TAU); ctx.clip();
      const s = rr / 4.4, hw = s * Math.sqrt(3);
      ctx.lineWidth = 1.6;
      for (let row = -4; row <= 4; row++) for (let col = -4; col <= 4; col++) {
        const hx = c.x + col * hw + (row & 1 ? hw / 2 : 0), hy = c.y + row * s * 1.5, d = Math.hypot(hx - c.x, hy - c.y) / rr;
        if (d > 1.15) continue;
        const wave = 0.5 + 0.5 * Math.sin(d * 7 - t * 6);
        ctx.strokeStyle = `rgba(${ICE},${a * (0.06 + 0.55 * wave * d * d)})`;
        ctx.beginPath();
        for (let k = 0; k <= 6; k++) { const an = k * TAU / 6 + TAU / 12; ctx[k ? 'lineTo' : 'moveTo'](hx + Math.cos(an) * s, hy + Math.sin(an) * s); }
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(${CYAN},${0.3 * a})`; ctx.lineWidth = rr * 0.09; ctx.beginPath(); ctx.arc(c.x, c.y, rr, 0, TAU); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${0.9 * a})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c.x, c.y, rr, 0, TAU); ctx.stroke();
      }
      if (!tex) rune(c.x, c.y, rr * 1.08, t * 0.9, a * 0.45, CYAN);   // 素材圖本身就是法陣
      for (let i = 0; i < 3; i++) {                    // 三顆繞行的光球
        const an = t * 3.2 + i * TAU / 3, ox = c.x + Math.cos(an) * rr * 1.03, oy = c.y + Math.sin(an) * rr * 1.03;
        orb(ox, oy, rr * 0.2, SC2, a);
      }
      if (Math.random() < 0.15) { const an = rnd(0, TAU); spawn({ t: 's', x: c.x + Math.cos(an) * rr, y: c.y + Math.sin(an) * rr, vy: rnd(-70, -20), life: 0.9, size: rnd(6, 14), c: ICE, vr: 3 }); }
      ctx.globalCompositeOperation = 'source-over';
    } });
  }

  // ---------- 🎆 煙火術 ----------
  function shapeDirs(type) {
    const d = [];
    if (type === 'ring') { for (let i = 0; i < 70; i++) { const a = i * TAU / 70; d.push([Math.cos(a), Math.sin(a)]); } for (let i = 0; i < 30; i++) { const a = rnd(0, TAU), v = rnd(0.1, 0.45); d.push([Math.cos(a) * v, Math.sin(a) * v]); } }
    else if (type === 'heart') { for (let i = 0; i < 90; i++) { const a = i * TAU / 90; d.push([16 * Math.sin(a) ** 3 / 17, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17]); } }
    else if (type === 'star') { for (let i = 0; i < 10; i++) { const a0 = i * TAU / 10 - TAU / 4, a1 = (i + 1) * TAU / 10 - TAU / 4, r0 = i % 2 ? 0.45 : 1, r1 = i % 2 ? 1 : 0.45;
      for (let k = 0; k < 9; k++) { const f = k / 9; d.push([(Math.cos(a0) * r0) * (1 - f) + (Math.cos(a1) * r1) * f, (Math.sin(a0) * r0) * (1 - f) + (Math.sin(a1) * r1) * f]); } } }
    else { for (let i = 0; i < 110; i++) { const a = rnd(0, TAU), v = Math.sqrt(rnd(0.05, 1)); d.push([Math.cos(a) * v, Math.sin(a) * v]); } }
    return d;
  }
  function explode(x, y, type, hue) {
    const willow = type === 'willow', c1 = willow ? '255,215,130' : hsl(hue, 100, 68), c2 = willow ? '255,240,200' : hsl(hue + 45, 100, 72);
    const V = willow ? 300 : rnd(330, 430);
    for (const [dx, dy] of shapeDirs(type)) {
      const j = type === 'sphere' || willow ? 1 : rnd(0.97, 1.03);
      spawn({ x, y, vx: dx * V * j, vy: dy * V * j, drag: willow ? 0.965 : 0.95, grav: willow ? 170 : 85, life: willow ? rnd(1.8, 2.6) : rnd(1.2, 1.9),
        size: rnd(6, 11), c: Math.random() < 0.5 ? c1 : c2, streak: willow ? 0.09 : 0.045, tw: 0.035, fade: 1.6 });
    }
    for (let i = 0; i < 5; i++) { const a = rnd(0, TAU), v = rnd(40, 240); spawn({ t: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.95, grav: 60, life: rnd(1, 1.8), size: rnd(10, 22), c: '255,255,255', vr: rnd(-4, 4), tw: 0.03 }); }
    E.push({ dur: 0.6, draw(t) { const k = 1 - t / 0.6; emit(4, x, y, 230, k * k * 1.1, 0, c1); if (t < 0.35) orb(x, y, 260 * (0.6 + t), c1, (1 - t / 0.35) * 0.8); } });
    flashA = Math.max(flashA, 0.14); flashC = c1;
    env.tone(rnd(120, 190), 0.4, 'square', 0.07, 0, 50); env.whoosh(0.5, 3200, 500, 0.16);
    [0, 0.08, 0.17, 0.3].forEach(dl => env.tone(rnd(2200, 4200), 0.05, 'sine', 0.025, 0.25 + dl));
  }
  function fireworks(n = 7) {
    const W = env.W(), H = env.H(), types = ['sphere', 'ring', 'heart', 'star', 'willow', 'sphere', 'ring'];
    const rockets = Array.from({ length: n }, (_, i) => ({ at: i * 0.26 + rnd(0, 0.1), x: rnd(W * 0.12, W * 0.88), drift: rnd(-40, 40), ay: rnd(H * 0.14, H * 0.46),
      type: types[(i + ((Math.random() * 7) | 0)) % types.length], hue: rnd(0, 360), done: false, snd: false }));
    E.push({ dur: n * 0.26 + 1.1, draw(t) {
      for (const k of rockets) {
        const f = (t - k.at) / 0.75;
        if (f < 0 || k.done) continue;
        if (!k.snd) { k.snd = true; env.whoosh(0.7, 500, 2600, 0.07); }
        const e = easeOut(clamp01(f)), x = k.x + k.drift * e, y = H + 10 + (k.ay - H - 10) * e;
        if (f >= 1) { k.done = true; explode(x, y, k.type, k.hue); continue; }
        orb(x, y, 16, '255,240,200', 1);
        for (let i = 0; i < 3; i++) spawn({ x: x + rnd(-3, 3), y: y + rnd(0, 14), vx: rnd(-25, 25), vy: rnd(40, 140), life: rnd(0.25, 0.55), size: rnd(3, 7), c: pick(['255,220,150', '255,170,80']), fade: 2 });
      }
    } });
  }

  // ---------- 🎈 飄浮術 ----------
  function levitate() {
    const W = env.W(), H = env.H(), cx = W / 2, cy = H * 0.9, R = Math.min(W * 0.4, 420);
    const beams = Array.from({ length: 8 }, (_, i) => ({ x: cx + (i - 3.5) / 3.5 * R * 0.85 + rnd(-20, 20), w: rnd(26, 70), ph: rnd(0, TAU), c: i % 2 ? GOLD : VIOLET }));
    [392, 494, 587, 740, 988, 1175].forEach((f, i) => env.tone(f, 0.7, 'sine', 0.08, i * 0.13));
    env.whoosh(1.6, 300, 2400, 0.1);
    const set = ['⭐', '🎈', '🦋', '🌈', '🌟', '🎈', '✨'];
    for (let i = 0; i < 12; i++) spawn({ t: 'e', ch: set[i % set.length], x: cx + rnd(-R, R), y: H + rnd(30, 200), vy: -rnd(190, 330), life: 4.2, size: rnd(40, 68), sway: rnd(18, 50), delay: rnd(0, 0.8), fade: 4 });
    E.push({ dur: 4.4, draw(t, dt, now) {
      const a = clamp01(t / 0.3) * clamp01((4.4 - t) / 0.9);
      emit(4, cx, cy, R * 0.8, a * 0.75, 0, VIOLET); emit(4, cx, H * 0.45, R * 0.5, a * 0.3, 0, GOLD);
      rune(cx, cy, R * (0.6 + 0.4 * easeOut(clamp01(t / 0.5))), t * 0.8, a * 0.9, VIOLET, 0.26);
      rune(cx, cy, R * 0.62, -t * 1.3, a * 0.8, GOLD, 0.26);
      ctx.globalCompositeOperation = 'lighter';
      for (const b of beams) {                          // 往上的光柱
        const al = a * (0.16 + 0.12 * Math.sin(now / 300 + b.ph)), x = b.x + Math.sin(now / 900 + b.ph) * 14, top = H * 0.08;
        const g = ctx.createLinearGradient(0, cy, 0, top);
        g.addColorStop(0, `rgba(${b.c},${al})`); g.addColorStop(0.6, `rgba(${b.c},${al * 0.35})`); g.addColorStop(1, `rgba(${b.c},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - b.w / 2, cy); ctx.lineTo(x + b.w / 2, cy); ctx.lineTo(x + b.w * 0.9, top); ctx.lineTo(x - b.w * 0.9, top); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      if (t < 3.2) {
        for (let i = 0; i < 2; i++) spawn({ x: cx + rnd(-R, R), y: cy + rnd(-10, 30), vx: rnd(-12, 12), vy: -rnd(70, 240), life: rnd(1.8, 3.2), size: rnd(8, 30), c: pick([GOLD, VIOLET, PINK, '255,255,255']), alpha: 0.55, tw: 0.006 });
        spawn({ t: 's', x: cx + rnd(-R, R), y: cy + rnd(-10, 30), vy: -rnd(260, 480), life: rnd(1.2, 2), size: rnd(10, 22), c: pick([GOLD, '255,255,255']), vr: rnd(-3, 3), streak: 0.05 });
      }
    } });
  }

  // ---------- 🍃 風之術 ----------
  function wind() {
    const W = env.W(), H = env.H();
    env.whoosh(2, 220, 1500, 0.34); env.whoosh(1.4, 900, 3000, 0.1, 0.3);
    const ribbons = Array.from({ length: 6 }, () => ({ y: rnd(H * 0.1, H * 0.9), amp: rnd(18, 60), fr: rnd(0.004, 0.009), ph: rnd(0, TAU), at: rnd(0, 0.7),
      dur: rnd(1.2, 1.9), len: rnd(W * 0.35, W * 0.7), w: rnd(6, 18), loop: Math.random() < 0.45 ? rnd(0.3, 0.7) : -1, c: pick([MINT, '255,255,255', ICE]) }));
    const leafC = ['120,200,90', '160,220,100', '90,170,80', '235,200,80', '240,150,60'];
    for (let i = 0; i < 16; i++) spawn({ t: 'l', x: -rnd(20, W * 0.9), y: rnd(H * 0.06, H * 0.94), vx: rnd(520, 950), vy: rnd(-50, 50), life: 3.2, size: rnd(11, 22),
      c: i % 4 === 0 ? '255,170,205' : pick(leafC), vr: rnd(-6, 6), sway: rnd(15, 45), fade: 5 });
    for (let i = 0; i < 22; i++) spawn({ x: -rnd(0, W), y: rnd(0, H), vx: rnd(800, 1400), vy: rnd(-20, 20), life: 2.4, size: rnd(3, 7), c: pick([MINT, '255,255,255']), streak: 0.05, alpha: 0.7, fade: 5 });
    E.push({ dur: 2.7, draw(t) {
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const rb of ribbons) {
        const k = (t - rb.at) / rb.dur; if (k < 0 || k > 1) continue;
        const head = -50 + (W + rb.len + 100) * k, N = 30, fadeA = Math.sin(Math.PI * k) ** 0.6;
        const pt = s => {
          const x = head - s * rb.len; let px = x, py = rb.y + rb.amp * Math.sin(x * rb.fr + rb.ph);
          if (rb.loop > 0) { const u = (x / W - rb.loop) / 0.09; if (Math.abs(u) < 1) { const an = (u + 1) * Math.PI; px += Math.sin(an) * rb.amp * 1.3; py -= (1 - Math.cos(an)) * rb.amp * 0.9; } }
          return [px, py];
        };
        for (const [wm, am, col] of [[2.4, 0.16, rb.c], [0.55, 0.8, '255,255,255']]) {
          let [x0, y0] = pt(0);
          for (let i = 1; i <= N; i++) {
            const s = i / N, [x1, y1] = pt(s), tp = Math.sin(Math.PI * Math.min(1, s * 1.15)) ** 0.8;
            ctx.strokeStyle = `rgba(${col},${am * fadeA * tp})`; ctx.lineWidth = Math.max(0.6, rb.w * wm * tp);
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            x0 = x1; y0 = y1;
          }
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    } });
  }

  // ---------- ❄️ 冰凍術（雙手） ----------
  // 一陣暴風雪捲過去，畫面四邊結霜 secs 秒後融化
  function freeze(secs = 5) {
    const W = env.W(), H = env.H(), u = Math.min(W, H), DUR = secs + 0.8, WHITE = '235,250,255';
    env.whoosh(1.6, 2600, 500, 0.34); [1568, 2093, 2637, 3136].forEach((f, i) => env.tone(f, 0.5, 'triangle', 0.07, i * 0.07)); env.tone(110, 0.9, 'sine', 0.16, 0, 45);
    flashA = Math.max(flashA, 0.3); flashC = ICE; env.shake(6); ring(W / 2, H * 0.62, 30, Math.max(W, H) * 0.75, 0.8, ICE, 16);
    for (let i = 0; i < 70; i++) spawn({ x: W / 2 + rnd(-1, 1) * W * 0.12, y: H * 0.72 + rnd(-30, 30), vx: rnd(-1, 1) * W * 1.1, vy: rnd(-1.1, 0.12) * H, drag: 0.975, life: rnd(0.7, 1.6), size: rnd(4, 14), c: pick([ICE, WHITE, CYAN]), streak: 0.04, fade: 2 });
    E.push({ dur: DUR, draw(t) {
      const a = clamp01(t / 0.35) * clamp01((DUR - t) / 1.1);
      emit(4, W / 2, H * 0.4, u * 0.8, a * 0.35, 0, ICE);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      if (ready(IMG.frost)) { ctx.globalAlpha = 0.95 * a; ctx.drawImage(IMG.frost, 0, 0, W, H); }
      else { const g = ctx.createRadialGradient(W / 2, H / 2, u * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.55); g.addColorStop(0, `rgba(${ICE},0)`); g.addColorStop(1, `rgba(${ICE},${0.6 * a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      ctx.restore();
      if (t < secs && Math.random() < 0.5) spawn({ x: rnd(0, W), y: -10, vx: rnd(-40, 90), vy: rnd(90, 240), life: rnd(1.5, 3), size: rnd(3, 9), c: WHITE, tw: 0.01, alpha: 0.8 });   // 飄雪
    } });
  }
  // 結冰的怪腳下的冰柱（x, y：腳的位置，h：怪的身高，k：融化前最後一點時間 0～1）
  function icicle(x, y, h, k = 1) {
    if (!ready(IMG.icicle)) return;
    const w = h * 1.15; ctx.save(); ctx.globalAlpha = 0.92 * k; ctx.drawImage(IMG.icicle, x - w / 2, y - w * 0.5, w, w * 0.62); ctx.restore();
  }

  // 魔法棒：發光絲帶軌跡 + 棒尖星芒。pts：螢幕座標，由舊到新，age 0（新）～1（舊）
  function wand(pts, tip, hs, now) {
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const [wm, col, am] of [[1.5, VIOLET, 0.22], [0.4, '255,250,220', 0.9]]) {
      for (let i = 1; i < pts.length; i++) {
        const k = 1 - pts[i].age; if (k <= 0) continue;
        ctx.strokeStyle = `rgba(${col},${am * k})`; ctx.lineWidth = (hs * 0.17 * k + 1.5) * wm;
        ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
      }
    }
    emit(4, tip.x, tip.y, hs * 1.1, 0.5, 0, GOLD);
    ctx.drawImage(sprite('g', GOLD), tip.x - hs * 0.55, tip.y - hs * 0.55, hs * 1.1, hs * 1.1);
    const sr = hs * 0.5 * (1 + 0.15 * Math.sin(now / 130));
    ctx.save(); ctx.translate(tip.x, tip.y); ctx.rotate(now / 700); ctx.drawImage(sprite('s', GOLD), -sr, -sr, sr * 2, sr * 2); ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    if (Math.random() < 0.15) spawn({ t: Math.random() < 0.5 ? 's' : 'g', x: tip.x + rnd(-6, 6), y: tip.y + rnd(-6, 6), vx: rnd(-45, 45), vy: rnd(-30, 70), grav: 90,
      life: rnd(0.5, 1), size: rnd(5, 12), c: pick(MAGIC), vr: rnd(-5, 5) });
  }

  let last = 0;
  function frame(dt, now) {
    const W = env.W(), H = env.H();
    for (let i = E.length - 1; i >= 0; i--) {
      const e = E[i];
      if (e.t0 == null) e.t0 = now;
      const t = (now - e.t0) / 1000;
      if (t >= e.dur) { E.splice(i, 1); continue; }
      e.draw(t, dt, now);
    }
    ctx.globalCompositeOperation = 'lighter';
    const dk = dt * 60;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.life -= dt;
      if (p.life <= 0 || p.x > W + 300 || p.y > H + 400) { P.splice(i, 1); continue; }
      if (p.drag !== 1) { const d = Math.pow(p.drag, dk); p.vx *= d; p.vy *= d; }
      p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.t !== 'g' && p.t !== 's') continue;
      const k = p.life / p.max;
      let a = Math.min(1, k * p.fade) * p.alpha;
      if (p.tw) a *= 0.5 + 0.5 * Math.sin(now * p.tw + p.ph);
      if (a <= 0.01) continue;
      const s = p.size * (0.45 + 0.55 * k);
      if (p.t === 'g') {
        if (p.streak) { ctx.strokeStyle = `rgba(${p.c},${a * 0.75})`; ctx.lineWidth = Math.max(1, s * 0.28); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p.x - p.vx * p.streak, p.y - p.vy * p.streak); ctx.lineTo(p.x, p.y); ctx.stroke(); }
        ctx.globalAlpha = a; ctx.drawImage(sprite('g', p.c), p.x - s, p.y - s, s * 2, s * 2);
      } else {
        if (p.streak) { ctx.strokeStyle = `rgba(${p.c},${a * 0.5})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x - p.vx * p.streak, p.y - p.vy * p.streak); ctx.lineTo(p.x, p.y); ctx.stroke(); }
        ctx.globalAlpha = a; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(sprite('s', p.c), -s, -s, s * 2, s * 2); ctx.restore();
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';   // 表情符號會吃 fillStyle 的透明度，要先設回不透明
    for (const p of P) {
      if (p.delay > 0 || (p.t !== 'e' && p.t !== 'l')) continue;
      p.ph += dt * 3;
      const a = Math.min(1, p.life / p.max * p.fade), ox = Math.sin(p.ph) * p.sway * (p.t === 'e' ? 1 : 0), oy = p.t === 'l' ? Math.sin(p.ph * 1.3) * p.sway : Math.cos(p.ph) * p.sway * 0.3;
      ctx.globalAlpha = a; ctx.save(); ctx.translate(p.x + ox, p.y + oy);
      if (p.t === 'e') { ctx.rotate(Math.sin(p.ph) * 0.3); ctx.font = `${p.size}px sans-serif`; ctx.fillText(p.ch, 0, 0); }
      else {                                            // 葉子／花瓣：邊轉邊翻面
        ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.ph * 1.7)); const s = p.size;
        ctx.fillStyle = `rgb(${p.c})`; ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(-s * 0.1, -s * 0.75, s, 0); ctx.quadraticCurveTo(-s * 0.1, s * 0.75, -s, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-s * 0.9, 0); ctx.lineTo(s * 0.85, 0); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (flashA > 0.01) {
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(${flashC},${flashA})`; ctx.fillRect(-40, -40, W + 80, H + 80);
      ctx.globalCompositeOperation = 'source-over'; flashA *= Math.pow(0.86, dk);
    } else flashA = 0;
    last = now;
  }

  // 過關慶祝：從位置往外噴星星
  function celebrate(x, y) {
    ring(x, y, 20, 320, 0.7, GOLD, 10);
    burst(x, y, 22, 520, MAGIC);
  }

  function flash(c, a) { flashC = c; flashA = Math.max(flashA, a); }

  return { emit, flash, frame, wand, orb, burst, ring, rune, celebrate, fire, fireHold, fireForm, fireThrow, explosion, hexBlast, meteors, starTrail, magicHand, handSprite, thunder, chain, hammerHold, hammerStrike, hammerImg, hammerFly, hammerHover, hammerSlam, kiHold, kame, love, bigHeart, heartAt, chaos, blade, bladeLine, shield, fireworks, levitate, wind, freeze, icicle, kameBeam, meteorAt, count: () => P.length };
}
