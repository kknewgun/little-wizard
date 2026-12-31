// 電影感圖層（WebGL）：把鏡頭畫面當貼圖畫出來，再加上
//   1. 打光：魔法的光會照亮畫面裡的人和房間
//   2. 扭曲：火焰熱浪、爆炸衝擊波、護盾折射
//   3. 用雜訊算出來、會流動的火焰／爆炸／能量護盾
// 每一幀由外面丟進「發光體」清單：{ type, x, y, r, a, k, c:[r,g,b] }（螢幕 CSS 像素）
//   type 1 火球　2 爆炸（r 是目前半徑，k 是進度 0~1）　3 護盾　4 純光源
//   type 6 混沌能量（紅色能量球＋能量絲，k 是爆開進度）　7 風刃（k 是飛行方向的角度）　← 這兩種只有素材圖載入後才有
//   素材圖（fx_atlas.jpg，Gemini 生的黑底特效圖，3×2 格：護盾法陣、火球、爆炸、混沌球、能量絲、風刃）載入後，火球／爆炸／護盾改用素材圖
//   type 5 怪物（貼圖，fx_mon.webp 8×8 格；r 半個身高，k 消散進度，rot 傾斜，sq 壓扁拉長，hit 閃白，cell 第幾格，st 1 結冰 2 燒傷 3 觸電 4 氣功，wound 受傷程度 0~1，far 多遠 0~1，fly 會飛）

const MAXE = 18;

const VS = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `
precision highp float;
uniform sampler2D uV, uM, uB, uD, uS;   // uD：場景的遠近圖（白＝近）　uS：怪物圖集
uniform float uDon, uDol;      // 有沒有遠近圖、鏡頭往前推多少
   // 鏡頭、人像遮罩（白＝人）、背景圖
uniform float uBg;             // 換背景：0 不換　1 魔法星空　2 背景圖　3 魔法世界（整個畫面都是場景圖，不顯示鏡頭）
uniform vec2 uPar;             // 魔法世界：場景跟著手稍微平移（有一點立體感）
uniform sampler2D uA;          // 特效素材圖（3×2 格）
uniform float uAon;
uniform vec2 uBs, uMs;         // 背景圖尺寸、遮罩尺寸
uniform vec2 uRes, uCss, uShake;
uniform vec4 uMap;            // ox, oy, 1/(vw*s), 1/(vh*s)
uniform float uT, uDim;
uniform int uN;
uniform vec4 uE[${MAXE}];     // x, y, r, a
uniform vec4 uP[${MAXE}];     // type, k, 怪物：rot, sq
uniform vec3 uK[${MAXE}];     // 顏色
uniform vec4 uQ[${MAXE}];     // 怪物：hit, seed（會飛的 +10）, cell + far, st + wound

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= .5; } return v; }
vec3 tile(float idx, vec2 q){     // 取素材圖第 idx 格；q：-1~1 是整格，超出就是黑
  if (abs(q.x) > 1. || abs(q.y) > 1.) return vec3(0.);
  vec2 c = vec2(mod(idx, 3.), floor(idx / 3.));
  return texture2D(uA, (c + clamp(q * .5 + .5, .004, .996)) / vec2(3., 2.)).rgb;
}
vec2 rot2(float a, vec2 v){ float c = cos(a), s = sin(a); return vec2(c * v.x + s * v.y, -s * v.x + c * v.y); }
vec3 sky(vec2 p, float t){        // 魔法星空：星雲、極光、星星、月亮、遠山
  float asp = uCss.x / uCss.y; vec2 q = vec2(p.x * asp, p.y);
  vec3 c = mix(vec3(.05, .03, .17), vec3(.2, .08, .34), p.y);
  c += vec3(.4, .13, .55) * pow(fbm(q * 2.2 + vec2(t * .02, 0.)), 2.) * .9;
  c += vec3(.05, .38, .45) * pow(fbm(q * 3.1 + vec2(-t * .03, 4.)), 3.) * 1.3;
  float au = exp(-pow((p.y - .34 - .1 * sin(q.x * 2.5 + t * .3)) / .09, 2.)) * (.4 + .6 * fbm(vec2(q.x * 6., t * .4)));
  c += vec3(.1, .85, .55) * au * .4;
  vec2 g = q * 36., id = floor(g); float h = hash(id);
  vec2 f = fract(g) - .5 - (vec2(hash(id + 1.3), hash(id + 7.1)) - .5) * .6;
  c += vec3(step(.88, h) * smoothstep(.1, 0., length(f)) * (.6 + .4 * sin(t * 3. + h * 60.)));
  float ml = length(q - vec2(asp * .82, .2));
  c += vec3(1., .95, .8) * (smoothstep(.075, .068, ml) * .9 + exp(-ml * ml * 40.) * .35);
  float hill = .8 + .07 * sin(q.x * 3. + 1.) + .06 * fbm(vec2(q.x * 4., 2.));
  return mix(c, vec3(.03, .02, .08), smoothstep(hill - .004, hill + .004, p.y)) * 1.35;
}
vec3 fireRamp(float t){ t = clamp(t, 0., 1.); return vec3(smoothstep(0., .45, t) * 1.25, smoothstep(.2, .8, t) * 1.05, smoothstep(.55, 1., t)); }
float hexLine(vec2 p){            // 到最近蜂巢格邊線的距離感
  vec2 s = vec2(1., 1.7320508);
  vec2 a = mod(p, s) - s * .5, b = mod(p - s * .5, s) - s * .5;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  g = abs(g);
  return .5 - max(dot(g, s * .5), g.x);
}

void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes * uCss;
  float t = uT;

  // ---- 扭曲 ----
  vec2 off = uShake;
  for (int i = 0; i < ${MAXE}; i++) {
    if (i >= uN) break;
    vec4 e = uE[i]; float ty = uP[i].x;
    vec2 d = px - e.xy; float dist = length(d), r = e.z;
    if (ty < 1.5) {                                   // 火球：熱浪，往上飄
      float w = smoothstep(2.6 * r, .4 * r, length(d * vec2(1., d.y < 0. ? .55 : 1.)));
      if (w > 0.) { vec2 q = px * .022 + vec2(0., t * 2.4);
        off += (vec2(fbm(q), fbm(q + 7.7)) - .5) * 34. * w * e.w; }
    } else if (ty < 2.5) {                            // 爆炸：一圈衝擊波把畫面推開
      float w = exp(-pow((dist - r) / (.1 * r + 14.), 2.));
      off += normalize(d + .001) * w * 46. * e.w;
      float h = smoothstep(r, 0., dist);
      if (h > 0.) off += (vec2(fbm(px * .02 + t), fbm(px * .02 - t + 4.)) - .5) * 30. * h * e.w;
    } else if (ty < 3.5) {                            // 護盾：像玻璃球一樣折射
      float k = dist / r;
      if (k < 1.) off -= d * .2 * pow(k, 3.) * e.w;
      off += normalize(d + .001) * sin((k - 1.) * 40. - t * 6.) * 3. * exp(-pow((k - 1.) / .1, 2.)) * e.w;
    }
  }

  vec2 sp = px + off;
  vec2 uv = vec2((uCss.x - sp.x - uMap.x) * uMap.z, (sp.y - uMap.y) * uMap.w);
  vec3 col = texture2D(uV, clamp(uv, 0., 1.)).rgb;
  if (uBg > .5) {                                                                // 換背景：人留著，後面換掉
    vec2 mu = clamp(uv, 0., 1.), mt = 1.3 / uMs;                                   // 邊緣羽化：取周圍幾點平均，再往內收一點（不留一圈房間）
    float pm = texture2D(uM, mu).r * .36 + (texture2D(uM, mu + mt).r + texture2D(uM, mu - mt).r
      + texture2D(uM, mu + vec2(mt.x, -mt.y)).r + texture2D(uM, mu + vec2(-mt.x, mt.y)).r) * .16;
    float person = uBg > 2.5 ? 0. : smoothstep(.4, .7, pm);
    vec3 bg;
    if (uBg > 1.5) { vec2 b = sp / uCss; float ai = uBs.x / uBs.y, as = uCss.x / uCss.y;
      if (as > ai) b.y = (b.y - .5) * ai / as + .5; else b.x = (b.x - .5) * as / ai + .5;
      if (uBg > 2.5) { b = (b - .5) / 1.12 + .5;
        float dep = .5;
        if (uDon > .5) {                               // 立體感：越近的東西跟著鏡頭移動越多，遠的幾乎不動
          vec2 o = vec2(0.);
          for (int k = 0; k < 5; k++) { dep = texture2D(uD, clamp(b + o, 0., 1.)).r; o = mix(o, uPar * (.12 + dep) + (vec2(.5, .3) - b) * uDol * dep, .75); }
          b += o;
        } else b += uPar;
        bg = texture2D(uB, clamp(b, 0., 1.)).rgb * 1.45;
        if (uDon > .5) {
          float warm = smoothstep(.12, .45, bg.r - bg.b);                         // 燈火會閃
          bg *= 1. + warm * (noise(vec2(uT * 6., floor(b.x * 14.) * 3.7)) - .5) * .5;
          float mist = fbm(b * vec2(4., 11.) + vec2(uT * .05 + dep * 2., uT * .015));   // 遠處的霧慢慢飄
          bg = mix(bg, vec3(.3, .34, .5), mist * mist * smoothstep(.6, .06, dep) * smoothstep(.12, .4, b.y) * .75);
        } }
      else bg = texture2D(uB, clamp(b, 0., 1.)).rgb * 1.3; }
    else bg = sky(sp / uCss, uT);
    col = mix(bg, col, person);
  }
  float lum = dot(col, vec3(.3, .6, .1));
  col = mix(vec3(lum), col, 1.12) * uDim * vec3(.93, .9, 1.06);                  // 壓暗一點、帶一點夜色，魔法才亮得出來
  vec2 vq = px / uCss - .5;
  col *= 1. - dot(vq, vq) * .9;

  // ---- 打光 + 發光體 ----
  vec3 add = vec3(0.);
  for (int i = 0; i < ${MAXE}; i++) {
    if (i >= uN) break;
    vec4 e = uE[i]; float ty = uP[i].x, k = uP[i].y; vec3 K = uK[i];
    vec2 d = px - e.xy; float dist = length(d), r = e.z, a = e.w;
    if (ty > 4.5 && ty < 5.5) {                       // 怪物
      vec4 Q = uQ[i]; float seed = mod(Q.y, 10.), fly = step(9.9, Q.y), cell = floor(Q.z), far = fract(Q.z), st = floor(Q.w), wound = fract(Q.w) / .9;
      vec2 sq = (d / r - vec2(0., mix(.93, 1.42, fly))) * vec2(1.4, 4.6);          // 地上的影子
      col *= 1. - .62 * exp(-dot(sq, sq) * 2.2) * a * (1. - k) * (1. - .45 * fly);
      vec2 q = rot2(uP[i].z, d) / r; q *= vec2(uP[i].w, 1. / uP[i].w);
      if (abs(q.x) < 1. && abs(q.y) < 1.) {
        vec4 tx = texture2D(uS, (vec2(mod(cell, 8.), floor(cell / 8.)) + clamp(q * .5 + .5, .012, .988)) / 8.);
        float m = smoothstep(.12, .75, tx.a), n = fbm(q * 3.2 + seed * 3.);
        vec3 bc = tx.rgb / max(tx.a, .02);
        bc = pow(bc, vec3(1.1)) * 1.32;
        float lb = dot(bc, vec3(.3, .6, .1));
        if (wound > .02) {                             // 受傷：身上出現發光的裂痕，傷越重越多
          float cr = abs(fbm(q * 4.5 + seed * 5.) - .5), w2 = wound * smoothstep(.25, .75, n + wound * .35);
          bc = mix(bc, bc * vec3(.62, .45, .45), w2 * .7);
          bc += vec3(1.5, .38, .12) * smoothstep(.03, .004, cr) * w2 * (.75 + .25 * sin(t * 6. + seed));
        }
        if (st > .5 && st < 1.5) {                     // 結冰
          float ridge = pow(1. - abs(noise(q * 7. + seed) * 2. - 1.), 7.);
          bc = mix(bc, vec3(.34, .62, .85) * (.35 + lb * 1.3), .82) + vec3(.7, .9, 1.) * ridge * .4 + vec3(.5, .75, .95) * smoothstep(.8, .25, tx.a) * .8;
          bc += vec3(.8, .95, 1.) * pow(max(0., 1. - abs(fract(q.x * .35 + q.y * .35 - t * .22) * 2. - 1.) * 5.), 2.) * .35;
        } else if (st > 1.5 && st < 2.5) {             // 燒傷：由下往上發紅、焦黑
          bc = mix(bc, bc * .35, smoothstep(.35, .7, n) * .7) + vec3(1.3, .42, .06) * smoothstep(.35, .75, fbm(q * 4. + vec2(seed, t * 2.6))) * (.45 + .4 * q.y);
        } else if (st > 2.5) bc = mix(bc, vec3(lb) * vec3(.65, .85, 1.5) + vec3(.1, .2, .45), .55 + .45 * step(.5, fract(t * 11.)));   // 觸電／氣功：青白閃
        bc = mix(bc, vec3(.13, .15, .26) + lb * .28, far * .4);                                 // 遠的怪罩在霧裡
        bc = mix(bc, vec3(1.5, 1.35, 1.2), Q.x * .75);
        float nd = fbm(q * 3. + seed) + .08, K1 = k * 1.35;     // 死掉：一塊一塊散掉，邊緣有餘燼
        float dis = smoothstep(K1 - .12, K1 + .03, nd);
        add += K * (smoothstep(K1 - .12, K1 + .03, nd + .14) - dis) * m * 1.6 * step(.001, k) * a;
        col = mix(col, bc, m * dis * a);
      }
      continue;
    }
    if (uAon > .5 && ty > 2.5 && ty < 3.5) K = vec3(1., .6, .2);                 // 素材圖的護盾是橘金色
    float L = a * r * r / (dist * dist + r * r * .45);
    col += (col * 1.9 + .03) * K * min(L, 1.7) * (ty < 3.5 && ty > 2.5 ? .1 : 1.);   // 光打在人和房間上
    vec2 q = d / r;
    if (uAon > .5) {                                  // ---- 用素材圖畫（會轉、會被雜訊扭動，看起來是活的）----
      if (dist < r * 2.4 && (ty < 3.5 || ty > 5.5)) {  // 只在特效附近才算（整個畫面都算的話，平板的顯示晶片會撐不住）
        vec2 w = vec2(fbm(q * 1.7 + vec2(0., t * 2.1)), noise(q * 2.3 + vec2(5., -t * 1.9))) - .5;
        if (ty < 1.5) {                               // 火球
          add += (tile(1., rot2(t * .5, q) / 1.9 + w * .22) + tile(1., rot2(2. - t * .8, q) / 1.45 - w * .22) * .6) * a * 1.5
               + vec3(1., .9, .7) * exp(-dot(q, q) * 6.) * a * .7;
        } else if (ty < 2.5) {                        // 爆炸
          add += tile(2., q / 1.25 + w * .1) * (1.3 - k) * 1.9 * (1. - k * k);
        } else if (ty < 3.5) {                        // 護盾：兩層法陣反方向轉，火花明暗閃動
          add += (tile(0., rot2(t * .3, q) / 1.3) * (.8 + .5 * noise(q * 5. + t * 2.5)) + tile(0., rot2(-t * .55, q) / .66) * .5) * a * 1.5;
        } else if (ty < 6.5) {                        // 混沌能量
          add += (tile(3., rot2(t * .9, q) / 1.25 + w * .25) * 1.3 + tile(4., rot2(-t * 1.4, q) / 1.6 - w * .25) * (.8 + k)) * a * 1.5;
        } else {                                      // 風刃
          add += tile(5., rot2(k, q) / 1.15) * a * 1.9;           // 彎月本來就在格子中間（v46 以前多挪了半格，彎月會出現在手下面很遠，看起來像另外一道）
        }
      }
      if (ty > 1.5 && ty < 2.5) add += (K * .8 + .2) * exp(-pow((dist - r) / (.035 * r + 5.), 2.)) * a * 1.2;   // 爆炸的衝擊波亮環
      continue;
    }
    if (ty < 1.5) {                                   // 火球本體
      if (dist < r * 2.6) {
        vec2 fq = q * vec2(1., q.y < 0. ? .62 : 1.);           // 火舌往上拉長
        float n = fbm(q * 1.9 + vec2(0., t * 3.2)) + .5 * fbm(q * 4.3 + vec2(3., t * 5.));
        float v = 1.5 - length(fq) * 1.05 + (n - .75) * 1.25;
        add += fireRamp(v * .8) * a * smoothstep(0., .25, v);
        add += vec3(1., .95, .8) * exp(-dot(q, q) * 5.) * a * 1.3;
      }
    } else if (ty < 2.5) {                            // 爆炸火團 + 衝擊波亮環
      if (dist < r * 1.25) {
        float n = fbm(q * 2.6 + vec2(t * .9, -t * .7)) + .5 * fbm(q * 6. - t);
        float v = (1.05 - length(q)) * 1.6 + (n - .75) * 1.5 - k * 1.1;
        add += fireRamp(v) * smoothstep(0., .2, v) * (1.15 - k);
      }
      add += (K * .8 + .2) * exp(-pow((dist - r) / (.035 * r + 5.), 2.)) * a * 1.6;
    } else if (ty < 3.5) {                            // 能量護盾
      float kk = dist / r;
      if (kk < 1.06) {
        float inside = step(kk, 1.);
        float fres = pow(kk, 4.5) * inside;
        float flow = fbm(q * 3.2 + vec2(t * .5, -t * .8));
        float hx = smoothstep(.07, .0, hexLine(q * 4.6)) * (.35 + .65 * (.5 + .5 * sin(kk * 9. - t * 5.5)));
        float streak = pow(fbm(vec2(atan(q.y, q.x) * 3., kk * 2. - t * 1.6)), 3.) * 2.2;
        add += K * a * inside * (fres * .6 + flow * flow * kk * .14 + hx * kk * kk * .32 + streak * kk * kk * .2);
        add += vec3(1.) * a * exp(-pow((kk - 1.) / .014, 2.)) * .9;
        add += K * a * exp(-pow((kk - 1.) / .05, 2.)) * .45;
        add += vec3(1.) * a * inside * pow(max(0., 1. - length(q - vec2(-.38, -.42)) * 2.6), 2.) * .22;   // 高光
      }
    }
  }
  col += add;
  col = 1. - exp(-col * 1.5);                                                    // 高光柔和溢出，不會死白
  col += (hash(px + fract(t) * 91.) - .5) * .025;                                // 一點底片顆粒
  gl_FragColor = vec4(col, 1.);
}`;

// 編譯很久（第一次開約 4 秒）：丟給顯示卡驅動在背景編，編好才回傳，中間不卡畫面。不能用就回傳 null
export async function makeGl(canvas, video) {
  let gl;
  try { gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch (e) {}
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  let prog;
  try {
    prog = gl.createProgram();
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS), par = gl.getExtension('KHR_parallel_shader_compile');
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (par) while (!gl.isContextLost() && !gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 40));
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog) || '編譯失敗');
  } catch (e) { console.warn('WebGL 特效不能用，改用一般畫面', e); return null; }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const mkTex = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t; };
  mkTex(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([255]));   // 人像遮罩
  mkTex(2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([20, 11, 46]));         // 背景圖
  mkTex(3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));            // 特效素材圖
  mkTex(4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([0]));      // 場景遠近圖
  mkTex(5); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));       // 怪物圖集
  const tex = mkTex(0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([20, 11, 46]));
  const U = n => gl.getUniformLocation(prog, n);
  const u = { res: U('uRes'), css: U('uCss'), shake: U('uShake'), map: U('uMap'), t: U('uT'), dim: U('uDim'), n: U('uN'), e: U('uE'), p: U('uP'), k: U('uK'), q: U('uQ'), bg: U('uBg'), par: U('uPar'), bs: U('uBs'), ms: U('uMs') };
  gl.uniform1i(U('uV'), 0); gl.uniform1i(U('uM'), 1); gl.uniform1i(U('uB'), 2); gl.uniform1i(U('uA'), 3); gl.uniform1i(U('uD'), 4); gl.uniform1i(U('uS'), 5);
  const uDon = U('uDon'), uDol = U('uDol'); let depthOn = 0, monOn = false, dolly = 0;
  const uAon = U('uAon'); let atlasOn = 0;
  let bgMode = 0, bgW = 1, bgH = 1, maskBuf = null, mW = 1, mH = 1, quality = 1;
  const E = new Float32Array(MAXE * 4), P = new Float32Array(MAXE * 4), K = new Float32Array(MAXE * 3), Q = new Float32Array(MAXE * 4);
  let lastVT = -1, dead = false, parX = 0, parY = 0;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; });

  // list：發光體；W,H：CSS 尺寸；M：{s,ox,oy} 鏡頭貼合參數；回傳 false 表示這一幀沒畫成（外面要退回一般畫面）
  function render(list, W, H, M, now, sx, sy) {
    if (dead) return false;
    try {
      const sc = Math.min(1, 1100 / Math.max(W, H)) * Math.min(devicePixelRatio || 1, 1.25) * quality;
      const cw = Math.max(2, Math.round(W * sc)), ch = Math.max(2, Math.round(H * sc));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      gl.viewport(0, 0, cw, ch);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1f(uAon, atlasOn); gl.uniform1f(u.bg, bgMode); gl.uniform1f(uDon, depthOn); gl.uniform1f(uDol, dolly); gl.uniform2f(u.bs, bgW, bgH); gl.uniform2f(u.ms, Math.max(1, mW), Math.max(1, mH)); gl.uniform2f(u.par, parX, parY);
      if (video.readyState >= 2 && video.currentTime !== lastVT) {
        lastVT = video.currentTime;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
      }
      list.forEach((q, i) => { q.o = i; });
      list = list.filter(q => Number.isFinite(q.x + q.y + q.r + q.a + (q.rot || 0) + (q.sq || 1) + (q.k || 0)));   // 有一個數字壞掉整個畫面會變黑
      if (list.length > MAXE) { list.sort((a, b) => ((b.type === 5) - (a.type === 5)) || b.a * b.r - a.a * a.r); list.length = MAXE; }
      list.sort((a, b) => ((b.type === 5) - (a.type === 5)) || a.o - b.o);     // 怪物先畫（遠的在前），魔法的光才會照在牠們身上
      list.forEach((q, i) => {
        E[i * 4] = q.x; E[i * 4 + 1] = q.y; E[i * 4 + 2] = Math.max(1, q.r); E[i * 4 + 3] = q.a;
        P[i * 4] = q.type; P[i * 4 + 1] = q.k || 0; P[i * 4 + 2] = q.rot || 0; P[i * 4 + 3] = q.sq || 1;
        Q[i * 4] = q.hit || 0; Q[i * 4 + 1] = (q.seed || 0) + (q.fly ? 10 : 0); Q[i * 4 + 2] = (q.cell || 0) + Math.min(0.95, q.far || 0); Q[i * 4 + 3] = (q.st || 0) + Math.min(1, q.wound || 0) * 0.9;
        K[i * 3] = q.c[0] / 255; K[i * 3 + 1] = q.c[1] / 255; K[i * 3 + 2] = q.c[2] / 255;
      });
      const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
      gl.uniform2f(u.res, cw, ch); gl.uniform2f(u.css, W, H); gl.uniform2f(u.shake, -sx, -sy);
      gl.uniform4f(u.map, M.ox, M.oy, 1 / (vw * M.s), 1 / (vh * M.s));
      gl.uniform1f(u.t, (now / 1000) % 600); gl.uniform1f(u.dim, 0.66); gl.uniform1i(u.n, list.length);
      gl.uniform4fv(u.e, E); gl.uniform4fv(u.p, P); gl.uniform3fv(u.k, K); gl.uniform4fv(u.q, Q);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    } catch (e) { console.warn('WebGL 特效停用', e); dead = true; return false; }
  }
  // 人像遮罩：Float32Array（0~1，1＝人），w×h，第一列是畫面最上面
  function setMask(arr, w, h) {
    if (dead) return;
    let buf = arr;                                    // Uint8Array（0~255）直接用；Float32Array（0~1）先轉
    if (!(arr instanceof Uint8Array)) { if (!maskBuf || maskBuf.length !== w * h) maskBuf = new Uint8Array(w * h); for (let i = 0; i < maskBuf.length; i++) maskBuf[i] = arr[i] * 255; buf = maskBuf; }
    mW = w; mH = h;
    gl.activeTexture(gl.TEXTURE1); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, w, h, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, buf);
    gl.activeTexture(gl.TEXTURE0);
  }
  function setBgImage(img) {
    if (dead) return;
    gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.activeTexture(gl.TEXTURE0);
    bgW = img.naturalWidth || img.width; bgH = img.naturalHeight || img.height;
  }
  function setDepth(img) {                            // null：這個場景沒有遠近圖
    if (dead) return; depthOn = 0; if (!img) return;
    gl.activeTexture(gl.TEXTURE4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, img); gl.activeTexture(gl.TEXTURE0); depthOn = 1;
  }
  function setMon(img) {                              // 怪物圖集要 2048×2048（才能做縮小用的 mipmap，遠處的怪才不會閃爍）
    if (dead) return;
    gl.activeTexture(gl.TEXTURE5); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.activeTexture(gl.TEXTURE0); monOn = true;
  }
  function setAtlas(img) {
    if (dead) return;
    gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.activeTexture(gl.TEXTURE0);
    atlasOn = 1;
  }
  return { render, diag: () => (gl.isContextLost() ? '遺失' : '') + (dead ? '停用' : '') + (e => e ? '錯' + e : '')(gl.getError()), setAtlas, atlasOff: () => { atlasOn = 0; }, setQuality: v => { quality = v; }, setMask, setBgImage, setDepth, setMon, monOn: () => monOn, setDolly: v => { dolly = v; }, setPar: (x, y) => { parX = x; parY = y; }, setBg: m => { bgMode = m; } };
}
