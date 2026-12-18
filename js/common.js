/* دوال مشتركة بين صفحة الدفتر وصفحة الزبون */
const $=id=>document.getElementById(id);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const ND=s=>String(s).replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/[۰-۹]/g,d=>d.charCodeAt(0)-1776).replace(/[٫]/g,".").replace(/[٬،,]/g,"");
const te=new TextEncoder(),td=new TextDecoder();
const b64e=u=>{let s="";for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
const b64d=s=>Uint8Array.from(atob(s.replace(/\s/g,"")),c=>c.charCodeAt(0));
const b64uEnc=u=>b64e(u).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const b64uDec=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return b64d(s)};
const newSecret=()=>b64uEnc(crypto.getRandomValues(new Uint8Array(16)));
const nf=new Intl.NumberFormat("en-US",{maximumFractionDigits:2});
const normName=s=>ND(s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[^\p{L}\p{N}]/gu,"");
const normPhone=p=>ND(p).replace(/\D/g,"").slice(-9);
const hex=u=>[...u].map(x=>x.toString(16).padStart(2,"0")).join("");
/* مفتاح حساب الزبون: سرّ عشوائي من الرابط الخاص (128 بت) + الاسم + الهاتف */
const ACC_SALT="ataa-account-v2",ACC_ITER=150000;
async function accountKeys(secret,name,phone,usages){
  const pw=new Uint8Array([...secret,...te.encode("|"+normName(name)+"|"+normPhone(phone))]);
  const m=await crypto.subtle.importKey("raw",pw,"PBKDF2",false,["deriveBits"]);
  const bits=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:te.encode(ACC_SALT),iterations:ACC_ITER},m,512));
  return{k:hex(bits.slice(0,16)),key:await crypto.subtle.importKey("raw",bits.slice(32,64),"AES-GCM",false,usages)}}
