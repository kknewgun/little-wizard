// 魔法闖關：怪物源源不絕從遠方走過來，頭上顯示牠怕哪個魔法。
// 打死加分，殺夠數量過關，下一關更快、更多、種類更多；每三關最後有大魔王。
// 怪物走到面前沒被擋住就扣一顆心，心沒了結算分數。
// 遊戲有自己的時鐘：看不到手的時候整個暫停，小朋友離開一下不會被偷打。

const KINDS = {
  imp:     { ch: '👾', weak: 'circle', hp: 1, pts: 10, speed: 1 },
  bat:     { ch: '🦇', weak: 'wave',   hp: 1, pts: 10, speed: 1.2 },
  ghost:   { ch: '👻', weak: 'burst',  hp: 1, pts: 15, speed: 0.9 },
  spider:  { ch: '🕷️', weak: 'circle', hp: 2, pts: 25, speed: 0.8 },
  pumpkin: { ch: '🎃', weak: 'burst',  hp: 2, pts: 25, speed: 0.8 },
  alien:   { ch: '👽', weak: 'wave',   hp: 2, pts: 25, speed: 0.9 },
  dragon:  { ch: '🐉', weak: 'circle', hp: 5, pts: 100, speed: 0.3, boss: true },
};
const ORDER = ['imp', 'bat', 'ghost', 'spider', 'pumpkin', 'alien'];
const ICON = { circle: '🔥', wave: '🍃', burst: '💥' };
const HAND = { circle: '☝️', wave: '👋', burst: '✊' };
const NAME = { circle: '火球術', wave: '風之術', burst: '爆炸術' };
export const RAINBOW_NEED = 6;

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

// api：{ W(), H(), ctx, fx, speak, toast, tone, chime, fanfare, shake(px), fire(from, r, target), shield(caster), hud(), over(result), best(), saveBest(n) }
export function makeAdventure(api) {
  const g = { level: 1, score: 0, hearts: 5, kills: 0, goal: 5, rainbow: 0, shieldUntil: -1, phase: 'idle', t: 0, nextSpawn: 0,
    mons: [], floats: [], todo: [], bossOut: false, tipShield: false, cfg: levelCfg(1), id: 0 };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const at = (dt, fn) => g.todo.push({ at: g.t + dt, fn });
  const alive = m => m.state !== 'dying';

  function pos(m) {
    const W = api.W(), H = api.H(), sway = Math.sin(g.t * 1.3 + m.ph) * W * 0.035 * (1 - m.z * 0.6);
    return { x: W * m.lane + sway, y: H * (0.17 + 0.43 * m.z), size: Math.min(W, H) * (0.085 + 0.17 * m.z) * (m.boss ? 1.8 : 1) };
  }

  function start() {
    g.level = 1; g.score = 0; g.hearts = 5; g.rainbow = 0; g.t = 0; g.todo = []; g.floats = []; g.tipShield = false;
    startLevel();
  }
  function startLevel() {
    g.cfg = levelCfg(g.level); g.kills = 0; g.goal = g.cfg.goal; g.mons = []; g.bossOut = false; g.shieldUntil = -1;
    g.phase = 'intro'; g.nextSpawn = g.t + 2.4;
    api.toast(`第 ${g.level} 關`);
    const fresh = ORDER[g.level - 1] && KINDS[ORDER[g.level - 1]];
    api.speak(g.level === 1 ? '怪物來了！看牠頭上的圖案。火焰圖案，就用食指畫圈圈變出火球，再丟出去打牠！'
      : fresh ? `第${g.level}關！新的怪物怕${NAME[fresh.weak]}。` + (g.cfg.boss ? '最後還有大魔王喔！' : '')
      : `第${g.level}關！怪物越來越快了，加油！`);
    api.tone(392, 0.2, 'triangle', 0.12); api.tone(523, 0.3, 'triangle', 0.12, 0.15);
    at(2.2, () => { if (g.phase === 'intro') g.phase = 'play'; });
    api.hud();
  }

  function spawn(kind) {
    const k = KINDS[kind];
    let lane = rnd(0.16, 0.84);
    for (let i = 0; i < 6 && g.mons.some(m => m.z < 0.3 && Math.abs(m.lane - lane) < 0.16); i++) lane = rnd(0.16, 0.84);   // 別跟剛出來的疊在一起
    g.mons.push({ id: ++g.id, kind, ch: k.ch, weak: k.weak, hp: k.hp, hp0: k.hp, pts: k.pts, speed: k.speed, boss: !!k.boss,
      lane: k.boss ? 0.5 : lane, z: 0, ph: rnd(0, 6.28), state: 'walk', bornT: g.t, hitT: -9, dieT: -9, fly: 0 });
  }

  // 施法。info：{ from:{x,y}（螢幕座標）, r, caster }
  function cast(id, info = {}) {
    if (g.phase !== 'play' && g.phase !== 'intro') return;
    const weakTo = w => g.mons.filter(m => alive(m) && m.weak === w).sort((a, b) => b.z - a.z);
    if (id === 'shield') {
      g.shieldUntil = g.t + 3.8; api.shield(info.caster || 0);
    } else if (id === 'rainbow') {
      if (g.rainbow < RAINBOW_NEED) return;
      g.rainbow = 0; api.fx.rainbow();
      at(0.8, () => { for (const m of g.mons.filter(alive)) hit(m, m.boss ? 2 : 99, 0); });
    } else if (id === 'circle') {
      const targets = weakTo('circle').slice(0, 3), from = info.from || { x: api.W() / 2, y: api.H() * 0.7 };
      if (!targets.length) { api.fire(from, info.r || 90); return; }
      for (const m of targets) {
        m.state = 'stun'; const p = pos(m);
        api.fire(from, info.r || 90, { x: p.x, y: p.y });
        at(0.5, () => hit(m, 1, 0));
      }
    } else if (id === 'wave') {
      api.fx.wind();
      const ts = weakTo('wave'); ts.forEach(m => { m.state = 'stun'; });
      at(0.45, () => ts.forEach(m => hit(m, 1, 1)));
    } else if (id === 'burst') {                    // 爆炸術：怕爆炸的怪物一隻一隻被炸
      const ts = weakTo('burst');
      if (!ts.length) { api.explode(api.W() / 2, api.H() * 0.35, 190); return; }
      ts.forEach((m, i) => {
        m.state = 'stun';
        at(i * 0.14, () => { if (alive(m)) { const p = pos(m); api.explode(p.x, p.y, Math.max(170, p.size * 1.9)); } });
        at(i * 0.14 + 0.18, () => hit(m, 1, 0));
      });
    }
    api.hud();
  }

  function hit(m, dmg, fly) {
    if (!alive(m) || !g.mons.includes(m)) return;
    m.hp -= dmg; m.hitT = g.t;
    const p = pos(m);
    api.shake(m.boss ? 8 : 3); api.tone(240, 0.2, 'square', 0.1, 0, 90);
    if (m.hp > 0) {                                 // 還沒死：被打退一段
      m.state = 'walk'; m.z = Math.max(0.05, m.z - (m.boss ? 0.3 : 0.25));
      api.fx.burst(p.x, p.y, 10, 300);
      if (m.boss) { const o = ['circle', 'wave', 'burst'].filter(w => w !== m.weak); m.weak = o[(Math.random() * o.length) | 0]; api.speak(`大魔王現在怕${NAME[m.weak]}！`); }
      return;
    }
    kill(m, m.pts, fly);
  }
  function kill(m, pts, fly) {
    const p = pos(m);
    m.state = 'dying'; m.dieT = g.t; m.fly = fly;
    g.score += pts; g.kills++; g.rainbow = Math.min(RAINBOW_NEED, g.rainbow + 1);
    g.floats.push({ x: p.x, y: p.y - p.size * 0.5, text: '+' + pts, t0: g.t });
    api.fx.celebrate(p.x, p.y); api.chime();
    if (g.rainbow === RAINBOW_NEED && !g.saidRainbow) { g.saidRainbow = true; api.speak('彩虹集滿了！兩隻手靠在一起，把怪物全部消滅！'); }
    if (g.rainbow < RAINBOW_NEED) g.saidRainbow = false;
    api.hud();
    checkClear(m);
  }
  function checkClear(dead) {
    if (g.phase !== 'play' || g.kills < g.goal) return;
    if (g.cfg.boss && !g.bossOut) {
      g.bossOut = true; spawn('dragon');
      api.toast('🐉 大魔王出現！'); api.speak('大魔王黑暗大龍出現了！看牠頭上的圖案打牠！');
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
    at(3.6, () => { g.level++; startLevel(); });
  }

  function reach(m) {                               // 怪物走到面前
    const p = pos(m);
    if (g.t < g.shieldUntil) {
      api.fx.ring(p.x, p.y, 20, p.size * 2, 0.5, '110,225,255', 8);
      kill(m, 5, 0);
      return;
    }
    g.mons.splice(g.mons.indexOf(m), 1);
    g.hearts--;
    api.fx.flash('255,40,40', 0.4); api.shake(12); api.tone(120, 0.5, 'sawtooth', 0.16, 0, 50);
    api.hud();
    if (g.hearts <= 0) {
      g.phase = 'over';
      const best = Math.max(api.best(), g.score), isNew = g.score > api.best();
      if (isNew) api.saveBest(g.score);
      at(0, () => {}); api.over({ level: g.level, score: g.score, best, isNew });
    } else api.speak('哎呀被打到了！怪物靠近的時候，張開手停住，用護盾擋住！');
  }

  // dt：秒；active：看得到手（看不到就暫停）
  function tick(dt, active) {
    if (g.phase === 'idle' || g.phase === 'over' || !active) return;
    g.t += dt;
    for (let i = g.todo.length - 1; i >= 0; i--) if (g.todo[i].at <= g.t) { const f = g.todo[i].fn; g.todo.splice(i, 1); f(); }
    for (let i = g.mons.length - 1; i >= 0; i--) {
      const m = g.mons[i];
      if (m.state === 'dying') { if (g.t - m.dieT > 0.9) g.mons.splice(i, 1); continue; }
      if (m.state !== 'walk' || g.phase !== 'play') continue;
      m.z += dt * m.speed / g.cfg.travel;
      if (m.z > 0.72 && !g.tipShield && g.t >= g.shieldUntil) { g.tipShield = true; api.speak('怪物靠近了！來不及打的話，張開手停住，用護盾擋住！'); }
      if (m.z >= 1) reach(m);
    }
    if (g.phase === 'play' && !g.bossOut && g.t >= g.nextSpawn && g.mons.filter(alive).length < g.cfg.maxOn) {
      spawn(g.cfg.pool[(Math.random() * g.cfg.pool.length) | 0]);
      g.nextSpawn = g.t + g.cfg.gap * rnd(0.8, 1.2);
    }
    for (let i = g.floats.length - 1; i >= 0; i--) if (g.t - g.floats[i].t0 > 1.2) g.floats.splice(i, 1);
  }

  function draw(now) {
    const ctx = api.ctx, fx = api.fx;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const m of [...g.mons].sort((a, b) => a.z - b.z)) {
      const p = pos(m);
      let sc = Math.min(1, (g.t - m.bornT) / 0.5), rot = 0, alpha = 1, x = p.x, y = p.y + Math.sin(g.t * 3 + m.ph) * p.size * 0.06;
      if (m.state === 'stun') { x += (Math.random() - 0.5) * p.size * 0.12; y += (Math.random() - 0.5) * p.size * 0.12; }
      const th = g.t - m.hitT;
      if (th < 0.4) sc *= 0.8 + 0.5 * th;
      if (m.state === 'dying') { const k = Math.min(1, (g.t - m.dieT) / 0.9); sc *= 1 - k * 0.9; rot = k * 8; alpha = 1 - k; x += m.fly * k * api.W() * 0.6; y -= k * p.size * (m.fly ? 1.5 : 0.8); }
      if (sc < 0.02) continue;
      const s = p.size * sc, danger = alive(m) ? Math.max(0, (m.z - 0.7) / 0.3) : 0;
      fx.orb(x, y, s * 1.1, m.boss ? '170,60,255' : '120,80,235', 0.5 * alpha);
      if (danger > 0) fx.orb(x, y, s * (1.1 + danger * 0.4), '255,50,40', danger * 0.8 * (0.7 + 0.3 * Math.sin(now / 80)));
      fx.emit(4, x, y, s * (m.boss ? 1.3 : 0.9), (m.boss ? 0.5 : 0.28) * alpha, 0, danger > 0.3 ? '255,60,50' : m.boss ? '170,60,255' : '120,90,255');
      if (m.boss && alive(m)) fx.rune(x, y, s * 0.85, now / 1500, 0.5, '190,90,255');
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha; ctx.fillStyle = '#fff';
      ctx.font = `${s}px sans-serif`; ctx.fillText(m.ch, 0, 0); ctx.restore(); ctx.globalAlpha = 1;
      if (th < 0.2) fx.orb(x, y, s, '255,255,255', 1 - th / 0.2);
      if (!alive(m)) continue;
      // 頭上的提示：怕什麼魔法 + 要比什麼手勢
      const fs = Math.max(26, s * 0.5), by = y - s * 0.62 - fs * 0.75, bw = fs * 2.5, bh = fs * 1.45;
      ctx.fillStyle = 'rgba(30,14,70,.78)'; ctx.strokeStyle = danger > 0.3 ? '#ff7a6a' : '#ffe27a'; ctx.lineWidth = 3;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - bw / 2, by - bh / 2, bw, bh, bh / 2); else ctx.rect(x - bw / 2, by - bh / 2, bw, bh);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `${fs}px sans-serif`;
      ctx.fillText(ICON[m.weak], x - fs * 0.6, by); ctx.fillText(HAND[m.weak], x + fs * 0.6, by);
      if (m.hp0 > 1) { ctx.font = `${fs * 0.5}px sans-serif`; ctx.fillText('💜'.repeat(Math.max(0, m.hp)), x, y + s * 0.62); }
    }
    for (const f of g.floats) {
      const k = (g.t - f.t0) / 1.2;
      ctx.globalAlpha = 1 - k * k; ctx.font = `900 ${Math.round(34 + 10 * (1 - k))}px sans-serif`;
      ctx.lineWidth = 6; ctx.strokeStyle = '#6a2bd6'; ctx.fillStyle = '#ffe27a';
      ctx.strokeText(f.text, f.x, f.y - k * 70); ctx.fillText(f.text, f.x, f.y - k * 70);
    }
    ctx.globalAlpha = 1;
  }

  return { g, start, cast, tick, draw, playing: () => g.phase === 'play' || g.phase === 'intro', rainbowReady: () => g.rainbow >= RAINBOW_NEED,
    stop: () => { g.phase = 'idle'; g.mons = []; g.todo = []; g.floats = []; } };
}
