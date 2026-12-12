
const BASE=["Longlist","Shortlist","Audition","Cast"],$=i=>document.getElementById(i);
let items=[],custom=[],col=null,cats=null,edit=null,sure=false,tab="Longlist",timer;
const el=(t,txt,c)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(c)e.className=c;return e};
let side=false;
try{side=localStorage.getItem("view")==="side"}catch(e){}
let renaming=null,under="",votes=[],vcol=null,me="me",people=null,voting=null;
try{me=localStorage.getItem("casting_device_id")||crypto.randomUUID();localStorage.setItem("casting_device_id",me)}catch(e){me="device-"+Math.random().toString(36).slice(2)}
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
 save({id:i.id,pos:prev&&next?(key(prev)+key(next))/2:prev?key(prev)+1:key(next)-1},false,true);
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
 let x,y,on=false,moved=false;
 const reset=()=>{on=false;card.style.transform=card.style.zIndex="";document.querySelectorAll(".over").forEach(e=>e.classList.remove("over"))};
 const tabAt=e=>document.elementsFromPoint(e.clientX,e.clientY).find(n=>n.dataset.cat);
 pic.onpointerdown=e=>{if(e.button)return;moved=false;on=true;x=e.clientX;y=e.clientY;pic.setPointerCapture(e.pointerId)};
 pic.onpointermove=e=>{if(!on)return;const dx=e.clientX-x,dy=e.clientY-y;card.style.zIndex=4;card.style.transform=`translate(${dx}px,${dy}px) rotate(${dx/25}deg)`;
  const t=tabAt(e);document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("over",b===t))};
 pic.onpointercancel=reset;
 pic.onclick=()=>{if(!moved)open(i)};
 pic.onpointerup=e=>{if(!on)return;const t=tabAt(e),dx=e.clientX-x,dy=e.clientY-y;moved=Math.hypot(dx,dy)>6;
  const hit=document.elementsFromPoint(e.clientX,e.clientY).map(n=>n.closest("article")).find(n=>n&&n!==card);reset();
  if(t)return move(i,t.dataset.cat);
  if(Math.hypot(dx,dy)<30)return;
  const ids=[...document.querySelectorAll("article")].map(n=>n.dataset.id);
  place(i,hit?hit.dataset.id:ids[ids.indexOf(i.id)+(dx>0?1:-1)])};
}
function render(){
 const n=names();if(!n.includes(tab))tab="Longlist";
 const roles=[...new Set(items.map(i=>i.role))].sort(),cur=$("role").value;
 $("role").replaceChildren(new Option("All roles",""),...roles.map(r=>new Option(r,r)));
 $("role").value=roles.includes(cur)?cur:"";
 $("roles").replaceChildren(...roles.map(r=>new Option(r)));
 const r=$("role").value,q=$("q").value.toLowerCase();
 const shown=items.filter(i=>(!r||i.role===r)&&[i.name,i.notes,i.city,i.languages,i.skills,i.role].join(" ").toLowerCase().includes(q)&&passes(i));
 const on=FIL.filter(k=>$(k).value).length;$("fsum").textContent="Filter and sort"+(on?" ("+on+")":"");
 const btn=(label,s,on)=>{const b=el("button",label,on?"on":"");b.dataset.cat=s;b.onclick=()=>{tab=s;render()};if(!label.startsWith("All "))swipeTab(b,s);return b};
 const inside=(i,s)=>where(i)===s||parentOf(where(i))===s,count=s=>shown.filter(i=>inside(i,s)).length,p=parentOf(tab);
 $("tabs").replaceChildren(...mains().map(m=>{const g=el("div","","group");g.append(btn(m+" "+count(m),m,m===p),...kids(m).map(k=>btn(k+" "+count(k),k,k===tab)));return g}));
 const list=sortList(shown.filter(i=>inside(i,tab)));
 const open_=new Set([...document.querySelectorAll("details[open]")].map(d=>d.dataset.id));
 for(const id of picked)if(!list.some(i=>i.id===id))picked.delete(id);
 const showPicked=()=>{$("picked").hidden=!picked.size;$("pn").textContent=picked.size+" selected";$("rm").textContent="Remove selected";$("all").textContent=list.length&&list.every(x=>picked.has(x.id))?"Deselect all":"Select all shown"};showPicked();
 const keep=$("to").value;$("to").replaceChildren(...n.map(s=>new Option(parentOf(s)===s?s:parentOf(s)+" / "+s,s)));if(n.includes(keep))$("to").value=keep;
 $("board").className=side?"side":"";$("view").textContent=side?"Grid view":"Profile view";
 $("board").replaceChildren(...list.map(i=>{
  const a=el("article");a.dataset.id=i.id;const pic=el("div","","pic"),box=el("div","","in");
  if(i.img&&/^(data:image\/|photos\/)/.test(i.img)){const m=el("img");m.src=i.img;m.alt=i.name;pic.append(m)}else pic.textContent=i.name.slice(0,1).toUpperCase();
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
 $("rencat").hidden=!custom.some(c=>c.name===tab)||BASE.includes(tab);
 $("delcat").hidden=!(custom.some(c=>c.name===tab)&&!BASE.includes(tab)&&!kids(tab).length&&!items.some(i=>i.status===tab));
 $("crumb").textContent=parentOf(tab)===tab?tab:parentOf(tab)+" / "+tab;
 $("msg").textContent=!items.length?"The board is empty. Add the first actor you have in mind.":list.length?"":"No actors in "+tab+" for this view.";
}
function local(k){try{return JSON.parse(localStorage.getItem(k))||[]}catch(e){return[]}}
const fail=()=>{render();$("msg").textContent="That change wasn’t saved. Try again, or ask the owner for editing access."};
async function save(x,remove,patch){
 try{
  if(col){const d=col.doc(x.id);remove?await d.delete():patch?await d.update(x):await d.set(x)}
  else{if(patch)x={...items.find(i=>i.id===x.id),...x};items=items.filter(i=>i.id!==x.id);if(!remove)items.push(x);localStorage.setItem("cast",JSON.stringify(items));render()}
 }catch(e){fail()}
}
async function saveCat(c,remove){
 try{
  if(cats){const d=cats.doc(c.id);remove?await d.delete():await d.set(c)}
  else{custom=custom.filter(k=>k.id!==c.id);if(!remove)custom.push(c);localStorage.setItem("cats",JSON.stringify(custom));render()}
 }catch(e){fail()}
}
function open(i){edit=i;sure=false;const f=$("f");f.reset();$("del").hidden=!i;$("del").textContent="Remove";
 for(const k of ["name","role","age","contact","link","avail","notes","city","height","languages","skills","gender"])f.elements[k].value=i?i[k]||"":(k==="role"?$("role").value:"");
 $("dlg").showModal()}
async function shrink(file){const b=await createImageBitmap(file),w=Math.min(400,b.width),c=el("canvas");c.width=w;c.height=b.height*w/b.width;c.getContext("2d").drawImage(b,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.75)}
$("f").onsubmit=async()=>{const f=$("f"),old=edit,file=f.elements.photo.files[0];
 const x={id:old?old.id:"a"+Date.now(),status:old?old.status:tab,img:old?old.img:""};
 for(const k of ["name","role","age","contact","link","avail","notes","city","height","languages","skills","gender"])x[k]=f.elements[k].value.trim();
 let bad=false;try{if(file)x.img=await shrink(file)}catch(e){bad=true}
 if(old){if(!file||bad)delete x.img;delete x.status}
 await save(x,false,!!old);if(bad)$("msg").textContent="That photo couldn’t be read. Try a JPG or PNG."};
$("add").onclick=()=>open(null);$("cancel").onclick=()=>$("dlg").close();
$("del").onclick=()=>{if(!sure){sure=true;$("del").textContent="Confirm removal";return}save(edit,true);$("dlg").close()};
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
  try{const img=await shrink(file);await save({id:"a"+Date.now()+"-"+n,name:file.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," "),role,status,img,age:"",contact:"",link:"",avail:"",notes:""})}catch(e){bad++}}
 $("files").value="";render();if(bad)$("msg").textContent=bad+" of "+all.length+" photos couldn’t be read. Try JPG or PNG."};
$("view").onclick=()=>{side=!side;try{localStorage.setItem("view",side?"side":"grid")}catch(e){}render()};
$("all").onclick=()=>{const boxes=[...document.querySelectorAll(".tick input")],on=!boxes.every(c=>c.checked);boxes.forEach(c=>{if(c.checked!==on)c.click()})};
$("rm").onclick=async()=>{const b=$("rm");if(!b.textContent.startsWith("Yes")){b.textContent="Yes, remove "+picked.size+" for the whole team";return}
 const gone=items.filter(i=>picked.has(i.id));picked.clear();render();for(const i of gone)await save(i,true)};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&picked.size&&!document.querySelector("dialog[open]")){picked.clear();render()}});
[...FIL,"sort"].forEach(k=>$(k).oninput=$(k).onchange=render);
$("freset").onclick=()=>{FIL.forEach(k=>$(k).value="");render()};
$("role").onchange=render;$("q").oninput=render;
const ready=()=>$("add").disabled=$("newcat").disabled=$("newsub").disabled=$("bulk").disabled=false;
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
    people=null;
    $("mode").textContent="Shared team board: changes sync for everyone signed in.";
    const err=()=>{$("msg").textContent="Couldn’t load the shared board. Check the Supabase setup and reload."};
    cats.onSnapshot(s=>{custom=s.docs.map(d=>({...d.data()})).sort((a,b)=>String(a.id).localeCompare(String(b.id)));if(!$("add").disabled)render()},err);
    vcol.onSnapshot(s=>{votes=s.docs.map(d=>({...d.data()}));if(!$("add").disabled)render()},err);
    col.onSnapshot(s=>{items=s.docs.map(d=>({...d.data()}));ready();render()},err);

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
const setLook=v=>{document.documentElement.dataset.look=v;$("look").textContent=v==="v1"?"Switch to brat":"Switch to v1 pink"};
let look="brat";try{look=localStorage.getItem("look")||look}catch(e){}
setLook(look);
$("look").onclick=()=>{look=look==="v1"?"brat":"v1";try{localStorage.setItem("look",look)}catch(e){}setLook(look)};
