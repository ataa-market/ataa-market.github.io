/* دفتر الدين: منطق صفحة صاحب المحل */
// عدّل هون إذا تغيّر اسم المنظمة أو المستودع
const REPO="ataa-market/ataa-market.github.io";
const FILE="ledger.json",PUB="public.json",DATA_BRANCH="data",API="https://api.github.com/repos/"+REPO+"/";
const RATE=159; // سعر الدولار بالليرة الجديدة، للترتيب فقط
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const df=new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:"Asia/Damascus"});
const dateEl=ts=>{const x=el("span");x.dir="ltr";x.style.unicodeBidi="isolate";x.textContent=df.format(new Date(ts)).replace(",","");return x};
let token="",pass="",ckey=null,salt=null,iter=600000,sha=null,legacySha=null,data={customers:[],entries:[]};
const ui={view:"debt",sort:"debt",q:"",cid:null,cur:"SYP"};
const ss=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem(k);if(v===null)sessionStorage.removeItem(k);else sessionStorage.setItem(k,v)}catch(e){}return null};
const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}return null};

/* ---------- GitHub + تشفير الدفتر ---------- */
async function gh(path,opt={}){return fetch(API+path,{...opt,cache:"no-store",headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json",...(opt.headers||{})}})}
function authErr(r){return Error(r.status===401?"مفتاح الدخول غير صحيح أو منتهي الصلاحية.":r.status===403||r.status===404?"المفتاح ما عنده صلاحية التعديل.":"ما انحفظ ("+r.status+").")}
async function readFile(name,ref){
  const r=await gh("contents/"+name+"?ref="+ref+"&t="+Date.now());
  if(r.status===404)return null;
  if(r.status===401)throw Error("مفتاح الدخول غير صحيح أو منتهي الصلاحية.");
  if(!r.ok)throw Error(r.status===403?"المفتاح ما عنده صلاحية.":"ما قدرنا نوصل للملف ("+r.status+").");
  const j=await r.json();
  const text=j.content?td.decode(b64d(j.content)):await (await gh("contents/"+name+"?ref="+ref,{headers:{Accept:"application/vnd.github.raw+json"}})).text();
  return{sha:j.sha,json:JSON.parse(text)}}
async function ensureBranch(){
  const r=await gh("git/ref/heads/"+DATA_BRANCH);if(r.ok)return;
  if(r.status===401)throw Error("مفتاح الدخول غير صحيح أو منتهي الصلاحية.");
  const m=await gh("git/ref/heads/main");if(!m.ok)throw authErr(m);
  const c=await gh("git/refs",{method:"POST",body:JSON.stringify({ref:"refs/heads/"+DATA_BRANCH,sha:(await m.json()).object.sha})});
  if(!c.ok&&c.status!==422)throw authErr(c)}
async function loadLedger(){const f=await readFile(FILE,DATA_BRANCH);if(f){sha=f.sha;return f.json}return null}
async function deriveKey(p,s,it){const m=await crypto.subtle.importKey("raw",te.encode(p),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt:s,iterations:it||250000},m,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function seal(obj){const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},ckey,te.encode(JSON.stringify(obj))));
  return{v:2,it:iter,salt:b64e(salt),iv:b64e(iv),data:b64e(ct)}}
async function adopt(f){salt=b64d(f.salt);iter=f.it||250000;ckey=await deriveKey(pass,salt,iter)}
async function openFile(f,key){const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64d(f.iv)},key,b64d(f.data));return JSON.parse(td.decode(pt))}
function merge(a,b){
  const mix=(x,y,key)=>{const m=new Map();[...y,...x].forEach(i=>{const o=m.get(i.id);if(!o){m.set(i.id,i);return}
    const win=key&&(i.u||0)<(o.u||0)?o:i;m.set(i.id,{...win,...((i.del||o.del)?{del:true}:{})})});return[...m.values()]};
  return{customers:mix(a.customers,b.customers,true),entries:mix(a.entries,b.entries,false)}}

/* ---------- حفظ الدفتر (على فرع data حتى ما يعيد بناء الموقع) ---------- */
let saving=false,dirty=false,timer=null,syncState="ok",syncMsg="";
function setSync(s,m){syncState=s;syncMsg=m||"";const b=$("sync");b.className="sync "+s;
  $("syncT").textContent=s==="ok"?"محفوظ":s==="err"?"ما انحفظ، اضغط":"عم نحفظ…";b.title=m||""}
function touch(){dirty=true;setSync("wait");clearTimeout(timer);timer=setTimeout(flush,400);schedulePub()}
async function flush(){
  if(saving)return;saving=true;let good=true;
  try{while(dirty){dirty=false;setSync("busy");let ok=false;
    for(let t=0;t<4&&!ok;t++){
      const body={message:"update",branch:DATA_BRANCH,content:b64e(te.encode(JSON.stringify(await seal(data)))),...(sha?{sha}:{})};
      const r=await gh("contents/"+FILE,{method:"PUT",body:JSON.stringify(body)});
      if(r.ok){sha=(await r.json()).content.sha;ok=true}
      else if(r.status===409||r.status===422){const rem=await loadLedger();if(rem){let rd;try{if(rem.salt!==b64e(salt))await adopt(rem);rd=await openFile(rem,ckey)}catch(e){throw Error("تغيّر الدفتر على GitHub ولا يُفتح بكلمة المرور هذه.")}data=merge(data,rd);render()}}
      else throw authErr(r)}
    if(!ok)throw Error("ما قدرنا نحفظ. جرّب مرة ثانية.")}
    setSync("ok")}
  catch(e){dirty=true;good=false;setSync("err",e.message)}
  saving=false;return good}
window.addEventListener("beforeunload",e=>{if(dirty||saving||pubDirty){e.preventDefault();e.returnValue=""}});
$("sync").onclick=()=>{if(syncState==="err"){alert(syncMsg||"");flush()}};

/* ---------- حساب الزباين العام (مشفّر: ما بينفتح إلا بالاسم والهاتف) ---------- */
async function pubKeys(c){return accountKeys(b64uDec(c.sec),c.name,c.phone,["encrypt"])}
const pubLive=c=>!c.del&&c.sec&&c.phone&&normPhone(c.phone).length===9&&normName(c.name).length>0;
function recent(cid){return data.entries.filter(e=>!e.del&&e.cid===cid).sort((a,b)=>b.ts-a.ts).slice(0,15)}
function sigOf(c,s){return JSON.stringify([c.name,c.phone,c.sec,s.SYP||0,s.USD||0,recent(c.id).map(e=>e.id)])}
function pending(){const st=stats(),upd=[],rem=[];
  data.customers.forEach(c=>{if(pubLive(c)){const s=st.get(c.id);if(s&&c.ps!==sigOf(c,s))upd.push(c)}else if(c.pk)rem.push(c)});
  return{upd,rem}}
let pubTimer=null,pubBusy=false,pubDirty=false;
function pubMsg(m){$("pubMsg").textContent=m||""}
function schedulePub(){pubDirty=true;clearTimeout(pubTimer);pubTimer=setTimeout(doPublish,15000)}
async function doPublish(){
  if(pubBusy||!ckey)return;clearTimeout(pubTimer);pubBusy=true;
  try{const {upd,rem}=pending();
    if(!upd.length&&!rem.length){pubDirty=false;pubBusy=false;return}
    pubMsg("عم نحدّث حسابات الزباين…");
    const st=stats(),news=[],oldK=rem.map(c=>c.pk);
    for(const c of upd){const s=st.get(c.id),{k,key}=await pubKeys(c),iv=crypto.getRandomValues(new Uint8Array(12));
      const payload={n:c.name,SYP:Math.round((s.SYP||0)*100)/100,USD:Math.round((s.USD||0)*100)/100,u:Date.now(),h:recent(c.id).map(e=>({t:e.ts,a:e.a,c:e.cur,n:e.note||""}))};
      const d=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,te.encode(JSON.stringify(payload))));
      news.push({c,k,sig:sigOf(c,s),item:{k,iv:b64e(iv),d:b64e(d)}});if(c.pk&&c.pk!==k)oldK.push(c.pk)}
    let ok=false;
    for(let t=0;t<4&&!ok;t++){
      const f=await readFile(PUB,"main"),items=((f&&f.json.items)||[]).filter(i=>!oldK.includes(i.k)&&!news.some(n=>n.k===i.k));
      items.push(...news.map(n=>n.item));
      const r=await gh("contents/"+PUB,{method:"PUT",body:JSON.stringify({message:"update accounts",content:b64e(te.encode(JSON.stringify({v:1,items}))),...(f?{sha:f.sha}:{})})});
      if(r.ok)ok=true;else if(r.status!==409&&r.status!==422)throw authErr(r)}
    if(!ok)throw Error("ما قدرنا ننشر حسابات الزباين.");
    news.forEach(n=>{n.c.pk=n.k;n.c.ps=n.sig});rem.forEach(c=>{delete c.pk;delete c.ps});
    dirty=true;setSync("wait");clearTimeout(timer);timer=setTimeout(flush,200);
    pubMsg("تحدّثت حسابات الزباين. بتظهر لهم بعد دقيقة أو دقيقتين.");
    pubDirty=false;setTimeout(()=>pubMsg(""),8000)}
  catch(e){pubMsg("ما تحدّثت حسابات الزباين: "+e.message)}
  pubBusy=false;
  if(pending().upd.length||pending().rem.length)pubTimer=setTimeout(doPublish,15000)}

/* ---------- حساب ---------- */
function stats(){
  const m=new Map();data.customers.filter(c=>!c.del).forEach(c=>m.set(c.id,{c,SYP:0,USD:0,last:0,note:""}));
  data.entries.filter(e=>!e.del).forEach(e=>{const s=m.get(e.cid);if(!s)return;s[e.cur]=(s[e.cur]||0)+e.a;if(e.ts>=s.last){s.last=e.ts;s.note=e.note||""}});
  return m}
function fmtBal(s,zero){const p=[];
  [["SYP"," ل.س"],["USD"," دولار"]].forEach(([k,u])=>{const v=Math.round((s[k]||0)*100)/100;if(v>0)p.push(nf.format(v)+u);else if(v<0)p.push("له "+nf.format(-v)+u)});
  return p.length?p.join(" + "):(zero||"0")}
const owed=s=>["SYP","USD"].some(k=>(s[k]||0)>0.005);
const keyVal=s=>(s.SYP||0)+(s.USD||0)*RATE;
function phoneWa(p){let d=ND(p).replace(/\D/g,"");if(d.startsWith("00"))d=d.slice(2);else if(d.startsWith("0"))d="963"+d.slice(1);return d}
const HUES=["#1f6b45","#2a6f97","#8a5a9e","#b5651d","#a23b5a","#3d7a7a"];
const hue=n=>HUES[[...n].reduce((a,c)=>a+c.charCodeAt(0),0)%HUES.length];

/* ---------- الواجهة ---------- */
function render(){
  const st=stats(),q=ND(ui.q).trim().toLowerCase();
  let tot={SYP:0,USD:0},cnt=0;st.forEach(s=>{["SYP","USD"].forEach(k=>{if((s[k]||0)>0)tot[k]+=s[k]});if(owed(s))cnt++});
  $("sumDebt").textContent=fmtBal(tot);$("sumCnt").textContent=cnt;
  let rows=[...st.values()].filter(s=>(ui.view==="all"||owed(s))&&(!q||(s.c.name+" "+(s.c.phone||"")).toLowerCase().includes(q)));
  rows.sort(ui.sort==="name"?(a,b)=>a.c.name.localeCompare(b.c.name,"ar"):ui.sort==="recent"?(a,b)=>(b.last||b.c.ts||0)-(a.last||a.c.ts||0):(a,b)=>keyVal(b)-keyVal(a));
  $("list").replaceChildren(...(rows.length?rows.map(s=>{
    const b=el("button","cust");b.type="button";
    const av=el("span","av",[...s.c.name.trim()][0]||"?");av.style.background=hue(s.c.name);
    const mid=el("span","mid"),sub=el("div","s");if(s.last){sub.append(dateEl(s.last));if(s.note)sub.append(" · "+s.note)}else sub.textContent="ما في حركات";
    mid.append(el("div","n",s.c.name),sub);
    b.append(av,mid,el("span","chip "+(owed(s)?"pos":(keyVal(s)<0?"neg":"zero")),fmtBal(s,"0")));b.onclick=()=>openDetail(s.c.id);return b}):
    [el("div","empty",data.customers.some(c=>!c.del)?(q?"ما لقينا زبون بهالاسم.":"ما في ديون حالياً."):"الدفتر فاضي. اضغط \"+ زبون جديد\" وابدأ.")]));
  if(ui.cid)drawDetail()}
function drawDetail(){
  const s=stats().get(ui.cid);if(!s){closeDetail();return}
  $("dName").textContent=s.c.name;$("dBal").textContent=fmtBal(s,"0");
  $("balCard").className="card bal "+(owed(s)?"debt":"ok");$("dBal").style.color=owed(s)?"var(--red)":"var(--green-d)";
  $("dPhone").textContent=s.c.phone||"ما في رقم هاتف";$("wa").hidden=!s.c.phone;$("waLink").hidden=!pubLive(s.c);$("qrBtn").hidden=!pubLive(s.c);
  $("visNote").textContent=pubLive(s.c)?"حساب الزبون يُفتح برابطه الخاص مع اسمه ورقم هاتفه. أرسل له الرابط أو أعرض له رمز QR.":"أضف رقم هاتف (تعديل) ليتمكّن الزبون من عرض حسابه.";
  const h=data.entries.filter(e=>!e.del&&e.cid===ui.cid).sort((a,b)=>b.ts-a.ts);
  $("hist").replaceChildren(...(h.length?h.map(e=>{const row=el("div","h"),t=el("div","t",e.note||(e.a>0?"دين":"تسديد"));{const sm=el("small");sm.append(dateEl(e.ts));t.append(sm)}
    const v=el("b",e.a>0?"pos":"neg",(e.a>0?"+":"−")+nf.format(Math.abs(e.a))+(e.cur==="USD"?" دولار":" ل.س"));
    const d=el("button","btn small ghost","حذف");d.type="button";d.onclick=()=>{if(d.textContent==="حذف"){d.textContent="متأكد؟";setTimeout(()=>d.textContent="حذف",3000);return}delEntry(e.id)};
    row.append(t,v,d);return row}):[el("div","empty","ما في حركات.")]))}
function openDetail(id){ui.cid=id;$("app").querySelector("header").hidden=true;$("home").hidden=true;$("newBtn").hidden=true;$("detail").hidden=false;$("editBox").hidden=true;$("qrBox").hidden=true;$("amt").value="";$("note").value="";$("entErr").textContent="";drawDetail();window.scrollTo(0,0);$("amt").focus()}
function closeDetail(){ui.cid=null;$("detail").hidden=true;$("app").querySelector("header").hidden=false;$("home").hidden=false;$("newBtn").hidden=false;render()}
let tt=null;function toast(m,undo){$("toastT").textContent=m;$("toast").hidden=false;$("toastU").hidden=!undo;$("toastU").onclick=()=>{undo();$("toast").hidden=true};clearTimeout(tt);tt=setTimeout(()=>$("toast").hidden=true,6000)}
function addEntry(sign){
  const raw=ND($("amt").value).trim(),n=Number(raw);
  if(!raw||!isFinite(n)||n<=0){$("entErr").textContent="اكتب المبلغ بالأرقام.";$("amt").focus();return}
  $("entErr").textContent="";
  const e={id:uid(),cid:ui.cid,a:sign*n,cur:ui.cur,note:$("note").value.trim(),ts:Date.now()};data.entries.push(e);
  const name=data.customers.find(c=>c.id===ui.cid).name;
  $("amt").value="";$("note").value="";touch();render();
  toast((sign>0?"تسجّل دين ":"تسجّل تسديد ")+nf.format(n)+(ui.cur==="USD"?" دولار":" ل.س")+" - "+name,()=>{e.del=true;touch();render()});$("amt").focus()}
function delEntry(id){const e=data.entries.find(x=>x.id===id);if(e){e.del=true;touch();render();toast("انحذفت الحركة",()=>{delete e.del;touch();render()})}}
$("addDebt").onclick=()=>addEntry(1);$("addPay").onclick=()=>addEntry(-1);
$("entry").onsubmit=e=>e.preventDefault();
$("amt").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("note").focus()}});
$("note").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();addEntry(1)}});
document.querySelectorAll("#curSeg button").forEach(b=>b.onclick=()=>{ui.cur=b.dataset.c;ls("ataaCur",ui.cur);document.querySelectorAll("#curSeg button").forEach(x=>x.setAttribute("aria-pressed",x===b))});
document.querySelectorAll("#viewSeg button").forEach(b=>b.onclick=()=>{ui.view=b.dataset.v;document.querySelectorAll("#viewSeg button").forEach(x=>x.setAttribute("aria-pressed",x===b));render()});
$("sort").onchange=()=>{ui.sort=$("sort").value;render()};
$("q").addEventListener("input",()=>{ui.q=$("q").value;render()});
$("newBtn").onclick=()=>{$("newBox").hidden=false;$("nName").value=$("q").value;$("nName").focus();$("newBox").scrollIntoView({block:"center"})};
$("nCancel").onclick=()=>{$("newBox").hidden=true};
$("newBox").onsubmit=e=>{e.preventDefault();const c={id:uid(),name:$("nName").value.trim(),phone:$("nPhone").value.trim(),sec:newSecret(),ts:Date.now(),u:Date.now()};
  if(!c.name)return;data.customers.push(c);$("newBox").hidden=true;$("nName").value="";$("nPhone").value="";$("q").value="";ui.q="";touch();openDetail(c.id)};
$("back").onclick=closeDetail;
$("editBtn").onclick=()=>{const c=data.customers.find(x=>x.id===ui.cid);$("eName").value=c.name;$("ePhone").value=c.phone||"";$("editBox").hidden=false;$("eName").focus()};
$("eCancel").onclick=()=>{$("editBox").hidden=true};
$("editBox").onsubmit=e=>{e.preventDefault();const c=data.customers.find(x=>x.id===ui.cid);c.name=$("eName").value.trim()||c.name;c.phone=$("ePhone").value.trim();c.u=Date.now();$("editBox").hidden=true;touch();render()};
$("delC").onclick=()=>{const b=$("delC");if(b.textContent!=="حذف الزبون"){const c=data.customers.find(x=>x.id===ui.cid);c.del=true;c.u=Date.now();touch();b.textContent="حذف الزبون";closeDetail();toast("انحذف الزبون "+c.name,()=>{delete c.del;c.u=Date.now();touch();render()});return}
  b.textContent="متأكد؟ احذفه مع حركاته";setTimeout(()=>b.textContent="حذف الزبون",3500)};
const openWa=(c,msg)=>window.open("https://wa.me/"+phoneWa(c.phone)+"?text="+encodeURIComponent(msg),"_blank","noopener");
$("wa").onclick=()=>{const s=stats().get(ui.cid),c=s.c;openWa(c,"السلام عليكم "+c.name+"، تذكير لطيف من سوبر ماركت عطاء: المبلغ المستحق عليكم "+fmtBal(s,"0")+". نشكر تعاملكم معنا.")};
const accountLink=c=>new URL("./",location.href).href+"#"+c.sec;
$("waLink").onclick=()=>{const c=data.customers.find(x=>x.id===ui.cid);
  openWa(c,"السلام عليكم "+c.name+"،\nهذا رابط حسابك الخاص في "+document.title.replace("دفتر الدين - ","")+". لا تشاركه مع أحد:\n"+accountLink(c)+"\nعند فتحه اكتب اسمك ورقم هاتفك لعرض رصيدك وحركاتك.")};
$("qrBtn").onclick=()=>{const c=data.customers.find(x=>x.id===ui.cid);if(!c)return;
  $("qrWho").textContent="رابط حساب: "+c.name+". يمسح الزبون الرمز فيفتح حسابه مباشرة.";
  $("linkOut").value=accountLink(c);QR.draw($("qrCv"),accountLink(c),520);$("qrBox").hidden=false;$("qrBox").scrollIntoView({block:"center"})};
$("qrClose").onclick=()=>{$("qrBox").hidden=true};
$("linkCopy").onclick=async()=>{const i=$("linkOut");i.select();try{await navigator.clipboard.writeText(i.value);toast("تم نسخ الرابط.")}catch(e){document.execCommand&&document.execCommand("copy");toast("حدّد الرابط وانسخه.")}};

const day=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Damascus"}).format(new Date());
$("menuBtn").onclick=()=>{$("menu").hidden=!$("menu").hidden};
$("pubNow").onclick=()=>{$("menu").hidden=true;doPublish()};
$("lockBtn").onclick=()=>{ls("ataaPass",null);location.reload()};
$("outBtn").onclick=()=>{ls("ataaPass",null);ls("ataaToken",null);ss("ataaToken",null);location.reload()};


/* ---------- تذكير جماعي ونسخة احتياطية ---------- */
const sentRem=new Set();
function drawRem(){
  const age=Number($("remAge").value)||0,st=[...stats().values()].filter(s=>owed(s));
  const rows=st.filter(s=>s.c.phone&&(Date.now()-(s.last||s.c.ts||0))>=age*864e5).sort((a,b)=>keyVal(b)-keyVal(a));
  const noPhone=st.filter(s=>!s.c.phone).length;
  $("remNote").textContent=rows.length?rows.length+" زبون. اضغط \"ابعت\" عند كل واحد وبيفتح واتساب برسالة جاهزة.":"ما في زباين بهالشروط."+(noPhone?"":"");
  if(noPhone)$("remNote").textContent+=" ("+noPhone+" عليهم دين بدون رقم هاتف.)";
  $("remList").replaceChildren(...rows.map(s=>{const r=el("div","h"),t=el("div","t",s.c.name),sm=el("small");sm.append(fmtBal(s)+" · ");if(s.last)sm.append(dateEl(s.last));t.append(sm);
    const b=el("button","btn small"+(sentRem.has(s.c.id)?" ghost":" green"),sentRem.has(s.c.id)?"انبعت ✓":"ابعت");b.type="button";
    b.onclick=()=>{openWa(s.c,"السلام عليكم "+s.c.name+"، تذكير لطيف من "+document.title.replace("دفتر الدين - ","")+": المبلغ المستحق عليكم "+fmtBal(s,"0")+". نشكر تعاملكم معنا.");sentRem.add(s.c.id);drawRem()};
    r.append(t,b);return r}))}
$("remBtn").onclick=()=>{$("menu").hidden=true;$("remPanel").hidden=false;drawRem();$("remPanel").scrollIntoView({block:"start"})};
$("remAge").onchange=drawRem;$("remClose").onclick=()=>{$("remPanel").hidden=true};
$("bkBtn").onclick=async()=>{$("menu").hidden=true;
  const o=await seal(data),a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:"application/json"}));a.download="ledger-backup-"+day()+".json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  toast("نزلت نسخة احتياطية مشفّرة. احفظها بمكان آمن.")};
$("restoreBtn").onclick=()=>{$("menu").hidden=true;$("restoreF").click()};
$("restoreF").onchange=async()=>{const f=$("restoreF").files[0];$("restoreF").value="";if(!f)return;
  try{const o=JSON.parse(await f.text()),rd=await openFile(o,await deriveKey(pass,b64d(o.salt),o.it||250000));
    data=merge(data,rd);const now=Date.now();rd.customers.filter(c=>!c.del).forEach(c=>{const m=data.customers.find(x=>x.id===c.id);if(m&&m.del){delete m.del;m.u=now}});rd.entries.filter(x=>!x.del).forEach(x=>{const m=data.entries.find(y=>y.id===x.id);if(m)delete m.del});touch();render();toast("اتسترجعت النسخة ودُمجت مع الدفتر.")}
  catch(e){toast("النسخة ما انفتحت. لازم تكون بنفس كلمة سر الدفتر.")}};
/* ---------- الدخول ---------- */
let idleT=null;
function bumpIdle(){clearTimeout(idleT);if(ls("ataaPass"))return;idleT=setTimeout(async()=>{if(dirty||saving)await flush();location.reload()},600000)}
["pointerdown","keydown","touchstart"].forEach(e=>addEventListener(e,bumpIdle,{passive:true}));
function start(){bumpIdle();
  {let n=0;data.customers.forEach(c=>{if(!c.del&&!c.sec){c.sec=newSecret();c.u=Date.now();n++}});if(n)touch()}
$("lock").hidden=true;$("app").hidden=false;ui.cur=ls("ataaCur")==="USD"?"USD":"SYP";
  document.querySelectorAll("#curSeg button").forEach(x=>x.setAttribute("aria-pressed",x.dataset.c===ui.cur));setSync("ok");render();
  if(pending().upd.length||pending().rem.length)schedulePub()}
async function unlock(auto){
  const err=$("lockErr");err.textContent="";$("go").disabled=true;$("go").textContent="جارٍ الفتح…";
  try{token=($("tk").value.trim())||ls("ataaToken")||"";pass=$("ps").value;
    if(!token)throw Error("أدخل مفتاح الدخول.");if(!pass)throw Error("أدخل كلمة مرور الدفتر.");
    let f=await loadLedger(),migrate=false;
    if(!f){const old=await readFile(FILE,"main");if(old){f=old.json;legacySha=old.sha;migrate=true;sha=null}}
    if(!f){
      if($("setupRow").hidden){$("setupRow").hidden=false;$("setupNote").hidden=false;throw Error("لا يوجد دفتر بعد. أكّد كلمة المرور لإنشاء دفتر جديد.")}
      if(pass.length<10)throw Error("يجب ألا تقل كلمة المرور عن 10 خانات.");
      if(pass!==$("ps2").value)throw Error("كلمتا المرور غير متطابقتين.");
      salt=crypto.getRandomValues(new Uint8Array(16));iter=600000;ckey=await deriveKey(pass,salt,iter);data={customers:[],entries:[]};
      await ensureBranch();dirty=true;if(!(await flush()))throw Error(syncMsg||"ما انحفظ الدفتر.")}
    else{await adopt(f);try{data=await openFile(f,ckey)}catch(e){throw Error("كلمة المرور غير صحيحة.")}
      if(migrate){await ensureBranch();dirty=true;if(await flush()&&legacySha){try{await gh("contents/"+FILE,{method:"DELETE",body:JSON.stringify({message:"move ledger to data branch",sha:legacySha,branch:"main"})})}catch(e){}}}}
    if(iter<600000){salt=crypto.getRandomValues(new Uint8Array(16));iter=600000;ckey=await deriveKey(pass,salt,iter);dirty=true;await flush()}
    if($("rem").checked){ls("ataaToken",token);ls("ataaPass",pass);ss("ataaToken",null)}else{ls("ataaToken",null);ls("ataaPass",null);ss("ataaToken",token)}
    start()}
  catch(e){err.textContent=e.message;if(auto)ls("ataaPass",null)}
  $("go").disabled=false;$("go").textContent="فتح الدفتر"}
$("lockForm").onsubmit=e=>{e.preventDefault();unlock(false)};
(()=>{const t=ls("ataaToken")||ss("ataaToken"),p=ls("ataaPass");if(t)$("tkRow").hidden=true;if(t&&p){$("ps").value=p;unlock(true)}})();
