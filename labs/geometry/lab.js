'use strict';

// 数值模型同时在 Node 中直接运行。输入沿用控件上的单位，输出供图形、读数和推导共用。
const seq = (n, f) => Array.from({length: n}, (_, i) => f(i));
const each = (list, fn) => list.map(fn).join('');
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, dec = 2) => { const p = 10 ** dec; return Math.round(v * p) / p; };
const H = v => Math.round(v * 100);
const calm = v => Math.abs(v) < 1e-9 ? 0 : v;
const fixed = (v, digits = 3) => v === null ? '无定义' : String(+v.toFixed(digits)).replace('-', '−');
const pair = (p, digits = 3) => p ? '(' + fixed(p[0], digits) + ', ' + fixed(p[1], digits) + ')' : '无定义';
const num = v => String(+v.toFixed(5)).replace('-', '−');
const fac = v => v < 0 ? '(' + num(v) + ')' : num(v);
const prod = (x, y) => fac(x) + '×' + fac(y);
const sum2 = (x1, y1, x2, y2) => prod(x1, y1) + (x2*y2 < 0 ? ' − ' + prod(Math.abs(x2), Math.abs(y2)) : ' + ' + prod(x2, y2));
const signed = (c, v, first = false) => !c ? '' : (c < 0 === first ? '' : c < 0 ? ' − ' : ' + ') + (Math.abs(c) === 1 && v ? '' : num(Math.abs(c))) + (c < 0 && first ? '−' : '') + v;
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const hyp = p => Math.hypot(p[0], p[1]);
const mv = (A, v) => [A[0][0]*v[0] + A[0][1]*v[1], A[1][0]*v[0] + A[1][1]*v[1]];

// ---------- 方程组三种视角。a 固定为 (3,1)，乙粉 b 与目标 t 可改 ----------
// 全部用百分位整数计算，交叉差是否为零不受舍入影响。
function views(s) {
  const p = [300, 100], q = [H(s.b1), H(s.b2)], t = [H(s.t1), H(s.t2)], c = [H(s.x), H(s.y)];
  const Dh = p[0]*q[1] - p[1]*q[0], nx = t[0]*q[1] - t[1]*q[0], ny = p[0]*t[1] - p[1]*t[0], cross = p[0]*t[1] - p[1]*t[0];
  const sol = Dh ? [nx/Dh, ny/Dh] : null;
  const image = [(p[0]*c[0] + q[0]*c[1])/1e4, (p[1]*c[0] + q[1]*c[1])/1e4];
  return {a:[3, 1], b:[q[0]/100, q[1]/100], t:[t[0]/100, t[1]/100], D:Dh/1e4, cross:cross/1e4,
    kind: Dh ? '唯一解' : cross ? '无解' : '无穷多解', sol,
    exact: Dh ? p[0]*nx + q[0]*ny === t[0]*Dh && p[1]*nx + q[1]*ny === t[1]*Dh : null,
    combo:[c[0]/100, c[1]/100], image, r:[t[0]/100 - image[0], t[1]/100 - image[1]]};
}
const coef = v => Math.abs(v) === 1 ? '' : num(Math.abs(v));
const term = (k, v) => !k ? '' : (k < 0 ? '−' : '+') + coef(k) + v;
const expr = (A, i) => (term(A[i][0], 'x') + term(A[i][1], 'y')).replace(/^\+/, '') || '0';
const eqText = (al, be, ga) => (al === 1 ? '' : al) + 'x' + (be ? (be < 0 ? ' − ' : ' + ') + coef(be) + 'y' : '') + ' = ' + num(ga);
// 方程 al·x + be·y = ga 上的一点与方向
const rowLine = (al, be, ga) => Math.abs(be) >= Math.abs(al) ? {P:[0, ga/be], D:[be, -al]} : {P:[ga/al, 0], D:[be, -al]};

// ---------- 行列式。两列 u=(a,c)、v=(b,d)，单位厘米 ----------
function det(s) {
  const a = H(s.a), b = H(s.b), c = H(s.c), d = H(s.d), Dh = a*d - b*c;
  return {u:[a/100, c/100], v:[b/100, d/100], w:[(a + b)/100, (c + d)/100], D:Dh/1e4,
    kind: !a && !b && !c && !d ? '压成一点' : Dh ? Dh > 0 ? '保持朝向' : '翻转朝向' : '压成一条线', zeroU:!a && !c, zeroV:!b && !d};
}

// ---------- 投影。轨道过原点、方向 a，光标 b，s 是读者选的步数 ----------
function proj(s) {
  const a = [s.a1, s.a2], b = [s.b1, s.b2], aa = a[0]*a[0] + a[1]*a[1], ab = a[0]*b[0] + a[1]*b[1], bb = b[0]*b[0] + b[1]*b[1];
  if (!aa) return {a, b, ok:false, bb};
  const t = ab/aa, p = [t*a[0], t*a[1]], e = [b[0] - p[0], b[1] - p[1]];
  const J = v => bb - 2*v*ab + v*v*aa, Jmin = J(t);
  return {a, b, ok:true, aa, ab, t, p, e, elen:hyp(e), plen:hyp(p), J, Jmin, Js:J(s.s), gap:J(s.s) - Jmin, sym:2*t - s.s};
}
const nice = top => [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(k => top/k <= 8) || 1000;

// ---------- 最小二乘。design 0 是水箱的三次读数，1 是砝码的三次称量 ----------
function lsq(s) {
  const T = s.design ? [0, 0, 2] : [-1, 0, 1], b = [s.b1, s.b2, s.b3];
  const S1 = T[0] + T[1] + T[2], S2 = T[0]**2 + T[1]**2 + T[2]**2, B = b[0] + b[1] + b[2], SB = T[0]*b[0] + T[1]*b[1] + T[2]*b[2];
  const G = [[3, S1], [S1, S2]], gd = 3*S2 - S1*S1, cs = (S2*B - S1*SB)/gd, ds = (3*SB - S1*B)/gd;
  const fit = (c, d) => T.map(ti => c + d*ti), resid = (c, d) => T.map((ti, i) => b[i] - c - d*ti);
  const r = resid(s.c, s.d), rb = resid(cs, ds);
  return {T, b, G, S1, S2, B, SB, cs, ds, r, pred:fit(s.c, s.d), J:r.reduce((sum, x) => sum + x*x, 0), Jmin:rb.reduce((sum, x) => sum + x*x, 0),
    best:fit(cs, ds), rb, check:[r[0] + r[1] + r[2], T[0]*r[0] + T[1]*r[1] + T[2]*r[2]], units:s.design ? ['千克', '格'] : ['分钟', '升']};
}
// 对称正定二阶矩阵的逆平方根，用来画椭圆等高线
function spdRoot(G) {
  const half = (G[0][0] + G[1][1])/2, d = Math.sqrt(Math.max(0, ((G[0][0] - G[1][1])/2)**2 + G[0][1]**2));
  const l1 = half + d, l2 = Math.max(half - d, 1e-12);
  const th = Math.abs(G[0][1]) < 1e-15 ? (G[0][0] >= G[1][1] ? 0 : Math.PI/2) : Math.atan2(l1 - G[0][0], G[0][1]);
  const c = Math.cos(th), sn = Math.sin(th), A = 1/Math.sqrt(l1), B = 1/Math.sqrt(l2);
  return [[c*c*A + sn*sn*B, c*sn*(A - B)], [c*sn*(A - B), sn*sn*A + c*c*B]];
}

// ---------- 特征值与反复相乘。返回 0 到 8 步的迭代 ----------
function eigenLine(A, l) {
  const r1 = Math.abs(A[0][0] - l) + Math.abs(A[0][1]), r2 = Math.abs(A[1][0]) + Math.abs(A[1][1] - l);
  if (Math.max(r1, r2) < 1e-12) return null;
  const v = r1 >= r2 ? [A[0][1], l - A[0][0]] : [l - A[1][1], A[1][0]], L = hyp(v);
  return [v[0]/L, v[1]/L];
}
function eigen(s) {
  const A = [[s.m11, s.m12], [s.m21, s.m22]], tr = A[0][0] + A[1][1], dt = A[0][0]*A[1][1] - A[0][1]*A[1][0], half = tr/2;
  const disc = half*half - dt, EPS = 1e-9, out = {A, tr, det:dt, disc, real:disc >= -EPS};
  if (disc < -EPS) { out.re = half; out.im = Math.sqrt(-disc); }
  else {
    const r = Math.sqrt(Math.max(0, disc)), l = [half + r, half - r];
    out.l = l; out.v = [eigenLine(A, l[0]), eigenLine(A, l[1])];
    out.same = Math.abs(l[0] - l[1]) <= EPS*Math.max(1, Math.abs(l[0]));
    out.full = out.same && !out.v[0];
    if (out.same && !out.full) out.N = [[A[0][0] - l[0], A[0][1]], [A[1][0], A[1][1] - l[0]]];
  }
  out.path = [[s.x, s.y]];
  for (let j = 0; j < 8; j++) out.path.push(mv(A, out.path[j]));
  out.len = out.path.map(hyp);
  out.rho = out.path.map(v => { const L = v[0]*v[0] + v[1]*v[1]; return L < 1e-24 ? null : (v[0]*mv(A, v)[0] + v[1]*mv(A, v)[1])/L; });
  out.zero = out.len[0] < 1e-12;
  if (out.v && !out.same && !out.zero) {
    const [v1, v2] = out.v, d = v1[0]*v2[1] - v1[1]*v2[0];
    out.alpha = (s.x*v2[1] - s.y*v2[0])/d; out.beta = (v1[0]*s.y - v1[1]*s.x)/d;
  }
  return out;
}
// 把单位方向写成 (1, 2) 或 (1, −0.618) 这样的简短读法
function dir(v) {
  if (!v) return '任意';
  for (let a = 1; a <= 12; a++) for (let b = -24; b <= 24; b++)
    if (Math.abs(v[0]*b - v[1]*a) < 1e-9 && Math.abs(v[0]) > 1e-9) return '(' + a + ', ' + num(b) + ')';
  return Math.abs(v[0]) < 1e-9 ? '(0, 1)' : '(' + (v[0] < 0 ? '−1' : '1') + ', ' + fixed(v[1]/Math.abs(v[0]), 4) + ')';
}
// 反复相乘会怎样。d 是绝对值较大的特征值编号
function trend(m) {
  const f = v => fixed(v, 4), sub = i => i ? '₂' : '₁';
  if (m.zero) return '零向量没有方向，乘多少次仍是零向量，倍率估计无定义。';
  if (!m.real) return `特征值是复数 ${f(m.re)} ± ${f(m.im)}i，绝对值 ${f(hyp([m.re, m.im]))}。实平面上没有特征线，反复相乘得到的直线方向无法收敛。`;
  const L = m.l;
  if (m.len[1] < 1e-12 || (m.same && !L[0])) return '至多两步就得到零向量，此后无法归一化，瑞利商也无定义。';
  if (m.same) return m.full ? `两个特征值都是 ${f(L[0])}，而且每个方向都是特征方向。从哪出发，倍率估计一开始就是 ${f(L[0])}。` :
    `两个根重合为 ${f(L[0])}，却只有一条特征线。记 λ 为重根，N = A − λI。由 N² = 0 可得 x_k = λ^k (x₀ + k·Nx₀/λ)。非零起点所在的直线逐渐靠近或始终保持在特征线上。`;
  if (Math.abs(m.alpha) < 1e-10 || Math.abs(m.beta) < 1e-10)
    return '起点就在特征线上，倍率估计恒为 ' + f(m.rho[0]) + '。即使另一条线上增长更快，也无法产生那个方向的分量。';
  if (Math.abs(Math.abs(L[0]) - Math.abs(L[1])) <= 1e-9) return `两个特征值 ${f(L[0])} 和 ${f(L[1])} 的绝对值相同，两分量按同样快的速度变化，方向在两条线之间来回翻转，不会收敛。`;
  const d = Math.abs(L[0]) >= Math.abs(L[1]) ? 0 : 1, o = 1 - d, C = [m.alpha, m.beta], scale = Math.max(1, m.len[0]);
  if (Math.abs(C[o]) <= 1e-9*scale) return `起点恰在 λ${sub(d)} 的特征线上，倍率估计恒为 ${f(L[d])}。`;
  if (Math.abs(C[d]) <= 1e-9*scale) return `起点恰在 λ${sub(o)} 的特征线上，倍率估计恒为 ${f(L[o])}，永远转不到绝对值更大的 λ${sub(d)} = ${f(L[d])}。这是幂迭代找不到最大特征值的反例。`;
  return `x_k = ${f(C[d])}·λ${sub(d)} 的 k 次方·v${sub(d)} + ${f(C[o])}·λ${sub(o)} 的 k 次方·v${sub(o)}。后一项与前一项之比每步乘 ${f(L[o]/L[d])}，趋于零，所在直线趋于 v${sub(d)} 张成的直线，倍率估计趋于 ${f(L[d])}。` +
    (L[d] < 0 ? ' λ 的符号为负，原始箭头每步掉头，瑞利商不受影响。' : '');
}

// ---------- 奇异值分解。A = σ₁u₁v₁ᵀ + σ₂u₂v₂ᵀ ----------
function svd(s) {
  const A = [[s.m11, s.m12], [s.m21, s.m22]], p = A[0][0]**2 + A[1][0]**2, q = A[0][0]*A[0][1] + A[1][0]*A[1][1], r = A[0][1]**2 + A[1][1]**2;
  const det = A[0][0]*A[1][1] - A[0][1]*A[1][0], half = (p + r)/2, l1 = half + Math.hypot((p-r)/2, q);
  const l2 = l1 > 0 ? det**2/l1 : 0, s1 = Math.sqrt(l1), s2 = Math.sqrt(l2), TOL = 1e-12;
  let v1 = [1, 0];
  if (Math.hypot(q,p-r) > 1e-12) { const w = [[q, l1 - p], [l1 - r, q]], c = hyp(w[0]) >= hyp(w[1]) ? w[0] : w[1]; v1 = [c[0]/hyp(c), c[1]/hyp(c)]; }
  if (v1[0] < 0 || (!v1[0] && v1[1] < 0)) v1 = [-v1[0], -v1[1]];
  const v2 = [-v1[1], v1[0]], u1 = s1 > TOL ? mv(A, v1).map(x => x/s1) : [1, 0];
  const rank = s1 <= TOL ? 0 : s2 <= TOL*s1 ? 1 : 2;
  const u2 = s2 > TOL ? mv(A, v2).map(x => x/s2) : [-u1[1], u1[0]];
  return {A, p, q, r, det, l:[l1, l2], s:[s1, s2], v:[v1, v2], u:[u1, u2], rank, cols:[mv(A, [1, 0]), mv(A, [0, 1])],
    A1:[[s1*u1[0]*v1[0], s1*u1[0]*v1[1]], [s1*u1[1]*v1[0], s1*u1[1]*v1[1]]]};
}

// ---------- 画图工具。每个面板是正方形窗口，两轴等比例，否则在图下另写比例 ----------
const blue = '#2453ba', green = '#007563', rust = '#b94612', ink = '#213855', grid = '#d5dfeb', mute = '#5d7290';
const n = v => +v.toFixed(2);
const halo = ' stroke="white" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round"';
const label = (x, y, t, color = ink, anchor = 'middle', size = 13, extra = '') =>
  `<text x="${n(x)}" y="${n(y)}" fill="${color}" text-anchor="${anchor}" font-size="${size}"${extra}>${esc(t)}</text>`;
const line = (x1, y1, x2, y2, color = grid, width = 1, dash = '') =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash || 'none'}"/>`;
const rect = (x, y, w, h, fill, opacity = 1) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}" fill-opacity="${opacity}"/>`;
const dot = (x, y, r, color, fill = 'white', w = 2.5) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${fill}" stroke="${color}" stroke-width="${w}"/>`;
const solid = (x, y, r, color) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${color}"/>`;
const cross = (x, y, r, color) => line(x - r, y - r, x + r, y + r, color, 2.6) + line(x - r, y + r, x + r, y - r, color, 2.6);
const square = (x, y, r, color) => `<rect x="${n(x - r)}" y="${n(y - r)}" width="${2*r}" height="${2*r}" fill="white" stroke="${color}" stroke-width="2.5"/>`;
const diamond = (x, y, r, color) => `<path d="M${n(x)} ${n(y - r)}L${n(x + r)} ${n(y)}L${n(x)} ${n(y + r)}L${n(x - r)} ${n(y)}Z" fill="white" stroke="${color}" stroke-width="2.5"/>`;
const poly = (pts, f, fill, opacity, stroke, width = 1.5) =>
  `<polygon points="${pts.map(p => n(f.X(p[0])) + ',' + n(f.Y(p[1]))).join(' ')}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`;
const dots = (pts, f, color, width = 2.5, dash = '') =>
  `<path d="M${pts.map(p => n(f.X(p[0])) + ' ' + n(f.Y(p[1]))).join('L')}" stroke="${color}" fill="none" stroke-width="${width}" stroke-linejoin="round" stroke-dasharray="${dash || 'none'}"/>`;
const arrow = (f, p, q, color, width = 3, dash = '') => {
  const x1 = f.X(p[0]), y1 = f.Y(p[1]), x2 = f.X(q[0]), y2 = f.Y(q[1]), L = Math.hypot(x2 - x1, y2 - y1);
  if (L < 1) return '';
  const h = Math.min(11, L*.5), ux = (x2 - x1)/L, uy = (y2 - y1)/L, bx = x2 - ux*h, by = y2 - uy*h;
  return line(x1, y1, bx, by, color, width, dash) + `<path d="M${n(x2)} ${n(y2)}L${n(bx - uy*4.5)} ${n(by + ux*4.5)}L${n(bx + uy*4.5)} ${n(by - ux*4.5)}Z" fill="${color}"/>`;
};
// 经过 P、沿 D 的整条直线。放进裁剪组里使用
const far = (f, P, D, color, width = 3, dash = '') => {
  const L = hyp(D);
  if (L < 1e-12) return '';
  const ux = D[0]/L*400, uy = D[1]/L*400;
  return line(f.X(P[0] - ux), f.Y(P[1] - uy), f.X(P[0] + ux), f.Y(P[1] + uy), color, width, dash);
};
// 从 p 的方向转到 q 的方向的短弧，末端带箭头。逆时针为正时弧在屏幕上也是逆时针
const arc = (f, p, q, color, radius = .8) => {
  const L1 = hyp(p), L2 = hyp(q);
  if (L1 < 1e-12 || L2 < 1e-12) return '';
  const a = [p[0]/L1, p[1]/L1], b = [q[0]/L2, q[1]/L2], cr = a[0]*b[1] - a[1]*b[0];
  if (Math.abs(cr) < 1e-12) return '';
  const cw = cr < 0, r = radius*f.kx, x0 = f.X(0), y0 = f.Y(0), ex = x0 + r*b[0], ey = y0 - r*b[1];
  const tx = cw ? b[1] : -b[1], ty = cw ? b[0] : -b[0];
  return `<path d="M${n(x0 + r*a[0])} ${n(y0 - r*a[1])}A${n(r)} ${n(r)} 0 0 ${cw ? 1 : 0} ${n(ex)} ${n(ey)}" fill="none" stroke="${color}" stroke-width="2"/>` +
    `<path d="M${n(ex)} ${n(ey)}L${n(ex - 10*tx + 4.5*ty)} ${n(ey - 10*ty - 4.5*tx)}L${n(ex - 10*tx - 4.5*ty)} ${n(ey - 10*ty + 4.5*tx)}Z" fill="${color}"/>`;
};

const BOX = {x:30, y:24, s:280};
function frame(name, rx, ry, o = {}) {
  const B = o.box || BOX, cx = o.cx || 0, cy = o.cy || 0, kx = B.s/(2*rx), ky = B.s/(2*ry);
  const right = B.x + B.s, bottom = B.y + B.s, step = o.step || 1, ex = o.ex || 1, ey = o.ey || 1, clip = 'clip-' + name;
  const X = x => B.x + B.s/2 + kx*(x - cx), Y = y => B.y + B.s/2 - ky*(y - cy);
  const x0 = X(0), y0 = Y(0);
  const span = (c, r) => seq(Math.floor((c + r)/step) - Math.ceil((c - r)/step) + 1, i => (Math.ceil((c - r)/step) + i)*step);
  const art = rect(B.x, B.y, B.s, B.s, 'white') +
    span(cx, rx).map(m => line(X(m), B.y, X(m), bottom, m ? grid : ink, m ? 1 : 1.4) +
      (m && Number.isInteger(m) && !(m % ex) ? label(X(m), Math.min(y0, bottom) + 14, m, ink, 'middle', 12, halo) : '')).join('') +
    span(cy, ry).filter(m => ey === 1 || m % ey === 0).map(m => line(B.x, Y(m), right, Y(m), m ? grid : ink, m ? 1 : 1.4) +
      (m && Number.isInteger(m) && !(m % ey) ? label(Math.max(x0, B.x) - 6, Y(m) + 4, m, ink, 'end', 12, halo) : '')).join('');
  const axes = (o.xl && y0 >= B.y - .5 && y0 <= bottom + .5 ? `<path d="M${right} ${n(y0)}l-9 -4.5v9z" fill="${ink}"/>` + label(right - 2, y0 - 8, o.xl, ink, 'end', 12) : '') +
    (o.yl && x0 >= B.x - .5 && x0 <= right + .5 ? `<path d="M${n(x0)} ${B.y}l-4.5 9h9z" fill="${ink}"/>` + label(x0 + 8, B.y + 13, o.yl, ink, 'start', 12) : '');
  // 射线 P + t·D 从窗口哪条边穿出
  const edge = (P, D, side) => {
    const L = hyp(D), u = [side*D[0]/L, side*D[1]/L];
    let best = null;
    for (const [i, bound] of [[0, cx - rx], [0, cx + rx], [1, cy - ry], [1, cy + ry]]) {
      if (Math.abs(u[i]) < 1e-12) continue;
      const tt = (bound - P[i])/u[i], p = [P[0] + tt*u[0], P[1] + tt*u[1]];
      if (tt < -1e-9 || p[0] < cx - rx - 1e-9 || p[0] > cx + rx + 1e-9 || p[1] < cy - ry - 1e-9 || p[1] > cy + ry + 1e-9 || (best && tt >= best.tt)) continue;
      best = {p, tt};
    }
    return best ? best.p : null;
  };
  return {name, B, cx, cy, rx, ry, kx, ky, X, Y, clip, art:art + axes,
    def:`<clipPath id="${clip}"><rect x="${B.x}" y="${B.y}" width="${B.s}" height="${B.s}"/></clipPath>`,
    inv:(sx, sy) => [cx + (sx - B.x - B.s/2)/kx, cy - (sy - B.y - B.s/2)/ky],
    inside:(p, pad = 0) => { const x = X(p[0]), y = Y(p[1]); return x >= B.x + pad && x <= right - pad && y >= B.y + pad && y <= bottom - pad; },
    edge};
}
const plot = (title, desc, body, notes, defs = '', w = 320) =>
  `<svg class="plot${w > 320 ? ' span' : ''}" viewBox="0 0 ${w} 354" role="img" aria-label="${esc(title)}" xmlns="http://www.w3.org/2000/svg"><title>${esc(title)}</title><desc>${esc(desc)}</desc><defs>${defs}</defs>` +
  body + label(6, 15, title, ink, 'start', 15, ' font-weight="600"') + each(notes, (t, i) => t ? label(6, 331 + 15*i, t, mute, 'start', 12.5) : '') + '</svg>';
const hatch = '<pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="7" height="7" fill="#fbe3d6"/><line x1="0" y1="0" x2="0" y2="7" stroke="#b94612" stroke-width="1.3"/></pattern>';
// 直线穿出窗口的点，标签贴着那条边放
const along = (f, p, color, text, dy = 0) => {
  if (!p) return '';
  const x = f.X(p[0]), y = f.Y(p[1]), R = f.B.x + f.B.s, L = f.B.x, T = f.B.y, D = f.B.y + f.B.s;
  const right = x > R - 75, left = x < L + 75, top = Math.abs(y - T) < .5;
  return label(right ? x - 7 : left ? x + 7 : x, top ? y + 17 : Math.abs(y - D) < .5 ? y - 7 : y + 4 + dy, text, color, right ? 'end' : left ? 'start' : 'middle', 13, halo);
};
// 贴着窗口边的射线端点，用来放直线名
const exit = (f, P, D, side) => f.edge(P, D, side) || f.edge(P, D, -side);

// 可拖动的把手。get 取当前位置，set 把指针处的数学坐标写回参数
const draggers = Object.create(null);
function grab(key, f, p, o) {
  draggers[key] = {f, get:o.get, set:o.set, step:o.step || .1};
  const x = n(f.X(p[0])), y = n(f.Y(p[1]));
  const mark = o.shape === 'square' ? square(x, y, 5.5, o.color) : o.shape === 'diamond' ? diamond(x, y, 7, o.color) : dot(x, y, 6.5, o.color);
  return `<g class="handle" data-drag="${key}" tabindex="0" role="slider" aria-label="${esc(o.name)}" aria-valuenow="${round(p[0], 2)}" aria-valuemin="${o.min ?? f.cx - f.rx}" aria-valuemax="${o.max ?? f.cx + f.rx}" aria-valuetext="${esc(o.say || '横 ' + num(p[0]) + '，纵 ' + num(p[1]))}">` +
    `<circle cx="${x}" cy="${y}" r="19" fill="transparent"/>${mark}${o.tag ? label(x + 12, y - 10, o.tag, o.color, 'start', 13, halo) : ''}</g>`;
}
const conclusions = (metrics, art, legend, summary, proof, more = '') => ({metrics, art, legend, summary, proof, more});
const table = (caption, head, rows) => '<table><caption>' + caption + '</caption><thead><tr>' + each(head, h => '<th scope="col">' + h + '</th>') + '</tr></thead><tbody>' +
  each(rows, r => '<tr' + (r.mark ? ' class="selected"' : '') + '>' + r.cells.map((c, i) => i ? '<td>' + c + '</td>' : '<th scope="row">' + c + '</th>').join('') + '</tr>') + '</tbody></table>';
const show3 = list => list.map(v => fixed(v, 2)).join('、');

// ---------- ① 方程组的三个视角 ----------
function drawViews(s, reveal) {
  const m = views(s), flat = m.D === 0, [a, b, t] = [m.a, m.b, m.t], h = m.t[0]/3;
  const eq1 = eqText(3, s.b1, s.t1), eq2 = eqText(1, s.b2, s.t2), L1 = rowLine(3, s.b1, s.t1), L2 = rowLine(1, s.b2, s.t2);
  const f1 = frame('views-row', 4, 4, {xl:'x · 甲袋数', yl:'y · 乙袋数'});
  const hit = m.sol && f1.inside(m.sol, 6) ? m.sol : null;
  const row = f1.art + `<g clip-path="url(#${f1.clip})">` + far(f1, L1.P, L1.D, blue) + far(f1, L2.P, L2.D, green, 3, '9 6') + '</g>' +
    along(f1, exit(f1, L1.P, L1.D, 1), blue, eq1) + along(f1, exit(f1, L2.P, L2.D, -1), green, eq2, flat && !m.cross ? 18 : 0) +
    grab('views-cand', f1, [s.x, s.y], {name:'你猜的袋数', color:ink, tag:'(' + num(s.x) + ', ' + num(s.y) + ')', min:-3, max:4,
      get:p => [p.x, p.y], set:(x, y, p) => { p.x = round(clamp(x, -3, 4)); p.y = round(clamp(y, -3, 4)); }}) +
    (reveal && hit ? cross(f1.X(hit[0]), f1.Y(hit[1]), 7, rust) + label(f1.X(hit[0]) + 13, f1.Y(hit[1]) + 18, pair(m.sol), rust, 'start', 13, halo) : '') +
    (reveal && m.sol && !hit ? label(f1.B.x + f1.B.s - 8, f1.B.y + 18, '解在图外 ' + pair(m.sol), rust, 'end', 13, halo) : '') +
    (reveal && flat ? label(f1.B.x + f1.B.s - 8, f1.B.y + 18, m.cross ? '两条直线平行' : '两条直线重合', rust, 'end', 13, halo) : '');

  const f2 = frame('views-col', 8, 8, {xl:'蛋白质', yl:'钙', ex:2, ey:2});
  const sol = reveal ? m.sol : null, xa = sol && [sol[0]*a[0], sol[0]*a[1]], yb = sol && [sol[1]*b[0], sol[1]*b[1]];
  const box = xa && f2.inside(xa, 8) && f2.inside(yb, 8), k = (t[0]*a[0] + t[1]*a[1])/10;
  const foot = reveal && flat && m.cross ? [k*a[0], k*a[1]] : null;
  const col = f2.art +
    (reveal && flat ? `<g clip-path="url(#${f2.clip})">${far(f2, [0, 0], a, blue, 2, '3 5')}</g>` : '') +
    (foot ? `<g clip-path="url(#${f2.clip})">${line(f2.X(foot[0]), f2.Y(foot[1]), f2.X(t[0]), f2.Y(t[1]), rust, 2, '2 4')}</g>` + dot(f2.X(foot[0]), f2.Y(foot[1]), 4.5, rust, rust) : '') +
    (box ? line(f2.X(0), f2.Y(0), f2.X(xa[0]), f2.Y(xa[1]), blue, 3, '7 5') + line(f2.X(0), f2.Y(0), f2.X(yb[0]), f2.Y(yb[1]), green, 3, '7 5') +
      line(f2.X(xa[0]), f2.Y(xa[1]), f2.X(t[0]), f2.Y(t[1]), green, 2, '3 4') + line(f2.X(yb[0]), f2.Y(yb[1]), f2.X(t[0]), f2.Y(t[1]), blue, 2, '3 4') +
      square(f2.X(xa[0]), f2.Y(xa[1]), 5, blue) + diamond(f2.X(yb[0]), f2.Y(yb[1]), 6.5, green) +
      label(f2.X(xa[0]) - 11, f2.Y(xa[1]) + 17, 'x·a', blue, 'end', 12.5, halo) + label(f2.X(yb[0]) - 11, f2.Y(yb[1]) + 17, 'y·b', green, 'end', 12.5, halo) : '') +
    arrow(f2, [0, 0], a, blue) + label(f2.X(a[0]) - 11, f2.Y(a[1]) + 19, 'a', blue, 'end', 13, halo) +
    arrow(f2, [0, 0], b, green) + (b[0] || b[1] ? '' : label(f2.X(0) + 12, f2.Y(0) - 12, 'b 是零向量', green, 'start', 13, halo)) +
    grab('views-b', f2, b, {name:'乙粉 b 的末端', color:green, tag:b[0] || b[1] ? 'b' : '', min:-6, max:8,
      get:p => [p.b1, p.b2], set:(x, y, p) => { p.b1 = round(clamp(x, -6, 8)); p.b2 = round(clamp(y, -6, 8)); }}) +
    arrow(f2, [0, 0], m.image, ink, 2, '2 4') + label(f2.X(m.image[0]) - 12, f2.Y(m.image[1]) - 10, 'A(x, y)', ink, 'end', 13, halo) +
    (m.r[0] || m.r[1] ? arrow(f2, m.image, t, rust, 2.5, '5 4') : '') + cross(f2.X(t[0]), f2.Y(t[1]), 7, rust) +
    grab('views-t', f2, t, {name:'目标 t', color:rust, tag:'t', min:-7, max:7,
      get:p => [p.t1, p.t2], set:(x, y, p) => { p.t1 = round(clamp(x, -7, 7)); p.t2 = round(clamp(y, -7, 7)); }});

  const f3 = frame('views-in', 4, 4, {box:{x:20, y:44, s:256}, xl:'x', yl:'y'});
  const f4 = frame('views-out', 8, 8, {box:{x:368, y:44, s:256}, xl:'x₁ · 蛋白质', yl:'x₂ · 钙', ex:2, ey:2});
  const input = f3.art + rect(f3.X(0), f3.Y(1), f3.X(1) - f3.X(0), f3.Y(0) - f3.Y(1), blue, .12) +
    dot(f3.X(s.x), f3.Y(s.y), 6, ink) + label(f3.X(s.x) + 11, f3.Y(s.y) - 9, '(x, y)', ink, 'start', 13, halo) +
    (reveal && m.sol && f3.inside(m.sol, 6) ? cross(f3.X(m.sol[0]), f3.Y(m.sol[1]), 7, rust) + label(f3.X(m.sol[0]) + 12, f3.Y(m.sol[1]) + 18, pair(m.sol), rust, 'start', 13, halo) : '');
  const net = each(seq(13, i => i - 6), i => far(f4, [i*a[0], i*a[1]], b, '#c9d9f3', 1) + far(f4, [i*b[0], i*b[1]], a, '#cfe8e1', 1, '4 3'));
  const lattice = each([-3, -2, -1, 0, 1, 2, 3], i => each([-3, -2, -1, 0, 1, 2, 3], j => { const p = [i*a[0] + j*b[0], i*a[1] + j*b[1]]; return f4.inside(p, 3) ? solid(f4.X(p[0]), f4.Y(p[1]), 2, ink) : ''; }));
  const output = f4.art + `<g clip-path="url(#${f4.clip})">` + net + far(f4, [0, 0], a, blue, 2) + far(f4, [0, 0], b, green, 2, '6 4') + '</g>' +
    poly([[0, 0], a, [a[0] + b[0], a[1] + b[1]], b], f4, blue, .16, ink) + lattice +
    arrow(f4, [0, 0], a, blue, 2.5) + label(f4.X(a[0]) - 11, f4.Y(a[1]) + 19, 'a', blue, 'end', 13, halo) +
    arrow(f4, [0, 0], b, green, 2.5) + label(f4.X(b[0]) + 11, f4.Y(b[1]) - 9, 'b', green, 'start', 13, halo) +
    (m.r[0] || m.r[1] ? arrow(f4, m.image, t, rust, 2.5, '5 4') : '') + cross(f4.X(t[0]), f4.Y(t[1]), 7, rust) +
    label(f4.X(t[0]) + 11, f4.Y(t[1]) - 10, 't', rust, 'start', 13, halo) + dot(f4.X(m.image[0]), f4.Y(m.image[1]), 6, ink);
  const map = label(f3.B.x, f3.B.y - 7, '输入，甲乙袋数，每格 1 袋', mute, 'start', 12.5) + label(f4.B.x, f4.B.y - 7, '输出，营养单位，每格 1 单位', mute, 'start', 12.5) + input +
    `<path d="M${f3.B.x + f3.B.s + 4} 172H${f4.B.x - 4}" stroke="${ink}" stroke-width="2.5"/><path d="M${f4.B.x - 4} 172l-10 -5v10z" fill="${ink}"/>` + label((f3.B.x + f3.B.s + f4.B.x)/2, 162, 'A', ink) + output;

  const done = !reveal ? '' : m.sol ? (hit ? `两列不共线，恰好一组系数 ${pair(m.sol)}，行图的交点、列图的平行四边形和变换图的输入点是同一个 (x, y)。` :
      `交叉差只有 ${num(m.D)}，解 ${pair(m.sol)} 跑到了图外。两列几乎重合，只能靠很大的正负系数互相抵消。`) :
    m.cross ? `交叉差为 0，目标 ${pair(t, 2)} 不在两列所在的直线上。行图里两条直线平行，列图里箭头够不到目标，没有一组系数。` :
    `交叉差为 0，目标在两列所在的直线上。行图里两条直线重合，列图里有无穷多种走法，例如取 ${pair([h, 0], 2)}。`;
  let proof = '按列凑目标，就是找 x、y 使 x·(3, 1) + y·(' + num(s.b1) + ', ' + num(s.b2) + ') = (' + num(s.t1) + ', ' + num(s.t2) + ')。' +
    '记两列为 p、q，目标为 t，下标 1 和 2 对应两个坐标。分别用交叉乘法消去一个未知数，得 D·x = t₁q₂ − t₂q₁，D·y = p₁t₂ − p₂t₁，其中 D = p₁q₂ − p₂q₁。';
  const zeroB = !m.b[0] && !m.b[1];
  if (!flat) proof += ` 现在 D = 3×${fac(s.b2)} − ${fac(s.b1)} = ${num(m.D)}，x = (${prod(s.t1, s.b2)} − ${prod(s.t2, s.b1)}) ÷ ${fac(m.D)} = ${fixed(m.sol[0], 4)}，y = (${prod(3, s.t2)} − ${fac(s.t1)}) ÷ ${fac(m.D)} = ${fixed(m.sol[1], 4)}。` +
    (m.exact ? '代回两个方程，残差精确为零。' : '代回两个方程核对。') + (Math.abs(m.D) < 1 ? ' D 很小，两条直线几乎平行，目标稍微一动，交点就被推得很远。' : '');
  else {
    const kk = m.b[0] ? m.b[0]/3 : m.b[1];
    proof += ` 现在 D = 3×${fac(s.b2)} − ${fac(s.b1)} = 0，${zeroB ? '乙粉是零向量，只剩甲粉一列' : '两列共线'}。再看目标的交叉乘积 ${prod(3, s.t2)} − ${fac(s.t1)} = ${num(m.cross)}。` + (m.cross ? '它不为零，目标不在甲粉所在的直线上。行图里两条直线平行，无解。' :
      zeroB ? `它也为零，目标 ${pair(t, 2)} 是甲粉的 ${num(h)} 倍。x = ${num(h)} 定下以后，y 取任何数都不起作用，行图里两条直线重合为 x = ${num(h)}，有无穷多组系数。` :
      `它也为零，目标 ${pair(t, 2)} 是甲粉的 ${num(h)} 倍，乙粉是甲粉的 ${num(kk)} 倍。任取 s，取 x = ${num(h)} − ${num(kk)}·s、y = s 都能凑出，行图里两条直线重合，有无穷多组系数。`);
  }
  return conclusions([['交叉差 D', reveal ? num(m.D) : '？'], ['解 (x, y)', reveal ? (m.sol ? pair(m.sol) : m.kind) : '？'], ['你的组合离目标', pair(m.r, 2)]],
    '<div class="panels">' + plot('① 行图，两条直线', `行图。实线 ${eq1}，虚线 ${eq2}。空心圆是你猜的 (${num(s.x)}, ${num(s.y)})。`, row,
      [`实线 ${eq1}，虚线 ${eq2}。`, '横轴甲袋数 x，纵轴乙袋数 y，每格 1 袋，两轴等比例。'], f1.def) +
    plot('② 列图，两支箭头', `列图。a 是 (3, 1)，b 是 ${pair(b, 2)}，目标 t 是 ${pair(t, 2)}，你的组合落在 ${pair(m.image, 2)}，残差 ${pair(m.r, 2)}。`, col,
      ['蓝实线箭头 a 是甲粉，绿实线箭头 b 是乙粉。', '横轴蛋白质，纵轴钙，每格 1 单位，两轴等比例。'], f2.def) +
    plot('③ 变换图，方格被搬到哪里', `变换图。输入平面每格 1 袋，输出平面每格 1 单位。单位方格的像是顶点为 (0, 0)、(3, 1)、(${num(a[0] + b[0])}, ${num(a[1] + b[1])})、${pair(b, 2)} 的平行四边形。`, map,
      ['左图输入，每格 1 袋，右图输出，每格 1 单位，各图两轴等比例。', '右图细网是格线的像，方块是单位方格的像，点阵是整数输入的落点。'], f3.def + f4.def, 648) + '</div>',
    '行图里 ○ 是你猜的 (x, y)。列图与变换图里红 × 是目标 t，红虚线箭头是残差，空心 ○ 是你的组合 A(x, y)。' + (reveal ? '标注的交点与虚线平行四边形是解。' : '按下“显示结论”才画出解。'),
    `你取甲 ${num(s.x)} 袋、乙 ${num(s.y)} 袋，合计 ${pair(m.image, 2)}，离目标 ${pair(t, 2)} 还差 ${pair(m.r, 2)}。` + (done || '先判断目标能不能凑出来，再按“显示结论”。'),
    proof + ' 行图问两条直线在哪里相遇，列图问两支箭头怎样走到目标，变换图问哪个输入被搬到目标。三幅图用同一组数，解出的 (x, y) 相同。',
    '<details><summary>三种视角各自擅长回答什么</summary><table><caption>同一个方程组的三种读法</caption><thead><tr><th scope="col">视角</th><th scope="col">把 A 的数看成</th><th scope="col">画出来是</th><th scope="col">最擅长回答</th></tr></thead><tbody>' +
    '<tr><th scope="row">行</th><td>每个方程的系数</td><td>直线的交点</td><td>有几个解，平行还是重合</td></tr>' +
    '<tr><th scope="row">列</th><td>向量</td><td>箭头和平行四边形</td><td>目标能不能凑出来，差在哪一列</td></tr>' +
    '<tr><th scope="row">变换</th><td>搬运规则</td><td>格线与整数点的落点</td><td>整个平面被压成了什么</td></tr></tbody></table></details>');
}

// ---------- ② 行列式、方向与压扁的网格 ----------
function drawDet(s, reveal) {
  const m = det(s), {u, v, w} = m, D = m.D, none = m.kind === '压成一点', lu = hyp(u), lv = hyp(v);
  const f1 = frame('det-before', 4.75, 4.75, {xl:'x · 厘米', yl:'y · 厘米'}), f2 = frame('det-after', 4.75, 4.75, {xl:'x · 厘米', yl:'y · 厘米'});
  const before = f1.art + poly([[0, 0], [1, 0], [1, 1], [0, 1]], f1, blue, .14, ink, 1.3) + arrow(f1, [0, 0], [1, 0], blue) + arrow(f1, [0, 0], [0, 1], green, 3, '7 5') +
    arc(f1, [1, 0], [0, 1], ink, 1.3) + label(f1.X(1) - 8, f1.Y(0) + 18, 'e₁', blue, 'end', 13, halo) + label(f1.X(0) + 9, f1.Y(1) + 5, 'e₂', green, 'start', 13, halo) +
    label(f1.X(.5), f1.Y(1) - 8, '边长 1 厘米', mute, 'middle', 12, halo);
  const net = each(seq(13, i => i - 6), i => far(f2, [i*u[0], i*u[1]], v, '#c9d9f3', 1) + far(f2, [i*v[0], i*v[1]], u, '#cfe8e1', 1, '4 3'));
  const after = f2.art + (none ? '' : `<g clip-path="url(#${f2.clip})">${net}</g>`) +
    poly([[0, 0], u, w, v], f2, D > 0 ? blue : D < 0 ? 'url(#hatch)' : 'none', D > 0 ? .18 : 1, ink, 1.5) +
    arrow(f2, [0, 0], u, blue) + arrow(f2, [0, 0], v, green, 3, '7 5') + arc(f2, u, v, ink, 1.1) +
    label(f2.X(u[0]) - 11, f2.Y(u[1]) + 19, 'u', blue, 'end', 13, halo) + label(f2.X(v[0]) + 10, f2.Y(v[1]) + 5, 'v', green, 'start', 13, halo) +
    (f2.inside(w, 18) ? label(f2.X(w[0]) + 10, f2.Y(w[1]) + 5, 'u + v', ink, 'start', 13, halo) : '') +
    grab('det-u', f2, u, {name:'第一列 u 的末端', color:blue, min:-4, max:4, get:p => [p.a, p.c], set:(x, y, p) => { p.a = round(clamp(x, -4, 4)); p.c = round(clamp(y, -4, 4)); }}) +
    grab('det-v', f2, v, {name:'第二列 v 的末端', color:green, min:-4, max:4, get:p => [p.b, p.d], set:(x, y, p) => { p.b = round(clamp(x, -4, 4)); p.d = round(clamp(y, -4, 4)); }});
  const kind = none ? '压成一点' : D > 0 ? '保持朝向' : D < 0 ? '翻转朝向' : '压成一条线';
  const why = none ? '四个数都是零，所有点被送到原点，方格压成一点。' : D > 0 ? `正号说明从 u 转到 v 的短转角是逆时针，图章没有翻面，印迹面积 ${fixed(D, 2)} 平方厘米。` :
    D < 0 ? `负号说明短转角是顺时针，图章翻了面，面积取绝对值 ${fixed(-D, 2)} 平方厘米。朝向的信息不在长度里，在这个乘积的符号里。` :
    m.zeroV ? '第二列是零向量，e₂ 被送到原点，方格压成线段 u，面积 0。' : m.zeroU ? '第一列是零向量，底长为 0，方格压成线段 v，面积 0。' :
    '零说明 v 落在 u 所在的直线上，高度为零，整张方格纸被压成一条线段，面积 0。';
  return conclusions([['det A', reveal ? num(D) : '？'], ['面积 |det A|', reveal ? fixed(Math.abs(D), 2) + ' 平方厘米' : '？'], ['朝向', reveal ? kind : '？']],
    '<div class="panels">' + plot('① 变换前的单位方格', '变换前的方格纸。单位方格的四角是 (0, 0)、(1, 0)、(1, 1)、(0, 1) 厘米，第一边 e₁ 从 (0, 0) 到 (1, 0)，第二边 e₂ 从 (0, 0) 到 (0, 1)。', before,
      ['变换前的单位方格，每格 1 厘米，两轴等比例。', '弧线箭头从第一边 e₁ 转到第二边 e₂，逆时针记正。'], f1.def) +
    plot('② 变换后的印迹', `变换后的印迹。两列 u = ${pair(u, 2)}、v = ${pair(v, 2)} 厘米，第四个角 u + v = ${pair(w, 2)} 厘米。` + (reveal ? `有向面积 ${num(D)} 平方厘米，${kind}。` : ''), after,
      ['变换后的印迹，每格 1 厘米，与左图比例相同。', '细网是格线的像，方块是单位方格的像。' + (D < 0 ? '斜线填充表示翻了向。' : '')], f2.def + hatch) + '</div>',
    '左图蓝实线箭头 e₁ 与绿虚线箭头 e₂ 是方格的两条边。右图蓝实线箭头 u 与绿虚线箭头 v 是它们的像，箭头末端的空心圆可以拖动。',
    `两列 u = ${pair(u, 2)}、v = ${pair(v, 2)} 厘米，边长 ${fixed(lu, 3)} 和 ${fixed(lv, 3)} 厘米，第四个角 u + v = ${pair(w, 2)}。` + (reveal ? ' ' + why : ' 先猜印迹的面积和朝向，再按“显示结论”。'),
    `记两列 u = (${num(s.a)}, ${num(s.c)})、v = (${num(s.b)}, ${num(s.d)})，单位厘米。当 u 非零时，逆时针转直角得到 (−c,a)，它与 u 等长。把 v 与这个向量点乘得到底长乘有符号的高，即有向面积 ad − bc。其绝对值是普通面积。若 u 是零向量，两种面积都是零。` +
    ` 现在 ${prod(s.a, s.d)} − ${prod(s.b, s.c)} = ${num(D)}。` + (none ? '两列都为零，没有底也没有高。' : D > 0 ? 'D 为正，从 u 转到 v 的短转角与从 e₁ 转到 e₂ 一样是逆时针，朝向保持。' :
      D < 0 ? 'D 为负，短转角反了，朝向翻转。' : m.zeroV || m.zeroU ? '有一列为零，面积也是零。' : 'D 为零，高度为零，面积也是零。') +
    ` 两边长度相乘得 ${fixed(lu*lv, 3)}，两边非零时，只有垂直时这个乘积才等于面积。行列式对每一列分别线性。把一列加上另一列的 k 倍，平行四边形只是被推斜，det 不变。把一列乘 s，det 也乘 s。交换两列，det 变号。`);
}

// ---------- ③ 投影与最短残差 ----------
function drawProj(s, reveal) {
  const m = proj(s), {a, b} = m;
  const f1 = frame('proj-line', 5.5, 5.5, {xl:'x · 米', yl:'y · 米'});
  const setA = (x, y, p) => { p.a1 = round(clamp(x, -5, 5)); p.a2 = round(clamp(y, -5, 5)); };
  const setB = (x, y, p) => { p.b1 = round(clamp(x, -5, 5)); p.b2 = round(clamp(y, -5, 5)); };
  const setS = (x, y, p) => { const aa = p.a1*p.a1 + p.a2*p.a2; if (aa) p.s = round(clamp((x*p.a1 + y*p.a2)/aa, -3, 5)); };
  const hb = grab('proj-b', f1, b, {name:'光标 b', color:green, tag:'b', min:-5, max:5, get:p => [p.b1, p.b2], set:setB});
  let main;
  if (!m.ok) main = f1.art + arrow(f1, [0, 0], b, green) + hb + label(f1.B.x + 8, f1.B.y + 18, 'a 是零向量，没有轨道', rust, 'start', 13, halo);
  else {
    const q = [s.s*a[0], s.s*a[1]], len = hyp([b[0] - q[0], b[1] - q[1]]), ok = m.elen > 1e-9, hgt = 9/f1.kx;
    const ua = [a[0]/Math.sqrt(m.aa), a[1]/Math.sqrt(m.aa)], ue = ok ? [m.e[0]/m.elen, m.e[1]/m.elen] : ua;
    main = f1.art + `<g clip-path="url(#${f1.clip})">${far(f1, [0, 0], a, blue, 2.5)}</g>` +
      grab('proj-a', f1, a, {name:'方向 a 的末端', color:blue, tag:'a', min:-5, max:5, get:p => [p.a1, p.a2], set:setA}) +
      arrow(f1, [0, 0], b, green) + hb +
      (len > 1e-9 ? line(f1.X(q[0]), f1.Y(q[1]), f1.X(b[0]), f1.Y(b[1]), ink, 2, '2 4') + label((f1.X(q[0]) + f1.X(b[0]))/2 + 10, (f1.Y(q[1]) + f1.Y(b[1]))/2, '残差', ink, 'start', 12.5, halo) : '') +
      grab('proj-s', f1, q, {name:'你选的步数 s', color:ink, shape:'square', min:-3, max:5, say:'步数 s 等于 ' + num(s.s), get:p => [p.s*p.a1, p.s*p.a2], set:setS}) +
      (reveal ? `<g clip-path="url(#${f1.clip})">${arrow(f1, [0, 0], m.p, rust, 2)}</g>` + square(f1.X(m.p[0]), f1.Y(m.p[1]), 5.5, rust) +
        label(f1.X(m.p[0]) - 11, f1.Y(m.p[1]) - 10, 'p', rust, 'end', 13, halo) +
        (ok ? arrow(f1, m.p, b, rust, 3, '7 5') + label((f1.X(m.p[0]) + f1.X(b[0]))/2 - 10, (f1.Y(m.p[1]) + f1.Y(b[1]))/2 - 8, '最短残差', rust, 'end', 12.5, halo) +
          dots([[m.p[0] + hgt*ua[0], m.p[1] + hgt*ua[1]], [m.p[0] + hgt*(ua[0] + ue[0]), m.p[1] + hgt*(ua[1] + ue[1])], [m.p[0] + hgt*ue[0], m.p[1] + hgt*ue[1]]], f1, rust, 1.5) : '') : '');
  }
  const top = m.ok ? Math.max(m.J(-3), m.J(5), m.Jmin) : m.bb, stepJ = nice(top), Jmax = Math.max(stepJ, Math.ceil(top*1.04/stepJ)*stepJ), here = m.ok ? m.Js : m.bb;
  const f2 = frame('proj-cost', 4.2, Jmax*17/32, {cx:1, cy:Jmax*15/32, xl:'s · 步数', yl:'J · 平方米', ey:stepJ});
  const cost = f2.art + `<g clip-path="url(#${f2.clip})">` + (m.ok ? dots(seq(81, i => -3 + i/10).map(v => [v, m.J(v)]), f2, ink, 2.5) : dots([[-3, m.bb], [5, m.bb]], f2, ink, 2.5, '4 4')) + '</g>' +
    line(f2.X(s.s), f2.Y(0), f2.X(s.s), f2.Y(here), ink, 1.5, '3 4') + line(f2.X(0), f2.Y(here), f2.X(s.s), f2.Y(here), ink, 1.5, '3 4') +
    square(f2.X(s.s), f2.Y(here), 5.5, ink) + label(f2.X(s.s) + 10, f2.Y(here) - 10, 'J = ' + fixed(here, 2), ink, 'start', 12.5, halo) +
    (reveal && m.ok ? `<g clip-path="url(#${f2.clip})">${far(f2, [0, m.Jmin], [1, 0], rust, 1.5, '5 4')}</g>` + square(f2.X(m.t), f2.Y(m.Jmin), 5.5, rust) +
      label(f2.X(m.t), f2.Y(0) + 14, num(m.t), rust, 'middle', 12, halo) + label(f2.B.x - 6, f2.Y(m.Jmin) + 4, fixed(m.Jmin, 2), rust, 'end', 12, halo) +
      (Math.abs(m.sym - s.s) > .04 && m.sym >= -3 && m.sym <= 5 ? line(f2.X(s.s), f2.Y(here), f2.X(m.sym), f2.Y(here), green, 1.5, '4 4') + diamond(f2.X(m.sym), f2.Y(here), 6.5, green) +
        label(f2.X(m.sym), f2.Y(here) - 11, '2t − s', green, 'middle', 12, halo) : '') : '');
  const gap = m.ok ? hyp([b[0] - s.s*a[0], b[1] - s.s*a[1]]) : Math.sqrt(m.bb);
  let proof = '垂足 p = t·a 在轨道上，残差 e = b − p 要与轨道垂直，即 a·e = 0。展开得 a·b − t·(a·a) = 0。';
  if (!m.ok) proof += ` 方向为零时 a·a = 0，不能用直线投影公式。此时所有步数都只能到达原点，投到零子空间的结果就是原点。`;
  else {
    proof += ` 所以 t = (a·b) ÷ (a·a)。现在 a·b = ${sum2(s.a1, s.b1, s.a2, s.b2)} = ${fixed(m.ab, 3)}，a·a = ${fixed(m.aa, 3)}，t = ${fixed(m.ab, 3)} ÷ ${fixed(m.aa, 3)} = ${fixed(m.t, 4)}。` +
      `垂足 p = ${pair(m.p, 3)}，到原点 ${fixed(m.plen, 3)} 米，残差 e = ${pair(m.e, 3)}，长 ${fixed(m.elen, 3)} 米，核对 a·e = ${fixed(calm(a[0]*m.e[0] + a[1]*m.e[1]), 3)}。` +
      (!hyp(b) ? ' 光标在原点，a·b = 0，垂足也是原点。' : !m.ab ? ' a·b = 0，光标与轨道垂直，垂足是原点，残差就是光标本身。' : !m.elen ? ' 光标本来就在轨道上，残差为零。' : '') +
      ` 对任一步数 s，|b − s·a|² = |e|² + |a|²·(s − t)²。后一项非负，只在 s = t 时消失，所以垂足唯一，残差最短。把方向换成 k·a（k ≠ 0），分子乘 k，分母乘 k²，步数变为原来的 1/k，垂足和残差都不变。`;
  }
  const near = m.ok ? [...new Set([m.t - 1, m.t - .5, m.t, m.t + .5, m.t + 1, s.s])].map(v => round(v, 2)).sort((x, y) => x - y) : [];
  return conclusions([['你选的步数 s', num(s.s)], ['你的残差长 |b − s·a|', fixed(gap, 3) + ' 米'], ['最短残差长 |e|', reveal ? (fixed(m.ok ? m.elen : gap, 3) + ' 米') : '？']],
    '<div class="panels">' + plot('① 轨道上的垂足', m.ok ? `轨道过原点，方向 a = ${pair(a, 2)} 米。光标 b = ${pair(b, 2)} 米。你选的步数 ${num(s.s)} 给出轨道上的点 ${pair([s.s*a[0], s.s*a[1]], 3)}，残差长 ${fixed(gap, 3)} 米。` : `方向是零向量，没有轨道。光标 b = ${pair(b, 2)} 米。`,
      main, ['横纵每格 1 米，两轴等比例。实线是轨道，点线是你的残差。', '□ 是你选的步数 s，○ 可拖动，虚线是最短残差。'], f1.def) +
    plot('② 残差平方随步数的变化', `纵轴是残差平方 J，横轴是步数 s。你选的 s = ${num(s.s)}，J = ${fixed(here, 2)} 平方米。` + (reveal && m.ok ? `最小值 ${fixed(m.Jmin, 2)} 在 s = ${fixed(m.t, 4)}。` : ''),
      cost, ['横轴步数 s，纵轴残差平方 J，单位平方米。', '两轴比例不同。曲线是 J 随 s 的变化，□ 是你选的 s。'], f2.def) + '</div>',
    '蓝实线箭头是方向 a，绿实线箭头是光标 b，点线是你选的残差。' + (reveal ? '红方块是垂足 p，红虚线是它与光标之间的最短残差。' : '垂足按“显示结论”后画出。'),
    m.ok ? `光标 b = ${pair(b, 2)}，方向 a = ${pair(a, 2)}，轨道上的点 s·a 离光标 ${fixed(gap, 3)} 米。` + (reveal ? ` 垂足 p = ${pair(m.p, 3)}，步数 t = ${fixed(m.t, 4)}，残差 e = ${pair(m.e, 3)}。` : ' 试几个 s，看哪一步残差最短。') :
      `方向是零向量，不能确定直线，所有步数都落在原点。光标 b = ${pair(b, 2)}。`,
    proof,
    m.ok ? '<details><summary>查看垂足前后的残差</summary>' + table('残差长与残差平方，单位米和平方米', ['步数 s', '|b − s·a|', 'J', 'J − |e|²'],
      near.map(v => ({mark:Math.abs(v - s.s) < .005, cells:[num(v), fixed(hyp([b[0] - v*a[0], b[1] - v*a[1]]), 3), fixed(m.J(v), 3), fixed(m.J(v) - m.Jmin, 3)]}))) + '</details>' : '');
}

// ---------- ④ 最小二乘与残差 ----------
function drawLsq(s, reveal) {
  const m = lsq(s), {T, b} = m, u = m.units, k = m.design ? 1 : 0;
  const f1 = frame('lsq-data', 2, 5, {cx:.5, cy:4, xl:'自变量 · ' + u[0], yl:'读数 · ' + u[1]});
  const data = f1.art + `<g clip-path="url(#${f1.clip})">${far(f1, [0, s.c], [1, s.d], blue)}</g>` +
    each(seq(3, i => i), i => line(f1.X(T[i]), f1.Y(m.pred[i]), f1.X(T[i]), f1.Y(b[i]), green, 3.5)) +
    each(seq(3, i => i), i => dot(f1.X(T[i]), f1.Y(m.pred[i]), 5, blue)) + each(seq(3, i => i), i => cross(f1.X(T[i]), f1.Y(b[i]), 6, rust)) +
    (reveal ? `<g clip-path="url(#${f1.clip})">${far(f1, [0, m.cs], [1, m.ds], rust, 2.5, '8 5')}</g>` + each(seq(3, i => i), i => square(f1.X(T[i]), f1.Y(m.best[i]), 4.5, rust)) : '') +
    grab('lsq-c', f1, [0, s.c], {name:'截距 c，直线在 0 处的高度', color:blue, shape:'square', min:-2, max:8, say:'截距 c 等于 ' + num(s.c), get:p => [0, p.c], set:(x, y, p) => { p.c = round(clamp(y, -2, 8)); }}) +
    grab('lsq-d', f1, [1, s.c + s.d], {name:'斜率 d，直线在 1 处比 0 处高多少', color:blue, shape:'diamond', min:-3, max:7, say:'斜率 d 等于 ' + num(s.d), get:p => [1, p.c + p.d], set:(x, y, p) => { p.d = round(clamp(y - p.c, -3, 7)); }}) +
    label(f1.B.x + 8, f1.B.y + 18, 'J = ' + fixed(m.J, 2), ink, 'start', 13, halo) + (reveal ? label(f1.B.x + 8, f1.B.y + 36, 'J* = ' + fixed(m.Jmin, 2), rust, 'start', 13, halo) : '');
  const f2 = frame('lsq-coef', 5, 5, {cx:3, cy:2, xl:'c · 截距', yl:'d · 斜率'});
  const W = spdRoot(m.G), ring = r => dots(seq(73, i => i*Math.PI/36).map(th => [m.cs + r*(W[0][0]*Math.cos(th) + W[0][1]*Math.sin(th)), m.ds + r*(W[1][0]*Math.cos(th) + W[1][1]*Math.sin(th))]), f2, '#9fb3cc', 1.2);
  const coefArt = f2.art + (reveal ? `<g clip-path="url(#${f2.clip})">${[1, 2, 3, 4, 5, 6].map(ring).join('')}</g>` + square(f2.X(m.cs), f2.Y(m.ds), 5.5, rust) +
    label(f2.X(m.cs) + 11, f2.Y(m.ds) + 18, 'c* = ' + num(m.cs) + '，d* = ' + num(m.ds), rust, 'start', 12.5, halo) : '') +
    dot(f2.X(s.c), f2.Y(s.d), 6.5, ink) + label(f2.X(s.c) + 11, f2.Y(s.d) - 10, 'J = ' + fixed(m.J, 2), ink, 'start', 12.5, halo);
  const dc = calm(s.c - m.cs), dd = calm(s.d - m.ds), quad = k ? '3Δc² + 4ΔcΔd + 4Δd²' : '3Δc² + 2Δd²';
  return conclusions([['你的 c 与 d', num(s.c) + ' 与 ' + num(s.d)], ['残差平方和 J', fixed(m.J, 2)], ['两列检查 Σr 与 Σt·r', pair(m.check.map(calm), 2)], ['最优 c* 与 d*', reveal ? num(m.cs) + ' 与 ' + num(m.ds) : '？']],
    '<div class="panels">' + plot('① 三次读数与一条直线', `自变量 ${show3(T)} ${u[0]}，读数 ${show3(b)} ${u[1]}。直线 ${num(s.c)} + ${num(s.d)}t 的预测是 ${show3(m.pred)}，残差 ${show3(m.r)}。` + (reveal ? `最优直线的预测是 ${show3(m.best)}。` : ''),
      data, [`横轴时间每格 1 ${u[0]}，纵轴读数每格 1 ${u[1]}，两轴比例不同。`, '蓝实线是 c + dt，绿竖线是残差，红 × 是读数。'], f1.def) +
    plot('② 残差平方和随 c 与 d 的变化', `横轴截距 c，纵轴斜率 d。你现在的 (${num(s.c)}, ${num(s.d)}) 处 J = ${fixed(m.J, 2)}。` + (reveal ? `谷底在 (${num(m.cs)}, ${num(m.ds)})，J* = ${fixed(m.Jmin, 2)}。` : ''),
      coefArt, ['横轴截距 c，纵轴斜率 d，每格 1，两轴等比例。', reveal ? '细线是 J 相同的等高线，离谷底 1 到 6 格，红方块是最优直线。' : '等高线按“显示结论”后画出，空心圆是你现在的 (c, d)。'], f2.def) + '</div>',
    '蓝实线是直线 c + dt，蓝空心圆是预测，红 × 是读数，绿竖线是残差。' + (reveal ? '红虚线是最优直线，红方块是它的预测。' : '最优直线按“显示结论”后画出。'),
    `直线 ${num(s.c)} + ${num(s.d)}t 给出预测 ${show3(m.pred)}，残差 ${show3(m.r)}，平方和 ${fixed(m.J, 2)}。` + (reveal ? ` 最优直线的平方和是 ${fixed(m.Jmin, 2)}，相差 ${fixed(m.J - m.Jmin, 2)}。` : ' 调 c 和 d，让平方和变小。'),
    '把预测写成 A 的列组合，A 的第一列全是 1，第二列是各次时间 (' + show3(T) + ')。最优直线要求残差 r 与两列都垂直，写成 Aᵀr = 0，整理得正规方程 AᵀA x̂ = Aᵀb。' +
    ` 记自变量之和 Σt = ${num(m.S1)}，平方和 Σt² = ${num(m.S2)}，读数之和 Σb = ${num(m.B)}，Σtb = ${num(m.SB)}。正规方程是 3c + ${num(m.S1)}d = ${num(m.B)} 和 ${num(m.S1)}c + ${num(m.S2)}d = ${num(m.SB)}，解得 c* = ${fixed(m.cs, 4)}，d* = ${fixed(m.ds, 4)}。` +
    (k ? ' 两列不垂直，点乘是 2，必须两个方程一起解。' : ' 时间关于 0 对称，两列的点乘是 −1 + 0 + 1 = 0，两列垂直，截距只看读数平均，斜率只看首尾之差。') +
    ` 最优预测 ${show3(m.best)}，残差 ${show3(m.rb)}，平方和 ${fixed(m.Jmin, 4)}。你现在的直线残差之和是 ${fixed(calm(m.check[0]), 3)}，与自变量列的点乘是 ${fixed(calm(m.check[1]), 3)}，平方和 ${fixed(m.J, 3)}。` +
    ` 任何直线与最优直线相比，J − J* = ${quad} = ${fixed(m.J - m.Jmin, 4)}，其中 Δc = c − c* = ${fixed(dc, 3)}，Δd = d − d* = ${fixed(dd, 3)}。这个差也等于三项 (Δc + t·Δd)² 的和。至少有两个不同的 t，所以只在 Δc = Δd = 0 时为零，最优直线唯一。`,
    '<details><summary>查看三次读数的账目</summary>' + table('逐次读数、预测与残差，单位 ' + u[1], ['自变量 · ' + u[0], '读数', '预测 c + dt', '残差', '残差平方'],
      seq(3, i => i).map(i => ({cells:[num(T[i]), num(b[i]), fixed(m.pred[i], 3), fixed(m.r[i], 3), fixed(m.r[i]**2, 3)]})).concat({cells:['合计', '', '', fixed(calm(m.check[0]), 3), fixed(m.J, 3)]})) + '</details>');
}

// ---------- ⑤ 特征方向与反复相乘 ----------
function drawEigen(s, reveal) {
  const m = eigen(s), k = Math.round(s.k), A = m.A;
  const f1 = frame('eig-dir', 1.35, 1.35, {step:.5});
  const dirs = [];
  for (const v of m.path.slice(0, k + 1)) { const L = hyp(v); if (L < 1e-12) break; dirs.push([v[0]/L, v[1]/L]); }
  const last = dirs[dirs.length - 1];
  const setDir = (x, y, p) => { const L = Math.hypot(x, y); if (L < 1e-9) return; const r = hyp([p.x, p.y]) || 1; p.x = round(clamp(r*x/L, -4, 4)); p.y = round(clamp(r*y/L, -4, 4)); };
  const dirArt = !dirs.length ? f1.art + dot(f1.X(0), f1.Y(0), 6, blue) + label(f1.B.x + 8, f1.B.y + 18, '起点是零向量，没有方向', rust, 'start', 13, halo) :
    f1.art + `<circle cx="${n(f1.X(0))}" cy="${n(f1.Y(0))}" r="${n(f1.kx)}" fill="none" stroke="${ink}" stroke-width="1.5" stroke-dasharray="5 4"/>` +
    (reveal && m.full ? `<circle cx="${n(f1.X(0))}" cy="${n(f1.Y(0))}" r="${n(f1.kx*.78)}" fill="none" stroke="${blue}" stroke-width="3.5" stroke-dasharray="2 5"/>` +
      label(f1.X(0), f1.Y(0) - 12, '每个方向都是特征方向', blue, 'middle', 12.5, halo) : '') +
    (reveal && m.v && !m.full ? `<g clip-path="url(#${f1.clip})">${far(f1, [0, 0], m.v[0], blue, 2, '8 5')}${m.same ? '' : far(f1, [0, 0], m.v[1], green, 2, '3 4')}</g>` +
      label(f1.X(1.2*m.v[0][0]), f1.Y(1.2*m.v[0][1]), 'λ₁ = ' + fixed(m.l[0], 4), blue, 'middle', 12.5, halo) +
      (m.same ? '' : label(f1.X(1.2*m.v[1][0]), f1.Y(1.2*m.v[1][1]), 'λ₂ = ' + fixed(m.l[1], 4), green, 'middle', 12.5, halo)) : '') +
    dots(dirs, f1, ink, 1.2) + each(dirs.slice(1), (d, i) => solid(f1.X(d[0]), f1.Y(d[1]), 3.2 + Math.min(i, 6)*.25, ink)) +
    arrow(f1, [0, 0], dirs[0], blue) + grab('eig-x0', f1, dirs[0], {name:'起点方向，拖动只改方向', color:blue, min:-1, max:1, get:p => [p.x, p.y], set:setDir}) +
    (k ? arrow(f1, [0, 0], last, green, 3, '6 4') + label(f1.X(last[0]) + 13, f1.Y(last[1]) + 14, 'x' + k, green, 'start', 13, halo) : '') +
    (dirs.length < k + 1 ? label(f1.B.x + 8, f1.B.y + 18, `第 ${dirs.length} 步变成零向量`, rust, 'start', 13, halo) : '');
  const limit = Math.max(4, Math.ceil(Math.max(...m.rho.map(q=>Math.abs(q || 0)), ...(m.l || []).map(Math.abs)) + 0.25));
  const f2 = frame('eig-rho', 4.4, limit, {cx:4, xl:'k · 步数', yl:'ρ · 倍率估计'});
  const pts = seq(Math.min(k, m.rho.length - 1) + 1, j => m.rho[j] === null ? null : [j, m.rho[j]]).filter(Boolean);
  const rhoArt = f2.art +
    (reveal ? `<g clip-path="url(#${f2.clip})">` + (m.real ? far(f2, [0, m.l[0]], [1, 0], blue, 2, '8 5') + (m.same ? '' : far(f2, [0, m.l[1]], [1, 0], green, 2, '3 4')) :
      far(f2, [0, m.re], [1, 0], rust, 2, '2 4')) + '</g>' : '') +
    (pts.length > 1 ? dots(pts, f2, ink, 2.5) : '') + each(pts, p => solid(f2.X(p[0]), f2.Y(p[1]), 3.5, ink)) +
    (m.rho[k] !== null ? dot(f2.X(k), f2.Y(m.rho[k]), 7, blue) + label(f2.X(k) + (k>5?-10:11), f2.Y(m.rho[k]) - 10, 'ρ = ' + fixed(m.rho[k], 4), ink, k>5?'end':'start', 12.5, halo) :
      label(f2.B.x + 8, f2.B.y + 18, '零向量，ρ 无定义', rust, 'start', 13, halo)) +
    (reveal && m.real ? label(f2.B.x + f2.B.s - 6, f2.Y(m.l[0]) - 6, 'λ₁ = ' + fixed(m.l[0], 4), blue, 'end', 12, halo) +
      (m.same ? '' : label(f2.B.x + f2.B.s - 6, f2.Y(m.l[1]) - 6, 'λ₂ = ' + fixed(m.l[1], 4), green, 'end', 12, halo)) :
      reveal ? label(f2.B.x + f2.B.s - 6, f2.Y(m.re) - 6, '实部 ' + fixed(m.re, 4), rust, 'end', 12, halo) : '');
  const names = ['特征值 λ₁ 与 λ₂', reveal ? (m.real ? (m.same ? `${fixed(m.l[0], 4)}，重根` : fixed(m.l[0], 4) + ' 与 ' + fixed(m.l[1], 4)) : '没有实数') : '？'];
  let proof = 'Av = λv 且 v ≠ 0，等价于 (A − λI)v = 0 有非零解。方阵要把非零向量送到零，必须不可逆，所以 det(A − λI) = 0。' +
    ` 展开得 (${num(s.m11)} − λ)(${num(s.m22)} − λ) − (${num(s.m12)})(${num(s.m21)}) = λ² ${m.tr < 0 ? '+ ' + num(-m.tr) : '− ' + num(m.tr)}λ ${m.det < 0 ? '− ' + num(-m.det) : '+ ' + num(m.det)}，判别式 (迹)² − 4·det A = ${fixed(4*m.disc, 6)}。`;
  if (!m.real) proof += ` 判别式为负，没有实根。复特征值是 ${fixed(m.re, 4)} ± ${fixed(m.im, 4)}i。实平面上没有一条直线在变换后留在原处。`;
  else if (m.full) proof += ` 两个根都是 ${fixed(m.l[0], 4)}，A − λI 是零矩阵，任何非零向量都是特征向量。`;
  else if (m.same) proof += ` 两个根重合为 ${fixed(m.l[0], 4)}。代回 (A − λI)v = 0 只剩一条特征线 ${dir(m.v[0])}，代数重数 2，几何重数 1，没有特征基。`;
  else proof += ` 两个根是 λ₁ = ${fixed(m.l[0], 4)} 和 λ₂ = ${fixed(m.l[1], 4)}。把 λ₁ 代回 (A − λI)v = 0，得特征方向 ${dir(m.v[0])}。把 λ₂ 代回得 ${dir(m.v[1])}。`;
  proof += ' 反复左乘同一个矩阵叫幂迭代。有两个不同实特征值时，可以把起点拆成两条特征线上的分量。若某个特征值绝对值严格较大，且起点在该特征基下的相应系数非零，它就决定了最终逼近的直线。倍率估计取瑞利商 ρ = (x·Ax) ÷ (x·x)。';
  if (m.real && !m.same && !m.zero) proof += ' 取单位特征向量 v₁ ≈ ' + pair(m.v[0],4) + '、v₂ ≈ ' + pair(m.v[1],4) + '。现在 x₀ ≈ ' + fixed(m.alpha, 4) + '·v₁ + ' + fixed(m.beta, 4) + '·v₂。';
  return conclusions([['起点 x₀', pair([s.x, s.y], 2)], ['第 k 步倍率估计 ρ', m.rho[k] === null ? '无定义' : fixed(m.rho[k], 4)], names],
    '<div class="panels">' + plot('① 每一步的方向', `单位圆上的点是 x₀ 到 x${k} 的方向，虚线是单位圆。起点 (${num(s.x)}, ${num(s.y)})，第 ${k} 步的方向 ${dirs.length ? pair(last, 3) : '不存在，因为起点是零向量'}。`, dirArt,
      ['单位圆上依次标出 x₀ 到 x' + k + ' 的方向，每格 0.5，两轴等比例。', '蓝实线箭头是 x₀ 的方向，绿虚线箭头是 x' + k + ' 的方向。'], f1.def) +
    plot('② 倍率估计随步数的变化', `横轴步数 k，纵轴瑞利商 ρ。第 ${k} 步的 ρ 是 ${m.rho[k] === null ? '无定义' : fixed(m.rho[k], 4)}。`, rhoArt,
      ['横轴步数 k，纵轴倍率估计 ρ，每格 1，两轴分别缩放。', '折线是 ρ 随 k 的变化，蓝空心圆是第 ' + k + ' 步。'], f2.def) + '</div>',
    '左图蓝实线箭头是起点方向，绿虚线箭头是第 k 步的方向。' + (reveal && m.real ? '蓝虚线与绿点线是特征线。' : '特征线按“显示结论”后画出。'),
    `矩阵把 (x, y) 送到 (${expr(A, 0)}, ${expr(A, 1)})。从 (${num(s.x)}, ${num(s.y)}) 出发，第 ${k} 步是 ${pair(m.path[k], 3)}，长 ${fixed(m.len[k], 3)}，倍率估计 ${m.rho[k] === null ? '无定义' : fixed(m.rho[k], 4)}。` +
    (reveal ? (m.real ? (m.full ? `每个方向都是特征方向，倍数都是 ${fixed(m.l[0], 4)}。` : m.same ? `唯一的特征线是 ${dir(m.v[0])}，倍数 ${fixed(m.l[0], 4)}。` :
      `特征线是 ${dir(m.v[0])} 与 ${dir(m.v[1])}，倍数是 ${fixed(m.l[0], 4)} 与 ${fixed(m.l[1], 4)}。`) : '没有实特征线。') +
    ' 反复相乘会走向哪里，写在“对照推导”里。' : ' 先猜方向停在哪条线上。'),
    proof + ' ' + trend(m),
    '<details><summary>查看每一步的箭头</summary>' + table('每一步的位置、长度与倍率估计', ['步数', 'x_k', '长度', 'ρ'],
      seq(Math.min(k, 7) + 2, j => ({mark:j === k, cells:[j, pair(m.path[j], 3), m.len[j] < 1e-12 ? '0' : fixed(m.len[j], 3), m.rho[j] === null ? '无定义' : fixed(m.rho[j], 4)]}))) + '</details>');
}

// ---------- ⑥ 圆变椭圆与降秩 ----------
function drawSvd(s, reveal) {
  const m = svd(s), A = m.A, [s1, s2] = m.s, [v1, v2] = m.v, [u1, u2] = m.u;
  const span = Math.max(4.5, Math.ceil(s1)+.5, Math.abs(s.m11+s.m12)+.5, Math.abs(s.m21+s.m22)+.5);
  const f1 = frame('svd-in', 1.45, 1.45, {step:.5, xl:'x₁', yl:'x₂'}), f2 = frame('svd-out', span, span, {xl:'y₁', yl:'y₂'});
  const circle = seq(73, i => i*Math.PI/36).map(th => [Math.cos(th), Math.sin(th)]), base = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const out = p => (f, d) => { const x = f.X(d[0]), y = f.Y(d[1]), L = Math.hypot(x - f.X(0), y - f.Y(0)) || 1; return label(x + (x - f.X(0))/L*12, y + (y - f.Y(0))/L*12 + 4, p, rust, 'middle', 12.5, halo); };
  const input = f1.art + poly([[0, 0], [1, 0], [1, 1], [0, 1]], f1, blue, .08, '#b8c6d9', 1) + dots(circle, f1, ink, 2, '6 4') +
    each(base, (p, i) => solid(f1.X(p[0]), f1.Y(p[1]), 4, rust) + out(String(i + 1))(f1, p)) +
    (reveal && m.rank ? arrow(f1, [0, 0], v1, blue) + out('v₁')(f1, v1) + (s2 > 1e-12 ? arrow(f1, [0, 0], v2, green, 3, '7 5') + out('v₂')(f1, v2) : '') : '');
  const ellipse = circle.map(p => mv(A, p)), squareImg = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]].map(p => mv(A, p));
  const keep = s.keep && m.rank ? dots([[-s1*u1[0], -s1*u1[1]], [s1*u1[0], s1*u1[1]]], f2, rust, 5, '10 6') +
    each(seq(12, i => i*Math.PI/6).map(th => mv(A, [Math.cos(th), Math.sin(th)])), q => line(f2.X(q[0]), f2.Y(q[1]), f2.X(s1*(q[0]*v1[0] + q[1]*v1[1])*u1[0]), f2.Y(s1*(q[0]*v1[0] + q[1]*v1[1])*u1[1]), rust, 1.5, '2 3')) : '';
  const output = f2.art + `<g clip-path="url(#${f2.clip})">` + dots(circle, f2, '#b8c6d9', 1.2, '2 4') + dots(squareImg, f2, '#b8c6d9', 1.2, '6 4') +
    (m.rank ? dots(ellipse, f2, ink, 3) : solid(f2.X(0), f2.Y(0), 4, ink)) + keep +
    (reveal && m.rank ? arrow(f2, [0, 0], [s1*u1[0], s1*u1[1]], blue, 3.5) : '') + (reveal && s2 > 1e-12 ? arrow(f2, [0, 0], [s2*u2[0], s2*u2[1]], green, 3.5, '7 5') : '') + '</g>' +
    each(m.cols, (c, i) => arrow(f2, [0, 0], c, ink, 1.5, '3 4') + out(String(i + 1))(f2, c) + out(String(i + 3))(f2, [-c[0], -c[1]]) + solid(f2.X(-c[0]), f2.Y(-c[1]), 3.5, rust)) +
    grab('svd-c1', f2, m.cols[0], {name:'第一列，Ae₁ 的末端', color:ink, min:-4, max:4, step:.05, get:p => [p.m11, p.m21], set:(x, y, p) => { p.m11 = round(clamp(x, -4, 4), 4); p.m21 = round(clamp(y, -4, 4), 4); }}) +
    grab('svd-c2', f2, m.cols[1], {name:'第二列，Ae₂ 的末端', color:ink, min:-4, max:4, step:.05, get:p => [p.m12, p.m22], set:(x, y, p) => { p.m12 = round(clamp(x, -4, 4), 4); p.m22 = round(clamp(y, -4, 4), 4); }}) +
    (reveal && m.rank ? out('σ₁u₁')(f2, [s1*u1[0], s1*u1[1]]) + (s2 > 1e-12 ? out('σ₂u₂')(f2, [s2*u2[0], s2*u2[1]]) : '') : '');
  const loss = !m.rank ? '零矩阵，圆缩成原点' : m.rank === 1 ? 'σ₂ = 0，本来就是秩 1' : `σ₂² = ${fixed(s2*s2, 4)}`;
  return conclusions([['det A', num(m.det)], ['奇异值 σ₁ 与 σ₂', reveal ? fixed(s1, 4) + ' 与 ' + fixed(s2, 4) : '？'], ['只留 σ₁ 的误差', reveal ? loss : '？']],
    '<div class="panels">' + plot('① 输入平面的单位圆', '单位圆与单位方格，编号 1 到 4 是 (1, 0)、(0, 1)、(−1, 0)、(0, −1)。' + (reveal && m.rank ? ` v₁ = ${pair(v1, 3)}，v₂ = ${pair(v2, 3)}。` : ''),
      input, ['单位圆与单位方格，每格 0.5，两轴等比例。', reveal ? '蓝实线箭头 v₁ 与绿虚线箭头 v₂ 是输入的两条主轴。' : '主轴按“显示结论”后画出。'], f1.def) +
    plot('② 单位圆的像', `单位圆上的点经 A 送到 (${expr(A, 0)}, ${expr(A, 1)})，像是一条闭合曲线。` + (reveal && m.rank ? `长半轴 ${fixed(s1, 4)}，短半轴 ${fixed(s2, 4)}。` : ''),
      output, ['单位圆的像，每格 1，两轴等比例。灰点线是原来的单位圆。', '细点线箭头是两列，末端可拖动。' + (s.keep && m.rank ? '红粗虚线是只留 σ₁ 后的线段。' : '')], f2.def) + '</div>',
    '编号 1 到 4 在左图是单位圆上的四个基准点，在右图是它们的像。' + (reveal ? '蓝实线箭头与绿虚线箭头是两条主轴的像。' : '主轴按“显示结论”后画出。'),
    `A 的两列是 ${pair(m.cols[0], 3)} 与 ${pair(m.cols[1], 3)}，det A = ${num(m.det)}。` + (reveal ? (m.rank ? ` 奇异值 σ₁ = ${fixed(s1, 4)}，σ₂ = ${fixed(s2, 4)}，${loss}。` : ' σ₁ = σ₂ = 0，圆缩成原点。') : ' 先猜哪个方向被拉得最长。'),
    (() => {
      let text = `A 把单位圆上的点 (cos θ, sin θ) 送到一条闭合曲线。要找拉得最长和最短的方向，先看对称矩阵 AᵀA，它的两行是 (${fixed(m.p, 3)}, ${fixed(m.q, 3)}) 和 (${fixed(m.q, 3)}, ${fixed(m.r, 3)})。它有两个互相垂直的单位特征向量 v₁、v₂，对应特征值 σ₁² 和 σ₂²。沿 v₁ 的单位输入被拉到长度 σ₁，是所有方向里最长的。`;
      if (!m.rank) return text + ' 现在两个奇异值都是 0，任何方向都被送到原点，U 与 V 可任选正交矩阵。';
      text += ` 现在 AᵀA 的迹是 ${fixed(m.p + m.r, 3)}，行列式是 ${fixed(m.p*m.r - m.q*m.q, 3)}。σ₁² = (${fixed(m.p + m.r, 3)} + √(${fixed(m.p + m.r, 3)}² − ${prod(4, +(m.p*m.r - m.q*m.q).toFixed(3))})) ÷ 2 = ${fixed(m.l[0], 4)}，σ₂² = ${fixed(m.l[1], 4)}，所以 σ₁ = ${fixed(s1, 4)}，σ₂ = ${fixed(s2, 4)}。` +
        ` v₁ ≈ ${pair(v1,4)}，v₂ ≈ ${pair(v2,4)}，u₁ = Av₁ ÷ σ₁ ≈ ${pair(u1,4)}。${m.rank===2 ? "u₂ = Av₂ ÷ σ₂ ≈ "+pair(u2,4)+"。" : ""}` +
        ` |det A| = σ₁σ₂ = ${fixed(s1*s2, 4)}。`;
      if (m.rank === 1) return text + ' σ₂ = 0，沿 v₂ 的输入整个被抹掉，A 本来就是秩 1，单位圆直接变成半长 σ₁ 的线段，可取任意与 u₁ 垂直的单位向量作 u₂。';
      if (Math.abs(s1 - s2) <= 1e-9*Math.max(1, s1)) return text + ` 两个奇异值相等，椭圆是半径 ${fixed(s1, 4)} 的圆，v₁、v₂ 取哪组垂直方向都行。`;
      return text + ' A = σ₁u₁v₁ᵀ + σ₂u₂v₂ᵀ。只留第一项，秩从 2 降到 1，单位圆变成 u₁ 方向上半长 σ₁ 的线段。舍掉的那一项的谱范数是 σ₂，弗罗贝尼乌斯范数平方是 σ₂²，任何秩 1 矩阵都不能比它更接近 A。' +
        (s2 < .05 ? ' σ₂ 很小，椭圆细成一条线，矩阵接近奇异。' : '');
    })(),
    m.rank ? '<details><summary>查看只留最大奇异值后的矩阵</summary>' + table('A、A₁ = σ₁u₁v₁ᵀ 与它们的差，保留四位小数', ['矩阵', '第 1 行', '第 2 行'],
      [{cells:['A', pair(A[0], 4), pair(A[1], 4)]}, {cells:['A₁', pair(m.A1[0], 4), pair(m.A1[1], 4)]}, {cells:['A − A₁', pair([A[0][0] - m.A1[0][0], A[0][1] - m.A1[0][1]], 4), pair([A[1][0] - m.A1[1][0], A[1][1] - m.A1[1][1]], 4)]}]) + '</details>' : '');
}

// ---------- 六个实验 ----------
const vector = (keys, name, tags, min, max, step, dec) => ({keys, name, tags, min, max, step, dec});
const notebookPaths = {
  "04.01.05": "../../lessons/04-线性代数/04.01-向量、线性组合与方程组三种视角/04.01.05-线性方程组-换一个视角看同一个方程组，解会怎样变.ipynb",
  "04.01.03": "../../lessons/04-线性代数/04.01-向量、线性组合与方程组三种视角/04.01.03-线性方程组-改动一列，目标还能凑出来吗.ipynb",
  "04.01.02": "../../lessons/04-线性代数/04.01-向量、线性组合与方程组三种视角/04.01.02-线性方程组-两条直线不相交时，账目出了什么问题.ipynb",
  "04.01.01": "../../lessons/04-线性代数/04.01-向量、线性组合与方程组三种视角/04.01.01-线性方程组-两种原料能配出哪些营养组合.ipynb",
  "04.09.01": "../../lessons/04-线性代数/04.09-行列式、体积与方向/04.09.01-行列式-印章翻面了，面积会告诉你吗.ipynb",
  "04.09.02": "../../lessons/04-线性代数/04.09-行列式、体积与方向/04.09.02-行列式-把纸牌推斜，为什么厚厚一叠仍占原来的地方那么大.ipynb",
  "04.09.04": "../../lessons/04-线性代数/04.09-行列式、体积与方向/04.09.04-行列式-两台机器串起来，倍率为什么可以相乘.ipynb",
  "04.03.04": "../../lessons/04-线性代数/04.03-矩阵乘法、逆与空间变换/04.03.04-矩阵变换-平面被压扁以后，为什么撤不回去.ipynb",
  "04.07.03": "../../lessons/04-线性代数/04.07-正交、内积与投影/04.07.03-正交投影-影子落在哪里，怎样用一个公式算出来.ipynb",
  "04.07.04": "../../lessons/04-线性代数/04.07-正交、内积与投影/04.07.04-正交投影-走到垂足，再走一步会近些吗.ipynb",
  "04.07.01": "../../lessons/04-线性代数/04.07-正交、内积与投影/04.07.01-正交投影-点乘量的是什么，为什么要除以长度.ipynb",
  "04.08.01": "../../lessons/04-线性代数/04.08-最小二乘、Gram–Schmidt与QR/04.08.01-最小二乘-三次读数连不成直线，交哪一条.ipynb",
  "04.08.05": "../../lessons/04-线性代数/04.08-最小二乘、Gram–Schmidt与QR/04.08.05-最小二乘-残差看起来很小，直线就值得外推吗.ipynb",
  "04.08.02": "../../lessons/04-线性代数/04.08-最小二乘、Gram–Schmidt与QR/04.08.02-最小二乘-两只旋钮连在一起，能倒推各自的刻度吗.ipynb",
  "04.10.01": "../../lessons/04-线性代数/04.10-特征值、对角化与矩阵幂/04.10.01-特征值-网格被拉歪了，哪条线还留在原处.ipynb",
  "04.10.03": "../../lessons/04-线性代数/04.10-特征值、对角化与矩阵幂/04.10.03-特征值-反复按下同一个键，能跳到第十次吗.ipynb",
  "04.10.04": "../../lessons/04-线性代数/04.10-特征值、对角化与矩阵幂/04.10.04-特征值-两个相同的根，够铺满一张纸吗.ipynb",
  "04.10.05": "../../lessons/04-线性代数/04.10-特征值、对角化与矩阵幂/04.10.05-特征值-转过直角，特征方向到哪里去了.ipynb",
  "04.11.03": "../../lessons/04-线性代数/04.11-马尔可夫矩阵与线性演化/04.11.03-马尔可夫矩阵-每天都在两头跑，有固定分布就会停下来吗.ipynb",
  "04.13.01": "../../lessons/04-线性代数/04.13-奇异值分解、伪逆与低秩近似/04.13.01-奇异值分解-两只旋钮带动三根针，单位圆会印在哪里.ipynb",
  "04.13.05": "../../lessons/04-线性代数/04.13-奇异值分解、伪逆与低秩近似/04.13.05-奇异值分解-几乎听不见的一路，该不该把音量拧回去.ipynb",
  "04.13.04": "../../lessons/04-线性代数/04.13-奇异值分解、伪逆与低秩近似/04.13.04-奇异值分解-一道细纹值不值得存下来.ipynb"
};
const labs = [
  { id:'04.01.05', aliases:['04.01.01', '04.01.02', '04.01.03', '04.01.04'], title:'方程组的三个视角',
    lessons:['04.01.05', '04.01.03', '04.01.02', '04.01.01'],
    question:'乙粉换成 (6,2)，恰是甲粉 (3,1) 的 2 倍。目标 (7,5) 还配得出来吗？',
    setup:'把每袋的蛋白质和钙含量按两个坐标记录。袋数可取小数，负值只作代数探索。甲粉 a 固定为 (3,1)，乙粉 b 与目标 t 可以改。先在行图里拖动你猜的 (x,y)，三幅图会一起动，再按“显示结论”。',
    figure:'行图、列图与变换图', draw:drawViews,
    initial:{b1:1, b2:2, t1:7, t2:5, x:2, y:1},
    controls:[vector(['b1', 'b2'], '乙粉 b', ['蛋白质', '钙'], -6, 8, .05), vector(['t1', 't2'], '目标 t', ['蛋白质', '钙'], -7, 8, .05),
      {key:'x', name:'你猜的甲袋数 x', min:-3, max:4, step:.05, format:v => num(v) + ' 袋'},
      {key:'y', name:'你猜的乙袋数 y', min:-3, max:4, step:.05, format:v => num(v) + ' 袋'}],
    cases:[['乙粉换成 (6,2)', {b1:6, b2:2, t1:7, t2:5}], ['乙粉换成 (3.05,1)', {b1:3.05, b2:1, t1:7, t2:5}], ['几乎同向，目标 (7.1, 5)', {b1:3.05, b2:1, t1:7.1, t2:5}],
      ['乙粉与甲粉相同', {b1:3, b2:1, t1:7, t2:5}], ['目标 (6, 2) 落在同一条线上', {b1:6, b2:2, t1:6, t2:2}], ['乙粉换成 (2, 2)', {b1:2, b2:2, t1:7, t2:5}],
      ['乙粉是零向量', {b1:0, b2:0, t1:6, t2:2}]],
    prompt:'把乙粉从 (1,2) 慢慢改到 (3.05,1)。三幅图各先出现什么迹象？哪一幅最先告诉你解跑远了？',
    try:'两种咖啡豆。甲豆每千克含 4 克咖啡因和 2 克绿原酸，乙豆每千克含 1 克咖啡因和 3 克绿原酸。要配出含 11 克咖啡因和 12 克绿原酸的混合物，两种豆各取多少千克？若把乙豆换成每千克含 2 克咖啡因和 1 克绿原酸，同一目标还能配出吗？',
    answer:'设甲豆 x 千克、乙豆 y 千克，方程是 4x + y = 11 与 2x + 3y = 12。行图里两线的交叉差 4×3 − 2×1 = 10 不为零，必有一点相交。消去 y，第一式乘 3 减第二式得 10x = 33 − 12 = 21，x = 2.1，再得 y = 11 − 8.4 = 2.6。代回第二式，4.2 + 7.8 = 12。列图里 (4,2) 与 (1,3) 不共线，2.1 段前者加 2.6 段后者恰好落在 (11,12)。换豆后交叉差 4×1 − 2×2 = 0，两列同向，乙豆是甲豆的一半，所有组合都是 (4,2) 的倍数，第二项恒是第一项的一半。目标的两项之比 12/11 不等于 1/2，所以配不出来。变换图里整个平面被压到直线 y = x/2 上。'},

  { id:'04.09.01', aliases:['04.09.02', '04.09.04', '04.03.04'], title:'行列式、方向与压扁的网格',
    lessons:['04.09.01', '04.09.02', '04.09.04', '04.03.04'],
    question:'方章两条边印成 (2,1) 和 (2,h) 厘米。h 从 3 降到 −1，印迹的面积和朝向会怎样变？',
    setup:'两列 u=(a,c)、v=(b,d) 的每个数都能改，拖动右图箭头的末端也行。先只动第二列的纵坐标 d。',
    figure:'变换前的方格与变换后的印迹', draw:drawDet,
    initial:{a:2, b:2, c:1, d:3},
    controls:[vector(['a', 'b', 'c', 'd'], '矩阵 A 的四个数', ['a', 'b', 'c', 'd'], -4, 4, .25),
      {key:'d', name:'第二列的纵坐标 d', min:-4, max:4, step:.25, format:v => num(v) + ' 厘米'}],
    cases:[['翻面，v = (2, −1)', {a:2, b:2, c:1, d:-1}], ['压成一条线，v = (2, 1)', {a:2, b:2, c:1, d:1}], ['零列，v = (0, 0)', {a:2, b:0, c:1, d:0}],
      ['剪切 (4,0)、(1,2)', {a:4, b:1, c:0, d:2}], ['翻折 (0,1)、(1,0)', {a:0, b:1, c:1, d:0}], ['转 90°', {a:0, b:-1, c:1, d:0}],
      ['横向拉长 (2,0)、(0,1)', {a:2, b:0, c:0, d:1}], ['压扁到 y = 2x', {a:2, b:1, c:4, d:2}], ['零矩阵', {a:0, b:0, c:0, d:0}]],
    prompt:'det A = 0 时，图上还剩哪一根“高度”？为什么只量两条边的长度，判断不出压扁？',
    try:'一枚边长 1 厘米的方章，四个角在 (0,0)、(1,0)、(1,1)、(0,1)。印到布上时每个点 (x,y) 被送到 (x+2y, 2x+y)。师傅只量了两条边的印迹，各长 √5 厘米，就说印迹面积是 5 平方厘米。印迹到底是什么形状，面积多大，朝向有没有反？',
    answer:'变换的两列是 (1,2) 与 (2,1)，各自长 √5 厘米，可它们的点乘是 2 + 2 = 4，并不为零，夹角的余弦是 4/5。印迹是一个斜的平行四边形，四个角是 (0,0)、(1,2)、(3,3)、(2,1)。长度相乘得到的 5 只在两边垂直时才是面积。有向面积 1×1 − 2×2 = −3，印迹面积是 3 平方厘米。负号说明翻了向。原来沿 (1,0) 转到 (0,1) 是逆时针，印迹上沿 (1,2) 转到 (2,1) 的短转角是顺时针。'},

  { id:'04.07.03', aliases:['04.07.04', '04.07.01'], title:'投影与最短残差',
    lessons:['04.07.03', '04.07.04', '04.07.01'],
    question:'轨道沿 (2,1)，每格 1 米。光标在 (3,4)。沿轨道走几步离光标最近，这一段还剩多长？',
    setup:'先拖动轨道上的空心方块，选一个步数 s，看残差多长。再按“显示结论”，比较最短的残差。',
    figure:'轨道上的垂足与残差平方', draw:drawProj,
    initial:{a1:2, a2:1, b1:3, b2:4, s:1},
    controls:[vector(['a1', 'a2'], '方向 a', ['横', '纵'], -5, 5, .25), vector(['b1', 'b2'], '光标 b', ['横', '纵'], -5, 5, .25),
      {key:'s', name:'你选的步数 s', min:-3, max:5, step:.05, format:v => num(v) + ' 步'}],
    cases:[['方向加倍 (4, 2)', {a1:4, a2:2}], ['反向加倍 (−4, −2)', {a1:-4, a2:-2}], ['光标与轨道垂直 (−1, 2)', {b1:-1, b2:2}],
      ['光标在轨道上 (4, 2)', {b1:4, b2:2}], ['光标在原点', {b1:0, b2:0}], ['水平轨道', {a1:1, a2:0, b1:3, b2:4}], ['零方向', {a1:0, a2:0}]],
    prompt:'把方向加倍或反向加倍，垂足为什么不动？光标与轨道垂直时，垂足落在哪里？',
    try:'机械臂停在 b=(4,1)，导轨是过点 (1,1) 且沿方向 (1,3) 的直线，每格 1 厘米。臂端要移到导轨上的一点，怎样移动距离最短？给出落点和距离。',
    answer:'导轨不经过原点，先把起点搬到原点。从 (1,1) 看臂端，位移是 (3,0)。轨道方向 a=(1,3)，点乘 3×1 + 0×3 = 3，长度平方 1 + 9 = 10，步数 3/10。落点 (1,1) + 0.3×(1,3) = (1.3,1.9)。剩下的位移 (2.7,−0.9) 与轨道方向点乘 2.7 − 2.7 = 0，确实垂直。最短距离 √(2.7² + 0.9²) = √8.1 ≈ 2.846 厘米。沿导轨再多走 δ，距离平方增加 10δ²，所以这一点唯一。'},

  { id:'04.08.01', aliases:['04.08.02', '04.08.05'], title:'最小二乘与残差',
    lessons:['04.08.01', '04.08.05', '04.08.02'],
    question:'时间 −1、0、1 分钟的读数是 1、2、6 升。连首尾两点的直线，比最好的直线差多少？',
    setup:'拖动直线上的方块与菱形，或调截距 c 与斜率 d。右图画出残差平方和 J 随 (c,d) 的变化。',
    figure:'三次读数与残差平方和', draw:drawLsq,
    initial:{design:0, b1:1, b2:2, b3:6, c:3.5, d:2.5},
    controls:[{key:'design', name:'数据', options:['水箱，时间 −1、0、1 分钟', '砝码，质量 0、0、2 千克']},
      vector(['b1', 'b2', 'b3'], '三次读数', ['第一次', '第二次', '第三次'], -9, 9, .5),
      {key:'c', name:'截距 c', min:-2, max:8, step:.1, format:v => num(v)}, {key:'d', name:'斜率 d', min:-3, max:7, step:.1, format:v => num(v)}],
    cases:[['三点共线，中间读数 3.5', {design:0, b1:1, b2:3.5, b3:6, c:3.5, d:2.5}], ['最好的直线', {design:0, b1:1, b2:2, b3:6, c:3, d:2.5}],
      ['常数线 c = 3', {design:0, b1:1, b2:2, b3:6, c:3, d:0}], ['砝码 0、0、2 千克，显示 0、2、8 格', {design:1, b1:0, b2:2, b3:8, c:3, d:2.5}],
      ['读数各加 2', {design:0, b1:3, b2:4, b3:8, c:3.5, d:2.5}]],
    prompt:'残差之和为零，就说明直线最好吗？常数线 c=3 的残差之和是 0，平方和却是 14。还差哪一项检查？',
    try:'共享单车三次行程为 2、4、6 千米，车费分别是 9、13、20 元。公司想用起步价加每千米单价解释车费。按三张账单偏差平方和最小，起步价和单价各是多少？哪一次的偏差最大，平方和是多少？',
    answer:'设起步价 c 元、单价 d 元每千米，三条预测是 c + 2d、c + 4d、c + 6d。把里程原点挪到 4 千米，三个新坐标是 −2、0、2，关于中间对称，全 1 列与里程列的点乘 −2 + 0 + 2 = 0，两列可以分开投影。截距是读数平均值 (9 + 13 + 20)/3 = 14，斜率是 (−2×9 + 0×13 + 2×20) ÷ (4 + 0 + 4) = 22/8 = 2.75。14 元是直线在 4 千米处的预测车费。起步价是 14 − 4×2.75 = 3 元。预测车费 8.5、14、19.5 元，偏差 0.5、−1、0.5，中间那次偏差最大。残差之和 0，与里程列的点乘 2×0.5 − 4 + 6×0.5 = 0，平方和 0.25 + 1 + 0.25 = 1.5。'},

  { id:'04.10.01', aliases:['04.10.02', '04.10.03', '04.10.04', '04.10.05', '04.11.03'], title:'特征方向与反复相乘',
    lessons:['04.10.01', '04.10.03', '04.10.04', '04.10.05', '04.11.03'],
    question:'网格按 (x,y) ↦ (2x+y, x+2y) 变形。从 (1,0) 出发反复乘 A，方向会停在哪条直线上？每步放大约几倍？',
    setup:'改起点、步数或矩阵。左图把每次的结果拉到单位圆上，右图画倍率估计。先猜，再按“显示结论”。',
    figure:'每一步的方向与倍率估计', draw:drawEigen,
    initial:{m11:2, m12:1, m21:1, m22:2, x:1, y:0, k:4},
    controls:[vector(['m11', 'm12', 'm21', 'm22'], '矩阵 A', ['a', 'b', 'c', 'd'], -4, 4, .25), vector(['x', 'y'], '起点 x₀', ['横', '纵'], -4, 4, .25),
      {key:'k', name:'步数 k', min:0, max:8, step:1, format:v => v + ' 步'}],
    cases:[['起点在另一条特征线上 (1, −1)', {x:1, y:-1}], ['零起点', {x:0, y:0, m11:2, m12:1, m21:1, m22:2}],
      ['剪切 (x+y, y)，重根 1', {m11:1, m12:1, m21:0, m22:1, x:0, y:1}], ['旋转 90°', {m11:0, m12:-1, m21:1, m22:0, x:1, y:0}],
      ['对换 (y, x)，特征值 1 与 −1', {m11:0, m12:1, m21:1, m22:0, x:2, y:1}], ['2I，处处是特征方向', {m11:2, m12:0, m21:0, m22:2, x:1, y:0}],
      ['变号，强特征值为负', {m11:-2, m12:-1, m21:-1, m22:-2, x:1, y:0}], ['(2x+y, y)，04.10.03 的例子', {m11:2, m12:1, m21:0, m22:1, x:0, y:1}],
      ['马尔可夫矩阵', {m11:.5, m12:.25, m21:.5, m22:.75, x:1, y:0}], ['零矩阵', {m11:0, m12:0, m21:0, m22:0, x:1, y:1}]],
    prompt:'起点取 (1,−1) 时倍率恒为 1，取零向量时没有方向。这样的起点说明“反复相乘总能找到最大特征值”漏了什么条件？',
    try:'一台效果器每按一次键，把两路电平 (u,v) 变成 (3u+v, 2u+2v)。从 (2,1) 开始连按很多次，两路电平之比大约是多少？每按一次总放大约几倍？有没有起点按多少次都保持方向，而每步只放大 1 倍？',
    answer:'先找留在原处的方向。(1,1) 变成 (4,4)，(1,−2) 变成 (1,−2)，两条特征线的倍数是 4 和 1。把 (2,1) 写成 c(1,1) + d(1,−2)，解 c + d = 2，c − 2d = 1，得 d = 1/3，c = 5/3。按一次后两项分别乘 4 和 1，所以第 k 次是 (5/3)·4^k·(1,1) + (1/3)·(1,−2)。后一项不动，前一项指数增长，两路之比趋于 1，每步放大趋于 4 倍。起点 (1,−2) 给 (3 − 2, 2 − 4) = (1,−2)，正好是原来的 1 倍，按多少次都留在自己那条线上。'},

  { id:'04.13.01', aliases:['04.13.04', '04.13.05', '04.13.02'], title:'圆变椭圆与降秩',
    lessons:['04.13.01', '04.13.05', '04.13.04'],
    question:'单位圆经 (x,y) ↦ (2x+2y, x−y) 变成椭圆。哪个输入方向被拉得最长，哪个最短？',
    setup:'拖动右图两列的箭头末端，或改矩阵的四个数。勾选“只留最大的奇异值”，看圆被压成什么。',
    figure:'单位圆与它的像', draw:drawSvd,
    initial:{m11:2, m12:2, m21:1, m22:-1, keep:0},
    controls:[vector(['m11', 'm12', 'm21', 'm22'], '矩阵 A', ['a', 'b', 'c', 'd'], -4, 4, .0001, 4),
      {key:'keep', name:'只留最大的奇异值', check:true}],
    cases:[['压扁到 y = 2x', {m11:2, m12:1, m21:4, m22:2, keep:0}], ['几乎一条线段，ε = 0.01', {m11:Math.SQRT1_2, m12:Math.SQRT1_2, m21:.01*Math.SQRT1_2, m22:-.01*Math.SQRT1_2, keep:0}],
      ['圆变成圆', {m11:1, m12:2, m21:2, m22:-1, keep:0}], ['剪切 (x+y, y)', {m11:1, m12:1, m21:0, m22:1, keep:0}],
      ['翻折 (y, x)', {m11:0, m12:1, m21:1, m22:0, keep:0}], ['方章 (2,1)、(2,3)', {m11:2, m12:2, m21:1, m22:3, keep:0}],
      ['只留 σ₁', {keep:1}], ['零矩阵', {m11:0, m12:0, m21:0, m22:0, keep:0}]],
    prompt:'σ₂ 接近 0 时，椭圆细成一条线段。这时的矩阵接近奇异吗？det A 与 σ₁σ₂ 有什么关系？',
    try:'一块半径 2 厘米的圆形橡皮章，每个点 (x,y) 盖到 (x+2y, 2x−y)。印迹是什么形状，半轴多长，面积多大？原来互相垂直的两条半径，印出来还垂直吗？',
    answer:'两列 (1,2) 与 (2,−1) 各长 √5，点乘 2 − 2 = 0，互相垂直。AᵀA 的两行是 (5, 0) 和 (0, 5)，任何方向都是特征方向，特征值都是 5，两个奇异值都是 √5。单位圆变成半径 √5 的圆，没有长轴短轴之分，半径 2 厘米的章印出半径 2√5 ≈ 4.472 厘米的圆。面积倍率是 σ₁σ₂ = 5，面积 20π ≈ 62.8 平方厘米。有向面积 1×(−1) − 2×2 = −5 是负数，印迹是镜像，位置转了，角度保持，原来垂直的两条半径印出来仍然垂直。'}
];

// ---------- 挂载到页面 ----------
function mount() {
  const byId = id => document.getElementById(id);
  const work = byId('work'), list = byId('list'), menu = byId('menu'), links = [...list.querySelectorAll('a')];
  document.querySelector('.skip').addEventListener('click', e => { e.preventDefault(); work.focus(); work.scrollIntoView(); });
  const sessions = labs.map(lab => ({params:{...lab.initial}, reveal:false, note:''}));
  const aliases = Object.fromEntries(labs.flatMap(lab => lab.aliases.map(a => [a, lab.id])));
  const keys = {ArrowLeft:[-1, 0], ArrowRight:[1, 0], ArrowUp:[0, 1], ArrowDown:[0, -1]};
  let index = 0, lab = labs[0], session = sessions[0], drag = null;
  const findLab = () => { const h = location.hash.slice(1), id = Object.hasOwn(aliases, h) ? aliases[h] : h; return Math.max(0, labs.findIndex(l => l.id === id)); };
  const control = key => lab.controls.find(c => c.key === key) || lab.controls.find(c => c.keys && c.keys.includes(key));
  const normalize = (c, v) => { if (c.options) return v; const p = 10 ** (c.dec || 2); v = Math.round(v / c.step) * c.step; return clamp(Math.round(v*p)/p, c.min, c.max); };

  links.forEach((a, i) => a.addEventListener('click', () => {
    if (i === index) { menu.setAttribute('aria-expanded', 'false'); byId('heading').focus({preventScroll:true}); window.scrollTo(0, 0); }
  }));
  menu.hidden = false;
  menu.addEventListener('click', () => menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true')));
  list.parentElement.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { menu.setAttribute('aria-expanded', 'false'); menu.focus(); }
  });

  function widget(c) {
    if (c.options) return `<label class="choice">${c.name}<select data-param="${c.key}">${each(c.options, (name, i) => `<option value="${i}">${name}</option>`)}</select></label>`;
    if (c.check) return `<label class="check"><input type="checkbox" data-check="${c.key}"> ${c.name}</label>`;
    if (c.keys) return `<fieldset class="${c.keys.length === 4 ? 'mat' : 'vec'}"><legend>${c.name}</legend><span class="br" aria-hidden="true">[</span><span class="cells">${each(c.keys, (key, i) =>
      `<label><input type="number" inputmode="decimal" data-param="${key}" min="${c.min}" max="${c.max}" step="${c.step}" aria-label="${c.name} ${c.tags[i]}"><span>${c.tags[i]}</span></label>`)}</span><span class="br" aria-hidden="true">]</span></fieldset>`;
    return `<div class="slider"><div><label for="${c.key}">${c.name}</label><strong aria-hidden="true" id="v-${c.key}"></strong></div>
      <input type="range" id="${c.key}" data-param="${c.key}" min="${c.min}" max="${c.max}" step="${c.step}"></div>`;
  }
  function refresh(force) {
    const s = session.params;
    work.querySelectorAll('[data-param]').forEach(input => {
      const c = control(input.dataset.param), v = s[input.dataset.param], shown = c.dec ? +v.toFixed(c.dec) : v;
      if ((force || document.activeElement !== input) && (input.value === '' || +input.value !== shown)) input.value = shown;
      if (input.type === 'range') { byId('v-' + c.key).textContent = c.format(v); input.setAttribute('aria-valuetext', c.format(v)); }
    });
    work.querySelectorAll('[data-check]').forEach(input => { input.checked = Boolean(s[input.dataset.check]); });
    const {metrics, art, legend, summary, proof, more} = lab.draw(s, session.reveal);
    byId('graph').innerHTML = art;
    // 把图边的长标签移回图内，保留读数原值。
    for (const svg of byId('graph').querySelectorAll('svg')) {
      const width = svg.viewBox.baseVal.width;
      for (const text of svg.querySelectorAll('text')) {
        const box = text.getBBox();
        if (box.width > width - 10) {
          text.setAttribute('textLength', width - 10);
          text.setAttribute('lengthAdjust','spacingAndGlyphs');
        } else if (box.x + box.width > width - 4 || box.x < 4) {
          if (box.x > width || box.x + box.width < 0) continue;
          const shift = clamp(box.x, 4, width-4-box.width) - box.x;
          text.setAttribute('x', Number(text.getAttribute('x')) + shift);
        }
      }
    }
    byId('legend').textContent = legend;
    byId('values').innerHTML = each(metrics, ([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`);
    byId('description').textContent = summary;
    byId('proof').textContent = proof;
    const extra = byId('more'), open = extra.querySelector('details[open]');
    extra.innerHTML = more;
    if (open && extra.querySelector('details')) extra.querySelector('details').open = true;
    byId('reveal').textContent = session.reveal ? '遮住结论' : '显示结论';
    byId('reveal').setAttribute('aria-pressed', String(session.reveal));
  }
  function show(focus) {
    index = findLab(); lab = labs[index]; session = sessions[index];
    document.title = lab.title + ' · 矩阵几何 · 动手学数学';
    links.forEach((a, i) => i === index ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    menu.textContent = '实验 ' + (index + 1) + ' / ' + labs.length + '　切换实验';
    menu.setAttribute('aria-expanded', 'false');
    const step = (i, label) => `<a href="#${labs[i].id}">${label} · ${labs[i].title}</a>`;
    work.innerHTML = `
      <div class="heading"><h1 id="heading" tabindex="-1">${lab.title}</h1>
        <div class="course">原课 ${each(lab.lessons, id => `<a href="${notebookPaths[id]}">${id}</a>`)}</div></div>
      <p class="guess"><b>先猜一猜</b>${lab.question}</p>
      <p class="setup">${lab.setup}</p>
      <div class="bench">
        <section id="controls" aria-label="实验参数">
          <div class="row"><h2>调参数</h2><span class="tools"><button id="reveal" aria-pressed="false">显示结论</button><button id="reset" aria-label="重置本实验参数">↺ 重置</button></span></div>
          ${each(lab.controls, widget)}
          <div class="presets"><h3>换个条件试试</h3>${each(lab.cases, ([name], i) => `<button data-case="${i}">${name}</button>`)}</div>
        </section>
        <div class="drawing">
          <div class="row"><h2>${lab.figure}</h2><button id="zoom" aria-pressed="false" aria-controls="graph">放大图形</button></div>
          <div id="graph" role="region" aria-label="数学图形，放大后可横向滚动" aria-describedby="legend description" tabindex="0"></div>
          <p id="legend"></p>
        </div>
        <div class="readout" role="status" aria-atomic="true"><dl id="values"></dl><p id="description"></p></div>
      </div>
      <details class="reason"><summary>对照推导</summary><p id="proof"></p><div id="more"></div></details>
      <section class="reflect">
        <h2>说说你的判断</h2><p>${lab.prompt}</p>
        <details><summary>记下预测和解释</summary><label for="note">可以写下两组参数、结果和理由。切换实验时保留，刷新或关闭页面后清空。</label><textarea rows="3" id="note" autocomplete="off"></textarea></details>
        <h2>换一道题</h2><p>${lab.try}</p>
        <details><summary>核对答案</summary><p>${lab.answer}</p></details>
      </section>
      <nav class="steps" aria-label="相邻实验">${index ? step(index - 1, '上一实验') : '<span></span>'}${index < labs.length - 1 ? step(index + 1, '下一实验') : step(0, '回到开头')}</nav>`;
    byId('note').value = session.note;
    refresh();
    if (focus) { byId('heading').focus({preventScroll:true}); window.scrollTo(0, 0); }
  }
  work.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'note') { session.note = t.value; return; }
    if (t.dataset.check) { session.params[t.dataset.check] = t.checked ? 1 : 0; refresh(); return; }
    const key = t.dataset.param;
    if (!key || (t.type === 'number' && t.value === '')) return;
    const v = Number(t.value);
    if (!Number.isFinite(v)) return;
    session.params[key] = normalize(control(key), v);
    refresh();
  });
  work.addEventListener('change', e => { if (e.target.dataset.param) refresh(true); });
  work.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'zoom') {
      const on = byId('graph').classList.toggle('large');
      b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? '还原图形' : '放大图形';
    } else if (b.id === 'reveal') { session.reveal = !session.reveal; refresh(); }
    else if (b.id === 'reset') { session.params = {...lab.initial}; session.reveal = false; refresh(true); }
    else if (b.dataset.case !== undefined) { session.params = {...lab.initial, ...lab.cases[b.dataset.case][1]}; session.reveal = false; refresh(true); }
  });
  // 拖动把手。图形每次重画，指针捕获留在 work 上，坐标系取按下时的反变换
  const apply = e => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(drag.inv);
    drag.reg.set(...drag.reg.f.inv(p.x, p.y), session.params);
    refresh();
  };
  work.addEventListener('pointerdown', e => {
    if (e.button > 0 || !e.isPrimary) return;
    const h = e.target.closest('.handle');
    if (!h || !draggers[h.dataset.drag]) return;
    e.preventDefault();
    drag = {reg:draggers[h.dataset.drag], inv:h.closest('svg').getScreenCTM().inverse()};
    work.setPointerCapture(e.pointerId);
    apply(e);
  });
  work.addEventListener('pointermove', e => { if (drag) { e.preventDefault(); apply(e); } });
  work.addEventListener('pointerup', () => { drag = null; });
  work.addEventListener('pointercancel', () => { drag = null; });
  work.addEventListener('keydown', e => {
    const h = e.target.closest('.handle');
    if (!h || !keys[e.key]) return;
    e.preventDefault();
    const reg = draggers[h.dataset.drag], [x, y] = reg.get(session.params), k = reg.step*(e.shiftKey ? 10 : 1);
    reg.set(x + keys[e.key][0]*k, y + keys[e.key][1]*k, session.params);
    refresh();
    work.querySelector(`[data-drag="${h.dataset.drag}"]`).focus({preventScroll:true});
  });
  window.addEventListener('hashchange', () => show(true));
  show(false);
}

if (typeof module !== 'undefined' && module.exports)
  module.exports = {views, det, proj, lsq, spdRoot, eigen, svd, dir, trend, labs};
if (typeof document !== 'undefined') mount();
