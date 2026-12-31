// 1. 練習用的魔紋：畫面中間一個發光的圖案，告訴小朋友手要怎麼動（起點、方向、筆順）
// 2. 手畫過的痕跡：練習時會慢慢消失（trail）；魔法寫字時會一直留著（board）
// 座標：手的點都用「鏡頭座標」存，畫的時候才用 S() 換成螢幕座標，畫面轉向或改大小都不會跑掉。

const TAU = Math.PI * 2;
const img = src => { const i = new Image(); i.src = new URL(src, import.meta.url).href; return i; };
const ready = i => i.complete && i.naturalWidth > 0;

export function makeInk({ ctx, W, H, DPR, S, orb }) {
  const rune = img('./fx_rune.webp?v=1'), penta = img('./fx_pentagram.webp?v=1'), hammer = img('./fx_hammer.webp?v=1');
  const sign = { love: img('./sign_love.webp?v=1'), bigheart: img('./sign_heart.webp?v=1'), kame: img('./sign_kame.webp?v=1'), push: img('./sign_push.webp?v=1') };   // 手勢示範圖

  // ---------- 魔紋 ----------
  const place = () => ({ x: W() / 2, y: H() * 0.42, r: Math.min(W() * 0.34, H() * 0.25) });
  const starPts = c => Array.from({ length: 6 }, (_, k) => { const a = -Math.PI / 2 + k * 4 * Math.PI / 5; return { x: c.x + c.r * Math.cos(a), y: c.y + c.r * Math.sin(a) }; });
  const boltPts = c => [[0.3, -0.95], [-0.38, 0.1], [0.36, -0.05], [-0.28, 0.95]].map(([x, y]) => ({ x: c.x + x * c.r, y: c.y + y * c.r }));
  function alongPoly(p, u) { const n = p.length - 1, k = Math.min(n - 1, Math.floor(u * n)), f = u * n - k; return { x: p[k].x + (p[k + 1].x - p[k].x) * f, y: p[k].y + (p[k + 1].y - p[k].y) * f }; }
  const line = (pts, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke(); };
  function arrow(p, a, s) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a); ctx.fillStyle = 'rgba(255,250,225,.95)'; ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.7, -s * 0.75); ctx.lineTo(-s * 0.7, s * 0.75); ctx.fill(); ctx.restore(); }
  function label(p, t, s) { ctx.font = `900 ${Math.round(s)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = s * 0.25; ctx.strokeStyle = 'rgba(30,10,70,.9)'; ctx.lineJoin = 'round'; ctx.fillStyle = '#fff3b8'; ctx.strokeText(t, p.x, p.y); ctx.fillText(t, p.x, p.y); }
  function emoji(p, ch, s, a = 1) { ctx.save(); ctx.globalAlpha = a; ctx.font = `${Math.round(s)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(ch, p.x, p.y); ctx.restore(); }
  // 圓形魔法陣底圖（透明底；圓的半徑是圖的 0.385）
  function runeDisc(c, r, a, rot) {
    if (!ready(rune)) return;
    const s = r / 0.385;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.translate(c.x, c.y); ctx.rotate(rot);
    ctx.drawImage(rune, -s / 2, -s / 2, s, s); ctx.restore();
  }
  // 會跑的光點＋尾巴：f(u) 給 0~1 的位置
  function comet(f, u, r, col) { for (let k = 10; k >= 0; k--) { const v = u - k * 0.012; if (v < 0) continue; const p = f(v); orb(p.x, p.y, r * (0.34 - k * 0.022), col, 0.9 - k * 0.075); } }

  function guide(id, now) {
    const c = place(), r = c.r, t = now / 1000, puls = 0.75 + 0.25 * Math.sin(t * 3);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (id === 'circle') {                              // 沿著圓陣外圈畫一圈
      const f = u => ({ x: c.x + r * Math.sin(u * TAU), y: c.y - r * Math.cos(u * TAU) });
      runeDisc(c, r, 0.6, 0);
      ctx.strokeStyle = `rgba(255,190,90,${0.3 * puls})`; ctx.lineWidth = r * 0.13; ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,200,.85)'; ctx.lineWidth = 3; ctx.setLineDash([r * 0.09, r * 0.09]); ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      for (const u of [0.17, 0.5, 0.83]) arrow(f(u), u * TAU, r * 0.085);
      comet(f, (t / 2.8) % 1, r, '255,200,110'); label({ x: c.x, y: c.y - r * 0.8 }, '從這裡開始', Math.max(15, r * 0.13)); orb(c.x, c.y - r, r * 0.2 * puls, '255,255,255', 0.9);
    } else if (id === 'star') {                         // 五芒星筆順（素材圖裡星星的半徑是圖的 0.348）
      const p = starPts(c), s = r / 0.348;
      if (ready(penta)) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(penta, c.x - s / 2, c.y - s * 0.4975, s, s); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      line(p, `rgba(255,240,190,${0.55 * puls})`, 3);
      for (let k = 0; k < 5; k++) { const a = p[k], b = p[k + 1]; arrow({ x: a.x + (b.x - a.x) * 0.27, y: a.y + (b.y - a.y) * 0.27 }, Math.atan2(b.y - a.y, b.x - a.x), r * 0.065); }
      comet(u => alongPoly(p, u), (t / 5.5) % 1, r, '255,226,122');
      for (let k = 0; k < 5; k++) label({ x: c.x + (p[k].x - c.x) * 1.17, y: c.y + (p[k].y - c.y) * 1.17 }, String(k + 1), Math.max(17, r * 0.17));
    } else if (id === 'blade') {                        // 兩指從中間往外拉一條線，再往下砍
      const u = (t / 3) % 1, k = Math.min(1, u / 0.55), g = r * (0.12 + 1.05 * k), dy = u > 0.68 ? Math.min(1, (u - 0.68) / 0.16) * r * 0.75 : 0;
      line([{ x: c.x - r * 1.17, y: c.y }, { x: c.x + r * 1.17, y: c.y }], 'rgba(150,255,220,.22)', r * 0.12);
      arrow({ x: c.x - r * 1.3, y: c.y }, Math.PI, r * 0.09); arrow({ x: c.x + r * 1.3, y: c.y }, 0, r * 0.09); arrow({ x: c.x, y: c.y + r * 0.8 }, Math.PI / 2, r * 0.09);
      line([{ x: c.x - g, y: c.y + dy }, { x: c.x + g, y: c.y + dy }], 'rgba(210,255,240,.95)', 5);
      emoji({ x: c.x - g - r * 0.16, y: c.y + dy }, '👉', r * 0.32); emoji({ x: c.x + g + r * 0.16, y: c.y + dy }, '👈', r * 0.32);
    } else if (id === 'wave') {                         // 左右來回
      const f = u => ({ x: c.x - r * 1.1 + u * r * 2.2, y: c.y - Math.sin(u * Math.PI) * r * 0.3 }), pts = Array.from({ length: 25 }, (_, i) => f(i / 24));
      line(pts, `rgba(150,255,170,${0.32 * puls})`, r * 0.16); line(pts, 'rgba(225,255,225,.8)', 3);
      arrow({ x: c.x - r * 1.22, y: c.y + r * 0.08 }, Math.PI * 0.8, r * 0.1); arrow({ x: c.x + r * 1.22, y: c.y + r * 0.08 }, Math.PI * 0.2, r * 0.1);
      const p = f(0.5 - 0.5 * Math.cos(t * 5)); orb(p.x, p.y, r * 0.5, '150,255,170', 0.7); emoji(p, '🖐️', r * 0.5);
    } else if (id === 'thunder') {                      // 張開手往前伸 → 槌子從遠處飛過來 → 握拳抓住 → 往下砸
      const u = (t / 3) % 1, k = u < 0.55 ? 0 : Math.min(1, ((u - 0.55) / 0.13) ** 2), a = c.y - r * 0.15, y = a + r * 0.95 * k;
      const f = Math.max(0, Math.min(1, (u - 0.1) / 0.2)), grab = u >= 0.42;   // f：槌子飛過來的進度
      line([{ x: c.x, y: a }, { x: c.x, y: c.y + r * 1.1 }], `rgba(130,170,255,${0.35 * puls})`, r * 0.16); arrow({ x: c.x, y: c.y + r * 1.2 }, Math.PI / 2, r * 0.12);
      emoji({ x: c.x, y }, grab ? '✊' : '🖐️', r * 0.55 * (grab ? 1 : 1 + 0.4 * Math.min(1, u / 0.1)));   // 手往前伸：變大
      if (u < 0.12) label({ x: c.x, y: c.y - r * 1.35 }, '手往前伸！', Math.max(17, r * 0.17));
      if (f > 0 && ready(hammer)) {
        const e = f * f, fx0 = c.x + r * 1.5, fy0 = c.y - r * 1.7, hy = y - (grab ? 0 : r * 0.35 + Math.sin(t * 6) * r * 0.04);
        const x = fx0 + (c.x - fx0) * e, yy = fy0 + (hy - fy0) * e, h = r * 1.35 * (0.3 + 0.7 * e), w = h * hammer.naturalWidth / hammer.naturalHeight;
        orb(x, yy - h * 0.5, h * 0.6, '130,170,255', 0.7); ctx.save(); ctx.translate(x, yy); ctx.rotate((1 - e) * TAU * 1.5); ctx.drawImage(hammer, -w / 2, -h * 0.7, w, h); ctx.restore();
      }
      if (u > 0.3 && u < 0.42) label({ x: c.x, y: c.y - r * 1.35 }, '握拳抓住！', Math.max(17, r * 0.17));
      if (u > 0.68 && u < 0.82) { const z = [0, 0.3, -0.15, 0.2, 0].map((q, i) => ({ x: c.x + q * r, y: c.y - r * 1.3 + i * r * 0.6 })); line(z, 'rgba(140,175,255,.5)', r * 0.14); line(z, 'rgba(255,255,255,.95)', 4); }
    } else if (id === 'chain') {                        // 閃電的筆順：往下、折回來、再往下
      const p = boltPts(c);
      line(p, `rgba(110,160,255,${0.35 * puls})`, r * 0.17); line(p, 'rgba(225,235,255,.9)', 4);
      for (let k = 0; k < 3; k++) arrow({ x: (p[k].x + p[k + 1].x) / 2, y: (p[k].y + p[k + 1].y) / 2 }, Math.atan2(p[k + 1].y - p[k].y, p[k + 1].x - p[k].x), r * 0.085);
      comet(u => alongPoly(p, u), (t / 3) % 1, r, '150,190,255'); orb(p[0].x, p[0].y, r * 0.2 * puls, '255,255,255', 0.9);
      [[0.2, -0.06], [-0.2, 0], [0.22, 0]].forEach(([x, y], k) => label({ x: p[k].x + x * r, y: p[k].y + y * r }, String(k + 1), Math.max(17, r * 0.17)));
    } else if (sign[id]) {                              // 手指愛心、雙手比心、龜派氣功：放一張手勢示範圖
      const push = id === 'kame' && (t / 3) % 1 > 0.6, im = push ? sign.push : sign[id], q = r * (push ? 1.12 : 0.98);
      runeDisc(c, r * 1.25, 0.6 * puls, t * 0.2);
      if (ready(im)) { ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(c.x, c.y, q, 0, TAU); ctx.save(); ctx.clip(); ctx.drawImage(im, c.x - q, c.y - q, q * 2, q * 2); ctx.restore(); ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(255,226,122,.9)'; ctx.lineWidth = 4; ctx.stroke(); }
      if (id === 'kame') { const k = push ? 1 : ((t / 3) % 1) / 0.6; if (!push) orb(c.x, c.y, r * 0.55 * k, '110,200,255', 0.95); label({ x: c.x, y: c.y + r * 1.2 }, push ? '往前推出去！' : '像抱著一顆球，集氣…', Math.max(18, r * 0.17)); }
    } else {                                            // 停住不動的手勢：把手放進魔法陣裡
      runeDisc(c, r, 0.75 * puls, t * 0.25);
      if (id === 'burst') emoji(c, t % 1.6 < 0.9 ? '✊' : '🖐️', r * (t % 1.6 < 0.9 ? 0.7 : 1));
      else if (id === 'rainbow') { const g = r * (0.32 + 0.5 * (0.5 + 0.5 * Math.cos(t * 2.4))); emoji({ x: c.x - g, y: c.y }, '🤚', r * 0.6); emoji({ x: c.x + g, y: c.y }, '✋', r * 0.6); }
      else { emoji({ x: c.x - r * 0.62, y: c.y }, '🤚', r * 0.75, 0.9); emoji({ x: c.x + r * 0.62, y: c.y }, '✋', r * 0.75, 0.9); }   // 護盾：兩隻手都張開
    }
    ctx.restore();
  }

  // ---------- 練習的痕跡：慢慢消失 ----------
  const FADE = 4000, trails = [[], []];
  function trailAdd(i, p, t) { const a = trails[i], l = a[a.length - 1]; a.push({ x: p.x, y: p.y, t, cut: !l || t - l.t > 250 }); }
  function trailDraw(now, col = '255,220,120') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    for (const a of trails) {
      while (a.length && now - a[0].t > FADE) a.shift();
      // 依「多久以前畫的」分成一段一段，越舊越淡（一段一條線，接縫才不會出現一顆一顆的亮點）
      for (let i = 0; i < a.length - 1;) {
        const b = Math.floor((now - a[i].t) / 250); let j = i + 1; const pts = [S(a[i])];
        while (j < a.length && !a[j].cut) { pts.push(S(a[j])); if (Math.floor((now - a[j].t) / 250) !== b) break; j++; }
        if (pts.length > 1) { const k = Math.max(0, 1 - (now - a[i].t) / FADE); line(pts, `rgba(${col},${0.38 * k})`, 18); line(pts, `rgba(255,255,255,${0.95 * k})`, 5); }
        i = Math.max(i + 1, j);
      }
    }
    ctx.restore();
  }
  const trailClear = () => { trails[0].length = trails[1].length = 0; };

  // ---------- 魔法寫字：留痕，不消失 ----------
  const COLS = ['255,210,77', '107,208,255', '255,125,190', '125,255,138', '213,139,255', '255,150,80'];
  const board = document.createElement('canvas'), bx = board.getContext('2d');
  let done = [], pens = [null, null], nCol = 0, key = '', wipe = 0;
  let fade = false; const KEEP = 4000, GONE = 10000;     // 慢慢消失：寫完一筆先留 4 秒，再花 6 秒淡掉
  function strokeOn(g, st) {
    const p = st.pts.map(S); if (!p.length) return;
    const path = () => { g.beginPath(); g.moveTo(p[0].x, p[0].y); if (p.length === 1) g.lineTo(p[0].x + 0.1, p[0].y); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2); if (p.length > 1) g.lineTo(p[p.length - 1].x, p[p.length - 1].y); };
    const w = Math.max(7, Math.min(W(), H()) * 0.016);
    g.save(); g.lineCap = g.lineJoin = 'round'; path();
    g.strokeStyle = `rgba(${st.col},.16)`; g.lineWidth = w * 3.6; g.stroke();
    g.strokeStyle = `rgba(${st.col},.95)`; g.lineWidth = w * 1.5; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = w * 0.6; g.stroke(); g.restore();
  }
  function bake() {                                     // 寫好的筆畫先畫在另一張圖上，字再多也不會變慢
    const o = S({ x: 0, y: 0 }), e = S({ x: 100, y: 0 }), k = [W(), H(), DPR(), o.x, o.y, e.x].join();
    if (k === key) return;
    key = k; board.width = Math.round(W() * DPR()); board.height = Math.round(H() * DPR()); bx.setTransform(DPR(), 0, 0, DPR(), 0, 0);
    for (const st of done) strokeOn(bx, st);
  }
  function lift(i, now) {
    const st = pens[i]; pens[i] = null; if (!st) return;
    const end = st.last; while (st.pts.length > 6 && end - st.pts[st.pts.length - 1].t < 70) st.pts.pop();   // 收手指那一下的小勾勾不要
    st.t0 = now; if (fade) done.push(st); else { bake(); done.push(st); strokeOn(bx, st); }
  }
  // st：這隻手（track 的結果，加上 idx/ring/pinky 三根手指直不直）或 null。食指直＝下筆；食指彎起來（握拳）或整隻手張開＝抬筆
  // 下筆要很直才算（0.85），寫到一半放寬（0.68），才不會手往下寫、手指對著鏡頭時被當成握拳而斷掉換色
  const nOn = [0, 0];
  function pen(i, st, now) {
    let p = pens[i];
    const pt = st && st.idx > (p ? 0.68 : 0.85) && !(st.ring > 0.85 && st.pinky > 0.85);
    nOn[i] = pt ? nOn[i] + 1 : 0;
    // 看得到手但食指彎著：0.22 秒就抬筆。鏡頭跟丟（看不到手）：等 0.6 秒，回來就接著同一筆寫
    if (p && st && !pt) p.off = p.off || now; else if (p && pt) p.off = 0;
    if (p && ((p.off && now - p.off > 220) || now - p.last > 700 || (!st && now - p.last > 600))) { lift(i, now); p = null; }
    if (!pt) return;
    const raw = st.p[8], l = p && p.tip;                // 用這一筆自己的平滑位置：從下筆的地方開始算，才不會從上一筆的位置拖一條小勾過來
    if (l && Math.hypot(raw.x - l.x, raw.y - l.y) > st.size * 3) { lift(i, now); p = null; }   // 突然跳很遠：不要拉出一條怪線
    if (!p) { if (nOn[i] < 3) return; p = pens[i] = { col: COLS[nCol++ % COLS.length], pts: [], last: now, off: 0, tip: { x: raw.x, y: raw.y } }; }
    p.last = now; p.tip.x += (raw.x - p.tip.x) * 0.55; p.tip.y += (raw.y - p.tip.y) * 0.55;
    const q = p.pts[p.pts.length - 1];
    if (!q || Math.hypot(p.tip.x - q.x, p.tip.y - q.y) > st.size * 0.025) p.pts.push({ x: p.tip.x, y: p.tip.y, t: now });
  }
  function boardDraw(now) {
    let a = 1;
    if (wipe) { a = 1 - (now - wipe) / 450; if (a <= 0) { wipe = 0; done = []; key = ''; a = 1; } }
    if (fade) {
      done = done.filter(st => now - st.t0 < GONE);
      for (const st of done) { ctx.globalAlpha = a * Math.min(1, (GONE - (now - st.t0)) / (GONE - KEEP)); strokeOn(ctx, st); }
    } else { bake(); ctx.globalAlpha = a; ctx.drawImage(board, 0, 0, W(), H()); }
    ctx.globalAlpha = 1;
    for (const p of pens) if (p) strokeOn(ctx, p);
  }
  function boardWipe(now) { const had = done.length + pens.filter(Boolean).length; lift(0, now); lift(1, now); if (had && !wipe) wipe = now; return had > 0; }
  function setFade(on, now) { fade = on; for (const st of done) st.t0 = now; key = ''; }   // 切換時：已經寫好的字從現在開始算
  function boardReset() { done = []; pens = [null, null]; nCol = 0; key = ''; wipe = 0; }

  return { guide, trailAdd, trailDraw, trailClear, pen, penDown: i => !!pens[i], boardDraw, boardWipe, boardReset, setFade, strokes: () => done.length, dots: () => trails[0].length + trails[1].length };
}
