
const BASE=["Longlist","Shortlist","Audition","Cast"],$=i=>document.getElementById(i);
let items=[],custom=[],col=null,cats=null,edit=null,sure=false,tab="Longlist",timer;
const el=(t,txt,c)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(c)e.className=c;return e};
let side=false;try{side=localStorage.getItem("view")==="side"}catch(e){}
const imgCache=new Map();let focus=null,lastList=[],lastTitle="",openMenu=null,roleDocs=[],rcol=null,renaming=null,under="",votes=[],vcol=null,me="me",people=null,voting=null;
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
function move(i,to){
 const from=where(i);if(!to||to===from)return;
 const it=items.find(x=>x.id===i.id);if(it){it.status=to;render()}
 save({id:i.id,status:to},false,true);
 $("undo").textContent="Moved to "+to+". Undo";$("toast").hidden=false;
 $("undo").onclick=()=>{save({id:i.id,status:from},false,true);$("toast").hidden=true};
 clearTimeout(timer);timer=setTimeout(()=>$("toast").hidden=true,5000);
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
const FIL=["fg","fmin","fmax","fcity","flang","fskill"];
function passes(i){
 const [g,min,max,city,lang,skill]=FIL.map(k=>$(k).value.trim().toLowerCase()),age=parseInt(i.age,10),has=(v,q)=>!q||(v||"").toLowerCase().includes(q);
 return(!g||(i.gender||"").toLowerCase()===g)&&(!min||age>=+min)&&(!max||age<=+max)&&has(i.city,city)&&has(i.languages,lang)&&has(i.skills,skill);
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
 pic.onpointerdown=e=>{if(e.button)return;moved=false;moved0=false;on=true;x=e.clientX;y=e.clientY;pic.setPointerCapture(e.pointerId)};
 pic.onpointermove=e=>{if(!on)return;
  if(!moved0){const ddx=e.clientX-x,ddy=e.clientY-y;if(Math.hypot(ddx,ddy)<8)return;if(e.pointerType==="touch"&&Math.abs(ddy)>Math.abs(ddx)){on=false;return}moved0=true}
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
async function exportPdf(list,title){
 const lib=window.jspdf&&window.jspdf.jsPDF;
 if(!lib){$("msg").textContent="The PDF tool could not load. Check your connection and reload.";return}
 if(!list.length){$("msg").textContent="There are no actors to export in this view.";return}
 $("msg").textContent="Making your PDF…";
 const doc=new lib({unit:"mm",format:"a4"}),W=210,H=297,M=14,TX=M+40,TW=W-M-TX-4;
 const head=()=>{doc.setFont("helvetica","bold");doc.setFontSize(17);doc.text(title,M,M+5);doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(90);
  doc.text(list.length+" actor"+(list.length>1?"s":"")+" · "+new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"}),M,M+11);doc.setTextColor(0);return M+17};
 let y=head();
 for(const i of list){
  const rows=[["Role",i.role],["Age",i.age],["Gender",i.gender],["City",i.city],["Height",i.height],["Languages",i.languages],["Skills",i.skills],["Availability",i.avail],["Contact",i.contact],["Link",i.link],["Votes",tally(i.id)],["Notes",i.notes]].filter(x=>x[1]);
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
 const name="casting-"+title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+new Date().toISOString().slice(0,10)+".pdf";
 try{
  const dl=await window.claude?.use("downloads").catch(()=>null);
  if(dl)await dl.save({filename:name,data:doc.output("blob")});else doc.save(name);
  $("msg").textContent="";
 }catch(e){$("msg").textContent=e&&e.code==="declined"?"The PDF was not saved.":"The PDF could not be saved. Try again."}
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
 const n=names();if(!n.includes(tab))tab="Longlist";
 const roles=roleList(),cur=$("role").value;
 $("role").replaceChildren(new Option("All roles",""),...roles.map(r=>new Option(r,r)));
 $("role").value=roles.includes(cur)?cur:"";
 if($("rdlg").open)renderRoles();
 $("v3n").textContent=String(items.length).padStart(6,"0");
 const r=$("role").value,q=$("q").value.toLowerCase();
 const shown=items.filter(i=>(!r||i.role===r)&&[i.name,i.notes,i.city,i.languages,i.skills,i.role].join(" ").toLowerCase().includes(q)&&passes(i));
 const on=FIL.filter(k=>$(k).value).length;$("fsum").textContent="Filter and sort"+(on?" ("+on+")":"");
 const btn=(label,s,on)=>{const b=el("button",label,on?"on":"");b.dataset.cat=s;b.onclick=()=>{tab=s;render()};if(!label.startsWith("All "))swipeTab(b,s);return b};
 const inside=(i,s)=>where(i)===s||parentOf(where(i))===s,count=s=>shown.filter(i=>inside(i,s)).length,p=parentOf(tab);
 const plain=items.filter(i=>[i.name,i.notes,i.city,i.languages,i.skills,i.role].join(" ").toLowerCase().includes(q)&&passes(i));
 const item=(label,num,on,fn)=>{const b=el("button","",on?"on":"");b.append(el("span",label),el("span",String(num)));b.onclick=e=>{e.stopPropagation();openMenu=null;fn();render()};return b};
 $("tabs").replaceChildren(...mains().map(m=>{
  const g=el("div","","group"),isOn=m===p,tag=isOn&&r?" · "+r:"";
  const b=btn(m+tag+" "+count(m)+" ▾",m,isOn);b.setAttribute("aria-haspopup","true");b.setAttribute("aria-expanded",String(openMenu===m));
  b.onclick=()=>{if(tab===m&&openMenu===m)openMenu=null;else{tab=m;openMenu=m}render()};g.append(b);
  if(openMenu===m){
   const pop=el("div","","pop"),inM=plain.filter(i=>inside(i,m));
   pop.append(item("All roles",inM.length,isOn&&!r&&tab===m,()=>{tab=m;$("role").value=""}),
    ...roles.map(x=>item(x,inM.filter(i=>i.role===x).length,isOn&&r===x&&tab===m,()=>{tab=m;$("role").value=x})));
   if(kids(m).length){pop.append(el("small","Subcategories"));
    pop.append(...kids(m).map(k=>item(k,count(k),k===tab,()=>{tab=k})))}
   g.append(pop)}
  return g}));
 const list=sortList(shown.filter(i=>inside(i,tab)));lastList=list;lastTitle=tab+(r?" · "+r:"");
 const open_=new Set([...document.querySelectorAll("details[open]")].map(d=>d.dataset.id));
 for(const id of picked)if(!list.some(i=>i.id===id))picked.delete(id);
 const showPicked=()=>{$("picked").hidden=!picked.size;$("pn").textContent=picked.size+" selected";$("rm").textContent="Remove selected";$("all").textContent=list.length&&list.every(x=>picked.has(x.id))?"Deselect all":"Select all shown"};showPicked();
 const keep=$("to").value;$("to").replaceChildren(...n.map(s=>new Option(parentOf(s)===s?s:parentOf(s)+" / "+s,s)));if(n.includes(keep))$("to").value=keep;
 $("board").className=side?"side":"";$("view").textContent=side?"Grid view":"Profile view";
 const before=new Map([...document.querySelectorAll("#board article")].map(n=>[n.dataset.id,n.getBoundingClientRect()]));
 $("board").replaceChildren(...list.map(i=>{
  const a=el("article");a.dataset.id=i.id;const pic=el("div","","pic"),box=el("div","","in");
  if(i.img&&i.img.startsWith("data:image/")){let c=imgCache.get(i.id);if(!c||c.src!==i.img){const e2=el("img");e2.src=i.img;e2.alt=i.name;e2.decoding="async";c={src:i.img,el:e2};imgCache.set(i.id,c)}c.el.style.objectPosition=(i.fx??50)+"% "+(i.fy??25)+"%";pic.append(c.el)}else pic.textContent=i.name.slice(0,1).toUpperCase();
  const more=el("details","","more");more.dataset.id="m"+i.id;more.open=open_.has("m"+i.id);more.append(el("summary","Info"),el("small",i.contact||""));
  box.append(el("b",i.name));if(i.age)box.append(el("small","Age "+i.age));box.append(more);
  if(i.notes){const d=el("details");d.dataset.id=i.id;d.open=open_.has(i.id);d.className="notes";d.append(el("summary","Read notes"),el("p",i.notes));box.append(d)}
  const sel=el("select");sel.setAttribute("aria-label","Category of "+i.name);n.forEach(s=>sel.add(new Option(parentOf(s)===s?s:parentOf(s)+" / "+s,s)));sel.value=where(i);sel.onchange=()=>move(i,sel.value);
  const b=el("button","Edit");b.onclick=()=>open(i);
  for(const [label,value] of [["Gender",i.gender],["City",i.city],["Height",i.height],["Languages",i.languages],["Skills",i.skills]])if(value)more.append(el("small",label+": "+value));
  if(i.avail)more.append(el("small",i.avail));
  if(i.link&&i.link.startsWith("https://")){const l=el("a","Profile link");l.href=i.link;l.target="_blank";l.rel="noopener";l.style.color="inherit";more.append(l)}
  const v=el("button",tally(i.id)||"Vote or comment");v.onclick=()=>openVotes(i);
  const tick=el("label"),c=el("input");c.type="checkbox";c.checked=picked.has(i.id);c.onchange=()=>{c.checked?picked.add(i.id):picked.delete(i.id);showPicked()};c.setAttribute("aria-label","Select "+i.name);tick.append(c);
  more.append(v,sel,b);tick.className="tick";a.append(tick);if(side){
   const dl=el("dl");
   for(const [label,value] of [["Role",i.role],["Age",i.age],["Gender",i.gender],["City",i.city],["Height",i.height],["Languages",i.languages],["Skills",i.skills],["Availability",i.avail],["Contact",i.contact],["Votes",tally(i.id)],["Notes",i.notes]])dl.append(el("dt",label),el("dd",value||"–"));
   const opts=el("div","","row");v.textContent="Vote or comment";opts.append(sel,v,b);
   const link=more.querySelector("a");if(link)opts.append(link);
   box.replaceChildren(el("b",i.name),dl,opts);
  }
  a.append(pic,box);drag(pic,a,i);return a}));
 glide(before);
 $("rencat").hidden=!custom.some(c=>c.name===tab)||BASE.includes(tab);
 $("delcat").hidden=!(custom.some(c=>c.name===tab)&&!BASE.includes(tab)&&!kids(tab).length&&!items.some(i=>i.status===tab));
 $("crumb").textContent=parentOf(tab)===tab?tab:parentOf(tab)+" / "+tab;
 $("msg").textContent=!items.length?"The board is empty. Add the first actor you have in mind.":list.length?list.length+" of "+items.length+" actors shown":"No actors in "+tab+" for this view.";
}
function local(k){try{return JSON.parse(localStorage.getItem(k))||[]}catch(e){return[]}}
const fail=()=>{render();$("msg").textContent="That change wasn’t saved. Try again, or ask the owner for editing access."};
async function save(x,remove,patch){
 try{
  if(col){const d=col.doc(x.id);remove?await d.delete():patch?await d.update(x):await d.set(x)}
  else{if(patch)x={...items.find(i=>i.id===x.id),...x};items=items.filter(i=>i.id!==x.id);if(!remove)items.push(x);localStorage.setItem("cast",JSON.stringify(items));render()}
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
function open(i){edit=i;sure=false;focus=null;showFocus(i&&i.img&&i.img.startsWith("data:image/")?i.img:"",i?i.fx:null,i?i.fy:null);const f=$("f");f.reset();$("del").hidden=!i;$("del").textContent="Remove";
 for(const k of ["name","role","age","contact","link","avail","notes","city","height","languages","skills","gender"])if(k!=="role")f.elements[k].value=i?i[k]||"":"";
 fillRoles(i?i.role:$("role").value);
 $("dlg").showModal()}
async function shrink(file){shrink.focus=null;const b=await createImageBitmap(file),w=Math.min(400,b.width),c=el("canvas");c.width=w;c.height=b.height*w/b.width;c.getContext("2d").drawImage(b,0,0,c.width,c.height);try{if("FaceDetector"in window){const f=await new FaceDetector({fastMode:true}).detect(b);if(f.length){const bb=f[0].boundingBox;shrink.focus={x:Math.round((bb.x+bb.width/2)/b.width*100),y:Math.round((bb.y+bb.height*.4)/b.height*100)}}}}catch(e){}
 return c.toDataURL("image/jpeg",.75)}
$("f").onsubmit=async()=>{const f=$("f"),old=edit,file=f.elements.photo.files[0];
 const x={id:old?old.id:"a"+Date.now(),status:old?old.status:tab,img:old?old.img:""};
 for(const k of ["name","role","age","contact","link","avail","notes","city","height","languages","skills","gender"])x[k]=f.elements[k].value.trim();
 let bad=false;try{if(file){x.img=await shrink(file);if(shrink.focus&&!focus){x.fx=shrink.focus.x;x.fy=shrink.focus.y}}}catch(e){bad=true}
 if(focus){x.fx=focus.x;x.fy=focus.y}
 if(old){if(!file||bad)delete x.img;delete x.status}
 await save(x,false,!!old);if(bad)$("msg").textContent="That photo couldn’t be read. Try a JPG or PNG."};
$("add").onclick=()=>open(null);$("cancel").onclick=()=>$("dlg").close();
$("del").onclick=()=>{if(!sure){sure=true;$("del").textContent="Confirm removal";return}dropVotes(edit.id);save(edit,true);$("dlg").close()};
$("newsub").onclick=()=>{renaming=null;$("cf").querySelector(".main").textContent="Create category";$("cf").reset();under=parentOf(tab);$("cdlg").showModal()};
$("newcat").onclick=()=>{renaming=null;$("cf").querySelector(".main").textContent="Create category";under="";$("cf").reset();$("cdlg").showModal()};$("ccancel").onclick=()=>$("cdlg").close();
async function rename(c,v){
 const old=c.name;if(v===old)return;
 if(names().some(n=>n!==old&&n.toLowerCase()===v.toLowerCase())){$("msg").textContent="There is already a category called "+v+".";return}
 const moving=items.filter(i=>i.status===old),subs=custom.filter(k=>k.parent===old),list=names().map(n=>n===old?v:n);
 tab=v;await saveCat({...c,name:v});
 for(const k of subs)await saveCat({...k,parent:v});
 for(const i of moving)await save({id:i.id,status:v},false,true);
 await saveCat({id:"_order",list});
}
$("rencat").onclick=()=>{renaming=custom.find(c=>c.name===tab);if(!renaming)return;$("cf").reset();$("cf").elements.cat.value=tab;$("cf").querySelector(".main").textContent="Save name";$("cdlg").showModal()};
$("cf").onsubmit=()=>{const v=$("cf").elements.cat.value.trim();if(!v)return;if(renaming)return void rename(renaming,v);const same=names().find(s=>s.toLowerCase()===v.toLowerCase());tab=same||v;same?render():saveCat({id:"c"+Date.now(),name:v,parent:under})};
$("delcat").onclick=()=>custom.filter(c=>c.name===tab).forEach(c=>saveCat(c,true));
$("vclose").onclick=()=>$("vdlg").close();
$("vf").onsubmit=async()=>{const f=$("vf"),x={id:voting.id+"_"+me,actor:voting.id,by:me,vote:f.elements.vote.value,note:f.elements.note.value.trim()};
 try{if(vcol)await vcol.doc(x.id).set(x);else{votes=votes.filter(v=>v.id!==x.id).concat(x);localStorage.setItem("votes",JSON.stringify(votes));render()}}catch(e){fail()}};
$("mv").onclick=async()=>{const to=$("to").value,ids=[...picked];picked.clear();render();for(const id of ids)await save({id,status:to},false,true)};
$("clr").onclick=()=>{picked.clear();render()};
$("bulk").onclick=()=>$("files").click();
$("files").onchange=async()=>{const all=[...$("files").files],role=$("role").value||"Unassigned",status=tab;let n=0,bad=0;
 for(const file of all){$("msg").textContent="Adding photo "+(++n)+" of "+all.length+"…";
  try{const img=await shrink(file);await save({id:"a"+Date.now()+"-"+n,name:file.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," "),role,status,img,...(shrink.focus?{fx:shrink.focus.x,fy:shrink.focus.y}:{}),age:"",contact:"",link:"",avail:"",notes:""})}catch(e){bad++}}
 $("files").value="";render();if(bad)$("msg").textContent=bad+" of "+all.length+" photos couldn’t be read. Try JPG or PNG."};
$("view").onclick=()=>{side=!side;try{localStorage.setItem("view",side?"side":"grid")}catch(e){}render()};
$("all").onclick=()=>{const boxes=[...document.querySelectorAll(".tick input")],on=!boxes.every(c=>c.checked);boxes.forEach(c=>{if(c.checked!==on)c.click()})};
$("rm").onclick=async()=>{const b=$("rm");if(!b.textContent.startsWith("Yes")){b.textContent="Yes, remove "+picked.size+" for the whole team";return}
 const gone=items.filter(i=>picked.has(i.id));picked.clear();render();for(const i of gone){dropVotes(i.id);await save(i,true)}};
document.addEventListener("pointerdown",e=>{if(openMenu&&!e.target.closest(".group")){openMenu=null;render()}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&picked.size&&!document.querySelector("dialog[open]")){picked.clear();render()}});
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
$("pdf").onclick=()=>exportPdf(lastList,lastTitle);
$("pdfsel").onclick=()=>exportPdf(lastList.filter(i=>picked.has(i.id)),"Selected actors");
$("role").onchange=render;const setEgg=off=>{document.documentElement.dataset.egg=off?"off":"on";if(off)document.querySelectorAll(".pack").forEach(n=>n.remove())};
let eggOff=false;try{eggOff=localStorage.getItem("egg")==="off"}catch(e){}setEgg(eggOff);
const LYNCH=["Keep your eye on the donut, not on the hole.","Negativity is the enemy of creativity.","If you want to catch the big fish, you’ve got to go deeper.","Stay true to yourself. Let your voice ring out…","Desire for an idea is like bait.","Never turn down a good idea, but never take a bad idea."];
let lastQuote=-1;
function lynchQuote(){
 let n;do{n=Math.floor(Math.random()*LYNCH.length)}while(n===lastQuote&&LYNCH.length>1);lastQuote=n;
 document.querySelectorAll(".lynch").forEach(x=>x.remove());
 const c=el("div","","thanks lynch");c.setAttribute("role","status");c.tabIndex=0;
 const q=el("div","“"+LYNCH[n]+"”");q.style.fontSize="22px";const a=el("div","David Lynch");a.style.cssText="font-size:13px;font-weight:400;margin-top:8px";
 c.append(q,a);c.onclick=()=>c.remove();document.body.append(c);setTimeout(()=>c.remove(),9000);
}
$("q").oninput=()=>{if($("q").value.trim().toLowerCase()==="david lynch"){lynchQuote();$("q").value="";render();return}if($("q").value.trim().toLowerCase()==="negroni"){eggOff=!eggOff;try{localStorage.setItem("egg",eggOff?"off":"on")}catch(e){}setEgg(eggOff);$("q").value=""}render()};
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
    form.reset();hideLogin();say("");await boot();
   }catch(err){console.error(err);say("Incorrect password or login service not configured. Please try again.");}
   finally{submit.disabled=false}
  };
  $("team-signout").onclick=async()=>{await client.auth.signOut();items=[];custom=[];votes=[];showLogin();say("You have been signed out.")};
  client.auth.onAuthStateChange((_event,session)=>{if(!session)showLogin();else hideLogin()});

  const collection=n=>{
   const table=n;
   return {
    doc:id=>({
     set:async value=>{const {error}=await client.from(table).upsert({id:String(id),data:value});if(error)throw error},
     update:async patch=>{
      const {data:row,error}=await client.from(table).select("data").eq("id",String(id)).single();
      if(error)throw error;
      const {error:writeError}=await client.from(table).upsert({id:String(id),data:{...row.data,...patch}});
      if(writeError)throw writeError;
     },
     delete:async()=>{const {error}=await client.from(table).delete().eq("id",String(id));if(error)throw error}
    }),
    onSnapshot:(callback,onError)=>{
     let alive=true;
     const load=async()=>{
      const {data,error}=await client.from(table).select("id,data");
      if(error)throw error;
      if(alive)callback({docs:(data||[]).map(row=>({id:row.id,data:()=>row.data}))});
     };
     load().catch(e=>onError?.(e));
     const channel=client.channel("casting-"+table+"-"+Math.random().toString(36).slice(2))
      .on("postgres_changes",{event:"*",schema:"public",table},()=>load().catch(e=>onError?.(e)))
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
const LOOKS={brat:"brat",v1:"v1 pink",v3:"v3 office 1997"};
const setLook=v=>{if(!LOOKS[v])v="brat";document.documentElement.dataset.look=v;$("look").textContent="Look: "+LOOKS[v]};
let look="brat";try{look=localStorage.getItem("look")||look}catch(e){}
setLook(look);
$("look").onclick=()=>{look=look==="brat"?"v1":look==="v1"?"v3":"brat";try{localStorage.setItem("look",look)}catch(e){}setLook(look)};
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
