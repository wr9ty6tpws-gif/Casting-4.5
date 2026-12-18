
const BASE=["Longlist","Shortlist","Audition","Cast"],$=i=>document.getElementById(i);
let items=[],custom=[],col=null,cats=null,edit=null,sure=false,tab="Longlist",timer;
try{tab=localStorage.getItem("tab")||tab}catch(e){}
const el=(t,txt,c)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(c)e.className=c;return e};
let viewMode="grid";try{viewMode=localStorage.getItem("view")||"grid"}catch(e){}
if(!["grid","side"].includes(viewMode))viewMode="grid";
let side=viewMode==="side";
const imgCache=new Map(),lingering=new Map();
let acol=null,activity=[],quiet=false,extra=[],gal=[],gi=0;
const sizeText=i=>{const m=[i.chest,i.waist,i.hips].map(v=>v||"–");return[i.sizeClothing?"clothing "+i.sizeClothing:"",i.sizeShoe?"shoe "+i.sizeShoe:"",(i.chest||i.waist||i.hips)?"chest / waist / hips "+m.join(" / ")+" cm":""].filter(Boolean).join(" · ")};
const fmtD=v=>new Date(v+"T00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
const availText=i=>{const r=i.availFrom&&i.availTo?fmtD(i.availFrom)+" – "+fmtD(i.availTo):i.availFrom?"from "+fmtD(i.availFrom):i.availTo?"until "+fmtD(i.availTo):"";return[r,i.avail].filter(Boolean).join(" · ")};
const linksText=i=>(i.links||[]).map(l=>(l.label||"Link")+": "+l.url).join("\n");
const logText=i=>(i.log||[]).slice(-4).reverse().map(e=>new Date(e.at).toLocaleDateString("en-GB",{day:"numeric",month:"short"})+": "+e.text).join("\n");
function logAct(text){if(!acol||quiet)return;const id="t"+Date.now()+Math.random().toString(36).slice(2,6);acol.doc(id).set({id,at:new Date().toISOString(),by:me,text}).catch(()=>{})}
function showGal(a,k){gal=a;gi=k;$("gimg").src=gal[gi];$("gprev").hidden=$("gnext").hidden=gal.length<2;$("gdlg").showModal()}let focus=null,lastList=[],lastTitle="",openMenu=null,roleDocs=[],rcol=null,renaming=null,under="",votes=[],vcol=null,me="me",people=null,voting=null;
const picked=new Set();
const tally=id=>["Yes","Maybe","No"].map(v=>[v,votes.filter(x=>x.actor===id&&x.vote===v).length]).filter(x=>x[1]).map(x=>x[1]+" "+x[0].toLowerCase()).join(", ");
async function openVotes(i){
 voting=i;const f=$("vf"),all=votes.filter(x=>x.actor===i.id),mine=all.find(x=>x.by===me);f.reset();
 if(mine){f.elements.vote.value=mine.vote;f.elements.note.value=mine.note}
 $("vname").textContent=i.name;$("vlist").replaceChildren();$("vdlg").showModal();
 let ps={};try{ps=people?await people.profiles(all.map(x=>x.by)):{}}catch(e){}
 if(voting!==i)return;
 $("vlist").replaceChildren(...all.map(x=>el("p",(x.by===me?"You":ps[x.by]?.name||"A colleague")+": "+x.vote+(x.note?". "+x.note:""))));
}
const rank=n=>{const l=custom.find(c=>c.id==="_order")?.list||[],x=l.indexOf(n);return x<0?1e6:x};
const sorted=a=>a.sort((x,y)=>rank(x)-rank(y));
const mains=()=>sorted([...new Set([...BASE,...custom.filter(c=>c.name&&!c.parent).map(c=>c.name)])]);
const kids=p=>sorted(custom.filter(c=>c.parent===p).map(c=>c.name));
const parentOf=n=>custom.find(c=>c.name===n)?.parent||n;
const names=()=>mains().flatMap(p=>[p,...kids(p)]);
const siblings=()=>parentOf(tab)===tab?mains():kids(parentOf(tab));
function reorder(name,target){
 const g=parentOf(name)===name?mains():kids(parentOf(name)),from=g.indexOf(name),to=g.indexOf(target);
 if(from<0||to<0||from===to)return;
 g.splice(to,0,g.splice(from,1)[0]);
 saveCat({id:"_order",list:[...g,...names().filter(n=>!g.includes(n))]});
}
function swipeTab(b,name){
 let x=null;
 b.onpointerdown=e=>{if(e.button)return;x=e.clientX;b.setPointerCapture(e.pointerId)};
 b.onpointermove=e=>{if(x!==null)b.style.transform=`translateX(${e.clientX-x}px)`};
 b.onpointercancel=()=>{x=null;b.style.transform=""};
 b.onpointerup=e=>{if(x===null)return;const dx=e.clientX-x;x=null;b.style.transform="";if(Math.abs(dx)<25)return;
  const g=parentOf(name)===name?mains():kids(parentOf(name));
  const hit=document.elementsFromPoint(e.clientX,e.clientY).find(n=>n!==b&&g.includes(n.dataset.cat));
  reorder(name,hit?hit.dataset.cat:g[g.indexOf(name)+(dx>0?1:-1)])};
}
const where=i=>names().includes(i.status)?i.status:"Longlist";
const members=i=>{const n=names(),l=(Array.isArray(i.lists)&&i.lists.length?i.lists:[i.status]).filter(x=>x&&n.includes(x));return l.length?[...new Set(l)]:["Longlist"]};
const labelOf=n=>parentOf(n)===n?n:parentOf(n)+" / "+n;
function move(i,to){
 if(!to)return;
 const cur=members(i),before={lists:cur,status:where(i)};
 if(cur.includes(to)&&where(i)===to)return;
 const lists=cur.includes(to)?cur:[...cur,to],it=items.find(x=>x.id===i.id);
 if(it){it.lists=lists;it.status=to;render()}
 save({id:i.id,lists,status:to},false,true);
 $("undo").textContent="Added to “"+to+"”"+(cur.length?", still in "+cur.map(labelOf).join(", "):"")+". Undo";$("toast").hidden=false;
 $("undo").onclick=()=>{const it2=items.find(x=>x.id===i.id);if(it2){it2.lists=before.lists;it2.status=before.status;render()}save({id:i.id,...before},false,true);$("toast").hidden=true};
 clearTimeout(timer);timer=setTimeout(()=>$("toast").hidden=true,7000);
}
function leaveList(ids,listName){
 let skipped=0,n=0;
 for(const id of ids){const it=items.find(x=>x.id===id);if(!it)continue;
  const keep=members(it).filter(m=>!(m===listName||parentOf(m)===listName));
  if(!keep.length){skipped++;continue}
  it.lists=keep;if(!keep.includes(it.status))it.status=keep[0];n++;
  save({id,lists:keep,status:it.status},false,true)}
 render();
 $("msg").textContent=(n?"Removed "+n+" actor"+(n>1?"s":"")+" from “"+listName+"”. ":"")+(skipped?skipped+" stayed, because that is their only list. Add them to another list first, or remove them from the board.":"");
}
const key=i=>{if(i.pos!==undefined)return i.pos;const [t,n]=i.id.slice(1).split("-");return Number(t)+(Number(n)||0)/10000};
const ordered=a=>[...a].sort((x,y)=>key(x)-key(y));
function place(i,targetId){
 if($("sort").value){$("msg").textContent="Set sorting to “Our own order” to rearrange actors.";return}
 const all=ordered(items),from=all.findIndex(x=>x.id===i.id),to=all.findIndex(x=>x.id===targetId);
 if(from<0||to<0||from===to)return;
 const rest=all.filter(x=>x.id!==i.id),at=rest.findIndex(x=>x.id===targetId)+(from<to?1:0),prev=rest[at-1],next=rest[at];
 const pos=prev&&next?(key(prev)+key(next))/2:prev?key(prev)+1:key(next)-1,it=items.find(x=>x.id===i.id);
 if(it){it.pos=pos;render()}
 save({id:i.id,pos},false,true);
}
const FIL=["fg","fmin","fmax","fcity","flang","fskill","fdfrom","fdto"];
const freeFor=(i,a,b)=>(i.availFrom||i.availTo)&&(!i.availFrom||i.availFrom<=a)&&(!i.availTo||i.availTo>=b);
function passes(i){
 const [g,min,max,city,lang,skill,dfrom,dto]=FIL.map(k=>$(k).value.trim().toLowerCase()),age=parseInt(i.age,10),has=(v,q)=>!q||(v||"").toLowerCase().includes(q);
 return(!g||(i.gender||"").toLowerCase()===g)&&(!min||age>=+min)&&(!max||age<=+max)&&has(i.city,city)&&has(i.languages,lang)&&has(i.skills,skill)&&(!(dfrom||dto)||freeFor(i,dfrom||dto,dto||dfrom));
}
function sortList(a){
 const how=$("sort").value,age=(i,none)=>parseInt(i.age,10)||none,yes=i=>votes.filter(v=>v.actor===i.id&&v.vote==="Yes").length;
 const by={name:(x,y)=>x.name.localeCompare(y.name),young:(x,y)=>age(x,999)-age(y,999),old:(x,y)=>age(y,0)-age(x,0),new:(x,y)=>parseInt(y.id.slice(1),10)-parseInt(x.id.slice(1),10),votes:(x,y)=>yes(y)-yes(x)}[how];
 return by?ordered(a).sort(by):ordered(a);
}
function drag(pic,card,i){
 let x,y,on=false,moved=false,moved0=false;
 let raf=0,last=null;
 const reset=()=>{on=false;cancelAnimationFrame(raf);card.classList.remove("dragging");card.style.transform=card.style.zIndex="";document.querySelectorAll(".over,.target").forEach(e=>e.classList.remove("over","target"))};
 const tabAt=e=>document.elementsFromPoint(e.clientX,e.clientY).find(n=>n.dataset.cat);
 pic.onpointerdown=e=>{if(e.button)return;moved=false;moved0=false;on=true;x=e.clientX;y=e.clientY};
 pic.onpointermove=e=>{if(!on)return;
  if(!moved0){const ddx=e.clientX-x,ddy=e.clientY-y;if(Math.hypot(ddx,ddy)<8)return;if(e.pointerType==="touch"&&Math.abs(ddy)>Math.abs(ddx)){on=false;return}moved0=true;try{pic.setPointerCapture(e.pointerId)}catch(_){}}
  last=e;if(raf)return;raf=requestAnimationFrame(()=>{raf=0;if(!on||!last)return;e=last;
  const dx=e.clientX-x,dy=e.clientY-y;card.classList.add("dragging");card.style.zIndex=4;
  card.style.transform=`translate3d(${dx}px,${dy}px,0) rotate(${Math.max(-6,Math.min(6,dx/40))}deg) scale(1.04)`;
  const under=document.elementsFromPoint(e.clientX,e.clientY),t=under.find(n=>n.dataset.cat),h=under.map(n=>n.closest("article")).find(n=>n&&n!==card);
  document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("over",b===t));
  document.querySelectorAll("article.target").forEach(n=>{if(n!==h||t)n.classList.remove("target")});if(h&&!t)h.classList.add("target")})};
 pic.onpointercancel=reset;
 pic.onclick=()=>{if(!moved)open(i)};
 pic.onpointerup=e=>{if(!on)return;const t=tabAt(e),dx=e.clientX-x,dy=e.clientY-y;moved=Math.hypot(dx,dy)>6;
  const hit=document.elementsFromPoint(e.clientX,e.clientY).map(n=>n.closest("article")).find(n=>n&&n!==card);reset();
  if(t)return move(i,t.dataset.cat);
  if(Math.hypot(dx,dy)<30)return;
  const ids=[...document.querySelectorAll("article")].map(n=>n.dataset.id);
  place(i,hit?hit.dataset.id:ids[ids.indexOf(i.id)+(dx>0?1:-1)])};
}
async function exportPdf(list,title,sections){
 const lib=window.jspdf&&window.jspdf.jsPDF;
 if(!lib){$("msg").textContent="The PDF tool could not load. Check your connection and reload.";return}
 if(!list.length){$("msg").textContent="There are no actors to export in this view.";return}
 $("msg").textContent="Making your PDF…";
 const doc=new lib({unit:"mm",format:"a4"}),W=210,H=297,M=14,TX=M+40,TW=W-M-TX-4;
 const head=()=>{doc.setFont("helvetica","bold");doc.setFontSize(17);doc.text(title,M,M+5);doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(90);
  doc.text(list.length+" actor"+(list.length>1?"s":"")+" · "+new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"}),M,M+11);doc.setTextColor(0);return M+17};
 let y=head();
 const entries=sections?sections.flatMap(sc=>[{head:sc.name,n:sc.list.length},...sc.list]):list;
 for(const i of entries){
  if(i.head){if(y+16>H-M){doc.addPage();y=M}doc.setFont("helvetica","bold");doc.setFontSize(13);doc.setTextColor(0);doc.text(i.head+" ("+i.n+")",M,y+6);doc.setDrawColor(0);doc.line(M,y+8,W-M,y+8);y+=13;continue}
  const rows=[["Role",i.role],["Age",i.age],["Gender",i.gender],["City",i.city],["Height",i.height],["Sizes",sizeText(i)],["Languages",i.languages],["Skills",i.skills],["Availability",availText(i)],["Contact",i.contact],["Link",i.link],["Votes",tally(i.id)],["Comments",votes.filter(v=>v.actor===i.id&&v.note).map(v=>v.vote+": "+v.note).join("\n")],["Material",linksText(i)],["Contact log",logText(i)],["Notes",i.notes]].filter(x=>x[1]);
  doc.setFontSize(9);
  const lines=rows.map(([k,v])=>doc.splitTextToSize(String(v),TW-24));
  const h=Math.max(48,12+lines.reduce((n,l)=>n+l.length*4.4+1.2,0)+4);
  if(y+h>H-M){doc.addPage();y=M}
  doc.setDrawColor(150);doc.rect(M,y,W-2*M,h);
  if(i.img&&i.img.startsWith("data:image/")){try{const pr=doc.getImageProperties(i.img),k=Math.min(34/pr.width,h-8>42?42/pr.height:(h-8)/pr.height),w=pr.width*k,hh=pr.height*k;doc.addImage(i.img,"JPEG",M+3+(34-w)/2,y+4,w,hh)}catch(e){}}
  doc.setFont("helvetica","bold");doc.setFontSize(12);doc.text(String(i.name),TX,y+7);
  doc.setFontSize(9);let ty=y+13;
  rows.forEach(([k,v],n)=>{doc.setFont("helvetica","bold");doc.text(k,TX,ty);doc.setFont("helvetica","normal");doc.text(lines[n],TX+24,ty);ty+=lines[n].length*4.4+1.2});
  y+=h+4;
 }
 const slug=title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""),name=(slug.startsWith("casting")?"":"casting-")+slug+"-"+new Date().toISOString().slice(0,10)+".pdf";
 try{
  const dl=await window.claude?.use("downloads").catch(()=>null);
  if(dl)await dl.save({filename:name,data:doc.output("blob")});else doc.save(name);
  $("msg").textContent="";
 }catch(e){$("msg").textContent=e&&e.code==="declined"?"The PDF was not saved.":"The PDF could not be saved. Try again."}
}
function stamp(){return new Date().toLocaleString("en-GB",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}).replace(/[\/:,]/g,"").replace(/\s+/g,"-")}
function ask(o){return new Promise(res=>{
 const d=$("xdlg");$("xtitle").textContent=o.title;$("xbody").textContent=o.body;
 $("xnamewrap").hidden=o.name==null;$("xsavewrap").hidden=!o.save;$("xlabel").textContent=o.label||"Name for the saved file";$("xname").maxLength=o.max||60;if(o.name!=null)$("xname").value=o.name;$("xsave").checked=true;$("xok").textContent=o.ok;
 const onClose=()=>res({ok:false}),done=v=>{d.removeEventListener("close",onClose);d.close();res(v)};
 $("xok").onclick=()=>done({ok:true,name:($("xname").value.trim()||(o.name!=null?o.name:"casting-board")),save:$("xsave").checked});
 $("xcancel").onclick=()=>done({ok:false});
 d.showModal();setTimeout(()=>d.addEventListener("close",onClose,{once:true}),0)})}
async function saveFile(name,blob){
 const dl=await window.claude?.use("downloads").catch(()=>null);
 if(dl){await dl.save({filename:name,data:blob});return}
 const u=URL.createObjectURL(blob),a=el("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
async function saveBoardFile(label){
 try{const data={app:"casting-board",version:1,name:label,savedAt:new Date().toISOString(),actors:items,categories:custom,roles:roleDocs,votes};
  await saveFile(label.replace(/[^a-z0-9._-]+/gi,"-").replace(/^-|-$/g,"")+".json",new Blob([JSON.stringify(data)],{type:"application/json"}));return true}
 catch(e){$("msg").textContent="The file could not be saved, so nothing was changed.";return false}}
async function logContact(i){
 const r=await ask({title:"Log contact: "+i.name,body:"What happened? For example: called the agent, sent the offer, waiting for a reply.",name:"",label:"Note",max:300,ok:"Save entry"});
 if(!r.ok||!r.name)return;
 await save({id:i.id,log:[...(i.log||[]),{at:new Date().toISOString(),text:r.name}].slice(-40)},false,true)}
async function wipeBoard(){
 for(const v of votes.slice()){if(vcol)await vcol.doc(v.id).delete().catch(()=>{})}
 if(!vcol){votes=[];try{localStorage.setItem("votes","[]")}catch(e){}}
 for(const i of items.slice())await save(i,true);
}
async function resetFlow(){
 const r1=await ask({title:"Reset the casting board?",body:"This removes all "+items.length+" actors and "+votes.length+" votes for everyone who uses the board. Your categories and roles stay.\n\nYou can save the current board to a file first, and load that file again later.",name:"casting-board-"+stamp(),save:true,ok:"Continue"});
 if(!r1.ok)return;
 const r2=await ask({title:"Are you really sure?",body:"All "+items.length+" actors disappear for everyone straight away.\n"+(r1.save?"The current board is saved as \""+r1.name+".json\" first.":"The current board will NOT be saved."),ok:"Yes, reset now"});
 if(!r2.ok)return;
 if(r1.save&&!(await saveBoardFile(r1.name))){$("msg").textContent="Saving the file didn’t work, so the board was not reset.";return}
 quiet=true;await wipeBoard();quiet=false;logAct("reset the board");$("msg").textContent="The board has been reset.";render();
}
async function loadFlow(file){
 let d;try{d=JSON.parse(await file.text())}catch(e){}
 if(!d||d.app!=="casting-board"||!Array.isArray(d.actors)){$("msg").textContent="That file isn’t a saved casting board.";return}
 const v=d.votes||[];
 const r1=await ask({title:"Load “"+(d.name||file.name)+"”?",body:"This file has "+d.actors.length+" actors and "+v.length+" votes. Loading replaces the current "+items.length+" actors and "+votes.length+" votes for everyone. Categories and roles from the file are added.\n\nSave the current board first, so you can come back to it.",name:"before-load-"+stamp(),save:true,ok:"Continue"});
 if(!r1.ok)return;
 const r2=await ask({title:"Are you really sure?",body:"The current board will be replaced by "+d.actors.length+" actors from the file.",ok:"Yes, load it"});
 if(!r2.ok)return;
 if(r1.save&&!(await saveBoardFile(r1.name))){$("msg").textContent="Saving the current board didn’t work, so nothing was loaded.";return}
 quiet=true;await wipeBoard();
 for(const c of d.categories||[])await saveCat(c);
 for(const x of d.roles||[])await saveRole(x);
 for(const a of d.actors)await save(a);quiet=false;logAct("loaded the board file “"+(d.name||file.name)+"”");
 for(const x of v){if(vcol)await vcol.doc(x.id).set(x).catch(()=>{});else votes.push(x)}
 if(!vcol){try{localStorage.setItem("votes",JSON.stringify(votes))}catch(e){}}
 $("msg").textContent="Loaded “"+(d.name||file.name)+"”.";render();
}
function luaShow(){
 if(document.querySelector(".lua"))return;
 const o=el("div","","lua");o.setAttribute("role","img");o.setAttribute("aria-label","A cartoon oyster crawls out of the sea and turns into a very stylish heron");
 o.innerHTML=`<div class="skip">click to skip</div>
 <div class="oy"><svg viewBox="0 0 100 70" aria-hidden="true"><g class="leg"><line x1="22" y1="58" x2="14" y2="68" stroke="#7b6a4f" stroke-width="3" stroke-linecap="round"/></g><g class="leg" style="animation-delay:.12s"><line x1="38" y1="60" x2="34" y2="70" stroke="#7b6a4f" stroke-width="3" stroke-linecap="round"/></g><g class="leg"><line x1="62" y1="60" x2="66" y2="70" stroke="#7b6a4f" stroke-width="3" stroke-linecap="round"/></g><g class="leg" style="animation-delay:.12s"><line x1="78" y1="58" x2="86" y2="68" stroke="#7b6a4f" stroke-width="3" stroke-linecap="round"/></g>
  <ellipse cx="50" cy="46" rx="44" ry="18" fill="#d8c9aa"/><path d="M6 44C10 14 90 14 94 44Z" fill="#b9a784"/><path d="M20 40C28 24 36 22 40 24M50 38C50 24 54 20 58 20M70 40C74 28 80 26 84 28" stroke="#8d7c5a" stroke-width="2" fill="none"/><circle cx="50" cy="42" r="6" fill="#fff"/>
  <line x1="36" y1="22" x2="34" y2="8" stroke="#8d7c5a" stroke-width="2"/><line x1="64" y1="22" x2="66" y2="8" stroke="#8d7c5a" stroke-width="2"/><circle cx="34" cy="7" r="5" fill="#fff"/><circle cx="66" cy="7" r="5" fill="#fff"/><circle cx="35" cy="7" r="2.2" fill="#111"/><circle cx="67" cy="7" r="2.2" fill="#111"/></svg></div>
 <div class="flash"></div>
 <div class="heron"><svg viewBox="0 0 140 260" aria-hidden="true"><line x1="62" y1="168" x2="58" y2="246" stroke="#e8b84a" stroke-width="3"/><line x1="80" y1="168" x2="90" y2="246" stroke="#e8b84a" stroke-width="3"/><path d="M52 246h14M84 246h18" stroke="#e8b84a" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="70" cy="140" rx="34" ry="42" fill="#8fa3b8"/><path d="M46 126C34 150 52 184 78 176 98 160 96 130 90 118Z" fill="#6f8399"/>
  <path d="M70 108C38 92 104 72 68 40" stroke="#8fa3b8" stroke-width="12" fill="none" stroke-linecap="round"/><ellipse cx="68" cy="94" rx="22" ry="8" fill="#d8213c" transform="rotate(-18 68 94)"/>
  <circle cx="68" cy="36" r="12" fill="#e6ecf3"/><polygon points="78,32 128,40 78,45" fill="#f2b630"/><path d="M60 26C46 18 42 8 30 10" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="66" cy="33" rx="8" ry="5" fill="#111"/><ellipse cx="80" cy="35" rx="6" ry="4.5" fill="#111"/><path d="M58 33L50 30M72 34L74 34" stroke="#111" stroke-width="2"/><path d="M60 29l-4-4M65 28l-2-5" stroke="#111" stroke-width="1.5"/>
  <path d="M82 46Q92 52 100 46" stroke="#d8213c" stroke-width="2" fill="none"/></svg></div>
 <svg class="crack" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M50 52L38 30 30 8M50 52L66 36 88 22M50 52L58 74 52 96M50 52L30 62 6 58M50 52L72 60 94 78" stroke="#fff" stroke-width=".5" fill="none" opacity=".9"/></svg>
 <div class="bub" id="luabub"></div>
 <div class="sea"><svg viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M0 22q25-20 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0V60H0Z" fill="#2c7bb6"/></svg><svg viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M0 30q25 16 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0V60H0Z" fill="#5fb0e0"/></svg></div>`;
 document.body.append(o);
 const say=t=>{const b=$("luabub");if(!b)return;b.classList.remove("on");setTimeout(()=>{b.textContent=t;b.classList.add("on")},200)};
 const T=[];const at=(ms,f)=>T.push(setTimeout(()=>{if(o.isConnected)f()},ms));
 const end=()=>{T.forEach(clearTimeout);clearInterval(hearts);o.remove()};
 o.onclick=end;
 let hearts=0;
 const reduce=matchMedia("(prefers-reduced-motion:reduce)").matches;
 at(60,()=>o.classList.add("st1"));
 at(3700,()=>{o.classList.add("st2")});
 at(4600,()=>say("Oh. Hello, you."));
 at(6400,()=>{o.classList.add("st3");say("Yes, you. Behind the screen.")});
 at(8800,()=>say("Lovely casting board. Am I in it?"));
 at(11000,()=>{o.classList.remove("st3","st4");o.classList.add("st5");say("Call my agent.");
  hearts=setInterval(()=>{const h=el("span","♥","heart");const hr=o.querySelector(".heron").getBoundingClientRect();h.style.left=(hr.left+40)+"px";h.style.top=(hr.top+90)+"px";o.append(h);setTimeout(()=>h.remove(),1700)},220)});
 at(14400,end);
}
function refreshPicked(){
 $("picked").hidden=!picked.size;$("pn").textContent=picked.size+" selected";$("rm").textContent="Remove selected";
 $("all").textContent=lastList.length&&lastList.every(x=>picked.has(x.id))?"Deselect all":"Select all shown";
 document.querySelectorAll("#board article").forEach(a=>{const c=a.querySelector(".tick input");if(c)c.checked=picked.has(a.dataset.id)});
}
const IMPORT_FIELDS=[["","Ignore this column"],["name","Name"],["first","First name"],["last","Last name"],["role","Role"],["age","Age"],["dob","Date of birth"],["gender","Gender"],["city","City"],["height","Height"],["languages","Languages"],["skills","Skills"],["sizeClothing","Clothing size"],["sizeShoe","Shoe size"],["chest","Chest (cm)"],["waist","Waist (cm)"],["hips","Hips (cm)"],["contact","Contact (email, phone, agency)"],["avail","Availability (text)"],["from","Available from"],["until","Available until"],["link","Profile link"],["material","Link to showreel or self-tape"],["notes","Notes (with the question as heading)"]];
const IMPORT_GUESS=[[/^(timestamp|tijdstempel)/i,""],[/foto|photo|headshot|pasfoto|upload|afbeelding/i,""],[/voornaam|first ?name/i,"first"],[/achternaam|last ?name|surname|family/i,"last"],[/^(volledige |full )?(naam|name)/i,"name"],[/geboorte|birth|dob/i,"dob"],[/leeftijd|^age/i,"age"],[/geslacht|gender|sekse/i,"gender"],[/woonplaats|^stad|city|plaats|town/i,"city"],[/lengte|height/i,"height"],[/talen|language/i,"languages"],[/vaardigh|skills|talent|special/i,"skills"],[/schoenmaat|shoe/i,"sizeShoe"],[/kledingmaat|clothing|confectie|^maat/i,"sizeClothing"],[/borst|chest|bust/i,"chest"],[/taille|waist|broek/i,"waist"],[/heup|hips/i,"hips"],[/beschikbaar.*(vanaf|from|start)|available from|^vanaf/i,"from"],[/beschikbaar.*(tot|until|end)|available until|tot en met|^tot/i,"until"],[/beschikbaar|available|agenda|planning/i,"avail"],[/showreel|self.?tape|video|vimeo|youtube|demo/i,"material"],[/mail|telefoon|phone|mobiel|agent|bureau|agency|contact/i,"contact"],[/link|website|imdb|profiel|url|portfolio/i,"link"],[/rol$|^rol|role|part/i,"role"],[/opmerking|notes|toelichting|motivatie|extra|comment|ervaring|experience|opleiding|training|background|achtergrond/i,"notes"]];
function parseCSV(text){
 text=text.replace(/^\uFEFF/,"");
 const first=text.split(/\r?\n/)[0]||"",cnt=c=>first.split(c).length-1,delim=cnt("\t")>0?"\t":cnt(";")>cnt(",")?";":",";
 const rows=[];let row=[],cell="",q=false;
 for(let i=0;i<text.length;i++){const ch=text[i];
  if(q){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=ch}
  else if(ch==='"')q=true;
  else if(ch===delim){row.push(cell);cell=""}
  else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&text[i+1]==="\n")i++;row.push(cell);rows.push(row);row=[];cell=""}
  else cell+=ch}
 if(cell!==""||row.length){row.push(cell);rows.push(row)}
 return rows.filter(r=>r.some(c=>String(c).trim()));
}
const normGender=v=>{const t=String(v).trim().toLowerCase();if(!t)return"";if(/^(v|f|w|vrouw|female|woman|meisje)/.test(t))return"Female";if(/^(m|man|male|jongen)/.test(t))return"Male";if(/non|binair|^x/.test(t))return"Non-binary";return"Other"};
const normHeight=v=>{const m=String(v).trim().replace(",",".").match(/(\d+(?:\.\d+)?)/);if(!m)return"";let n=parseFloat(m[1]);if(n<3)n=n*100;return Math.round(n)+" cm"};
const toISO=v=>{const t=String(v).trim();let m=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return m[1]+"-"+m[2].padStart(2,"0")+"-"+m[3].padStart(2,"0");m=t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/);return m?m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0"):""};
const ageFrom=iso=>{const d=new Date(iso+"T00:00");if(isNaN(d))return"";const n=new Date();let a=n.getFullYear()-d.getFullYear();if(n<new Date(n.getFullYear(),d.getMonth(),d.getDate()))a--;return a>0&&a<110?String(a):""};
const httpsify=v=>{const t=String(v).trim();if(/^https:\/\//i.test(t))return t;if(/^http:\/\//i.test(t))return"https://"+t.slice(7);return/^(www\.|[a-z0-9-]+\.[a-z]{2,}\/)/i.test(t)?"https://"+t:""};
let importTable=[];
function buildActor(row,head,map,opts){
 const g=k=>map.map((f,i)=>f===k?String(row[i]||"").trim():"").filter(Boolean);
 const name=(g("name")[0]||[g("first").join(" "),g("last").join(" ")].filter(Boolean).join(" ")).trim();
 if(!name)return null;
 const dob=toISO(g("dob")[0]||""),ageTxt=(g("age")[0]||"").match(/\d+/);
 const a={name,role:g("role")[0]||opts.role||"",status:opts.list,lists:[opts.list],
  age:ageTxt?ageTxt[0]:(dob?ageFrom(dob):""),gender:normGender(g("gender")[0]||""),city:g("city")[0]||"",height:g("height")[0]?normHeight(g("height")[0]):"",
  languages:g("languages").join(", "),skills:g("skills").join(", "),contact:g("contact").join(", "),avail:g("avail").join(" · "),
  sizeClothing:g("sizeClothing")[0]||"",sizeShoe:g("sizeShoe")[0]||"",chest:g("chest")[0]||"",waist:g("waist")[0]||"",hips:g("hips")[0]||"",availFrom:toISO(g("from")[0]||""),availTo:toISO(g("until")[0]||""),link:g("link").map(httpsify).find(Boolean)||""};
 const links=[];map.forEach((f,i)=>{if(f==="material"){const u=httpsify(row[i]||"");if(u)links.push({label:String(head[i]).slice(0,40)||"Material",url:u})}});
 if(links.length)a.links=links;
 const notes=[];map.forEach((f,i)=>{const v=String(row[i]||"").trim();if(f==="notes"&&v)notes.push(String(head[i]).trim()+": "+v)});
 a.notes=notes.join("\n");
 return a;
}
function showImport(step){$("im1").hidden=step!==1;$("im2").hidden=step!==2}
function drawImportMap(){
 const head=importTable[0],rows=importTable.slice(1);
 $("imsum").textContent=rows.length+" row"+(rows.length===1?"":"s")+" found. Choose what each column is. The first rows are shown as examples.";
 $("immap").replaceChildren(...head.map((h,i)=>{
  const row=el("div","","maprow"),sel=el("select");sel.dataset.col=i;
  IMPORT_FIELDS.forEach(([v,l])=>sel.add(new Option(l,v)));
  const guess=(IMPORT_GUESS.find(([re])=>re.test(String(h).trim()))||[0,""])[1];sel.value=guess;
  row.append(el("strong",String(h).slice(0,70)),el("small",rows.slice(0,2).map(r=>String(r[i]||"").slice(0,40)).filter(Boolean).join(" · ")),sel);return row}));
 $("imlist").replaceChildren(...names().map(n=>new Option(labelOf(n),n)));$("imlist").value=names().includes(tab)?tab:"Longlist";
 $("imrole").replaceChildren(new Option("No role",""),...roleList().map(x=>new Option(x,x)));$("imrole").value=roleList().includes($("role").value)?$("role").value:"";
}
function glide(before){
 if(!window.matchMedia||matchMedia("(prefers-reduced-motion:reduce)").matches)return;
 const moved=[];
 document.querySelectorAll("#board article").forEach(n=>{const o=before.get(n.dataset.id);if(!o)return;const b=n.getBoundingClientRect(),dx=o.left-b.left,dy=o.top-b.top;
  if(Math.abs(dx)>1||Math.abs(dy)>1){n.style.transition="none";n.style.transform=`translate(${dx}px,${dy}px)`;moved.push(n)}});
 if(!moved.length)return;
 void document.body.offsetWidth;
 requestAnimationFrame(()=>moved.forEach(n=>{n.style.transition="transform .38s cubic-bezier(.2,.8,.2,1)";n.style.transform="";setTimeout(()=>{n.style.transition=""},420)}));
}
function render(){
 const n=names();if(!n.includes(tab))tab="Longlist";try{localStorage.setItem("tab",tab)}catch(e){}
 const roles=roleList(),cur=$("role").value;
 $("role").replaceChildren(new Option("All roles",""),...roles.map(r=>new Option(r,r)));
 $("role").value=roles.includes(cur)?cur:"";
 if($("rdlg").open)renderRoles();
 $("v3n").textContent=String(items.length).padStart(6,"0");
 const r=$("role").value,q=$("q").value.toLowerCase();
 const shown=items.filter(i=>(!r||i.role===r)&&[i.name,i.notes,i.city,i.languages,i.skills,i.role].join(" ").toLowerCase().includes(q)&&passes(i));
 const on=FIL.filter(k=>$(k).value).length;$("fsum").textContent="Filter and sort"+(on?" ("+on+")":"");
 const btn=(label,s,on)=>{const b=el("button",label,on?"on":"");b.dataset.cat=s;b.onclick=()=>{tab=s;render()};if(!label.startsWith("All "))swipeTab(b,s);return b};
 const inside=(i,s)=>members(i).some(m=>m===s||parentOf(m)===s),count=s=>shown.filter(i=>inside(i,s)).length,p=parentOf(tab);
 const plain=items.filter(i=>[i.name,i.notes,i.city,i.languages,i.skills,i.role].join(" ").toLowerCase().includes(q)&&passes(i));
 const item=(label,num,on,fn)=>{const b=el("button","",on?"on":"");b.append(el("span",label),el("span",String(num)));b.onclick=e=>{e.stopPropagation();openMenu=null;fn();render()};return b};
 $("tabs").replaceChildren(...mains().map(m=>{
  const g=el("div","","group"),isOn=m===p,tag=isOn&&r?" · "+r:"";
  const b=btn(m+tag+" "+count(m)+" ▾",m,isOn);b.setAttribute("aria-haspopup","true");b.setAttribute("aria-expanded",String(openMenu===m));
  b.onclick=()=>{if(tab!==m){tab=m;openMenu=null}else openMenu=openMenu===m?null:m;render()};b.title=tab===m?"Click again for the role list":"";g.append(b);
  if(openMenu===m){
   const pop=el("div","","pop"),inM=plain.filter(i=>inside(i,m));
   pop.append(item("All roles",inM.length,isOn&&!r&&tab===m,()=>{tab=m;$("role").value=""}),
    ...roles.map(x=>item(x,inM.filter(i=>i.role===x).length,isOn&&r===x&&tab===m,()=>{tab=m;$("role").value=x})));
   if(kids(m).length){pop.append(el("small","Subcategories"));
    pop.append(...kids(m).map(k=>item(k,count(k),k===tab,()=>{tab=k})))}
   g.append(pop)}
  return g}));
 const ghostOf=i=>!inside(i,tab)&&picked.has(i.id)&&[...(lingering.get(i.id)||[])].some(n=>n===tab||parentOf(n)===tab);
 const list=sortList(shown.filter(i=>inside(i,tab)||ghostOf(i)));lastList=list.filter(i=>inside(i,tab));lastTitle=tab+(r?" · "+r:"");
 const open_=new Set([...document.querySelectorAll("details[open]")].map(d=>d.dataset.id));
 for(const id of picked)if(!list.some(i=>i.id===id))picked.delete(id);
 for(const id of [...lingering.keys()])if(!picked.has(id))lingering.delete(id);
 const showPicked=refreshPicked;showPicked();
 const sig2=n.join("|");if($("to").dataset.sig!==sig2){const keep=$("to").value;$("to").replaceChildren(...n.map(s=>new Option(labelOf(s),s)));if(n.includes(keep))$("to").value=keep;$("to").dataset.sig=sig2}
 side=viewMode==="side";
 $("board").className=viewMode==="side"?"side":"";$("view").textContent=viewMode==="grid"?"Profile view":"Grid view";
 const magLook=document.documentElement.dataset.look==="mag";
 $("mast").hidden=$("latest").hidden=$("ticker").hidden=!magLook;
 if(magLook){
  const nIn=lastList.length;
  $("mtitle").textContent=tab;$("mline").textContent=nIn+" actor"+(nIn===1?"":"s")+" in this list. Updated "+new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"});
  const tk=["Casting board",items.length+" actors",...mains().map(m=>m+" "+count(m))].join("   ✦   ")+"   ✦   ";$("ticker").firstChild.textContent=tk.repeat(4);
  const idTime=i=>parseInt(String(i.id).slice(1),10)||0,fresh=[...items].sort((x,y)=>idTime(y)-idTime(x)).slice(0,6);
  $("latest").replaceChildren(el("h3","Latest added"),...fresh.map(i=>{const row=el("button","","lrowbtn");row.type="button";
   if(i.img&&i.img.startsWith("data:image/")){const t=el("img");t.src=i.img;t.alt="";row.append(t)}else row.append(el("span",i.name.slice(0,1).toUpperCase(),"lph"));
   const tx=el("span","","ltx");tx.append(el("b",i.name),el("small",idTime(i)?new Date(idTime(i)).toLocaleDateString("en-GB"):""));row.append(tx);row.onclick=()=>open(i);return row}));
 }
 const before=new Map([...document.querySelectorAll("#board article")].map(n=>[n.dataset.id,n.getBoundingClientRect()]));
 $("board").replaceChildren(...list.map(i=>{
  const a=el("article");a.dataset.id=i.id;if(!inside(i,tab))a.classList.add("ghost");const pic=el("div","","pic"),box=el("div","","in");
  if(i.img&&i.img.startsWith("data:image/")){let c=imgCache.get(i.id);if(!c||c.src!==i.img){const e2=el("img");e2.src=i.img;e2.alt=i.name;e2.decoding="async";c={src:i.img,el:e2};imgCache.set(i.id,c)}c.el.style.objectPosition=(i.fx??50)+"% "+(i.fy??25)+"%";pic.append(c.el)}else pic.textContent=i.name.slice(0,1).toUpperCase();
  const more=el("details","","more");more.dataset.id="m"+i.id;more.open=open_.has("m"+i.id);more.append(el("summary","Info"));
  if(magLook){const k=el("div","","kicker");[i.role,...members(i).map(labelOf)].filter(Boolean).slice(0,3).forEach(t=>k.append(el("span",t,"chip")));box.append(k)}box.append(el("b",i.name));if(magLook){const by=[i.age?i.age+" yrs":"",i.city].filter(Boolean).join(" · ");if(by)box.append(el("small",by,"byline"));if(i.notes)box.append(el("p",i.notes.replace(/\s+/g," ").slice(0,110)+(i.notes.length>110?"…":""),"deck"))}if(!inside(i,tab))box.append(el("small","Now also in "+where(i),"ghostbadge"));if(i.age)box.append(el("small","Age "+i.age));box.append(more);
  if(i.notes){const d=el("details");d.dataset.id=i.id;d.open=open_.has(i.id);d.className="notes";d.append(el("summary","Read notes"),el("p",i.notes));box.append(d)}
  const sel=el("select");sel.setAttribute("aria-label","Add "+i.name+" to a list");sel.add(new Option("Add to list…",""));n.forEach(s=>{if(!members(i).includes(s))sel.add(new Option(labelOf(s),s))});sel.value="";sel.onchange=()=>{if(sel.value)move(i,sel.value)};
  const b=el("button","Edit");b.onclick=()=>open(i);
  const dl2=el("dl");
  for(const [label,value] of [["Lists",members(i).map(labelOf).join(", ")],["Role",i.role],["Age",i.age],["Gender",i.gender],["City",i.city],["Height",i.height],["Sizes",sizeText(i)],["Languages",i.languages],["Skills",i.skills],["Availability",availText(i)],["Contact",i.contact],["Votes",tally(i.id)]])if(value)dl2.append(el("dt",label),el("dd",value));
  if(i.link&&i.link.startsWith("https://")){const l=el("a",i.link.replace(/^https:\/\/(www\.)?/,"").slice(0,40));l.href=i.link;l.target="_blank";l.rel="noopener";const dd=el("dd");dd.append(l);dl2.append(el("dt","Link"),dd)}
  if((i.links||[]).some(l=>String(l.url).startsWith("https://"))){const dd=el("dd");i.links.filter(l=>String(l.url).startsWith("https://")).forEach(l=>{const a2=el("a",l.label||"Link");a2.href=l.url;a2.target="_blank";a2.rel="noopener";dd.append(a2,el("br"))});dl2.append(el("dt","Material"),dd)}
  const lt=logText(i);if(lt){const dd=el("dd",lt);dd.style.whiteSpace="pre-line";dl2.append(el("dt","Contact log"),dd)}
  more.append(dl2);
  const ph=[i.img,...(i.photos||[])].filter(x=>x&&x.startsWith("data:image/"));
  if((i.photos||[]).length){const st=el("div","","strip");ph.forEach((src,k)=>{const t=el("img");t.src=src;t.alt=i.name+" photo "+(k+1);t.onclick=()=>showGal(ph,k);st.append(t)});more.append(st)}
  const lg=el("button","Log contact");lg.type="button";lg.onclick=()=>logContact(i);
  const ctl=el("div","","ctl");
  const v=el("button",tally(i.id)||"Vote or comment");v.onclick=()=>openVotes(i);
  const tick=el("label"),c=el("input");c.type="checkbox";c.checked=picked.has(i.id);c.onchange=()=>{c.checked?picked.add(i.id):picked.delete(i.id);if(!c.checked&&lingering.has(i.id)){render();return}showPicked()};c.setAttribute("aria-label","Select "+i.name);tick.append(c);
  const cl=el("button","Close","closebtn");cl.type="button";cl.onclick=()=>{more.open=false};ctl.append(v,sel,b,lg);if(members(i).length>1&&inside(i,tab)){const lv=el("button","Remove from this list");lv.type="button";lv.onclick=()=>leaveList([i.id],tab);ctl.append(lv)}more.append(ctl,cl);tick.className="tick";a.append(tick);if(side){
   const dl=el("dl");
   for(const [label,value] of [["Role",i.role],["Age",i.age],["Gender",i.gender],["City",i.city],["Height",i.height],["Sizes",sizeText(i)],["Languages",i.languages],["Skills",i.skills],["Availability",availText(i)],["Contact",i.contact],["Votes",tally(i.id)],["Material",linksText(i)],["Contact log",logText(i)],["Notes",i.notes]])dl.append(el("dt",label),el("dd",value||"–"));
   const opts=el("div","","row");v.textContent="Vote or comment";opts.append(sel,v,b);
   const link=more.querySelector("a");if(link)opts.append(link);
   box.replaceChildren(el("b",i.name),dl,opts);
  }
  a.append(pic,box);drag(pic,a,i);return a}));
 glide(before);
 $("rencat").hidden=!custom.some(c=>c.name===tab)||BASE.includes(tab);
 $("delcat").hidden=!(custom.some(c=>c.name===tab)&&!BASE.includes(tab)&&!kids(tab).length&&!items.some(i=>members(i).includes(tab)));
 $("crumb").textContent=parentOf(tab)===tab?tab:parentOf(tab)+" / "+tab;
 $("msg").textContent=!items.length?"The board is empty. Add the first actor you have in mind.":list.length?list.length+" of "+items.length+" actors shown":"No actors in "+tab+" for this view.";
}
function local(k){try{return JSON.parse(localStorage.getItem(k))||[]}catch(e){return[]}}
const fail=()=>{render();$("msg").textContent="That change wasn’t saved. Try again, or ask the owner for editing access."};
function noteChange(x,remove,patch,isNew,nm){
 let t=null;
 if(remove)t="removed "+nm;else if(patch){if(x.status)t="moved "+nm+" to "+x.status;else if(x.log)t="logged contact with "+nm}else t=(isNew?"added ":"updated ")+nm;
 if(t)logAct(t)}
async function save(x,remove,patch){
 const x0=x,isNew=!items.some(i=>i.id===x.id),nm=(items.find(i=>i.id===x.id)||x).name||"an actor";
 try{
  if(col){const d=col.doc(x.id);remove?await d.delete():patch?await d.update(x):await d.set(x)}
  else{if(patch)x={...items.find(i=>i.id===x.id),...x};items=items.filter(i=>i.id!==x.id);if(!remove)items.push(x);localStorage.setItem("cast",JSON.stringify(items));render()}
  noteChange(x0,remove,patch,isNew,nm);
 }catch(e){fail()}
}
const roleList=()=>{const def=[...roleDocs].filter(x=>x.name).sort((a,b)=>String(a.id).localeCompare(String(b.id))).map(x=>x.name);const extra=[...new Set(items.map(i=>i.role).filter(x=>x&&!def.includes(x)))].sort((a,b)=>a.localeCompare(b));return[...new Set([...def,...extra])]};
async function saveRole(x,remove){
 try{
  if(rcol){const d=rcol.doc(x.id);remove?await d.delete():await d.set(x)}
  else{roleDocs=roleDocs.filter(k=>k.id!==x.id);if(!remove)roleDocs.push(x);localStorage.setItem("roles",JSON.stringify(roleDocs));render()}
 }catch(e){fail()}
}
function fillRoles(keep){const sel=$("f").elements.role,l=roleList();if(keep&&!l.includes(keep))l.push(keep);
 sel.replaceChildren(new Option("Choose a role",""),...l.map(x=>new Option(x,x)));sel.value=keep||""}
function renderRoles(){
 const use=n=>items.filter(i=>i.role===n).length;
 $("rlist").replaceChildren(...roleList().map(n=>{
  const row=el("div","","row"),inp=el("input"),ren=el("button","Rename"),del=el("button","Remove"),u=use(n);
  inp.value=n;inp.maxLength=40;inp.setAttribute("aria-label","Role name");
  ren.type=del.type="button";
  ren.onclick=async()=>{const v=inp.value.trim();if(!v||v===n)return;
   if(roleList().some(x=>x!==n&&x.toLowerCase()===v.toLowerCase())){$("msg").textContent="There is already a role called "+v+".";return}
   const doc=roleDocs.find(x=>x.name===n);await saveRole({id:doc?doc.id:"r"+Date.now(),name:v});
   for(const i of items.filter(i=>i.role===n))await save({id:i.id,role:v},false,true);if($("role").value===n)$("role").value=v;render()};
  del.onclick=async()=>{
   if(u&&!del.dataset.sure){del.dataset.sure="1";del.textContent="Remove from "+u+" actor"+(u>1?"s":"")+"?";return}
   for(const i of items.filter(i=>i.role===n))await save({id:i.id,role:""},false,true);
   const doc=roleDocs.find(x=>x.name===n);if(doc)await saveRole(doc,true);
   if($("role").value===n)$("role").value="";render()};
  row.append(inp,ren,del,el("small",u?u+" in use":""));return row}));
}
function dropVotes(id){if(!vcol)return;votes.filter(v=>v.actor===id).forEach(v=>vcol.doc(v.id).delete().catch(()=>{}))}
async function removeActors(gone){
 const vs=votes.filter(v=>gone.some(g=>g.id===v.actor));
 gone.forEach(g=>dropVotes(g.id));
 for(const g of gone)await save(g,true);
 $("undo").textContent="Removed "+gone.length+" actor"+(gone.length>1?"s":"")+". Undo";$("toast").hidden=false;
 $("undo").onclick=async()=>{$("toast").hidden=true;for(const g of gone)await save(g);
  for(const v of vs){if(vcol)await vcol.doc(v.id).set(v).catch(()=>{});else if(!votes.some(x=>x.id===v.id))votes.push(v)}
  if(!vcol)try{localStorage.setItem("votes",JSON.stringify(votes))}catch(e){}
  render()};
 clearTimeout(timer);timer=setTimeout(()=>$("toast").hidden=true,8000);
}
async function saveCat(c,remove){
 try{
  if(cats){const d=cats.doc(c.id);remove?await d.delete():await d.set(c)}
  else{custom=custom.filter(k=>k.id!==c.id);if(!remove)custom.push(c);localStorage.setItem("cats",JSON.stringify(custom));render()}
 }catch(e){fail()}
}
function showFocus(src,x,y){$("fwrap").hidden=!src;if(!src)return;$("fimg").src=src;const d=$("fdot");d.hidden=x==null;d.style.left=(x??50)+"%";d.style.top=(y??25)+"%"}
$("fimg").parentNode.onclick=e=>{const b=$("fimg").getBoundingClientRect();if(!b.width)return;
 focus={x:Math.round(Math.min(100,Math.max(0,(e.clientX-b.left)/b.width*100))),y:Math.round(Math.min(100,Math.max(0,(e.clientY-b.top)/b.height*100)))};showFocus($("fimg").src,focus.x,focus.y)};
document.addEventListener("DOMContentLoaded",()=>{});
let prevUrl=null;
$("f").elements.photo.onchange=()=>{const f=$("f").elements.photo.files[0];if(prevUrl)URL.revokeObjectURL(prevUrl);prevUrl=f?URL.createObjectURL(f):null;focus=null;showFocus(prevUrl,null,null)};
const LEVELS=["Native","Fluent","Good","Basic"];
const langRows=i=>i&&Array.isArray(i.langs)&&i.langs.length?i.langs.map(x=>({...x})):(i&&i.languages?String(i.languages).split(/[,;]+/).map(t=>({name:t.trim(),level:"",note:""})).filter(x=>x.name):[]);
function langRow(r){
 const row=el("div","","lrow"),n=el("input"),l=el("select"),a=el("input"),d=el("button","✕");
 n.placeholder="Language";n.value=r.name||"";n.maxLength=40;n.className="ln";
 l.className="ll";l.add(new Option("Level",""));LEVELS.forEach(x=>l.add(new Option(x,x)));l.value=r.level||"";
 a.placeholder="Accent or dialect";a.value=r.note||"";a.maxLength=60;a.className="la";
 d.type="button";d.setAttribute("aria-label","Remove language");d.onclick=()=>row.remove();
 row.append(n,l,a,d);return row}
function drawLangs(rows){$("lrows").replaceChildren(...rows.map(langRow))}
const readLangs=()=>[...document.querySelectorAll("#lrows .lrow")].map(r=>({name:r.querySelector(".ln").value.trim(),level:r.querySelector(".ll").value,note:r.querySelector(".la").value.trim()})).filter(x=>x.name);
const langText=rows=>rows.map(r=>r.name+(r.level||r.note?" ("+[r.level.toLowerCase(),r.note].filter(Boolean).join(", ")+")":"")).join(", ");
function matRow(r){
 const row=el("div","","mrow"),a=el("input"),u=el("input"),d=el("button","✕");
 a.placeholder="Label, e.g. Showreel";a.value=r.label||"";a.maxLength=40;a.className="ml";
 u.placeholder="https://…";u.type="url";u.value=r.url||"";u.className="mu";
 d.type="button";d.setAttribute("aria-label","Remove link");d.onclick=()=>row.remove();row.append(a,u,d);return row}
const readMat=()=>[...document.querySelectorAll("#mrows .mrow")].map(r=>({label:r.querySelector(".ml").value.trim(),url:r.querySelector(".mu").value.trim()})).filter(x=>x.url.startsWith("https://"));
function drawExtra(){$("xthumbs").replaceChildren(...extra.map((src,k)=>{const w=el("span","","xt"),t=el("img"),d=el("button","✕");t.src=src;t.alt="Extra photo "+(k+1);d.type="button";d.setAttribute("aria-label","Remove photo");d.onclick=()=>{extra.splice(k,1);drawExtra()};w.append(t,d);return w}))}
function open(i){edit=i;sure=false;focus=null;showFocus(i&&i.img&&i.img.startsWith("data:image/")?i.img:"",i?i.fx:null,i?i.fy:null);const f=$("f");f.reset();$("del").hidden=!i;$("del").textContent="Remove";
 for(const k of ["name","role","age","contact","link","avail","availFrom","availTo","notes","city","height","languages","skills","gender","sizeClothing","sizeShoe","chest","waist","hips"])if(k!=="role")f.elements[k].value=i?i[k]||"":"";
 fillRoles(i?i.role:$("role").value);
 const mem=i?members(i):[tab];$("lsboxes").replaceChildren(...names().map(nm=>{const l=el("label","","lbox"),c=el("input");c.type="checkbox";c.value=nm;c.checked=mem.includes(nm);l.append(c,el("span",labelOf(nm)));return l}));
 extra=i&&i.photos?[...i.photos]:[];drawExtra();$("mrows").replaceChildren(...(i&&i.links?i.links:[]).map(matRow));
 $("dlg").showModal()}
async function shrink(file,maxW){shrink.focus=null;const b=await createImageBitmap(file),w=Math.min(maxW||400,b.width),c=el("canvas");c.width=w;c.height=b.height*w/b.width;c.getContext("2d").drawImage(b,0,0,c.width,c.height);try{if("FaceDetector"in window){const f=await new FaceDetector({fastMode:true}).detect(b);if(f.length){const bb=f[0].boundingBox;shrink.focus={x:Math.round((bb.x+bb.width/2)/b.width*100),y:Math.round((bb.y+bb.height*.4)/b.height*100)}}}}catch(e){}
 return c.toDataURL("image/jpeg",.75)}
$("f").onsubmit=async()=>{const f=$("f"),old=edit,file=f.elements.photo.files[0];
 const x={id:old?old.id:"a"+Date.now(),status:old?old.status:tab,img:old?old.img:""};
 for(const k of ["name","role","age","contact","link","avail","availFrom","availTo","notes","city","height","languages","skills","gender","sizeClothing","sizeShoe","chest","waist","hips"])x[k]=f.elements[k].value.trim();
 x.links=readMat();x.photos=extra.slice();
 let trimmed=false;while(x.photos.length&&JSON.stringify({...x,img:x.img||(old&&old.img)||""}).length>235000){x.photos.pop();trimmed=true}
 if(trimmed)setTimeout(()=>{$("msg").textContent="Some extra photos were left out to stay within the size limit."},400);
 let bad=false;try{if(file){x.img=await shrink(file);if(shrink.focus&&!focus){x.fx=shrink.focus.x;x.fy=shrink.focus.y}}}catch(e){bad=true}
 if(focus){x.fx=focus.x;x.fy=focus.y}
 const chosen=[...document.querySelectorAll("#lsboxes input:checked")].map(c=>c.value);
 x.lists=chosen.length?chosen:(old?members(old):[tab]);if(!x.lists.includes(x.status))x.status=x.lists.includes(where(old||x))?where(old||x):x.lists[0];
 if(old){if(!file||bad)delete x.img}
 await save(x,false,!!old);if(bad)$("msg").textContent="That photo couldn’t be read. Try a JPG or PNG."};
$("maddrow").onclick=()=>{const r=matRow({});$("mrows").append(r);r.querySelector(".ml").focus()};
$("xfiles").onchange=async()=>{for(const f of [...$("xfiles").files]){if(extra.length>=4){$("msg").textContent="Up to 4 extra photos per actor.";break}try{extra.push(await shrink(f,320))}catch(e){}}$("xfiles").value="";drawExtra()};
$("gprev").onclick=()=>{gi=(gi+gal.length-1)%gal.length;$("gimg").src=gal[gi]};
$("gnext").onclick=()=>{gi=(gi+1)%gal.length;$("gimg").src=gal[gi]};
$("gclose").onclick=()=>$("gdlg").close();
$("add").onclick=()=>open(null);$("cancel").onclick=()=>$("dlg").close();
$("del").onclick=()=>{if(!sure){sure=true;$("del").textContent="Confirm removal";return}removeActors([edit]);$("dlg").close()};
$("newsub").onclick=()=>{renaming=null;$("cf").querySelector(".main").textContent="Create category";$("cf").reset();under=parentOf(tab);$("cdlg").showModal()};
$("newcat").onclick=()=>{renaming=null;$("cf").querySelector(".main").textContent="Create category";under="";$("cf").reset();$("cdlg").showModal()};$("ccancel").onclick=()=>$("cdlg").close();
async function rename(c,v){
 const old=c.name;if(v===old)return;
 if(names().some(n=>n!==old&&n.toLowerCase()===v.toLowerCase())){$("msg").textContent="There is already a category called "+v+".";return}
 const moving=items.filter(i=>members(i).includes(old)),subs=custom.filter(k=>k.parent===old),list=names().map(n=>n===old?v:n);
 tab=v;await saveCat({...c,name:v});
 for(const k of subs)await saveCat({...k,parent:v});
 for(const i of moving)await save({id:i.id,lists:members(i).map(m=>m===old?v:m),status:where(i)===old?v:where(i)},false,true);
 await saveCat({id:"_order",list});
}
$("rencat").onclick=()=>{renaming=custom.find(c=>c.name===tab);if(!renaming)return;$("cf").reset();$("cf").elements.cat.value=tab;$("cf").querySelector(".main").textContent="Save name";$("cdlg").showModal()};
$("cf").onsubmit=()=>{const v=$("cf").elements.cat.value.trim();if(!v)return;if(renaming)return void rename(renaming,v);const same=names().find(s=>s.toLowerCase()===v.toLowerCase());tab=same||v;same?render():saveCat({id:"c"+Date.now(),name:v,parent:under})};
$("delcat").onclick=()=>custom.filter(c=>c.name===tab).forEach(c=>saveCat(c,true));
$("vclose").onclick=()=>$("vdlg").close();
$("vf").onsubmit=async()=>{const f=$("vf"),x={id:voting.id+"_"+me,actor:voting.id,by:me,vote:f.elements.vote.value,note:f.elements.note.value.trim()};
 try{if(vcol)await vcol.doc(x.id).set(x);else{votes=votes.filter(v=>v.id!==x.id).concat(x);localStorage.setItem("votes",JSON.stringify(votes));render()}}catch(e){fail()}};
$("mv").onclick=async()=>{const to=$("to").value,ids=[...picked];let n=0;const prev=new Map();
 for(const id of ids){const it=items.find(x=>x.id===id);if(!it)continue;const cur=members(it);if(cur.includes(to)&&where(it)===to)continue;prev.set(id,{lists:cur,status:where(it)});it.lists=cur.includes(to)?cur:[...cur,to];it.status=to;n++}
 render();$("msg").textContent=n?"Added "+n+" actor"+(n>1?"s":"")+" to “"+to+"”. They also stay in their old lists until you remove them there (“Remove from this list”).":"";
 for(const id of ids){const it=items.find(x=>x.id===id);if(it&&prev.has(id))await save({id,lists:it.lists,status:it.status},false,true)}};
$("leave").onclick=()=>leaveList([...picked],tab);
$("clr").onclick=()=>{picked.clear();render()};
$("bulk").onclick=()=>$("files").click();
$("files").onchange=async()=>{const all=[...$("files").files],role=$("role").value||"Unassigned",status=tab;let n=0,bad=0;
 for(const file of all){$("msg").textContent="Adding photo "+(++n)+" of "+all.length+"…";
  try{const img=await shrink(file);await save({id:"a"+Date.now()+"-"+n,name:file.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," "),role,status,img,...(shrink.focus?{fx:shrink.focus.x,fy:shrink.focus.y}:{}),age:"",contact:"",link:"",avail:"",notes:""})}catch(e){bad++}}
 $("files").value="";render();if(bad)$("msg").textContent=bad+" of "+all.length+" photos couldn’t be read. Try JPG or PNG."};
$("view").onclick=()=>{viewMode=viewMode==="grid"?"side":"grid";try{localStorage.setItem("view",viewMode)}catch(e){}render()};
$("all").onclick=()=>{const boxes=[...document.querySelectorAll(".tick input")],on=!boxes.every(c=>c.checked);boxes.forEach(c=>{if(c.checked!==on)c.click()})};
$("rm").onclick=async()=>{const b=$("rm");if(!b.textContent.startsWith("Yes")){b.textContent="Yes, remove "+picked.size+" for the whole team";return}
 const gone=items.filter(i=>picked.has(i.id));picked.clear();render();await removeActors(gone)};
document.addEventListener("pointerdown",e=>{if(openMenu&&!e.target.closest(".group")){openMenu=null;render()}});
document.addEventListener("keydown",e=>{
 if(document.querySelector("dialog[open]"))return;
 if(e.key==="Escape"){if(openMenu){openMenu=null;render()}else if(picked.size){picked.clear();render()}return}
 if(e.key==="/"&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)){e.preventDefault();$("q").focus()}});
[...FIL,"sort"].forEach(k=>$(k).oninput=$(k).onchange=render);
$("freset").onclick=()=>{FIL.forEach(k=>$(k).value="");render()};
$("roleman").onclick=()=>{$("roleman").closest("details").open=false;renderRoles();$("rdlg").showModal()};
$("editroles").onclick=()=>{renderRoles();$("rdlg").showModal()};
$("rclose").onclick=()=>$("rdlg").close();
$("rdlg").addEventListener("close",()=>fillRoles($("f").elements.role.value));
$("radd").onclick=async()=>{const v=$("nrole").value.trim();if(!v)return;
 if(roleList().some(x=>x.toLowerCase()===v.toLowerCase())){$("nrole").value="";return}
 $("nrole").value="";await saveRole({id:"r"+Date.now(),name:v});if(!rcol)renderRoles()};
$("nrole").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();$("radd").click()}};
$("savefile").onclick=async()=>{$("savefile").closest("details").open=false;
 const r=await ask({title:"Save the board to a file",body:"Saves all "+items.length+" actors with photos, plus categories, roles and votes. Load the file again later with “Load board file”.",name:"casting-board-"+stamp(),ok:"Save file"});
 if(r.ok&&await saveBoardFile(r.name))$("msg").textContent="Saved “"+r.name+".json”."};
$("loadfile").onclick=()=>{$("loadfile").closest("details").open=false;$("boardfile").click()};
$("boardfile").onchange=()=>{const f=$("boardfile").files[0];$("boardfile").value="";if(f)loadFlow(f)};
(function(){
 let box=null,sx=0,sy=0,base=new Set(),add=false;
 const blocked="article,button,input,select,textarea,summary,dialog,nav,header,.bar,#picked,label,a,details,.thanks,.cheers,.lua,.pop,.foot";
 const apply=e=>{
  const x1=Math.min(sx,e.clientX),x2=Math.max(sx,e.clientX),y1=Math.min(sy,e.clientY),y2=Math.max(sy,e.clientY);
  Object.assign(box.style,{left:x1+"px",top:y1+"px",width:(x2-x1)+"px",height:(y2-y1)+"px"});
  const hit=new Set(add?base:[]);
  document.querySelectorAll("#board article").forEach(a=>{const r=a.getBoundingClientRect();if(!(r.right<x1||r.left>x2||r.bottom<y1||r.top>y2))hit.add(a.dataset.id)});
  picked.clear();hit.forEach(id=>picked.add(id));refreshPicked();
 };
 document.addEventListener("pointerdown",e=>{
  if(e.button!==0||e.pointerType==="touch"||e.target.closest(blocked))return;
  sx=e.clientX;sy=e.clientY;add=e.shiftKey||e.ctrlKey||e.metaKey;base=new Set(add?picked:[]);
  box=el("div","","marquee");document.body.append(box);document.body.classList.add("noselect");apply(e)});
 document.addEventListener("pointermove",e=>{if(box)apply(e)});
 const end=e=>{if(!box)return;box.remove();box=null;document.body.classList.remove("noselect");
  if([...lingering.keys()].some(id=>!picked.has(id)))render()};
 document.addEventListener("pointerup",end);document.addEventListener("pointercancel",end);
})();
$("sheet").onclick=()=>{$("sheet").closest("details").open=false;const l=roleList();
 if(!l.length){$("msg").textContent="Add a role first (More, then Manage roles).";return}
 $("csrole").replaceChildren(...l.map(x=>new Option(x,x)));if(l.includes($("role").value))$("csrole").value=$("role").value;$("csdlg").showModal()};
$("cscancel").onclick=()=>$("csdlg").close();
$("csok").onclick=()=>{const role=$("csrole").value;$("csdlg").close();
 const pref=["Cast","Audition","Shortlist","Longlist"],by=new Map();
 items.filter(i=>i.role===role).forEach(i=>{const k=where(i);by.set(k,(by.get(k)||[]).concat(i))});
 const sections=[...by.entries()].map(([name,list])=>({name,list:ordered(list)})).sort((a,b)=>{const ra=pref.indexOf(parentOf(a.name)),rb=pref.indexOf(parentOf(b.name));return (ra<0?9:ra)-(rb<0?9:rb)||a.name.localeCompare(b.name)});
 if(!sections.length){$("msg").textContent="Nobody has the role “"+role+"” yet.";return}
 exportPdf(sections.flatMap(x=>x.list),"Casting sheet · "+role,sections)};
async function drawActivity(){
 const rows=[...activity].sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,60);
 let names={};try{if(people){names=await people.profiles([...new Set(rows.map(x=>x.by))])}}catch(e){}
 $("actlist").replaceChildren(...(rows.length?rows:[{text:"Nothing yet.",at:""}]).map(x=>{const d=el("p",(x.at?new Date(x.at).toLocaleString("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})+" · ":"")+(x.by?((names[x.by]&&names[x.by].name)||"A colleague")+" "+x.text:x.text));d.style.margin="0 0 6px";return d}))}
$("actbtn").onclick=()=>{$("actbtn").closest("details").open=false;drawActivity();$("actdlg").showModal()};
$("actclose").onclick=()=>$("actdlg").close();
$("import").onclick=()=>{$("import").closest("details").open=false;$("imfile").value="";$("impaste").value="";showImport(1);$("imdlg").showModal()};
$("imcancel").onclick=$("imcancel2").onclick=()=>$("imdlg").close();
$("imback").onclick=()=>showImport(1);
$("imnext").onclick=async()=>{
 const f=$("imfile").files[0];let text=$("impaste").value;
 if(f)text=await f.text();
 importTable=parseCSV(text);
 if(importTable.length<2){$("msg").textContent="I couldn’t find a header row plus at least one person. Check the file or the pasted cells.";return}
 drawImportMap();showImport(2)};
$("imgo").onclick=async()=>{
 const head=importTable[0],map=[...document.querySelectorAll("#immap select")].map(x=>x.value);
 if(!map.some(v=>v==="name"||v==="first")){$("msg").textContent="Choose which column holds the name (or first name).";return}
 const opts={list:$("imlist").value,role:$("imrole").value},have=new Set(items.map(i=>i.name.trim().toLowerCase()));
 const made=[];let skipped=0,blank=0;
 for(const row of importTable.slice(1,301)){const a=buildActor(row,head,map,opts);if(!a){blank++;continue}
  const k=a.name.toLowerCase();if($("imdup").checked&&have.has(k)){skipped++;continue}have.add(k);made.push(a)}
 $("imdlg").close();quiet=true;let n=0;const stamp0=Date.now();
 for(const a of made){a.id="a"+stamp0+"-"+(++n);$("msg").textContent="Importing "+n+" of "+made.length+"…";await save(a)}
 quiet=false;if(made.length)logAct("imported "+made.length+" actor"+(made.length>1?"s":"")+" from a spreadsheet");
 render();$("msg").textContent="Imported "+made.length+" actor"+(made.length===1?"":"s")+(skipped?", skipped "+skipped+" already on the board":"")+(blank?", ignored "+blank+" rows without a name":"")+". Add photos by editing each actor.";
};
$("pdf").onclick=()=>exportPdf(lastList,lastTitle);
$("pdfsel").onclick=()=>exportPdf(lastList.filter(i=>picked.has(i.id)),"Selected actors");
$("role").onchange=render;const setEgg=off=>{document.documentElement.dataset.egg=off?"off":"on";if(off)document.querySelectorAll(".pack").forEach(n=>n.remove())};
let eggOff=true;try{eggOff=localStorage.getItem("egg")!=="on"}catch(e){}setEgg(eggOff);
const LYNCH=["Keep your eye on the donut, not on the hole.", "Negativity is the enemy of creativity.", "If you want to catch the big fish, you’ve got to go deeper.", "Stay true to yourself. Let your voice ring out…", "Desire for an idea is like bait.", "Never turn down a good idea, but never take a bad idea.", "New mysteries. New day. Fresh doughnuts.", "The more unknowable the mystery, the more beautiful it is.", "Even a bad cup of coffee is better than no coffee at all.", "I just like going into strange worlds.", "I like to remember things my own way.", "We can go into a room and walk into a dream.", "There’s a safety in thinking in a diner.", "I love daydreaming and dream logic and the way dreams go.", "The thing about meditation is: you become more and more you.", "Intuition is the key to everything, in painting, filmmaking, business – everything."];
let lastQuote=-1;
function lynchQuote(){
 let n;do{n=Math.floor(Math.random()*LYNCH.length)}while(n===lastQuote&&LYNCH.length>1);lastQuote=n;
 document.querySelectorAll(".lynch").forEach(x=>x.remove());
 const c=el("div","","thanks lynch");c.setAttribute("role","status");c.tabIndex=0;
 const q=el("div","“"+LYNCH[n]+"”");q.style.fontSize="22px";const a=el("div","David Lynch");a.style.cssText="font-size:13px;font-weight:400;margin-top:8px";
 c.append(q,a);c.onclick=()=>c.remove();document.body.append(c);setTimeout(()=>c.remove(),9000);
}
$("q").oninput=()=>{if($("q").value.trim().toLowerCase()==="lua"){$("q").value="";render();luaShow();return}if($("q").value.trim().toLowerCase()==="reset"){$("q").value="";render();resetFlow();return}if($("q").value.trim().toLowerCase()==="david lynch"){lynchQuote();$("q").value="";render();return}if($("q").value.trim().toLowerCase()==="negroni"){eggOff=!eggOff;try{localStorage.setItem("egg",eggOff?"off":"on")}catch(e){}setEgg(eggOff);$("q").value=""}render()};
const ready=()=>$("add").disabled=$("newcat").disabled=$("newsub").disabled=$("bulk").disabled=false;
try{me=localStorage.getItem("casting_device_id")||crypto.randomUUID();localStorage.setItem("casting_device_id",me)}catch(e){me="device-"+Math.random().toString(36).slice(2)}
(async()=>{
 const SUPABASE_URL="https://wnyinmnzyhinqgrffiep.supabase.co";
 const SUPABASE_KEY="sb_publishable_FMTIsMXjJWHOc8FvbGL1tw_2nNmKp88";
 const login=$("team-login"), form=$("team-login-form"), status=$("team-login-status");
 const showLogin=()=>{login.hidden=false;document.body.classList.add("needs-login")};
 const hideLogin=()=>{login.hidden=true;document.body.classList.remove("needs-login")};
 const say=t=>{status.textContent=t};
 let client;
 try{
  if(!window.supabase?.createClient)throw new Error("Supabase library did not load.");
  client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{
   auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
  });
  const {data:{session}}=await client.auth.getSession();
  if(!session)showLogin();else hideLogin();
  form.onsubmit=async e=>{
   e.preventDefault();const password=form.elements.password.value;
   const submit=form.querySelector("button[type=submit]");submit.disabled=true;say("Checking team password…");
   try{
    const {data,error}=await client.functions.invoke("team-login",{body:{password}});
    if(error)throw error;
    if(!data?.session?.access_token||!data?.session?.refresh_token)throw new Error("Login response did not contain a session.");
    const {error:sessionError}=await client.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
    if(sessionError)throw sessionError;
    BOARD=(data.board||"main").toString().toLowerCase().replace(/[^a-z0-9_-]/g,"")||"main";try{localStorage.setItem(BOARD_KEY,BOARD)}catch(e){}
    applyBoardTitle();form.reset();hideLogin();say("");await boot();
   }catch(err){console.error(err);say("Incorrect password or login service not configured. Please try again.");}
   finally{submit.disabled=false}
  };
  $("team-signout").onclick=async()=>{await client.auth.signOut();try{localStorage.removeItem(BOARD_KEY)}catch(e){}location.reload()};
  client.auth.onAuthStateChange((_event,session)=>{if(!session)showLogin();else hideLogin()});

  const BOARD_KEY="casting_board";
  let BOARD="main";try{BOARD=localStorage.getItem(BOARD_KEY)||"main"}catch(e){}
  const rid=id=>(BOARD==="main"?"":BOARD+":")+String(id);
  const belongs=rowId=>BOARD==="main"?!String(rowId).includes(":"):String(rowId).startsWith(BOARD+":");
  const strip=rowId=>BOARD==="main"?String(rowId):String(rowId).slice(BOARD.length+1);
  const applyBoardTitle=()=>{const t=$("ttl"),name=BOARD==="main"?"Casting board":BOARD.charAt(0).toUpperCase()+BOARD.slice(1);if(t)t.textContent=name;document.title=name+(BOARD==="main"?"":" · casting board")};
  applyBoardTitle();
  const store={};const tableStore=t=>store[t]||(store[t]=new Map());
  const collection=n=>{
   const table=n;
   return {
    doc:id=>({
     set:async value=>{const row={id:rid(id),data:value};const {error}=await client.from(table).upsert(row);if(error)throw error;tableStore(table).set(row.id,row)},
     update:async patch=>{
      const key=rid(id);let base=tableStore(table).get(key)?.data;
      if(!base){const {data:row,error}=await client.from(table).select("data").eq("id",key).single();if(error)throw error;base=row.data}
      const row={id:key,data:{...base,...patch}};
      const {error:writeError}=await client.from(table).upsert(row);if(writeError)throw writeError;tableStore(table).set(key,row)
     },
     delete:async()=>{const key=rid(id);const {error}=await client.from(table).delete().eq("id",key);if(error)throw error;tableStore(table).delete(key)}
    }),
    onSnapshot:(callback,onError)=>{
     let alive=true,timer=0;const rows=tableStore(table);
     const emit=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(alive)callback({docs:[...rows.values()].map(r=>({id:strip(r.id),data:()=>r.data}))})},40)};
     const load=async()=>{
      const {data,error}=await client.from(table).select("id,data");
      if(error)throw error;
      rows.clear();(data||[]).filter(r=>belongs(r.id)).forEach(r=>rows.set(r.id,r));emit();
     };
     load().catch(e=>onError?.(e));
     const channel=client.channel("casting-"+table+"-"+Math.random().toString(36).slice(2))
      .on("postgres_changes",{event:"*",schema:"public",table},payload=>{
       const nr=payload.new&&payload.new.id?payload.new:null;
       if(payload.eventType==="DELETE"){const k=payload.old&&payload.old.id;if(k){rows.delete(k);emit()}else load().catch(e=>onError?.(e));return}
       if(nr&&nr.data!==undefined){if(belongs(nr.id)){rows.set(nr.id,nr);emit()}return}
       load().catch(e=>onError?.(e));
      })
      .subscribe();
     return ()=>{alive=false;client.removeChannel(channel)};
    }
   };
  };
  const db={collection};
  const boot=async()=>{
   try{
    col=db.collection("actors");cats=db.collection("categories");vcol=db.collection("votes");
     rcol={doc:id=>({set:v=>cats.doc("role-"+id).set({...v,kind:"role"}),delete:()=>cats.doc("role-"+id).delete()})};
    people=null;
    $("mode").textContent="Shared team board: changes sync for everyone signed in.";
    const err=()=>{$("msg").textContent="Couldn’t load the shared board. Check the Supabase setup and reload."};
    cats.onSnapshot(s=>{const all=s.docs.map(d=>({...d.data()}));roleDocs=all.filter(d=>d.kind==="role");custom=all.filter(d=>!d.kind).sort((a,b)=>String(a.id).localeCompare(String(b.id)));if(!$("add").disabled)render()},err);
    vcol.onSnapshot(s=>{votes=s.docs.map(d=>({...d.data()}));if(!$("add").disabled)render()},err);
    col.onSnapshot(s=>{const n=s.docs.map(d=>({...d.data()})),sig=JSON.stringify(n.map(a=>({...a,img:(a.img||"").length})));if(sig===col.sig&&!$("add").disabled)return;col.sig=sig;items=n;ready();render()},err);

    if(BOARD==="main"){
    try{
      const {data:flag}=await client.from("categories").select("id").eq("id","_roles_seeded").maybeSingle();
      if(!flag){
       const names=["Daan","Toneelmeester","Acteur 1","Acteur 2","Acteur 3","Concierge","Operazangeres"];
       const rows=names.map((n,i)=>({id:"role-r0"+(i+1),data:{id:"r0"+(i+1),name:n,kind:"role"}}));
       rows.push({id:"_roles_seeded",data:{id:"_roles_seeded",kind:"flag"}});
       await client.from("categories").upsert(rows);
      }
     }catch(e){console.error("roles setup skipped",e)}
     const {count,error}=await client.from("actors").select("id",{count:"exact",head:true});
    if(error)throw error;
    // Load the bundled starter data. Existing actor records may have been
    // created before their photos were imported, so backfill only missing
    // images. Never overwrite names, notes, votes, or existing photos.
    const seedResponse=await fetch("data.json",{cache:"no-store"});
    if(!seedResponse.ok)throw new Error("Could not load data.json ("+seedResponse.status+")");
    const seed=await seedResponse.json();
    if(count===0){
     if(seed?.actors?.length){
      const {error:seedError}=await client.from("actors").upsert(seed.actors.map(actor=>({id:String(actor.id),data:actor})));
      if(seedError)throw seedError;
     }
     if(seed?.categories?.length){
      const {error:catError}=await client.from("categories").upsert(seed.categories.map(cat=>({id:String(cat.id),data:cat})));
      if(catError)throw catError;
     }
    }else if(seed?.actors?.length){
     const {data:existing,error:readError}=await client.from("actors").select("id,data");
     if(readError)throw readError;
     const seedById=new Map(seed.actors.map(actor=>[String(actor.id),actor]));
     for(const row of (existing||[])){
      const original=seedById.get(String(row.id));
      if(original?.img && !row.data?.img){
       const {error:photoError}=await client.from("actors").update({data:{...row.data,img:original.img}}).eq("id",row.id);
       if(photoError)throw photoError;
      }
     }
    }
    }
   }catch(e){$("msg").textContent="Supabase is connected, but the database is not ready yet. Follow the setup guide included in the ZIP.";console.error(e)}
  };
  if(session)await boot();
 }catch(e){
  showLogin();say("The shared board could not connect. Check the setup guide and reload.");
  console.error(e);
 }
})();
$("drink").onclick=()=>{if(document.querySelector(".cheers"))return;const c=el("div","Negroni time!","cheers");c.setAttribute("role","status");document.body.append(c);setTimeout(()=>c.remove(),3000)};
document.querySelectorAll("dialog").forEach(d=>{let out=false;const outside=e=>{const r=d.getBoundingClientRect();return e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)};d.onpointerdown=e=>{out=outside(e)};d.onclick=e=>{if(out&&outside(e))d.close()}});
const LOOKS={brat:"brat",v1:"v1 pink",v3:"v3 office 1997",mag:"magazine"};
const setLook=v=>{if(!LOOKS[v])v="brat";document.documentElement.dataset.look=v;$("look").textContent="Look: "+LOOKS[v]};
let look="brat";try{look=localStorage.getItem("look")||look}catch(e){}
setLook(look);
$("look").onclick=()=>{look=look==="brat"?"v1":look==="v1"?"v3":look==="v3"?"mag":"brat";try{localStorage.setItem("look",look)}catch(e){}setLook(look);render()};
function dropPack(){
 if(eggOff)return;
 if(document.hidden||matchMedia("(prefers-reduced-motion:reduce)").matches)return;
 const b=el("button","","pack");b.type="button";b.setAttribute("aria-label","A small blue pack that someone dropped");
 b.style.left=(8+Math.random()*80)+"vw";
 b.innerHTML='<svg viewBox="0 0 44 64" aria-hidden="true"><rect x="2" y="2" width="40" height="60" rx="3" fill="#1f5fbf" stroke="#0b2a5e" stroke-width="2"/><rect x="2" y="2" width="40" height="14" rx="3" fill="#e9edf5"/><rect x="2" y="28" width="40" height="14" fill="#e9edf5" opacity=".9"/><circle cx="22" cy="35" r="4" fill="#1f5fbf"/></svg>';
 b.onclick=()=>{b.remove();const t=el("div","Thanks for returning! I think the producers lost this.","thanks");t.setAttribute("role","status");document.body.append(t);setTimeout(()=>t.remove(),4200)};
 document.body.append(b);setTimeout(()=>b.remove(),9500);
}
(function schedule(){setTimeout(()=>{dropPack();schedule()},35000+Math.random()*70000)})();
setTimeout(dropPack,20000);
