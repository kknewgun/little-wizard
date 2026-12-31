// 魔法闖關：怪物源源不絕沿著一條路從遠方走過來，任何魔法都能打，各有各的用處：
//   火球（丟出去）：打最靠近的那一隻，傷害最高（3）　　雷神槌：握著往下砸，手的左右一大片各扣 4
//   範圍魔法會「留在場上」一陣子，後來才走進來的怪物也會中：
//   爆炸術：炸一片（各 2），地上留火 2.5 秒　風之術：全部吹退（各 1），風吹 2.2 秒　風刃術：一道刀光從面前掃到最遠（各 2）
//   連鎖閃電：最近五隻（各 2），電留 1.5 秒　流星雨：全部（各 3），再下 3 秒　大愛心：補一顆心、全部各扣 1，光芒 3 秒
//   龜派氣功：從手往前射出光束，光束掃到的才會受傷，手往左右移光束就跟著轉；集氣越久越寬、越久、越痛（每隻最多 3～10）
//   手指愛心：迷住最靠近的三隻 4 秒　冰凍術：全場結冰 5 秒（後來的也會），結冰時受傷加倍（15 秒一次）
//   護盾：怪物撞上來會被擋死
// 打死加分，殺夠數量過關，下一關更快、更多、更硬；每三關最後有大魔王。
// 怪物走到地上那條發光的「城堡防線」會停下來舉手準備 1.1 秒（腳下的圈轉滿、頭上出現驚嘆號），這時打牠或開護盾還來得及；圈滿了才會扣一顆心。
// 遊戲有自己的時鐘：看不到手的時候整個暫停，小朋友離開一下不會被偷打。

// look：c 代表色（消失時的餘燼）、scale 大小、fly 會飛（不踩在地上）、spr 用哪一格圖；ch：圖載不到時退回用的表情符號
// boom 死掉會爆炸波及旁邊的怪、heal 打倒會掉一顆心
// 特別的行為：sway 左右飄的幅度（倍數）、split 死掉分裂成幾隻什麼、stopZ 走到這裡就停住不再靠近、summon 每幾秒叫一隻什麼出來
const KINDS = {
  imp:      { ch: '👾', hp: 1, pts: 10, speed: 1,    look: { c: '190,120,255' } },
  mushroom: { ch: '🍄', hp: 2, pts: 15, speed: 0.8,  look: { c: '255,110,90', scale: 0.85 } },
  bat:      { ch: '🦇', hp: 1, pts: 10, speed: 1.2,  look: { c: '255,90,90', fly: 1, scale: 0.9 } },
  wolf:     { ch: '🐺', hp: 1, pts: 15, speed: 1.7,  look: { c: '255,200,90', scale: 0.85 } },                                   // 衝很快
  ghost:    { ch: '👻', hp: 1, pts: 15, speed: 0.9,  look: { c: '150,220,255', fly: 1 } },
  bomb:     { ch: '💣', hp: 1, pts: 20, speed: 0.9,  boom: 3, look: { c: '255,160,60', scale: 0.8 } },                            // 打爆它，旁邊的也會被炸
  spider:   { ch: '🕷️', hp: 2, pts: 25, speed: 0.8,  look: { c: '130,255,120' } },
  wisp:     { ch: '🧚', hp: 1, pts: 20, speed: 1,    sway: 3.2, look: { c: '255,140,255', fly: 1, scale: 0.8 } },                  // 左右飄很大
  skeleton: { ch: '💀', hp: 2, pts: 25, speed: 1,    look: { c: '200,220,255', scale: 1.05 } },
  pumpkin:  { ch: '🎃', hp: 2, pts: 25, speed: 0.8,  look: { c: '255,150,40', scale: 1.1 } },
  slime:    { ch: '🦠', hp: 2, pts: 20, speed: 0.8,  split: ['slimelet', 2], look: { c: '120,255,160' } },                         // 打死會分裂成兩隻小的
  gargoyle: { ch: '🦅', hp: 2, pts: 30, speed: 1.4,  look: { c: '120,180,255', fly: 1, scale: 1.1 } },
  mimic:    { ch: '🎁', hp: 3, pts: 40, speed: 0.9,  heal: 1, look: { c: '255,215,110', scale: 0.95 } },                          // 寶箱怪：打倒會掉一顆心
  alien:    { ch: '👽', hp: 3, pts: 35, speed: 0.9,  look: { c: '90,255,230', scale: 1.05 } },
  mummy:    { ch: '🧟', hp: 4, pts: 45, speed: 0.6,  look: { c: '230,210,160', scale: 1.15 } },
  witch:    { ch: '🧙', hp: 2, pts: 40, speed: 0.7,  stopZ: 0.6, summon: ['bat', 5], look: { c: '150,255,150', scale: 1.05 } },    // 停在遠處一直叫蝙蝠出來
  golem:    { ch: '🗿', hp: 5, pts: 60, speed: 0.5,  look: { c: '255,170,90', scale: 1.4 } },                                     // 很慢很硬
  slimelet: { ch: '🦠', hp: 1, pts: 5,  speed: 1.1,  look: { c: '120,255,160', scale: 0.55, spr: 'slime' } },
  dragon:   { ch: '🐉', hp: 8, pts: 100, speed: 0.3,  boss: true, look: { c: '255,90,40' } },
  giant:    { ch: '👹', hp: 12, pts: 140, speed: 0.22, boss: true, look: { c: '255,190,60', scale: 1.1 } },
  lich:     { ch: '💀', hp: 7, pts: 160, speed: 0.25, boss: true, summon: ['skeleton', 4.5], look: { c: '90,255,220' } },
  hydra:    { ch: '🐍', hp: 10, pts: 180, speed: 0.28, boss: true, look: { c: '110,170,255', scale: 1.1 } },
};
const ORDER = ['imp', 'mushroom', 'bat', 'wolf', 'ghost', 'bomb', 'spider', 'wisp', 'skeleton', 'pumpkin', 'slime', 'gargoyle', 'mimic', 'alien', 'mummy', 'witch', 'golem'];
// 怪物圖集（fx_mon.webp，8×8 格）的順序：第 i 隻佔 2i（走路）和 2i+1（受傷）
export const SPRITES = ['imp', 'bat', 'wolf', 'ghost', 'spider', 'wisp', 'pumpkin', 'slime', 'alien', 'witch', 'golem', 'skeleton', 'mushroom', 'mimic', 'bomb', 'mummy', 'gargoyle', 'dragon', 'giant', 'lich', 'hydra'];
const BOSSES = [['dragon', '噴火龍'], ['giant', '巨人'], ['lich', '巫妖王'], ['hydra', '三頭蛇']];
export const ICE_CD = 15, ICE_SECS = 5;   // 冰凍術：幾秒能放一次、凍幾秒
const FAR = 4;                            // 最遠的地方是面前的幾倍遠（決定「越近變大越快」的程度）
const WIND_UP = 1.1;                      // 走到防線後，準備多久才打人
export const SLASH_ON = false;   // 手刀模式：使用者 12/28 要求拿掉（程式留著，改 true 就回來）
export const SLASH_NEED = 10, SLASH_SECS = 15;   // 打死 10 隻 → 15 秒手刀模式：手快速切過的怪物都會死（像切水果）

export function levelCfg(n) {
  return {
    pool: ORDER.slice(Math.max(0, Math.min(ORDER.length, n + 2) - 9), Math.min(ORDER.length, n + 2)),   // 第一關三種，每關多一種；最多九種，太早的退場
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
  const g = { level: 1, score: 0, hearts: 5, kills: 0, goal: 5, iceAt: 0, iceShown: 0, fields: [], beam: null, aim: null, claws: [], shieldUntil: -1, phase: 'idle', t: 0, nextSpawn: 0,
    mons: [], floats: [], todo: [], bossOut: false, tipShield: false, cfg: levelCfg(1), id: 0,
    slashCharge: 0, slashUntil: -1, slashShown: 0, sw: [[], []], swLast: [null, null], cuts: [] };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const at = (dt, fn) => g.todo.push({ at: g.t + dt, fn });
  const alive = m => m.state !== 'dying';
  const nearest = n => g.mons.filter(alive).sort((a, b) => b.z - a.z).slice(0, n);

  // 地面：lane 0～1（左右），z 0（最遠）～1（城堡防線）。距離照等速走，畫面大小照「近大遠小」算，越靠近變大越快。
  // k：0（最遠）～1（防線）的透視比例；地上的東西 x、y、大小都跟 k 成直線關係，所以路的兩邊是直線。
  const persp = z => (1 / (FAR + (1 - FAR) * Math.min(1.04, z)) - 1 / FAR) / (1 - 1 / FAR);
  const NY = 0.855;                      // 最遠處、防線在畫面高度的哪裡
  function ground(lane, z) { const k = persp(z), q = api.par ? api.par() : null, hy = api.hy ? api.hy() : 0.45; return { k, x: api.W() * (0.5 + (lane - 0.5) * (0.24 + 0.76 * k)) - (q ? q.x * k : 0), y: api.H() * (hy + (NY - hy) * k) - (q ? q.y * k : 0) }; }
  function pos(m) {
    const W = api.W(), H = api.H(), sway = Math.sin(g.t * 1.3 + m.ph) * 0.035 * (m.sway || 1) * (1 - m.z * 0.6), q = ground(m.lane + sway, m.z);
    const size = Math.min(W, H) * 0.38 * (0.25 + 0.75 * q.k) * (m.boss ? 1.5 : 1), h = size * (m.look.scale || 1);
    return { x: q.x, y: q.y - h * (m.look.fly ? 0.72 : 0.5), size, h, foot: q.y, k: q.k };
  }
  // 還有幾秒會走到防線
  const eta = m => (m.stopZ && m.stopZ < 1) ? 99 : Math.max(0, 1 - m.z) * g.cfg.travel / m.speed;
  // 留在場上的魔法：現在在場的、之後走進來的，都會中一次
  function field(o) { g.fields.push(Object.assign({ from: g.t, until: g.t + 1, hits: new Set(), test: () => true }, o)); }

  function start() {
    g.level = 1; g.score = 0; g.hearts = 5; g.t = 0; g.iceAt = 0; g.fields = []; g.beam = null; g.aim = null; g.claws = []; g.healAt = 0; g.todo = []; g.floats = []; g.tipShield = false;
    g.slashCharge = 0; g.slashUntil = -1; g.sw = [[], []]; g.cuts = [];
    startLevel();
  }
  function startLevel() {
    g.cfg = levelCfg(g.level); g.kills = 0; g.goal = g.cfg.goal; g.mons = g.level === 1 ? [] : g.mons.filter(m => m.state === 'dying'); g.bossOut = false; if (g.level === 1) g.shieldUntil = -1;
    g.phase = 'intro'; g.nextSpawn = g.t + (g.level === 1 ? 2.4 : 0.9);          // 第一關留時間聽說明，後面的關卡馬上接著來
    api.toast(`第 ${g.level} 關`);
    api.speak(g.level === 1 ? '怪物來攻打魔法城堡了！用你選的魔法保護城堡！'
      : g.cfg.boss ? `第${g.level}關！最後有大魔王喔，加油！`
      : g.level + 2 <= ORDER.length ? `第${g.level}關！有新的怪物出現了！` : `第${g.level}關！怪物越來越快了，加油！`);
    api.tone(392, 0.2, 'triangle', 0.12); api.tone(523, 0.3, 'triangle', 0.12, 0.15);
    at(g.level === 1 ? 2.2 : 0.8, () => { if (g.phase === 'intro') g.phase = 'play'; });
    api.hud();
  }

  function spawn(kind, at0) {
    const k = KINDS[kind], hp = k.hp + (k.boss ? Math.floor(g.level / 3) * 2 - 2 : Math.floor((g.level - 1) / 6));   // 越後面越硬
    let lane = rnd(0.16, 0.84);
    for (let i = 0; i < 6 && g.mons.some(m => m.z < 0.3 && Math.abs(m.lane - lane) < 0.16); i++) lane = rnd(0.16, 0.84);   // 別跟剛出來的疊在一起
    g.mons.push({ id: ++g.id, kind, ch: k.ch, look: k.look, hp, hp0: hp, pts: k.pts, speed: k.speed, boss: !!k.boss,
      boom: k.boom, heal: k.heal, atk: 0, st: '', stT: -9,
      lane: k.boss ? 0.5 : at0 ? Math.max(0.1, Math.min(0.9, at0.lane)) : lane, z: at0 ? at0.z : 0, ph: rnd(0, 6.28), state: 'walk', bornT: g.t, hitT: -9, dieT: -9, fly: 0,
      sway: k.sway || 1, split: k.split, stopZ: k.stopZ, summon: k.summon, nextSummon: g.t + (k.summon ? k.summon[1] : 0) });
  }

  // 施法。info：{ from:{x,y}（螢幕座標）, r, caster, a, b（風刃的兩端） }
  function cast(id, info = {}) {
    if (g.phase !== 'play' && g.phase !== 'intro' && g.phase !== 'clear') return;
    if (id === 'shield') {
      g.shieldUntil = g.t + 3.8; api.shield(info.caster || 0);
    } else if (id === 'rainbow') {                  // 冰凍術：全場結冰，之後 5 秒內走進來的也結冰；結冰時受傷加倍
      if (!iceReady()) return;
      g.iceAt = g.t + ICE_CD; api.freeze && api.freeze(ICE_SECS);
      const end = g.t + 0.35 + ICE_SECS;
      field({ from: g.t + 0.35, until: end, apply: m => { hit(m, 1, 0, true); if (alive(m)) { m.frozen = Math.max(end, g.t + 2) - (m.boss ? 2 : 0); m.atk = 0; const p = pos(m); api.fx.burst(p.x, p.y, 8, 260, ['200,245,255', '255,255,255']); api.tone(1900, 0.12, 'triangle', 0.06, 0, 1200); } } });
    } else if (id === 'circle') {                   // 火球：最靠近的一隻，傷害 3
      const m = nearest(1)[0], from = info.from || { x: api.W() / 2, y: api.H() * 0.7 };
      if (!m) { api.fire(from, info.r || 26); return; }
      m.state = 'stun'; const p = pos(m);
      api.fire(from, info.r || 26, { x: p.x, y: p.y });
      at(0.5, () => hit(m, 3, 0, false, 'burn'));
    } else if (id === 'wave') {                     // 風：全部吹退，各扣 1
      api.fx.wind();
      field({ from: g.t + 0.4, until: g.t + 2.2, apply: m => { m.z = Math.max(0.03, m.z - 0.35); m.atk = 0; hit(m, 1, 1, true); } });
    } else if (id === 'burst') {                    // 爆炸：炸最靠近的兩隻和牠們旁邊的，各扣 2；地上的火再燒 2.5 秒，走進去的也會中
      const ts = nearest(2);
      if (!ts.length) { api.explode(api.W() / 2, api.H() * 0.35, 190); return; }
      const hits = new Set();                         // 同一次爆炸，一隻最多中一次
      ts.forEach((m, i) => {
        m.state = 'stun';
        const lane = m.lane, z = m.z, p = pos(m), t0 = g.t + i * 0.14 + 0.18;
        at(i * 0.14, () => api.explode(p.x, p.y, Math.max(130, p.h * 1.5)));
        at(i * 0.14 + 0.18, () => { if (alive(m) && !hits.has(m.id)) { hits.add(m.id); hit(m, 2, 0, false, 'burn'); } else if (alive(m)) m.state = 'walk'; });
        field({ from: t0, until: t0 + 2.5, hits, fire: { lane, z }, test: q => Math.abs(q.lane - lane) < 0.17 && Math.abs(q.z - z) < 0.2, apply: q => hit(q, 2, 0, false, 'burn') });
      });
    } else if (id === 'star') {                     // 流星雨：全部怪物各挨一顆，各扣 3
      const ts = g.mons.filter(alive);
      ts.forEach(m => { m.state = 'stun'; });
      const times = (api.meteors && api.meteors(info.c, info.cr, ts.map(m => { const p = pos(m); return { x: p.x, y: p.y }; }))) || ts.map((m, i) => 1.05 + i * 0.17);
      ts.forEach((m, i) => at(times[i], () => hit(m, 3, 0, false, 'burn')));
      field({ from: g.t + 1.05, until: g.t + 4.6, hits: new Set(ts.map(m => m.id)), apply: m => { const p = pos(m), dt = (api.meteorAt && api.meteorAt(p)) || 0.4; m.state = 'stun'; at(dt, () => hit(m, 3, 0, false, 'burn')); } });   // 後來才出現的，再補一顆
    } else if (id === 'thunder') {                  // 雷神槌：握著往下砸，手的左右一大片（左右各 0.32 條路寬、遠到近全部）各扣 4；地上的電留 1.5 秒，後來走進來的扣 2
      const L = laneAt(info.palm ? info.palm.x : api.W() / 2), inA = q => Math.abs(q.lane - L) <= 0.32;
      const ts = g.mons.filter(m => alive(m) && inA(m)).sort((a, b) => b.z - a.z).slice(0, 8);
      ts.forEach(m => { m.state = 'stun'; });
      const pts = ts.map(m => { const p = pos(m); return { x: p.x, y: p.y }; });
      for (let i = 0; pts.length < 5; i++) { const q = ground(Math.max(0.05, Math.min(0.95, L + (i % 2 ? 1 : -1) * rnd(0.05, 0.3))), rnd(0.25, 0.95)); pts.push({ x: q.x, y: q.y }); }   // 沒怪的地方也劈，看得出範圍
      const times = (api.thunder && api.thunder(pts, info)) || pts.map((_, i) => 0.25 + i * 0.06);   // 雷打到的那一刻才扣血
      ts.forEach((m, i) => at(times[i], () => hit(m, 4, 0, false, 'shock')));
      const t1 = g.t + (times[0] || 0.25);
      field({ from: t1, until: t1 + 1.5, hits: new Set(ts.map(m => m.id)), zap: { lane: L, w: 0.32 }, test: inA, apply: m => hit(m, 2, 0, false, 'shock') });
    } else if (id === 'chain') {                    // 連鎖閃電：從最近的開始，一隻跳一隻，最多五隻，各扣 2
      const ts = nearest(5);
      const times = (api.chain && api.chain(info.from, ts.map(m => { const p = pos(m); return { x: p.x, y: p.y }; }))) || ts.map((m, i) => 0.05 + i * 0.11);
      ts.forEach((m, i) => { m.state = 'stun'; at(times[i], () => hit(m, 2, 0, false, 'shock')); });
      let last = ts.length ? ts[ts.length - 1] : null;
      field({ from: g.t + 0.6, until: g.t + 2.1, hits: new Set(ts.map(m => m.id)), apply: m => { const a = last ? pos(last) : info.from, p = pos(m); last = m; m.state = 'stun'; if (api.chain) api.chain(a && { x: a.x, y: a.y }, [{ x: p.x, y: p.y }]); at(0.05, () => hit(m, 2, 0, false, 'shock')); } });
    } else if (id === 'kame') {                     // 龜派氣功：往手的方向射一道光束，掃到誰誰受傷
      const pow = info.pow || 0, o = info.c || info.from, x = o ? o.x : api.W() / 2;      // 從氣功球（兩手中間）射出去，不是指尖
      g.beam = { t0: g.t + 0.12, dur: 1.1 + 1.4 * pow, pow, half: 0.12 + 0.09 * pow, max: Math.round(3 + 7 * pow), lane: laneAt(x), from: o ? { x: o.x, y: o.y } : { x, y: api.H() * 0.7 }, got: new Map(), next: 0 };
      api.beam && api.beam(beamGeom, g.beam.dur + 0.12, pow);
    } else if (id === 'love') {                     // 手指愛心：迷住最靠近的三隻，4 秒內不會動
      const ts = nearest(3), times = (api.love && api.love(info.from, ts.map(m => { const p = pos(m); return { x: p.x, y: p.y }; }))) || [];
      ts.forEach((m, i) => at(times[i] || 0.6, () => { if (alive(m)) { m.charm = g.t + 4; m.atk = 0; hit(m, 1, 0, true); } }));
    } else if (id === 'bigheart') {                 // 雙手大愛心：補一顆心（20 秒一次），全部各扣 1
      api.bigHeart && api.bigHeart(info.c);
      if (g.t >= g.healAt && g.hearts < 5) { g.healAt = g.t + 20; g.hearts++; g.floats.push({ x: info.c ? info.c.x : api.W() / 2, y: (info.c ? info.c.y : api.H() / 2) - 60, text: '❤️ +1', t0: g.t }); }
      field({ from: g.t + 0.5, until: g.t + 3, apply: m => hit(m, 1, 0, true) });
    } else if (id === 'blade') {                    // 風刃：一道彎月從兩手中間直直往前飛到最遠處，經過誰誰受傷，各扣 2
      // 只有一段：不先落地、不轉彎（v43～v45 先飛到面前地上再往遠處掃，看起來還是兩次）。傷害跟著畫面上的彎月：彎月飛過怪物的高度，那隻就被砍到
      const DUR = 1.0, W = api.W(), H = api.H(), a = info.a || { x: W * 0.4, y: H * 0.6 }, b = info.b || { x: W * 0.6, y: H * 0.6 };
      const S0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, h0 = Math.max(90, Math.hypot(b.x - a.x, b.y - a.y) / 2);
      const far = ground(0.5, 0), fe = { x: far.x, y: far.y - Math.min(W, H) * 0.04 };
      const at = k => { const e = 1 - (1 - k) * (1 - k) * 0.6 - 0.4 * (1 - k); return { x: S0.x + (fe.x - S0.x) * e, y: S0.y + (fe.y - S0.y) * e, h: h0 * (1 - 0.82 * e) }; };   // 先快後慢，越遠越小
      api.blade(a, b, null, 0, { dur: DUR, at });
      const t0 = g.t, cur = () => at(Math.min(1, (g.t - t0) / DUR)).y;
      field({ from: t0, until: t0 + DUR, test: m => pos(m).foot >= cur(), apply: m => { const q = pos(m); api.fx.ring(q.x, q.y, 10, q.h * 0.9, 0.35, '150,255,220', 5); hit(m, 2, 0); } });
    }
    api.hud();
  }

  const hasShield = () => !api.has || api.has('shield');   // 這一場有沒有選護盾
  const laneAt = x => Math.max(0.1, Math.min(0.9, x / api.W()));
  const iceReady = () => g.t >= g.iceAt;
  // 光束現在的樣子（畫圖和算傷害用同一份）：從手出發，沿著路往最遠處
  function beamGeom() {
    const b = g.beam; if (!b) return null;
    const to = ground(b.lane, 0.02), W = api.W();
    return { from: b.from, to: { x: to.x, y: to.y - api.H() * 0.03 }, w0: Math.min(W * b.half * 1.6, Math.min(W, api.H()) * 0.46), w1: W * b.half * 2 * 0.26 };
  }
  function beamTick(dt) {
    const b = g.beam; if (!b || g.t < b.t0) return;
    if (g.t > b.t0 + b.dur) { g.beam = null; return; }
    const a = api.hand && api.hand();                 // 手移到哪，光束就轉到哪
    if (a) { const f = Math.min(1, dt * 7); b.from = { x: b.from.x + (a.x - b.from.x) * f, y: b.from.y + (a.y - b.from.y) * f }; b.lane += (laneAt(a.x) - b.lane) * f; }
    const tickNow = g.t >= b.next; if (tickNow) b.next = g.t + 0.28;
    for (const m of g.mons.filter(alive)) {
      if (Math.abs(m.lane - b.lane) > b.half + (m.boss ? 0.12 : 0.03)) continue;
      const got = b.got.get(m.id);
      if (got == null || (tickNow && got < b.max)) {  // 一碰到就先受一半，之後持續受傷，到上限為止
        const d = Math.min(b.max - (got || 0), got == null ? Math.ceil(b.max / 2) : Math.max(1, Math.round(b.max / 5)));
        b.got.set(m.id, (got || 0) + d); hit(m, d, 0, true, 'ki');
      }
      if (alive(m)) { m.z = Math.max(0.03, m.z - dt * (m.boss ? 0.12 : 0.3)); m.atk = 0; }   // 被光束往後推
    }
  }

  // st：受什麼傷（burn 著火、shock 觸電、ki 氣功），畫面上會維持一下
  function hit(m, dmg, fly, noKnock, st) {
    if (!alive(m) || !g.mons.includes(m)) return;
    const ice = m.frozen > g.t; if (ice) dmg *= 2;
    m.hp -= dmg; m.hitT = g.t; if (st) { m.st = st; m.stT = g.t; }
    const p = pos(m);
    g.floats.push({ x: p.x + rnd(-0.2, 0.2) * p.h, y: p.y - p.h * 0.2, text: '-' + Math.min(99, Math.round(dmg)), t0: g.t, dmg: true, r: 0.6 + 0.7 * p.k });
    api.shake(m.boss ? 8 : 3); api.tone(240, 0.2, 'square', 0.1, 0, 90);
    if (m.hp > 0) {                                 // 還沒死：被打退一段（結冰的不會動）
      m.state = 'walk';
      if (!noKnock && !ice) { m.z = Math.max(0.05, m.z - (m.boss ? 0.2 : 0.25)); m.atk = 0; }
      return;
    }
    if (ice) { api.fx.burst(p.x, p.y, 26, 620, ['200,245,255', '255,255,255', '110,225,255']); api.tone(2600, 0.25, 'triangle', 0.1, 0, 700); }   // 冰碎掉
    kill(m, m.pts, fly);
  }
  function kill(m, pts, fly) {
    const p = pos(m);
    m.state = 'dying'; m.dieT = g.t; m.fly = fly;
    g.score += pts; g.kills++; 
    g.floats.push({ x: p.x, y: p.y - p.h * 0.55, text: '+' + pts, t0: g.t });
    api.fx.burst(p.x, p.y, 10, 320); api.chime();
    if (m.split && g.phase === 'play') for (let i = 0; i < m.split[1]; i++) spawn(m.split[0], { lane: m.lane + (i - (m.split[1] - 1) / 2) * 0.16, z: Math.max(0.05, m.z - 0.08) });   // 分裂
    if (m.heal && g.hearts < 5) { g.hearts++; g.floats.push({ x: p.x, y: p.y - p.h * 0.8, text: '❤️ +1', t0: g.t }); }
    if (m.boom) { api.explode(p.x, p.y, Math.max(130, p.h * 2)); at(0.12, () => { for (const q of g.mons.filter(alive)) if (Math.abs(q.lane - m.lane) < 0.26 && Math.abs(q.z - m.z) < 0.35) hit(q, m.boom, 0, false, 'burn'); }); }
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

  // 走到防線：先舉手準備（m.atk 是出手的時間），時間到才真的打人
  function reach(m) {
    const p = pos(m);
    if (g.t < g.shieldUntil) {
      m.atk = 0; api.fx.ring(p.x, p.y, 20, p.h * 1.3, 0.5, '110,225,255', 8);
      if (m.boss) { m.z = 0.55; hit(m, 2, 0, true); } else kill(m, 5, 0);
      return;
    }
    if (!m.atk) { m.atk = g.t + WIND_UP * (m.boss ? 1.4 : 1); m.atk0 = g.t; api.tone(520, 0.12, 'square', 0.09); api.tone(520, 0.12, 'square', 0.09, 0.2); return; }
    if (g.t < m.atk) return;
    if (m.boss) { m.z = 0.45; m.atk = 0; }            // 大魔王打完人退回去，再來
    else g.mons.splice(g.mons.indexOf(m), 1);
    g.hearts--; g.claws.push({ x: p.x, t0: g.t });
    if (!g.saidCastle) { g.saidCastle = true; api.speak('怪物打到城堡了！腳下的圈圈變紅的時候，快打牠' + (hasShield() ? '或是開護盾！' : '！')); }
    api.fx.flash('255,40,40', 0.4); api.shake(14); api.tone(120, 0.5, 'sawtooth', 0.16, 0, 50);
    api.hud();
    if (g.hearts <= 0) {
      g.phase = 'over';
      const old = api.best(), isNew = g.score > old;
      if (isNew) api.saveBest(g.score);
      api.over({ level: g.level, score: g.score, best: Math.max(old, g.score), isNew });
    }
  }

  // dt：秒；active：看得到手（看不到就暫停）
  function tick(dt, active) {
    if (g.phase === 'idle' || g.phase === 'over' || !active) return;
    g.t += dt;
    for (let i = g.todo.length - 1; i >= 0; i--) if (g.todo[i].at <= g.t) { const f = g.todo[i].fn; g.todo.splice(i, 1); f(); }
    for (let i = g.fields.length - 1; i >= 0; i--) {
      const f = g.fields[i];
      if (g.t >= f.until) { g.fields.splice(i, 1); continue; }
      if (g.t < f.from) continue;
      for (const m of g.mons.filter(alive)) if (!f.hits.has(m.id) && f.test(m)) { f.hits.add(m.id); f.apply(m); }
    }
    beamTick(dt);
    const cd = Math.max(0, Math.ceil(g.iceAt - g.t)); if (cd !== g.iceShown) { g.iceShown = cd; api.hud(); if (!cd) api.tone(1320, 0.3, 'triangle', 0.08); }
    for (let i = g.mons.length - 1; i >= 0; i--) {
      const m = g.mons[i]; if (!m) continue;
      if (m.state === 'dying') { if (g.t - m.dieT > 1.1) g.mons.splice(i, 1); continue; }
      if (m.state !== 'walk' || g.phase !== 'play') continue;
      const held = m.charm > g.t || m.frozen > g.t;   // 被迷住或結冰：不會動也不會打人
      if (held) { if (m.summon) m.nextSummon += dt; continue; }
      if (!(m.stopZ && m.z >= m.stopZ)) m.z = Math.min(1, m.z + dt * m.speed / g.cfg.travel);
      if (m.summon && g.t >= m.nextSummon) {          // 會叫小怪出來的
        m.nextSummon = g.t + m.summon[1];
        if (g.mons.filter(alive).length < g.cfg.maxOn + 3) { spawn(m.summon[0], { lane: m.lane + rnd(-0.2, 0.2), z: Math.max(0.02, m.z - 0.05) }); const q = pos(m); api.fx.ring(q.x, q.y, 10, q.h, 0.4, m.look.c, 5); }
      }
      if (m.atk && !g.tipShield && g.t >= g.shieldUntil) { g.tipShield = true; api.speak('怪物走到防線了！圈圈變紅就會打人，快打牠' + (hasShield() ? '，或是兩隻手張開停住，用護盾擋住！' : '！')); }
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
    for (let i = g.claws.length - 1; i >= 0; i--) if (g.t - g.claws[i].t0 > 0.7) g.claws.splice(i, 1);
  }

  // 地上的東西：路、防線、危險區、氣功瞄準、留在地上的火、風刃
  function drawGround(now) {
    const ctx = api.ctx, fx = api.fx, W = api.W(), H = api.H(), u = Math.min(W, H);
    const strip = (l0, l1, z0, z1) => { const a = ground(l0, z0), b = ground(l1, z0), c = ground(l1, z1), d = ground(l0, z1); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); };
    ctx.save(); ctx.lineCap = 'round';
    if (!api.world || !api.world()) {                 // 鏡頭畫面：畫一條發光的路，看得出遠近
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(150,120,255,.3)'; ctx.lineWidth = 2.5;
      for (const l of [0.02, 0.98]) { const a = ground(l, 0), b = ground(l, 1); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      for (let i = 0; i < 7; i++) { const z = i / 7, a = ground(0.02, z), b = ground(0.98, z); ctx.strokeStyle = `rgba(150,120,255,${0.07 + 0.2 * a.k})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    // 危險區（防線前面一段）＋城堡防線：有怪物快到了就變紅、變亮
    let near = 0; for (const m of g.mons) if (alive(m) && !(m.frozen > g.t)) near = Math.max(near, m.atk ? 1 : 1 - eta(m) / 3);
    near = Math.max(0, near); const sh = g.t < g.shieldUntil, pul = 0.5 + 0.5 * Math.sin(now / (near >= 1 ? 70 : 160));
    ctx.globalCompositeOperation = 'source-over'; strip(0, 1, 0.86, 1);
    ctx.fillStyle = `rgba(255,50,40,${near * (0.1 + 0.1 * pul)})`; ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const a = ground(0, 1), b = ground(1, 1), col = sh ? '110,225,255' : near > 0.02 ? `255,${Math.round(190 - 140 * near)},${Math.round(90 - 50 * near)}` : '255,215,110';
    for (const [w, al] of [[u * 0.03, 0.16], [u * 0.011, 0.5], [3, 0.95]]) { ctx.strokeStyle = `rgba(${col},${al * (0.65 + 0.35 * near)})`; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    // 龜派氣功：集氣時先畫出光束會打到哪裡
    if (g.aim) { const h = 0.12 + 0.09 * g.aim.pow, L = laneAt(g.aim.x); strip(L - h, L + h, 0.02, 1); const p0 = ground(L, 0), p1 = ground(L, 1), gr = ctx.createLinearGradient(0, p1.y, 0, p0.y); gr.addColorStop(0, `rgba(90,190,255,${0.18 + 0.22 * g.aim.pow})`); gr.addColorStop(1, 'rgba(90,190,255,.1)'); ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = 'rgba(150,225,255,.7)'; ctx.lineWidth = 2.5; ctx.stroke(); }
    for (const f of g.fields) {
      if (g.t < f.from) continue;
      if (f.fire) for (let i = 0; i < 6; i++) {       // 地上的火
        const p = ground(f.fire.lane + Math.cos(i * 2.4) * 0.09, Math.max(0.02, Math.min(1, f.fire.z + Math.sin(i * 2.4) * 0.1))), al = Math.min(1, (f.until - g.t) * 2), r = u * (0.03 + 0.07 * p.k) * (1 + 0.25 * Math.sin(now / 70 + i * 2));
        fx.orb(p.x, p.y - r * 0.5, r * 1.3, '255,120,30', 0.6 * al); fx.orb(p.x, p.y - r * 0.8, r * 0.6, '255,230,140', 0.7 * al);
      }
      if (f.zap) {                                    // 雷神槌砸過的地上：一片劈哩啪啦的電
        const al = Math.min(1, (f.until - g.t) * 1.5); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (let i = 0; i < 8; i++) {
          const z0 = rnd(0.05, 0.95), l0 = f.zap.lane + rnd(-1, 1) * f.zap.w, p = ground(l0, z0); ctx.beginPath(); ctx.moveTo(p.x, p.y);
          for (let j = 1; j < 5; j++) { const q = ground(l0 + rnd(-0.04, 0.04), Math.min(1, z0 + j * 0.035)); ctx.lineTo(q.x + rnd(-6, 6), q.y + rnd(-3, 3)); }
          ctx.strokeStyle = `rgba(170,200,255,${0.6 * al})`; ctx.lineWidth = 2 + 3 * p.k; ctx.stroke();
        }
        ctx.restore();
      }
      // 風刃的刀光由 fx.blade 自己貼地往前畫（v45 起），這裡不再另外畫一條
    }
    // 每隻怪腳下：影子交給著色器；快走到的會有一個圈，轉滿就打人
    for (const m of g.mons) {
      if (!alive(m) || m.frozen > g.t || m.charm > g.t) continue;
      const e = eta(m); if (e > 4 && !m.atk) continue;
      const p = pos(m), rx = p.h * 0.55, ry = rx * 0.3, k = m.atk ? (g.t - m.atk0) / (m.atk - m.atk0) : 0, c = m.atk ? '255,50,40' : e < 1.8 ? '255,150,50' : '255,225,90';
      ctx.strokeStyle = `rgba(${c},.28)`; ctx.lineWidth = 5 + 4 * p.k; ctx.beginPath(); ctx.ellipse(p.x, p.foot, rx, ry, 0, 0, 6.2832); ctx.stroke();
      ctx.strokeStyle = `rgba(${c},.95)`; ctx.beginPath(); ctx.ellipse(p.x, p.foot, rx, ry, 0, -1.5708, -1.5708 + 6.2832 * (m.atk ? k : 1 - e / 4)); ctx.stroke();
      if (m.atk) { ctx.fillStyle = `rgba(255,40,30,${0.15 + 0.3 * k})`; ctx.beginPath(); ctx.ellipse(p.x, p.foot, rx * k, ry * k, 0, 0, 6.2832); ctx.fill(); }
    }
    ctx.restore();
  }

  const FX = { frozen: 1, burn: 2, shock: 3, ki: 4 };
  function draw(now) {
    const ctx = api.ctx, fx = api.fx;
    drawGround(now);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const m of [...g.mons].sort((a, b) => a.z - b.z)) {
      const p = pos(m), ice = m.frozen > g.t, held = ice || m.charm > g.t, born = Math.min(1, (g.t - m.bornT) / 0.7), th = g.t - m.hitT, hurt = th < 0.55 && !ice;
      let x = p.x, y = p.y, dk = 0, rot = 0, sq = 1, h = p.h * (0.6 + 0.4 * born);
      const gait = g.t * (3.4 + 3.2 * m.speed) + m.ph;
      if (!held && alive(m)) {
        if (m.look.fly) { y += Math.sin(g.t * 2.6 + m.ph) * h * 0.06; sq = 1 + 0.06 * Math.sin(g.t * 9 + m.ph); rot = 0.05 * Math.sin(g.t * 1.7 + m.ph); }
        else { rot = 0.045 * Math.sin(gait); y -= Math.abs(Math.sin(gait)) * h * 0.035; sq = 1 - 0.025 * Math.cos(gait * 2); }     // 左右搖著走
      }
      if (hurt) { const k = 1 - th / 0.55; rot += (m.id % 2 ? 1 : -1) * 0.22 * k; y -= Math.sin(Math.min(1, th / 0.3) * 3.14) * h * 0.1; x += Math.sin(th * 70) * h * 0.035 * k; }   // 被打到：往後仰、彈起來、發抖
      if (m.state === 'stun') x += (Math.random() - 0.5) * h * 0.05;
      if (m.atk && !held) { const k = Math.min(1, (g.t - m.atk0) / (m.atk - m.atk0)); h *= 1 + 0.1 * k + (k > 0.85 ? (k - 0.85) * 1.6 : 0); y = p.foot - h * (m.look.fly ? 0.72 : 0.5) + Math.sin(g.t * 45) * h * 0.012 * k; }   // 準備出手：身體撐大
      if (m.state === 'dying') { dk = Math.min(1, (g.t - m.dieT) / 0.9); x += (m.fly || 0) * dk * api.W() * 0.4; rot += dk * 0.35 * (m.id % 2 ? 1 : -1); }
      const st = ice ? 'frozen' : g.t - m.stT < 0.9 ? m.st : '', wound = m.hp0 > 1 ? 1 - Math.max(0, m.hp) / m.hp0 : 0;
      const cell = SPRITES.indexOf(m.look.spr || m.kind) * 2 + ((hurt || dk > 0) && !ice ? 1 : 0);
      const ok = api.monster({ x, y, size: h * 0.5, rot, sq, alpha: born, k: dk, hit: th < 0.18 ? 1 - th / 0.18 : 0, seed: m.ph, c: ice ? '170,235,255' : m.look.c, cell, st: FX[st] || 0, wound, far: 1 - p.k, foot: p.foot - y });
      if (!ok) {                                      // 圖還沒載到：退回表情符號
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot + dk * 5); ctx.globalAlpha = born * (1 - dk); ctx.fillStyle = '#fff';
        ctx.font = `${h * 0.8 * (1 - dk * 0.6)}px sans-serif`; ctx.fillText(m.ch, 0, 0); ctx.restore(); ctx.globalAlpha = 1;
        if (th < 0.2) fx.orb(x, y, h, '255,255,255', 1 - th / 0.2);
        if (ice) fx.orb(x, y, h * 0.9, '150,230,255', 0.8);
      }
      if (!alive(m)) continue;
      if (m.charm > g.t) for (let i = 0; i < 3; i++) { const a = g.t * 2.6 + i * 2.09; fx.heartAt(x + Math.cos(a) * h * 0.42, y - h * 0.5 + Math.sin(a) * h * 0.12, h * 0.09, Math.min(1, (m.charm - g.t) * 2)); }   // 被愛心迷住
      if (st === 'burn') for (let i = 0; i < 3; i++) { const f = (g.t * 1.6 + i / 3) % 1; fx.orb(x + Math.sin(i * 2.3 + g.t * 5) * h * 0.22, y + h * (0.3 - 0.75 * f), h * 0.16 * (1 - f), '255,130,40', 0.9 * (1 - f)); }
      if (st === 'shock' || st === 'ki') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(190,220,255,.95)'; ctx.lineWidth = 1.5 + 2.5 * p.k;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); let a = Math.random() * 6.28; for (let j = 0; j < 5; j++) { const rr = h * (0.12 + 0.09 * j); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); a += (Math.random() - 0.5) * 1.2; } ctx.stroke(); } ctx.restore(); }
      if (m.atk && !held) {                           // 頭上的驚嘆號
        const f = 1 + 0.18 * Math.sin(now / 60); ctx.font = `900 ${Math.round(h * 0.3 * f)}px sans-serif`; ctx.lineWidth = 7; ctx.strokeStyle = '#5a0010'; ctx.fillStyle = '#ff4a3a'; ctx.strokeText('！', x, y - h * 0.62); ctx.fillText('！', x, y - h * 0.62);
      }
      if (ice && fx.icicle) fx.icicle(x, p.foot, h, Math.min(1, (m.frozen - g.t) * 2));
      if (m.hp0 < 2 || !m.boss && m.hp >= m.hp0) continue;                          // 沒受傷的不畫血條，畫面才不會太亂
      // 血條（要打好幾下的才有）
      const bw = h * 0.62, bh = Math.max(5, h * 0.045), bx = x - bw / 2, by = y - h * 0.56;
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = wound > 0.6 ? '#ff5a4a' : wound > 0.3 ? '#ffb84a' : '#7dff8a'; ctx.fillRect(bx, by, bw * Math.max(0, m.hp) / m.hp0, bh);
    }
    for (const c of g.claws) {                        // 被打到：畫面上三道爪痕
      const k = (g.t - c.t0) / 0.7, W = api.W(), H = api.H(), u = Math.min(W, H), al = k < 0.5 ? 1 : 2 - 2 * k, f = Math.min(1, k * 6);
      ctx.save(); ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) { const x0 = c.x + i * u * 0.13 + u * 0.18, y0 = H * 0.24, x1 = x0 - u * 0.34, y1 = H * 0.76; for (const [w, cc] of [[0.05, '120,0,10'], [0.026, '255,60,50'], [0.008, '255,235,220']]) { ctx.strokeStyle = `rgba(${cc},${al * 0.9})`; ctx.lineWidth = u * w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 - u * 0.04, H * 0.5, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); ctx.stroke(); } }
      ctx.restore();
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
      ctx.globalAlpha = 1 - k * k; ctx.font = `900 ${Math.round((34 + 10 * (1 - k)) * (f.r || 1))}px sans-serif`;
      ctx.lineWidth = 6; ctx.strokeStyle = f.dmg ? '#7a0a1a' : '#6a2bd6'; ctx.fillStyle = f.dmg ? '#fff' : '#ffe27a';
      ctx.strokeText(f.text, f.x, f.y - k * 70); ctx.fillText(f.text, f.x, f.y - k * 70);
    }
    ctx.globalAlpha = 1;
  }

  return { g, start, cast, tick, draw, pos, swipe, swipePts, slashing, slashLeft: () => Math.max(0, Math.ceil(g.slashUntil - g.t)), playing: () => g.phase === 'play' || g.phase === 'intro' || g.phase === 'clear', shieldLeft: () => g.shieldUntil - g.t, iceReady, iceLeft: () => Math.max(0, Math.ceil(g.iceAt - g.t)), beaming: () => !!g.beam, setAim: a => { g.aim = a; }, ground,
    stop: () => { g.phase = 'idle'; g.mons = []; g.todo = []; g.floats = []; g.cuts = []; g.fields = []; g.beam = null; g.aim = null; g.claws = []; g.sw = [[], []]; g.slashUntil = -1; } };
}
