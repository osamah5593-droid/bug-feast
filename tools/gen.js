// Builds levels.json from tools/arts.js.
// Each level: draw its picture, then tune the box order and box sizes until a
// simulated player wins about as often as that level's target rate.
//   node tools/gen.js            (needs Playwright + Chromium)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const arts = fs.readFileSync(path.join(__dirname, 'arts.js'), 'utf8');

// Target win rate: 99% for 1-20, then 5 points lower every 5 levels, down to 20%.
const target = lv => (lv <= 20 ? 0.99 : Math.max(0.2, 0.95 - 0.05 * Math.floor((lv - 21) / 5)));
const sizeOf = lv => Math.round(24 + (lv - 1) * 0.4);

const browserCode = `
${arts}
function dsl(c,S,st){
 const u=v=>v*S,fill=i=>{c.fillStyle=PAL[i]};
 return{
  bg:i=>{st.bg=i;fill(i);c.fillRect(0,0,S,S)},
  rect:(x,y,w,h,i,r=0)=>{fill(i);c.beginPath();if(r&&c.roundRect)c.roundRect(u(x),u(y),u(w),u(h),u(r));else c.rect(u(x),u(y),u(w),u(h));c.fill()},
  circ:(x,y,r,i)=>{fill(i);c.beginPath();c.arc(u(x),u(y),Math.max(u(r),2),0,7);c.fill()},
  ell:(x,y,rx,ry,i,a=0)=>{fill(i);c.beginPath();c.ellipse(u(x),u(y),Math.max(u(rx),1),Math.max(u(ry),1),a,0,7);c.fill()},
  poly:(p,i)=>{fill(i);c.beginPath();for(let j=0;j<p.length;j+=2)c[j?'lineTo':'moveTo'](u(p[j]),u(p[j+1]));c.closePath();c.fill()},
  line:(p,i,w)=>{c.strokeStyle=PAL[i];c.lineWidth=Math.max(u(w),3);c.lineCap=c.lineJoin='round';c.beginPath();for(let j=0;j<p.length;j+=2)c[j?'lineTo':'moveTo'](u(p[j]),u(p[j+1]));c.stroke()},
  arc:(x,y,r,a0,a1,i,w)=>{c.strokeStyle=PAL[i];c.lineWidth=Math.max(u(w),3);c.lineCap='round';c.beginPath();c.arc(u(x),u(y),u(r),a0,a1);c.stroke()},
  pie:(x,y,r,a0,a1,i)=>{fill(i);c.beginPath();c.moveTo(u(x),u(y));c.arc(u(x),u(y),u(r),a0,a1);c.closePath();c.fill()},
  cut:(x,y,r)=>{c.save();c.globalCompositeOperation='destination-out';c.beginPath();c.arc(u(x),u(y),u(r),0,7);c.fill();c.restore()}
 };
}
const PRGB=PAL.map(h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)));
function near(d,o){let b=0,bd=1e9;for(let i=0;i<PRGB.length;i++){const p=PRGB[i],e=(p[0]-d[o])**2+(p[1]-d[o+1])**2+(p[2]-d[o+2])**2;if(e<bd){bd=e;b=i}}return b}
function paint(N,art){
 const S=N*4,mk=()=>{const k=document.createElement('canvas');k.width=k.height=S;return k.getContext('2d',{willReadFrequently:true})};
 const g=new Int8Array(N*N),at=(x,y)=>((y*4+2)*S+x*4+2)*4;
 if(!art[1]){ // single layer: outline where the picture meets its plain background
  const c=mk(),st={bg:13};art[2](dsl(c,S,st));const d=c.getImageData(0,0,S,S).data;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)g[y*N+x]=near(d,at(x,y));
  const out=g.slice();
  for(let i=0;i<N*N;i++){if(g[i]==st.bg||g[i]==10)continue;const x=i%N,y=i/N|0;
   if((x>0&&g[i-1]==st.bg)||(x<N-1&&g[i+1]==st.bg)||(y>0&&g[i-N]==st.bg)||(y<N-1&&g[i+N]==st.bg))out[i]=10}
  return out;
 }
 const sc=mk(),sb=mk();SCENES[art[1]](dsl(sc,S,{}));art[2](dsl(sb,S,{}));
 const ds=sc.getImageData(0,0,S,S).data,db=sb.getImageData(0,0,S,S).data,m=new Uint8Array(N*N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const o=at(x,y),i=y*N+x;if(db[o+3]>=128){m[i]=1;g[i]=near(db,o)}else g[i]=near(ds,o)}
 const out=g.slice();
 for(let i=0;i<N*N;i++){if(!m[i])continue;const x=i%N,y=i/N|0;
  if((x>0&&!m[i-1])||(x<N-1&&!m[i+1])||(y>0&&!m[i-N])||(y<N-1&&!m[i+N])||x==0||y==0||x==N-1||y==N-1)out[i]=10}
 return out;
}
const mr=s=>()=>{s=(s*16807)%2147483647;return(s-1)/2147483646};
function depth(N){const dep=new Int16Array(N*N).fill(-1),q=[];
 for(let i=0;i<N*N;i++){const x=i%N,y=i/N|0;if(!x||!y||x==N-1||y==N-1){dep[i]=0;q.push(i)}}
 for(let k=0;k<q.length;k++){const i=q[k],x=i%N,y=i/N|0;for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=N||Y>=N)continue;const j=Y*N+X;if(dep[j]<0){dep[j]=dep[i]+1;q.push(j)}}}
 return dep}
// t = difficulty knob: 0 keeps boxes in eating order, higher shuffles them and makes them smaller.
function columns(g,N,t,seed){
 const r=mr(seed),dep=depth(N),by={};for(let i=0;i<N*N;i++)(by[g[i]]??=[]).push(i);
 const cs=Math.min(1.5,Math.max(.45,1-.4*t)),lo=Math.max(3,Math.round(N*.7*cs)),hi=Math.max(lo+2,Math.round(N*2.4*cs)),noise=N*Math.max(0,.1+2.5*t);
 const ch=[];
 for(const c of Object.keys(by).map(Number).sort((a,b)=>a-b)){const cells=by[c].sort((a,b)=>dep[a]-dep[b]);let k=0;
  while(k<cells.length){let n=lo+Math.floor(r()*(hi-lo+1));if(cells.length-k-n<lo)n=cells.length-k;let s=0;for(let j=k;j<k+n;j++)s+=dep[cells[j]];ch.push({c,n,d:s/n+r()*noise});k+=n}}
 ch.sort((a,b)=>a.d-b.d);const cols=[[],[],[],[]];ch.forEach((x,i)=>cols[i%4].push([x.c,x.n]));return cols}
// Simulated player: usually launches the front box whose colour has the most uncovered pixels,
// waits while other bugs are still eating, and makes a random choice 10% of the time
// (50% on levels 1-20, so the first levels stay easy even for a child tapping at random).
function sim(g0,N,cols,R,M){
 // Like the game, bugs eat the uncovered pixel nearest the anthill (bottom middle), with a little randomness.
 const g=Int8Array.from(g0),ex=new Uint8Array(N*N),pr=new Float32Array(N*N),H=Array.from({length:PAL.length},()=>[]);let rem=N*N;
 for(let i=0;i<N*N;i++)pr[i]=Math.hypot(i%N-(N-1)/2,(i/N|0)-N*1.15)+R()*3;
 const push=(h,i)=>{h.push(i);let k=h.length-1;while(k){const q=(k-1)>>1;if(pr[h[q]]<=pr[h[k]])break;[h[q],h[k]]=[h[k],h[q]];k=q}};
 const pop=h=>{const top=h[0],last=h.pop();if(h.length){h[0]=last;let k=0;for(;;){const l=2*k+1,r=l+1;let m=k;if(l<h.length&&pr[h[l]]<pr[h[m]])m=l;if(r<h.length&&pr[h[r]]<pr[h[m]])m=r;if(m==k)break;[h[m],h[k]]=[h[k],h[m]];k=m}}return top};
 const expose=i=>{if(!ex[i]&&g[i]>=0){ex[i]=1;push(H[g[i]],i)}};
 for(let i=0;i<N*N;i++){const x=i%N,y=i/N|0;if(!x||!y||x==N-1||y==N-1)expose(i)}
 const ptr=[0,0,0,0],slots=[null,null,null,null,null];let boxes=cols.reduce((s,c)=>s+c.length,0);
 for(let tick=0;tick<200000;tick++){
  for(;;){const f=slots.indexOf(null);if(f<0||!boxes)break;
   const fr=[0,1,2,3].filter(k=>ptr[k]<cols[k].length),top=k=>cols[k][ptr[k]][0];let p=-1;
   if(R()<M)p=fr[R()*fr.length|0];
   else{const ok=fr.filter(k=>H[top(k)].length>0);
    if(ok.length){ok.sort((a,b)=>H[top(b)].length-H[top(a)].length);p=ok[0]}
    else if(!slots.some(s=>s&&H[s.c].length>0))p=fr[R()*fr.length|0]}
   if(p<0)break;const[c,n]=cols[p][ptr[p]++];boxes--;slots[f]={c,left:n}}
  let any=false;
  for(let s=0;s<5;s++){const sl=slots[s];if(!sl)continue;const h=H[sl.c];if(!h.length)continue;
   const i=pop(h);g[i]=-1;rem--;any=true;const x=i%N,y=i/N|0;
   if(x>0)expose(i-1);if(x<N-1)expose(i+1);if(y>0)expose(i-N);if(y<N-1)expose(i+N);
   if(--sl.left==0)slots[s]=null}
  if(!rem)return true;
  if(!any&&(slots.every(s=>s)||!boxes))return false}
 return false}
let MIST=.1;
function rate(g,N,cols,runs,seed){const R=mr(seed);let w=0;for(let k=0;k<runs;k++)if(sim(g,N,cols,R,MIST))w++;return w/runs}
function rle(g){let s='',i=0;while(i<g.length){let j=i;while(j<g.length&&g[j]==g[i])j++;s+=String.fromCharCode(65+g[i])+(j-i>1?j-i:'');i=j}return s}
window.makeLevel=(lv,N,tgt,SEEDS=5)=>{
 MIST=lv<=20?.5:.1;
 const art=ARTS[lv-1],g=paint(N,art);
 let best=null;
 for(const t of[-1.2,-.8,-.4,0,.2,.4,.7,1,1.4,1.8,2.2])for(let sd=1;sd<=SEEDS;sd++){
  const cols=columns(g,N,t,lv*31+sd),r=rate(g,N,cols,300,7);
  if(r>0&&(!best||Math.abs(r-tgt)<Math.abs(best.r-tgt)-.005))best={cols,r,t}}
 if(best)best.r=rate(g,N,best.cols,600,11);
 if(!best)best={cols:columns(g,N,-1.2,lv*31+1),r:0,t:-1.2};
 return{n:art[0],N,g:rle(g),c:best.cols,t:best.t,r:best.r,colors:new Set(g).size};
};
window.count=ARTS.length;
`;

(async () => {
  // node tools/gen.js 1 100   → build levels 1..100
  // node tools/gen.js only 34,54 → rebuild just those levels, trying more variants
  const only = process.argv[2] === 'only' ? process.argv[3].split(',').map(Number) : null;
  const from = only ? 1 : +(process.argv[2] || 1), to = only ? 0 : +(process.argv[3] || 0);
  const out = path.join(ROOT, 'levels.json');
  let levels = [];
  if ((only || from > 1) && fs.existsSync(out)) levels = JSON.parse(fs.readFileSync(out, 'utf8'));
  if (!only) levels = levels.slice(0, from - 1);
  const b = await chromium.launch();
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setContent(`<script>${browserCode}</script>`);
  if (errs.length) { console.error(errs); process.exit(1); }
  const count = await p.evaluate(() => window.count);
  const last = to || count;
  const list = only || Array.from({ length: last - from + 1 }, (_, i) => from + i);
  for (const lv of list) {
    const L = await p.evaluate(([lv, N, t, s]) => window.makeLevel(lv, N, t, s), [lv, sizeOf(lv), target(lv), only ? 16 : 5]);
    levels[lv - 1] = L;
    console.log(`${lv}\t${L.n}\tN=${L.N}\tcolors=${L.colors}\ttarget=${Math.round(target(lv) * 100)}%\tbot=${Math.round(L.r * 100)}%\tt=${L.t}\tboxes=${L.c.flat().length}`);
    fs.writeFileSync(out, '[\n' + levels.map(x => JSON.stringify({ n: x.n, N: x.N, g: x.g, c: x.c, r: x.r })).join(',\n') + '\n]\n');
  }
  if (errs.length) console.error(errs);
  await b.close();
})();
