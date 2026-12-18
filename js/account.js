/* صفحة الزبون: فتح الحساب بالرابط الخاص + الاسم + الهاتف */
const df=new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:"Asia/Damascus"});
const dateEl=ts=>{const x=el("span");x.dir="ltr";x.style.unicodeBidi="isolate";x.textContent=df.format(new Date(ts)).replace(",","");return x};
const unit=c=>c==="USD"?" دولار":" ل.س";
function balText(p){const o=[];[["SYP"],["USD"]].forEach(([k])=>{const v=p[k]||0;if(v>0.005)o.push(nf.format(v)+unit(k));else if(v<-0.005)o.push("لك "+nf.format(-v)+unit(k))});return o.join(" + ")}
function show(p){
  const owes=(p.SYP||0)>0.005||(p.USD||0)>0.005,none=!balText(p);
  const hero=el("div","hero "+(owes?"debt":"ok"));
  hero.append(el("h2","",p.n),el("small","",owes?"المبلغ المطلوب منك":(none?"حسابك":"رصيدك")),el("b","",none?"لا يوجد عليك مبلغ":balText(p)));
  const u=el("small");u.append("آخر تحديث: ");u.append(dateEl(p.u));hero.append(u);
  const hist=el("div","hist");
  (p.h||[]).forEach(e=>{const r=el("div","h"),t=el("div","t",e.n||(e.a>0?"دين":"تسديد")),s=el("small");s.append(dateEl(e.t));t.append(s);
    r.append(t,el("b",e.a>0?"p":"m",(e.a>0?"+":"−")+nf.format(Math.abs(e.a))+unit(e.c)));hist.append(r)});
  const again=el("button","btn again","بحث جديد");again.type="button";again.onclick=()=>{$("res").hidden=true;$("f").hidden=false;$("hint").hidden=false;$("name").value="";$("phone").value="";$("name").focus()};
  $("res").replaceChildren(hero,...((p.h||[]).length?[el("h3","","آخر الحركات"),hist]:[]),again);$("res").hidden=false;$("f").hidden=true;$("hint").hidden=true}
let SECRET=null;
try{const h=location.hash.slice(1);if(h){const u=b64uDec(h);if(u.length===16)SECRET=u}}catch(_){}
if(!SECRET){$("f").hidden=true;$("hint").hidden=true;$("nolink").hidden=false}
$("f").onsubmit=async e=>{
  e.preventDefault();const err=$("err");err.textContent="";
  const nn=normName($("name").value),ph=normPhone($("phone").value);
  if(!nn||ph.length<9){err.textContent="أدخل الاسم ورقم الهاتف كاملاً.";return}
  $("go").disabled=true;$("go").textContent="جارٍ فتح الحساب…";
  try{
    let list=null;
    try{const a=await fetch("https://api.github.com/repos/ataa-market/ataa-market.github.io/contents/public.json?ref=main",{cache:"no-store",headers:{Accept:"application/vnd.github.raw+json"}});
      if(a.ok)list=(await a.json()).items||[]}catch(_){}
    if(!list){const r=await fetch("public.json?t="+Date.now(),{cache:"no-store"});list=r.ok?(await r.json()).items||[]:[]}
    const {k,key}=await accountKeys(SECRET,$("name").value,$("phone").value,["decrypt"]);
    const it=list.find(i=>i.k===k);
    if(!it){err.textContent="لم نعثر على حساب بهذا الاسم والرقم. تأكد من كتابة الاسم كما هو مسجّل في المحل، أو اسأل صاحب المحل.";return}
    const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64d(it.iv)},key,b64d(it.d));
    show(JSON.parse(td.decode(pt)))}
  catch(x){err.textContent="تعذّر فتح الحساب. حاول مجدداً بعد قليل."}
  finally{$("go").disabled=false;$("go").textContent="عرض حسابي"}};
