import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import api from './lab.js';
const {labs,views,det,proj,lsq,eigen,svd,trend} = api;
const close = (x,y) => assert.ok(Math.abs(x-y) <= 1e-8, x+' ≠ '+y);
const file = name => readFileSync(new URL(name,import.meta.url),'utf8');
const source=file('lab.js'), html=file('index.html');
const paths=JSON.parse(source.match(/const notebookPaths = (\{[^;]+\});/)[1]);
assert.equal(labs.length,6);
let samples=0, courses=0;
for(const lab of labs){
  assert.ok(html.includes('id="'+lab.id+'"') && html.includes('href="#'+lab.id+'"'));
  for(const id of lab.lessons){
    const nb=JSON.parse(file(paths[id]));
    assert.equal(nb.metadata.d2m_id,id);
    assert.ok(nb.cells.at(-1).source.join('').includes('labs/geometry/index.html#'+lab.id));
    courses++;
  }
  const variants=[lab.initial,...lab.cases.map(([,s])=>({...lab.initial,...s}))];
  for(const c of lab.controls) for(const key of c.keys||[c.key])
    for(const x of c.options||c.check?[0,1]:[c.min,0,c.max]) variants.push({...lab.initial,[key]:x});
  for(const state of variants){
    for(const [key,v] of Object.entries(state)){
      const c=lab.controls.find(c=>c.key===key||c.keys?.includes(key));
      assert.ok(c && (c.check||c.options||(v>=c.min&&v<=c.max)), lab.id+' '+key);
    }
    for(const reveal of [false,true]){
      const view=lab.draw(state,reveal);
      assert.doesNotMatch(JSON.stringify(view),/undefined|Infinity|NaN/);
      assert.ok(view.art.includes('<svg') && view.summary && view.proof && view.legend);
      samples++;
    }
  }
}
const first=labs[0].initial,flat={...first,b1:6,b2:2};
assert.deepEqual(views(first).sol,[1.8,1.6]);
assert.equal(views(flat).kind,'无解');
assert.equal(views({...flat,t1:6,t2:2}).kind,'无穷多解');
assert.equal(det({a:2,b:2,c:1,d:-1}).D,-4);
for(const k of [-2,1,2]){
  const m=proj({...labs[2].initial,a1:2*k,a2:k});
  close(m.t,2/k); close(m.p[0],4); close(m.p[1],2);
  close(m.Jmin,5); close(m.J(1)-m.Jmin,m.aa*(1-m.t)**2);
}
assert.equal(proj({...labs[2].initial,a1:0,a2:0}).ok,false);
for(const design of [0,1]){
  const m=lsq({...labs[3].initial,design});
  close(m.rb.reduce((r,x)=>r+x,0),0);
  close(m.rb.reduce((r,x,i)=>r+x*m.T[i],0),0);
  if(!design){close(m.cs,3);close(m.ds,2.5);close(m.Jmin,1.5);}
}
assert.deepEqual(eigen(labs[4].initial).l,[3,1]);
assert.equal(eigen({...labs[4].initial,x:0,y:0}).rho[0],null);
assert.match(trend(eigen({m11:1,m12:0,m21:0,m22:-1,x:1,y:0})),/起点就在特征线/);
assert.match(trend(eigen({m11:0,m12:1,m21:0,m22:0,x:0,y:1})),/零向量/);
let matrices=0;
const values=[-2,-1,-.2,0,.1,1,2];
for(const m11 of values) for(const m12 of values) for(const m21 of values) for(const m22 of values){
  const m=svd({m11,m12,m21,m22});
  close(m.s[0]*m.s[1],Math.abs(m11*m22-m12*m21));
  assert.ok(m.s[0]>=m.s[1]-1e-12);
  for(let i=0;i<2;i++)for(let j=0;j<2;j++)
    close(m.A[i][j],m.s.reduce((a,s,k)=>a+s*m.u[k][i]*m.v[k][j],0));
  matrices++;
}
console.log('通过',labs.length,'个矩阵实验，',courses,'节双向链接，',samples,'组图文，',matrices,'个矩阵的分解重构。');
