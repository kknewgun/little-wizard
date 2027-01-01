// 手勢判斷：吃 MediaPipe 的 21 個手部點，吐出姿勢與施法事件。
// 全部用「影像像素座標」計算（沒有鏡像），距離都用手掌大小當單位，離鏡頭遠近都能用。

const TIPS = [8, 12, 16, 20];
export const HAMMER_FLY = 450;   // 雷神槌從遠處飛到手上要多久（毫秒）
const PIPS = [6, 10, 14, 18];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// 手指本身直不直：指根到指尖的距離 ÷ 每一節加起來的長度（含深度）。伸直約 1，握拳約 0.4。
// 跟「離手腕多遠」不一樣，手指對著鏡頭彎下去、在畫面上變很短的時候也不會看錯。b：指根是第幾點（食指 5、無名指 13、小指 17）
export function straight(lm, b, w, h) {
  const d = (i, j) => Math.hypot((lm[i].x - lm[j].x) * w, (lm[i].y - lm[j].y) * h, ((lm[i].z || 0) - (lm[j].z || 0)) * w);
  return d(b, b + 3) / Math.max(1e-6, d(b, b + 1) + d(b + 1, b + 2) + d(b + 2, b + 3));
}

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

// 手指比愛心：食指尖跟拇指尖交疊、翹在拳頭外面，中指無名指小指收著。
// 跟握拳的差別：握拳時食指尖收在掌心；跟伸食指的差別：伸食指時食指尖離拇指尖很遠。
export function loveSign(p, size) {
  const curl = (b, k) => dist(p[b + 3], p[0]) < dist(p[b + 1], p[0]) * k;      // 指尖沒有比第二節遠很多＝不是張開的手
  const tip = (p[4].y + p[8].y) / 2, top = Math.min(p[10].y, p[14].y, p[18].y); // top：其他三指最高的關節
  return dist(p[4], p[8]) < size * 0.58 && curl(9, 1.32) && curl(13, 1.32) && curl(17, 1.32)
    && p[0].y - tip > size                                                     // 手要舉直：垂下來放鬆的手很像愛心，不能算
    && top - p[4].y > size * 0.21 && top - p[8].y > -size * 0.02               // 拇指和食指要凸出在其他手指上面：鬆鬆的拳頭、拿著東西時不會
    && dist(p[8], p[0]) > dist(p[5], p[0]) * 1.08 && dist(p[4], p[0]) > dist(p[5], p[0]) * 1.08;
}

// 兩手比愛心：兩個食指尖在上面碰在一起、兩個拇指尖在下面碰在一起，中間空一個洞，食指往外拱
export function heartSign(a, b) {
  const s = (a.size + b.size) / 2, A = a.p, B = b.p, mid = i => ({ x: (A[i].x + B[i].x) / 2, y: (A[i].y + B[i].y) / 2 });
  const top = mid(8), bot = mid(4);
  return dist(A[8], B[8]) < s * 0.85 && dist(A[4], B[4]) < s * 0.85 && bot.y - top.y > s * 0.4
    && dist(A[6], B[6]) > dist(A[8], B[8]) + s * 0.12 && dist(a.palm, b.palm) > s * 0.8;
}

function mode(arr) {
  const c = {};
  let best = arr[arr.length - 1], bn = 0;
  for (const v of arr) { c[v] = (c[v] || 0) + 1; if (c[v] > bn) { bn = c[v]; best = v; } }
  return best;
}

const segD = (q, A, B) => {
  const dx = B.x - A.x, dy = B.y - A.y, L2 = dx * dx + dy * dy;
  const u = L2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((q.x - A.x) * dx + (q.y - A.y) * dy) / L2));
  return Math.hypot(q.x - A.x - dx * u, q.y - A.y - dy * u);
};
// 把手指畫的軌跡簡化成折線（D：整個圖形的大小），回傳頂點
function simplify(tr, D) {
  const N = tr.length, eps = D * 0.06, keep = new Uint8Array(N); keep[0] = keep[N - 1] = 1;
  const stack = [[0, N - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    if (b - a < 2) continue;
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = segD(tr[i], tr[a], tr[b]); if (d > md) { md = d; mi = i; } }
    if (md > eps) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  const V = [];
  for (let i = 0; i < N; i++) if (keep[i]) V.push(tr[i]);
  // 尖角畫得圓圓的會變成兩三個靠很近的頂點：合成一個
  for (let i = 1; i < V.length - 2; i++) {
    if (dist(V[i], V[i + 1]) < D * 0.22) { V.splice(i, 2, { x: (V[i].x + V[i + 1].x) / 2, y: (V[i].y + V[i + 1].y) / 2, t: V[i + 1].t }); i = Math.max(0, i - 2); }
  }
  return V;
}

export class GestureEngine {
  constructor() { this.cool = 0; this.solo = true; this.reset(); }   // solo：另一隻手沒有一起張開（槌子只給單手張開用）

  reset() {
    this.openFrom = null; this.lastEv = null; this.wait = false; this.loveUsed = false;
    this.trail = [];      // 食指尖軌跡
    this.starT = [];      // 畫星星用的長軌跡（只有伸食指時才記）
    this.starOff = -1e9;
    this.palmH = [];      // 手掌中心軌跡
    this.poseH = [];
    this.lastFist = -1e9;
    this.hold = null;
    this.lastT = -1e9;
    this.tip = null;
    this.hammer = null;   // 雷神槌（{ t0, ph, arr, grab }）：ph 'fly' 從遠處飛過來 → 'ready' 停在張開的手上 → 'held' 握拳抓住，往下砸就落雷
    this.openT0 = null; this.loveT0 = null; this.closeT0 = null; this.noFist = false;
  }

  // 施法後休息一下（清掉軌跡，避免同一個動作連發）
  rest(t, ms = 1200) {
    if (!(t < this.cool)) this.castT = t;             // 這一招是什麼時候放的
    this.cool = t + ms; this.wait = true; this.lowY = null;
    this.trail = []; this.starT = []; this.palmH = []; this.lastFist = -1e9; this.hold = null; this.starSeen = this.starSeen2 = this.starSeen3 = -1e9; this.loveT0 = null; this.openT0 = null; this.hammer = null; this.ptT0 = null;
  }

  // t：毫秒。enabled：Set（只判斷這幾種）或 null（全部都判斷）。
  // lenient：教學／打怪時只等一種手勢，判定放寬一點。
  update(lm, t, w, h, enabled, lenient = false) {
    const out = this.track(lm, t, w, h);
    return Object.assign(out, this.judge(t, enabled, lenient));
  }

  // 第一步：記錄這一張畫面的手（姿勢、軌跡），不做判定
  track(lm, t, w, h) {
    if (t - this.lastT > 1000) this.reset();   // 手離開鏡頭超過一秒，舊軌跡才作廢（快速揮動時追蹤會斷一下，不能馬上清掉）
    this.lastT = t;
    const hd = readHand(lm, w, h);
    this.poseH.push(hd.pose);
    if (this.poseH.length > 5) this.poseH.shift();
    const pose = mode(this.poseH);

    const raw = hd.p[8];
    this.tip = this.tip
      ? { x: this.tip.x + (raw.x - this.tip.x) * 0.6, y: this.tip.y + (raw.y - this.tip.y) * 0.6 }
      : { x: raw.x, y: raw.y };
    // 握拳 0.3 秒以上之後才伸出食指：從這裡才開始算畫圖（握拳時手的移動，例如砸槌子、甩拳頭，不要跟後面畫的連成一個圈）。
    // 畫到一半偶爾一兩格被看成握拳不受影響（要連續握 0.3 秒）
    if (hd.pose === 'fist') { if (this.fistRun == null) this.fistRun = t; }
    else { if (this.fistRun != null && t - this.fistRun >= 300 && hd.ext[0]) this.trail.length = 0; this.fistRun = null; }
    this.trail.push({ x: this.tip.x, y: this.tip.y, t, idx: hd.ext[0], fist: hd.pose === 'fist' });
    while (this.trail.length && t - this.trail[0].t > 8000) this.trail.shift();
    // 畫星星：只要食指是伸出來的就記（其他手指有沒有收好不管，小朋友常常張著手畫）；食指收起來超過 0.6 秒才重來
    //（辨識偶爾會閃一下把食指看成收起來：那一下用「手掌位置＋剛剛食指相對手掌的位置」補上，線才不會斷）
    if (hd.ext[0]) { this.starT.push({ x: this.tip.x, y: this.tip.y, t }); this.starOff = t; this.tipOff = { x: this.tip.x - hd.palm.x, y: this.tip.y - hd.palm.y }; }
    else if (t - this.starOff > 600) this.starT.length = 0;
    else if (this.tipOff && this.starT.length) this.starT.push({ x: hd.palm.x + this.tipOff.x, y: hd.palm.y + this.tipOff.y, t });
    while (this.starT.length && t - this.starT[0].t > 12000) this.starT.shift();
    this.palmH.push({ x: hd.palm.x, y: hd.palm.y, t, open: hd.pose === 'open', fist: hd.pose === 'fist', size: hd.size });
    while (this.palmH.length && t - this.palmH[0].t > 1600) this.palmH.shift();
    this.lowY = this.lowY == null ? hd.palm.y : Math.max(this.lowY, hd.palm.y);   // 上次落雷之後手最低到哪
    // 握拳要握住至少 0.2 秒才算（辨識在移動中閃一下「握拳」不算，免得畫東西時變成爆炸術）
    // 手垂著（指節比手腕低）時手指自然彎著，很像握拳，不算
    // 放鬆的手、放在畫面最下面休息的手也不算；真的握拳手指是捲起來的
    // noFist：雷神槌砸完、或手上有槌子時，要先把手張開過一次，之後的握拳才算爆炸術（不然砸完手一張開就炸）
    if (hd.pose === 'open') this.noFist = false;
    // 手從下面一路舉上來（0.6 秒內升高兩個手掌以上，或從畫面最下面那一塊舉起來），而且這一刻還在往上：
    // 之前垂著的手指彎彎的很像拳頭，那不算（舉手是要叫雷神槌）；舉的途中也先不算握拳。
    // 手一停下來就不再清：舉好之後拳頭握 0.25 秒就算（一直舉在胸前的握 0.2 秒就算）。握拳往上甩一下（小幅度）不受影響。
    //（v42 以前是「舉上來之後 0.6～0.9 秒內握拳都不算」，結果拳頭從下面舉上來馬上張開，爆炸術放不出來）
    const big = this.palmH.some(q => (t - q.t <= 600 && q.y - hd.palm.y > hd.size * 2) || (t - q.t <= 900 && q.y > h * 0.76 && q.y - hd.palm.y > hd.size));
    const up = this.palmH.some(q => t - q.t <= 150 && q.y - hd.palm.y > hd.size * 0.3);
    if (big && up) { this.riseT = t; this.lastFist = -1e9; }
    const rising = t - (this.riseT || -1e9) < 60, need = t - (this.riseT || -1e9) < 900 ? 250 : 200;
    if (pose === 'fist' && !rising && !this.noFist && !this.hammer && hd.p[9].y < hd.p[0].y + hd.size * 0.2 && hd.palm.y < h * 0.9) { if (this.fistT0 == null) this.fistT0 = t; if (t - this.fistT0 >= need && (straight(lm, 9, w, h) + straight(lm, 13, w, h) + straight(lm, 17, w, h)) / 3 < 0.78) { this.lastFist = t; } } else this.fistT0 = null;

    // 手指比愛心比了多久（辨識閃掉一兩張不算斷）
    if (loveSign(hd.p, hd.size)) { if (this.loveT0 == null) { this.loveT0 = t; this.loveN = this.loveMiss = 0; } this.loveN++; this.loveLast = t; this.lastFist = -1e9; this.fistT0 = null; }
    else { this.loveMiss++; if (t - (this.loveLast || -1e9) > 180) { this.loveT0 = null; this.loveUsed = false; } }
    // 手掌張開了多久、伸食指伸了多久（雷神槌用；只看這一張的姿勢，反應才夠快）
    if (hd.pose === 'open') { if (this.openT0 == null) this.openT0 = t; if (this.openFrom == null) this.openFrom = t; this.openLast = t; } else if (t - (this.openLast || -1e9) > 120) this.openT0 = this.openFrom = null;
    if (pose === 'point') { if (this.ptT0 == null) this.ptT0 = t; } else this.ptT0 = null;
    if (hd.pose !== 'open') { if (this.closeT0 == null) this.closeT0 = t; } else this.closeT0 = null;   // 手沒張開（握著）多久了：抓雷神槌用

    this.cur = { pose, size: hd.size };
    return {
      pose, tip: this.tip, palm: hd.palm, size: hd.size, p: hd.p, ext: hd.ext,
      circle: 0, hold: 0, star: 0, starN: 0, starT0: 0, fistRecent: t - this.lastFist < 1000, event: null, data: null,
      flick: this.flickCheck(hd.size), fast: this.palmSpan(250) > hd.size * 0.6, busyDraw: this.palmSpan(400) > hd.size * (pose === 'point' ? 0.7 : 1.2),
    };
  }

  // 第二步：判定有沒有施法。回傳 { circle, hold, event, data }
  judge(t, enabled, lenient = false) {
    const out = { circle: 0, hold: 0, love: 0, bolt: 0, event: null, data: null };
    if (!this.cur || !this.palmH.length) return out;
    const hd = this.cur, pose = hd.pose;
    const on = g => !enabled || enabled.has(g);
    if (on('thunder')) { if (this.hammerStep(t)) { this.rest(t); this.lowY = null; this.lastEv = 'thunder'; this.noFist = true; this.trail.length = 0; out.event = 'thunder'; return out; } if (this.hammer) this.trail.length = 0; } else this.hammer = null;   // 拿著槌子時的手部軌跡不算畫圖（不然砸完接著畫星星，會跟砸下去的路線連成一個圈）
    if (t < this.cool) { this.hold = null; return out; }
    if (this.wait) {                                  // 剛休息完：休息時手怎麼動都不算，從現在重新開始
      this.wait = false; this.hold = null; if (this.lastEv === 'wave') { const lo = this.palmH.reduce((q, e) => e.open ? e.t : q, 0); this.palmH = this.palmH.slice(-1); this.starT = this.starT.filter(q => q.t > lo); this.trail = this.trail.filter(q => q.t > lo); }   // 休息時已經開始比的下一招要算數（一招接一招才不會卡）；只有揮手要重新揮
        // 握拳要留著：放完一招馬上又握拳，是真的要再放一次爆炸術
    }

    const c = this.circleCheck(hd.size, lenient);
    out.circle = Math.min(1, c.prog);
    // 正在畫星星（已經轉過尖角）：這時候不要把它當成畫圈
    let s = null;
    const guard = this.deck && !on('star') && enabled.size > 0;   // 闖關沒選流星雨：還是要看有沒有尖角（在畫直線、折線），只用來擋誤判，不會放出來。拿掉的話，手亂動變火球、爆炸的次數會多好幾倍
    if (on('star') || guard) {
      s = this.starCheck(hd.size);
      if (s.n >= 1 && t - s.cornerT > 4000) { this.starT.length = 0; s = { prog: 0, ok: false, n: 0 }; }   // 畫到一半停太久：重來
      if (!guard || s.n === 1) { out.star = guard ? 0 : s.prog; out.starN = s.n; out.starT0 = s.t0 || 0; }
      if (s.n >= 1) this.starSeen = t;
      if (s.n >= 3) this.starSeen3 = t;             // 已經三個尖角：一定是星星，不看閃電（閃電的兩個角方向相反，前兩筆就分得出來）
      if (s.n >= 2) this.starSeen2 = t;             // 兩個尖角之間有一筆完整的直線：確定是在畫星星
      if (t - (this.starSeen2 || -1e9) < 1500) { c.ok = false; out.circle = 0; }
      else if (s.n === 1 && t - s.cornerT < 1200 && c.prog < 1.25) c.ok = false;   // 剛轉過一個尖角：多看一下，可能是星星的開頭   // 剛剛還在畫星星：這一秒半內不當成畫圈
    }

    const still = this.palmMove(300) < hd.size * 0.4;
    if (pose === 'open' && still && (this.eager ? !(this.openFrom <= this.shieldT) : this.fresh())) {   // eager：闖關、對戰時護盾不用先收手；但剛開過護盾，要先收一下手才能再開
      if (this.hold == null) this.hold = t;
      out.hold = Math.min(1, (t - this.hold) / 1000);
    } else this.hold = null;

    const drawing = !!s && t - (this.starSeen || -1e9) < 1500;
    const lv = on('love') && !this.loveUsed && this.loveT0 != null && t - this.loveLast < 120 && this.loveN > this.loveMiss * 3 && this.palmSpan(250) < hd.size * 0.8;
    out.love = lv ? Math.min(1, (t - this.loveT0) / 400) : 0;
    let bt = null;
    if (on('chain') && t - (this.starSeen3 || -1e9) > 1500) { bt = this.boltCheck(hd.size, lenient); out.bolt = bt.prog; }
    if (this.deck && !on('chain') && enabled.size > 0 && t - (this.starSeen3 || -1e9) > 1500 && this.boltCheck(hd.size, lenient).ok) { this.trail.length = 0; c.ok = false; if (!on('star')) this.starT.length = 0; }   // 沒選閃電卻畫了閃電：不算，也不要變成火球
    let ev = null, data = null;
    if (s && s.ok && !guard) { ev = 'star'; data = { x: s.cx, y: s.cy, r: s.r }; }
    else if (bt && bt.ok) ev = 'chain';
    else if (out.love >= 1) ev = 'love';
    else if (on('burst') && !this.hammer && pose === 'open' && t - this.lastFist < 1000 && !this.peerRaise(t, hd.size) && !drawing && this.palmSpan(450) < hd.size * 2.6) ev = 'burst';   // 甩掌時手本來就會動，只擋「手在畫面上大範圍移動」的情況   // 正在畫星星就不當成爆炸術
    else if (on('circle') && c.ok && !this.hammer) { ev = 'circle'; data = { x: c.cx, y: c.cy, r: c.r }; }   // 雷神槌在場不算畫圈：手往前伸、握拳抓槌子時食指尖會走出細長的來回
    else if (on('wave') && !(drawing && (pose !== 'open' || s.n >= 3)) && this.waveCheck(hd.size)) ev = 'wave';
    else if (on('swipe') && (lenient ? this.swipeCheck(hd.size, 1200, 1.2) : c.prog < 0.25 && this.swipeCheck(hd.size, 600, 1.4))) ev = 'swipe';
    else if (on('shield') && out.hold >= 1) ev = 'shield';

    if (ev) {
      out.event = ev; out.data = data;
      const hm = ev === 'shield' ? this.hammer : null;   // 開護盾不會把手上的槌子收走
      this.rest(t); this.hammer = hm; if (ev === 'love') this.loveUsed = true;
      out.circle = 0; out.hold = 0; out.star = 0; out.starN = 0; out.love = 0; out.bolt = 0;
    }
    return out;
  }

  // 雷神槌：張開的手往前伸出去（或張開停 1 秒），槌子從遠處飛過來停在手上；飛到之後握拳抓住，再往下砸就是落雷（大範圍）
  // 手掌是「放完上一招之後才張開的」才算數：上一招做完手還張著、放鬆下來，不會又變出下一招
  fresh() { return this.openFrom != null && this.openFrom >= this.cool; }
  // 另一隻手已經張開 0.3 秒以上（在擺護盾、氣功），這隻手是從下面舉上來才張開的：是要一起擺姿勢，不是爆炸術
  //（垂在下面的手指彎彎的很像拳頭）。原地握拳再張開、往上甩一下都不受影響（另一隻手沒張開就不看）
  peerRaise(t, size) {
    const o = this.peer;
    if (!o || o.openT0 == null || t - o.openT0 < 300 || t - o.lastT > 200 || !this.palmH.length) return false;
    const y = this.palmH[this.palmH.length - 1].y;
    return this.palmH.some(q => t - q.t <= 1000 && q.y - y > size * 0.8);
  }
  hammerStep(t) {
    const h = this.hammer;
    if (!this.solo) { this.hammer = null; return false; }
    if (!h) {
      if (t < this.cool || this.wait) return false;
      const y = this.palmH[this.palmH.length - 1].y;
      const kept = this.openFrom != null && this.openFrom <= (this.castT || 0) + 60;               // 放上一招的時候手就張著了
      const again = kept && this.lowY != null && this.lowY - y > this.cur.size * 0.9;      // 剛放完別招、手還張著：把手再舉高就可以召喚
      const held = this.eager && this.openT0 != null && t - Math.max(this.openT0, this.cool + (this.quick ? 0 : 500)) >= (kept ? 300 : 800);   // 闖關、對戰：手張著舉好 0.4 秒也給槌子，不用先收手
      const opened = this.quick ? this.openFrom != null && !kept : this.fresh() && this.openFrom >= this.cool + 500;   // quick：這個角色沒有別的張手招式，放完招一張手就可以叫槌子
        // 剛放完招，手張開放下來不算；要重新舉高（again），或過一下再張開
      // 手伸出去（張開的手 0.6 秒內往鏡頭變大 25% 以上）：馬上召喚。只是張開停著：要停滿 1 秒（張手後很快握拳是爆炸術，不要被槌子搶走）
      const pushed = this.palmH.some(q => t - q.t <= 600 && q.open && this.cur.size > q.size * 1.25);
      if ((opened || again || held) && this.openT0 != null && this.openLast === t && (pushed ? t - this.openT0 >= 150 : t - this.openT0 >= 1000 && this.palmSpan(200) < this.cur.size * 0.45)) this.hammer = { t0: t, ph: 'fly', arr: t + HAMMER_FLY, grab: 0 }; if (this.hammer && this.hammer.t0 === t) this.trail.length = 0;
      return false;
    }
    if (this.ptT0 != null && t - this.ptT0 > 350) { this.hammer = null; return false; }   // 改成伸食指要畫東西：槌子收起來
    h.k = Math.min(1, (t - h.t0) / HAMMER_FLY);       // 飛到哪了（畫圖用）
    if (h.ph !== 'held') {
      // 槌子還在飛就握拳（0.1 秒）：是要放爆炸術（張手→握拳→甩開），槌子飛走，握拳照常算
      if (h.ph === 'fly' && this.closeT0 != null && t - this.closeT0 >= 100) { this.hammer = null; return false; }
      if (t >= h.arr) h.ph = 'ready';
      // 槌子飛到手上之後，才握拳（手沒張開 0.1 秒）才算抓住
      if (h.ph === 'ready' && this.closeT0 != null && this.closeT0 >= h.arr && t - this.closeT0 >= 100) { h.ph = 'held'; h.grab = t; this.lastFist = -1e9; this.fistT0 = null; }
      else if (h.ph === 'ready' && t - h.arr > 5000) this.hammer = null;   // 5 秒沒抓：槌子飛走
      return false;
    }
    // 抓著槌子又把手張開（0.25 秒）：槌子掉了，不算爆炸術
    if (this.openT0 != null && t - this.openT0 >= 250) { this.hammer = null; this.lastFist = -1e9; this.fistT0 = null; return false; }
    if (t - h.grab > 6000) { this.hammer = null; return false; }   // 拿太久沒砸：收起來
    const a = this.palmH, last = a[a.length - 1];
    for (const q of a) {                              // 抓住之後，0.45 秒內往下超過 1.3 個手掌，而且主要是往下
      if (q.t < h.grab || last.t - q.t > 450) continue;
      const dy = last.y - q.y;
      if (dy > q.size * 1.3 && Math.abs(last.x - q.x) < dy * 0.9) return true;
    }
    return false;
  }
  // 這一張看不到手的時候呼叫：砸太快、手砸出畫面外時鏡頭會跟丟，不見之前正在快速往下就算砸了
  lost(t, enabled) {
    const h = this.hammer, a = this.palmH;
    if (!h || h.ph !== 'held' || (enabled && !enabled.has('thunder')) || a.length < 2 || t - this.lastT < 60 || t - this.lastT > 500) return null;
    const last = a[a.length - 1];
    let q = null; for (const k of a) if (k.t >= h.grab && last.t - k.t <= 180 && k !== last) { q = k; break; }
    if (!q) return null;
    const dy = last.y - q.y, v = dy / q.size / Math.max(0.03, (last.t - q.t) / 1000);
    if (dy < q.size * 0.45 || v < 3.5 || Math.abs(last.x - q.x) > dy * 0.9) return null;
    this.rest(t); this.lowY = null; this.lastEv = 'thunder'; this.noFist = true; this.trail.length = 0; return 'thunder';
  }

  // 畫閃電（⚡）：往下一筆、折回來一筆、再往下一筆。兩個角的方向相反（星星的角都往同一邊轉，所以不會搞混）。
  // 最後停一下（0.2 秒）才算；練習時不用停。
  boltCheck(size, lenient) {
    const none = { prog: 0, ok: false }, tr = this.starT;
    if (tr.length < 6) return none;
    const now = tr[tr.length - 1].t;
    let best = none, prev = -1;
    for (const win of lenient ? [1500, 2500, 4000, 6000, 9000] : [1200, 2000, 3000, 3700, 4500]) {
      const pts = tr.filter(q => now - q.t <= win);
      if (pts.length === prev) break;
      prev = pts.length;
      if (pts.length < 6) continue;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const q of pts) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const D = Math.hypot(x1 - x0, y1 - y0);
      if (D < size * 1.3) continue;
      const V = simplify(pts, D);
      while (V.length > 2 && dist(V[V.length - 1], V[V.length - 2]) < D * 0.12) V.splice(V.length - 2, 1);   // 停筆時的小抖動
      const m = V.length - 1, sg = i => ({ x: V[i + 1].x - V[i].x, y: V[i + 1].y - V[i].y, l: dist(V[i], V[i + 1]) });
      const ang = (a, b) => Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) * 180 / Math.PI;
      const zig = (a, b) => { const g = Math.abs(ang(a, b)); return g > 65 && g < 170; };
      const down = a => a.y > -a.l * 0.2;             // 第一、三筆不能往上
      if (m >= 2) { const a = sg(m - 2), b = sg(m - 1); if (a.y > a.l * 0.3 && b.l > D * 0.15 && zig(a, b)) best = { prog: Math.max(best.prog, 0.6), ok: false }; }
      if (m < 3) continue;
      const a = sg(m - 3), b = sg(m - 2), c = sg(m - 1);
      if (!zig(a, b) || !zig(b, c) || Math.sign(ang(a, b)) === Math.sign(ang(b, c))) continue;
      if (!down(a) || !down(c) || a.x * c.x + a.y * c.y < a.l * c.l * 0.4) continue;                         // 第一、三筆差不多同方向
      const H = V[m].y - V[m - 3].y, W = Math.max(a.l, b.l, c.l);
      if (H < size * 0.9 || H < Math.abs(V[m].x - V[m - 3].x) * 0.6 || Math.min(a.l, c.l) < W * 0.3 || b.l < W * 0.2 || b.y < -b.l * 0.6) continue;
      const stop = pts.filter(q => now - q.t <= 200).every(q => dist(q, V[m]) < Math.max(size * 0.22, D * 0.08));
      best = { prog: 0.9, ok: lenient ? c.l > a.l * 0.55 : stop };
      if (best.ok) return best;
    }
    return best;
  }

  // 最近 ms 毫秒內手掌離現在位置最遠多遠（手在大幅移動＝在畫東西，不是握拳甩掌）
  palmSpan(ms) {
    const a = this.palmH, last = a[a.length - 1];
    let m = 0;
    for (const q of a) if (last.t - q.t <= ms) m = Math.max(m, dist(q, last));
    return m;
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

  // 畫五芒星：一筆畫五條線、中間轉四個尖角（每個角大約轉 144 度，而且都往同一邊轉）
  // 做法：取最近幾秒的軌跡，簡化成折線，找出尖角，從現在往回數連續同方向的尖角。
  // 所有門檻都照「這段軌跡本身的大小」算，這樣大星星小星星、角畫得圓一點都一樣認；圓圈不管多大都不會被看成有尖角。
  starCheck(size) {
    let best = { prog: 0, ok: false, n: 0, t0: 0, cornerT: -1e9 };
    const tr = this.starT;
    if (tr.length < 6) return best;
    const now = tr[tr.length - 1].t;
    let prev = -1;
    for (const win of [1300, 2000, 3000, 5000, 7000, 9000, 12000]) {   // 短的那幾段：上一招做完、手移過來的那段路不要算進去
      let a = 0;
      while (a < tr.length && now - tr[a].t > win) a++;
      const cnt = tr.length - a;
      if (cnt === prev) break;                        // 軌跡沒有更長了
      prev = cnt;
      if (cnt < 6) continue;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = a; i < tr.length; i++) { const q = tr[i]; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const D = Math.hypot(x1 - x0, y1 - y0);
      if (D < size * 1.2) continue;                   // 太小的抖動不算
      const r = this.starScan(tr.slice(a), D);
      if ((r.ok && !best.ok) || (r.ok === best.ok && (r.n > best.n || (r.n === best.n && r.prog > best.prog)))) best = r;
      if (best.ok) break;
    }
    return best;
  }
  starScan(tr, D) {
    const res = { prog: 0, ok: false, n: 0, t0: 0, cornerT: -1e9 };
    const minStroke = D * 0.3;
    const V = simplify(tr, D);
    const m = V.length - 1;
    if (m < 2) return res;
    const turn = i => {
      const ax = V[i].x - V[i - 1].x, ay = V[i].y - V[i - 1].y, bx = V[i + 1].x - V[i].x, by = V[i + 1].y - V[i].y;
      return Math.atan2(ax * by - ay * bx, ax * bx + ay * by) * 180 / Math.PI;
    };
    // 從現在往回找尖角（轉 100～163 度，星星的角是 144 度）；方向相反、或幾乎整個折返（>163 度，橢圓兩端、來回揮都是這種）就停
    const cs = [];
    let sign = 0, stop = 0;
    for (let i = m - 1; i >= 1; i--) {
      const a = turn(i), aa = Math.abs(a);
      if (aa > 163) { stop = i; break; }
      if (aa < 100) continue;
      if (sign && Math.sign(a) !== sign) { stop = i; break; }
      if (cs.length === 4) { stop = i; break; }
      sign = Math.sign(a); cs.unshift(i);
    }
    if (!cs.length) return res;
    // 尖角之間的每一筆都要夠長，不夠長就從那裡之後才算
    let first = 0;
    // 每一筆也要是直的（圈圈、橢圓的「角」之間是彎的）：看這一筆中間的點離直線最遠多遠
    // 只看這一筆「中間那一半」：星星的角畫圓了，彎的地方在兩頭；橢圓的邊是中間鼓出去
    const bend = (A, B) => {
      const dx = B.x - A.x, dy = B.y - A.y, L2 = Math.max(1, dx * dx + dy * dy), L = Math.sqrt(L2);
      let md = 0;
      for (const q of tr) if (q.t > A.t && q.t < B.t) { const u = ((q.x - A.x) * dx + (q.y - A.y) * dy) / L2; if (u > 0.25 && u < 0.75) md = Math.max(md, Math.abs((q.x - A.x) * dy - (q.y - A.y) * dx) / L); }
      return md / L;
    };
    for (let k = cs.length - 1; k >= 1; k--) if (dist(V[cs[k]], V[cs[k - 1]]) < minStroke || bend(V[cs[k - 1]], V[cs[k]]) > 0.15) { first = k; stop = cs[k - 1]; break; }
    const c = cs.slice(first), n = c.length;
    if (bend(V[c[n - 1]], V[m]) > 0.18) return res;   // 轉過角之後走的是彎的：不是在畫星星
    const far = (from, a, b) => { let d = 0; for (let j = a; j <= b; j++) d = Math.max(d, dist(V[j], V[from])); return d; };
    const L1 = far(c[0], stop, c[0] - 1), Ln = far(c[n - 1], c[n - 1] + 1, m);
    const mid = [];
    for (let k = 1; k < n; k++) mid.push(dist(V[c[k]], V[c[k - 1]]));
    const ref = mid.length ? mid.slice().sort((p, q) => p - q)[mid.length >> 1] : Math.max(minStroke, L1);
    if (L1 < minStroke * 0.7) return res;             // 第一筆太短：不算開始畫星星
    res.n = n; res.t0 = V[stop].t; res.cornerT = V[c[n - 1]].t;
    res.prog = Math.min(1, (n + Math.min(1, Ln / ref)) / 5);
    if (n === 4) {
      const all = [L1, ...mid, Ln];
      const pts = [V[stop], ...c.map(i => V[i]), V[m]];
      // 真的星星線會互相交叉（五筆裡不相鄰的有五對）；亂晃的折線很少交叉這麼多次
      const X = (p1, p2, p3, p4) => { const o = (a, b, q) => (b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x);
        return o(p1, p2, p3) * o(p1, p2, p4) < 0 && o(p3, p4, p1) * o(p3, p4, p2) < 0; };
      let cross = 0;
      for (let i = 0; i < 5; i++) for (let j = i + 2; j < 5; j++) if (X(pts[i], pts[i + 1], pts[j], pts[j + 1])) cross++;
      // 五筆差不多長、交叉夠多、最後一筆畫回靠近起點的地方、四個角加起來夠尖（標準星星是 576 度）
      // 星星的線會穿過圖形中間；圈圈的線只繞外圍
      const gx = pts.reduce((q, p) => q + p.x, 0) / pts.length, gy = pts.reduce((q, p) => q + p.y, 0) / pts.length, G = { x: gx, y: gy };
      const Rm = pts.reduce((q, p) => q + dist(p, G), 0) / pts.length;
      let through = 0;
      for (let i = 0; i < 5; i++) if (segD(G, pts[i], pts[i + 1]) < Rm * 0.55) through++;
      res.ok = Ln >= ref * 0.6 && Math.min(L1, ...mid) >= Math.max(...all) * 0.5 && cross >= 4 && dist(V[m], V[stop]) < ref * 0.6
        && c.reduce((q, i) => q + Math.abs(turn(i)), 0) >= 480 && through >= 4 && bend(V[stop], V[c[0]]) <= 0.18;
      if (res.ok) {
        res.cx = pts.reduce((q, p) => q + p.x, 0) / pts.length; res.cy = pts.reduce((q, p) => q + p.y, 0) / pts.length;
        res.r = Math.max(...pts.map(p => Math.hypot(p.x - res.cx, p.y - res.cy)));
      }
    }
    return res;
  }

  // 畫圈：繞著軌跡中心累計轉過的角度，接近一整圈而且夠圓就算
  // slow（練習時）：照著魔紋慢慢描也算，最久看 8 秒
  circleCheck(size, slow = false) {
    const tr = this.trail;
    let best = { prog: 0, ok: false };
    if (tr.length < 8) return best;
    const now = tr[tr.length - 1].t;
    for (const win of slow ? [1000, 1500, 2000, 2600, 3200, 4500, 6000, 8000] : [1000, 1500, 2000, 2600, 3200]) {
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
      let ang = 0, turn = 0;
      for (let i = 1; i < pts.length; i++) {
        let a = Math.atan2(pts[i].y - cy, pts[i].x - cx) - Math.atan2(pts[i - 1].y - cy, pts[i - 1].x - cx);
        if (a > Math.PI) a -= 2 * Math.PI;
        if (a < -Math.PI) a += 2 * Math.PI;
        ang += a; turn += Math.abs(a);
      }
      const idxFrac = pts.filter(q => q.idx).length / pts.length;
      let prog = Math.abs(ang) / (2 * Math.PI * 0.9);
      // 夠圓：半徑變化不大、軌跡沒有從中心穿過去（來回揮手會穿過）、不是扁扁一條線
      const nearCenter = rs.filter(v => v < r * 0.4).length / rs.length;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const q of pts) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const aspect = (y1 - y0) / Math.max(1, x1 - x0);
      const round = cv < 0.45 && idxFrac >= 0.6 && nearCenter < 0.1 && turn < Math.abs(ang) * 1.5 && aspect > 0.4 && aspect < 2.5
        && pts.filter(q => q.fist).length / pts.length < 0.12;   // 張手→握拳→甩掌時，食指尖也會繞一小圈，那是爆炸術不是畫圈
      const ok = prog >= 1 && round;
      if (!round) prog = Math.min(prog, 0.9) * 0.6;
      if ((ok && !best.ok) || (ok === best.ok && prog > best.prog)) best = { prog, ok, cx, cy, r };
    }
    return best;
  }

  // 揮手：張開手，左右來回至少三趟，而且主要是橫向移動
  waveCheck(size) { const t = this.palmH[this.palmH.length - 1].t; return this.waveIn(this.palmH, size) || [1100, 900].some(w => this.waveIn(this.palmH.filter(q => t - q.t <= w), size)); }   // 前面還有別招的動作時，只看最近 1.1 秒
  waveIn(a, size) {
    if (a.length < 8) return false;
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

  // 丟出去：手很快地甩一下（0.26 秒內移動超過 1.4 個手掌），或是很快地往鏡頭推（手突然變大三成）。
  // 畫圈那種速度不會到，要真的「甩」才算。
  flickCheck(size) {
    const a = this.palmH;
    if (a.length < 3) return false;
    const last = a[a.length - 1];
    let minS = last.size;
    for (let i = a.length - 2; i >= 0 && last.t - a[i].t <= 320; i--) {
      if (last.t - a[i].t <= 260 && dist(a[i], last) > size * 1.4) return true;
      minS = Math.min(minS, a[i].size);
    }
    return last.size / minS > 1.3;
  }

  // 往上揮：手掌現在的位置，比最近 win 毫秒內「最低的那一下」高出 k 個手掌，而且大致是往上不是往旁邊。
  // 只比「之前最低在哪」跟「現在在哪」：不管手指姿勢、不管速度多快、中間追蹤斷掉幾張也沒關係。
  // 用手掌中心而不是指尖，因為指尖在快速移動或背景雜亂時最容易飄掉。
  swipeCheck(size, win, k) {
    const a = this.palmH;
    if (a.length < 4) return false;
    const last = a[a.length - 1];
    if (last.t - a[0].t < 250) return false;
    let low = null;
    for (let i = a.length - 2; i >= 0 && last.t - a[i].t <= win; i--) if (!low || a[i].y > low.y) low = a[i];
    if (!low) return false;
    const dy = low.y - last.y;
    return dy > size * k && Math.abs(low.x - last.x) < dy * 0.8;
  }
}

// 冰凍術：兩隻手都張開、左右靠在一起（手掌中心相距不到兩個手掌）停 0.6 秒。
// v44 起要兩手都張開：跟風刃起手（兩隻食指）、龜派氣功（上下疊）分開。兩手張開但離很遠是護盾。
export class DuoDetector {
  constructor() { this.start = null; this.cool = 0; }
  update(a, b, t) {
    const close = a && b && a.pose === 'open' && b.pose === 'open' && !a.busyDraw && !b.busyDraw && dist(a.palm, b.palm) < Math.max(a.size, b.size) * 2.0
      && !(Math.abs(a.palm.y - b.palm.y) > Math.max(a.size, b.size) && Math.abs(a.palm.y - b.palm.y) > Math.abs(a.palm.x - b.palm.x) * 1.2);   // 彩虹是左右靠攏，一上一下不算（那是龜派氣功）； 有一隻手還在大動作（畫東西、揮手、甩掌）就不算
    if (close) this.seen = t;
    const gap = t - (this.seen || -1e9);                // 鏡頭偶爾漏一兩格：0.2 秒內不算斷（以前漏一格就從頭算，常常放不出來）
    if (!close && a && b && gap > 200) this.used = false;   // 放過一次要先分開，才能再放
    if (t < this.cool || (!close && (this.start == null || gap > 200)) || this.used) { this.start = null; return { prog: 0, event: null }; }
    if (this.start == null) this.start = t;
    const prog = Math.min(1, (t - this.start) / 600);
    if (prog < 1 || !close) return { prog: Math.min(prog, 0.99), event: null };
    this.start = null; this.used = true; this.cool = t + 1500;
    return { prog: 0, event: 'rainbow' };
  }
}

// 兩隻手一起做的：雙手比心（停 0.4 秒）、龜派氣功（一手在上一手在下像抱著一顆球，集氣 0.5 秒，再往前推出去）
// 跟彩虹（兩手左右靠攏）的差別：龜派氣功是上下疊。a、b：track() 的結果，沒看到給 null
export class PairMagic {
  constructor() { this.cool = 0; this.reset(); }
  reset() { this.heartT = null; this.heartL = -1e9; this.t0 = null; this.offT = 0; this.lostT = 0; this.sz = []; this.ball = null; }
  out(t, event = null, data = null) {
    const k = this.t0 == null ? 0 : Math.min(1, (t - this.t0) / 500), h = this.heartT == null ? 0 : Math.min(1, (t - this.heartT) / 400);
    return { heart: h, kame: k, ready: k >= 1, pow: this.pow(t), ball: this.t0 == null ? null : this.ball, busy: (this.t0 != null && t - this.t0 >= 250) || this.heartT != null, event, data };
  }
  // 集氣多久、威力多大：0.5 秒可以放（0），之後越久越強，再 3 秒集滿（1）
  pow(t) { return this.t0 == null ? 0 : Math.max(0, Math.min(1, (t - this.t0 - 500) / 3000)); }
  fire(t, ev, data) { if (ev === 'kame') { this.kameUsed = true; this.kameL = t; } if (ev === 'kame') data = Object.assign({}, data, { pow: this.pow(t) }); this.reset(); this.cool = t + 900; return this.out(t, ev, data); }
  // on：{ heart, kame } 現在要不要看這兩招
  update(a, b, t, on) {
    if (this.t0 != null && t - (this.upT || t) > 700) this.reset();          // 手都不見一陣子了：集到一半的氣取消，不要擋住下一招
    this.upT = t;
    // 放完氣功手還維持一上一下：要先分開才能再集一次
    const pose = a && b && Math.abs(a.palm.y - b.palm.y) > Math.abs(a.palm.x - b.palm.x) * 1.1 && dist(a.palm, b.palm) < Math.max(a.size, b.size) * 3;
    if (pose) this.kameL = t; else if (t - (this.kameL || -1e9) > 200) this.kameUsed = false;
    if (t < this.cool) { this.reset(); if (a && b && heartSign(a, b)) this.shapeL = t; return this.out(t); }
    // 雙手比心
    const hs = a && b && heartSign(a, b);
    if (hs) this.shapeL = t; else if (t - (this.shapeL || -1e9) > 300) this.used = false;
    if (on.heart && hs && !this.used) {
      if (this.heartT == null) this.heartT = t;
      this.heartL = t; this.t0 = null;
      const data = { x: (a.palm.x + b.palm.x) / 2, y: (a.p[8].y + a.p[4].y) / 2, r: Math.max(a.size, b.size) };
      if (t - this.heartT >= 400) this.used = true;
      if (this.used) return this.fire(t, 'bigheart', data);
      return this.out(t);
    }
    if (t - this.heartL > 200) this.heartT = null;
    if (!on.kame) { this.t0 = null; return this.out(t); }
    // 龜派氣功
    const one = a || b;
    if (!a || !b) {                                   // 推出去時兩隻手常常疊在一起，鏡頭只剩一隻
      if (this.t0 == null) return this.out(t);
      if (!this.lostT) this.lostT = t;
      if (one && one.pose === 'point' && t - this.lostT > 300) { this.reset(); return this.out(t); }   // 剩下那隻手改伸食指：要畫別的了
      if (one && this.ready(t) && t - this.lostT >= 90 && one.size > this.base(t) * 1.12) return this.fire(t, 'kame', this.ball);
      if (t - this.lostT > 900 + 600 * this.pow(t)) this.reset();
      return this.out(t);
    }
    this.lostT = 0;
    const s = Math.max(a.size, b.size), dx = Math.abs(a.palm.x - b.palm.x), dy = Math.abs(a.palm.y - b.palm.y), d = Math.hypot(dx, dy) / s, live = this.t0 != null;
    const c = { x: (a.palm.x + b.palm.x) / 2, y: (a.palm.y + b.palm.y) / 2, r: s, t, s, a: a.palm, b: b.palm };
    if (!live) {
      const bad = h => h.pose === 'fist' || h.pose === 'point';
      if (!this.kameUsed && d < 3 && dy > dx * 1.1 && !bad(a) && !bad(b) && (a.pose === 'open' || b.pose === 'open') && !a.fast && !b.fast) { this.t0 = t; this.offT = 0; this.sz = [c]; this.ball = c; }
      return this.out(t);
    }
    this.sz.push(c); while (this.sz.length && t - this.sz[0].t > 1000) this.sz.shift();
    if (this.ready(t)) {
      const far = this.sz.some(q => t - q.t <= 280 && dist(q, c) > s * 1.1 && dist(q.a, c.a) > s * 0.7 && dist(q.b, c.b) > s * 0.7);   // 兩隻手都要動；只有一隻在動是在放別招
      if (s > this.base(t) * 1.2 || far || (a.flick && b.flick)) return this.fire(t, 'kame', this.ball);
    }
    // 手分開太遠、或已經不是一上一下：半秒內沒推出去就取消
    if (d > 3.6 || dy < dx * 0.6) { if (!this.offT) this.offT = t; if (t - this.offT > 500) { this.reset(); return this.out(t); } } else { this.offT = 0; this.ball = c; }
    if (t - this.t0 > 12000) this.reset();
    return this.out(t);
  }
  ready(t) { return this.t0 != null && t - this.t0 >= 500; }
  // 推出去之前手有多大（取 0.25 秒前那段的中間值）
  base(t) { const v = this.sz.filter(q => t - q.t >= 200).map(q => q.s).sort((p, q) => p - q); return v.length ? v[v.length >> 1] : Infinity; }
}

// 風刃術：兩隻手的食指靠在一起 → 拉開（中間拉出一條線）→ 線拉夠長之後，用力一砍
// a、b：兩隻手 track() 的結果（要有 pose、tip、size、flick），沒看到給 null
// 實機上很容易失敗的地方都放寬了：
//   起手：兩個食指尖靠近就好（不用真的碰到），只要有一隻手被認成「伸食指」、而且都不是張開的手掌
//   拉開：中途不管手指姿勢（拉的時候鏡頭常把姿勢看錯）
//   砍：手快速甩、兩手中間點快速移動，或是砍太快鏡頭跟丟其中一隻手，都算砍出去
export class BladeDetector {
  constructor() { this.cool = 0; this.reset(); }
  reset() { this.state = 0; this.t0 = 0; this.readyT = 0; this.lostT = 0; this.gap = 0; this.mid = []; this.last = null; }   // 0 沒有　1 食指靠在一起　2 拉開中　3 線拉好了
  get active() { return this.state > 0; }
  out(event = null, data = null) {
    const s = this.state;
    return { active: s > 0, ready: s === 3, prog: s === 3 ? 1 : s === 2 ? 0.3 + 0.6 * Math.max(0, Math.min(1, (this.gap - 1) / 1.2)) : s === 1 ? 0.3 : 0, event, data };
  }
  fire(t) { const data = this.last; this.reset(); this.cool = t + 900; return this.out('blade', data); }
  update(a, b, t) {
    const rest = t < this.cool;                       // 休息時可以先把手指靠攏、拉線，只是還不能砍
    if (!a || !b) {                                   // 有一隻手不見了
      if (!this.state) return this.out();
      if (!this.lostT) this.lostT = t;
      if (!rest && this.state === 3 && t - this.readyT > 200 && t - this.lostT >= 100) return this.fire(t);   // 線拉好之後手突然不見 = 砍太快跟丟了
      if (t - this.lostT > 1000) this.reset();
      return this.out();
    }
    this.lostT = 0;
    const size = Math.max(a.size, b.size), gap = this.gap = dist(a.tip, b.tip) / size;
    this.last = { a: a.tip, b: b.tip };
    if (this.state === 0) {
      if (gap < 1.4 && (a.pose === 'point' || b.pose === 'point') && a.pose !== 'open' && b.pose !== 'open') { this.state = 1; this.t0 = t; this.from = [{ x: a.tip.x, y: a.tip.y }, { x: b.tip.x, y: b.tip.y }]; }
    } else if (t - this.t0 > (this.state === 1 ? 3000 : 8000)) this.reset();
    else if (this.state === 1) { if (gap > 1.6) { const m = Math.min(dist(a.tip, this.from[0]), dist(b.tip, this.from[1])) / size; if (m > 0.1) this.state = 2; else if (gap > 2.2) this.reset(); } }   // 兩隻手都有往外拉才算；只有一隻在動，是在畫圈、畫星星
    else if (this.state === 2) { if (gap >= 2.2 && Math.min(dist(a.tip, this.from[0]), dist(b.tip, this.from[1])) < size * 0.2) this.reset(); else if (gap >= 2.2) { this.state = 3; this.readyT = t; this.mid = []; } else if (gap < 1.2) this.state = 1; }
    else {
      const m = { x: (a.tip.x + b.tip.x) / 2, y: (a.tip.y + b.tip.y) / 2, t };
      this.mid.push(m); while (this.mid.length && t - this.mid[0].t > 300) this.mid.shift();
      if (gap < 1.2) this.state = 1;
      else if (!rest && t - this.readyT > 200 && (a.flick || b.flick || this.mid.some(q => q.t >= this.readyT + 150 && dist(q, m) > size * 0.9))) return this.fire(t);
    }
    return this.out();
  }
}

// 鎖定手：畫面裡有別人的手、或把別的東西誤認成手時，不要被搶走。最多同時跟兩隻手。
// 新出現的手：要連續好幾張畫面都在差不多的位置才算數（閃一下的誤判不理）。
// 已經鎖定的手：只跟「離上一張位置最近、大小差不多」的那隻；跳太遠或大小差太多的一律不理。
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
  constructor(n = 2) { this.slots = new Array(n).fill(null); this.cand = null; }
  // 回傳長度 n 的陣列，每格是那隻手的 21 點或 null；同一隻手會一直待在同一格
  pick(list, t, w, h) {
    const minS = Math.min(w, h) * 0.04;             // 太小（太遠）的不算
    let c = [];
    for (const lm of list || []) {
      const hd = readHand(lm, w, h);
      if (hd.size >= minS && plausible(lm, hd)) c.push({ lm, palm: hd.palm, size: hd.size });
    }
    c.sort((a, b) => b.size - a.size);              // 同一隻手被偵測成兩個時，只留大的
    c = c.filter((q, i) => !c.slice(0, i).some(k => dist(q.palm, k.palm) < k.size * 0.8));

    const S = this.slots, out = S.map(() => null);
    for (let i = 0; i < S.length; i++) if (S[i] && t - S[i].t > 800) S[i] = null;
    const pairs = [];
    S.forEach((L, i) => {
      if (!L) return;
      const reach = L.size * (1 + 0.012 * (t - L.t));
      c.forEach((q, j) => { const d = dist(q.palm, L.palm), r = q.size / L.size; if (d < reach && r > 0.55 && r < 1.8) pairs.push({ i, j, d }); });
    });
    pairs.sort((a, b) => a.d - b.d);
    const usedS = new Set(), usedC = new Set();
    for (const p of pairs) {
      if (usedS.has(p.i) || usedC.has(p.j)) continue;
      usedS.add(p.i); usedC.add(p.j);
      const q = c[p.j], L = S[p.i];
      S[p.i] = { palm: q.palm, size: L.size + (q.size - L.size) * 0.3, t };
      out[p.i] = q.lm;
    }
    const free = S.findIndex(L => !L);
    const other = S.find(L => L);
    let rest = c.filter((q, j) => !usedC.has(j));
    if (other) rest = rest.filter(q => q.size / other.size > 0.5 && q.size / other.size < 2);   // 第二隻手要跟第一隻差不多大
    if (free < 0 || !rest.length) { this.cand = null; return out; }
    const k = this.cand;
    const big = (k && t - k.t < 300 && rest.find(q => dist(q.palm, k.palm) < k.size && q.size > rest[0].size * 0.7)) || rest[0];   // 兩隻手差不多大時，盯住同一隻數，不要兩隻跳來跳去
    const same = k && t - k.t < 300 && dist(big.palm, k.palm) < k.size * 1.5 && big.size / k.size > 0.6 && big.size / k.size < 1.6;
    this.cand = { palm: big.palm, size: big.size, t, n: same ? k.n + 1 : 1 };
    if (this.cand.n >= (other ? 5 : 3)) {
      S[free] = { palm: big.palm, size: big.size, t };
      out[free] = big.lm;
      this.cand = null;
    }
    return out;
  }
}
