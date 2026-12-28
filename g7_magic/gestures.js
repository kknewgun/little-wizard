// 手勢判斷：吃 MediaPipe 的 21 個手部點，吐出姿勢與施法事件。
// 全部用「影像像素座標」計算（沒有鏡像），距離都用手掌大小當單位，離鏡頭遠近都能用。

const TIPS = [8, 12, 16, 20];
const PIPS = [6, 10, 14, 18];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function readHand(lm, w, h) {
  const p = lm.map(q => ({ x: q.x * w, y: q.y * h }));
  const size = Math.max(dist(p[0], p[9]), dist(p[5], p[17]) * 1.25, 1);
  // 手指伸直：指尖離手腕比第二指節離手腕明顯更遠
  const ext = TIPS.map((t, i) => dist(p[t], p[0]) > dist(p[PIPS[i]], p[0]) * 1.12);
  const n = ext.filter(Boolean).length;
  let pose = 'other';
  if (n === 0) pose = 'fist';
  else if (n >= 3) pose = 'open';
  else if (ext[0] && !ext[2] && !ext[3]) pose = 'point';
  const palm = { x: 0, y: 0 };
  for (const i of [0, 5, 9, 13, 17]) { palm.x += p[i].x / 5; palm.y += p[i].y / 5; }
  return { p, size, ext, pose, palm };
}

function mode(arr) {
  const c = {};
  let best = arr[arr.length - 1], bn = 0;
  for (const v of arr) { c[v] = (c[v] || 0) + 1; if (c[v] > bn) { bn = c[v]; best = v; } }
  return best;
}

export class GestureEngine {
  constructor() { this.cool = 0; this.reset(); }

  reset() {
    this.trail = [];      // 食指尖軌跡
    this.palmH = [];      // 手掌中心軌跡
    this.poseH = [];
    this.lastFist = -1e9;
    this.hold = null;
    this.lastT = -1e9;
    this.tip = null;
  }

  // t：毫秒。enabled：Set（只判斷這幾種）或 null（全部都判斷）
  update(lm, t, w, h, enabled) {
    if (t - this.lastT > 400) this.reset();   // 手離開過鏡頭，舊軌跡不算
    this.lastT = t;
    const hd = readHand(lm, w, h);
    this.poseH.push(hd.pose);
    if (this.poseH.length > 5) this.poseH.shift();
    const pose = mode(this.poseH);

    const raw = hd.p[8];
    this.tip = this.tip
      ? { x: this.tip.x + (raw.x - this.tip.x) * 0.6, y: this.tip.y + (raw.y - this.tip.y) * 0.6 }
      : { x: raw.x, y: raw.y };
    this.trail.push({ x: this.tip.x, y: this.tip.y, t, idx: hd.ext[0] });
    while (this.trail.length && t - this.trail[0].t > 3200) this.trail.shift();
    this.palmH.push({ x: hd.palm.x, y: hd.palm.y, t, open: hd.pose === 'open' });
    while (this.palmH.length && t - this.palmH[0].t > 1600) this.palmH.shift();
    if (pose === 'fist') this.lastFist = t;

    const out = {
      pose, tip: this.tip, palm: hd.palm, size: hd.size, p: hd.p, ext: hd.ext,
      circle: 0, hold: 0, fistRecent: t - this.lastFist < 1000, event: null, data: null,
    };
    if (t < this.cool) { this.hold = null; return out; }
    const on = g => !enabled || enabled.has(g);

    const c = this.circleCheck(hd.size);
    out.circle = Math.min(1, c.prog);

    const still = this.palmMove(300) < hd.size * 0.4;
    if (pose === 'open' && still) {
      if (this.hold == null) this.hold = t;
      out.hold = Math.min(1, (t - this.hold) / 1000);
    } else this.hold = null;

    let ev = null, data = null;
    if (on('burst') && pose === 'open' && t - this.lastFist < 1000) ev = 'burst';
    else if (on('circle') && c.ok) { ev = 'circle'; data = { x: c.cx, y: c.cy, r: c.r }; }
    else if (on('wave') && this.waveCheck(hd.size)) ev = 'wave';
    else if (on('swipe') && c.prog < 0.3 && this.swipeCheck(hd.size)) ev = 'swipe';
    else if (on('shield') && out.hold >= 1) ev = 'shield';

    if (ev) {
      out.event = ev; out.data = data;
      this.cool = t + 1200;
      this.trail = []; this.palmH = []; this.lastFist = -1e9; this.hold = null;
      out.circle = 0; out.hold = 0;
    }
    return out;
  }

  palmMove(ms) {
    const a = this.palmH, last = a[a.length - 1];
    let first = last;
    for (let i = a.length - 1; i >= 0 && last.t - a[i].t <= ms; i--) first = a[i];
    if (last.t - first.t < ms * 0.6) return Infinity;   // 資料還不夠久，不算靜止
    let m = 0;
    for (const q of a) if (last.t - q.t <= ms) m = Math.max(m, dist(q, last));
    return m;
  }

  // 畫圈：繞著軌跡中心累計轉過的角度，接近一整圈而且夠圓就算
  circleCheck(size) {
    const tr = this.trail;
    let best = { prog: 0, ok: false };
    if (tr.length < 8) return best;
    const now = tr[tr.length - 1].t;
    for (const win of [1000, 1500, 2000, 2600, 3200]) {
      const pts = tr.filter(q => now - q.t <= win);
      if (pts.length < 8) continue;
      let cx = 0, cy = 0;
      for (const q of pts) { cx += q.x; cy += q.y; }
      cx /= pts.length; cy /= pts.length;
      let r = 0;
      const rs = pts.map(q => Math.hypot(q.x - cx, q.y - cy));
      for (const v of rs) r += v;
      r /= rs.length;
      if (r < size * 0.35) continue;                   // 太小的抖動不算
      let sd = 0;
      for (const v of rs) sd += (v - r) ** 2;
      const cv = Math.sqrt(sd / rs.length) / r;
      let ang = 0;
      for (let i = 1; i < pts.length; i++) {
        let a = Math.atan2(pts[i].y - cy, pts[i].x - cx) - Math.atan2(pts[i - 1].y - cy, pts[i - 1].x - cx);
        if (a > Math.PI) a -= 2 * Math.PI;
        if (a < -Math.PI) a += 2 * Math.PI;
        ang += a;
      }
      const idxFrac = pts.filter(q => q.idx).length / pts.length;
      let prog = Math.abs(ang) / (2 * Math.PI * 0.9);
      // 夠圓：半徑變化不大、軌跡沒有從中心穿過去（來回揮手會穿過）、不是扁扁一條線
      const nearCenter = rs.filter(v => v < r * 0.4).length / rs.length;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const q of pts) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const aspect = (y1 - y0) / Math.max(1, x1 - x0);
      const round = cv < 0.45 && idxFrac >= 0.6 && nearCenter < 0.1 && aspect > 0.4 && aspect < 2.5;
      const ok = prog >= 1 && round;
      if (!round) prog = Math.min(prog, 0.9) * 0.6;
      if ((ok && !best.ok) || (ok === best.ok && prog > best.prog)) best = { prog, ok, cx, cy, r };
    }
    return best;
  }

  // 揮手：張開手，左右來回至少三趟，而且主要是橫向移動
  waveCheck(size) {
    const a = this.palmH;
    if (a.length < 10) return false;
    const thr = size * 0.45;
    let dir = 0, extx = a[0].x, strokes = 0;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, open = 0;
    for (const q of a) {
      minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
      minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
      if (q.open) open++;
      if (dir === 0) {
        if (Math.abs(q.x - extx) > thr) { dir = Math.sign(q.x - extx); strokes = 1; extx = q.x; }
      } else if ((q.x - extx) * dir > 0) extx = q.x;
      else if (Math.abs(q.x - extx) > thr) { dir = -dir; strokes++; extx = q.x; }
    }
    return strokes >= 3 && open / a.length >= 0.5 && (maxY - minY) < (maxX - minX) * 0.7;
  }

  // 往上揮：食指尖在不到半秒內直直往上移動一大段（手剛進鏡頭那一下不算）
  swipeCheck(size) {
    const tr = this.trail;
    if (tr.length < 6) return false;
    const last = tr[tr.length - 1];
    if (last.t - tr[0].t < 900) return false;
    let k = tr.length - 1;
    while (k > 0 && last.t - tr[k - 1].t <= 450) k--;
    let bestDy = 0, ok = false;
    for (let i = k; i < tr.length - 2; i++) {
      const dy = tr[i].y - last.y, dx = Math.abs(tr[i].x - last.x);
      if (dy <= bestDy) continue;
      let len = 0;
      for (let j = i + 1; j < tr.length; j++) len += dist(tr[j], tr[j - 1]);
      if (dy > size * 1.6 && dx < dy * 0.6 && len < Math.hypot(dx, dy) * 1.3) { ok = true; bestDy = dy; }
    }
    return ok && last.idx;
  }
}

// 鎖定一隻手：畫面裡有別人的手、或把別的東西誤認成手時，不要被搶走。
// 還沒鎖定：挑最大的那隻，而且要連續 3 張畫面都在差不多的位置才算數（閃一下的誤判不理）。
// 已經鎖定：只跟「離上一張位置最近、大小差不多」的那隻；跳太遠或大小差太多的一律不理。
function plausible(lm, hd) {
  let inside = 0;
  for (const q of lm) if (q.x > -0.1 && q.x < 1.1 && q.y > -0.1 && q.y < 1.1) inside++;
  if (inside < 17) return false;
  const p = hd.p;
  for (const b of [1, 5, 9, 13, 17]) {              // 每根手指長度要像手指
    const len = dist(p[b], p[b + 1]) + dist(p[b + 1], p[b + 2]) + dist(p[b + 2], p[b + 3]);
    if (len > hd.size * 2.6 || len < hd.size * 0.1) return false;
  }
  return dist(p[5], p[17]) > hd.size * 0.12;
}

export class HandPicker {
  constructor() { this.lock = null; this.cand = null; }
  pick(list, t, w, h) {
    const minS = Math.min(w, h) * 0.04;             // 太小（太遠）的不算
    const c = [];
    for (const lm of list || []) {
      const hd = readHand(lm, w, h);
      if (hd.size >= minS && plausible(lm, hd)) c.push({ lm, palm: hd.palm, size: hd.size });
    }
    if (this.lock && t - this.lock.t > 800) this.lock = null;
    if (this.lock) {
      const L = this.lock, reach = L.size * (1 + 0.012 * (t - L.t));
      let best = null, bd = Infinity;
      for (const q of c) {
        const d = dist(q.palm, L.palm), ratio = q.size / L.size;
        if (d < reach && ratio > 0.55 && ratio < 1.8 && d < bd) { bd = d; best = q; }
      }
      if (!best) return null;
      this.lock = { palm: best.palm, size: L.size + (best.size - L.size) * 0.3, t };
      return best.lm;
    }
    if (!c.length) { this.cand = null; return null; }
    let big = c[0];
    for (const q of c) if (q.size > big.size) big = q;
    const k = this.cand;
    const same = k && t - k.t < 300 && dist(big.palm, k.palm) < k.size * 1.5 && big.size / k.size > 0.6 && big.size / k.size < 1.6;
    this.cand = { palm: big.palm, size: big.size, t, n: same ? k.n + 1 : 1 };
    if (this.cand.n < 3) return null;
    this.lock = { palm: big.palm, size: big.size, t };
    this.cand = null;
    return big.lm;
  }
}
