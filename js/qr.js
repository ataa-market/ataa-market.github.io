/* مولّد QR صغير (وضع البايت، تصحيح M، الإصدارات 1 إلى 6). بلا مكتبات خارجية. */
window.QR=(function(){
"use strict";
const EXP=new Uint8Array(512),LOG=new Uint8Array(256);
{let x=1;for(let i=0;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&256)x^=0x11d}for(let i=255;i<512;i++)EXP[i]=EXP[i-255]}
const mul=(a,b)=>a&&b?EXP[LOG[a]+LOG[b]]:0;
function gen(d){let p=[1];for(let i=0;i<d;i++){const n=new Array(p.length+1).fill(0);for(let j=0;j<p.length;j++){n[j]^=p[j];n[j+1]^=mul(p[j],EXP[i])}p=n}return p}
function rem(data,d){const g=gen(d),r=new Array(d).fill(0);for(const b of data){const f=b^r.shift();r.push(0);for(let i=0;i<d;i++)r[i]^=mul(g[i+1],f)}return r}
const V={1:[16,10,1],2:[28,16,1],3:[44,26,1],4:[64,18,2],5:[86,24,2],6:[108,16,4]};
function build(text){
  const bytes=Array.from(new TextEncoder().encode(text));let v=0;
  for(let k=1;k<=6;k++)if(V[k][0]*8>=12+bytes.length*8){v=k;break}
  if(!v)throw Error("النص طويل");
  const [dc,ec,nb]=V[v],bits=[];
  const put=(val,n)=>{for(let i=n-1;i>=0;i--)bits.push((val>>i)&1)};
  put(4,4);put(bytes.length,8);bytes.forEach(b=>put(b,8));
  for(let i=0;i<4&&bits.length<dc*8;i++)bits.push(0);
  while(bits.length%8)bits.push(0);
  const data=[];for(let i=0;i<bits.length;i+=8){let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];data.push(b)}
  for(let p=0;data.length<dc;p++)data.push(p%2?0x11:0xEC);
  const per=dc/nb,blocks=[],ecs=[];
  for(let i=0;i<nb;i++){const b=data.slice(i*per,(i+1)*per);blocks.push(b);ecs.push(rem(b,ec))}
  const out=[];for(let i=0;i<per;i++)blocks.forEach(b=>out.push(b[i]));
  for(let i=0;i<ec;i++)ecs.forEach(e=>out.push(e[i]));
  const size=17+4*v,M=Array.from({length:size},()=>new Array(size).fill(false)),F=Array.from({length:size},()=>new Array(size).fill(false));
  const set=(x,y,d)=>{if(x>=0&&y>=0&&x<size&&y<size){M[y][x]=d;F[y][x]=true}};
  for(let i=0;i<size;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
  for(const [cx,cy] of [[3,3],[size-4,3],[3,size-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4)}
  if(v>=2){const c=size-7;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(c+dx,c+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1)}
  const fmt=mask=>{const d0=mask;let d=d0<<10;for(let i=14;i>=10;i--)if((d>>i)&1)d^=0x537<<(i-10);return((d0<<10)|d)^0x5412};
  const drawFmt=mask=>{const b=fmt(mask),bit=i=>((b>>i)&1)===1;
    for(let i=0;i<=5;i++)set(8,i,bit(i));set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));for(let i=9;i<15;i++)set(14-i,8,bit(i));
    for(let i=0;i<8;i++)set(size-1-i,8,bit(i));for(let i=8;i<15;i++)set(8,size-15+i,bit(i));set(8,size-8,true)};
  drawFmt(0);
  let i=0;const total=out.length*8;
  for(let right=size-1;right>=1;right-=2){if(right===6)right=5;
    for(let vert=0;vert<size;vert++)for(let j=0;j<2;j++){const x=right-j,up=((right+1)&2)===0,y=up?size-1-vert:vert;
      if(!F[y][x]&&i<total){M[y][x]=((out[i>>3]>>(7-(i&7)))&1)===1;i++}}}
  const mk=[(x,y)=>(x+y)%2===0,(x,y)=>y%2===0,(x,y)=>x%3===0,(x,y)=>(x+y)%3===0,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2===0,(x,y)=>x*y%2+x*y%3===0,(x,y)=>(x*y%2+x*y%3)%2===0,(x,y)=>((x+y)%2+x*y%3)%2===0];
  const applied=m=>M.map((row,y)=>row.map((c,x)=>F[y][x]?c:c!==mk[m](x,y)));
  const pen=G=>{let p=0;
    for(let a=0;a<2;a++){for(let y=0;y<size;y++){let run=1;for(let x=1;x<size;x++){const c=a?G[x][y]:G[y][x],q=a?G[x-1][y]:G[y][x-1];if(c===q){run++;if(run===5)p+=3;else if(run>5)p++}else run=1}}}
    for(let y=0;y<size-1;y++)for(let x=0;x<size-1;x++){const c=G[y][x];if(c===G[y][x+1]&&c===G[y+1][x]&&c===G[y+1][x+1])p+=3}
    let dark=0;G.forEach(r=>r.forEach(c=>{if(c)dark++}));p+=Math.floor(Math.abs(dark*20-size*size*10)/(size*size))*10;return p};
  let best=0,bp=1e9;for(let m=0;m<8;m++){const g=applied(m),s=pen(g);if(s<bp){bp=s;best=m}}
  const G=applied(best);
  const keep=M;M.forEach((r,y)=>r.forEach((c,x)=>{M[y][x]=G[y][x]}));
  drawFmt(best);return M}
function draw(canvas,text,px){const m=build(text),n=m.length,q=4,s=Math.max(2,Math.floor((px||240)/(n+2*q)));
  canvas.width=canvas.height=(n+2*q)*s;const c=canvas.getContext("2d");c.fillStyle="#fff";c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle="#000";
  m.forEach((r,y)=>r.forEach((d,x)=>{if(d)c.fillRect((x+q)*s,(y+q)*s,s,s)}))}
return{build,draw}})();
