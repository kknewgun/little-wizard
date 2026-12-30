// 魔法闖關：怪物源源不絕從遠方走過來，任何魔法都能打，各有各的用處：
//   火球（丟出去）：打最靠近的那一隻，傷害最高（3）
//   爆炸術：炸最靠近的兩隻（各 2）
//   風之術：全部吹退一大段，順便各扣 1
//   風刃術：橫掃全部（各 2）
//   落雷（雷神槌）：劈最危險的一隻（5）　連鎖閃電：最近五隻（各 2）　流星雨：全部（各 3）
//   龜派氣功：貫穿最靠近的三隻（各 4）　手指愛心：迷住最靠近的三隻 4 秒不會動（各 1）　雙手大愛心：補一顆心（20 秒一次）、全部各扣 1
//   護盾：怪物撞上來會被擋死　　彩虹（集滿才能放）：全場清空
// 打死加分，殺夠數量過關，下一關更快、更多、更硬；每三關最後有大魔王。
// 怪物走到面前沒被擋住就扣一顆心，心沒了結算分數。
// 遊戲有自己的時鐘：看不到手的時候整個暫停，小朋友離開一下不會被偷打。

// look：給著色器畫暗影怪用（c 眼睛與輪廓光的顏色）；ch：沒有 WebGL 時退回用的表情符號
// 特別的行為：sway 左右飄的幅度（倍數）、split 死掉分裂成幾隻什麼、stopZ 走到這裡就停住不再靠近、summon 每幾秒叫一隻什麼出來
const KINDS = {
  imp:      { ch: '👾', hp: 1, pts: 10, speed: 1,    look: { c: '170,120,255' } },
  bat:      { ch: '🦇', hp: 1, pts: 10, speed: 1.2,  look: { c: '255,90,90', wings: 1, scale: 0.8 } },
  wolf:     { ch: '🐺', hp: 1, pts: 15, speed: 1.8,  look: { c: '255,220,90', horns: 1, scale: 0.75 } },                       // 衝很快
  ghost:    { ch: '👻', hp: 1, pts: 15, speed: 0.9,  look: { c: '150,220,255', pale: 1 } },
  spider:   { ch: '🕷️', hp: 2, pts: 25, speed: 0.8,  look: { c: '130,255,120', horns: 1, mouth: 1 } },
  wisp:     { ch: '🧚', hp: 1, pts: 20, speed: 1,    sway: 3.2, look: { c: '255,140,255', wings: 1, pale: 1, scale: 0.7 } },    // 左右飄很大
  pumpkin:  { ch: '🎃', hp: 2, pts: 25, speed: 0.8,  look: { c: '255,150,40', mouth: 1, scale: 1.1 } },
  slime:    { ch: '🦠', hp: 2, pts: 20, speed: 0.8,  split: ['slimelet', 2], look: { c: '120,255,160', mouth: 1, scale: 1.15 } }, // 打死會分裂成兩隻小的
  alien:    { ch: '👽', hp: 3, pts: 35, speed: 0.9,  look: { c: '90,255,230', horns: 1, scale: 1.05 } },
  witch:    { ch: '🧙', hp: 2, pts: 40, speed: 0.7,  stopZ: 0.42, summon: ['bat', 5], look: { c: '200,120,255', horns: 1, pale: 1 } }, // 停在遠處一直叫蝙蝠出來
  golem:    { ch: '🗿', hp: 5, pts: 60, speed: 0.5,  look: { c: '220,180,120', horns: 1, mouth: 1, scale: 1.5 } },              // 很慢很硬
  slimelet: { ch: '🦠', hp: 1, pts: 5,  speed: 1.1,  look: { c: '120,255,160', scale: 0.6 } },
  dragon:   { ch: '🐉', hp: 8, pts: 100, speed: 0.3,  boss: true, look: { c: '255,70,40', wings: 1, horns: 1, mouth: 1 } },
  giant:    { ch: '👹', hp: 12, pts: 140, speed: 0.22, boss: true, look: { c: '255,190,60', horns: 1, mouth: 1, scale: 1.25 } },
  lich:     { ch: '💀', hp: 7, pts: 160, speed: 0.25, boss: true, summon: ['imp', 3.5], look: { c: '120,255,200', pale: 1, horns: 1, mouth: 1 } },
};
const ORDER = ['imp', 'bat', 'wolf', 'ghost', 'spider', 'wisp', 'pumpkin', 'slime', 'alien', 'witch', 'golem'];
const BOSSES = [['dragon', '噴火龍'], ['giant', '巨人'], ['lich', '巫妖王']];
export const RAINBOW_NEED = 6;
export const SLASH_ON = false;   // 手刀模式：使用者 12/28 要求拿掉（程式留著，改 true 就回來）
export const SLASH_NEED = 10, SLASH_SECS = 15;   // 打死 10 隻 → 15 秒手刀模式：手快速切過的怪物都會死（像切水果）

export function levelCfg(n) {
  return {
    pool: ORDER.slice(0, Math.min(ORDER.length, n)),
    travel: Math.max(7, 15.5 - n),              // 從出現走到面前要幾秒（越後面越快）
    gap: Math.max(1.5, 4.8 - n * 0.4),          // 每隔幾秒來一隻
    maxOn: Math.min(6, 2 + Math.floor(n / 2)),  // 畫面上最多幾隻
    goal: Math.min(20, 4 + n * 2),              // 打死幾隻過關
    boss: n % 3 === 0,
  };
}

// api：{ W(), H(), ctx, fx, speak, toast, tone, chime, fanfare, shake(px), fire(from, r, target), explode(x, y, r), blade(a, b, target), shield(caster),
//        monster(o)（交給著色器畫，回傳 false 表示要自己畫）, hud(), over(result), best(), saveBest(n) }
export function makeAdventure(api) {
  const g = { level: 1, score: 0, hearts: 5, kills: 0, goal: 5, rainbow: 0, shieldUntil: -1, phase: 'idle', t: 0, nextSpawn: 0,
    mons: [], floats: [], todo: [], bossOut: false, tipShield: false, cfg: levelCfg(1), id: 0,
    slashCharge: 0, slashUntil: -1, slashShown: 0, sw: [[], []], swLast: [null, null], cuts: [] };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const at = (dt, fn) => g.todo.push({ at: g.t + dt, fn });
  const alive = m => m.state !== 'dying';
  const nearest = n => g.mons.filter(alive).sort((a, b) => b.z - a.z).slice(0, n);

  function pos(m) {
    const W = api.W(), H = api.H(), sway = Math.sin(g.t * 1.3 + m.ph) * W * 0.035 * (m.sway || 1) * (1 - m.z * 0.6);
    return { x: W * m.lane + sway, y: H * (0.17 + 0.43 * m.z), size: Math.min(W, H) * (0.085 + 0.17 * m.z) * (m.boss ? 1.8 : 1) };
  }

  function start() {
    g.level = 1; g.score = 0; g.hearts = 5; g.rainbow = 0; g.t = 0; g.healAt = 0; g.todo = []; g.floats = []; g.tipShield = false;
    g.slashCharge = 0; g.slashUntil = -1; g.sw = [[], []]; g.cuts = [];
    startLevel();
  }
  function startLevel() {
    g.cfg = levelCfg(g.level); g.kills = 0; g.goal = g.cfg.goal; g.mons = g.level === 1 ? [] : g.mons.filter(m => m.state === 'dying'); g.bossOut = false; if (g.level === 1) g.shieldUntil = -1;
    g.phase = 'intro'; g.nextSpawn = g.t + (g.level === 1 ? 2.4 : 0.9);          // 第一關留時間聽說明，後面的關卡馬上接著來
    api.toast(`第 ${g.level} 關`);
    api.speak(g.level === 1 ? '怪物來攻打魔法城堡了！用你學會的魔法保護城堡！什麼魔法都可以用喔！'
      : g.cfg.boss ? `第${g.level}關！最後有大魔王喔，加油！`
      : g.level <= ORDER.length ? `第${g.level}關！有新的怪物出現了！` : `第${g.level}關！怪物越來越快了，加油！`);
    api.tone(392, 0.2, 'triangle', 0.12); api.tone(523, 0.3, 'triangle', 0.12, 0.15);
    at(g.level === 1 ? 2.2 : 0.8, () => { if (g.phase === 'intro') g.phase = 'play'; });
    api.hud();
  }

  function spawn(kind, at0) {
    const k = KINDS[kind], hp = k.hp + (k.boss ? Math.floor(g.level / 3) * 2 - 2 : Math.floor((g.level - 1) / 6));   // 越後面越硬
    let lane = rnd(0.16, 0.84);
    for (let i = 0; i < 6 && g.mons.some(m => m.z < 0.3 && Math.abs(m.lane - lane) < 0.16); i++) lane = rnd(0.16, 0.84);   // 別跟剛出來的疊在一起
    g.mons.push({ id: ++g.id, kind, ch: k.ch, look: k.look, hp, hp0: hp, pts: k.pts, speed: k.speed, boss: !!k.boss,
      lane: k.boss ? 0.5 : at0 ? Math.max(0.1, Math.min(0.9, at0.lane)) : lane, z: at0 ? at0.z : 0, ph: rnd(0, 6.28), state: 'walk', bornT: g.t, hitT: -9, dieT: -9, fly: 0,
      sway: k.sway || 1, split: k.split, stopZ: k.stopZ, summon: k.summon, nextSummon: g.t + (k.summon ? k.summon[1] : 0) });
  }

  // 施法。info：{ from:{x,y}（螢幕座標）, r, caster, a, b（風刃的兩端） }
  function cast(id, info = {}) {
    if (g.phase !== 'play' && g.phase !== 'intro' && g.phase !== 'clear') return;
    if (id === 'shield') {
      g.shieldUntil = g.t + 3.8; api.shield(info.caster || 0);
    } else if (id === 'rainbow') {
      if (g.rainbow < RAINBOW_NEED) return;
      g.rainbow = 0; api.fx.rainbow();
      at(0.8, () => { for (const m of g.mons.filter(alive)) hit(m, m.boss ? 3 : 99, 0); });
    } else if (id === 'circle') {                   // 火球：最靠近的一隻，傷害 3
      const m = nearest(1)[0], from = info.from || { x: api.W() / 2, y: api.H() * 0.7 };
      if (!m) { api.fire(from, info.r || 26); return; }
      m.state = 'stun'; const p = pos(m);
      api.fire(from, info.r || 26, { x: p.x, y: p.y });
      at(0.5, () => hit(m, 3, 0));
    } else if (id === 'wave') {                     // 風：全部吹退，各扣 1
      api.fx.wind();
      const ts = g.mons.filter(alive);
      at(0.4, () => ts.forEach(m => { if (alive(m)) { m.z = Math.max(0.03, m.z - 0.35); hit(m, 1, 1, true); } }));
    } else if (id === 'burst') {                    // 爆炸：最靠近的兩隻，各扣 2
      const ts = nearest(2);
      if (!ts.length) { api.explode(api.W() / 2, api.H() * 0.35, 190); return; }
      ts.forEach((m, i) => {
        m.state = 'stun';
        at(i * 0.14, () => { if (alive(m)) { const p = pos(m); api.explode(p.x, p.y, Math.max(170, p.size * 1.9)); } });
        at(i * 0.14 + 0.18, () => hit(m, 2, 0));
      });
    } else if (id === 'star') {                     // 流星雨：全部怪物各挨一顆，各扣 3
      const ts = g.mons.filter(alive);
      ts.forEach(m => { m.state = 'stun'; });
      const times = (api.meteors && api.meteors(info.c, info.cr, ts.map(m => { const p = pos(m); return { x: p.x, y: p.y }; }))) || ts.map((m, i) => 1.05 + i * 0.17);
      ts.forEach((m, i) => at(times[i], () => hit(m, 3, 0)));
    } else if (id === 'thunder') {                  // 落雷：劈最危險的一隻（大魔王優先，不然最靠近的），傷害 5
      const ts = g.mons.filter(alive), m = ts.find(q => q.boss) || nearest(1)[0];
      if (!m) { api.thunder && api.thunder(null, info); return; }
      m.state = 'stun'; const p = pos(m);
      const dt = (api.thunder && api.thunder({ x: p.x, y: p.y }, info)) || 0.12;   // 槌子砸下去的那一刻才扣血
      at(dt, () => hit(m, 5, 0));
    } else if (id === 'chain') {                    // 連鎖閃電：從最近的開始，一隻跳一隻，最多五隻，各扣 2
      const ts = nearest(5);
      const times = (api.chain && api.chain(info.from, ts.map(m => { const p = pos(m); return { x: p.x, y: p.y }; }))) || ts.map((m, i) => 0.05 + i * 0.11);
      ts.forEach((m, i) => { m.state = 'stun'; at(times[i], () => hit(m, 2, 0)); });
    } else if (id === 'kame') {                     // 龜派氣功：集氣越久越強。最少打 3 隻各扣 3，集滿打 6 隻各扣 10
      const pow = info.pow || 0, dmg = Math.round(3 + 7 * pow), ts = nearest(3 + Math.round(3 * pow)), p = ts[0] ? pos(ts[0]) : null;
      ts.forEach(m => { m.state = 'stun'; });
      const dt = (api.kame && api.kame(info.from, p && { x: p.x, y: p.y }, info)) || 0.2;
      ts.forEach((m, i) => at(dt + i * 0.1, () => hit(m, dmg, 0)));
    } else if (id === 'love') {                     // 手指愛心：迷住最靠近的三隻，4 秒內不會動
      const ts = nearest(3), times = (api.love && api.love(info.from, ts.map(m => { const p = pos(m); return { x: p.x, y: p.y }; }))) || [];
      ts.forEach((m, i) => at(times[i] || 0.6, () => { if (alive(m)) { m.charm = g.t + 4; hit(m, 1, 0, true); } }));
    } else if (id === 'bigheart') {                 // 雙手大愛心：補一顆心（20 秒一次），全部各扣 1
      api.bigHeart && api.bigHeart(info.c);
      if (g.t >= g.healAt && g.hearts < 5) { g.healAt = g.t + 20; g.hearts++; g.floats.push({ x: info.c ? info.c.x : api.W() / 2, y: (info.c ? info.c.y : api.H() / 2) - 60, text: '❤️ +1', t0: g.t }); }
      at(0.5, () => { for (const m of g.mons.filter(alive)) hit(m, 1, 0, true); });
    } else if (id === 'blade') {                    // 風刃：橫掃全部，各扣 2
      const ts = g.mons.filter(alive), near = nearest(1)[0], p = near ? pos(near) : null;
      api.blade(info.a, info.b, p ? { x: p.x, y: p.y } : null);
      at(0.3, () => ts.forEach(m => { if (alive(m)) { const q = pos(m); api.fx.ring(q.x, q.y, 10, q.size * 1.2, 0.35, '150,255,220', 5); hit(m, 2, 0); } }));
    }
    api.hud();
  }

  function hit(m, dmg, fly, noKnock) {
    if (!alive(m) || !g.mons.includes(m)) return;
    m.hp -= dmg; m.hitT = g.t;
    api.shake(m.boss ? 8 : 3); api.tone(240, 0.2, 'square', 0.1, 0, 90);
    if (m.hp > 0) {                                 // 還沒死：被打退一段
      m.state = 'walk';
      if (!noKnock) m.z = Math.max(0.05, m.z - (m.boss ? 0.2 : 0.25));
      return;
    }
    kill(m, m.pts, fly);
  }
  function kill(m, pts, fly) {
    const p = pos(m);
    m.state = 'dying'; m.dieT = g.t; m.fly = fly;
    g.score += pts; g.kills++; g.rainbow = Math.min(RAINBOW_NEED, g.rainbow + 1);
    g.floats.push({ x: p.x, y: p.y - p.size * 0.5, text: '+' + pts, t0: g.t });
    api.fx.burst(p.x, p.y, 10, 320); api.chime();
    if (m.split && g.phase === 'play') for (let i = 0; i < m.split[1]; i++) spawn(m.split[0], { lane: m.lane + (i - (m.split[1] - 1) / 2) * 0.16, z: Math.max(0.05, m.z - 0.08) });   // 分裂
    if (g.rainbow === RAINBOW_NEED && !g.saidRainbow) { g.saidRainbow = true; api.speak('彩虹集滿了！兩隻手靠在一起，把怪物全部消滅！'); }
    if (g.rainbow < RAINBOW_NEED) g.saidRainbow = false;
    if (SLASH_ON && g.t >= g.slashUntil && ++g.slashCharge >= SLASH_NEED) startSlash();
    api.hud();
    checkClear();
  }
  // 這張鏡頭畫面看到的所有手（螢幕座標，0～2 個）。不靠「鎖定手」那一套，因為快速揮動時鎖定會斷；
  // 每個點接到離它最近的那條刀光上。
  function swipePts(pts) {
    pts = pts.slice(0, 2);
    const seen = [false, false], go = (i, p) => { seen[i] = true; swipe(i, p); };
    const d = (p, i) => { const l = g.swLast[i]; return l && g.t - l.t <= 0.6 ? Math.hypot(p.x - l.x, p.y - l.y) : 1e5; };
    if (pts.length === 1) go(d(pts[0], 0) <= d(pts[0], 1) ? 0 : 1, pts[0]);
    else if (pts.length === 2) { if (d(pts[0], 0) + d(pts[1], 1) <= d(pts[0], 1) + d(pts[1], 0)) { go(0, pts[0]); go(1, pts[1]); } else { go(1, pts[0]); go(0, pts[1]); } }
    // 手揮太快：鏡頭跟丟、或整隻手揮出鏡頭外。照它不見前的方向和速度，把這一刀「補完」到畫面邊
    for (let i = 0; i < 2; i++) {
      const l = g.swLast[i];
      if (seen[i] || !l || l.ext || !l.v || g.t - l.t < 0.06 || g.t - l.t > 0.4 || !slashing()) continue;
      l.ext = true;
      const sp = Math.hypot(l.vx, l.vy), len = Math.min(sp * 0.35, Math.min(api.W(), api.H()) * 0.9);
      const end = { x: l.x + l.vx / sp * len, y: l.y + l.vy / sp * len, t: g.t };
      g.sw[i].splice(0, g.sw[i].length, { x: l.x, y: l.y, t: g.t }, end);
      cutSeg(l, end.x - l.x, end.y - l.y, len);
    }
  }
  // 一刀（從 from 出發、方向 dx,dy、長度 len）切到的怪物都死
  function cutSeg(from, dx, dy, len) {
    for (const m of g.mons.filter(alive)) {
      if (g.t - (m.cutT || -9) < 0.35) continue;
      const q = pos(m), u = Math.max(0, Math.min(1, ((q.x - from.x) * dx + (q.y - from.y) * dy) / (len * len)));
      if (Math.hypot(from.x + dx * u - q.x, from.y + dy * u - q.y) > q.size * 0.6 + 30) continue;
      m.cutT = g.t;
      g.cuts.push({ x: q.x, y: q.y, dx: dx / len, dy: dy / len, r: q.size, t0: g.t });
      api.tone(1500, 0.12, 'triangle', 0.08, 0, 500);
      hit(m, m.boss ? 2 : 99, 0, true);
    }
  }
  function startSlash() {
    g.slashCharge = 0; g.slashUntil = g.t + SLASH_SECS; g.sw = [[], []]; g.swLast = [null, null];
    api.toast('🗡️ 手刀模式！'); api.speak('手刀模式！用手快速切過怪物，切到就消滅！');
    api.fx.flash('150,255,230', 0.3); api.tone(660, 0.15, 'triangle', 0.12); api.tone(990, 0.3, 'triangle', 0.12, 0.12);
  }
  const slashing = () => g.t < g.slashUntil && (g.phase === 'play' || g.phase === 'intro' || g.phase === 'clear');
  // 手刀模式：手切過怪物，怪物就死。手揮很快時鏡頭常常會跟丟一兩張，所以中間斷掉沒關係：
  // 只要 0.6 秒內又看到手，就把「上次看到的位置 → 這次的位置」當成一刀。
  function swipe(i, p) {
    if (!p) return;
    const tr = g.sw[i], last = g.swLast[i];
    g.swLast[i] = { x: p.x, y: p.y, t: g.t };
    tr.push(g.swLast[i]);
    while (tr.length > 9 || (tr.length && g.t - tr[0].t > 0.35)) tr.shift();
    if (!last || !slashing()) return;
    const dt = g.t - last.t, dx = p.x - last.x, dy = p.y - last.y, len = Math.hypot(dx, dy);
    const fast = dt > 0 && dt <= 0.6 && len / dt >= Math.min(api.W(), api.H()) * 0.3;   // 要有在揮才算，手停著或慢慢移不算
    if (fast && dt <= 0.2) { const c = g.swLast[i]; c.v = true; c.vx = dx / dt; c.vy = dy / dt; }   // 記住速度，等一下跟丟時用來補完這一刀
    if (!fast) return;
    if (dt > 0.15) tr.splice(0, tr.length, last, g.swLast[i]);                         // 中間跟丟過：刀光直接連過去
    cutSeg(last, dx, dy, len);
  }
  function checkClear() {
    if (g.phase !== 'play' || g.kills < g.goal) return;
    if (g.cfg.boss && !g.bossOut) {
      const b = BOSSES[(g.level / 3 - 1) % BOSSES.length | 0];
      g.bossOut = true; spawn(b[0]);
      api.toast(`大魔王 ${b[1]} 出現！`); api.speak(`大魔王${b[1]}出現了！用最強的魔法一直打牠！`);
      api.tone(80, 0.9, 'sawtooth', 0.14, 0, 50); api.fx.flash('160,60,255', 0.3); api.shake(10);
      return;
    }
    if (g.cfg.boss && g.mons.some(m => m.boss && alive(m))) return;
    g.phase = 'clear';
    for (const m of g.mons) if (alive(m)) { m.state = 'dying'; m.dieT = g.t; }
    g.hearts = Math.min(5, g.hearts + 1);
    api.toast(`🎉 第 ${g.level} 關 過關！`); api.fanfare(); api.fx.fireworks(4);
    api.speak(`第${g.level}關過關！太厲害了！`);
    api.hud();
    at(1.5, () => { g.level++; startLevel(); });
  }

  function reach(m) {                               // 怪物走到面前
    const p = pos(m);
    if (g.t < g.shieldUntil) {
      api.fx.ring(p.x, p.y, 20, p.size * 2, 0.5, '110,225,255', 8);
      if (m.boss) { m.z = 0.55; hit(m, 2, 0, true); } else kill(m, 5, 0);
      return;
    }
    g.mons.splice(g.mons.indexOf(m), 1);
    g.hearts--;
    if (!g.saidCastle) { g.saidCastle = true; api.speak('怪物打到城堡了！快把牠們擋下來！'); }
    api.fx.flash('255,40,40', 0.4); api.shake(12); api.tone(120, 0.5, 'sawtooth', 0.16, 0, 50);
    if (m.boss) { m.z = 0.45; m.state = 'walk'; g.mons.push(m); }     // 大魔王打完人退回去，再來
    api.hud();
    if (g.hearts <= 0) {
      g.phase = 'over';
      const old = api.best(), isNew = g.score > old;
      if (isNew) api.saveBest(g.score);
      api.over({ level: g.level, score: g.score, best: Math.max(old, g.score), isNew });
    } else api.speak('哎呀被打到了！怪物靠近的時候，兩隻手張開停住，用護盾擋住！');
  }

  // dt：秒；active：看得到手（看不到就暫停）
  function tick(dt, active) {
    if (g.phase === 'idle' || g.phase === 'over' || !active) return;
    g.t += dt;
    for (let i = g.todo.length - 1; i >= 0; i--) if (g.todo[i].at <= g.t) { const f = g.todo[i].fn; g.todo.splice(i, 1); f(); }
    for (let i = g.mons.length - 1; i >= 0; i--) {
      const m = g.mons[i];
      if (m.state === 'dying') { if (g.t - m.dieT > 1.1) g.mons.splice(i, 1); continue; }
      if (m.state !== 'walk' || g.phase !== 'play') continue;
      if (!(m.stopZ && m.z >= m.stopZ) && !(m.charm > g.t)) m.z += dt * m.speed / g.cfg.travel;
      if (m.summon && g.t >= m.nextSummon && !(m.charm > g.t)) {          // 會叫小怪出來的
        m.nextSummon = g.t + m.summon[1];
        if (g.mons.filter(alive).length < g.cfg.maxOn + 3) { spawn(m.summon[0], { lane: m.lane + rnd(-0.2, 0.2), z: Math.max(0.02, m.z - 0.05) }); const q = pos(m); api.fx.ring(q.x, q.y, 10, q.size, 0.4, m.look.c, 5); }
      }
      if (m.z > 0.72 && !g.tipShield && g.t >= g.shieldUntil) { g.tipShield = true; api.speak('怪物靠近了！來不及打的話，兩隻手張開停住，用護盾擋住！'); }
      if (m.z >= 1) reach(m);
      if (g.phase === 'over') return;
    }
    const sl = slashing();                            // 手刀模式怪物來得更快更多，切起來才過癮
    if (g.phase === 'play' && !g.bossOut && g.t >= g.nextSpawn && g.mons.filter(alive).length < g.cfg.maxOn + (sl ? 2 : 0)) {
      spawn(g.cfg.pool[(Math.random() * g.cfg.pool.length) | 0]);
      g.nextSpawn = g.t + g.cfg.gap * rnd(0.8, 1.2) * (sl ? 0.45 : 1);
    }
    const left = sl ? Math.ceil(g.slashUntil - g.t) : 0;
    if (left !== g.slashShown) { g.slashShown = left; if (!left) g.sw = [[], []]; api.hud(); }
    for (let i = g.cuts.length - 1; i >= 0; i--) if (g.t - g.cuts[i].t0 > 0.3) g.cuts.splice(i, 1);
    for (let i = g.floats.length - 1; i >= 0; i--) if (g.t - g.floats[i].t0 > 1.2) g.floats.splice(i, 1);
  }

  function draw(now) {
    const ctx = api.ctx, fx = api.fx;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const m of [...g.mons].sort((a, b) => a.z - b.z)) {
      const p = pos(m);
      let sc = Math.min(1, (g.t - m.bornT) / 0.7), rot = 0, alpha = Math.min(1, (g.t - m.bornT) / 0.7), x = p.x, y = p.y + Math.sin(g.t * 2.2 + m.ph) * p.size * 0.05, dk = 0;
      if (m.state === 'stun') { x += (Math.random() - 0.5) * p.size * 0.08; y += (Math.random() - 0.5) * p.size * 0.08; }
      const th = g.t - m.hitT;
      if (m.state === 'dying') { dk = Math.min(1, (g.t - m.dieT) / 1.1); x += m.fly * dk * api.W() * 0.5; }
      const s = p.size * sc * (m.look.scale || 1), danger = alive(m) ? Math.max(0, (m.z - 0.7) / 0.3) : 0;
      const byGl = api.monster({ x, y, size: s * 0.6, alpha, k: dk, hit: th < 0.3 ? 1 - th / 0.3 : 0, seed: m.ph, c: danger > 0.5 ? '255,50,40' : m.look.c,
        wings: m.look.wings || 0, horns: m.look.horns || 0, mouth: m.look.mouth || 0, pale: m.look.pale || 0 });
      if (!byGl) {                                    // 沒有 WebGL：退回表情符號
        if (dk > 0) { sc *= 1 - dk * 0.9; rot = dk * 8; alpha = 1 - dk; y -= dk * p.size * 0.8; }
        if (sc < 0.02) continue;
        fx.orb(x, y, s * 1.1, m.boss ? '170,60,255' : '120,80,235', 0.5 * alpha);
        if (danger > 0) fx.orb(x, y, s * (1.1 + danger * 0.4), '255,50,40', danger * 0.8);
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha; ctx.fillStyle = '#fff';
        ctx.font = `${p.size * sc}px sans-serif`; ctx.fillText(m.ch, 0, 0); ctx.restore(); ctx.globalAlpha = 1;
        if (th < 0.2) fx.orb(x, y, s, '255,255,255', 1 - th / 0.2);
      }
      if (alive(m) && m.charm > g.t) for (let i = 0; i < 3; i++) { const a = g.t * 2.6 + i * 2.09; fx.heartAt(x + Math.cos(a) * s * 0.42, y - s * 0.5 + Math.sin(a) * s * 0.12, s * 0.09, Math.min(1, (m.charm - g.t) * 2)); }   // 被愛心迷住
      if (!alive(m) || m.hp0 < 2) continue;
      // 血條（要打好幾下的才有）
      const bw = s * 0.9, bh = Math.max(5, s * 0.05), bx = x - bw / 2, by = y - s * (m.look.horns ? 1.0 : 0.8);
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = m.boss ? '#ff5a4a' : '#b48cff'; ctx.fillRect(bx, by, bw * Math.max(0, m.hp) / m.hp0, bh);
    }
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    if (slashing()) for (const tr of g.sw) for (let i = 1; i < tr.length; i++) {      // 手刀的刀光
      const k = i / tr.length;
      ctx.strokeStyle = `rgba(150,255,230,${0.3 * k})`; ctx.lineWidth = 26 * k; ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${0.9 * k})`; ctx.lineWidth = 7 * k; ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
    }
    for (const c of g.cuts) {                         // 切到的那一刀
      const k = (g.t - c.t0) / 0.3, L = c.r * (0.8 + k);
      ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 8 * (1 - k) + 1;
      ctx.beginPath(); ctx.moveTo(c.x - c.dx * L, c.y - c.dy * L); ctx.lineTo(c.x + c.dx * L, c.y + c.dy * L); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const f of g.floats) {
      const k = (g.t - f.t0) / 1.2;
      ctx.globalAlpha = 1 - k * k; ctx.font = `900 ${Math.round(34 + 10 * (1 - k))}px sans-serif`;
      ctx.lineWidth = 6; ctx.strokeStyle = '#6a2bd6'; ctx.fillStyle = '#ffe27a';
      ctx.strokeText(f.text, f.x, f.y - k * 70); ctx.fillText(f.text, f.x, f.y - k * 70);
    }
    ctx.globalAlpha = 1;
  }

  return { g, start, cast, tick, draw, pos, swipe, swipePts, slashing, slashLeft: () => Math.max(0, Math.ceil(g.slashUntil - g.t)), playing: () => g.phase === 'play' || g.phase === 'intro' || g.phase === 'clear', shieldLeft: () => g.shieldUntil - g.t, rainbowReady: () => g.rainbow >= RAINBOW_NEED,
    stop: () => { g.phase = 'idle'; g.mons = []; g.todo = []; g.floats = []; g.cuts = []; g.sw = [[], []]; g.slashUntil = -1; } };
}
