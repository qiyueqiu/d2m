// Run with Node, directly against the same functions used by the offline page.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import models from './labs.js';

const {bars, sampling, prices, locks, mapping, circle, secant, difference, labs} = models;
const init = labs.map(lab=>lab.initial);
const close = (a,b,eps=1e-12) => assert.ok(Math.abs(a-b) <= eps, `${a} ≠ ${b}`);
assert.equal(labs.length,8);
assert.deepEqual(bars(init[0]),{
  values:[8,9,10,14], heights:[2,3,4,8], actual:1.75, visual:4, factor:16/7
});
for(let last=10;last<=18;last++) {
  let prev=0;
  for(let base=0;base<=8;base++) {
    const {heights,actual,visual,factor}=bars({base,last});
    assert.equal(heights[3]-heights[0],last-8);
    if(base===8) {
      assert.equal(visual,null);
      assert.equal(factor,null);
    } else {
      if(!base) assert.equal(visual,actual);
      assert.ok(visual>prev);
      close(visual,1+(last-8)/(8-base));
      prev=visual;
    }
  }
}

const sample=(step,start=0)=>sampling({start,step});
assert.equal(sampling(init[1]).top,27);
assert.equal(sample(60).top,21.6);
assert.equal(sample(30).top,21.6);
assert.equal(sample(6).miss,0);
assert.equal(sample(15,3).times.at(-1),348);
assert.deepEqual(sample(15,3).best,[198]);
close(sample(15,3).top,18+90/13);
assert.deepEqual(sample(6,3).best,[189,195]);
assert.throws(()=>sample(0),RangeError);
for(let step=6;step<=60;step++) for(let start=0;start<=30;start++) {
  const {times,best,top,miss}=sample(step,start);
  assert.equal(times[0],start);
  assert.ok(times.at(-1)<=360 && times.at(-1)+step>360);
  assert.deepEqual(best,times.filter(t=>Math.abs(t-192)===Math.min(...times.map(m=>Math.abs(m-192)))));
  assert.equal(miss===0,times.includes(192));
  close(top,Math.max(...times.map(t=>18+810/(81+(t-192)**2))));
}

const price=(rate,n,fee=20)=>prices({rate,n,fee});
assert.deepEqual(prices(init[2]),{gap:30,delta:800,x:80/3,kind:'相交',a:4320,b:4340,diff:-20});
assert.equal(price(120,27).diff,10);
assert.equal(price(110,40).diff,0);
assert.equal(price(105,53).x,160/3);
assert.equal(price(90,13).kind,'平行');
assert.equal(price(90,13,12).kind,'重合');
assert.equal(price(80,0).x,-80);
assert.equal(price(80,0,12).kind,'相交');
assert.equal(price(120,34,22).diff,20);
for(let rate=80;rate<=130;rate+=5) for(let fee=12;fee<=22;fee++) {
  const {x,kind}=price(rate,0,fee);
  if(kind==='相交') {
    assert.ok(x>=0 && x<=200);
    close(12+rate*x/100,fee+0.9*x);
  }
  for(let n=0;n<=200;n++) {
    const {diff}=price(rate,n,fee);
    assert.equal(diff===0,kind==='重合'||x===n);
    assert.equal(diff,1200-100*fee+n*(rate-90));
  }
}

assert.deepEqual(locks(init[3]),{rows:[['甲'],['乙']],universal:[],each:true,one:false});
assert.deepEqual(locks({bits:11}).universal,['乙']);
let exceptions=0;
for(let bits=0;bits<16;bits++) {
  const result=locks({bits});
  assert.equal(result.each,!!(bits&3)&&!!(bits&12));
  assert.equal(result.one,(bits&5)===5||(bits&10)===10);
  assert.ok(!result.one||result.each);
  if(result.each&&!result.one) exceptions++;
}
assert.equal(exceptions,2);
const tickets=mapping(init[4]);
assert.deepEqual(tickets.pre,[1,3]);
assert.deepEqual(tickets.image,['海']);
assert.deepEqual(mapping({...init[4],mask:4}).pre,[]);
for(let a=0;a<3;a++) for(let b=0;b<3;b++) for(let c=0;c<3;c++) for(let mask=0;mask<8;mask++){
  const {pre,image,query,inverse,counts}=mapping({a,b,c,mask});
  const dest=[a,b,c].map(i=>'海山湖'[i]);
  assert.equal(inverse,new Set(dest).size===3);
  assert.equal(counts.reduce((x,y)=>x+y),3);
  assert.deepEqual(image,query.filter(p=>dest.includes(p)));
  assert.deepEqual(pre,[1,2,3].filter(n=>query.includes(dest[n-1])));
  if(inverse) assert.deepEqual(query,image);
}

const angle=circle(init[5]);
assert.equal(angle.pi,'2π/3');
close(angle.x,-0.5);
close(angle.y,Math.sqrt(3)/2);
close(angle.tan,-Math.sqrt(3));
close(angle.arc,4*Math.PI/3);
close(circle({deg:-240,radius:2}).arc,2*angle.arc);
for(let deg=-360;deg<=360;deg++) {
  const {x,y,tan,arc}=circle({deg,radius:5});
  close(x*x+y*y,1);
  close(arc,Math.abs(deg)*Math.PI/36);
  if(Math.abs(deg)%180===90) assert.equal(tan,null);
  else close(tan,Math.tan(deg*Math.PI/180));
}
assert.equal(secant(init[6]).slope,5);
assert.equal(secant({h:0}).slope,null);
for(let i=1;i<=2000;i++) {
  const h=i/1000;
  const left=secant({h:-h}), right=secant({h});
  close(right.slope-left.slope,2*h);
  close(right.slope+left.slope,8);
  close(right.slope*h,right.qy-4);
  close(-left.slope*h,left.qy-4);
  assert.ok(left.qx>=0 && right.qx<=4);
}

assert.equal(init[7].k,8);
const eighth=difference(init[7]);
close(eighth.ed,3.972e-9,1e-11);
close(eighth.ec,7.13e-9,1e-11);
close(difference({k:1}).ed,.31);
close(difference({k:1}).ec,.01);
for(let k=1;k<=17;k++) {
  const row=difference({k});
  const n=10n**BigInt(k);
  // Expand both quotients independently with common denominator n².
  const front=(n+1n)**3n-n**3n-3n*n*n;
  const center=((n+1n)**3n-(n-1n)**3n)/2n-3n*n*n;
  close(row.idealD*Number(n*n)/Number(front),1);
  close(row.idealC*Number(n*n)/Number(center),1);
  assert.equal(row.right===1,k>=16);
  assert.equal(row.left===1,k===17);
}
assert.equal(difference({k:16}).d,0);
close(difference({k:16}).ec,1.3346654630622652);
assert.equal(difference({k:17}).ed,3);
assert.equal(difference({k:17}).ec,3);
assert.equal(difference({k:17}).idealC,1e-34);

const file=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const html=file('index.html'), readme=file('README.md');
assert.doesNotMatch(html,/(?:href|src)="(?:https?:|\/\/)/i);
assert.doesNotMatch(file('style.css'),/@import|url\s*\(|animation\s*:/i);
const ids = Array.from(html.matchAll(/ id="([^"]+)"/g), m=>m[1]);
assert.equal(ids.length,new Set(ids).size);
const lessons=Array.from(html.matchAll(/href="(\.\.\/lessons\/[^"]+\.ipynb)"/g), m=>m[1]);
assert.equal(new Set(lessons).size,9);
for(const path of lessons) {
  const notebook=JSON.parse(file(path));
  const id=notebook.metadata.d2m_id;
  assert.ok(notebook.cells.length);
  assert.ok(ids.includes(id));
  assert.ok(readme.includes(']('+path+')') && readme.includes('](index.html#'+id+')'));
  const reverse='../../../labs/index.html#'+id;
  assert.ok(readme.includes(reverse));
  assert.equal(new URL(reverse,new URL(path,import.meta.url)).href,new URL('index.html#'+id,import.meta.url).href);
}
for(const [,path] of html.matchAll(/(?:href|src)="([^"#]+)"/g)) assert.ok(file(path).length);
let samples=0;
for(const lab of labs) {
  assert.ok(html.includes('href="#'+lab.id+'"') && ids.includes(lab.id));
  const variants=[lab.initial,...lab.cases.map(([,params])=>({...lab.initial,...params}))];
  for(const control of lab.controls) {
    const {key,min,max}=control;
    const values=key==='bits'?16:key==='mask'?8:control.options?.length;
    for(const v of values ? Array.from({length:values},(_,i)=>i) : [min,max])
      variants.push({...lab.initial,[key]:v});
  }
  for(const params of variants) {
    const view=lab.draw(params);
    assert.equal(view.metrics.length,3);
    assert.match(view.art,/^<svg .*role="img".*<title>.+<\/title>.+<\/svg>$/);
    assert.doesNotMatch(JSON.stringify(view),/NaN|Infinity|undefined/);
    assert.ok(view.proof && view.summary && view.legend && lab.prompt && lab.answer);
    samples++;
  }
}
console.log(`通过 8 个模型的默认值和边界检查、${samples} 组图文输出、9 节原课与实验地址检查。`);
