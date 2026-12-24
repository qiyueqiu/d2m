'use strict';

// The numerical models also run directly in Node. Inputs use the units on the controls.
const seq = (n, f) => Array.from({length: n}, (_, i) => f(i));
const fixed = (v, digits = 3) => String(+v.toFixed(digits)).replace('-', '−');
const money = cents => (cents / 100).toFixed(2);
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const set = a => a.length ? '{' + a.join(', ') + '}' : '∅';
const clock = m => (10 + Math.floor(m / 60)) + ':' + String(m % 60).padStart(2, '0');
const doors = ['东门', '西门'], keys = ['甲', '乙'], places = ['海', '山', '湖'];

function bars({base, last}) {
  const values = [8, 9, 10, last];
  const heights = values.map(v => v - base);
  const actual = last / 8;
  const visual = base === 8 ? null : heights[3] / heights[0];
  return {values, heights, actual, visual, factor: visual === null ? null : visual / actual};
}

// m counts minutes since 10:00. The peak is at 13:12 and 0.15 hour is 9 minutes.
const temp = m => 18 + 10 / (1 + ((m - 192) / 9) ** 2);
function sampling({step, start}) {
  if (!Number.isInteger(step) || step < 1 || !Number.isInteger(start) || start < 0 || start > 360)
    throw new RangeError('采样需要正整数分钟间隔和区间内的起点');
  const times = seq(Math.floor((360 - start) / step) + 1, i => start + step * i);
  const distance = Math.min(...times.map(t => Math.abs(t - 192)));
  const best = times.filter(t => Math.abs(t - 192) === distance);
  const top = temp(best[0]);
  return {times, best, top, miss: 28 - top, distance};
}

function prices({rate, fee, n}) {
  const gap = rate - 90, delta = fee * 100 - 1200;
  const x = gap === 0 ? null : delta / gap;
  const a = 1200 + rate * n, b = fee * 100 + 90 * n;
  const kind = gap === 0 ? (delta ? '平行' : '重合') : x < 0 ? '负解' : '相交';
  return {gap, delta, x, kind, a, b, diff: a - b};
}

function locks({bits}) {
  const rows = doors.map((_, d) => keys.filter((_, k) => bits & (1 << (d * 2 + k))));
  const universal = keys.filter(k => rows.every(row => row.includes(k)));
  return {rows, universal, each: rows.every(r => r.length > 0), one: universal.length > 0};
}

function mapping({a, b, c, mask}) {
  const dest = [a, b, c];
  const chosen = i => Boolean(mask & (1 << i));
  const query = places.filter((_, i) => chosen(i));
  const pre = [1, 2, 3].filter(n => chosen(dest[n - 1]));
  const counts = places.map((_, i) => dest.filter(d => d === i).length);
  const image = query.filter(y => counts[places.indexOf(y)] > 0);
  return {dest, query, pre, counts, image, inverse: counts.every(n => n === 1)};
}

function circle({deg, radius}) {
  const rad = deg * Math.PI / 180;
  const x = Math.abs(deg) % 180 === 90 ? 0 : Math.cos(rad);
  const y = deg % 180 === 0 ? 0 : Math.sin(rad);
  const g = gcd(Math.abs(deg), 180), num = Math.abs(deg) / g;
  const pi = !deg ? '0' : (deg < 0 ? '−' : '') + (num === 1 ? '' : num) + 'π' + (g === 180 ? '' : '/' + 180 / g);
  return {rad, pi, x, y, tan: x === 0 ? null : y / x || 0, arc: radius * Math.abs(rad)};
}

function secant({h}) {
  return {qx: 2 + h, qy: (2 + h) ** 2, dy: 4 * h + h * h, slope: h === 0 ? null : 4 + h};
}

function difference({k}) {
  const h = Number('1e-' + k);
  const right = 1 + h, left = 1 - h;
  const d = (right ** 3 - 1) / h;
  const c = (right ** 3 - left ** 3) / (2 * h);
  // Evaluate the symbolic errors separately to avoid subtracting 3 from 3 + h².
  return {k, h, right, left, d, c, ed: Math.abs(d - 3), ec: Math.abs(c - 3),
    idealD: 3 * h + h * h, idealC: Number('1e-' + 2 * k)};
}

// Hand-drawn coordinate systems share a 540-unit view. All text is outside the data paths.
const blue = '#2453ba', green = '#007563', rust = '#b94612', ink = '#213855', grid = '#d5dfeb';
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const svg = (title, body, height = 288) =>
  `<svg class="plot" viewBox="0 0 540 ${height}" role="img" aria-label="${esc(title)}" xmlns="http://www.w3.org/2000/svg"><title>${esc(title)}</title>${body}</svg>`;
const label = (x, y, t, color = ink, anchor = 'middle', size = 17) =>
  `<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" font-size="${size}">${esc(t)}</text>`;
const line = (x1,y1,x2,y2,color = grid,width = 1,dash='') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash || 'none'}"/>`;
const rect = (x,y,w,h,fill,rx=0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${rx}"/>`;
const dot = (x,y,r,color,fill='white',w=2.5) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${color}" stroke-width="${w}"/>`;
const path = (d,color,width=3,dash='') =>
  `<path d="${d}" stroke="${color}" fill="none" stroke-width="${width}" stroke-linejoin="round" stroke-dasharray="${dash || 'none'}"/>`;
const curve = (points,color,width,dash) => path('M' + points.map(p => p.join(' ')).join('L'),color,width,dash);
const cross = (x,y,r,color) => line(x-r,y-r,x+r,y+r,color,2.6)+line(x-r,y+r,x+r,y-r,color,2.6);
const each = (list, fn) => list.map(fn).join('');
const ticks = (n, max) => seq(n + 1, i => max * i / n);
function axes(xmax,ymax,xt,yt,xf=String,yf=String,left=56) {
  const X = x => left + (512-left) * x / xmax, Y = y => 245 - 219 * y / ymax;
  const body = each(yt,y => line(left,Y(y),512,Y(y),y ? grid : ink) + label(left-10,Y(y)+6,yf(y),ink,'end')) +
    each(xt,x => line(X(x),26,X(x),245,x ? grid : ink) + label(X(x),273,xf(x)));
  return {X,Y,body};
}
const conclusions = (metrics, art, legend, summary, proof, more='') => ({metrics, art, legend, summary, proof, more});
const ratio = n => n === null ? '无定义' : fixed(n) + ' 倍';
function drawBars(s) {
  const {values, heights, actual, visual, factor} = bars(s);
  function panel(left, b, hs, name, color) {
    const bottom = 245, scale = 172 / s.last;
    const y = v => bottom - v * scale;
    const span = s.last - b;
    const levels = span * scale < 53 ? [0,span] : [0, Math.floor(span/2), span];
    return label(left+104,26,name+' · 基线 '+b,color,'middle',19) +
      each(levels,h => line(left,y(h),left+208,y(h), h ? grid : ink,h ? 1.2 : 2) +
        label(left-9,y(h)+6,b+h,ink,'end')) +
      each(hs,(h,i) => {
        const x = left + 26 + i*52;
        return rect(x-16,y(h),32,h*scale,color) + rect(x-15,y(h)-26,30,22,'white') +
          label(x,y(h)-9,h,color,'middle',18)
          + label(x,272,['一','二','三','四'][i]);
      });
  }
  const graph = panel(40,0,values,'甲',blue) + line(272,9,272,277) + panel(311,s.base,heights,'乙',green);
  const text = '图甲柱高 '+values.join('、')+' 格，图乙柱高 '+heights.join('、')+' 格。两图首尾高度差都是 '+(s.last-8)+' 格。';
  const why = visual === null ? '第一周的 8 分钟全被截去，图乙只剩三根正高柱。分母为零，柱高比和放大倍数都无定义。' :
    `图乙首尾各减 ${s.base}，第四根与第一根的高度比是 ${heights[3]}/${heights[0]}。再除以实际比 ${s.last}/8，才得到放大倍数。`;
  return conclusions([['实际比',ratio(actual)],['图乙柱高比',ratio(visual)],['放大倍数',ratio(factor)]],
    svg(text,graph), '横轴为周次，纵轴为分钟。柱顶数字标可见高度，每格 1 分钟。', text, why +
    ' 设基线为 b，0 ≤ b < 8 时，柱高比可写成 1 + ('+s.last+' − 8)/(8 − b)。抬高基线，分母变小，差值却没变。本图各柱等宽，所以面积比也等于柱高比。');
}

function drawSampling(s) {
  const {times,best,top,miss,distance} = sampling(s);
  const {X,Y,body} = axes(360,11,ticks(6,360),[0,2,4,6,8,10],m=>10+m/60,v=>v+18);
  const trace = seq(361,m=>[X(m),Y(temp(m)-18)]);
  const graph = body + line(X(192),Y(10),X(192),Y(0),rust,1.6,'5 5') +
    curve(trace,blue,3.5) + curve(times.map(t=>trace[t]),green,2,'6 4') +
    each(times,t => dot(...trace[t],best.includes(t) ? 6 : 3,green,best.includes(t) ? green : 'white',2)) +
    cross(...trace[192],7,rust);
  const text = `从 ${clock(s.start)} 到 ${clock(times.at(-1))} 共记 ${times.length} 次。最高读数出现在 ${best.map(clock).join(' 和 ')}，距峰顶 ${distance} 分钟。`;
  return conclusions([['模型峰值','28 °C'],['最高读数',fixed(top)+' °C'],['漏掉',fixed(miss)+' °C']],
    svg(text,graph),'横轴为时刻（时），纵轴为气温（°C）。实线是模型，× 标峰顶，圆点是读数，虚折线只连接读数。', text,
    `用离 10 时的分钟数 m 表示时刻，T = 18 + 10 / (1 + ((m − 192)/9)²)，0 ≤ m ≤ 360。平方非负，只有 m = 192 时温度达到 28°C。记录点 m = ${s.start} + ${s.step}k，k 为非负整数。离 192 越近读数越高。保留旧点再加点，最高读数不会降低，也可能原地不动。只有读数而没有模型时，连线不能证明两点之间没有更高的峰。`);
}

function drawPrices(s) {
  const {x, gap, delta, a, b, diff, kind} = prices(s);
  const A = t => 12 + s.rate*t/100, B = t => s.fee + .9*t;
  const max = Math.ceil(Math.max(60, s.n, x > 0 ? 1.15*x : 0)/20)*20;
  const ymax = Math.ceil(Math.max(A(max),B(max))/20)*20;
  const {X,Y,body} = axes(max,ymax,ticks(4,max),ticks(4,ymax));
  const graph = body + line(X(s.n),26,X(s.n),245,ink,2,'3 5') +
    line(X(0),Y(12),X(max),Y(A(max)),blue,4) + line(X(0),Y(s.fee),X(max),Y(B(max)),rust,3,'9 5') +
    (kind === '相交' ? dot(X(x),Y(B(x)),9,ink,'none') : '') +
    dot(X(s.n),Y(a/100),5,blue,blue) + cross(X(s.n),Y(b/100),6,rust);
  const result = d => d === 0 ? '同价' : (d<0?'甲':'乙')+'省 '+money(Math.abs(d))+' 元';
  const g = gcd(delta,Math.abs(gap));
  const point = kind !== '相交' ? kind : (Number.isInteger(x) ? x : '≈ '+fixed(x)) + ' 张';
  const reason = kind === '平行' ? '单价相同，起步费不同，甲始终更便宜。' :
    kind === '重合' ? '起步费和单价都相同，每个非负张数都同价。' :
    kind === '负解' ? '代数解约为 '+fixed(x)+'，在非负范围外。甲从起步到每张都更便宜。' :
    `解得 x = ${Number.isInteger(x) ? x : delta/g+'/'+(gap/g)}，此时费用约 ${fixed(B(x))} 元。` +
    (Number.isInteger(x) ? '这是可以下单的整数。' : '相邻整数分别落在交点两侧，取整无法保留等号。');
  const boundary = kind !== '相交' ? reason : Number.isInteger(x) ?
    x+' 张恰好同价。' : '连续交点在 '+Math.floor(x)+' 和 '+Math.ceil(x)+' 张之间。';
  const text = `印 ${s.n} 张，${result(diff)}。` + boundary;
  const nearby = kind === '相交' ? Math.floor(x) : s.n;
  const ns = [...new Set([nearby-1,nearby,nearby+1,s.n].filter(i=>i>=0))].sort((a,b)=>a-b);
  const table = '<table><caption>按整数分核对订单</caption><thead><tr><th>张数</th><th>甲 / 元</th><th>乙 / 元</th><th>结账</th></tr></thead><tbody>' +
    each(ns,n=>{const p = prices({...s,n});return `<tr${n===s.n?' class="selected"':''}><th scope="row">${n}</th><td>${money(p.a)}</td><td>${money(p.b)}</td><td>${result(p.diff)}</td></tr>`;})+'</tbody></table>';
  return conclusions([['连续交点',point],['甲 · '+s.n+' 张',money(a)+' 元'],['乙 · '+s.n+' 张',money(b)+' 元']],
    svg(text,graph),'横轴为张数，纵轴为元。实线 ● 是甲，虚线 × 是乙。竖线标订单，若有唯一的非负交点，用空圈标出。点挤在一起时，用下表判断同价。', text,
    `甲收 1200 + ${s.rate}x 分，乙收 ${s.fee*100} + 90x 分。同价要求 (${s.rate} − 90)x = ${delta}，只看 x ≥ 0。${reason} 起步费有差距时，正单价差越小，追平所需张数越多。若有阶梯优惠，需分段重算。`,table);
}

function drawLocks(s) {
  const {rows,universal,each: everyDoor,one} = locks(s);
  const reachable = keys.map(k=>doors.filter((_,i)=>rows[i].includes(k)));
  const heads = label(73,30,'逐门选') + label(302,30,'先选钥匙') + label(446,30,'能开的门');
  const y = i => 96 + 118*i;
  const edges = each(rows,(r,i)=>each(keys,(key,j)=>r.includes(key) ? line(118,y(i),257,y(j),i?green:blue,4) : ''));
  const graph = heads + edges + each(doors,(door,i)=>
    rect(28,y(i)-29,90,58,rows[i].length?'#e3edff':'#fce9de',9) +
    label(73,y(i)+7,door,ink,'middle',21) +
    rect(257,y(i)-29,90,58,universal.includes(keys[i])?'#c6f3e5':'#eaf0f6',9) +
    label(302,y(i)+7,keys[i],ink,'middle',21) +
    label(446,y(i)+6,reachable[i].join('、')||'无',ink,'middle',18));
  const text = rows.map((row,i)=>doors[i]+(row.length?'可选'+row.join('或'):'无钥匙可开')).join('，')+'。'+
    (one?'通用钥匙为'+universal.join('、')+'。':keys.map((k,i)=>k+'打不开'+doors.filter(d=>!reachable[i].includes(d)).join('、')).join('，')+'。');
  return conclusions([['∀门 ∃钥匙',everyDoor?'真':'假'],['∃钥匙 ∀门',one?'真':'假'],['通用钥匙',one?universal.join('、'):'无']],
    svg(text,graph),'每条线表示一把钥匙能开一扇门。线的交叉处没有连接。',text,
    '∀ 表示“对每一个”，∃ 表示“至少有一个”。“∀门 ∃钥匙”允许钥匙随门变化，逐行找 1。“∃钥匙 ∀门”必须先挑定一列，再确认整列都是 1。'+
    (one?'有全 1 列，每行都能沿用这一列，所以第二句必然推出第一句。':everyDoor?'每行有 1，却没有全 1 列。当前表就是第一句不能推出第二句的反例。':'至少有一整行是 0。那扇门足以推翻第一句，也挡住了所有可能的通用钥匙。'));
}

function drawMapping(s) {
  const {dest,query,pre,counts,image,inverse} = mapping(s);
  const y = i=>74+83*i;
  const graph = label(63,24,'票集 A')+label(374,24,'陪域 B')+label(481,24,'来源数')+
    each(dest,(d,i)=>{
      const color = pre.includes(i+1)?blue:'#738499';
      const endY = y(d)+(i-1)*13;
      return path(`M104 ${y(i)} C174 ${y(i)} 247 ${endY} 325 ${endY}`,color,pre.includes(i+1)?4:2) +
        path(`M314 ${endY-6} l11 6 -11 6`,color,2.5);
    }) + each(places,(p,i)=>{
      const yes=pre.includes(i+1), check=query.includes(p);
      return rect(22,y(i)-23,82,46,yes?blue:'#eaf0f6',8)+
        label(63,y(i)+7,(yes?'✓ ':'')+'票 '+(i+1),yes?'white':ink,'middle',18)+
        rect(332,y(i)-26,84,52,check?green:'#eaf0f6',8)+
        label(374,y(i)+7,(check?'✓ ':'')+p,check?'white':ink,'middle',19)+label(481,y(i)+7,counts[i],ink,'middle',20);
    });
  const text = dest.map((d,i)=>'票 '+(i+1)+' 去'+places[d]).join('，')+'。'+
    (pre.length?'把查到的票再送出去，到达 '+set(image)+'。':'没有符合条件的票，原像为空集 ∅。');
  return conclusions([['查询 S',set(query)],['原像 f⁻¹(S)',set(pre)],['反函数',inverse?'存在':'不存在']],
    svg(text,graph),'箭头由票指向目的地。右侧 ✓ 表示要查的地方，左侧 ✓ 是找到的全部票。',text,
    '原像 f⁻¹(S) = {x ∈ A | f(x) ∈ S}。逐票检查箭头终点，落入 S 就收下票号。没有票符合时，原像是空集 ∅。'+
    (inverse?'每个目的地恰有一个来源，f 是双射。此时 f⁻¹(海) 是一个票号，f⁻¹({海}) 则是装着这个票号的集合。':
      '要有从 B 回到 A 的反函数，每个目的地必须恰有一个来源。这里'+places.filter((_,i)=>counts[i]!==1).map(p=>p+'有 '+counts[places.indexOf(p)]+' 个').join('，')+'。改变查询集合无法修好映射。')+
    ' 再送出去只能到达 S 中本来就有票的地方，即 S ∩ f(A)。');
}

function drawCircle(s) {
  const {rad,pi,x,y,tan,arc} = circle(s);
  const cx=154, cy=144, r=111, px=cx+r*x, py=cy-r*y;
  const cx2=421, r2=s.radius*16;
  // Split full turns into short arcs. A single SVG arc with identical endpoints vanishes.
  function sweep(a,b,size,color,width) {
    if (!s.deg) return '';
    const n=Math.ceil(Math.abs(s.deg)/90);
    return path(`M${a+size} ${b}`+each(seq(n,i=>rad*(i+1)/n),t=>
      ` A${size} ${size} 0 0 ${s.deg<0?1:0} ${a+size*Math.cos(t)} ${b-size*Math.sin(t)}`),color,width);
  }
  const graph = dot(cx,cy,r,grid,'none',2)+line(28,cy,286,cy,ink,1.5)+line(cx,20,cx,269,ink,1.5)+
    label(155,16,'1')+label(154,285,'−1')+label(1,150,'−1',ink,'start',15)+label(296,150,'1')+
    sweep(cx,cy,r,green,5) + line(cx,cy,px,py,ink,3) +
    line(px,py,cx,py,green,2,'5 4') + line(cx,cy,cx,py,green,5) +
    line(cx,cy,px,cy,blue,5) + line(px,py,px,cy,blue,2,'5 4') +
    dot(cx,cy,3,ink,ink)+dot(px,py,6,ink,'white',3) +
    label(cx2,31,'半径 '+s.radius+' cm') + dot(cx2,cy,r2,grid,'none',2)+
    line(cx2,cy,cx2+r2,cy,ink,1.8,'4 3')+sweep(cx2,cy,r2,rust,5)+
    line(cx2,cy,cx2+r2*x,cy-r2*y,ink,2)+dot(cx2+r2*x,cy-r2*y,4,rust,'white')+
    label(cx2,254,(s.deg===0?'未转动':s.deg>0?'逆时针':'顺时针')+' '+Math.abs(s.deg)+'°',ink,'middle',18);
  const text = `单位圆落点约为 (${fixed(x)}, ${fixed(y)})。`+
    (tan===null?'横坐标为零，正切无定义。':'正切约为 '+fixed(tan)+'。')+'转角约为 '+fixed(rad)+' 弧度。';
  return conclusions([['转角 / 弧度',pi],['横 cos θ · 纵 sin θ','('+fixed(x)+', '+fixed(y)+')'],['轮缘弧长',fixed(arc)+' cm']],
    svg(text,graph),'左图为单位圆，虚线向两轴投影。右图为实物轮，粗弧表示路程。两图分别取尺。',text,
    '从正东出发，逆时针为正。θ = 度数 × π / 180，落点到圆心距离为 1，所以 cos²θ + sin²θ = 1。只在 cos θ ≠ 0 时，tan θ = sin θ / cos θ。单向转动时 s = r|θ|，r > 0，必须用弧度。相差一周的角有相同落点，路程却可能不同。若中途折返，要分段累加弧长。');
}

function drawSecant(s) {
  const {h}=s, {qx,qy,dy,slope}=secant(s);
  const {X,Y,body}=axes(4,16,[0,1,2,3,4],[0,4,8,12,16]);
  const through = (m,color,dash) => {
    const lo = Math.max(0,2-4/m), hi = Math.min(4,2+12/m);
    return line(X(lo),Y(4+m*(lo-2)),X(hi),Y(4+m*(hi-2)),color,3,dash);
  };
  const graph = body + curve(seq(101,i=>[X(i/25),Y((i/25)**2)]),ink,3.5) +
    (h ? line(X(2),Y(4),X(qx),Y(4),green,2.5,'4 3') + line(X(qx),Y(4),X(qx),Y(qy),green,2.5,'4 3') + through(slope,blue,'') : '') +
    through(4,rust,'9 6') + dot(X(2),Y(4),6,ink,'white',3) + (h ? cross(X(qx),Y(qy),6,blue) : '');
  const text = h ? `Q = (${fixed(qx)}, ${fixed(qy,6)})。取相反步长，斜率为 ${fixed(4-h)}，两侧相差 ${fixed(2*Math.abs(h))}。` :
    '两孔重合，只画出由极限确定的切线。单靠一个点无法确定割线。';
  return conclusions([['纵差 Δy',fixed(dy,6)+' cm'],['割线斜率',h?fixed(slope):'无定义'],['与 4 的差距',h?fixed(Math.abs(h)):'无定义']],
    svg(text,graph),'两轴单位都是厘米，刻度比例不同。虚斜线是切线。'+
    (h ? '○ 为 P，× 为 Q，斜实线是割线。'+(Math.abs(h)<.1?'两点很近，标记可能重叠，请核对坐标。':'') : 'P、Q 重合，不画割线。'),text,
    '在 0 ≤ x ≤ 4 上，P = (2, 4)，Q = (2 + h, (2 + h)²)。从 P 到 Q，纵差为 4h + h²，横差为 h。只有 0 < |h| ≤ 2 才能约去 h，得到 4 + h。左右两侧都趋于 4，因此切线是 y = 4x − 4。直接代 h = 0 会得到 0/0。放大纵轴会改变画面中的角度，坐标差算出的斜率不变。');
}

const scientific = n => n===0 ? '0' : n>=0.001 ? fixed(n,6) : n.toExponential(3).replace('e-','e−');
const diffRows = seq(17,i=>difference({k:i+1}));
function drawDifference(s) {
  const {k,ref}=s, row=diffRows[k-1];
  const X = k => 65+28*(k-1), Y = v => 25 + 6*(1-Math.log10(v));
  const exponent = p=>String(p).split('').map(d=>d==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).join('');
  const power = p=>'10'+exponent(p);
  const guide = ref ? 'idealC':'idealD';
  const graph = rect(X(k)-11,18,22,224,'#dfedff') +
    each([0,-5,-10,-15,-20,-25,-30,-34],p=>line(65,Y(10**p),513,Y(10**p)) +label(52,Y(10**p)+6,power(p),ink,'end'))+
    each([1,3,5,7,9,11,13,15,17],i=>label(X(i),274,i)) +
    path(`M${X(k)-6} 6 l6 7 6 -7`,blue,3) +
    curve(diffRows.map(d=>[X(d.k),Y(d[guide])]),green,3,'7 4')+
    each(diffRows,d=>dot(X(d.k),d.ed?Y(d.ed):248,5,blue,'none',2.5)+cross(X(d.k),d.ec?Y(d.ec):248,4.5,rust))+
    (diffRows.some(d=>!d.ed||!d.ec)?label(50,254,'零',ink,'end'):'');
  const text = `k = ${k}，前向商约 ${fixed(row.d,12)}，中心商约 ${fixed(row.c,12)} 米/秒。机器存下的 1 + h ${row.right===1?'等于':'大于'} 1，1 − h ${row.left===1?'等于':'小于'} 1。`;
  const best = key=>diffRows.reduce((a,b)=>a[key]<=b[key]?a:b).k;
  return conclusions([['前向绝对误差',scientific(row.ed)],['中心绝对误差',scientific(row.ec)],['精确式 · '+(ref?'中心':'前向'),ref?power(-2*k):scientific(row.idealD)]],
    svg(text,graph),'横轴为 k，底色和箭头标当前列。纵轴为绝对误差（米/秒），按十的幂分格。○ 浮点前向，× 浮点中心，虚线为'+(ref?'中心':'前向')+'精确公式的误差。',text,
    '在 t = 1 秒，真速度为 3 米/秒。展开 (1 ± h)³，前向商 [s(1+h) − s(1)]/h = 3 + 3h + h²，中心商 [s(1+h) − s(1−h)]/(2h) = 3 + h²。精确模型中后者消去一次项。机器先舍入时刻和读数，微小差值再除以很小的步长，误差可能被放大。若每次读数误差至多 q，单看读数，前向和中心最多分别多出 2q/h 和 q/h。'+
    ` 本次 17 个步长中，前向和中心首次取得最小浮点误差的 k 分别为 ${best('ed')} 和 ${best('ec')}。计算环境和函数改变时要重新比较。`,
    '<details><summary>查看全部 17 次计算</summary><table><caption>绝对误差（米/秒）和存成 1 的时刻</caption><thead><tr><th>k</th><th>前向</th><th>中心</th><th>重合</th></tr></thead><tbody>'+
    each(diffRows,d=>`<tr${d.k===k?' class="selected"':''}><th scope="row">${d.k}</th><td>${scientific(d.ed)}</td><td>${scientific(d.ec)}</td><td>${(d.left===1?'左':'')+(d.right===1?'右':'')||'无'}</td></tr>`)+
    '</tbody></table></details>');
}

const range = (key,name,min,max,step,format=String) => ({key,name,min,max,step,format});
const choice = (key,name,options) => ({key,name,options});
const labs = [
  {
    id:'00.03.01', draw:drawBars, initial:{base:6,last:14}, title:'截断柱基线与失真',
    question:'等候时间从 8 分钟变成 14 分钟，能把第四根柱画成第一根的四倍高吗？',
    setup:'四周平均等候 8、9、10、14 分钟。先只移动图乙的底线，再试着改第四周的数据。',
    figure:'四周等候时间', icon:'M4 24V15H8V24ZM13 24V10H17V24ZM22 24V4H26V24Z',
    controls:[range('base','图乙基线',0,8,1,v=>v+' 分钟'),range('last','第四周等候',10,18,1,v=>v+' 分钟')],
    cases:[['从零起画',{base:0}],['只剩一格',{base:7}],['第一柱消失',{base:8}]],
    prompt:'同样少画几格，为什么第四根与第一根的高度差没变，比值却会变？',
    try:'两根等宽柱顶标着 100 和 105，后者恰好是前者的两倍高。基线在哪里？',
    answer:'设基线为 b。由 105 − b = 2(100 − b) 得 b = 95。数值只多了 5%，两根可见的柱子却分别高 5 格和 10 格。'
  },
  {
    id:'00.03.02', draw:drawSampling, initial:{step:15,start:0}, title:'采样会漏掉峰顶吗？',
    question:'把每小时一次改成每半小时一次，最高读数一定会升高吗？',
    setup:'温室模型在 10 至 16 时之间只于 13 时 12 分达到 28°C。记录仪读数准确。试着把启动时刻推迟几分钟。',
    figure:'气温曲线与记录点', icon:'M2 23C11 23 10 4 15 4S18 23 28 23M4 20V25M11 9V14M21 14V19',
    controls:[range('step','记录间隔',6,60,1,v=>v+' 分钟'),range('start','首次记录',0,30,1,clock)],
    cases:[['整点',{start:0,step:60}],['加记半点',{start:0,step:30}],['每 6 分钟',{start:0,step:6}],['每 15 分钟，推迟 3 分钟启动',{start:3,step:15}]],
    prompt:'从整点到加记半点，哪一次读数离峰顶最近？把记录点连起来，会遗漏什么？',
    try:'从 10 时起每 12 分钟记录一次。把间隔缩为 10 分钟，最高读数会怎样？',
    answer:'峰顶离 10 时有 192 分钟。192 是 12 的倍数，却不是 10 的倍数。新网格丢了旧点，最近的 13 时 10 分也只读到约 27.529°C。'
  },
  {
    id:'00.03.03',draw:drawPrices,initial:{rate:120,fee:20,n:26},title:'费用交点与可买的张数',
    question:'两条报价线在 26 和 27 张之间相交，印 27 张就能同价吗？',
    setup:'甲收 12 元制版费再按张计价，乙每张 0.90 元另收制版费。先加印一张，再把甲的单价降一角。',
    figure:'打印费用与订单',icon:'M3 4V25H28M4 22L25 4M4 14L27 10',
    controls:[range('rate','甲每张',80,130,5,v=>money(v)+' 元'),range('fee','乙制版费',12,22,1,v=>v+' 元'),range('n','实际订单',0,200,1,v=>v+' 张')],
    cases:[['印 27 张',{n:27}],['40 张同价',{rate:110,fee:20,n:40}],['平行',{rate:90,fee:20}],['负解',{rate:80,fee:20}],['重合',{rate:90,fee:12}]],
    prompt:'从 1.20 元降到 1.10 元，再降到 1.00 元。为什么交点两次右移的距离不同？',
    try:'乙把制版费涨到 22 元，甲每张收 1.20 元。印多少张时乙第一次更省？',
    answer:'乙起步多收 10 元，每张少收 0.30 元。要让 0.30n > 10，最少印 34 张。33 张时甲省 0.10 元，34 张时乙省 0.20 元。'
  },
  {
    id:'01.03.04',draw:drawLocks,initial:{bits:9},title:'换序之后，还能开门吗？',
    question:'每扇门都配了钥匙，管理员能事先只拿一把出门吗？',
    setup:'东、西两门和甲、乙两把钥匙固定不变。点矩阵中的格子改动配对，1 表示能开，0 表示打不开。',
    figure:'门与钥匙的对应关系',icon:'M4 4H12V12H4ZM18 4H26V12H18ZM4 18H12V26H4ZM18 18H26V26H18ZM6 8H10M20 22H24',
    controls:[{key:'bits'}], cases:[['乙也开东门',{bits:11}],['西门无钥匙',{bits:3}],['都能开',{bits:15}]],
    prompt:'各找一个证据，说明怎样推翻“每门有钥匙”和“存在通用钥匙”。两种证据有什么区别？',
    try:'有两名译员，甲只会英文，乙只会法文。订单只用其中一种语言。要保证预先派一个人就够，最少需要增添几项能力？',
    answer:'让甲学会法文或让乙学会英文，一项就够。原来每行都有 1，但任一列都缺一个 1，所以不加能力无法兑现。'
  },
  {
    id:'01.04.04',draw:drawMapping,initial:{a:0,b:1,c:0,mask:5},title:'映射与原像',
    question:'海边有两张票，湖边一张也没有。还能完整查回去海或湖的票吗？',
    setup:'每张票只有一个目的地。先勾选要查的目的地组成集合 S，再改签一张票，观察原像与反函数。',
    figure:'沿着箭头反查车票',icon:'M4 6H25L21 2M4 15H25L21 11M4 24L25 6M4 4V8M4 13V17M4 22V26',
    controls:[{key:'mask'},...['a','b','c'].map((key,i)=>choice(key,'票 '+(i+1),places))],
    cases:[['恢复原票，只查湖',{a:0,b:1,c:0,mask:4}],['一地一票',{a:0,b:1,c:2}],['全去海',{a:0,b:0,c:0}]],
    prompt:'查到的票再按原映射送出去，什么时候能到齐 S 中的每个地方？只改 S 能让反函数出现吗？',
    try:'把整数 x 记成 |x|，所有非负整数都可以作为记录。查记录集合 {0, 2} 会找回哪些整数？',
    answer:'原像为 {−2, 0, 2}。零只出现一次。若把输入限制为所有非正整数，每个非负记录就都有唯一来源。'
  },
  {
    id:'02.03',draw:drawCircle,initial:{deg:120,radius:2},title:'单位圆、三角函数与弧度',
    question:'从正东转到左上方，顺时针和逆时针能走到同一点吗？路程呢？',
    setup:'左图固定半径为 1，右图是一只轮子。两图总是转过同一个角。先比较 120° 和 −240°，再改变轮子半径。',
    figure:'落点与轮缘路程',icon:'M2 15H28M15 2V28M25 15A10 10 0 1 1 5 15A10 10 0 1 1 25 15M15 15L9 7',
    controls:[range('deg','转角',-360,360,1,v=>fixed(v)+'°'),range('radius','轮子半径',1,5,1,v=>v+' cm')],
    cases:[['−240°',{deg:-240}],['90°',{deg:90}],['半圈',{deg:180}],['一整圈',{deg:360}]],
    prompt:'哪一个坐标决定正切有没有定义？半径从 2 厘米换到 5 厘米时，哪些量会变化？',
    try:'从正东先转 90° 再反转 90°，轮子半径 2 厘米。标记回到起点，路程也是零吗？',
    answer:'净转角为零。每段路程都是 2 × π/2 = π 厘米，合计 2π 厘米。只看落点无法恢复走过的路径。'
  },
  {
    id:'03.01.02',draw:drawSecant,initial:{h:1},title:'从割线到切线',
    question:'两个孔越来越近，高度差趋于零，连线的斜率也会趋于零吗？',
    setup:'木板边缘是 y = x²，固定孔 P 在 (2, 4)。动孔 Q 的横坐标为 2 + h。让它从左右两侧靠近 P。',
    figure:'两孔连线的方向',icon:'M3 24Q22 25 26 3M2 27L27 8M8 28L24 1',
    controls:[range('h','水平步长 h',-2,2,.001,v=>fixed(v)+' cm')],
    cases:[['左侧 −1',{h:-1}],['−0.125',{h:-.125}],['+0.125',{h:.125}],['+0.005',{h:.005}],['两孔重合',{h:0}]],
    prompt:'把 h 换成相反数，斜率偏离 4 的大小和方向怎样变？如果直接让两孔重合，计算会卡在哪一步？',
    try:'把固定孔移到 (1, 1)。怎样放置动孔，能使割线斜率与极限值相差严格小于 0.05？',
    answer:'非零步长下斜率为 2 + h，所以 0 < |h| < 0.05。动孔横坐标在 0.95 和 1.05 之间，需排除 1，两个端点也不取。'
  },
  {
    id:'03.06',draw:drawDifference,initial:{k:8,ref:1},title:'步长与差分误差',
    question:'把步长再缩小十倍，算出来的速度一定更准吗？',
    setup:'位置 s(t) = t³ 米，0 ≤ t ≤ 2 秒。用相邻位置估计第 1 秒的速度，与真值 3 米/秒比较。k 每加 1，步长缩为十分之一。',
    figure:'误差随步长的变化',icon:'M3 3V26H28M4 6L10 17L15 21L22 14L27 4M4 11L25 25',
    controls:[range('k','步长 h',1,17,1,v=>'10⁻'+String(v).split('').map(d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).join('')+' 秒'),choice('ref','精确参照',['前向','中心'])],
    cases:[['k = 1',{k:1}],['k = 16',{k:16}],['k = 17',{k:17}]],
    prompt:'对照最后两步，哪个时刻先与 1 重合？为什么精确公式的误差仍在下降，机器结果却会归零？',
    try:'若每次位置读数的误差至多 0.0001 米，把前向步长从 0.01 秒缩到 0.0001 秒，总误差上界会怎样？',
    answer:'忽略后续运算舍入，用 3h + h² + 2q/h。前者为 0.0501 米/秒，后者为 2.00030001 米/秒。上界变大，并不保证每次实际误差都变大。'
  }
];

function mount() {
  const byId = id => document.getElementById(id);
  const work = byId('work'), list = byId('list'), menu = byId('menu');
  const links = [...list.querySelectorAll('a')];
  document.querySelector('.skip').addEventListener('click',e=>{
    e.preventDefault();
    work.focus();
    work.scrollIntoView();
  });
  const sessions = labs.map(lab=>({
    params:{...lab.initial}, note:'',
    lessons:[...byId(lab.id).querySelectorAll('a')].map(a=>a.outerHTML).join(' ')
  }));
  const aliases = {'02.03.02':'02.03','02.03.03':'02.03','03.06.04':'03.06'};
  let index, lab, session;
  const findLab = () => {
    const hash=location.hash.slice(1);
    const target=Object.hasOwn(aliases,hash) ? aliases[hash] : hash;
    return Math.max(0,labs.findIndex(item=>item.id===target));
  };
  links.forEach((a,i)=>{
    a.innerHTML = `<svg viewBox="0 0 30 30" aria-hidden="true"><path d="${labs[i].icon}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${a.textContent}</span>`;
    a.addEventListener('click',()=>{
      if (i===index) {
        menu.setAttribute('aria-expanded','false');
        byId('heading').focus({preventScroll:true});
        window.scrollTo(0,0);
      }
    });
  });
  menu.hidden=false;
  menu.addEventListener('click',()=>menu.setAttribute('aria-expanded',String(menu.getAttribute('aria-expanded')!=='true')));
  list.parentElement.addEventListener('keydown',e=>{
    if(e.key==='Escape' && menu.getAttribute('aria-expanded')==='true'){
      menu.setAttribute('aria-expanded','false');
      menu.focus();
    }
  });

  function control(c) {
    if(c.key==='bits') return `<table class="matrix"><caption>开门矩阵 · 点按切换</caption>
      <thead><tr><th>门</th><th>甲</th><th>乙</th></tr></thead><tbody>${each(doors,(d,i)=>
        `<tr><th scope="row">${d}</th>${each(keys,(k,j)=>`<td><button data-bit="${2*i+j}" aria-label="${k}能打开${d}"></button></td>`)}</tr>`)}</tbody></table>`;
    if(c.key==='mask') return `<fieldset><legend>查询集合 S</legend>${each(places,(p,i)=>
      `<label><input type="checkbox" data-place="${i}"> ${p}</label>`)}</fieldset>`;
    if (c.options) return `<label class="choice">${c.name}<select id="${c.key}" data-param="${c.key}">
      ${each(c.options,(name,i)=>`<option value="${i}">${name}</option>`)}</select></label>`;
    return `<div class="slider"><div><label for="${c.key}">${c.name}</label><strong aria-hidden="true" id="v-${c.key}"></strong></div>
      <input type="range" id="${c.key}" data-param="${c.key}" min="${c.min}" max="${c.max}" step="${c.step}"></div>`;
  }
  function refresh() {
    const s=session.params;
    for(const c of lab.controls) {
      if(c.key==='bits') {
        work.querySelectorAll('[data-bit]').forEach(button=>{
          const on=Boolean(s.bits & (1<<button.dataset.bit));
          button.setAttribute('aria-pressed',String(on));
          button.textContent=on?'1':'0';
        });
      } else if(c.key==='mask') {
        work.querySelectorAll('[data-place]').forEach(input=>input.checked=Boolean(s.mask & (1<<input.dataset.place)));
      } else {
        const input=byId(c.key);
        if(+input.value!==s[c.key]) input.value=s[c.key];
        if(c.format) {
          const value=c.format(s[c.key]);
          byId('v-'+c.key).textContent=value;
          input.setAttribute('aria-valuetext',c.key==='k'?'k 等于 '+s.k+'，'+value:value);
        }
      }
    }
    const {metrics,art,legend,summary,proof,more}=lab.draw(s);
    byId('graph').innerHTML=art;
    byId('legend').textContent=legend;
    byId('values').innerHTML=each(metrics,([name,value])=>`<div><dt>${name}</dt><dd>${value}</dd></div>`);
    byId('description').textContent=summary;
    byId('proof').textContent=proof;
    const extra = byId('more'), expanded = extra.querySelector('details[open]');
    extra.innerHTML=more;
    if(expanded) extra.querySelector('details').open=true;
  }
  function show(focus) {
    index=findLab();
    lab=labs[index];
    session=sessions[index];
    document.title=lab.title+' · 数学实验室 · 动手学数学';
    links.forEach((a,i)=>i===index?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
    const ordinal=String(index+1).padStart(2,'0');
    menu.textContent='实验 '+ordinal+' / 08　切换实验';
    menu.setAttribute('aria-expanded','false');
    const stepLink=(i,label)=>`<a href="#${labs[i].id}">${label} · ${links[i].textContent}</a>`;
    work.innerHTML=`
      <div class="heading"><h1 id="heading" tabindex="-1">${lab.title}</h1>
        <div class="course">原课 ${session.lessons}</div>
      </div>
      <p class="guess"><b>先猜一猜</b>${lab.question}</p>
      <p class="setup">${lab.setup}</p>
      <div class="bench">
        <div class="drawing">
          <div class="row"><h2>${lab.figure}</h2><button id="zoom" aria-pressed="false" aria-controls="graph">放大图形</button></div>
          <div id="graph" role="region" aria-label="数学图形，放大后可横向滚动" aria-describedby="legend" tabindex="0"></div>
          <p id="legend"></p>
        </div>
        <section id="controls" aria-label="实验参数">
          <div class="row"><h2>调参数</h2><button id="reset" aria-label="重置本实验参数">↺ 重置</button></div>
          ${each(lab.controls,control)}
          <div class="presets"><h3>换个条件试试</h3>${each(lab.cases,([name],i)=>`<button data-case="${i}">${name}</button>`)}</div>
        </section>
        <div class="readout" role="status" aria-atomic="true"><dl id="values"></dl><p id="description"></p></div>
      </div>
      <div id="more"></div>
      <section class="reflect">
        <h2>说说你的判断</h2>
        <p>${lab.prompt}</p>
        <details><summary>记下预测和解释</summary>
          <label for="note">可以写下两组参数、结果和理由。切换实验时保留，刷新或关闭页面后清空。</label>
          <textarea rows="3" id="note" autocomplete="off"></textarea>
        </details>
        <details class="reason"><summary>对照推理</summary><p id="proof"></p></details>
        <h2>换一道题</h2><p>${lab.try}</p>
        <details><summary>核对答案</summary><p>${lab.answer}</p></details>
      </section>
      <nav class="steps" aria-label="相邻实验">${index?stepLink(index-1,'上一实验'):'<span></span>'}
        ${index<labs.length-1?stepLink(index+1,'下一实验'):stepLink(0,'回到开头')}</nav>`;
    byId('note').value=session.note;
    refresh();
    if(focus) {
      byId('heading').focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  }
  work.addEventListener('input',e=>{
    const {param,place}=e.target.dataset;
    if(e.target.id==='note') session.note=e.target.value;
    else if(param || place!==undefined) {
      if(param) session.params[param]=Number(e.target.value);
      else if(e.target.checked) session.params.mask |= 1 << place;
      else session.params.mask &= ~(1 << place);
      refresh();
    }
  });
  work.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b) return;
    if(b.id==='zoom') {
      const on=byId('graph').classList.toggle('large');
      b.setAttribute('aria-pressed',String(on));
      b.textContent=on?'还原图形':'放大图形';
    } else if(b.id==='reset') {
      session.params={...lab.initial};
      refresh();
    } else if(b.dataset.bit!==undefined) {
      session.params.bits ^= 1 << b.dataset.bit;
      refresh();
    } else if(b.dataset.case!==undefined) {
      Object.assign(session.params,lab.cases[b.dataset.case][1]);
      refresh();
    }
  });
  window.addEventListener('hashchange',()=>{
    show(true);
  });
  show(false);
}

if(typeof module!=='undefined' && module.exports)
  module.exports={bars, sampling, prices, locks, mapping, circle, secant, difference, labs};
if(typeof document!=='undefined') mount();
