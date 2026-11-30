/* --------------------------------------------------
   DATI
-------------------------------------------------- */
const STORAGE_KEY = "beanflow_data_v1";   // stessa chiave: i tuoi dati restano

const DAY_START = 7*60;     // le attività vengono programmate dalle 07:00...
const DAY_END = 22*60;      // ...alle 22:00
const BUFFER = 15;          // pausa prima e dopo ogni impegno (minuti)
const MAX_PER_DAY = 240;    // massimo di minuti extra al giorno
const HORIZON = 35;         // il planner prepara i prossimi 35 giorni

// Carico giornaliero: 24 ore - 10 per dormire e mangiare
const AVAILABLE = (24-10)*60;
const HEAVY = 0.75;         // da qui la linea diventa rossa (10 ore e mezza)
const RELAX = 0.25;         // fino a qui è una giornata di relax (3 ore e mezza)

// L'emoji è il valore salvato (compatibile con i vecchi dati), icon è la tua immagine
const moods = [
  {emoji:"😄",label:"Bellissima",get icon(){return friend().code+"01";}},
  {emoji:"😊",label:"Buona",get icon(){return friend().code+"02";}},
  {emoji:"😌",label:"Tranquilla",get icon(){return friend().code+"03";}},
  {emoji:"🙂",label:"Così così",get icon(){return friend().code+"04";}},
  {emoji:"🥲",label:"Difficile",get icon(){return friend().code+"05";}}
];

// gli amici di supporto: cinque faccine per l'umore e la figura che sta con te
const FRIENDS=[
  {id:"gattino",name:"Gattino",code:"cat"},{id:"rana",name:"Rana",code:"ran"},{id:"capibara",name:"Capibara",code:"cpb"},
  {id:"stella",name:"Stella marina"},{id:"fiorellino",name:"Fiorellino"},{id:"conchiglia",name:"Conchiglia"},{id:"pulcino",name:"Pulcino"},
  {id:"falena",name:"Falena",code:"fal"},{id:"pianeti",name:"Pianeti",code:"pla"},{id:"volpina",name:"Volpina",code:"vol"},
  {id:"pinguino",name:"Pinguino",code:"pin"},{id:"unicorno",name:"Unicorno",code:"uni"}];
const friend=()=>FRIENDS.find(f=>f.id===data.friend && f.code) || FRIENDS[0];
const friendIcon=()=>ICONS[friend().code+"06"];
const isCat=()=>friend().code==="cat";
const say=text=>isCat() ? `Miao! ${text}` : text;   // solo il gattino dice "Miao"
const range = p => Object.keys(ICONS).filter(k=>k.startsWith(p)).sort();
const creatures = [...new Set(["att","nat","ext","ris","sta","dif","esp","base"].flatMap(range)
  .concat("mood06",range("ele"),range("tav"),range("ani"),range("mix")))].filter(id=>ICONS[id]);

const dayLong = ["Lunedì","Martedì","Mercoledì","Giovedì","Venerdì","Sabato","Domenica"];
const dayShort = ["Lun","Mar","Mer","Gio","Ven","Sab","Dom"];

const pickers = {
  activity:{id:"emojiPicker",selected:"att01"},
  spont:{id:"spontPicker",selected:"ext03"}
};

let openDay = null;       // giorno con la tendina aperta
let editingId = null;     // attività che stai modificando
let currentMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let data = loadData();

function defaultData() {
  return {activities:[],fixed:[],plan:{},logs:{},moods:{},spontaneous:{},fixedNotes:{},memories:{},garden:{},
    extraCats:[{id:"c1",name:"Benessere personale",color:"#7fb77e"},{id:"c2",name:"Benessere sociale",color:"#ee9ab0"},
               {id:"c3",name:"Impegni pratici",color:"#e9b653"}],
    fixedDone:{},ratings:{},fixedHistory:{},gardenSpots:{},since:"",schema:0,askRatings:true,friend:"gattino",todos:[],together:{}};
}
function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? {...defaultData(), ...JSON.parse(saved)} : defaultData();
  } catch(e) { return defaultData(); }
}
function saveData() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
  catch(e) { alert("Non riesco a salvare i dati in questo browser."); }
}

/* --------------------------------------------------
   UTILITÀ
-------------------------------------------------- */
function uid() { return Date.now().toString(36)+Math.random().toString(36).slice(2,9); }
function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function parseDate(key) { const [y,m,d]=key.split("-").map(Number); return new Date(y,m-1,d); }
function addDays(date,n) { const r=new Date(date); r.setDate(r.getDate()+n); return r; }
function mondayOf(date) { const r=addDays(date,-((date.getDay()+6)%7)); r.setHours(0,0,0,0); return r; }
function weekIndex(date) { return (date.getDay()+6)%7; }
function formatDate(date) {
  return date.toLocaleDateString(locale(),{weekday:"long",day:"numeric",month:"long",year:"numeric"});
}
function toMin(t) { const [h,m]=t.split(":").map(Number); return h*60+m; }
function toTime(n) { return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0"); }
function minutesOf(x) { return (Number(x.duration)||30) * (x.unit==="h" ? 60 : 1); }
const travelOf=x=>Number(x?.travel)||0;     // minuti totali, andata e ritorno
const extrasOn=key=>data.spontaneous[key]||[];
const isDone=x=>x.done!==false;                // le vecchie spontanee risultano già fatte
const activeExtras=key=>extrasOn(key).filter(x=>!x.missed);   // quelle "non fatte" non occupano tempo
function activityById(id) { return data.activities.find(a=>a.id===id); }
const isPausedOn=(item,key)=>(item.pauses||[]).some(p=>key>=p.from && (!p.to || key<=p.to));
const isActiveOn=(item,key)=>!item.archived && !isPausedOn(item,key);
function fixedFor(date) {
  const key=dateKey(date);
  // per i giorni passati vale la copia di allora: modificare un orario non riscrive la storia
  const list=key<dateKey(new Date()) && data.fixedHistory?.[key]
    ? data.fixedHistory[key] : data.fixed.filter(f=>Number(f.day)===weekIndex(date) && isActiveOn(f,key));
  return [...list].sort((a,b)=>a.start.localeCompare(b.start));
}
function rememberHistory() {
  const today=dateKey(new Date());
  if(!data.since) data.since=[...Object.keys(data.logs),...Object.keys(data.moods),...Object.keys(data.spontaneous),
    ...Object.keys(data.memories),...Object.keys(data.plan),today].filter(k=>k<=today).sort()[0];
  for(let d=parseDate(data.since); dateKey(d)<today; d=addDays(d,1))
    data.fixedHistory[dateKey(d)] ||= data.fixed.filter(f=>Number(f.day)===weekIndex(d) && isActiveOn(f,dateKey(d))).map(f=>({...f}));
}
function escapeHTML(str) {
  return String(str??"").replaceAll("&","&amp;").replaceAll("<","&lt;")
    .replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;");
}

// Mostra la tua immagine; per le vecchie attività salvate usa l'emoji
function iconHTML(item,cls="ico") {
  const id=item?.icon;
  return ICONS[id] ? `<img class="${cls}" src="${ICONS[id]}" alt="">`
                   : `<span class="${cls} emo">${escapeHTML(item?.emoji||"🌱")}</span>`;
}
function view(item) {   // nome e icona aggiornati dell'attività
  const a=activityById(item.activityId);
  return {name:a?.name||item.name||"Attività", icon:a?.icon||item.icon, emoji:a?.emoji||item.emoji};
}
function moodHTML(value,cls="ico") {
  const m=moods.find(x=>x.emoji===value);
  return m ? `<img class="${cls}" src="${ICONS[m.icon]}" alt="${m.label}" title="${m.label}">` : "";
}

/* --------------------------------------------------
   PIANO E LOG
-------------------------------------------------- */
function mergePlanAndLogs(key) {
  const plan=data.plan[key]||[], logs=data.logs[key]||[];
  const merged=plan.map(p=>({...p,...(logs.find(l=>l.id===p.id)||{})}));
  logs.forEach(l=>{ if(!merged.some(m=>m.id===l.id)) merged.push(l); });
  return merged.sort((a,b)=>(a.time||"").localeCompare(b.time||""));
}
function beansOf(key) {   // i fagiolini arrivano solo dalle attività da coltivare
  return mergePlanAndLogs(key).filter(x=>x.status==="done");
}
function setStatus(key,id,status) {
  const item=mergePlanAndLogs(key).find(x=>x.id===id);
  if(!item) return;
  const logs=data.logs[key] ||= [];
  const old=logs.find(x=>x.id===id);
  if(old) Object.assign(old,{status,at:Date.now()}); else logs.push({...item,status,at:Date.now()});
  if(status!=="done") delete data.ratings["a:"+id];
  saveData(); renderAll();
  playSound(status==="done"?"done":status==="skipped"?"flop":"pop");
}
function markDone(key,id) {
  if(key>dateKey(new Date())) { alert("Questo giorno non è ancora arrivato 🌱"); return; }
  const item=mergePlanAndLogs(key).find(x=>x.id===id);
  setStatus(key,id,"done");
  const a=item && activityById(item.activityId);
  if(a) showWatering(a);
  if(item) askRating({ref:"a:"+id,kind:"activity",date:key,name:view(item).name,group:item.activityId||"a:"+nameKey(view(item).name)});
}
function undoDone(key,id) { setStatus(key,id,"pending"); }
function skipItem(key,id) { setStatus(key,id,"skipped"); }

/* --------------------------------------------------
   INCASTRO ORARIO
-------------------------------------------------- */
const around=(start,end,travel)=>[start-Math.ceil(travel/2),end+Math.ceil(travel/2)];
function busyIntervals(date,tasks) {   // il viaggio è diviso metà prima e metà dopo
  const key=dateKey(date), shared=sharedOn(key,dayItems(key,tasks));
  tasks=tasks.filter(t=>!shared.noTime.has("a:"+t.id));
  return fixedFor(date).filter(f=>!shared.noTime.has("f:"+f.id)).map(f=>around(toMin(f.start),toMin(f.end),travelOf(f)))
    .concat(tasks.filter(t=>t.time).map(t=>around(toMin(t.time),toMin(t.time)+minutesOf(t),travelOf(t))))
    .concat(activeExtras(key).filter(x=>x.time && x.duration && !shared.noTime.has("e:"+x.id))
      .map(x=>around(toMin(x.time),toMin(x.time)+x.duration,travelOf(x))));
}

// Primo orario libero, partendo dal momento preferito. null = non c'è posto
function findSlot(date,duration,pref,tasks,travel=0) {
  const now=new Date();
  const key=dateKey(date), todayKey=dateKey(now);
  if(key<todayKey) return null;
  let min=DAY_START;
  if(key===todayKey) min=Math.max(min,Math.ceil((now.getHours()*60+now.getMinutes()+10)/15)*15);

  const windows={morning:[7*60,12*60],afternoon:[12*60,18*60],evening:[18*60,DAY_END]};
  const wanted={morning:9*60,afternoon:14*60,evening:18*60+30}[pref] || 10*60;
  const busy=busyIntervals(date,tasks), half=Math.ceil(travel/2);
  const free=[];
  for(let s=Math.ceil((min+half)/15)*15; s+duration+half<=DAY_END; s+=15) {
    if(busy.every(([a,b])=>s+duration+half+BUFFER<=a || s-half>=b+BUFFER)) free.push(s);
  }
  if(!free.length) return null;
  const w=windows[pref];
  const score=s=>(w && (s<w[0]||s>=w[1]) ? 10000 : 0) + Math.abs(s-wanted);
  free.sort((a,b)=>score(a)-score(b));
  return {time:toTime(free[0]), preferred:!w || (free[0]>=w[0] && free[0]<w[1])};
}

// Quanto pesa un giorno: serve per distribuire in modo equilibrato
function dayWeight(date,tasks) {
  const key=dateKey(date), shared=sharedOn(key,dayItems(key,tasks));
  const time=(ref,v)=>shared.noTime.has(ref)?0:v, way=(ref,v)=>shared.noTravel.has(ref)?0:v;
  const extra=tasks.reduce((s,t)=>s+time("a:"+t.id,minutesOf(t))+way("a:"+t.id,travelOf(t)),0)
    +activeExtras(key).reduce((s,x)=>s+time("e:"+x.id,x.duration||0)+way("e:"+x.id,travelOf(x)),0);
  const fixed=fixedFor(date).reduce((s,f)=>s+time("f:"+f.id,toMin(f.end)-toMin(f.start))+way("f:"+f.id,travelOf(f)),0);
  const hard=tasks.filter(t=>activityById(t.activityId)?.intensity==="high").length;
  return {extra,hard,score:extra+fixed*0.4};
}
// quante ALTRE attività della stessa categoria (Corpo, Mente, Spirito...) ci sono già
function sameCategory(a,tasks) {
  if(!a || a.category==="Altro") return 0;
  return tasks.filter(t=>t.activityId!==a.id && activityById(t.activityId)?.category===a.category).length;
}

function newTask(a,time) {
  return {id:uid(),activityId:a.id,name:a.name,icon:a.icon,emoji:a.emoji,
          duration:a.duration,unit:a.unit,travel:travelOf(a),time,status:"pending"};
}

/* ---- Cicli: "N volte ogni X giorni/settimane/mesi/anni" a partire dalla data di inizio ---- */
function addMonths(date,n) {
  const r=new Date(date.getFullYear(),date.getMonth()+n,1);
  r.setDate(Math.min(date.getDate(),new Date(r.getFullYear(),r.getMonth()+1,0).getDate()));
  return r;
}
function cycleStart(a,k) {
  const s=parseDate(a.start), n=k*(a.every||1);
  if(a.frequency==="daily") return addDays(s,n);
  if(a.frequency==="weekly") return addDays(s,7*n);
  return addMonths(s,a.frequency==="yearly"?12*n:n);
}
function cyclesBetween(a,from,to) {
  const list=[];
  for(let k=0;;k++) {
    const s=cycleStart(a,k);
    if(dateKey(s)>to) return list;
    const e=addDays(cycleStart(a,k+1),-1);
    if(dateKey(e)>=from) list.push({start:s,end:e,key:dateKey(s),endKey:dateKey(e)});
  }
}
function allItems() {
  return [...new Set([...Object.keys(data.plan),...Object.keys(data.logs)])]
    .flatMap(date=>mergePlanAndLogs(date).map(x=>({...x,date})));
}

// full=false: aggiunge solo ciò che manca. full=true: ridistribuisce da oggi in poi.
// Il giorno in corso non si tocca: si ricalcola sempre da domani.
// Eccezioni: un'attività appena creata (newId) e un giorno che non era mai stato programmato.
function buildPlan(full,newId=null) {
  const today=dateKey(new Date());
  if(full) {
    Object.keys(data.plan).filter(k=>k>today).forEach(k=>{
      // restano quelle spostate a mano, a meno che ora si sovrappongano a un impegno
      const date=parseDate(k);
      const clash=x=>{
        if(!x.time) return false;
        const [a,b]=around(toMin(x.time),toMin(x.time)+minutesOf(x),travelOf(x));
        return busyIntervals(date,[]).some(([c,d])=>a<d && b>c);
      };
      const removed=new Set(mergePlanAndLogs(k).filter(x=>x.status==="pending" && !isGrouped(k,"a:"+x.id) &&
        (clash(x) || !x.moved)).map(x=>x.id));
      data.plan[k]=data.plan[k].filter(x=>!removed.has(x.id));
      if(data.logs[k]) data.logs[k]=data.logs[k].filter(x=>!removed.has(x.id));
    });
  }
  const days={};
  for(let i=0;i<HORIZON;i++) {
    const date=addDays(parseDate(today),i), key=dateKey(date);
    days[key]={date,key,tasks:mergePlanAndLogs(key).filter(x=>x.status!=="skipped")};
  }
  const lastKey=dateKey(addDays(parseDate(today),HORIZON-1));
  const existing=allItems();
  const between=(from,to)=>Object.values(days).filter(d=>d.key>=from && d.key<=to);

  // elenco delle "cose da piazzare", ognuna con la sua finestra di giorni
  const dayNeverPlanned=!!data.plannedUntil && data.plannedUntil<today;
  const todayOpen=a=>dayNeverPlanned || a.id===newId;
  const jobs=[];
  data.activities.forEach(a=>{
    cyclesBetween(a,today,lastKey).forEach(c=>{
      const have=existing.filter(x=>x.activityId===a.id && !x.replaced &&
        (x.cycle ? x.cycle===c.key : x.date>=c.key && x.date<=c.endKey)).length;
      const length=Math.round((c.end-c.start)/864e5)+1;
      if(a.archived) return;
      let open=0;
      for(let d=0;d<length;d++) if(!isPausedOn(a,dateKey(addDays(c.start,d)))) open++;
      const wanted=open===length ? a.count : Math.round(a.count*open/length);
      for(let i=have;i<wanted;i++) {
        // il ciclo è diviso in parti uguali, così le ripetizioni restano distanziate
        const first=Math.floor(i*length/a.count);
        const last=Math.max(first,Math.floor((i+1)*length/a.count)-1);
        let from=dateKey(addDays(c.start,first)), to=dateKey(addDays(c.start,last));
        if(to<today) { from=today; to=c.endKey; }
        if(from<today) from=today;
        if(from>lastKey) continue;
        if(c.endKey<=today && !todayOpen(a)) continue;   // il suo periodo finisce oggi
        jobs.push({a,c,from,to,width:between(from,to).length});
      }
    });
  });

  const rank={high:3,normal:2,low:1};
  jobs.sort((x,y)=>(x.width-y.width) || (rank[y.a.priority]-rank[x.a.priority])
    || (minutesOf(y.a)-minutesOf(x.a)) || x.from.localeCompare(y.from));

  const missing={};
  jobs.forEach(({a,c,from,to})=>{
    if(!between(from>c.key?c.key:from,c.endKey).some(d=>isActiveOn(a,d.key))) return;
    const pick=candidates=>{
      const options=[];
      candidates.filter(day=>isActiveOn(a,day.key)).forEach(day=>{
        const w=dayWeight(day.date,day.tasks);
        if(w.extra+minutesOf(a)+travelOf(a)>MAX_PER_DAY) return;
        const slot=findSlot(day.date,minutesOf(a),a.time,day.tasks,travelOf(a));
        if(!slot) return;
        const same=day.tasks.filter(t=>t.activityId===a.id).length;
        const outside=day.key<from || day.key>to;     // fuori dalla sua parte di ciclo
        options.push({day,slot,score:same*100000 + sameCategory(a,day.tasks)*50000 + (outside?20000:0)
          + (slot.preferred?0:300) + w.score
          + (w.extra===0?-400:0) + (a.intensity==="high"?w.hard*250:0)});
      });
      return options.sort((x,y)=>x.score-y.score)[0];
    };
    // sceglie in tutto il ciclo: meglio categorie diverse, poi ripetizioni ben distanziate
    const best=pick(between(c.key>today?c.key:today,c.endKey).filter(d=>d.key>today || todayOpen(a)));
    if(!best) { missing[a.name]=(missing[a.name]||0)+1; return; }
    const task={...newTask(a,best.slot.time),cycle:c.key};
    best.day.tasks.push(task);
    (data.plan[best.day.key] ||= []).push(task);
  });
  data.plannedUntil=lastKey;
  saveData();
  return missing;
}

function showPlanMessage(missing) {
  const list=Object.entries(missing).map(([n,c])=>`${n} (${c}×)`).join(", ");
  document.getElementById("plannerMessage").textContent = list
    ? `🌿 Programma aggiornato. Non ho trovato posto per: ${list}. Prova a ridurre durata o frequenza.`
    : "🌿 Il tuo programma è aggiornato, senza sovrapposizioni con i tuoi impegni.";
}
function generatePlan() {
  if(!data.activities.length) {
    alert("Prima aggiungi qualche attività nella sezione Attività 🌱");
    goView("activities"); return;
  }
  showPlanMessage(buildPlan(true));
  renderAll();
}

function reschedule(key,id) {
  const item=mergePlanAndLogs(key).find(x=>x.id===id);
  if(!item) return;
  const a=activityById(item.activityId);
  const today=dateKey(new Date());
  // si riparte sempre da domani (o dal giorno dopo, se l'attività era più avanti)
  const first = addDays(parseDate(key>today?key:today),1);

  const options=[];
  for(let i=0;i<7;i++) {
    const date=addDays(first,i), k=dateKey(date);
    if(a && !isActiveOn(a,k)) continue;
    const tasks=mergePlanAndLogs(k).filter(x=>x.status!=="skipped");
    const w=dayWeight(date,tasks);
    if(w.extra+minutesOf(item)+travelOf(item)>MAX_PER_DAY) continue;
    const slot=findSlot(date,minutesOf(item),a?.time,tasks,travelOf(item));
    if(!slot) continue;
    const same=tasks.some(t=>t.activityId===item.activityId);
    options.push({date,k,slot,score:(same?100000:0)+sameCategory(a,tasks)*50000+(slot.preferred?0:300)+w.score+i*60});
  }
  if(!options.length) { alert("Non ho trovato uno spazio libero nei prossimi giorni."); return; }
  options.sort((x,y)=>x.score-y.score);
  const best=options[0];

  (data.plan[best.k] ||= []).push({...item,id:uid(),time:best.slot.time,status:"pending",moved:true,replaced:false});
  const logs=data.logs[key] ||= [];
  let old=logs.find(x=>x.id===id);
  if(!old) logs.push(old={...item});
  old.replaced=true;   // non conta più: vale la copia spostata
  alert(`🌱 Ho spostato "${view(item).name}" a ${formatDate(best.date)} alle ${best.slot.time}.`);
  setStatus(key,id,"skipped");
}

/* --------------------------------------------------
   NAVIGAZIONE
-------------------------------------------------- */
function showView(name,button) {
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
  document.getElementById(name+"View").classList.add("active");
  document.querySelectorAll(".nav button").forEach(b=>b.classList.toggle("active",b===button));
  renderAll();
}
function goView(name) {
  showView(name,[...document.querySelectorAll(".nav button")]
    .find(b=>b.getAttribute("onclick").includes(`'${name}'`)));
}

/* --------------------------------------------------
   ELEMENTI COMUNI
-------------------------------------------------- */
const nameKey=s=>String(s).trim().toLowerCase();
function noteOf(name) { return data.fixedNotes?.[nameKey(name)]||""; }
const travelText=x=>travelOf(x)?`viaggio ${hours(travelOf(x))}`:"";
function fixedHTML(f,key="") {
  const note=noteOf(f.name), done=(data.fixedDone[key]||[]).includes(f.id);
  const button = key && key<=dateKey(new Date())
    ? `<div class="fixedActions"><button class="secondary" onclick="doneFixed('${key}','${f.id}')">${done?"✓ Fatto · Valuta":"✓ Fatto"}</button>
       ${done?`<button class="skipButton" onclick="undoFixed('${key}','${f.id}')">↩ Annulla</button>`:""}</div>` : "";
  return `<div class="fixedItem" style="background:${escapeHTML(f.color||"#e9e5d8")}">
    <div class="activityInfo"><b translate="no">${escapeHTML(f.name)}</b>
    <div class="small">${[`${f.start} – ${f.end}`,travelText(f)].filter(Boolean).join(" · ")}</div>
    ${note?`<div class="noteText small" translate="no">${escapeHTML(note)}</div>`:""}</div>${button}</div>`;
}
function doneFixed(key,id) {
  const f=fixedFor(parseDate(key)).find(x=>x.id===id);
  if(!f) return;
  const list=data.fixedDone[key] ||= [], ref=`f:${id}:${key}`;
  const info={ref,kind:"fixed",date:key,name:f.name,group:"f:"+nameKey(f.name)};
  if(list.includes(id)) { openRating(info); return; }
  list.push(id); saveData(); renderAll(); playSound("done"); askRating(info);
}
function undoFixed(key,id) {
  data.fixedDone[key]=(data.fixedDone[key]||[]).filter(x=>x!==id);
  delete data.ratings[`f:${id}:${key}`];
  saveData(); renderAll(); playSound("pop");
}
function taskHTML(key,item,showDay=false) {
  const v=view(item), status=item.status||"pending";
  const meta=[showDay?formatDate(parseDate(key)):"", item.time||"", `${item.duration||30} ${item.unit||"min"}`, travelText(item)]
    .filter(Boolean).join(" · ");
  const call=fn=>`${fn}('${key}','${item.id}')`;
  let actions;
  if(status==="pending") actions=`<div class="activityActions">
      <button class="doneButton" onclick="${call("markDone")}">✓ Fatto</button>
      <button class="moveButton" onclick="${call("reschedule")}">↻ Ricalcola</button>
      <button class="skipButton" onclick="${call("skipItem")}">Non recuperare</button></div>`;
  else actions=`<div class="activityActions">
      ${status==="done"?`<button class="moveButton" onclick="${call("rateItem")}">${data.ratings["a:"+item.id]?"Valutazione ✓":"Valuta"}</button>`:""}
      <button class="${status==="done"?"doneButton":"skipButton"}" onclick="${call("undoDone")}">↩ Annulla</button></div>`;
  // una voce spostata non si può riattivare, altrimenti si sdoppia
  if(status==="skipped") actions=`<span class="tag">Saltata o spostata</span>`;
  return `<div class="activityItem ${status}">
    <div class="activityEmoji">${iconHTML(v)}</div>
    <div class="activityInfo"><div class="activityName" translate="no">${escapeHTML(v.name)}</div>
    <div class="activityMeta">${meta}</div></div>${actions}</div>`;
}
function rateItem(key,id) {
  const item=mergePlanAndLogs(key).find(x=>x.id===id);
  if(item) openRating({ref:"a:"+id,kind:"activity",date:key,name:view(item).name,group:item.activityId||"a:"+nameKey(view(item).name)});
}
function renderMoodPicker(containerId,key) {
  const el=document.getElementById(containerId);
  el.innerHTML=moods.map(m=>`
    <button class="moodOption ${data.moods[key]===m.emoji?"selected":""}" onclick="setMood('${key}','${m.emoji}')">
      <img src="${ICONS[m.icon]}" alt=""><span>${m.label}</span></button>`).join("");
}
function setMood(key,emoji) {
  if(data.moods[key]===emoji) delete data.moods[key]; else data.moods[key]=emoji;
  playSound("mood");
  saveData(); renderAll();
}

// ogni creaturina del giorno, toccata, dice in quale attività ti ha accompagnato
function companionsHTML(key) {
  const list=beansOf(key).map(view).concat(extrasOn(key).filter(isDone));
  if(!list.length) return "";
  return `<div class="companions"><div class="companionRow">${list.map(v=>
    `<button class="companion" data-name="${escapeHTML(v.name)}" aria-label="${escapeHTML(v.name)}" onclick="showCompanion(this)">${iconHTML(v,"harvest")}</button>`).join("")}</div>
    <div class="companionName" role="status" hidden></div></div>`;
}
function showCompanion(button) {
  const box=button.closest(".companions"), label=box.querySelector(".companionName");
  box.querySelectorAll(".companion").forEach(b=>b.classList.toggle("selected",b===button));
  label.textContent=`Ti ha accompagnato in: ${button.dataset.name}`;
  label.hidden=false; playSound("pop");
}

/* --------------------------------------------------
   OGGI
-------------------------------------------------- */
function renderToday() {
  const today=dateKey(new Date()), date=parseDate(today);
  document.getElementById("todayDate").textContent=formatDate(date);

  const beans=beansOf(today);
  document.getElementById("todayBeanSummary").innerHTML =
    companionsHTML(today) || `<img class="harvest" src="${ICONS.ele02}" alt="">`;
  document.getElementById("todaySummaryText").textContent =
    (beans.length===1 ? "1 fagiolino raccolto" : `${beans.length} fagiolini raccolti`)
    +(extrasOn(today).some(isDone) ? ` · ${extrasOn(today).filter(isDone).length} extra` : "");

  // attività degli ultimi 14 giorni ancora in sospeso
  let late="";
  for(let d=addDays(date,-14); dateKey(d)<today; d=addDays(d,1)) {
    const k=dateKey(d);
    mergePlanAndLogs(k).filter(x=>(x.status||"pending")==="pending").forEach(x=>late+=taskHTML(k,x,true));
  }
  document.getElementById("lateCard").style.display=late?"block":"none";
  document.getElementById("lateTasks").innerHTML=late;

  const all=mergePlanAndLogs(today);
  const rows=fixedFor(date).map(f=>({ref:"f:"+f.id,html:fixedHTML(f,today)}))
    .concat(all.map(x=>({ref:"a:"+x.id,html:taskHTML(today,x)})))
    .concat(extrasOn(today).map(s=>({ref:"e:"+s.id,extra:true,html:extraHTML(today,s)})));
  const stacked=stackDay(today,rows);
  let html=stacked.filter(r=>!r.extra).map(r=>r.html).join("");
  if(!all.length) html+=`<p class="small">Nessuna attività programmata. Puoi generare la tua settimana dal Planner ✨</p>`;
  if(stacked.some(r=>r.extra)) html+=`<h3 class="extraHeading">Attività extra del giorno</h3>`
    +stacked.filter(r=>r.extra).map(r=>r.html).join("");
  document.getElementById("todayTasks").innerHTML=html;

  document.getElementById("todayLoad").innerHTML=loadHTML(today);
  document.getElementById("memoryList").innerHTML=memoriesHTML(today);
  renderMoodPicker("todayMoodPicker",today);
}

/* --------------------------------------------------
   CALENDARIO
-------------------------------------------------- */
function changeMonth(n) {
  currentMonth=new Date(currentMonth.getFullYear(),currentMonth.getMonth()+n,1);
  renderCalendar(); renderStats();
}
function goCurrentMonth() {
  const now=new Date();
  openDay=null;
  currentMonth=new Date(now.getFullYear(),now.getMonth(),1);
  renderAll();
}
function renderCalendar() {
  const grid=document.getElementById("calendarGrid");
  grid.innerHTML=dayShort.map(d=>`<div class="weekday">${d}</div>`).join("");
  document.getElementById("monthTitle").textContent=
    currentMonth.toLocaleDateString(locale(),{month:"long",year:"numeric"});

  const y=currentMonth.getFullYear(), m=currentMonth.getMonth();
  const offset=weekIndex(new Date(y,m,1)), total=new Date(y,m+1,0).getDate();
  const cells=Math.ceil((offset+total)/7)*7;
  let openRow=false;

  for(let i=0;i<cells;i++) {
    const n=i-offset+1;
    if(n<1||n>total) grid.insertAdjacentHTML("beforeend",`<div class="day empty"></div>`);
    else {
      const date=new Date(y,m,n), key=dateKey(date), beans=beansOf(key), mood=data.moods[key];
      if(key===openDay) openRow=true;
      const cell=document.createElement("button");
      cell.className="day"+(key===openDay?" selected":"")+(key===dateKey(new Date())?" today":"");
      cell.setAttribute("aria-label",`${formatDate(date)}, ${beans.length} fagiolini, ${extrasOn(key).length} attività extra`);
      cell.setAttribute("aria-expanded",key===openDay);
      const bottom = mood
        ? `<div class="beanCount">${beans.length?`${beans.length} ${iconHTML({icon:"base01"},"countIco")}`:""}</div>`
        : `<div class="beanDots">${beans.slice(0,4).map(b=>`<span class="miniWrap" data-name="${escapeHTML(view(b).name)}">${iconHTML(view(b),"mini")}</span>`).join("")}${beans.length>4?`<span>+${beans.length-4}</span>`:""}</div>`;
      const notes=todosOn(key).filter(t=>!t.done);
      cell.innerHTML=`<span class="dayNumber">${n}</span>${notes.length?`<span class="todoMark" title="Cose da fare">${notes.length}</span>`:""}
        <div class="fixedLines">${fixedFor(date).slice(0,3).map(f=>
          `<i style="background:${escapeHTML(f.color||"#e9e5d8")}" title="${escapeHTML(f.name)}"></i>`).join("")}</div>
        ${moodHTML(mood,"bigMood")}${bottom}
        ${extrasOn(key).length?`<div class="extraDots" title="${extrasOn(key).length} attività extra">${extrasOn(key).slice(0,5).map(x=>
          `<i style="background:${escapeHTML(catById(x.category).color)}"></i>`).join("")}</div>`:""}`;
      cell.onclick=e=>{
        const who=e.target.closest("[data-name]")?.dataset.name;
        openDay = openDay===key && !who ? null : key; playSound("tap"); renderCalendar();
        if(who) [...document.querySelectorAll("#dayDrawer .companion")].find(b=>b.dataset.name===who)?.click();
      };
      grid.appendChild(cell);
    }
    // la tendina si apre sotto la settimana del giorno scelto
    if(i%7===6 && openRow) {
      openRow=false;
      grid.insertAdjacentHTML("beforeend",`<div class="dayDrawer" id="dayDrawer"></div>`);
    }
  }
  if(document.getElementById("dayDrawer")) renderDayDrawer(openDay);
}
function renderDayDrawer(key) {
  const date=parseDate(key), today=dateKey(new Date()), beans=beansOf(key);
  // un unico elenco in ordine di orario
  const rows=stackDay(key,fixedFor(date).map(f=>({ref:"f:"+f.id,time:f.start,html:fixedHTML(f,key)}))
    .concat(mergePlanAndLogs(key).map(x=>({ref:"a:"+x.id,time:x.time||"99",html:taskHTML(key,x)})))
    .concat(extrasOn(key).map(s=>({ref:"e:"+s.id,time:s.time||"99",html:extraHTML(key,s)})))
    .sort((a,b)=>a.time.localeCompare(b.time)));

  let html=`<div class="dayTitle"><h3 style="margin:0">${formatDate(date)}</h3>
      <button class="secondary" aria-label="Chiudi" onclick="openDay=null;renderCalendar()">▲</button></div>
    <p class="small">${beans.length===1?"1 fagiolino raccolto":beans.length+" fagiolini raccolti"}</p>
    ${companionsHTML(key)}
    ${loadHTML(key)}
    ${rows.map(r=>r.html).join("") || `<p class="small">Questo giorno è ancora un piccolo spazio vuoto. 🌿</p>`}`;
  if(data.memories[key]?.length) html+=`<h3 style="margin-top:18px">Da ricordare</h3>${memoriesHTML(key)}`;
  if(key<=today) html+=`<h3 style="margin-top:18px">Com'è andata?</h3><div class="moodPicker" id="dayMoodPicker"></div>
`;
  html+=dayTodosHTML(key);
  html+=`<button class="primary" style="margin-top:14px" onclick="openExtra('${key}')">＋ Attività extra del giorno</button>`;
  document.getElementById("dayDrawer").innerHTML=html;
  if(key<=today) renderMoodPicker("dayMoodPicker",key);
  loadPhotos();
}

/* --------------------------------------------------
   SELETTORE ICONE
-------------------------------------------------- */
function renderPicker(name) {
  const p=pickers[name];
  document.getElementById(p.id).innerHTML=`<div class="iconGrid">${creatures.map(id=>
    `<button type="button" class="emojiOption ${id===p.selected?"selected":""}" aria-label="Creaturina ${id}"
      onclick="chooseIcon('${name}','${id}',this)"><img src="${ICONS[id]}" alt=""></button>`).join("")}</div>`;
}
function chooseIcon(name,id,button) {
  pickers[name].selected=id;
  button.parentNode.querySelectorAll(".emojiOption").forEach(b=>b.classList.toggle("selected",b===button));
}

/* --------------------------------------------------
   ATTIVITÀ E IMPEGNI
-------------------------------------------------- */
const el=id=>document.getElementById(id);

function setForm(a) {
  const v=a||{name:"",frequency:"weekly",every:1,count:3,duration:30,unit:"min",time:"any",
              category:"Creatività",intensity:"medium",priority:"normal",start:dateKey(new Date())};
  setTravel("activity",travelOf(a));
  const fields={activityName:"name",activityFrequency:"frequency",activityEvery:"every",activityCount:"count",
    activityDuration:"duration",activityDurationUnit:"unit",activityTime:"time",activityCategory:"category",
    activityIntensity:"intensity",activityPriority:"priority",activityStart:"start"};
  Object.entries(fields).forEach(([id,p])=>el(id).value=v[p]);
  const id=v.icon||"att01";
  pickers.activity.selected=id;
  el("activityFormTitle").textContent=a?"Modifica attività":"Nuova attività";
  updateFrequencyHint();
}
function updateFrequencyHint() {
  const a={frequency:el("activityFrequency").value,every:Math.max(1,Math.round(Number(el("activityEvery").value)||1)),
           count:Math.max(1,Math.round(Number(el("activityCount").value)||1))};
  el("frequencyHint").textContent=`Cioè: ${frequencyLabel(a)}`;
}
function openActivityForm(id=null) {
  editingId=id;
  setForm(id?activityById(id):null);
  el("activityFormCard").style.display="block";
  renderPicker("activity");
  el("activityFormCard").scrollIntoView({behavior:"smooth"});
}
function closeActivityForm() { el("activityFormCard").style.display="none"; editingId=null; }
function saveActivity() {
  const name=el("activityName").value.trim();
  if(!name) { alert("Scrivi il nome dell'attività 🌱"); return; }
  const whole=id=>Math.max(1,Math.round(Number(el(id).value)||1));
  const values={
    name, icon:pickers.activity.selected,
    frequency:el("activityFrequency").value,
    every:whole("activityEvery"), count:whole("activityCount"),
    start:el("activityStart").value||dateKey(new Date()),
    duration:Number(el("activityDuration").value)||30,
    unit:el("activityDurationUnit").value,
    time:el("activityTime").value,
    category:el("activityCategory").value,
    intensity:el("activityIntensity").value,
    priority:el("activityPriority").value,
    travel:getTravel("activity")
  };
  let newId=null;
  if(editingId) {
    const a=activityById(editingId);
    const changed=["frequency","every","count","start","duration","unit","time","category","intensity","priority","travel"]
      .some(p=>(a[p]||0)!==(values[p]||0));
    const newRhythm=["frequency","every","start"].some(p=>a[p]!==values[p]);
    Object.assign(a,values);
    if(changed) {   // se cambiano solo nome o icona, il programma resta com'è
      if(newRhythm) [...Object.values(data.plan),...Object.values(data.logs)].flat()
        .filter(x=>x.activityId===a.id).forEach(x=>delete x.cycle);
      dropFuturePending(a.id,false);   // oggi resta com'è
    }
  } else { newId=uid(); data.activities.push({id:newId,...values}); }
  closeActivityForm();
  playSound("save");
  showPlanMessage(buildPlan(false,newId));
  renderAll();
}
function dropFuturePending(activityId,withToday=true) {
  const today=dateKey(new Date());
  Object.keys(data.plan).filter(k=>k>today || (withToday && k===today)).forEach(k=>{
    const removed=new Set(mergePlanAndLogs(k).filter(x=>x.activityId===activityId && x.status==="pending").map(x=>x.id));
    data.plan[k]=data.plan[k].filter(x=>!removed.has(x.id));
    if(data.logs[k]) data.logs[k]=data.logs[k].filter(x=>!removed.has(x.id));
  });
}
function deleteActivity(id) {
  if(!confirm("Vuoi eliminare questa attività? I fagiolini già raccolti restano.")) return;
  const a=activityById(id);
  Object.values(data.logs).flat().filter(x=>x.activityId===id)
    .forEach(x=>Object.assign(x,{name:a.name,icon:a.icon,emoji:a.emoji,category:a.category}));
  dropFuturePending(id);
  data.activities=data.activities.filter(x=>x.id!==id);
  delete data.gardenSpots[id];
  if(editingId===id) closeActivityForm();
  saveData(); renderAll();
}

const PALETTE=[["#e9e5d8","Crema"],["#dcebd5","Salvia"],["#b9dcb0","Verde prato"],["#bfe3d6","Menta"],
  ["#bfe0e8","Acqua"],["#c4d8f2","Cielo"],["#c9cdf0","Pervinca"],["#e5daed","Lavanda"],["#d9bfe3","Glicine"],
  ["#ead4dc","Rosa cipria"],["#f6c1d0","Confetto"],["#f5b8ad","Corallo"],["#f8cfae","Pesca"],["#f3d58e","Miele"],
  ["#f0e3a3","Giallo"],["#dccab5","Nocciola"]];
function renderPalette() {
  const current=el("fixedColor").value;
  el("fixedPalette").innerHTML=PALETTE.map(([color,name])=>
    `<button type="button" class="swatch ${color===current?"selected":""}" style="background:${color}"
      title="${name}" aria-label="${name}" aria-pressed="${color===current}" onclick="el('fixedColor').value='${color}';renderPalette()">${color===current?"✓":""}</button>`).join("");
  const found=PALETTE.find(p=>p[0]===current);
  el("colorName").textContent=found?found[1]:"";
}
let editingFixed=null;
const openGroups=new Set(), openNotes=new Set();

function openFixedForm(id=null,name="") {
  editingFixed=id;
  const same=data.fixed.find(f=>nameKey(f.name)===nameKey(name));
  const f=data.fixed.find(x=>x.id===id) || {name,day:null,start:"09:00",end:"13:00",color:same?.color||"#e9e5d8"};
  el("fixedName").value=f.name; el("fixedStart").value=f.start; el("fixedEnd").value=f.end; el("fixedColor").value=f.color;
  el("fixedColorAll").checked=true; renderPalette();
  setTravel("fixed",travelOf(f));
  document.querySelectorAll("#fixedDays input").forEach(c=>c.checked=f.day!==null && Number(c.value)===Number(f.day));
  el("fixedFormTitle").textContent=id?"Modifica orario":"Nuovo impegno";
  el("fixedFormCard").style.display="block";
  el("fixedFormCard").scrollIntoView({behavior:"smooth"});
}
function closeFixedForm() { el("fixedFormCard").style.display="none"; editingFixed=null; }
function fixedChanged() { saveData(); showPlanMessage(buildPlan(true)); renderAll(); }
function saveFixed() {
  const name=el("fixedName").value.trim();
  const days=[...document.querySelectorAll("#fixedDays input:checked")].map(c=>Number(c.value));
  const start=el("fixedStart").value, end=el("fixedEnd").value, color=el("fixedColor").value;
  if(!name) { alert("Inserisci il nome dell'impegno."); return; }
  if(!days.length) { alert("Scegli almeno un giorno."); return; }
  if(!start || !end || end<=start) { alert("L'orario di fine deve essere dopo l'inizio."); return; }
  rememberHistory();
  const index=data.fixed.findIndex(f=>f.id===editingFixed);
  const travel=getTravel("fixed");
  const model=data.fixed[index] || data.fixed.find(f=>nameKey(f.name)===nameKey(name) && !f.archived);
  const entries=days.map((day,i)=>({id:(i===0 && index>=0)?editingFixed:uid(),name,day,start,end,color,travel,
    pauses:(model?.pauses||[]).map(p=>({...p}))}));
  if(index>=0) data.fixed.splice(index,1,...entries); else data.fixed.push(...entries);
  if(el("fixedColorAll").checked) data.fixed.forEach(f=>{ if(nameKey(f.name)===nameKey(name)) f.color=color; });
  openGroups.add(nameKey(name));
  closeFixedForm(); playSound("save"); fixedChanged();
}
function deleteFixed(id) {
  if(!confirm("Vuoi eliminare questo orario?")) return;
  rememberHistory();
  data.fixed=data.fixed.filter(f=>f.id!==id);
  if(editingFixed===id) closeFixedForm();
  fixedChanged();
}
function groupName(key) { return data.fixed.find(f=>nameKey(f.name)===key)?.name||key; }
function renameGroup(key) {
  const name=(prompt("Nuovo nome dell'impegno:",groupName(key))||"").trim();
  if(!name) return;
  const next=nameKey(name), note=data.fixedNotes[key];
  rememberHistory();
  Object.values(data.ratings).forEach(r=>{ if(r.group==="f:"+key) Object.assign(r,{group:"f:"+next,name}); });
  data.fixed.forEach(f=>{ if(nameKey(f.name)===key) f.name=name; });
  if(note && next!==key) {   // se unisci due gruppi, le note restano entrambe
    data.fixedNotes[next]=[data.fixedNotes[next],note].filter(Boolean).join("\n");
    delete data.fixedNotes[key];
  }
  if(openGroups.delete(key)) openGroups.add(next);
  closeFixedForm(); saveData(); renderAll();
}
function showNote(key) { openNotes.add(key); renderFixedList(); }
function saveNote(key,button) {
  const text=button.closest(".noteBox").querySelector("textarea").value.trim();
  if(text) data.fixedNotes[key]=text; else delete data.fixedNotes[key];
  openNotes.delete(key); saveData(); renderAll();
}
function renderFixedList() {
  const groups={};
  data.fixed.filter(f=>!f.archived).sort((a,b)=>a.day-b.day || a.start.localeCompare(b.start))
    .forEach(f=>(groups[nameKey(f.name)] ||= []).push(f));
  const list=el("fixedList");
  list.innerHTML=Object.keys(groups).sort().map(key=>{
    const rows=groups[key], note=data.fixedNotes[key]||"";
    return `<details class="fixedGroup" data-key="${escapeHTML(key)}" ${openGroups.has(key)?"open":""}>
      <summary><i style="background:${escapeHTML(rows[0].color)}"></i><b translate="no">${escapeHTML(rows[0].name)}</b>
        <span class="small">${rows.length} ${rows.length===1?"orario":"orari"}</span>${pauseBadge(rows[0])}</summary>
      ${rows.map(f=>`<div class="listItem"><div><b>${dayLong[f.day]}</b><div class="small">${[`${f.start} – ${f.end}`,travelText(f)].filter(Boolean).join(" · ")}</div></div>
        <div class="rowButtons"><button class="secondary" onclick="openFixedForm('${f.id}')">✎ Modifica</button>
        <button class="danger" aria-label="Elimina" onclick="deleteFixed('${f.id}')">×</button></div></div>`).join("")}
      ${openNotes.has(key)
        ? `<div class="noteBox"><textarea rows="3" aria-label="Nota" placeholder="Scrivi una nota...">${escapeHTML(note)}</textarea>
           <button class="secondary" data-act="saveNote">Salva nota</button></div>`
        : note?`<div class="notice noteText" translate="no">${escapeHTML(note)}</div>`:""}
      <div class="groupButtons">
        <button class="secondary" data-act="add">＋ Aggiungi orario</button>
        <button class="secondary" data-act="rename">Rinomina</button>
        ${currentPause(rows[0])?`<button class="secondary" data-act="resume">▶ Riprendi</button>`:`<button class="secondary" data-act="pause">Sospendi</button>`}
        <button class="secondary" data-act="archive">Archivia</button>
        ${openNotes.has(key)?"":`<button class="yellowButton" data-act="note">${note?"Modifica nota":"Aggiungi nota"}</button>`}
      </div></details>`;
  }).join("") || `<p class="small">Nessun impegno obbligatorio inserito.</p>`;

  list.querySelectorAll("details").forEach(d=>{
    const key=d.dataset.key;
    d.addEventListener("toggle",()=>d.open?openGroups.add(key):openGroups.delete(key));
    d.querySelectorAll("[data-act]").forEach(b=>b.onclick=()=>({
      add:()=>openFixedForm(null,groupName(key)), rename:()=>renameGroup(key),
      pause:()=>openPause("f:"+key), resume:()=>resumeItem("f:"+key), archive:()=>archiveItem("f:"+key),
      note:()=>showNote(key), saveNote:()=>saveNote(key,b)})[b.dataset.act]());
  });
}

function frequencyLabel(a) {
  const every=a.every||1;
  const [one,many,article]={daily:["giorno","giorni","ogni"],weekly:["settimana","settimane","ogni"],
    monthly:["mese","mesi","ogni"],yearly:["anno","anni","ogni"]}[a.frequency];
  return `${a.count} ${a.count===1?"volta":"volte"} ${article} ${every===1?one:every+" "+many}`;
}
function renderActivities() {
  const shown=data.activities.filter(a=>!a.archived);
  el("activityList").innerHTML = shown.length ? shown.map(a=>`
    <div class="listItem"><div style="display:flex;align-items:center;gap:10px">
      <div class="activityEmoji">${iconHTML(a)}</div>
      <div><b translate="no">${escapeHTML(a.name)}</b>
        <div class="small">${[frequencyLabel(a),`${a.duration} ${a.unit}`,travelText(a)].filter(Boolean).join(" · ")}</div>
        <span class="tag">${escapeHTML(a.category)}</span>${pauseBadge(a)}</div></div>
      <div class="rowButtons wrapButtons"><button class="secondary chartLink" onclick="openChart('${a.id}')">Grafico</button>
      <button class="secondary plantLink" onclick="openPlant('${a.id}')">La sua pianta</button>
      ${currentPause(a)?`<button class="secondary" onclick="resumeItem('a:${a.id}')">▶ Riprendi</button>`:`<button class="secondary" onclick="openPause('a:${a.id}')">Sospendi</button>`}
      <button class="secondary" onclick="archiveItem('a:${a.id}')">Archivia</button>
      <button class="secondary" onclick="openActivityForm('${a.id}')">✎ Modifica</button>
      <button class="danger" aria-label="Elimina" onclick="deleteActivity('${a.id}')">×</button></div></div>`).join("")
    : `<p class="small">Non hai ${data.activities.length?"attività in corso":"ancora piantato nessuna attività"}. 🌱</p>`;

  renderFixedList(); renderArchive();
}

/* --------------------------------------------------
   TEMPO DI PERCORRENZA
-------------------------------------------------- */
function setTravel(prefix,minutes) {
  el(prefix+"TravelOn").checked=minutes>0;
  el(prefix+"TravelMinutes").value=minutes||"";
  toggleTravel(prefix);
}
function toggleTravel(prefix) { el(prefix+"TravelBox").hidden=!el(prefix+"TravelOn").checked; }
function getTravel(prefix) {
  return el(prefix+"TravelOn").checked ? Math.max(0,Math.round(Number(el(prefix+"TravelMinutes").value)||0)) : 0;
}

/* --------------------------------------------------
   ATTIVITÀ EXTRA DEL GIORNO
-------------------------------------------------- */
const NO_CAT={id:"",name:"Senza categoria",color:"#b9b5a8"};
const catById=id=>data.extraCats.find(c=>c.id===id)||NO_CAT;
let editingExtra=null;   // {key,id}
let repeating=false;

function extraHTML(key,s) {
  const cat=catById(s.category), past=key<=dateKey(new Date()), done=isDone(s);
  const check=(state,on,label)=>`<button class="check ${state} ${on?"on":""}" aria-pressed="${on}"
      onclick="setExtraState('${key}','${s.id}','${state}')"><i>${on?(state==="done"?"✓":"✗"):""}</i>${label}</button>`;
  return `<div class="activityItem extra">
    <div class="activityEmoji">${iconHTML(s)}</div>
    <div class="activityInfo"><div class="activityName" translate="no">${escapeHTML(s.name)}</div>
    <div class="activityMeta">${[s.time,s.duration?hours(s.duration):"",travelText(s),past?"":"in programma"].filter(Boolean).join(" · ")}</div>
    <span class="catTag"><i style="background:${escapeHTML(cat.color)}"></i>${escapeHTML(cat.name)}</span></div>
    <div class="activityActions">
      ${past?check("done",done,"Fatto")+check("missed",!!s.missed,"Non fatto"):""}
      ${done?`<button class="moveButton" onclick="rateExtra('${key}','${s.id}')">${data.ratings["e:"+s.id]?"Valutazione ✓":"Valuta"}</button>`:""}
      <button class="secondary repeatButton" onclick="repeatExtra('${key}','${s.id}')">↻ Ripeti un altro giorno</button>
      <button class="secondary" onclick="openExtra('${key}','${s.id}')">✎ Modifica</button>
      <button class="skipButton" onclick="deleteExtra('${key}','${s.id}')">× Elimina</button></div></div>`;
}
const extraInfo=(key,s)=>({ref:"e:"+s.id,kind:"extra",date:key,name:s.name,group:"e:"+nameKey(s.name)});
function rateExtra(key,id) { const s=extrasOn(key).find(x=>x.id===id); if(s) openRating(extraInfo(key,s)); }
function setExtraState(key,id,state) {   // toccando di nuovo la stessa spunta si toglie
  const s=extrasOn(key).find(x=>x.id===id);
  if(!s || key>dateKey(new Date())) return;
  const done=state==="done" && !isDone(s), missed=state==="missed" && !s.missed;
  s.done=done; s.missed=missed;
  if(!done) delete data.ratings["e:"+s.id];
  saveData(); renderAll(); playSound(done?"done":missed?"flop":"pop");
  if(done) askRating(extraInfo(key,s));
}
function pastExtras() {   // una voce per ogni nome già usato: prima le più recenti
  const seen=new Map();
  Object.keys(data.spontaneous).sort().reverse().forEach(k=>[...data.spontaneous[k]].reverse()
    .forEach(s=>{ if(!seen.has(nameKey(s.name))) seen.set(nameKey(s.name),s); }));
  return [...seen.values()];
}
function renderSuggestions() {   // solo attività che hai già salvato tu
  const typed=nameKey(el("spontName").value);
  const list=editingExtra?[]:pastExtras().map(s=>s.name)
    .filter(n=>!typed || (nameKey(n).includes(typed) && nameKey(n)!==typed)).slice(0,6);
  el("spontSaved").hidden=!list.length;
  const box=el("spontSuggestions");
  box.innerHTML=list.map(n=>`<button type="button" translate="no">↻ ${escapeHTML(n)}</button>`).join("");
  box.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>useSuggestion(list[i]));
}
function useSuggestion(name) {   // riempie anche categoria, durata, viaggio e creaturina dell'ultima volta
  el("spontName").value=name;
  const s=pastExtras().find(x=>nameKey(x.name)===nameKey(name));
  if(s) {
    fillCategorySelect(catById(s.category).id); setDuration(s.duration||0); setTravel("spont",travelOf(s));
    if(ICONS[s.icon]) { pickers.spont.selected=s.icon; renderPicker("spont"); }
  }
  renderSuggestions(); playSound("pop");
}
function fillCategorySelect(selected="") {
  el("spontCategory").innerHTML=`<option value="">Scegli una categoria…</option>`
    +data.extraCats.map(c=>`<option value="${escapeHTML(c.id)}">${escapeHTML(c.name)}</option>`).join("")
    +`<option value="new">＋ Crea una nuova categoria</option>`;
  el("spontCategory").value=selected;
  categoryChosen();
}
function categoryChosen() { el("newCatBox").hidden=el("spontCategory").value!=="new"; }
function setDuration(min) {
  el("spontHours").value=Math.min(16,Math.floor(min/60));
  const m=min%60, select=el("spontMinutes");
  if(![...select.options].some(o=>Number(o.value)===m)) select.add(new Option(String(m).padStart(2,"0"),m));
  select.value=m;
}
function openSpontaneous() { openExtra(dateKey(new Date())); }
function openExtra(key,id=null) {
  const s=id?extrasOn(key).find(x=>x.id===id):null;
  editingExtra=s?{key,id}:null; repeating=false;
  el("spontTitle").textContent=s?"Modifica attività extra":"Attività extra del giorno";
  el("spontName").value=s?.name||"";
  el("spontDate").value=key;
  el("spontTime").value=s?.time||"";
  fillCategorySelect(s?catById(s.category).id:"");
  el("newCatName").value="";
  setDuration(s?.duration||0);
  setTravel("spont",travelOf(s));
  el("spontDone").checked=s?isDone(s):key<=dateKey(new Date());
  syncDoneBox();
  pickers.spont.selected=s?.icon||"ext03";
  renderPicker("spont"); renderSuggestions();
  el("spontDialog").showModal();
}
function repeatExtra(key,id) {   // stessa attività, nuovo giorno: l'originale resta dov'è
  const s=extrasOn(key).find(x=>x.id===id);
  if(!s) return;
  const next=new Date(); next.setDate(next.getDate()+1);
  openExtra(dateKey(next));
  repeating=true;
  el("spontTitle").textContent="Ripeti un altro giorno";
  el("spontName").value=s.name; fillCategorySelect(catById(s.category).id);
  setDuration(s.duration||0); setTravel("spont",travelOf(s)); el("spontTime").value=s.time||"";
  if(ICONS[s.icon]) { pickers.spont.selected=s.icon; renderPicker("spont"); }
  el("spontSaved").hidden=true; el("spontSuggestions").innerHTML="";
}
function syncDoneBox() {
  const future=el("spontDate").value>dateKey(new Date());
  if(future) el("spontDone").checked=false;
  el("spontDone").disabled=future;
}
function saveSpontaneous() {
  const name=el("spontName").value.trim(), key=el("spontDate").value;
  if(!name) { alert("Scrivi il nome dell'attività 🌱"); return; }
  if(!key) { alert("Scegli il giorno."); return; }
  let category=el("spontCategory").value;
  if(!category) { alert("Scegli una categoria."); return; }
  if(category==="new") {
    const catName=el("newCatName").value.trim();
    if(!catName) { alert("Scrivi il nome della nuova categoria."); return; }
    const found=data.extraCats.find(c=>nameKey(c.name)===nameKey(catName));
    if(found) category=found.id;
    else { category=uid(); data.extraCats.push({id:category,name:catName,color:el("newCatColor").value}); }
  }
  const old=editingExtra && extrasOn(editingExtra.key).find(x=>x.id===editingExtra.id);
  const entry={id:old?.id||uid(),name,category,icon:pickers.spont.selected,time:el("spontTime").value,
    duration:Number(el("spontHours").value)*60+Number(el("spontMinutes").value)||null,
    travel:getTravel("spont"),done:el("spontDone").checked && key<=dateKey(new Date())};
  entry.missed=!entry.done && !!old?.missed && key<=dateKey(new Date());
  const oldKey=editingExtra?.key;
  if(old) data.spontaneous[oldKey]=data.spontaneous[oldKey].filter(x=>x.id!==old.id);
  (data.spontaneous[key] ||= []).push(entry);
  const justDone=entry.done && !(old && isDone(old));
  const rating=data.ratings["e:"+entry.id];
  if(rating) { if(entry.done) Object.assign(rating,extraInfo(key,entry)); else delete data.ratings["e:"+entry.id]; }
  el("spontDialog").close();
  // il programma da oggi in poi tiene conto del nuovo tempo occupato
  const today=dateKey(new Date());
  if(key>=today || (oldKey && oldKey>=today)) showPlanMessage(buildPlan(true));
  saveData(); renderAll(); playSound(justDone?"done":"save");
  if(repeating) {
    const day=new Date(key+"T12:00").toLocaleDateString(locale(),{weekday:"long",day:"numeric",month:"long"});
    showChatter(say(`Ho segnato "${name}" per ${day}.`)); repeating=false;
  }
  if(justDone) askRating(extraInfo(key,entry));
}
function deleteExtra(key,id) {
  if(!confirm("Vuoi eliminare questa attività extra?")) return;
  data.spontaneous[key]=extrasOn(key).filter(s=>s.id!==id);
  delete data.ratings["e:"+id];
  if(key>=dateKey(new Date())) showPlanMessage(buildPlan(true));
  playSound("bin"); saveData(); renderAll();
}

/* ---- categorie modificabili ---- */
function openCategories() { renderCategories(); el("categoryDialog").showModal(); }
function renderCategories() {
  el("categoryList").innerHTML=data.extraCats.map(c=>`<div class="catRow" data-id="${escapeHTML(c.id)}">
    <input type="color" value="${escapeHTML(c.color)}" aria-label="Colore">
    <input type="text" value="${escapeHTML(c.name)}" aria-label="Nome categoria">
    <button class="danger" aria-label="Elimina categoria" onclick="deleteCategory('${escapeHTML(c.id)}')">×</button></div>`).join("")
    || `<p class="small">Non ci sono categorie. Puoi crearne una qui sotto.</p>`;
}
function readCategoryInputs() {
  el("categoryList").querySelectorAll(".catRow").forEach(row=>{
    const c=data.extraCats.find(x=>x.id===row.dataset.id), name=row.querySelector("[type=text]").value.trim();
    if(c) { if(name) c.name=name; c.color=row.querySelector("[type=color]").value; }
  });
}
function addCategory() {
  readCategoryInputs();
  data.extraCats.push({id:uid(),name:"Nuova categoria",color:"#8fb8de"}); renderCategories();
}
function deleteCategory(id) {
  if(!confirm('Eliminare la categoria? Le sue attività passeranno in "Senza categoria".')) return;
  readCategoryInputs();
  data.extraCats=data.extraCats.filter(c=>c.id!==id);
  Object.values(data.spontaneous).flat().forEach(s=>{ if(s.category===id) s.category=""; });
  saveData(); renderCategories();
}
function closeCategories() {
  readCategoryInputs(); saveData(); el("categoryDialog").close();
  if(el("spontDialog").open) fillCategorySelect(catById(el("spontCategory").value).id);
  renderAll(); playSound("save");
}

/* --------------------------------------------------
   COM'È ANDATA? barrette da 0 a 100, sempre facoltative
-------------------------------------------------- */
const METRICS=[["benessere","Benessere ricavato","#5e9f6e"],["energie","Energie consumate","#d98a4b"],
  ["tempo","Tempo investito","#5c86c4"],["soldi","Soldi spesi","#b08a2e"],
  ["stress","Stress","#c4615c"],["soddisfazione","Soddisfazione","#9573bd"]];
let ratingInfo=null, ratingValues={}, ratingTimer=null, ratingNext=null;

function askRating(info) {   // aspetta la fine dell'annaffiatura
  if(!data.askRatings) return;
  ratingNext=info;
  clearTimeout(ratingTimer);
  ratingTimer=setTimeout(showNextRating, el("watering").hidden?500:3600);
}
function showNextRating() {
  clearTimeout(ratingTimer);
  const info=ratingNext; ratingNext=null;
  if(info && !document.querySelector("dialog[open]")) openRating(info);
}
function openRating(info) {
  ratingInfo=info;
  ratingValues={...(data.ratings[info.ref]?.values||{})};
  el("ratingName").textContent=info.name; el("ratingName").setAttribute("translate","no");
  el("ratingSliders").innerHTML=METRICS.map(([id,label,color])=>{
    const set=ratingValues[id]!==undefined;
    return `<div class="slider"><label for="r_${id}">${label}<b id="v_${id}">${set?ratingValues[id]:"–"}</b></label>
      <input type="range" id="r_${id}" min="0" max="100" value="${set?ratingValues[id]:50}" style="accent-color:${color}"
        class="${set?"":"untouched"}" oninput="slide('${id}',this)" onpointerup="slide('${id}',this)"></div>`;
  }).join("");
  el("ratingAuto").checked=!data.askRatings;
  el("ratingDialog").showModal();
}
function slide(id,input) {
  ratingValues[id]=Number(input.value); el("v_"+id).textContent=input.value; input.classList.remove("untouched");
}
function saveRating() {
  if(Object.keys(ratingValues).length) data.ratings[ratingInfo.ref]={...ratingInfo,values:ratingValues};
  saveData(); el("ratingDialog").close(); renderAll(); playSound("save");
}
function closeRating() { el("ratingDialog").close(); playSound("tap"); }
function setAutoRating(off) { data.askRatings=!off; saveData(); }

/* --------------------------------------------------
   PROSSIMI 7 GIORNI
-------------------------------------------------- */
function renderWeek() {
  const grid=el("weekGrid"); grid.innerHTML="";
  const first=parseDate(dateKey(new Date()));
  let table="";
  for(let i=0;i<7;i++) {
    const date=addDays(first,i), key=dateKey(date);
    const rows=fixedFor(date).map(f=>({time:f.start,html:
        `<div class="weekTask" style="background:${escapeHTML(f.color||"#e9e5d8")}">📌 <span translate="no">${escapeHTML(f.name)}</span><br>${f.start}–${f.end}${travelOf(f)?`<br><small>${travelText(f)}</small>`:""}</div>`}))
      .concat(mergePlanAndLogs(key).filter(t=>t.status!=="skipped").map(t=>{
        const v=view(t);
        return {time:t.time||"",html:`<div class="weekTask ${t.status==="done"?"done":""}">${iconHTML(v,"weekIco")}<br><span translate="no">${escapeHTML(v.name)}</span><br>${t.time||""}${travelOf(t)?`<br><small>${travelText(t)}</small>`:""}</div>`};
      })).concat(activeExtras(key).map(s=>({time:s.time||"99",html:
        `<div class="weekTask extra" style="border-color:${escapeHTML(catById(s.category).color)}">${iconHTML(s,"weekIco")}<br><span translate="no">${escapeHTML(s.name)}</span><br>${s.time||""}</div>`})))
      .sort((a,b)=>a.time.localeCompare(b.time));
    const col=document.createElement("div");
    col.className="weekColumn"+(i===0?" today":"");
    col.innerHTML=`<h4>${dayShort[weekIndex(date)]}<br>${date.getDate()}</h4>`+rows.map(r=>r.html).join("");
    col.onclick=()=>openInCalendar(key);
    grid.appendChild(col);
    table+=`<button class="loadRow" onclick="openInCalendar('${key}')">
      <b>${dayShort[weekIndex(date)]} ${date.getDate()}</b>${loadHTML(key)}</button>`;
  }
  el("loadTable").innerHTML=table;
}
function openInCalendar(key) {
  const d=parseDate(key);
  openDay=key; currentMonth=new Date(d.getFullYear(),d.getMonth(),1);
  goView("calendar");
  el("dayDrawer").scrollIntoView({behavior:"smooth",block:"start"});
}

/* --------------------------------------------------
   CARICO GIORNALIERO
-------------------------------------------------- */
function loadOf(key) {
  const tasks=mergePlanAndLogs(key).filter(x=>x.status!=="skipped"), extras=activeExtras(key), list=fixedFor(parseDate(key));
  const shared=sharedOn(key,dayItems(key,tasks));
  const timed=(l,p)=>l.filter(x=>!shared.noTime.has(p+x.id)), moving=(l,p)=>l.filter(x=>!shared.noTravel.has(p+x.id));
  let fixed=0, end=0;
  timed(list,"f:").forEach(f=>{   // impegni sovrapposti contati una volta sola
    const a=Math.max(toMin(f.start),end), b=toMin(f.end);
    if(b>a) { fixed+=b-a; end=b; }
  });
  const sum=(l,f)=>l.reduce((s,x)=>s+f(x),0);
  const activities=sum(timed(tasks,"a:"),minutesOf), extra=sum(timed(extras,"e:"),x=>x.duration||0);
  const travel=sum(moving(list,"f:"),travelOf)+sum(moving(tasks,"a:"),travelOf)+sum(moving(extras,"e:"),travelOf);
  const total=fixed+activities+extra+travel, ratio=total/AVAILABLE;
  return {fixed,activities,extra,travel,total,ratio,level:ratio>=HEAVY?"heavy":ratio<=RELAX?"relax":"ok"};
}
function hours(min) {
  const h=Math.floor(min/60), m=min%60;
  return h ? `${h}h${m?" "+m+"m":""}` : `${m}m`;
}
const LOAD_NAMES={heavy:"Giornata piena",ok:"Giornata equilibrata",relax:"Giornata di relax"};
function loadHTML(key) {   // solo la linea: la spiegazione la dà il gattino
  const l=loadOf(key);
  let used=0;
  const bars=[["loadFixed",l.fixed],["loadActs",l.activities],["loadExtra",l.extra],["loadTravel",l.travel]]
    .map(([cls,min])=>{ const w=Math.max(0,Math.min(100-used,min/AVAILABLE*100)); used+=w; return `<div class="${cls}" style="width:${w}%"></div>`; }).join("");
  return `<div class="load ${l.level}" role="img" aria-label="${LOAD_NAMES[l.level]}"><div class="loadTrack">${bars}</div></div>`;
}

/* --------------------------------------------------
   IL GATTINO
-------------------------------------------------- */
let catOpen=true, catLast="", catTimer;
function autoCloseCat() {   // il fumetto si richiude da solo, così non copre lo schermo
  clearTimeout(catTimer);
  catTimer=setTimeout(()=>{ catOpen=false; chatter=""; el("catBubble").hidden=true; },chatter?10000:8000);
}

function catState() {
  const today=dateKey(new Date()), l=loadOf(today);
  const pending=mergePlanAndLogs(today).filter(x=>x.status==="pending");
  const now=new Date(), nowTime=toTime(now.getHours()*60+now.getMinutes());
  const next=pending.find(x=>(x.time||"")>=nowTime) || pending[0];
  const remind=next ? say(`Troviamo il tempo per ${view(next).name}`) : "";

  if(l.level==="heavy") return {heavy:true,text: now.getDate()%2
      ? "Forse potresti riposare un attimo e rimandare i tuoi impegni!"
      : "Ricordati di prenderti cura di te 💚",
    action: pending.length ? {label:"Rimanda qualcosa",run:"openCatList('later')"} : null};
  if(l.level==="relax") return {text:"Oggi sei in pieno relax! Hai voglia di fare qualcosa?",
    extra:remind, action: upcoming().length ? {label:"Anticipa un'attività",run:"openCatList('sooner')"} : null};
  if(next) return {text:remind};
  return {text: beansOf(today).length
    ? say("Per oggi hai fatto tutto, che bel raccolto!") : say("Per oggi non c'è nulla in programma.")};
}
function renderCat() {
  const s=catState(), message=s.text+(s.extra||"");
  if(message!==catLast) { catOpen=true; catLast=message; chatter=""; autoCloseCat(); }
  el("catImage").src=friendIcon(); el("catImage").alt=friend().name;
  el("catBubble").hidden=!catOpen;
  el("catText").textContent=chatter||s.text;
  el("catExtra").textContent=chatter?"":s.extra||"";
  el("catAction").innerHTML=s.action&&!chatter?`<button class="secondary" onclick="${s.action.run}">${s.action.label}</button>`:"";
}
function toggleCat() { catOpen=!catOpen; if(chatter) { chatter=""; catOpen=true; renderCat(); } el("catBubble").hidden=!catOpen; if(catOpen) autoCloseCat(); else clearTimeout(catTimer); }

// la prossima volta in programma di ogni attività (escluse quelle di tutti i giorni)
function upcoming() {   // le attività in pausa non hanno voci in programma
  const list=[], seen=new Set();
  for(let i=1;i<HORIZON;i++) {
    const key=dateKey(addDays(new Date(),i));
    mergePlanAndLogs(key).forEach(x=>{
      const a=activityById(x.activityId);
      if(x.status!=="pending" || !a || seen.has(a.id) || (a.frequency==="daily" && (a.every||1)===1)) return;
      seen.add(a.id); list.push({...x,date:key});
    });
  }
  return list;
}
function openCatList(mode) {
  const today=dateKey(new Date()), sooner=mode==="sooner";
  const items = sooner ? upcoming()
    : mergePlanAndLogs(today).filter(x=>x.status==="pending").map(x=>({...x,date:today}));
  el("catDialogTitle").textContent = sooner ? "Anticipa un'attività" : "Cosa rimandiamo?";
  el("catList").innerHTML=items.map(x=>{
    const v=view(x), args=`'${x.date}','${x.id}'`;
    return `<div class="listItem anticipate"><div style="display:flex;align-items:center;gap:10px">
      <div class="activityEmoji">${iconHTML(v)}</div><div><b translate="no">${escapeHTML(v.name)}</b>
      <div class="small">${sooner?"Prevista "+formatDate(parseDate(x.date))+" · ":""}${x.time||""} · ${x.duration} ${x.unit}</div></div></div>
      <div class="rowButtons">${sooner
        ? `<button class="doneButton secondary" onclick="el('catDialog').close();anticipate(${args},true)">✓ L'ho fatta</button>
           <button class="secondary" onclick="el('catDialog').close();anticipate(${args},false)">Metti oggi</button>`
        : `<button class="secondary" onclick="el('catDialog').close();reschedule(${args})">Rimanda</button>`}</div></div>`;
  }).join("") || `<p class="small">Non c'è nessuna attività da ${sooner?"anticipare":"rimandare"} (quelle di tutti i giorni non si anticipano).</p>`;
  el("catDialog").showModal();
}
function anticipate(from,id,done) {
  const today=dateKey(new Date());
  const item=mergePlanAndLogs(from).find(x=>x.id===id);
  if(!item) return;
  const a=activityById(item.activityId);
  const tasks=mergePlanAndLogs(today).filter(x=>x.status!=="skipped");
  const slot=findSlot(parseDate(today),minutesOf(item),a?.time,tasks,travelOf(item));
  if(!slot && !done) { alert("Oggi non c'è più un orario libero abbastanza lungo. Meglio riposare 💤"); return; }
  const now=new Date();
  // mantiene il suo ciclo, così non viene programmata una seconda volta
  const cycle=item.cycle || cyclesBetween(a,from,from)[0]?.key;
  data.plan[from]=(data.plan[from]||[]).filter(x=>x.id!==id);
  if(data.logs[from]) data.logs[from]=data.logs[from].filter(x=>x.id!==id);
  (data.plan[today] ||= []).push({...item,cycle,moved:true,status:"pending",
    time:done?toTime(now.getHours()*60+now.getMinutes()):slot.time});
  if(done) markDone(today,id); else playSound("pop");
  showPlanMessage(buildPlan(true));   // ricalcolo generale dai giorni successivi
  renderAll();
  if(!done) alert(`🌱 "${view(item).name}" è ora in programma oggi alle ${slot.time}.`);
}

/* --------------------------------------------------
   RACCOLTO DEL MESE
-------------------------------------------------- */
let pieAll=false;
function setPiePeriod(all) { pieAll=all; renderExtraPie(); playSound("tap"); }
function renderStats() {
  const y=currentMonth.getFullYear(), m=currentMonth.getMonth();
  el("statsMonth").textContent=currentMonth.toLocaleDateString(locale(),{month:"long",year:"numeric"});
  const total=new Date(y,m+1,0).getDate();
  const perDay=[], extraDay=[], counts={}, extraCounts={}, moodCounts={};

  for(let d=1;d<=total;d++) {
    const key=dateKey(new Date(y,m,d)), beans=beansOf(key), extras=extrasOn(key).filter(isDone);
    perDay.push(beans.length); extraDay.push(extras.length);
    beans.forEach(b=>{
      const v=view(b), id=b.activityId||"a:"+nameKey(v.name);
      (counts[id] ||= {...v,count:0}).count++;
    });
    extras.forEach(s=>{
      const x=extraCounts[nameKey(s.name)] ||= {name:s.name,icon:s.icon,category:s.category,count:0,minutes:0};
      x.count++; x.minutes+=s.duration||0;
    });
    if(data.moods[key]) moodCounts[data.moods[key]]=(moodCounts[data.moods[key]]||0)+1;
  }
  const sum=list=>list.reduce((a,b)=>a+b,0);
  el("statBeans").textContent=sum(perDay);
  el("statExtra").textContent=sum(extraDay);
  el("statDays").textContent=perDay.filter((n,i)=>n || extraDay[i]).length;
  el("statActivities").textContent=Object.keys(counts).length+Object.keys(extraCounts).length;

  const peak=Math.max(1,...perDay.map((n,i)=>n+extraDay[i]));
  el("statsDaily").innerHTML=`<div class="legendLine"><span><i style="background:#4f8a63"></i>Fagiolini</span><span><i style="background:#e2a63d"></i>Attività extra</span></div>
    <div class="small">Massimo in un giorno: ${Math.max(0,...perDay.map((n,i)=>n+extraDay[i]))}</div>
    <div class="dailyChart">${perDay.map((n,i)=>
      `<div class="col" title="${i+1}: ${n} fagiolini, ${extraDay[i]} extra">
        <div class="extraPart" style="height:${extraDay[i]/peak*100}%"></div><div class="beanPart" style="height:${n/peak*100}%"></div></div>`).join("")}</div>
    <div class="dailyAxis"><span>1</span><span>${Math.ceil(total/2)}</span><span>${total}</span></div>`;

  const bars=(list,value,text,color)=>{
    const max=Math.max(1,...list.map(value));
    return list.sort((a,b)=>value(b)-value(a)).map(x=>`
      <div class="barRow"><div class="barEmoji">${iconHTML(x)}</div><div class="barName" translate="no">${escapeHTML(x.name)}</div>
      <div class="barTrack"><div class="barFill" style="width:${value(x)/max*100}%${color?`;background:${escapeHTML(color(x))}`:""}"></div></div>
      <div class="barCount">${text(x)}</div></div>`).join("");
  };
  el("statsBars").innerHTML=bars(Object.values(counts),x=>x.count,x=>x.count)
    || `<p class="small">Il tuo raccolto apparirà qui quando inizierai a completare le attività 🌱</p>`;
  el("statsExtraBars").innerHTML=bars(Object.values(extraCounts),x=>x.count,
      x=>`${x.count}${x.minutes?`<small>${hours(x.minutes)}</small>`:""}`,x=>catById(x.category).color)
    || `<p class="small">In questo mese non ci sono attività extra fatte.</p>`;

  const top=Math.max(1,...Object.values(moodCounts));
  el("statsMood").innerHTML = Object.keys(moodCounts).length ? moods.map(mo=>{
    const n=moodCounts[mo.emoji]||0;
    return `<div class="barRow"><div class="barEmoji"><img class="ico" src="${ICONS[mo.icon]}" alt=""></div>
      <div class="barName">${mo.label}</div>
      <div class="barTrack"><div class="barFill" style="width:${n/top*100}%"></div></div>
      <div class="barCount">${n}</div></div>`;}).join("")
    : `<p class="small">Il tuo mood mensile apparirà qui.</p>`;

  renderExtraPie(); renderGlobalPie(); renderMoodChart(); renderInsights(); renderTrends();
}

/* ---- grafici a torta ---- */
// slices: [{name,color,value}] · text: come scrivere il valore
function donutHTML(slices,center,sub,text) {
  const list=slices.filter(s=>s.value>0), total=list.reduce((a,s)=>a+s.value,0);
  if(!total) return "";
  const R=70, C=2*Math.PI*R, gap=list.length>1?2.5:0;
  let at=0;
  const arcs=list.map(s=>{
    const len=s.value/total*C;
    const arc=`<circle r="${R}" cx="100" cy="100" fill="none" stroke="${escapeHTML(s.color)}" stroke-width="40"
      stroke-dasharray="${Math.max(.5,len-gap)} ${C}" stroke-dashoffset="${-at}" transform="rotate(-90 100 100)"><title>${escapeHTML(s.name)}: ${text(s.value)}</title></circle>`;
    at+=len; return arc;
  }).join("");
  const pct=v=>{ const p=v/total*100; return p<1?"<1%":Math.round(p)+"%"; };
  return `<div class="donut"><svg viewBox="0 0 200 200" role="img" aria-label="${escapeHTML(list.map(s=>`${s.name} ${pct(s.value)}`).join(", "))}">${arcs}
      <text x="100" y="99" text-anchor="middle" class="donutBig">${center}</text><text x="100" y="119" text-anchor="middle" class="donutSmall">${sub}</text></svg>
    <ul class="pieLegend">${list.map(s=>`<li><i style="background:${escapeHTML(s.color)}"></i><span>${escapeHTML(s.name)}</span>
      <b>${pct(s.value)}</b><small>${text(s.value)}</small></li>`).join("")}</ul></div>`;
}
function renderExtraPie() {
  const month=dateKey(currentMonth).slice(0,7), minutes={};
  let untimed=0;
  Object.entries(data.spontaneous).filter(([k])=>pieAll || k.startsWith(month)).forEach(([,list])=>list.filter(isDone).forEach(s=>{
    const id=catById(s.category).id;
    if(s.duration) minutes[id]=(minutes[id]||0)+s.duration; else untimed++;
  }));
  const slices=Object.keys(minutes).map(id=>({name:catById(id).name,color:catById(id).color,value:minutes[id]}))
    .sort((a,b)=>b.value-a.value);
  const total=slices.reduce((a,s)=>a+s.value,0);
  el("pieMonthButton").classList.toggle("active",!pieAll); el("pieAllButton").classList.toggle("active",pieAll);
  el("pieExtraPeriod").textContent=pieAll?"Da quando usi l'app":currentMonth.toLocaleDateString(locale(),{month:"long",year:"numeric"});
  el("pieExtra").innerHTML=(donutHTML(slices,hours(total),"di tempo extra",hours)
    || `<p class="small">La torta apparirà quando segnerai un'attività extra con il suo tempo.</p>`)
    +(untimed?`<p class="small">${untimed===1?"1 attività non ha":untimed+" attività non hanno"} un tempo stimato e non compare nella torta. Puoi aggiungerlo con "Modifica".</p>`:"");
}
function firstDay() {
  const today=dateKey(new Date());
  return [data.since||today,...Object.keys(data.spontaneous),...Object.keys(data.logs),today]
    .filter(k=>k<=today).sort()[0];
}
function allTime() {   // somma di tutto il tempo registrato, dal primo giorno a oggi
  const today=dateKey(new Date()), t={fixed:0,activities:0,extra:0,travel:0,days:0};
  for(let d=parseDate(firstDay()); dateKey(d)<=today; d=addDays(d,1)) {
    const key=dateKey(d), list=fixedFor(d), beans=beansOf(key), extras=extrasOn(key).filter(isDone);
    t.days++;
    const shared=sharedOn(key,dayItems(key,beans,extras));
    const add=(ref,kind,min,way)=>{ if(!shared.noTime.has(ref)) t[kind]+=min; if(!shared.noTravel.has(ref)) t.travel+=way; };
    list.forEach(f=>add("f:"+f.id,"fixed",toMin(f.end)-toMin(f.start),travelOf(f)));
    beans.forEach(x=>add("a:"+x.id,"activities",minutesOf(x),travelOf(x)));
    extras.forEach(x=>add("e:"+x.id,"extra",x.duration||0,travelOf(x)));
  }
  return t;
}
function renderGlobalPie() {
  const t=allTime(), avg=v=>v/t.days;
  const used=avg(t.fixed+t.activities+t.extra+t.travel);
  const slices=[
    {name:"Impegni obbligatori",color:"#3f6f8f",value:avg(t.fixed)},
    {name:"Attività da coltivare",color:"#4f8a63",value:avg(t.activities)},
    {name:"Attività extra",color:"#e2a63d",value:avg(t.extra)},
    {name:"Spostamenti",color:"#c96f63",value:avg(t.travel)},
    {name:"Tempo libero (non registrato)",color:"#d9d6c8",value:Math.max(0,AVAILABLE-used)}];
  el("pieGlobal").innerHTML=donutHTML(slices,hours(Math.round(used)),"registrate al giorno",v=>hours(Math.round(v))+" al giorno");
  el("pieGlobalNote").textContent=`Media di ${t.days===1?"1 giorno":t.days+" giorni"} (dal ${parseDate(firstDay()).toLocaleDateString(locale())} a oggi), senza contare il tempo per dormire e mangiare. Gli impegni obbligatori contano come svolti secondo il loro orario; attività da coltivare ed extra solo se segnate come fatte.`;
}

/* ---- grafico dell'umore: tutti i gattini ---- */
const moodScore=emoji=>{ const i=moods.findIndex(m=>m.emoji===emoji); return i<0?null:5-i; };
function renderMoodChart() {
  const days=Object.keys(data.moods).filter(k=>moodScore(data.moods[k])).sort();
  const box=el("moodChart");
  if(!days.length) { box.innerHTML=`<p class="small">Scegli la faccina di oggi e comincerà il tuo grafico.</p>`; el("moodTotals").innerHTML=""; return; }
  const STEP=54, ROW=48, W=days.length*STEP+12, H=ROW*5+30;
  const x=i=>6+i*STEP+STEP/2, y=s=>(5-s)*ROW+ROW/2;
  const points=days.map((k,i)=>[x(i),y(moodScore(data.moods[k]))]);
  const grid=[5,4,3,2,1].map(s=>`<line x1="0" x2="${W}" y1="${y(s)}" y2="${y(s)}" class="moodGrid"/>`).join("");
  // la linea si interrompe quando passano giorni senza gattino
  const line=points.map(([a,b],i)=>`${i && dateKey(addDays(parseDate(days[i-1]),1))===days[i]?"L":"M"}${a} ${b}`).join(" ");
  const cats=days.map((k,i)=>{
    const mood=moods[5-moodScore(data.moods[k])], d=parseDate(k);
    return `<image href="${ICONS[mood.icon]}" x="${points[i][0]-21}" y="${points[i][1]-21}" width="42" height="42"><title>${formatDate(d)}: ${mood.label}</title></image>
      <text x="${points[i][0]}" y="${H-14}" text-anchor="middle" class="moodDate">${d.getDate()}</text>
      <text x="${points[i][0]}" y="${H-2}" text-anchor="middle" class="moodDate">${d.toLocaleDateString(locale(),{month:"short"})}</text>`;
  }).join("");
  const old=box.querySelector(".moodScroll"), keep=old && old.scrollLeft+old.clientWidth<old.scrollWidth-5 ? old.scrollLeft : null;
  box.innerHTML=`<div class="moodWrap"><div class="moodAxis">${moods.map(m=>`<span>${m.label}</span>`).join("")}</div>
    <div class="moodScroll"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${grid}<path d="${line}" class="moodLine"/>${cats}</svg></div></div>`;
  const scroll=box.querySelector(".moodScroll");
  scroll.scrollLeft=keep ?? scroll.scrollWidth;
  el("moodTotals").innerHTML=`<p class="small">Giornate registrate finora: ${days.length}</p><div class="moodTotals">${moods.map(m=>
    `<div><img src="${ICONS[m.icon]}" alt="${m.label}"><b>${days.filter(k=>data.moods[k]===m.emoji).length}</b></div>`).join("")}</div>`;
}
function scrollMoodToEnd() { const s=document.querySelector(".moodScroll"); if(s) s.scrollLeft=s.scrollWidth; }

/* ---- best & worst ---- */
const mean=list=>list.reduce((a,b)=>a+b,0)/list.length;
const MIN_SAMPLES=3;
function groupStats() {
  const groups={}, today=dateKey(new Date());
  const get=(id,name,icon)=>groups[id] ||= {id,name,icon,days:new Set(),values:{}};
  const days=new Set([...Object.keys(data.logs),...Object.keys(data.spontaneous),...Object.keys(data.fixedDone)]);
  days.forEach(key=>{
    if(key>today) return;
    beansOf(key).forEach(b=>{ const v=view(b); get(b.activityId||"a:"+nameKey(v.name),v.name,v).days.add(key); });
    extrasOn(key).filter(isDone).forEach(s=>get("e:"+nameKey(s.name),s.name,s).days.add(key));
    (data.fixedDone[key]||[]).forEach(id=>{
      const f=fixedFor(parseDate(key)).find(x=>x.id===id);
      if(f) get("f:"+nameKey(f.name),f.name,null).days.add(key);
    });
  });
  Object.values(data.ratings).forEach(r=>{
    const g=groups[r.group];
    if(g) Object.entries(r.values).forEach(([m,v])=>(g.values[m] ||= []).push(v));
  });
  return Object.values(groups);
}
function insights() {
  const all=Object.values(data.moods).map(moodScore).filter(Boolean);
  const base=all.length?mean(all):3;
  const results=groupStats().map(g=>{
    const moodDays=[...g.days].sort().filter(k=>moodScore(data.moods[k]));
    const scores=moodDays.map(k=>moodScore(data.moods[k]));
    const avg=id=>(g.values[id]?.length>=MIN_SAMPLES ? mean(g.values[id]) : null);
    const mood=scores.length>=MIN_SAMPLES?mean(scores):null;
    const wb=avg("benessere"), stress=avg("stress"), joy=avg("soddisfazione"), energy=avg("energie"), money=avg("soldi");
    const parts=[mood===null?null:(mood-1)*25, wb, stress===null?null:100-stress, joy].filter(v=>v!==null);
    const recent=scores.slice(-5), low=recent.filter(s=>s<=2).length;
    const good=[], bad=[];
    if(mood!==null && mood>=4 && mood>=base+.3) good.push(`Mi risulta che stai particolarmente bene nei giorni in cui fai «${g.name}».`);
    if(wb!==null && wb>=70) good.push(`«${g.name}» ti ricarica: il benessere medio è ${Math.round(wb)} su 100.`);
    if(joy!==null && joy>=70) good.push(`«${g.name}» ti dà tanta soddisfazione (${Math.round(joy)} su 100).`);
    if(scores.length>=MIN_SAMPLES && low>=3) bad.push(`Forse «${g.name}» ti stressa un po': ultimamente nei giorni in cui l'hai fatta hai scelto spesso un umore difficile.`);
    if(stress!==null && stress>=65) bad.push(`Quando valuti «${g.name}» lo stress è alto: in media ${Math.round(stress)} su 100.`);
    if(energy!==null && wb!==null && energy>=70 && wb<=40) bad.push(`«${g.name}» ti consuma tante energie e ti restituisce poco.`);
    const notes=[];
    if(money!==null && money>=70) notes.push(`«${g.name}» è tra le cose in cui spendi di più.`);
    if(energy!==null && energy>=75 && wb!==null && wb>=70) notes.push(`«${g.name}» è faticosa ma ti fa bene: lasciale un po' di riposo intorno.`);
    return {...g,score:parts.length?mean(parts):null,mood,wb,stress,samples:g.days.size,good,bad,notes};
  });
  const scored=results.filter(r=>r.score!==null);
  const best=scored.filter(r=>r.score>=60 && !r.bad.length).sort((a,b)=>b.score-a.score).slice(0,3);
  const worst=scored.filter(r=>r.score<=45 || r.bad.length).sort((a,b)=>a.score-b.score).slice(0,3);
  return {best,worst,notes:results.flatMap(r=>r.notes),results};
}
function renderInsights() {
  const r=insights();
  const card=(x,kind)=>{
    const text=(kind==="best"?x.good:x.bad)[0] || (kind==="best"
      ? `Con «${x.name}» le tue giornate e valutazioni sono tra le più serene.`
      : `Con «${x.name}» le giornate e le valutazioni sono un po' più faticose.`);
    return `<div class="insight ${kind}"><div class="activityEmoji">${x.icon?iconHTML(x.icon):`<img class="ico" src="${friendIcon()}" alt="">`}</div>
      <div><b translate="no">${escapeHTML(x.name)}</b><p>${escapeHTML(text)}</p>
      <small>${[x.samples===1?"fatta in 1 giorno":`fatta in ${x.samples} giorni`,x.wb!==null?`benessere ${Math.round(x.wb)}`:"",x.stress!==null?`stress ${Math.round(x.stress)}`:""].filter(Boolean).join(" · ")}</small></div></div>`;
  };
  el("insightBest").innerHTML=r.best.map(x=>card(x,"best")).join("")||`<p class="small">Non ho ancora abbastanza indizi.</p>`;
  el("insightWorst").innerHTML=r.worst.map(x=>card(x,"worst")).join("")||`<p class="small">Niente che pesi, per quello che vedo finora.</p>`;
  el("insightNotes").innerHTML=r.notes.slice(0,3).map(t=>`<p class="notice">${escapeHTML(t)}</p>`).join("");
}
function catThought() {   // un pensiero al giorno, preso dalle statistiche
  const r=insights();
  const list=r.best.flatMap(x=>x.good.slice(0,1)).concat(r.worst.flatMap(x=>x.bad.slice(0,1)),r.notes);
  return list.length ? list[Math.floor(Date.now()/86400000)%list.length] : "";
}

/* ---- le barrette nel tempo ---- */
function renderTrends() {
  const all=Object.values(data.ratings).filter(r=>Object.keys(r.values).length);
  if(!all.length) {
    el("trends").innerHTML=`<p class="small">Quando completi un'attività puoi muovere le barrette "Com'è andata?". Qui vedrai come cambiano nel tempo.</p>`;
    return;
  }
  const weeks={};
  all.forEach(r=>(weeks[dateKey(mondayOf(parseDate(r.date)))] ||= []).push(r));
  const keys=Object.keys(weeks).sort(), first=parseDate(keys[0]), last=parseDate(keys[keys.length-1]);
  const span=Math.max(1,last-first), short=d=>d.toLocaleDateString(locale(),{day:"numeric",month:"short"});
  el("trends").innerHTML=METRICS.map(([id,label,color])=>{
    const values=all.map(r=>r.values[id]).filter(v=>v!==undefined);
    if(!values.length) return "";
    const points=keys.map(k=>{
      const v=weeks[k].map(r=>r.values[id]).filter(v=>v!==undefined);
      return v.length?{k,v:mean(v),x:keys.length>1?12+(parseDate(k)-first)/span*276:150}:null;
    }).filter(Boolean);
    const y=v=>62-v*.54;
    return `<div class="trend"><div class="trendHead"><b>${label}</b><span>media <b>${Math.round(mean(values))}</b> · ${values.length} ${values.length===1?"voto":"voti"}</span></div>
      <svg viewBox="0 0 300 68" role="img" aria-label="${label} nel tempo">
        ${[0,50,100].map(v=>`<line x1="0" x2="300" y1="${y(v)}" y2="${y(v)}" class="moodGrid"/>`).join("")}
        ${points.length>1?`<polyline points="${points.map(p=>`${p.x},${y(p.v)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`:""}
        ${points.map(p=>`<circle cx="${p.x}" cy="${y(p.v)}" r="4.5" fill="${color}" stroke="#fff" stroke-width="1.5"><title>Settimana del ${short(parseDate(p.k))}: ${Math.round(p.v)}</title></circle>`).join("")}
      </svg></div>`;
  }).join("")+`<p class="small">Un punto per ogni settimana (media da 0 a 100)${keys.length>1?`, dal ${short(first)} al ${short(addDays(last,6))}`:""}.</p>`;
}

/* --------------------------------------------------
   COSE DA RICORDARE (le foto stanno in IndexedDB, che ha più spazio)
-------------------------------------------------- */
let photoDB=null, pendingPhoto="";
function openPhotoDB() {
  return photoDB ||= new Promise((ok,ko)=>{
    const r=indexedDB.open("little_by_little_photos",1);
    r.onupgradeneeded=()=>r.result.createObjectStore("photos");
    r.onsuccess=()=>ok(r.result);
    r.onerror=()=>{ photoDB=null; ko(r.error); };
  });
}
async function photoStore(mode,action) {
  const db=await openPhotoDB();
  return new Promise((ok,ko)=>{
    const t=db.transaction("photos",mode), request=action(t.objectStore("photos"));
    t.oncomplete=()=>ok(request.result);
    t.onerror=t.onabort=()=>ko(t.error);
  });
}
const putPhoto=(id,url)=>photoStore("readwrite",s=>s.put(url,id));
const getPhoto=id=>photoStore("readonly",s=>s.get(id));
const removePhoto=id=>photoStore("readwrite",s=>s.delete(id));

// rimpicciolisce la foto per non occupare troppo spazio
async function choosePhoto(input) {
  const file=input.files[0];
  input.value="";
  if(!file) return;
  const url=URL.createObjectURL(file), img=new Image();
  img.src=url;
  try {
    await img.decode();
    const k=Math.min(1,1280/Math.max(img.width,img.height));
    const canvas=document.createElement("canvas");
    canvas.width=Math.round(img.width*k); canvas.height=Math.round(img.height*k);
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#fff"; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    pendingPhoto=canvas.toDataURL("image/jpeg",.8);
    showPreview();
  } catch(e) { alert("Non riesco a leggere questa foto. Prova con un'immagine JPG o PNG."); }
  finally { URL.revokeObjectURL(url); }
}
function showPreview() {
  el("memoryPreview").innerHTML=pendingPhoto
    ? `<img src="${pendingPhoto}" alt="Anteprima"><button class="danger" onclick="pendingPhoto='';showPreview()">Togli foto</button>` : "";
}
let savingMemory=false;
async function saveMemory() {
  const text=el("memoryText").value.trim();
  if(savingMemory) return;
  if(!text && !pendingPhoto) { alert("Scrivi qualcosa o scegli una foto 🌱"); return; }
  savingMemory=true;
  const memory={id:uid(),text,photo:null};
  try {
    if(pendingPhoto) { memory.photo=memory.id; await putPhoto(memory.photo,pendingPhoto); }
    (data.memories[dateKey(new Date())] ||= []).push(memory);
    saveData();
    el("memoryText").value=""; pendingPhoto=""; showPreview(); diaryIndex=null; renderAll(); playSound("save");
  } catch(e) { alert("Non riesco a salvare la foto. Il tuo testo è ancora qui."); }
  finally { savingMemory=false; }
}
function deleteMemory(key,id) {
  if(!confirm("Vuoi eliminare questo ricordo?")) return;
  const m=(data.memories[key]||[]).find(x=>x.id===id);
  if(m?.photo) removePhoto(m.photo).catch(()=>{});
  data.memories[key]=data.memories[key].filter(x=>x.id!==id);
  playSound("bin"); saveData(); renderAll();
}
function memoriesHTML(key) {
  return (data.memories[key]||[]).map(m=>`<div class="memory">
    ${m.photo?`<img data-photo="${escapeHTML(m.photo)}" alt="Foto del ricordo" onclick="zoomPhoto(this)">`:""}
    <div class="noteText" translate="no">${escapeHTML(m.text)}</div>
    <button class="danger" aria-label="Elimina ricordo" onclick="deleteMemory('${key}','${escapeHTML(m.id)}')">×</button></div>`).join("");
}
function loadPhotos() {
  document.querySelectorAll("img[data-photo]:not([src])").forEach(img=>
    getPhoto(img.dataset.photo).then(url=>{ if(url) img.src=url; else img.alt="Foto non disponibile"; }).catch(()=>{}));
}
function zoomPhoto(img) { el("photoLarge").src=img.src; el("photoDialog").showModal(); }

/* --------------------------------------------------
   IL DIARIO
-------------------------------------------------- */
let diaryIndex=null, flipping=false, touchX=null;
function diaryEntries() {
  return Object.keys(data.memories).sort().flatMap(key=>data.memories[key].map(m=>({...m,key})));
}
function pageHTML(entry,number,total) {
  return `<div class="pageDate">${formatDate(parseDate(entry.key))}</div>
    <div class="pageBody">
      ${entry.photo?`<div class="polaroid"><img data-photo="${escapeHTML(entry.photo)}" alt="Foto del ricordo" onclick="zoomPhoto(this)"></div>`:""}
      <div class="pageText" translate="no">${escapeHTML(entry.text)}</div>
    </div>
    <div class="pageFoot">${moodHTML(data.moods[entry.key],"pageMood")}<span>pagina ${number} di ${total}</span></div>`;
}
function renderDiary() {
  const list=diaryEntries(), page=el("diaryPage");
  if(diaryIndex===null || diaryIndex>=list.length) diaryIndex=list.length?list.length-1:null;
  const i=diaryIndex;
  page.innerHTML=list.length ? pageHTML(list[i],i+1,list.length)
    : `<div class="pageText empty">Il tuo diario è ancora bianco.<br>Scrivi il primo ricordo in "Oggi".</div>`;
  el("diaryPrev").disabled=!list.length || i===0;
  el("diaryNext").disabled=!list.length || i===list.length-1;
  loadPhotos();
}
function turnPage(step) {
  const list=diaryEntries(), next=diaryIndex+step;
  if(flipping || diaryIndex===null || next<0 || next>=list.length) return;
  flipping=true;
  playSound("page");
  const page=el("diaryPage"), sheet=el("flipSheet");
  // il foglio che si gira copre la pagina vecchia (avanti) o arriva con quella precedente (indietro)
  sheet.innerHTML=page.innerHTML;
  if(step<0) sheet.innerHTML=pageHTML(list[next],next+1,list.length);
  else { diaryIndex=next; renderDiary(); }
  sheet.className="paper flipSheet "+(step>0?"turnOut":"turnIn");
  sheet.hidden=false;
  loadPhotos();
  setTimeout(()=>{
    if(step<0) { diaryIndex=next; renderDiary(); }
    sheet.hidden=true; sheet.innerHTML=""; flipping=false;
  },650);
}
function swipeStart(e) { touchX=e.changedTouches[0].clientX; }
function swipeEnd(e) {
  if(touchX===null) return;
  const move=e.changedTouches[0].clientX-touchX;
  if(Math.abs(move)>50) turnPage(move<0?1:-1);
  touchX=null;
}
function writeMemory() {
  goView("today");
  el("memoryText").scrollIntoView({behavior:"smooth",block:"center"});
  el("memoryText").focus({preventScroll:true});
}

/* --------------------------------------------------
   SUONI (creati dal browser: non servono file audio)
-------------------------------------------------- */
const SOUND_KEY="little_by_little_sound";
let soundOn=true, audio=null;
try { soundOn=localStorage.getItem(SOUND_KEY)!=="off"; } catch(e) {}

// tutto passa da un filtro che toglie le punte, con una piccola eco morbida
function output() {
  if(audio.warm) return audio.warm;
  const bus=audio.createGain(), soften=audio.createBiquadFilter(), delay=audio.createDelay(), back=audio.createGain(), wet=audio.createGain();
  soften.type="lowpass"; soften.frequency.value=3200; soften.Q.value=.4;
  delay.delayTime.value=.13; back.gain.value=.22; wet.gain.value=.18;
  bus.connect(soften).connect(audio.destination);
  soften.connect(delay); delay.connect(back).connect(delay); delay.connect(wet).connect(audio.destination);
  return audio.warm=bus;
}
// una nota tonda, tipo carillon di legno: attacco dolce e coda lunga
function note(freq,{at=0,length=.7,volume=.12,to=null,attack=.022}={}) {
  const t=audio.currentTime+at;
  [[1,1,1],[2.003,.16,.45],[.5,.22,.7]].forEach(([ratio,level,hold])=>{
    const osc=audio.createOscillator(), gain=audio.createGain();
    osc.type="sine"; osc.frequency.setValueAtTime(freq*ratio,t);
    if(to) osc.frequency.exponentialRampToValueAtTime(to*ratio,t+length*.7);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(volume*level,t+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,t+length*hold+attack);
    osc.connect(gain).connect(output());
    osc.start(t); osc.stop(t+length+attack+.05);
  });
}
function rustle(length,volume,from,to,at=0) {   // fruscio di carta
  const t=audio.currentTime+at, buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*length),audio.sampleRate);
  const samples=buffer.getChannelData(0);
  let last=0;
  for(let i=0;i<samples.length;i++) {
    last=last*.55+(Math.random()*2-1)*.45;     // rumore più morbido
    samples[i]=last*Math.sin(Math.PI*i/samples.length)**1.6;
  }
  const source=audio.createBufferSource(), filter=audio.createBiquadFilter(), gain=audio.createGain();
  source.buffer=buffer; filter.type="bandpass"; filter.Q.value=.5;
  filter.frequency.setValueAtTime(from,t); filter.frequency.exponentialRampToValueAtTime(to,t+length);
  gain.gain.value=volume;
  source.connect(filter).connect(gain).connect(output());
  source.start(t);
}
// il saluto del gattino: tre notine tenere, come un piccolo carillon
function cuddle() {
  note(523,{to:587,length:.5,volume:.085,attack:.04});
  note(784,{at:.13,to:831,length:.6,volume:.07,attack:.035});
  note(1047,{at:.3,length:1,volume:.05,attack:.03});
  note(1568,{at:.42,length:.7,volume:.012});
}
/* il tuo miao: se carichi una registrazione, il gattino usa quella */
let myMeow=null;
async function playMeow() {
  try {
    if(myMeow===null) {
      const url=await getPhoto("meow");
      myMeow=url ? await audio.decodeAudioData(await (await fetch(url)).arrayBuffer()) : false;
    }
  } catch(e) { myMeow=false; }
  if(!myMeow) { cuddle(); return; }
  const source=audio.createBufferSource(), gain=audio.createGain(), t=audio.currentTime;
  source.buffer=myMeow; gain.gain.setValueAtTime(.9,t); gain.gain.setValueAtTime(.9,t+3.6); gain.gain.linearRampToValueAtTime(0,t+4);
  source.connect(gain).connect(audio.destination); source.start(t); source.stop(t+4.05);
}
async function chooseMeow(input) {
  const file=input.files[0];
  input.value="";
  if(!file) return;
  if(file.size>2.5*1024*1024) { alert("La registrazione è troppo grande: scegline una breve (massimo 2,5 MB)."); return; }
  try {
    const url=await new Promise((ok,no)=>{ const r=new FileReader(); r.onload=()=>ok(r.result); r.onerror=no; r.readAsDataURL(file); });
    audio ||= new (window.AudioContext||window.webkitAudioContext)();
    const decoded=await audio.decodeAudioData(await file.arrayBuffer());   // controlla che sia davvero un audio
    await putPhoto("meow",url); myMeow=decoded; playSound("meow");
    alert("Fatto! Ora il tuo amico usa il tuo suono (i primi 4 secondi).");
  } catch(e) { alert("Non riesco a leggere questo audio. Prova con un file mp3, m4a o wav."); }
}
async function resetMeow() {
  try { await removePhoto("meow"); } catch(e) {}
  myMeow=false; playSound("meow");
}
const SOUNDS={
  tap:()=>note(330,{length:.28,volume:.09,attack:.012}),
  pop:()=>note(294,{to:440,length:.32,volume:.1}),
  done:()=>{ [523,659,784,1047].forEach((f,i)=>note(f,{at:i*.11,length:1.1,volume:.085})); note(1568,{at:.46,length:.9,volume:.025}); },
  flop:()=>{ note(262,{length:.35,volume:.13}); note(196,{at:.16,to:175,length:.55,volume:.13}); },
  save:()=>[392,494,587].forEach((f,i)=>note(f,{at:i*.06,length:.8,volume:.075})),
  water:()=>[0,.17,.31,.5,.64].forEach((d,i)=>note(420+i%3*90,{at:.75+d,to:760+i%3*70,length:.16,volume:.055,attack:.008})),
  mood:()=>{ note(440,{length:.7,volume:.08}); note(659,{at:.12,length:.9,volume:.065}); },
  bin:()=>note(220,{to:165,length:.35,volume:.1}),
  page:()=>{ rustle(.34,.3,700,1900); rustle(.28,.18,1500,800,.2); },
  meow:playMeow
};
async function playSound(name) {
  if(!soundOn) return;
  try {
    audio ||= new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state!=="running") await audio.resume();
    await SOUNDS[name]();
  } catch(e) {}   // se l'audio non è disponibile l'app funziona lo stesso
}
/* --------------------------------------------------
   MUSICA DI SOTTOFONDO (composta per l'app e suonata dal browser)
-------------------------------------------------- */
const MUSIC_KEY="little_by_little_music";
let music={on:true,volume:45};
try { music={...music,...JSON.parse(localStorage.getItem(MUSIC_KEY)||"{}")}; } catch(e) {}
let band=null, musicTimer=null, nextBar=0, barNumber=0;
const BEAT=60/68;
const hz=midi=>440*Math.pow(2,(midi-69)/12);
// otto battute: accordo di sottofondo e melodia [tempo, nota]
const SONG=[
  {chord:[48,55,64,71],tune:[[0,76],[1,79],[2.5,74],[3,76]]},
  {chord:[45,52,60,67],tune:[[0,72],[1.5,76],[2.5,69]]},
  {chord:[41,48,57,64],tune:[[0,69],[1,72],[2,76],[3,74]]},
  {chord:[43,50,59,62],tune:[[0,74],[2,71],[3,67]]},
  {chord:[52,59,62,67],tune:[[0,79],[1,76],[2.5,71],[3,74]]},
  {chord:[45,52,60,64],tune:[[0,72],[2,76],[3,81]]},
  {chord:[50,57,60,65],tune:[[0,77],[1,74],[2,69],[3,72]]},
  {chord:[43,50,57,59],tune:[[0,71],[1.5,74],[2.5,72]]}
];
function mixer() {
  if(band && band.ctx===audio) return band;
  const out=audio.createGain(), soft=audio.createBiquadFilter(), delay=audio.createDelay(), back=audio.createGain(), wet=audio.createGain();
  out.gain.value=0; soft.type="lowpass"; soft.frequency.value=2600;
  delay.delayTime.value=BEAT*.75; back.gain.value=.28; wet.gain.value=.3;
  soft.connect(out); soft.connect(delay); delay.connect(back).connect(delay); delay.connect(wet).connect(out);
  out.connect(audio.destination);
  // una brezza leggerissima, che va e viene piano
  const buffer=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate), data_=buffer.getChannelData(0);
  let last=0;
  for(let i=0;i<data_.length;i++) { last=(last+(Math.random()*2-1)*.05)/1.02; data_[i]=last*Math.min(1,i/2000,(data_.length-i)/2000); }
  const air=audio.createBufferSource(), shape=audio.createBiquadFilter(), level=audio.createGain(), wave=audio.createOscillator(), depth=audio.createGain();
  air.buffer=buffer; air.loop=true; shape.type="bandpass"; shape.frequency.value=650; shape.Q.value=.35;
  level.gain.value=.11; wave.frequency.value=.09; depth.gain.value=.07; wave.connect(depth).connect(level.gain);
  air.connect(shape).connect(level).connect(out); air.start(); wave.start();
  return band={ctx:audio,out,bus:soft,sources:[air,wave]};
}
function voice(freq,t,length,volume,attack,partial=0) {
  [[1,1],[2,partial]].forEach(([ratio,share])=>{
    if(!share) return;
    const osc=audio.createOscillator(), gain=audio.createGain();
    osc.type="sine"; osc.frequency.value=freq*ratio;
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(volume*share,t+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    osc.connect(gain).connect(band.bus);
    osc.start(t); osc.stop(t+length+.05);
  });
}
function playBar(n,t) {
  const bar=SONG[n%SONG.length], round=Math.floor(n/SONG.length)%3;
  bar.chord.forEach((m,i)=>voice(hz(m),t+i*.06,BEAT*4.6,i?.035:.055,1.1));
  if(round===2) {   // ogni tanto la melodia riposa: restano arpeggi leggeri
    bar.chord.slice(1).forEach((m,i)=>voice(hz(m+12),t+(i+.5)*BEAT,2.2,.04,.02,.1));
  } else bar.tune.forEach(([beat,m])=>voice(hz(m+(round===1&&beat===0?12:0)),t+beat*BEAT+Math.random()*.025,2.1,.075,.015,.14));
}
function fillMusic() {
  if(!band || audio.state!=="running") return;
  if(nextBar<audio.currentTime) nextBar=audio.currentTime+.15;
  while(nextBar<audio.currentTime+1.5) { playBar(barNumber++,nextBar); nextBar+=BEAT*4; }
}
const loudness=()=>Math.pow(music.volume/100,1.4)*1.5;
function fadeMusic(to,time) {
  const gain=band.out.gain, t=audio.currentTime;
  gain.cancelScheduledValues(t); gain.setValueAtTime(gain.value,t); gain.linearRampToValueAtTime(to,t+time);
}
async function startMusic() {
  if(!music.on || document.hidden) return;
  try {
    audio ||= new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state!=="running") await audio.resume();
    if(musicTimer) return;
    mixer(); fadeMusic(loudness(),2.5);
    nextBar=audio.currentTime+.2; musicTimer=setInterval(fillMusic,250); fillMusic();
  } catch(e) {}
}
function stopMusic() {
  if(!musicTimer) return;
  clearInterval(musicTimer); musicTimer=null;
  const old=band; band=null;
  try {
    const t=old.ctx.currentTime; old.out.gain.cancelScheduledValues(t);
    old.out.gain.setValueAtTime(old.out.gain.value,t); old.out.gain.linearRampToValueAtTime(0,t+.35);
    setTimeout(()=>{ old.sources.forEach(s=>s.stop()); old.out.disconnect(); },500);
  } catch(e) {}
}
function saveMusic() { try { localStorage.setItem(MUSIC_KEY,JSON.stringify(music)); } catch(e) {} }
function updateMusicButton() {
  el("musicButton").textContent=music.on?"Musica: sì":"Musica: no";
  el("musicButton").setAttribute("aria-pressed",music.on);
  el("musicVolume").value=music.volume;
}
function toggleMusic() {
  music.on=!music.on; saveMusic(); updateMusicButton();
  if(music.on) startMusic(); else stopMusic();
  playSound("tap");
}
function setMusicVolume(v) {
  music.volume=Number(v); saveMusic();
  if(band) fadeMusic(loudness(),.15);
}
// i browser fanno partire l'audio solo dopo un tocco
["pointerdown","keydown","touchend"].forEach(type=>document.addEventListener(type,e=>{
  if(!e.target.closest?.("#musicButton")) startMusic();
},{passive:true}));
document.addEventListener("visibilitychange",()=>{ if(document.hidden) stopMusic(); else startMusic(); });

/* --------------------------------------------------
   IMPOSTAZIONI
-------------------------------------------------- */
function renderFriends() {
  el("friendList").innerHTML=FRIENDS.map(f=>{
    if(!f.code) return `<button class="friend" disabled><span aria-hidden="true">?</span><b>${f.name}</b><small>in arrivo</small></button>`;
    const on=f.id===friend().id;
    return `<button class="friend ${on?"selected":""}" aria-pressed="${on}" onclick="chooseFriend('${f.id}')"><img src="${ICONS[f.code+"06"]}" alt=""><b>${f.name}</b><small>${on?"con te":"scegli"}</small></button>`;
  }).join("");
}
function chooseFriend(id) {
  data.friend=id; saveData(); renderAll(); renderFriends(); playSound("meow");
  showChatter(say("Eccomi! Da oggi sono con te."));
}
function openSettings() {
  renderFriends();
  document.querySelectorAll(".langButtons button").forEach(b=>b.classList.toggle("selected",b.dataset.lang===(data.lang||"it")));
  el("settingsAsk").checked=data.askRatings;
  updateSoundButton(); updateMusicButton(); playSound("tap");
  el("settingsDialog").showModal();
}

const FEEDBACK_EMAIL="sophiebarbieri.acc@gmail.com";
const feedbackText=()=>el("feedbackText").value.trim();
// si invia solo quello che la persona ha scritto: nessun dato dell'app
const feedbackURL=text=>`mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent("Feedback su Little by Little")}&body=${encodeURIComponent(text.replace(/\r?\n/g,"\r\n"))}`;
function feedbackStatus(message) { el("feedbackStatus").textContent=message; }
function sendFeedback() {
  const text=feedbackText();
  if(!text) { feedbackStatus("Scrivi prima il tuo pensiero 🌱"); el("feedbackText").focus(); return; }
  feedbackStatus("Ora premi Invia nella tua app di posta. Se non si è aperta, usa Copia il messaggio.");
  playSound("save"); location.href=feedbackURL(text);
}
async function copyFeedback() {
  const text=feedbackText();
  if(!text) { feedbackStatus("Scrivi prima il tuo pensiero 🌱"); el("feedbackText").focus(); return; }
  try { await navigator.clipboard.writeText(text); feedbackStatus("Messaggio copiato. Incollalo in una email a "+FEEDBACK_EMAIL); }
  catch(e) { el("feedbackText").select(); feedbackStatus("Tieni premuto sul testo selezionato per copiarlo."); }
}

/* --------------------------------------------------
   FRASI DOLCI: ogni tanto, a caso, ben distanziate
-------------------------------------------------- */
const CHAT_KEY="little_by_little_chat";
const SWEET=[
  ()=>say("Non ti sembra una giornata così carina oggi?"),
  ()=>"Ho voglia di coccole!",
  ()=>"Quando sorridi il tuo musino si illumina",
  ()=>"Sono fortunato ad averti con me!"+(isCat()?" Miao!":""),
  ()=>"Ricordati che il benessere nasce da un equilibrio fra mente, corpo e spirito",
  ()=>catThought()      // ogni tanto, una cosa notata nelle tue statistiche
];
let chat={next:0,queue:[]};
try { chat={...chat,...JSON.parse(localStorage.getItem(CHAT_KEY)||"{}")}; } catch(e) {}
const minutesFromNow=(min,max)=>Date.now()+(min+Math.random()*(max-min))*60000;
function saveChat() { try { localStorage.setItem(CHAT_KEY,JSON.stringify(chat)); } catch(e) {} }
if(!chat.next || chat.next<Date.now()) { chat.next=minutesFromNow(1,4); saveChat(); }
function nextSweet() {   // tutte le frasi a turno, in ordine sempre diverso
  for(let tries=0;tries<SWEET.length*2;tries++) {
    if(!chat.queue.length) chat.queue=SWEET.map((_,i)=>[Math.random(),i]).sort().map(x=>x[1]);
    const text=SWEET[chat.queue.shift()]?.();
    if(text) return text;
  }
  return SWEET[1]();
}
let chatter="";
function showChatter(text) { chatter=text; catOpen=true; renderCat(); autoCloseCat(); }
function chatTick() {
  if(Date.now()<chat.next || document.hidden || !el("watering").hidden || touring() || document.querySelector("dialog[open]")) return;
  chat.next=minutesFromNow(20,45);
  showChatter(nextSweet()); saveChat();
}
setInterval(chatTick,15000);

/* --------------------------------------------------
   TUTORIAL: solo la prima volta (si può rivedere dalle impostazioni)
-------------------------------------------------- */
const TUTORIAL_KEY="little_by_little_tutorial";
// ogni passo: sezione, elemento da illuminare, titolo, spiegazione
const cardOf=selector=>()=>document.querySelector(selector)?.closest(".card");
const TOUR=[
  {view:"today",title:"Ciao!",text:()=>say("Sono con te in Little by Little. Facciamo un giretto: ti porto nei vari posti e illumino quello di cui ti parlo.")},
  {view:"activities",target:'#activitiesView [onclick="openActivityForm()"]',title:"Cosa vuoi coltivare",
    text:()=>"Si comincia da qui. Aggiungi un'attività, scegli quante volte e per quanto tempo: la distribuisco io nei giorni."},
  {view:"activities",target:cardOf("#fixedList"),title:"Impegni obbligatori",
    text:()=>"Gli orari che non si spostano, come il lavoro o le lezioni. Segna anche il tempo di percorrenza: il programma ci gira intorno."},
  {view:"today",target:cardOf("#todayTasks"),title:"La tua giornata",
    text:()=>"Qui trovi le cose di oggi. Con Fatto raccogli un fagiolino; Ricalcola sposta un'attività da domani in poi."},
  {view:"today",target:cardOf("#todayTasks"),title:"Fare due cose insieme",
    text:()=>"Se fai due cose nello stesso momento, trascina la maniglia “insieme” di una sull'altra: il tempo si conta una volta sola."},
  {view:"today",target:"#todayView .anticipateButton",title:"Anticipa attività",
    text:()=>"Hai voglia di fare oggi qualcosa dei prossimi giorni? Tocca qui."},
  {view:"today",target:"#todayLoad",title:"La linea della giornata",
    text:()=>"Più si colora, più la giornata è piena. Verde scuro: impegni. Verde medio: attività. Verde chiaro: extra. Dorato: viaggi. Se diventa rossa, rallenta."},
  {view:"today",target:cardOf("#todayView [onclick*=openSpontaneous]"),title:"Attività extra",
    text:()=>"La spesa, un giretto, lo studio: le aggiungi qui. Dopo averle salvate puoi ripeterle in un altro giorno."},
  {view:"today",target:cardOf("#todayMoodPicker"),title:"Come ti senti",
    text:()=>"Scegli la faccina che somiglia alla tua giornata."},
  {view:"calendar",target:cardOf("#calendarGrid"),title:"Calendario",
    text:()=>"Il mese intero. Tocca un giorno per vedere cosa c'è. Tocca una creaturina per sapere in quale attività ti ha accompagnato."},
  {view:"calendar",target:cardOf("#todoList"),title:"Cose da fare in futuro",
    text:()=>"Appuntati quello che verrà, con o senza data. Se vuoi, puoi chiedere un avviso."},
  {view:"planner",target:cardOf("#plannerView [onclick*=generatePlan]"),title:"Planner",
    text:()=>"Qui puoi rimettere in ordine le attività da domani in poi. Sotto trovi quanto sono pieni i prossimi giorni."},
  {view:"stats",target:cardOf("#gardenMini"),title:"Il tuo giardino",
    text:()=>"Ogni attività è una pianta e ogni Fatto la annaffia. Scorri il prato per esplorarlo."},
  {view:"stats",target:cardOf("#pieExtra"),title:"Torte e grafici",
    text:()=>"Nel Raccolto vedi dove va il tuo tempo. Più in basso ci sono l'umore, best e worst e l'andamento."},
  {view:"diary",target:"#diaryView .card",title:"Il tuo diario",
    text:()=>"I tuoi ricordi e le tue foto, da sfogliare come un libro."},
  {view:"stats",target:cardOf("#statsView [onclick*=exportBackup]"),title:"I tuoi dati al sicuro",
    text:()=>"Ogni tanto, e prima di ogni aggiornamento, tocca Salva backup."},
  {view:"today",target:"#settingsButton",title:"Impostazioni",
    text:()=>"Dall'ingranaggio scegli il tuo amico e la musica, mandi un feedback e rivedi questo tutorial."},
  {view:"today",target:".catButton",title:"Sempre con te",
    text:()=>"Toccami per aprire il fumetto. Tieni premuto 3 secondi su qualsiasi cosa e te la spiego. Buon raccolto!"}
];
let tourStep=0, tourTimers=[];
const touring=()=>!el("tourLayer").hidden;
const tourTarget=step=>typeof step.target==="function"?step.target():step.target?document.querySelector(step.target):null;
function placeTour() {   // porta la pagina sul punto spiegato e lo illumina, senza coprirlo
  if(!touring()) return;
  const step=TOUR[tourStep], target=tourTarget(step);
  const layer=el("tourLayer"), spot=el("tourSpot"), card=el("tourCard");
  const H=layer.clientHeight, W=layer.clientWidth;
  card.style.top=""; card.style.bottom="";
  layer.classList.toggle("center",!target);
  if(!target) { Object.assign(spot.style,{left:W/2+"px",top:H/2+"px",width:"0px",height:"0px",borderWidth:"0px"}); return; }
  const safe=parseFloat(getComputedStyle(document.body).paddingTop)||0;
  const fixed=!!target.closest(".cat");
  if(!fixed) window.scrollTo({top:Math.max(0,target.getBoundingClientRect().top+window.scrollY-safe-16),behavior:"instant"});
  const r=target.getBoundingClientRect(), pad=6;
  const onTop=r.top>H/2;             // se il punto è in basso, la spiegazione va in alto
  if(onTop) card.style.top=(safe+12)+"px"; else card.style.bottom="calc(12px + env(safe-area-inset-bottom))";
  const c=card.getBoundingClientRect();
  const top=Math.max(onTop?c.bottom+10:4,r.top-pad);
  const bottom=Math.min(onTop?H-4:c.top-10,r.bottom+pad);
  const left=Math.max(4,r.left-pad), right=Math.min(W-4,r.right+pad);
  Object.assign(spot.style,{left:left+"px",top:top+"px",width:(right-left)+"px",height:Math.max(0,bottom-top)+"px",borderWidth:""});
}
function renderTour() {
  const step=TOUR[tourStep];
  goView(step.view);
  const tab=document.querySelector(".nav button.active")?.textContent.trim();
  el("tourImage").src=friendIcon(); el("tourTitle").textContent=step.title; el("tourText").textContent=step.text();
  el("tourWhere").textContent=`${tab} · ${tourStep+1} di ${TOUR.length}`;
  el("tourBar").style.width=((tourStep+1)/TOUR.length*100)+"%";
  el("tourBack").style.visibility=tourStep?"visible":"hidden";
  el("tourNext").textContent=tourStep===TOUR.length-1?"Iniziamo!":"Avanti";
  placeTour();
  tourTimers.forEach(clearTimeout);            // immagini e grafici possono spostare la pagina
  tourTimers=[80,350,900].map(ms=>setTimeout(placeTour,ms));
}
function openTutorial() {
  document.querySelectorAll("dialog[open]").forEach(d=>d.close());
  catOpen=false; el("catBubble").hidden=true; chatter="";
  document.body.classList.add("touring");
  const app=document.querySelector(".app"); app.inert=true; app.style.paddingBottom=innerHeight+"px";
  document.querySelector(".cat").inert=true;
  document.body.appendChild(el("tourLayer"));   // fuori dalla pagina "congelata"
  el("tourLayer").hidden=false;
  tourStep=0; renderTour(); el("tourNext").focus({preventScroll:true});
}
function tourMove(step) {
  if(tourStep+step>=TOUR.length) { closeTutorial(); return; }
  tourStep=Math.max(0,tourStep+step); renderTour(); playSound("tap");
}
function closeTutorial() {
  rememberTutorial(); tourTimers.forEach(clearTimeout);
  el("tourLayer").hidden=true; document.body.classList.remove("touring");
  const app=document.querySelector(".app"); app.inert=false; app.style.paddingBottom="";
  document.querySelector(".cat").inert=false;
  goView("today"); window.scrollTo({top:0,behavior:"instant"}); playSound("pop");
}
window.addEventListener("resize",()=>{ if(touring()) { document.querySelector(".app").style.paddingBottom=innerHeight+"px"; placeTour(); } });
document.addEventListener("keydown",e=>{ if(e.key==="Escape" && touring()) closeTutorial(); });
["wheel","touchmove"].forEach(type=>document.addEventListener(type,e=>{
  if(touring() && !e.target.closest?.("#tourCard")) e.preventDefault();
},{passive:false}));
function rememberTutorial() { try { localStorage.setItem(TUTORIAL_KEY,"1"); } catch(e) {} }
function firstTutorial() {
  let seen=false;
  try { seen=!!localStorage.getItem(TUTORIAL_KEY); } catch(e) {}
  if(!seen) openTutorial();
}

/* --------------------------------------------------
   IL GATTINO SPIEGA: tieni premuto 3 secondi su qualsiasi cosa
-------------------------------------------------- */
const HOLD=3000;
function explainLine() {
  const l=loadOf(dateKey(new Date()));
  const parts=[["impegni obbligatori",l.fixed],["attività da coltivare",l.activities],["attività extra",l.extra],["viaggi",l.travel]]
    .filter(p=>p[1]).map(p=>`${p[0]} ${hours(p[1])}`).join(", ");
  showHelp("La linea della giornata",`La linea mostra quanto è piena una giornata: più si colora, più cose ci sono.
Verde scuro: impegni obbligatori. Verde medio: attività da coltivare. Verde chiaro: attività extra. Dorato: viaggi.
Se diventa rossa la giornata è molto piena. Quando è quasi tutta vuota è una giornata di relax.
Tengo già da parte il tempo per dormire e mangiare.
${parts?`Oggi ci sono: ${parts}.`:"Oggi non c'è ancora niente."} È ${LOAD_NAMES[l.level].toLowerCase().replace("giornata","una giornata")}.`);
}
const HELP=[
  [".dragHandle","Insieme","Trascinala sopra un'altra voce dello stesso giorno se le fai nello stesso momento. Puoi anche toccarla e scegliere."],
  [".togetherBox","Fatte insieme","Il tempo si conta una volta sola, quello della più lunga. Con Separa tornano divise."],
  ["#todoCard, #todoTodayCard","Cose da fare in futuro","Promemoria con o senza data. Non occupano tempo nel programma."],
  ["#chartCard, .chartLink","Grafico delle valutazioni","Come sono cambiate nel tempo le barrette di una singola attività."],
  [".plantLink","La pianta","Qualche curiosità di botanica sulla pianta di questa attività."],
  ["#archiveCard","Archivio","Le cose messe da parte. Non entrano nel programma e puoi ripristinarle."],
  ["[onclick*=openPause], [data-act=pause]","Sospendi","Mette in pausa per un periodo, per esempio per le vacanze."],
  ["[onclick*=archiveItem], [data-act=archive]","Archivia","La toglie dal programma senza cancellarla."],
  [".repeatButton","Ripeti un altro giorno","Copia questa attività extra in un nuovo giorno. Quella già salvata resta dov'è."],
  ["#feedbackBox","Feedback","Scrivi cosa ti piace o cosa cambieresti. Si apre la tua posta: il messaggio parte solo quando premi Invia."],
  [".load","linea"],
  [".catButton, .catBubble","Il tuo amico","Sono qui per ricordarti le attività di oggi, dirti se è il caso di riposare e raccontarti cosa noto. Toccami per aprire o chiudere il fumetto."],
  ["#settingsButton","Impostazioni","Qui trovi suoni, musica, la scelta del tuo amico, il tutorial, le categorie e le barrette."],
  ["#musicButton, #musicVolume","Musica di sottofondo","Accende, spegne o regola la musichina."],
  ["#soundButton","Suoni","Accende o spegne i suoni dei tocchi. La musica ha il suo pulsante."],
  [".friend","Scegli il tuo amico","È il compagno che ti sta accanto. Gli altri amici arriveranno con le loro immagini."],
  [".nav button[onclick*=today]","Oggi","La giornata in corso: cose da fare, faccina del giorno, ricordi e attività extra."],
  [".nav button[onclick*=calendar]","Calendario","Il mese intero. Tocca un giorno per aprire il suo elenco."],
  [".nav button[onclick*=activities]","Attività","Qui aggiungi le attività da coltivare e gli impegni obbligatori."],
  [".nav button[onclick*=planner]","Planner","I prossimi sette giorni e quanto sono pieni."],
  [".nav button[onclick*=stats]","Raccolto","Giardino, grafici, torte, umore e best e worst."],
  [".nav button[onclick*=diary]","Diario","I tuoi ricordi, da sfogliare come un libro."],
  [".anticipateButton","Anticipa attività","Porta a oggi un'attività dei prossimi giorni. Se l'hai già fatta raccogli subito il fagiolino."],
  [".companion, .miniWrap","Le creaturine del giorno","Ognuna ti ha accompagnato in un'attività. Toccala per leggere quale."],
  [".check.done","Fatto","Segna che questa attività extra l'hai fatta. Tocca di nuovo per togliere la spunta."],
  [".check.missed","Non fatto","Segna che non è andata: non occupa tempo e non entra nei grafici."],
  ["[onclick*=markDone], [onclick*=doneFixed]","Fatto","Segna che l'hai fatta. Le attività da coltivare ti danno un fagiolino e annaffiano la loro pianta."],
  ["[onclick*=reschedule]","Ricalcola","Sposta l'attività in un altro giorno, sempre a partire da domani."],
  ["[onclick*=skipItem]","Non recuperare","L'attività viene saltata e non sarà riprogrammata. La sua pianta non riceve acqua."],
  ["[onclick*=undo]","Annulla","Toglie la scelta fatta e riporta tutto com'era."],
  ["[onclick*=rate]","Valuta","Apre le barrette di Com'è andata. Sono sempre facoltative."],
  [".slider","Le barrette","Da 0, per niente, a 100, tantissimo. Salvo solo quelle che muovi."],
  [".moodOption, .moodPicker","La faccina del giorno","Scegli come ti senti. Serve per il grafico dell'umore e per quello che noto sulle attività."],
  [".catTag, #spontCategory","Categoria","Raggruppa le attività extra e colora la loro torta. Puoi cambiarle quando vuoi."],
  ["[onclick*=openCategories]","Categorie","Cambia nome e colore, aggiungi o elimina le categorie delle attività extra."],
  [".stopwatch","Tempo stimato","Quanto pensi che duri. Lo uso per tenere equilibrate le giornate."],
  [".travel","Tempo di percorrenza","I minuti per andare e tornare. Si aggiungono al tempo occupato della giornata."],
  [".activityItem.extra, [onclick*=openSpontaneous], [onclick*=openExtra]","Attività extra del giorno","Cose come la spesa, un giretto o lo studio. Non danno fagiolini, ma contano nel tempo e nei grafici."],
  [".fixedItem, #fixedList, #fixedFormCard","Impegni obbligatori","Gli orari che non si spostano, come lavoro o accademia. Il programma ci gira intorno."],
  ["#activityCategory","Categoria dell'attività","Quando posso, evito di mettere nello stesso giorno due attività della stessa categoria."],
  ["#activityIntensity","Intensità","Cerco di non mettere insieme troppe attività impegnative."],
  ["#activityPriority","Priorità","Se lo spazio è poco, sistemo prima quelle con priorità alta."],
  ["#activityFormCard, #activityList","Attività da coltivare","Scegli quante volte in un periodo vuoi farla: la distribuisco io. Ognuna ha la sua pianta."],
  ["[onclick*=generatePlan]","Ridistribuisci","Rimette in ordine le attività da domani in poi. La giornata di oggi resta com'è."],
  ["#loadTable, #weekGrid","I prossimi giorni","Ogni riga o colonna è un giorno. Toccalo per aprirlo nel calendario."],
  [".day","Un giorno del calendario","Le lineette sono gli impegni, la faccina è il tuo umore, i quadratini le attività extra. Tocca per aprire."],
  [".gardenSquare, .gardenScroll, #miniStage, #bigStage","Il giardino","Ogni attività è una pianta. Scorri per esplorare. Ogni Fatto la annaffia; dopo 3 rinvii di fila appassisce, dopo 10 muore."],
  ["#pieExtra","Tempo extra per categoria","La torta mostra quanto tempo va in ogni categoria delle attività extra."],
  ["#pieGlobal","Tutto il tuo tempo","Una tua giornata media: impegni, attività da coltivare, extra, viaggi e tempo libero."],
  ["#moodChart, #moodTotals, #statsMood","Grafico dell'umore","Tutte le faccine che hai scelto. Più una faccina è in alto, più la giornata è andata bene."],
  ["#insightBest, #insightWorst, #insightNotes","Best e worst","Confronto faccine e barrette. Sono coincidenze nei tuoi dati, non per forza cause."],
  ["#trends","Andamento","Le medie delle barrette, settimana per settimana."],
  ["#statsDaily","Il mese giorno per giorno","In verde i fagiolini, in giallo le attività extra fatte."],
  ["[onclick*=exportBackup]","Salva backup","Crea una copia di tutti i tuoi dati. Fallo ogni tanto e prima di ogni aggiornamento."],
  ["[onclick*=backupFile]","Ripristina","Ricarica una copia salvata. Sostituisce i dati presenti nell'app."],
  [".book, .bookButtons","Il diario","Sfoglia con le frecce o con il dito."],
  ["#memoryText, [onclick*=saveMemory], [onclick*=memoryFile]","Ricordi","Salva un pensiero o una foto: li ritrovi nel diario."]
];
// per tutto il resto: si spiega il riquadro in cui si trova
const CARD_HELP={"La tua giornata":"Il riassunto di oggi, con le creaturine che ti hanno accompagnato.",
  "Oggi":"Gli impegni e le attività di oggi. La linea mostra quanto è piena la giornata.",
  "Com'è andata oggi?":"Scegli la faccina che somiglia alla tua giornata.",
  "Il tuo raccolto":"I numeri del mese scelto: fagiolini, attività extra e giorni attivi.",
  "Le attività coltivate":"Quante volte hai fatto ogni attività nel mese scelto.",
  "Le attività extra del mese":"Quante volte e per quanto tempo, nel mese scelto.",
  "I tuoi dati":"Qui salvi e ripristini la copia dei tuoi dati."};
function helpFor(target) {
  for(let node=target;node && node!==document.body;node=node.parentElement) {
    const entry=HELP.find(h=>node.matches(h[0]));
    if(entry) return entry;
  }
  const card=target.closest(".card, dialog");
  const title=card?.querySelector("h2, h3")?.textContent.trim();
  const button=target.closest("button, label, summary");
  if(button) return [null,button.textContent.trim().replace(/\s+/g," ")||button.getAttribute("aria-label")||"Pulsante",
    `Fa parte di "${title||"Little by Little"}". Un tocco normale lo attiva.`];
  if(title) return [null,title,Object.entries(CARD_HELP).find(([k])=>k===title || tr(k)===title)?.[1]||`Questo è il riquadro "${title}".`];
  return [null,"Little by Little","Una piccola struttura per una vita in fiore. Tieni premuto su un pulsante o un riquadro e ti spiego a cosa serve."];
}
function showHelp(title,text) {
  el("helpImage").src=friendIcon(); el("helpTitle").textContent=title; el("helpText").textContent=text;
  if(!el("helpDialog").open) el("helpDialog").showModal();
  playSound("meow");
}
function explain(target) {
  const [,title,text]=helpFor(target);
  if(title==="linea") explainLine(); else showHelp(title,text);
}
let hold=null, swallowUntil=0;
function endHold() {
  if(!hold) return;
  clearTimeout(hold.timer); clearTimeout(hold.ringTimer); hold.ring?.remove(); hold=null;
}
document.addEventListener("pointerdown",e=>{
  endHold(); swallowUntil=0;
  const target=e.target instanceof Element?e.target:null;
  // nei campi di testo il tocco lungo serve al telefono (incolla, selezione)
  if(!target || !e.isPrimary || e.button>0 || target.closest("input:not([type=checkbox]):not([type=range]), textarea, select, #helpDialog, #tourLayer, .dragHandle")) return;
  const h=hold={x:e.clientX,y:e.clientY};
  h.ringTimer=setTimeout(()=>{   // un cerchietto mostra che il micino sta arrivando
    h.ring=document.createElement("div"); h.ring.className="holdRing";
    h.ring.style.left=h.x+"px"; h.ring.style.top=h.y+"px";
    (target.closest("dialog")||document.body).appendChild(h.ring);
  },600);
  h.timer=setTimeout(()=>{ endHold(); swallowUntil=Infinity; explain(target); },HOLD);
},true);
document.addEventListener("pointermove",e=>{ if(hold && Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>12) endHold(); },true);
["pointerup","pointercancel"].forEach(type=>document.addEventListener(type,()=>{
  endHold();
  if(swallowUntil===Infinity) swallowUntil=Date.now()+500;   // il tocco lungo non deve attivare il pulsante
},true));
document.addEventListener("scroll",endHold,true);
window.addEventListener("click",e=>{
  if(Date.now()<swallowUntil && !e.target.closest?.("#helpDialog")) { e.preventDefault(); e.stopPropagation(); swallowUntil=0; }
},true);
document.addEventListener("contextmenu",e=>{ if(!e.target.closest("input, textarea")) e.preventDefault(); });

function updateSoundButton() {
  el("soundButton").textContent=soundOn?"Suoni: sì":"Suoni: no";
  el("soundButton").setAttribute("aria-pressed",soundOn);
}
function toggleSound() {
  soundOn=!soundOn;
  try { localStorage.setItem(SOUND_KEY,soundOn?"on":"off"); } catch(e) {}
  updateSoundButton(); playSound("tap");
}
function catTap() { playSound("meow"); toggleCat(); }
document.querySelectorAll(".nav button").forEach(b=>b.addEventListener("click",()=>{
  playSound("tap");
  if((b.getAttribute("onclick")||"").includes("stats")) { scrollMoodToEnd(); focusPlots(); scheduleButterfly(2500); }
}));

/* --------------------------------------------------
   IL GIARDINO
-------------------------------------------------- */
const WILT_AT=3;    // rinvii di fila: la pianta appassisce
const DIE_AT=10;    // rinvii di fila: la pianta muore
const STAGES=[[0,"Seme"],[1,"Germoglio"],[3,"Piantina"],[6,"Bocciolo"],[10,"Fiore"],[20,"Fiore rigoglioso"]];

// La pianta si calcola dalla storia: così "Annulla" corregge anche il giardino
function plantOf(a) {
  const since=data.garden[a.id]||0;
  const events=allItems().filter(x=>x.activityId===a.id && (x.status==="done"||x.status==="skipped"))
    .map(x=>({status:x.status,at:x.at||parseDate(x.date).getTime()}))
    .filter(x=>x.at>since).sort((x,y)=>x.at-y.at);
  let done=0, delays=0, dead=false;
  for(const e of events) {
    if(e.status==="done") { done++; delays=0; }   // un "fatto" la fa riprendere
    else if(++delays>=DIE_AT) { dead=true; break; }
  }
  let stage=0;
  STAGES.forEach(([need],i)=>{ if(done>=need) stage=i; });
  const next=STAGES[stage+1];
  return {done,delays,dead,stage,wilting:!dead && delays>=WILT_AT,
    label:dead?"Secca":STAGES[stage][1], toNext:next?next[0]-done:0};
}
// ogni attività riceve un posto fisso nel mondo: da lì dipendono posizione e specie
function assignSpots() {
  const used=new Set(data.activities.map(a=>data.gardenSpots[a.id]).filter(n=>n!==undefined));
  let changed=false, next=0;
  data.activities.forEach(a=>{
    if(data.gardenSpots[a.id]!==undefined) return;
    while(used.has(next)) next++;
    data.gardenSpots[a.id]=next; used.add(next); changed=true;
  });
  return changed;
}
const SPECIES=["Margherita","Tulipano","Girasole","Lavanda","Rosellina","Campanula","Cactus","Fragolina","Alberello in fiore","Soffione","Pomodorino","Funghetti","Carotina","Stellina"];
const PETALS=["#f29bb2","#bda0e0","#f6cb52","#f59a73","#8ebbe8","#fff3dc","#e87f8e","#7fc9bd"];
const spotOf=a=>data.gardenSpots[a.id]||0;
const speciesOf=a=>spotOf(a)%SPECIES.length;
function plantSVG(p,a) {
  const spot=spotOf(a), kind=speciesOf(a);
  const dry=p.dead, droop=p.wilting||p.dead, ink="#6e4f35";
  const tint=c=>dry?"#9b7f60":p.wilting?"#d6bd86":c;
  const own=["#fff8ec","#f29bb2","#f6c43e","#a98bd8","#e87f8e","#8ebbe8","#f59ac4","#fff8ec","#f6b6cd","#fffdf5","#e8664f","#e58b70","#f19a58","#7fc9bd"];
  // dalla quindicesima pianta le specie tornano, ma con un altro colore
  const color=tint(spot<SPECIES.length ? own[kind] : PETALS[(spot*3)%PETALS.length]);
  const greens=["#8cc665","#79bb76","#9fcb5a","#8fb7a0","#6fae57","#a4cf7c"];
  const leaf=dry?"#b3946c":p.wilting?"#d2bd58":greens[spot%greens.length];
  const stem=dry?"#94775a":p.wilting?"#aa9a48":"#5f9448";
  const stage=dry?Math.max(2,p.stage):p.stage;
  const line=`stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"`;
  const dot=(x,y,r,fill,extra=line)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
  const stroke=(d,w=3.6)=>`<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w+2.9}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${stem}" stroke-width="${w}" stroke-linecap="round"/>`;
  // tre forme di foglia: a punta, tonda, a cuore
  const leafAt=(x,y,dir)=>[
    `<path d="M${x} ${y} q${dir*9} -12 ${dir*21} -3 q${-dir*8} 12 ${-dir*21} 3z" fill="${leaf}" ${line}/>`,
    `<ellipse cx="${x+dir*11}" cy="${y-4}" rx="11" ry="7" fill="${leaf}" ${line} transform="rotate(${-dir*20} ${x+dir*11} ${y-4})"/>`,
    `<path d="M${x} ${y} c${dir*2} -14 ${dir*15} -13 ${dir*14} -6 c${dir*10} -2 ${dir*8} 13 ${-dir*14} 6z" fill="${leaf}" ${line}/>`][spot%3];
  const petals=(x,y,n,rx,ry,dist,fill)=>Array.from({length:n},(_,i)=>`<ellipse cx="${x}" cy="${y-dist}" rx="${rx}" ry="${ry}" fill="${fill}" ${line} transform="rotate(${i*360/n} ${x} ${y})"/>`).join("");
  let svg="";
  if(stage===0) {   // ogni seme ha la sua forma e il suo colore
    const seed=droop?"#97855a":["#f1d58c","#d99a6c","#8f7458","#c8b6e0","#e9a9a0","#b9d3e8","#cfe0a0"][spot%7];
    const shape=[
      `<path d="M31 84 q1 -13 10 -13 q10 2 8 13z" fill="${seed}" ${line}/>`,
      `<ellipse cx="40" cy="78" rx="8" ry="11" fill="${seed}" ${line} transform="rotate(24 40 78)"/>`,
      dot(40,77,9,seed),
      `<path d="M40 64 q14 13 7 19 q-7 5 -14 0 q-7 -6 7 -19z" fill="${seed}" ${line}/>`,
      dot(33,80,6,seed)+dot(47,81,5.5,seed)+dot(41,73,5,seed),
      `<path d="M40 66 l4 8 9 1 -7 6 2 8 -8 -4 -8 4 2 -8 -7 -6 9 -1z" fill="${seed}" ${line}/>`][(spot+Math.floor(spot/6))%6];
    svg=shape+`<path d="M36 78 q2 -4 5 -4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`
      +(spot%2?`<path d="M26 87 q14 -6 28 0" fill="none" stroke="#7d5a3c" stroke-width="3" stroke-linecap="round"/>`:dot(24,86,2.5,"#c9bfa6")+dot(56,85,3,"#c9bfa6"));
  } else if(kind===6) {   // cactus
    const h=[0,22,28,36,40,46][stage];
    svg=`<rect x="29" y="${84-h}" width="22" height="${h}" rx="11" fill="${leaf}" ${line}/>`
      +(stage>1?`<path d="M30 ${84-h*.35} h-9 q-6 0 -6 -6 v-9" fill="none" stroke="${ink}" stroke-width="10" stroke-linecap="round"/><path d="M30 ${84-h*.35} h-9 q-6 0 -6 -6 v-9" fill="none" stroke="${leaf}" stroke-width="7" stroke-linecap="round"/>`:"")
      +(stage>2?`<path d="M50 ${84-h*.55} h8 q6 0 6 -6 v-6" fill="none" stroke="${ink}" stroke-width="10" stroke-linecap="round"/><path d="M50 ${84-h*.55} h8 q6 0 6 -6 v-6" fill="none" stroke="${leaf}" stroke-width="7" stroke-linecap="round"/>`:"")
      +[.25,.55,.8].map((f,i)=>`<path d="M${35+i*4} ${84-h*f} l3 -3 M${44-i*2} ${88-h*f} l3 -3" stroke="#fffbe8" stroke-width="1.6" stroke-linecap="round"/>`).join("")
      +(stage===3?dot(40,84-h-3,5,color):"")+(stage>=4?petals(40,84-h-4,6,4.5,7,6,color)+dot(40,84-h-4,4,"#ffe27a"):"")
      +(stage===5?petals(15,84-h*.35-18,5,3,5,4,color)+dot(15,84-h*.35-18,2.5,"#ffe27a"):"");
  } else if(kind===11) {   // famigliola di funghetti
    const shroom=(x,s)=>`<path d="M${x-4*s} ${84-17*s} v${17*s} q${4*s} 3 ${8*s} 0 v${-17*s}z" fill="#fff1d8" ${line}/><path d="M${x-14*s} ${84-15*s} q${2*s} ${-18*s} ${14*s} ${-18*s} q${12*s} 0 ${14*s} ${18*s} q${-14*s} ${6*s} ${-28*s} 0z" fill="${color}" ${line}/>${dot(x-5*s,84-24*s,2.4*s,"#fff1d8","")}${dot(x+6*s,84-20*s,1.8*s,"#fff1d8","")}`;
    svg=shroom(40,[0,.6,.9,1.15,1.35,1.55][stage])+(stage>2?shroom(18,.75):"")+(stage>3?shroom(63,.9):"")+(stage===5?shroom(30,.45)+shroom(54,.4):"");
  } else {
    const height=[0,18,32,44,50,56][stage]*([1,1,1.12,1,.9,.96,1,.62,.95,1.05,.9,1,.55,.9][kind]);
    const top=84-height, tx=droop?55:40, ty=droop?top+13:top;
    if(kind===8) svg+=`<path d="M37 86 q2 -16 0 -${height} h8 q-3 ${height-14} 2 ${height}z" fill="${dry?"#8a6c4e":"#b9834f"}" ${line}/>`;
    else if(kind===3 && stage>2) svg+=stroke(`M40 85 Q36 ${top+18} 24 ${top+8}`,2.6)+stroke(`M40 85 Q44 ${top+18} 58 ${top+6}`,2.6)+stroke(`M40 85 Q40 ${top} ${tx} ${ty}`,2.6);
    else svg+=stroke(`M40 85 Q40 ${top-(droop?9:-9)} ${tx} ${ty}`,kind===2?4.6:3.4);
    if(stage===1) svg+=leafAt(tx,ty,-1)+leafAt(tx,ty,1);
    else if(kind===12) svg+="";
    else svg+=leafAt(40,81,-1)+leafAt(40,73,1)+(stage>2&&kind!==8?leafAt(40,63,-1):"");
    if(stage===2) svg+=leafAt(tx,ty,-1)+leafAt(tx,ty,1);
    if(kind===8 && stage>=2) {   // alberello: la chioma cresce e fiorisce
      const r=[0,0,10,13,16,18][stage];
      svg+=dot(tx-r,ty+4,r*.85,leaf)+dot(tx+r,ty+4,r*.85,leaf)+dot(tx,ty-r*.45,r,leaf);
      if(stage>2) [[-r,2],[r,0],[0,-r*.8],[-3,8],[9,-7],[-11,-9]].slice(0,stage===3?3:stage===4?5:6).forEach(([x,y])=>svg+=petals(tx+x,ty+y,5,2.4,3.4,3,color)+dot(tx+x,ty+y,1.8,"#ffe27a",""));
    } else if(kind===12 && stage>=2) {   // carotina: ciuffo in alto, radice che spunta
      svg+=[-24,-8,8,24].map(x=>stroke(`M40 78 Q${40+x*.4} ${ty+16} ${40+x} ${droop?ty+22:ty+(Math.abs(x)>10?8:0)}`,3)).join("")
        +`<path d="M${32-stage} 78 q${8+stage} -8 ${16+stage*2} 0 q-3 ${5+stage*2} -${8+stage} ${9+stage*2} q-${5+stage} -4 -${8+stage} -${9+stage*2}z" fill="${color}" ${line}/>`;
    } else if(stage===3) {   // boccioli
      svg+=`<path d="M${tx} ${ty-14} q13 10 7 20 q-7 6 -14 0 q-6 -10 7 -20z" fill="${color}" ${line}/>`+leafAt(tx,ty+15,-1)+leafAt(tx,ty+15,1);
    } else if(stage>=4) {
      const bloom=(x,y,s)=>{
        if(kind===0) return petals(x,y,10,3*s,7*s,8*s,color)+dot(x,y,5*s,"#ffd34f");
        if(kind===1) return `<path d="M${x-11*s} ${y-12*s} l${6*s} ${6*s} ${5*s} ${-9*s} ${5*s} ${9*s} ${6*s} ${-6*s} q${3*s} ${20*s} ${-11*s} ${21*s} q${-14*s} ${-1*s} ${-11*s} ${-21*s}z" fill="${color}" ${line}/>`;
        if(kind===2) return petals(x,y,14,3.2*s,8*s,10*s,color)+dot(x,y,8*s,"#8a5a36")+dot(x-2*s,y-2*s,1.3*s,"#c79a6b","")+dot(x+3*s,y+1*s,1.3*s,"#c79a6b","");
        if(kind===3) return Array.from({length:6},(_,i)=>`<ellipse cx="${x+(i%2?3:-3)*s}" cy="${y+8*s-i*5*s}" rx="${4.6*s}" ry="${3.8*s}" fill="${color}" ${line}/>`).join("");
        if(kind===4) return petals(x,y,6,7*s,6*s,6*s,color)+dot(x,y,7*s,color)+`<path d="M${x-4*s} ${y} q${1*s} ${-6*s} ${6*s} ${-4*s} q${5*s} ${4*s} ${-1*s} ${7*s} q${-5*s} ${1*s} ${-3*s} ${-4*s}" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>`;
        if(kind===5) return [[-10,4],[1,-4],[11,6]].map(([dx,dy])=>`<path d="M${x+dx*s-7*s} ${y+dy*s+9*s} q${-1*s} ${-15*s} ${7*s} ${-15*s} q${8*s} 0 ${7*s} ${15*s} l${-3.5*s} ${-3*s} ${-3.5*s} ${3*s} ${-3.5*s} ${-3*s}z" fill="${color}" ${line}/>`).join("");
        if(kind===7) return petals(x,y-2*s,5,3.4*s,4.6*s,4.5*s,tint("#fff8ec"))+dot(x,y-2*s,2.6*s,"#ffe27a")
          +[[-13,12],[12,16]].map(([dx,dy])=>`<path d="M${x+dx*s-6*s} ${y+dy*s} q${6*s} ${-6*s} ${12*s} 0 q${-1*s} ${9*s} ${-6*s} ${12*s} q${-5*s} ${-3*s} ${-6*s} ${-12*s}z" fill="${tint("#ee6f6a")}" ${line}/>${dot(x+dx*s,y+dy*s+4*s,1*s,"#ffe9a8","")}`).join("");
        if(kind===9) return dot(x,y,12*s,color,`stroke="${ink}" stroke-width="1.2" stroke-dasharray="2 3"`)+petals(x,y,12,1.4*s,4*s,10*s,color)+dot(x,y,3*s,"#d8c07a")+dot(x+17*s,y-9*s,2*s,color)+dot(x+21*s,y+1*s,1.6*s,color);
        if(kind===10) return [[-9,5],[8,10],[1,-6]].map(([dx,dy])=>dot(x+dx*s,y+dy*s,7.5*s,color)+`<path d="M${x+dx*s-4*s} ${y+dy*s-6*s} l${4*s} ${3*s} ${4*s} ${-3*s}" fill="none" stroke="${stem}" stroke-width="${2.4*s}" stroke-linecap="round"/>`+dot(x+dx*s-2.5*s,y+dy*s-1*s,1.6*s,"#fff6e8","")).join("");
        return `<path d="M${x} ${y-14*s} l${4*s} ${9*s} ${10*s} ${1*s} ${-7.5*s} ${6.5*s} ${2.5*s} ${10*s} ${-9*s} ${-5.5*s} ${-9*s} ${5.5*s} ${2.5*s} ${-10*s} ${-7.5*s} ${-6.5*s} ${10*s} ${-1*s}z" fill="${color}" ${line}/>`+dot(x,y,4*s,"#ffe27a");
      };
      svg+=bloom(tx,ty,1);
      if(stage===5) svg+=bloom(kind===3?23:18,kind===3?top+4:57,.64)+bloom(kind===3?59:63,kind===3?top+2:63,.64);
    }
  }
  return `<svg viewBox="0 0 80 96" aria-hidden="true">${svg}</svg>`;
}

/* decorazioni del prato */
const INK="#7a5a3c";
// il vento passa come un'onda: ogni ciuffo si piega un attimo dopo quello alla sua sinistra
const windy=(shape,x,i=0)=>`<g class="sway" style="animation-delay:${(x/260+noise(i)*.35-12).toFixed(2)}s">${shape}</g>`;
const tuft=(x,y)=>`<path d="M${x-9} ${y} l3 -9 3 8 3 -13 3 13 4 -8 2 9" fill="none" stroke="#6f9a4d" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
const stone=(x,y,r)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*.58}" fill="#c9bfa6" stroke="#8f8068" stroke-width="2"/>`;
const daisy=(x,y,c)=>[[0,-5],[5,0],[0,5],[-5,0]].map(([a,b])=>`<circle cx="${x+a}" cy="${y+b}" r="4" fill="${c}"/>`).join("")+`<circle cx="${x}" cy="${y}" r="3" fill="#f6c84c"/>`;
const mushroom=(x,y)=>`<path d="M${x-5} ${y} v12 q5 4 10 0 v-12z" fill="#fff1d8" stroke="${INK}" stroke-width="2"/><path d="M${x-15} ${y+1} q2 -17 15 -17 q13 0 15 17 q-15 6 -30 0z" fill="#e58b70" stroke="${INK}" stroke-width="2"/><circle cx="${x-5}" cy="${y-7}" r="2.5" fill="#fff1d8"/><circle cx="${x+6}" cy="${y-4}" r="2" fill="#fff1d8"/>`;
const fence=(x,y,n)=>`<path d="M${x} ${y+9} h${(n-1)*24} M${x} ${y+22} h${(n-1)*24}" stroke="${INK}" stroke-width="6"/><path d="M${x} ${y+9} h${(n-1)*24} M${x} ${y+22} h${(n-1)*24}" stroke="#d6a873" stroke-width="3"/>`
  +Array.from({length:n},(_,i)=>`<path d="M${x+i*24-5} ${y+34} v-30 l5 -7 5 7 v30z" fill="#dfb37f" stroke="${INK}" stroke-width="2"/>`).join("");
const pond=(x,y)=>`<path d="M${x-52} ${y} q4 -30 48 -27 q52 -4 56 24 q-4 30 -52 28 q-50 3 -52 -25z" fill="#a9d8dc" stroke="#8f8068" stroke-width="5"/><path d="M${x-28} ${y-7} q10 -6 20 0 M${x+4} ${y+11} q11 -6 22 0" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="${x+20}" cy="${y-8}" rx="13" ry="7" fill="#8cc665" stroke="#5f9448" stroke-width="2"/>${daisy(x+22,y-11,"#f6c1d0")}`;
const bushyTree=(x,y)=>`<path d="M${x-9} ${y+22} q5 34 -9 56 h38 q-14 -22 -9 -56z" fill="#c4905f" stroke="${INK}" stroke-width="3"/>`
  +[[-34,12,30],[34,12,30],[0,22,34],[-18,-18,32],[20,-18,32],[0,-30,28]].map(([a,b,r])=>`<circle cx="${x+a}" cy="${y+b}" r="${r}" fill="#85b55c" stroke="#5c8442" stroke-width="3"/>`).join("")
  +`<circle cx="${x}" cy="${y-2}" r="35" fill="#85b55c"/>`
  +[[-28,2],[18,-22],[30,20],[-6,24]].map(([a,b])=>`<circle cx="${x+a}" cy="${y+b}" r="6" fill="#f59a73" stroke="${INK}" stroke-width="2"/>`).join("");
const lamp=(x,y)=>`<circle cx="${x}" cy="${y}" r="38" fill="#ffeaa0" opacity=".35"/><path d="M${x-22} ${y+27} h44 l-5 22 h-34z" fill="#c4905f" stroke="${INK}" stroke-width="3"/><path d="M${x-13} ${y-15} q13 -24 26 0" fill="none" stroke="${INK}" stroke-width="3"/><rect x="${x-14}" y="${y-13}" width="28" height="36" rx="9" fill="#fff0b8" stroke="${INK}" stroke-width="3"/><path d="M${x-17} ${y-13} h34 M${x-17} ${y+24} h34" stroke="#7f9c94" stroke-width="7" stroke-linecap="round"/><path d="M${x} ${y-3} q10 12 0 17 q-10 -5 0 -17z" fill="#f5a94f"/>`;
const basket=(x,y)=>[-17,0,17].map(a=>`<path d="M${x+a} ${y-20} l-5 -15 M${x+a} ${y-20} l6 -16" stroke="#5f9448" stroke-width="5" stroke-linecap="round"/><path d="M${x+a-9} ${y-21} q9 -7 18 0 l-9 33z" fill="#f19a58" stroke="${INK}" stroke-width="2.5"/>`).join("")+`<path d="M${x-36} ${y-5} h72 l-10 33 h-52z" fill="#d6a873" stroke="${INK}" stroke-width="3"/><path d="M${x-31} ${y+9} h62" stroke="${INK}" stroke-width="2"/>`;
const shorten=s=>[...s].length>13?[...s].slice(0,12).join("")+"…":s;

/* ---- il mondo del giardino: si scorre, cambia luce, passano farfalle ---- */
const WORLD_H=720;
const spotXY=n=>({x:215+n*196+[0,18,-14,9,-20,12][n%6], y:[372,566,428,626,352,548,470][n%7]});
function lightNow(hour=new Date().getHours()) {
  if(hour>=5 && hour<8) return {id:"alba",label:"È l'alba",sky:["#b9b3e3","#ffd2b3"],hill:"#a5c08a",veil:"#ff9f80",alpha:.14,sun:[160,150,"#ffd7a0"]};
  if(hour>=8 && hour<17) return {id:"giorno",label:"È giorno",sky:["#a9d8f2","#e6f5ee"],hill:"#a8cc82",veil:"",alpha:0,sun:[330,70,"#ffe27a"]};
  if(hour>=17 && hour<20) return {id:"tramonto",label:"Tramonto",sky:["#8f7fc0","#ffb072"],hill:"#a3a96f",veil:"#ff7a3d",alpha:.17,sun:[520,158,"#ffb45e"]};
  return {id:"notte",label:"È notte",sky:["#141d45","#38447a"],hill:"#6f9a72",veil:"#16225a",alpha:.46,sun:null};
}
const noise=n=>{ const v=Math.sin(n*127.1+311.7)*43758.5453; return v-Math.floor(v); };   // casuale ma sempre uguale
function offshoots() {   // una pianta in più ogni 6 mesi in cui l'attività è stata nutrita
  let place=Math.max(-1,...data.activities.map(spotOf))+1;
  const done=allItems().filter(x=>x.status==="done");
  return data.activities.flatMap(a=>{
    const months=new Set(done.filter(x=>x.activityId===a.id).map(x=>x.date.slice(0,7))).size;
    return Array.from({length:Math.min(8,Math.floor(months/6))},()=>({a,place:place++,twin:true}));
  });
}
function plotSVG({a,place,twin}) {
  const p=plantOf(a), {x,y:ground}=spotXY(place), y=ground-133;
  const art=plantSVG(p,a).replace("<svg ",`<svg x="${x-76}" y="${y+8}" width="112" height="134" overflow="visible" `);
  const creature=twin ? "" : ICONS[a.icon]
    ? `<g class="pet"><g class="breathe" style="animation-delay:-${(noise(spotOf(a)+5)*4).toFixed(2)}s"><image href="${ICONS[a.icon]}" x="${x+12}" y="${y+60}" width="86" height="86" ${p.dead?'opacity=".6"':""}/></g></g>`
    : `<text x="${x+54}" y="${y+130}" font-size="52" text-anchor="middle">${escapeHTML(a.emoji||"🌱")}</text>`;
  const soil=["#c9b17c","#cdb887","#c2ab74"][spotOf(a)%3];
  return `<g class="plot" data-id="${escapeHTML(a.id)}" data-x="${x}"><g class="grow">
    <path d="M${x-96} ${y+131} q-2 -36 54 -37 q24 -16 64 -2 q73 -2 75 39 q2 34 -67 37 q-45 11 -85 -3 q-41 -4 -41 -34z" fill="${soil}" stroke="#9fae6a" stroke-width="5"/>
    <ellipse cx="${x-20}" cy="${y+133}" rx="49" ry="17" fill="#9a7250" stroke="${INK}" stroke-width="2.5"/>
    <ellipse cx="${x-20}" cy="${y+129}" rx="36" ry="9" fill="#b58a63"/>
    <g class="${p.dead?"":"plantSway"}" style="animation-delay:-${(noise(spotOf(a)+31)*6).toFixed(2)}s">${art}</g>${creature}
    <g transform="rotate(${[-3,2,0,3,-2][spotOf(a)%5]} ${x} ${y+165})">
    <path d="M${x-30} ${y+171} v21 M${x+30} ${y+171} v21" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <rect x="${x-72}" y="${y+149}" width="144" height="31" rx="7" fill="#f7e6bd" stroke="${INK}" stroke-width="2.5"/>
    <text x="${x}" y="${y+170}" text-anchor="middle" font-size="17" font-weight="800" fill="#6b4b30" translate="no">${escapeHTML(shorten(a.name))}</text></g>
    ${spotOf(a)%2?stone(x-87,y+155,9)+tuft(x+90,y+160):tuft(x-90,y+160)+daisy(x+88,y+158,"#fff8e8")}
    ${p.wilting||p.dead?`<circle cx="${x+78}" cy="${y+52}" r="15" fill="#fff6dc" stroke="${INK}" stroke-width="2.5"/><text x="${x+78}" y="${y+59}" text-anchor="middle" font-size="20" font-weight="800" fill="#b5684f">!</text>`:""}
  </g></g>`;
}
function gardenScene(light) {
  const list=data.activities, n=list.length;
  const plots=list.map(a=>({a,place:spotOf(a)})).concat(offshoots());
  const far=Math.max(0,...plots.map(p=>spotXY(p.place).x));
  const W=Math.max(1500,far+280), H=WORLD_H, uid_="sky"+Math.random().toString(36).slice(2,7);
  let svg=`<defs><linearGradient id="${uid_}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light.sky[0]}"/><stop offset="1" stop-color="${light.sky[1]}"/></linearGradient></defs>
    <rect width="${W}" height="230" fill="url(#${uid_})"/>`;
  if(light.sun) svg+=`<circle cx="${light.sun[0]}" cy="${light.sun[1]}" r="54" fill="${light.sun[2]}" opacity=".35"/><circle cx="${light.sun[0]}" cy="${light.sun[1]}" r="34" fill="${light.sun[2]}"/>`;
  if(light.id!=="notte") for(let x=480,i=0;x<W;x+=470,i++) svg+=`<g fill="#fff" opacity=".85" class="cloud"><ellipse cx="${x}" cy="${62+i%3*24}" rx="52" ry="18"/><circle cx="${x-14}" cy="${50+i%3*24}" r="21"/><circle cx="${x+20}" cy="${54+i%3*24}" r="15"/></g>`;
  let hills=`M0 190`;
  for(let x=0,i=0;x<W;x+=260,i++) hills+=` Q${x+130} ${112+noise(i)*50} ${x+260} 190`;
  svg+=`<path d="${hills} V240 H0Z" fill="${light.hill}"/><rect y="188" width="${W}" height="${H-188}" fill="#a9c978"/>`;
  // prato: chiazze, erbetta e fiorellini sparsi
  for(let i=0;i<Math.round(W/9);i++) {
    const x=noise(i+1)*W, y=215+noise(i+501)*(H-225);
    svg+= i%5===0 ? `<ellipse cx="${x}" cy="${y}" rx="${26+noise(i)*30}" ry="${11+noise(i)*10}" fill="#b7d488" opacity=".65"/>`
      : windy(i%7===0 ? daisy(x,y,["#fff8e8","#f6c1d0","#cdb9ee"][i%3]) : tuft(x,y),x,i);
  }
  svg+=fence(10,176,Math.floor((W-20)/24)+1);
  for(let x=95,i=0;x<W;x+=790,i++) {
    svg+=bushyTree(x+(i?noise(i)*80:0),185);
    if(x+410<W) svg+=lamp(x+395,232);
    if(x+590<W) svg+= i%2 ? basket(x+590,252) : pond(x+590,256)+mushroom(x+668,262)+mushroom(x+692,278);
  }
  for(let i=0;i<Math.round(W/190);i++) svg+= i%3 ? stone(noise(i+90)*W,670+noise(i+7)*35,9+noise(i)*8) : mushroom(noise(i+40)*W,668+noise(i+3)*20);

  svg+=plots.slice().sort((a,b)=>spotXY(a.place).y-spotXY(b.place).y).map(plotSVG).join("");
  if(!n) svg+=`<rect x="205" y="400" width="330" height="60" rx="14" fill="#f7e6bd" stroke="${INK}" stroke-width="3"/><text x="370" y="437" text-anchor="middle" font-size="20" font-weight="800" fill="#6b4b30">Pianta il tuo primo seme</text>`;

  // folate di vento, petali che volano, lucine e cerchi nell'acqua
  for(let i=0;i<Math.round(W/520);i++) svg+=`<path class="gust" style="animation-delay:${(i*2.3-9).toFixed(1)}s" d="M${i*520+60} ${268+noise(i+3)*330} q40 -16 80 0 t80 -4 q18 -4 10 -16 q-12 -6 -14 6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" pointer-events="none"/>`;
  for(let i=0;i<Math.round(W/170);i++) svg+=`<ellipse class="petal" style="animation-delay:-${(noise(i+71)*14).toFixed(1)}s" cx="${noise(i+13)*W}" cy="${180+noise(i+29)*250}" rx="6" ry="3.4" fill="${["#f6c1d0","#fff3dc","#c9e19a","#f8d77a"][i%4]}" pointer-events="none"/>`;
  if(light.id!=="notte") for(let i=0;i<Math.round(W/150);i++) svg+=`<path class="mote" style="animation-delay:-${(noise(i+101)*7).toFixed(1)}s" transform="translate(${noise(i+53)*W} ${235+noise(i+89)*430})" d="M0 -7 Q1 -1 7 0 Q1 1 0 7 Q-1 1 -7 0 Q-1 -1 0 -7Z" fill="#fffbe0" pointer-events="none"/>`;
  for(let x=95+590;x<W;x+=1580) svg+=[0,1.6].map(d=>`<ellipse class="ripple" style="animation-delay:${d}s" cx="${x-14}" cy="262" rx="22" ry="9" fill="none" stroke="#fff" stroke-width="2" pointer-events="none"/>`).join("");

  if(light.veil) svg+=`<rect width="${W}" height="${H}" fill="${light.veil}" opacity="${light.alpha}" pointer-events="none"/>`;
  if(light.id==="notte") {
    for(let i=0;i<Math.round(W/28);i++) svg+=`<circle class="${i%4?"":"twinkle"}" cx="${noise(i+11)*W}" cy="${8+noise(i+222)*135}" r="${1+noise(i)*1.6}" fill="#fff8d8" pointer-events="none"/>`;
    svg+=`<g pointer-events="none"><circle cx="330" cy="68" r="46" fill="#fff6c8" opacity=".16"/><path d="M345 38 a32 32 0 1 0 22 52 a27 27 0 0 1 -22 -52z" fill="#fff2bd"/></g>`;
    for(let x=95+395;x<W;x+=790) svg+=`<g pointer-events="none"><circle cx="${x}" cy="236" r="70" fill="#ffd968" opacity=".18"/><circle cx="${x}" cy="236" r="38" fill="#ffe28a" opacity=".3"/><rect x="${x-9}" y="224" width="18" height="24" rx="6" fill="#ffeda6"/></g>`;
    for(let i=0;i<Math.round(W/110);i++) svg+=`<circle class="firefly" style="animation-delay:-${(noise(i)*6).toFixed(1)}s" cx="${noise(i+61)*W}" cy="${240+noise(i+17)*420}" r="3.2" fill="#fff59a" pointer-events="none"/>`;
  }
  return {W,H,sky:uid_,svg:`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Il tuo giardino con ${n} piante">${svg}</svg>`};
}
let gardenZoom=1, gardenPlot=null, gardenLight="";
function renderGarden() {
  const light=lightNow(), scene=gardenScene(light);
  gardenLight=light.id;
  ["gardenMini","gardenBig"].forEach(id=>{
    const box=el(id), keep=box.parentElement.scrollLeft;
    box.innerHTML=scene.svg.replaceAll(scene.sky,scene.sky+id);
    box.style.aspectRatio=`${scene.W} / ${scene.H}`;
    box.parentElement.scrollLeft=keep;
  });
  el("gardenBig").style.height=`${gardenZoom*100}%`;
  el("gardenBig").querySelectorAll(".plot").forEach(g=>g.onclick=()=>{ gardenPlot=g.dataset.id; playSound("pop"); renderPlotInfo(); hop(g); });
  el("gardenBig").onclick=e=>{ if(!e.target.closest(".plot")) sparkle(e.clientX,e.clientY); };
  el("gardenTime").textContent=light.label;
  renderPlotInfo(); focusPlots();
}
// la pianta al centro della finestra si ingrandisce un pochino mentre scorri
function focusPlots() {
  ["gardenMini","gardenBig"].forEach(id=>{
    const box=el(id), view_=box.parentElement;
    if(!view_.clientWidth || !box.offsetWidth) return;
    const scale=box.offsetWidth/box.querySelector("svg").viewBox.baseVal.width;
    const centre=(view_.scrollLeft+view_.clientWidth/2)/scale;
    let best=null, distance=170;
    box.querySelectorAll(".plot").forEach(g=>{
      const d=Math.abs(Number(g.dataset.x)-centre);
      if(d<distance) { distance=d; best=g; }
    });
    box.querySelectorAll(".plot").forEach(g=>g.classList.toggle("near",g===best));
  });
}
function dragScroll(view_,onTap) {   // col mouse si trascina; col dito scorre da solo
  let start=null, moved=false;
  view_.addEventListener("pointerdown",e=>{
    moved=false;
    if(e.pointerType==="mouse") start={x:e.clientX,y:e.clientY,left:view_.scrollLeft,top:view_.scrollTop};
  });
  window.addEventListener("pointermove",e=>{
    if(!start) return;
    if(Math.abs(e.clientX-start.x)+Math.abs(e.clientY-start.y)>6) moved=true;
    view_.scrollLeft=start.left-(e.clientX-start.x); view_.scrollTop=start.top-(e.clientY-start.y);
  });
  window.addEventListener("pointerup",()=>start=null);
  view_.addEventListener("click",e=>{ if(moved) e.stopPropagation(); else if(onTap) onTap(e); moved=false; },true);
  let waiting=false;
  view_.addEventListener("scroll",()=>{
    if(waiting) return; waiting=true;
    requestAnimationFrame(()=>{ waiting=false; focusPlots(); });
  },{passive:true});
}
function flyButterfly() {
  if(matchMedia("(prefers-reduced-motion:reduce)").matches || document.hidden || gardenLight==="notte") return false;
  const stage=el("gardenDialog").open ? el("bigStage") : el("statsView").classList.contains("active") ? el("miniStage") : null;
  if(!stage) return false;
  const wings=[["#f6a5c0","#ffd3a0"],["#a9c8f5","#d7c1f2"],["#ffd66b","#ff9f6e"],["#bfe3a0","#fff0a6"]][Math.floor(Math.random()*4)];
  const bug=document.createElement("div");
  bug.className="butterfly"+(Math.random()<.5?" back":"");
  bug.style.top=`${12+Math.random()*50}%`;
  bug.innerHTML=`<svg viewBox="0 0 40 32"><g class="wing left"><path d="M20 15 C10 -2 0 3 4 13 C6 18 14 18 20 17 C10 18 6 28 13 29 C18 29 20 22 20 18z" fill="${wings[0]}" stroke="#7a5a3c" stroke-width="1.4"/><circle cx="10" cy="11" r="2.4" fill="${wings[1]}"/></g>
    <g class="wing right"><path d="M20 15 C30 -2 40 3 36 13 C34 18 26 18 20 17 C30 18 34 28 27 29 C22 29 20 22 20 18z" fill="${wings[0]}" stroke="#7a5a3c" stroke-width="1.4"/><circle cx="30" cy="11" r="2.4" fill="${wings[1]}"/></g>
    <path d="M20 10 v16 M20 11 q-2 -6 -6 -7 M20 11 q2 -6 6 -7" stroke="#6b4b30" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`;
  stage.appendChild(bug);
  setTimeout(()=>bug.remove(),9200);
  return true;
}
// toccando una pianta la creaturina saltella e manda un cuoricino
function hop(plot,heart=true) {
  const pet=plot.querySelector(".pet");
  if(!pet) return;
  pet.classList.remove("hop"); void pet.getBoundingClientRect(); pet.classList.add("hop");
  setTimeout(()=>pet.classList.remove("hop"),900);
  if(heart) { const r=pet.getBoundingClientRect(); floatUp(r.left+r.width/2,r.top+8,`<path d="M12 21 C2 14 1 8 5 5 C8 3 11 4 12 7 C13 4 16 3 19 5 C23 8 22 14 12 21Z" fill="#f48f8f" stroke="#a65d5d" stroke-width="1.4"/>`,"loveUp"); }
}
function floatUp(x,y,shape,cls) {
  const bit=document.createElement("div");
  bit.className="floatBit "+cls; bit.style.left=x+"px"; bit.style.top=y+"px";
  bit.innerHTML=`<svg viewBox="0 0 24 24">${shape}</svg>`;
  el("gardenDialog").appendChild(bit);
  setTimeout(()=>bit.remove(),1300);
}
function sparkle(x,y) {   // toccando il prato compaiono lucine
  [[0,0],[-22,-10],[20,-16],[6,18]].forEach(([dx,dy],i)=>setTimeout(()=>floatUp(x+dx,y+dy,
    `<path d="M12 2 Q13 11 22 12 Q13 13 12 22 Q11 13 2 12 Q11 11 12 2Z" fill="#fff4a8" stroke="#d9a93a" stroke-width="1"/>`,"shine"),i*70));
}
const calm=()=>matchMedia("(prefers-reduced-motion:reduce)").matches;
const openStage=()=>el("gardenDialog").open ? el("bigStage") : el("statsView").classList.contains("active") ? el("miniStage") : null;
function addVisitor(cls,html,top,life) {
  const stage=openStage();
  if(calm() || document.hidden || !stage) return false;
  const guest=document.createElement("div");
  guest.className=cls+(Math.random()<.5?" back":"");
  if(top!==null) guest.style.top=top+"%";
  guest.innerHTML=html; stage.appendChild(guest);
  setTimeout(()=>guest.remove(),life);
  return true;
}
function flyButterfly() {
  if(gardenLight==="notte") return false;
  const wings=[["#f6a5c0","#ffd3a0"],["#a9c8f5","#d7c1f2"],["#ffd66b","#ff9f6e"],["#bfe3a0","#fff0a6"]][Math.floor(Math.random()*4)];
  return addVisitor("butterfly",`<svg viewBox="0 0 40 32"><g class="wing left"><path d="M20 15 C10 -2 0 3 4 13 C6 18 14 18 20 17 C10 18 6 28 13 29 C18 29 20 22 20 18z" fill="${wings[0]}" stroke="#7a5a3c" stroke-width="1.4"/><circle cx="10" cy="11" r="2.4" fill="${wings[1]}"/></g>
    <g class="wing right"><path d="M20 15 C30 -2 40 3 36 13 C34 18 26 18 20 17 C30 18 34 28 27 29 C22 29 20 22 20 18z" fill="${wings[0]}" stroke="#7a5a3c" stroke-width="1.4"/><circle cx="30" cy="11" r="2.4" fill="${wings[1]}"/></g>
    <path d="M20 10 v16 M20 11 q-2 -6 -6 -7 M20 11 q2 -6 6 -7" stroke="#6b4b30" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`,12+Math.random()*50,9200);
}
// gli altri ospiti del giardino (disegnati rivolti verso destra)
const GUESTS={
  bird:()=>addVisitor("guest bird",`<svg viewBox="0 0 44 32"><path d="M8 18 L0 12 L2 22Z" fill="#6f93c4"/><ellipse cx="21" cy="19" rx="15" ry="10" fill="#8fb0dd" stroke="#6b4b30" stroke-width="1.5"/><circle cx="32" cy="13" r="8" fill="#8fb0dd" stroke="#6b4b30" stroke-width="1.5"/><circle cx="34" cy="11.5" r="1.5" fill="#3d2c1f"/><path d="M39 13 l5 2 -5 3z" fill="#f2a649"/><path class="flapBird" d="M14 17 q8 -15 17 -1 q-8 7 -17 1z" fill="#c7d9f1" stroke="#6b4b30" stroke-width="1.5"/></svg>`,6+Math.random()*14,8200),
  bee:()=>addVisitor("guest bee",`<svg viewBox="0 0 34 28"><ellipse class="buzz" cx="13" cy="8" rx="6" ry="8" fill="#eef8ff" stroke="#7a8c99" stroke-width="1"/><ellipse class="buzz" cx="21" cy="8" rx="5" ry="7" fill="#eef8ff" stroke="#7a8c99" stroke-width="1"/><ellipse cx="17" cy="18" rx="12" ry="8.5" fill="#ffd44d" stroke="#6b4b30" stroke-width="1.5"/><path d="M13 10.5 v15 M19 10 v16" stroke="#6b4b30" stroke-width="3.2"/><circle cx="25" cy="16" r="1.6" fill="#3d2c1f"/></svg>`,38+Math.random()*30,10200),
  ladybug:()=>addVisitor("guest ladybug",`<svg viewBox="0 0 34 24"><circle cx="26" cy="14" r="6" fill="#4a362a"/><path d="M3 18 q0 -15 13 -15 q13 0 13 15z" fill="#e8604f" stroke="#6b4b30" stroke-width="1.5"/><circle cx="10" cy="11" r="2.4" fill="#4a362a"/><circle cx="19" cy="8" r="2.4" fill="#4a362a"/><circle cx="20" cy="15" r="2" fill="#4a362a"/><path d="M8 19 v3 M17 19 v3 M25 19 v3" stroke="#4a362a" stroke-width="2" stroke-linecap="round"/></svg>`,84+Math.random()*7,16200),
  leaf:()=>addVisitor("guest leaf",`<svg viewBox="0 0 30 20"><path d="M2 14 Q10 -2 28 5 Q20 22 2 14Z" fill="#b7d172" stroke="#6f8a3d" stroke-width="1.5"/><path d="M2 14 Q14 10 24 7" stroke="#6f8a3d" stroke-width="1.2" fill="none"/></svg>`,0,7200),
  star:()=>addVisitor("shootingStar","",4+Math.random()*12,1800)
};
function gardenVisitor() {   // ogni volta qualcosa di diverso, secondo l'ora
  const night=gardenLight==="notte";
  const list=night ? ["star","star","leaf"] : ["butterfly","butterfly","bird","bee","ladybug","leaf"];
  const kind=list[Math.floor(Math.random()*list.length)];
  return kind==="butterfly" ? flyButterfly() : GUESTS[kind]();
}
function petPlays() {   // ogni tanto una creaturina in vista fa un saltello
  const stage=openStage();
  if(!stage || calm() || document.hidden) return;
  const view_=stage.querySelector(".gardenSquare, .gardenScroll").getBoundingClientRect();
  const visible=[...stage.querySelectorAll(".plot")].filter(g=>{ const r=g.getBoundingClientRect(); return r.right>view_.left+20 && r.left<view_.right-20; });
  if(visible.length) hop(visible[Math.floor(Math.random()*visible.length)],false);
}
setInterval(petPlays,4200);
let butterflyTimer, firstGuest=false;
function scheduleButterfly(delay) {
  clearTimeout(butterflyTimer);
  firstGuest=delay!==undefined;   // appena entri passa subito una farfalla
  butterflyTimer=setTimeout(()=>{
    if(firstGuest && gardenLight!=="notte") flyButterfly(); else gardenVisitor();
    firstGuest=false; scheduleNext();
  },delay ?? 4000);
}
function scheduleNext() {
  clearTimeout(butterflyTimer);
  butterflyTimer=setTimeout(()=>{ gardenVisitor(); scheduleNext(); },5000+Math.random()*7000);
}
function renderPlotInfo() {
  const a=activityById(gardenPlot), box=el("plotInfo");
  if(!a) { box.innerHTML=`<p class="small">Scorri il prato e tocca una pianta per vedere come sta.</p>`; return; }
  const p=plantOf(a);
  box.innerHTML=`<div class="plotCard"><div class="plotArt">${plantSVG(p,a)}</div><div><b translate="no">${escapeHTML(a.name)}</b>
    <div>${SPECIES[speciesOf(a)]} · ${p.label}${p.wilting?" · sta appassendo":""}</div>
    <div class="small">Annaffiature: ${p.done} · Rinvii di fila: ${p.delays}${!p.dead && p.toNext?` · Prossima crescita tra ${p.toNext}`:""}</div>
    <button class="primary plantLink" onclick="openPlant(gardenPlot)">Scopri la pianta</button>
    ${p.dead?`<button class="secondary" onclick="replant(gardenPlot)">Pianta un nuovo seme</button>`:""}</div></div>`;
}
function zoomGarden(step) {
  const view_=el("gardenBig").parentElement, old=gardenZoom;
  gardenZoom=Math.min(2.6,Math.max(1,gardenZoom+step));
  const k=gardenZoom/old, cx=view_.scrollLeft+view_.clientWidth/2, cy=view_.scrollTop+view_.clientHeight/2;
  el("gardenBig").style.height=`${gardenZoom*100}%`;
  view_.scrollLeft=cx*k-view_.clientWidth/2; view_.scrollTop=cy*k-view_.clientHeight/2;
  focusPlots();
}
function openGarden(plotId=null) {
  const mini=el("gardenMini").parentElement;
  const where=mini.scrollWidth ? (mini.scrollLeft+mini.clientWidth/2)/mini.scrollWidth : 0;
  gardenZoom=1; gardenPlot=plotId; playSound("tap"); el("gardenDialog").showModal(); renderGarden();
  const big=el("gardenBig").parentElement;
  big.scrollTop=0; big.scrollLeft=where*big.scrollWidth-big.clientWidth/2;
  focusPlots(); scheduleButterfly(2500);
}
function replant(id) {
  data.garden[id]=Date.now(); saveData(); playSound("save"); renderAll();
}
let wateringTimer;
function showWatering(a) {
  const p=plantOf(a), box=el("watering");
  if(p.dead) return;
  box.innerHTML=`<div class="wateringScene">
      <div class="waterer">${iconHTML(a)}</div>
      <svg class="can" viewBox="0 0 70 50" aria-hidden="true"><path d="M8 18h30v24H8z M38 24l24-12 4 6-28 18z" fill="#8fb3c4"/><path d="M12 18c0-14 22-14 22 0" fill="none" stroke="#6b93a6" stroke-width="4"/></svg>
      <span class="drop"></span><span class="drop"></span><span class="drop"></span>
      <div class="wateredPlant">${plantSVG(p,a)}</div></div>
    <b>${escapeHTML(a.name)}: un po' d'acqua per la tua pianta!</b>
    <div class="small">${p.label}</div>`;
  box.hidden=false;
  playSound("water");
  clearTimeout(wateringTimer);
  wateringTimer=setTimeout(()=>box.hidden=true,3500);
}

/* --------------------------------------------------
   SOSPENDI E ARCHIVIA
   chiave: "a:id" per le attività, "f:nome" per un impegno con tutti i suoi orari
-------------------------------------------------- */
function itemsOf(ref) {
  const id=ref.slice(2);
  return ref[0]==="a" ? data.activities.filter(a=>a.id===id) : data.fixed.filter(f=>nameKey(f.name)===id);
}
const kindLabel=k=>lang()==="en"?(k==="Impegno"?"Commitment":"Activity"):k;
const currentPause=item=>(item.pauses||[]).find(p=>!p.to || p.to>=dateKey(new Date()));
const shortDay=key=>parseDate(key).toLocaleDateString(locale(),{day:"numeric",month:"short"});
function pauseBadge(item) {
  const p=currentPause(item);
  if(!p) return "";
  const text=p.from>dateKey(new Date()) ? `Pausa dal ${shortDay(p.from)}${p.to?` al ${shortDay(p.to)}`:""}`
    : p.to ? `In pausa fino al ${shortDay(p.to)}` : "In pausa";
  return `<span class="pauseBadge">${text}</span>`;
}
function pausable() {   // tutto quello che si può sospendere
  const names=new Map();
  data.fixed.filter(f=>!f.archived).forEach(f=>names.set(nameKey(f.name),f.name));
  return [...names].map(([k,name])=>({ref:"f:"+k,name,kind:"Impegno"}))
    .concat(data.activities.filter(a=>!a.archived).map(a=>({ref:"a:"+a.id,name:a.name,kind:"Attività"})));
}
function openPause(ref="") {
  const list=pausable();
  if(!list.length) { alert("Non c'è ancora niente da sospendere 🌱"); return; }
  const today=dateKey(new Date());
  el("pauseFrom").value=today; el("pauseFrom").min=today; el("pauseTo").value="";
  el("pauseList").innerHTML=list.map(x=>`<label class="pickRow"><input type="checkbox" value="${escapeHTML(x.ref)}" ${x.ref===ref?"checked":""}>
    <span><b translate="no">${escapeHTML(x.name)}</b> <span class="small" translate="no">${kindLabel(x.kind)}</span></span></label>`).join("");
  el("pauseDialog").showModal(); playSound("tap");
}
function pauseAll() { document.querySelectorAll("#pauseList input").forEach(c=>c.checked=true); }
function savePause() {
  const today=dateKey(new Date()), from=el("pauseFrom").value||today, to=el("pauseTo").value;
  const refs=[...document.querySelectorAll("#pauseList input:checked")].map(c=>c.value);
  if(!refs.length) { alert("Scegli almeno una cosa da sospendere."); return; }
  if(from<today) { alert("La pausa può iniziare da oggi in poi."); return; }
  if(to && to<from) { alert("La data di fine deve venire dopo quella di inizio."); return; }
  rememberHistory();
  refs.forEach(ref=>{
    itemsOf(ref).forEach(item=>{ item.pauses=(item.pauses||[]).filter(p=>p.to && p.to<today).concat({from,to}); });
    if(ref[0]==="a") dropPendingBetween(ref.slice(2),from,to);
  });
  el("pauseDialog").close(); fixedChanged(); playSound("save");
}
function dropPendingBetween(activityId,from,to) {
  new Set([...Object.keys(data.plan),...Object.keys(data.logs)]).forEach(k=>{
    if(k<from || (to && k>to)) return;
    const removed=new Set(mergePlanAndLogs(k).filter(x=>x.activityId===activityId && x.status==="pending").map(x=>x.id));
    if(data.plan[k]) data.plan[k]=data.plan[k].filter(x=>!removed.has(x.id));
    if(data.logs[k]) data.logs[k]=data.logs[k].filter(x=>!removed.has(x.id));
  });
}
function endPause(item) {   // i giorni di pausa già passati restano nella storia
  const today=dateKey(new Date()), yesterday=dateKey(addDays(new Date(),-1));
  item.pauses=(item.pauses||[]).map(p=>(!p.to || p.to>=today) ? {from:p.from,to:yesterday} : p).filter(p=>p.from<=p.to);
}
function resumeItem(ref) {
  rememberHistory(); itemsOf(ref).forEach(endPause); fixedChanged(); playSound("save");
}
function archiveItem(ref) {
  if(!confirm("La metto in archivio? Non entrerà più nel programma, ma potrai ripristinarla.")) return;
  rememberHistory();
  const today=dateKey(new Date());
  itemsOf(ref).forEach(item=>{ item.archived=true; item.archivedFrom=today; });
  if(ref[0]==="a") { dropPendingBetween(ref.slice(2),today,""); if(editingId===ref.slice(2)) closeActivityForm(); }
  else closeFixedForm();
  fixedChanged(); playSound("pop");
}
function restoreItem(ref) {
  rememberHistory();
  itemsOf(ref).forEach(item=>{ delete item.archived; delete item.archivedFrom; endPause(item); });
  fixedChanged(); playSound("save");
}
function renderArchive() {
  const groups=new Map();
  data.fixed.filter(f=>f.archived).forEach(f=>groups.set(nameKey(f.name),f.name));
  const list=[...groups].map(([k,name])=>({ref:"f:"+k,name,kind:"Impegno"}))
    .concat(data.activities.filter(a=>a.archived).map(a=>({ref:"a:"+a.id,name:a.name,kind:"Attività",id:a.id})));
  el("archiveCard").style.display=list.length?"block":"none";
  el("archiveCount").textContent=list.length?`(${list.length})`:"";
  const box=el("archiveList");
  box.innerHTML=list.map(x=>`<div class="listItem"><div><b translate="no">${escapeHTML(x.name)}</b><div class="small" translate="no">${kindLabel(x.kind)}</div></div>
    <div class="rowButtons"><button class="secondary" data-do="restore">Ripristina</button><button class="danger" aria-label="Elimina" data-do="remove">×</button></div></div>`).join("");
  box.querySelectorAll(".listItem").forEach((row,i)=>{
    const x=list[i];
    row.querySelector('[data-do=restore]').onclick=()=>restoreItem(x.ref);
    row.querySelector('[data-do=remove]').onclick=()=>{
      if(x.id) { deleteActivity(x.id); return; }
      if(!confirm("Vuoi eliminare definitivamente questo impegno?")) return;
      rememberHistory(); data.fixed=data.fixed.filter(f=>!(f.archived && nameKey(f.name)===x.ref.slice(2))); fixedChanged();
    };
  });
}

/* --------------------------------------------------
   ATTIVITÀ INSIEME: trascinate una sull'altra, il tempo si conta una volta
-------------------------------------------------- */
function dayItems(key,tasks=mergePlanAndLogs(key).filter(x=>x.status!=="skipped"),extras=activeExtras(key)) {
  return fixedFor(parseDate(key)).map(f=>({ref:"f:"+f.id,name:f.name,min:toMin(f.end)-toMin(f.start),travel:travelOf(f)}))
    .concat(tasks.map(t=>({ref:"a:"+t.id,name:view(t).name,min:minutesOf(t),travel:travelOf(t)})))
    .concat(extras.map(x=>({ref:"e:"+x.id,name:x.name,min:x.duration||0,travel:travelOf(x)})));
}
function groupsOn(key,items=dayItems(key)) {
  const known=new Set(items.map(i=>i.ref));
  return (data.together?.[key]||[]).map(g=>g.filter(r=>known.has(r))).filter(g=>g.length>1);
}
const isGrouped=(key,ref)=>(data.together?.[key]||[]).some(g=>g.length>1 && g.includes(ref));
// chi non va contato: in ogni gruppo vale solo la durata (e il viaggio) più lunga
function sharedOn(key,items) {
  const noTime=new Set(), noTravel=new Set();
  if(!data.together?.[key]) return {noTime,noTravel};
  const by=new Map(items.map(i=>[i.ref,i]));
  groupsOn(key,items).forEach(group=>{
    const list=group.map(r=>by.get(r));
    const longest=list.reduce((a,b)=>b.min>a.min?b:a), farthest=list.reduce((a,b)=>b.travel>a.travel?b:a);
    list.forEach(i=>{ if(i!==longest) noTime.add(i.ref); if(i!==farthest) noTravel.add(i.ref); });
  });
  return {noTime,noTravel};
}
function joinTogether(key,source,target) {
  if(source===target) return;
  let groups=(data.together[key]||[]).map(g=>[...g]);
  if(groups.some(g=>g.includes(source) && g.includes(target))) return;
  groups=groups.map(g=>g.filter(r=>r!==source));
  const home=groups.find(g=>g.includes(target));
  if(home) home.push(source); else groups.push([target,source]);
  data.together[key]=groups.filter(g=>g.length>1);
  togetherChanged(key); playSound("done");
}
function leaveTogether(key,ref) {
  data.together[key]=(data.together[key]||[]).map(g=>g.filter(r=>r!==ref)).filter(g=>g.length>1);
  if(!data.together[key].length) delete data.together[key];
  togetherChanged(key); playSound("pop");
}
function togetherChanged(key) {
  saveData();
  if(key>dateKey(new Date())) showPlanMessage(buildPlan(true));
  renderAll();
}
function stackDay(key,rows) {   // aggiunge le maniglie e raccoglie nello stesso riquadro quello che si fa insieme
  const items=dayItems(key), known=new Set(items.map(i=>i.ref)), groups=groupsOn(key,items);
  const wrap=(row,inside)=>{
    if(!known.has(row.ref) || items.length<2) return row.html;
    return `<div class="stackItem" data-day="${key}" data-ref="${escapeHTML(row.ref)}">
      <button class="dragHandle" aria-label="Fai insieme a un'altra attività"><b aria-hidden="true">⠿</b>insieme</button>${row.html}
      ${inside?`<button class="secondary leaveButton" onclick="leaveTogether('${key}','${escapeHTML(row.ref)}')">Separa</button>`:""}</div>`;
  };
  const done=new Set(), out=[];
  rows.forEach(row=>{
    if(done.has(row.ref)) return;
    const group=groups.find(g=>g.includes(row.ref));
    if(!group) { out.push({...row,html:wrap(row,false)}); return; }
    const members=rows.filter(r=>group.includes(r.ref));
    members.forEach(m=>done.add(m.ref));
    const longest=Math.max(...items.filter(i=>group.includes(i.ref)).map(i=>i.min));
    out.push({...row,extra:members.every(m=>m.extra),html:`<div class="togetherBox" data-day="${key}" data-ref="${escapeHTML(group[0])}">
      <div class="togetherHead">Fatte insieme${longest?` · contano ${hours(longest)}`:""}</div>${members.map(m=>wrap(m,true)).join("")}</div>`});
  });
  return out;
}
function openTogether(key,ref) {
  const items=dayItems(key), me=items.find(i=>i.ref===ref);
  if(!me) return;
  const mine=groupsOn(key,items).find(g=>g.includes(ref))||[ref];
  const others=items.filter(i=>!mine.includes(i.ref));
  el("togetherName").textContent="Scegli con che cosa la fai nello stesso momento:";
  el("togetherList").innerHTML=`<p><b translate="no">${escapeHTML(me.name)}</b></p>`+(others.map(i=>
    `<button class="secondary wide"><span translate="no">${escapeHTML(i.name)}</span>${i.min?` · ${hours(i.min)}`:""}</button>`).join("")
    || `<p class="small">Non c'è nient'altro da unire in questo giorno.</p>`);
  el("togetherList").querySelectorAll("button").forEach((b,n)=>b.onclick=()=>{ el("togetherDialog").close(); joinTogether(key,ref,others[n].ref); });
  el("togetherDialog").showModal(); playSound("tap");
}
let drag=null, dragEndedAt=0;
function dropTargetAt(x,y) {
  const node=document.elementFromPoint(x,y)?.closest(".stackItem, .togetherBox");
  if(!node || !drag || node.dataset.day!==drag.day || node.dataset.ref===drag.ref || node===drag.source) return null;
  return node.parentElement.closest(".togetherBox") || node;
}
function dragMove(x,y) {
  drag.ghost.style.left=x+"px"; drag.ghost.style.top=y+"px";
  document.querySelectorAll(".dropHere").forEach(n=>n.classList.remove("dropHere"));
  dropTargetAt(x,y)?.classList.add("dropHere");
}
function dragStop() {
  if(!drag) return;
  clearInterval(drag.scroller); drag.ghost?.remove(); drag.source.classList.remove("dragging");
  document.querySelectorAll(".dropHere").forEach(n=>n.classList.remove("dropHere"));
  drag=null;
}
document.addEventListener("pointerdown",e=>{
  const handle=e.target.closest?.(".dragHandle");
  if(!handle || !e.isPrimary || e.button>0) return;
  const source=handle.parentElement;
  drag={source,ref:source.dataset.ref,day:source.dataset.day,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,ghost:null};
  try { handle.setPointerCapture(e.pointerId); } catch(err) {}
});
document.addEventListener("pointermove",e=>{
  if(!drag) return;
  drag.px=e.clientX; drag.py=e.clientY;
  if(!drag.ghost) {
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8) return;
    const ghost=document.createElement("div"); ghost.className="dragGhost";
    ghost.textContent=dayItems(drag.day).find(i=>i.ref===drag.ref)?.name||"";
    document.body.appendChild(ghost); drag.ghost=ghost; drag.source.classList.add("dragging");
    drag.scroller=setInterval(()=>{   // vicino ai bordi la pagina scorre
      const step=drag.py<80?-12:drag.py>innerHeight-80?12:0;
      if(step) { window.scrollBy({top:step,behavior:"instant"}); dragMove(drag.px,drag.py); }
    },30);
  }
  dragMove(e.clientX,e.clientY);
});
document.addEventListener("pointerup",e=>{
  if(!drag) return;
  if(drag.ghost) {
    const target=dropTargetAt(e.clientX,e.clientY), {day,ref}=drag;
    dragEndedAt=Date.now(); dragStop();
    if(target) joinTogether(day,ref,target.dataset.ref);
  } else dragStop();
});
document.addEventListener("pointercancel",dragStop);
document.addEventListener("click",e=>{   // un tocco (o la tastiera) apre l'elenco tra cui scegliere
  const handle=e.target.closest?.(".dragHandle");
  if(handle && Date.now()-dragEndedAt>400) openTogether(handle.parentElement.dataset.day,handle.parentElement.dataset.ref);
});

/* --------------------------------------------------
   COSE DA FARE IN FUTURO
-------------------------------------------------- */
let editingTodo=null;
const todoById=id=>data.todos.find(t=>t.id===id);
const todosOn=key=>data.todos.filter(t=>t.date===key);
const REMIND={0:"Al momento",60:"Un'ora prima",1440:"Il giorno prima"};
function remindAt(t) {   // senza ora, l'avviso arriva alle 9 del mattino
  if(!t.date || t.remind===null || t.remind===undefined) return null;
  const d=parseDate(t.date), [h,m]=(t.time||"09:00").split(":").map(Number);
  d.setHours(h,m,0,0);
  if(Number(t.remind)===1440) d.setDate(d.getDate()-1); else d.setMinutes(d.getMinutes()-Number(t.remind));
  return d;
}
function openTodo(id=null,date="") {
  const t=id?todoById(id):null;
  editingTodo=t?id:null;
  el("todoDialogTitle").textContent=t?"Modifica":"Cosa da fare";
  el("todoTitle").value=t?.title||""; el("todoNote").value=t?.note||"";
  el("todoDate").value=t?t.date||"":date; el("todoTime").value=t?.time||"";
  el("todoRemind").value=t && t.remind!==null && t.remind!==undefined ? String(t.remind) : "";
  syncRemind(); el("todoDialog").showModal(); playSound("tap");
}
function syncRemind() {
  const dated=!!el("todoDate").value;
  el("todoRemind").disabled=!dated; if(!dated) el("todoRemind").value="";
  el("remindHint").textContent=dated
    ? "L'avviso nell'app arriva mentre l'app è aperta. Per riceverlo anche quando è chiusa, dopo il salvataggio usa “Nel calendario del telefono”."
    : "Per avere un avviso scegli prima una data.";
}
function saveTodo() {
  const title=el("todoTitle").value.trim();
  if(!title) { alert("Scrivi che cosa devi fare 🌱"); return; }
  const old=editingTodo && todoById(editingTodo);
  const entry={id:old?.id||uid(),title,note:el("todoNote").value.trim(),date:el("todoDate").value,time:el("todoTime").value,
    remind:el("todoRemind").value===""?null:Number(el("todoRemind").value),done:old?.done||false,notified:""};
  const when=remindAt(entry);
  if(when && when<=new Date() && !confirm("L'orario dell'avviso è già passato, quindi non suonerà. Salvo lo stesso?")) return;
  if(when && when<=new Date()) entry.notified=String(when.getTime());
  else if(old?.notified && when && old.notified===String(when.getTime())) entry.notified=old.notified;
  if(old) Object.assign(old,entry); else data.todos.push(entry);
  el("todoDialog").close(); saveData(); renderAll(); playSound("save");
  if(when && "Notification" in window && Notification.permission==="default") {
    try { Notification.requestPermission(); } catch(e) {}
  }
}
function toggleTodo(id) { const t=todoById(id); if(!t) return; t.done=!t.done; saveData(); renderAll(); playSound(t.done?"done":"pop"); }
function deleteTodo(id) {
  if(!confirm("Vuoi eliminare questa cosa da fare?")) return;
  data.todos=data.todos.filter(t=>t.id!==id); saveData(); renderAll(); playSound("bin");
}
function todoHTML(t) {
  const today=dateKey(new Date()), alarm=t.remind!==null && t.remind!==undefined;
  const when=[t.date?formatDate(parseDate(t.date)):"",t.time].filter(Boolean).join(" · ");
  return `<div class="todoRow ${t.done?"done":""} ${!t.done && t.date && t.date<today?"late":""}">
    <input type="checkbox" ${t.done?"checked":""} aria-label="Fatto" onchange="toggleTodo('${t.id}')">
    <div class="todoBody"><b translate="no">${escapeHTML(t.title)}</b>
      ${when?`<div class="small todoWhen">${when}</div>`:""}
      ${t.note?`<div class="small noteText" translate="no">${escapeHTML(t.note)}</div>`:""}
      ${alarm?`<div class="small">Avviso: <span>${REMIND[t.remind]}</span></div>`:""}
      <div class="rowButtons"><button class="secondary" onclick="openTodo('${t.id}')">✎ Modifica</button>
      ${t.date && !t.done?`<button class="secondary" onclick="addToPhoneCalendar('${t.id}')">Nel calendario del telefono</button>`:""}
      <button class="skipButton" onclick="deleteTodo('${t.id}')">× Elimina</button></div></div></div>`;
}
const byWhen=(a,b)=>(a.date+(a.time||"99")).localeCompare(b.date+(b.time||"99"));
function renderTodos() {
  const open=data.todos.filter(t=>!t.done), dated=open.filter(t=>t.date).sort(byWhen), free=open.filter(t=>!t.date);
  const finished=data.todos.filter(t=>t.done);
  const part=(title,list)=>list.length?`<h3 class="todoGroup">${title}</h3>${list.map(todoHTML).join("")}`:"";
  el("todoList").innerHTML=(part("Con una data",dated)+part("Quando vuoi",free)
    || `<p class="small">Non c'è niente in sospeso. 🌿</p>`)
    +(finished.length?`<details><summary class="small">Completate (${finished.length})</summary>${finished.map(todoHTML).join("")}</details>`:"");
  const due=dated.filter(t=>t.date<=dateKey(new Date()));
  el("todoTodayCard").style.display=due.length?"block":"none";
  el("todoToday").innerHTML=due.map(todoHTML).join("");
}
function dayTodosHTML(key) {
  const list=todosOn(key).sort(byWhen);
  return (list.length?`<h3 style="margin-top:18px">Cose da fare</h3>${list.map(todoHTML).join("")}`:"")
    +(key>=dateKey(new Date())?`<button class="secondary" style="margin-top:14px" onclick="openTodo(null,'${key}')">＋ Cosa da fare in questo giorno</button> `:"");
}
function checkReminders() {
  if(touring() || document.hidden && !("Notification" in window)) return;
  const due=data.todos.filter(t=>{ const w=remindAt(t); return !t.done && w && w<=new Date() && t.notified!==String(w.getTime()); });
  if(!due.length) return;
  due.forEach(t=>{ t.notified=String(remindAt(t).getTime()); notifyPhone(t); });
  saveData();
  showChatter(`Promemoria: ${due.map(t=>t.title).join(", ")}`); playSound("meow");
}
async function notifyPhone(t) {
  if(!("Notification" in window) || Notification.permission!=="granted") return;
  const options={body:t.title,icon:"icon-192-v10.png",tag:t.id};
  try {
    const reg=await navigator.serviceWorker?.getRegistration();
    if(reg) await reg.showNotification("Little by Little",options); else new Notification("Little by Little",options);
  } catch(e) {}
}
// un file calendario (.ics) con il suo allarme: così avvisa il telefono anche ad app chiusa
function icsOf(t) {
  const clean=s=>String(s).replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/([,;])/g,"\\$1");
  const stamp=d=>`${dateKey(d).replaceAll("-","")}T${String(d.getHours()).padStart(2,"0")}${String(d.getMinutes()).padStart(2,"0")}00`;
  const day=t.date.replaceAll("-","");
  let times;
  if(t.time) { const s=parseDate(t.date); const [h,m]=t.time.split(":").map(Number); s.setHours(h,m); times=[`DTSTART:${stamp(s)}`,`DTEND:${stamp(new Date(s.getTime()+30*60000))}`]; }
  else times=[`DTSTART;VALUE=DATE:${day}`,`DTEND;VALUE=DATE:${dateKey(addDays(parseDate(t.date),1)).replaceAll("-","")}`];
  let alarm=[];
  if(t.remind!==null && t.remind!==undefined) {
    const before=Number(t.remind);
    const trigger=t.time ? `-PT${before}M` : before===1440 ? "-PT15H" : before===60 ? "PT8H" : "PT9H";
    alarm=["BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${clean(t.title)}`,`TRIGGER:${trigger}`,"END:VALARM"];
  }
  const now=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Little by Little//IT","BEGIN:VEVENT",`UID:${t.id}@little-by-little`,`DTSTAMP:${now}`,
    ...times,`SUMMARY:${clean(t.title)}`,...(t.note?[`DESCRIPTION:${clean(t.note)}`]:[]),...alarm,"END:VEVENT","END:VCALENDAR",""].join("\r\n");
}
function addToPhoneCalendar(id) {
  const t=todoById(id);
  if(!t?.date) return;
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([icsOf(t)],{type:"text/calendar;charset=utf-8"}));
  link.download="little-by-little-promemoria.ics";
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  showChatter("Apri il file scaricato e aggiungilo al calendario.");
}

/* --------------------------------------------------
   GRAFICO DELLE VALUTAZIONI, UNA ATTIVITÀ ALLA VOLTA
-------------------------------------------------- */
let chartChoice="", hiddenMetrics=new Set();
function chartGroups() {
  const groups=new Map(data.activities.map(a=>[a.id,{name:a.name,list:[]}]));
  Object.values(data.ratings).filter(r=>Object.keys(r.values||{}).length)
    .sort((a,b)=>a.date.localeCompare(b.date))
    .forEach(r=>{
      if(!groups.has(r.group)) groups.set(r.group,{name:r.name,list:[]});
      const g=groups.get(r.group);
      if(!activityById(r.group)) g.name=r.name;
      g.list.push(r);
    });
  return groups;
}
function openChart(id) {
  chartChoice=id; goView("stats");
  el("chartCard").scrollIntoView({behavior:"smooth",block:"start"});
}
function toggleMetric(id) { if(!hiddenMetrics.delete(id)) hiddenMetrics.add(id); renderActivityChart(); playSound("tap"); }
function renderActivityChart() {
  const groups=chartGroups(), pick=el("chartPick");
  if(!groups.has(chartChoice)) chartChoice=([...groups].find(([,g])=>g.list.length)||[...groups][0]||[""])[0];
  pick.hidden=!groups.size;
  pick.innerHTML=[...groups].map(([id,g])=>`<option translate="no" value="${escapeHTML(id)}">${escapeHTML(g.name)} (${g.list.length})</option>`).join("");
  pick.value=chartChoice;
  const list=groups.get(chartChoice)?.list||[], box=el("activityChart");
  const used=METRICS.filter(([id])=>list.some(r=>r.values[id]!==undefined));
  el("chartMetrics").innerHTML=used.map(([id,label,color])=>
    `<button class="${hiddenMetrics.has(id)?"":"on"}" style="--c:${color}" aria-pressed="${!hiddenMetrics.has(id)}" onclick="toggleMetric('${id}')"><i></i>${label}</button>`).join("");
  if(!list.length) { box.innerHTML=`<p class="small">${groups.size?"Non ci sono ancora valutazioni per questa attività. Segnala come fatta e tocca Valuta.":"Aggiungi un'attività e valutala: qui comparirà il suo grafico."}</p>`; return; }
  const W=Math.max(300,list.length*(list.length>12?32:22)+40), x=i=>list.length>1?34+i*(W-52)/(list.length-1):W/2, y=v=>12+(100-v)*1.5;
  const lines=used.filter(([id])=>!hiddenMetrics.has(id)).map(([id,label,color])=>{
    const pts=list.map((r,i)=>r.values[id]===undefined?null:{x:x(i),y:y(r.values[id]),v:r.values[id],date:r.date}).filter(Boolean);
    return (pts.length>1?`<polyline points="${pts.map(p=>`${p.x},${p.y}`).join(" ")}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`:"")
      +pts.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="4" fill="${color}" stroke="#fff" stroke-width="1.4"><title>${label} · ${shortDay(p.date)}: ${p.v}</title></circle>`).join("");
  }).join("");
  box.innerHTML=`<div class="chartScroll"><svg width="${W}" height="190" viewBox="0 0 ${W} 190" role="img" aria-label="Valutazioni nel tempo">
    ${[0,25,50,75,100].map(v=>`<line x1="26" x2="${W-6}" y1="${y(v)}" y2="${y(v)}" class="moodGrid"/><text x="2" y="${y(v)+3}">${v}</text>`).join("")}
    ${list.map((r,i)=>`<text x="${x(i)}" y="182" text-anchor="middle">${parseDate(r.date).getDate()}/${parseDate(r.date).getMonth()+1}</text>`).join("")}${lines}</svg></div>
    <div class="chartAverages">${used.map(([id,label,color])=>{
      const values=list.map(r=>r.values[id]).filter(v=>v!==undefined);
      return `<div style="--c:${color}">${label}<b>${Math.round(mean(values))}</b></div>`;
    }).join("")}</div><p class="small">In basso le medie da 0 a 100. Tocca i nomi delle barrette per mostrarle o nasconderle.</p>`;
  const scroller=box.querySelector(".chartScroll"); scroller.scrollLeft=scroller.scrollWidth;
}

/* --------------------------------------------------
   PICCOLA BOTANICA (nello stesso ordine di SPECIES)
-------------------------------------------------- */
const lang=()=>data.lang==="en"?"en":"it";
const PLANTS=[
 {latin:"Bellis perennis",
  it:{family:"Asteracee",facts:["Quello che sembra un solo fiore è un capolino: tanti fiorellini vicinissimi.","I “petali” bianchi sono fiori a linguetta; il centro giallo è fatto di minuscoli fiori a tubo.","La pratolina si apre con la luce e tende a richiudersi la sera."],wow:"Il suo nome inglese, daisy, viene da un'antica espressione che significa “occhio del giorno”."},
  en:{family:"Daisy family",facts:["What looks like one flower is a flower head: many tiny flowers packed together.","The white “petals” are strap-shaped flowers; the yellow centre is made of tiny tube-shaped ones.","The common daisy opens in the light and tends to close in the evening."],wow:"The word daisy comes from an old expression meaning “day's eye”."}},
 {latin:"Tulipa",
  it:{family:"Liliacee",facts:["I tulipani nascono da un bulbo, una riserva di energia nascosta sotto terra.","Molte specie selvatiche vengono dall'Asia centrale; nell'Impero ottomano erano molto amati.","Anche dopo essere stati recisi, i loro steli continuano ad allungarsi."],wow:"Nell'Olanda del Seicento alcuni bulbi rari raggiunsero prezzi altissimi: è la famosa “febbre dei tulipani”."},
  en:{family:"Lily family",facts:["Tulips grow from a bulb, a store of energy hidden underground.","Many wild species come from Central Asia, and tulips were much loved in the Ottoman Empire.","Even after being cut, their stems keep growing longer."],wow:"In the 1600s some rare bulbs reached huge prices in the Netherlands: the famous “tulip mania”."}},
 {latin:"Helianthus annuus",
  it:{family:"Asteracee",facts:["Da giovane segue il sole da est a ovest e di notte si volta di nuovo verso est.","Quando è adulto smette di seguirlo e di solito resta rivolto a est.","Ogni seme nasce da uno dei tanti piccoli fiori al centro del capolino."],wow:"I semi si dispongono a spirali, spesso in numeri legati alla successione di Fibonacci."},
  en:{family:"Daisy family",facts:["A young sunflower follows the sun from east to west, then turns back east overnight.","Once mature it stops following the sun and usually stays facing east.","Each seed comes from one of the many tiny flowers in the middle of the head."],wow:"The seeds are arranged in spirals, often in numbers linked to the Fibonacci sequence."}},
 {latin:"Lavandula",
  it:{family:"Lamiacee",facts:["È parente di menta, basilico, salvia e rosmarino.","Il suo profumo viene da oli aromatici, prodotti soprattutto da minuscole ghiandole sui fiori e sulle foglie.","Ama il sole e i terreni che non trattengono troppa acqua."],wow:"I suoi fiori sono molto visitati dalle api e da altri impollinatori."},
  en:{family:"Mint family",facts:["It is related to mint, basil, sage and rosemary.","Its scent comes from aromatic oils, made mostly by tiny glands on the flowers and leaves.","It loves sunshine and soil that does not hold too much water."],wow:"Its flowers are very popular with bees and other pollinators."}},
 {latin:"Rosa",
  it:{family:"Rosacee",facts:["Per la botanica le “spine” della rosa sono aculei: sporgenze della parte esterna del fusto.","Le rose selvatiche hanno spesso solo cinque petali.","Il cinorrodo, la “bacca” rossa della rosa, racchiude i suoi veri frutti."],wow:"Mele, pere, fragole e ciliegie sono della stessa famiglia delle rose."},
  en:{family:"Rose family",facts:["To a botanist, rose “thorns” are prickles: outgrowths of the stem's outer layer.","Wild roses often have just five petals.","The rose hip, the red “berry” of the rose, holds its true fruits."],wow:"Apples, pears, strawberries and cherries belong to the same family as roses."}},
 {latin:"Campanula",
  it:{family:"Campanulacee",facts:["Il nome Campanula significa “piccola campana”.","Esistono centinaia di specie, dalle piantine di roccia a quelle alte nei prati.","La forma del fiore accoglie api e altri piccoli impollinatori."],wow:"Il raperonzolo (Campanula rapunculus) richiama il nome della fiaba di Raperonzolo."},
  en:{family:"Bellflower family",facts:["The name Campanula means “little bell”.","There are hundreds of species, from tiny rock plants to tall meadow flowers.","The flower's shape welcomes bees and other small pollinators."],wow:"One species, the rampion bellflower, is called Campanula rapunculus, a name that brings Rapunzel to mind."}},
 {latin:"Cactaceae",
  it:{family:"Cactacee",facts:["Le spine sono foglie trasformate.","In molti cactus è il fusto verde a fare la fotosintesi e a conservare l'acqua.","Molti aprono i loro pori di notte, quando fa più fresco, per perdere meno acqua."],wow:"Quasi tutti i cactus sono originari delle Americhe."},
  en:{family:"Cactus family",facts:["Their spines are modified leaves.","In many cacti the green stem does photosynthesis and stores water.","Many open their pores at night, when it is cooler, to lose less water."],wow:"Almost all cacti are native to the Americas."}},
 {latin:"Fragaria",
  it:{family:"Rosacee",facts:["La parte rossa e dolce è il ricettacolo del fiore, diventato carnoso.","I veri frutti sono i puntini sulla superficie, chiamati acheni.","Molte fragole fanno stoloni: lunghi fusti che creano nuove piantine."],wow:"Quella che chiamiamo fragola, per la botanica, è un “falso frutto”."},
  en:{family:"Rose family",facts:["The sweet red part is the flower's receptacle, grown fleshy.","The true fruits are the little dots on the surface, called achenes.","Many strawberries send out runners: long stems that make new little plants."],wow:"What we call a strawberry is, botanically, an “accessory fruit”."}},
 {latin:"Prunus",
  it:{family:"Rosacee",facts:["Ciliegi, mandorli e peschi appartengono al genere Prunus.","Molti fioriscono prima di mettere le foglie: i fiori si vedono benissimo.","Negli anelli del tronco si può leggere la crescita di un albero, soprattutto dove le stagioni sono ben distinte."],wow:"In Giappone ammirare i ciliegi in fiore è una tradizione chiamata hanami."},
  en:{family:"Rose family",facts:["Cherry, almond and peach trees belong to the genus Prunus.","Many bloom before their leaves open, so the flowers really stand out.","Trunk rings can tell the story of a tree's growth, especially where seasons are distinct."],wow:"In Japan, enjoying the cherry blossom is a tradition called hanami."}},
 {latin:"Taraxacum officinale",
  it:{family:"Asteracee",facts:["Il “fiore” giallo è un capolino formato da tantissimi fiorellini.","Il soffione è l'insieme dei frutti, ognuno con un seme e un piccolo paracadute.","È chiamato anche dente di leone, per il bordo dentellato delle foglie."],wow:"Il paracadute crea sopra di sé un piccolo vortice d'aria che lo aiuta a restare in volo."},
  en:{family:"Daisy family",facts:["The yellow “flower” is a head made of many tiny flowers.","The puffball is a cluster of fruits, each with one seed and a little parachute.","The name dandelion comes from the French for “lion's tooth”, after its jagged leaves."],wow:"Each parachute creates a tiny air vortex above itself that helps it stay aloft."}},
 {latin:"Solanum lycopersicum",
  it:{family:"Solanacee",facts:["Per la botanica il pomodoro è un frutto, precisamente una bacca.","I suoi antenati selvatici vengono dal Sud America; fu coltivato a lungo in Messico.","È parente di patata, peperone e melanzana."],wow:"Arrivò in Europa nel Cinquecento. Il nome “pomo d'oro” fa pensare a frutti dal colore giallo."},
  en:{family:"Nightshade family",facts:["Botanically, a tomato is a fruit: a berry.","Its wild ancestors come from South America, and it has a long history of cultivation in Mexico.","It is related to potatoes, peppers and aubergines."],wow:"It reached Europe in the 1500s. Its Italian name, “golden apple”, suggests yellow fruits."}},
 {latin:"Fungi",
  it:{family:"Regno dei funghi",facts:["Sorpresa: i funghi non sono piante e non fanno la fotosintesi.","Quello che vediamo è il corpo fruttifero. Il resto vive nascosto in una rete di filamenti, il micelio.","Molti funghi si alleano con le radici delle piante e si scambiano sostanze nutritive."],wow:"Per parentela, i funghi sono più vicini agli animali che alle piante."},
  en:{family:"Fungi kingdom",facts:["Surprise: mushrooms are not plants and do not photosynthesise.","What we see is the fruiting body. The rest lives hidden in a web of threads called mycelium.","Many fungi team up with plant roots and exchange nutrients with them."],wow:"On the tree of life, fungi are closer relatives of animals than of plants."}},
 {latin:"Daucus carota",
  it:{family:"Apiacee",facts:["La parte arancione che conosciamo è soprattutto la radice, piena di riserve.","È di solito biennale: il primo anno accumula energia, il secondo fiorisce.","I suoi fiorellini formano ombrelli."],wow:"Le prime carote coltivate erano soprattutto viola o gialle; quelle arancioni si sono affermate più tardi."},
  en:{family:"Carrot family",facts:["The orange part we know is mainly the root, full of stored food.","It is usually biennial: it stores energy the first year and flowers the second.","Its tiny flowers form umbrella-shaped clusters."],wow:"Early cultivated carrots were mostly purple or yellow; orange ones became popular later."}},
 {latin:"Borago officinalis",
  it:{family:"Boraginacee",facts:["La Stellina è un fiore di fantasia del tuo orto. In natura un fiore a stella è la borragine.","La borragine ha cinque petali appuntiti, di solito blu.","Foglie e fusti sono coperti da una fitta peluria."],wow:"I suoi fiori possono sbocciare rosati e poi diventare blu. Alle api piacciono molto."},
  en:{family:"Borage family",facts:["Little Star is a make-believe flower in your garden. In nature, borage has star-shaped flowers.","Borage has five pointed petals, usually blue.","Its leaves and stems are covered in bristly hairs."],wow:"Its flowers can open pinkish and then turn blue. Bees love them."}}
];
let plantShown=null;
function openPlant(id) {
  const a=activityById(id);
  if(!a) return;
  assignSpots(); plantShown=id; renderPlant();
  el("plantDialog").showModal(); el("plantDialog").scrollTop=0; playSound("pop");
}
function renderPlant() {
  const a=activityById(plantShown), kind=speciesOf(a), info=PLANTS[kind], t=info[lang()];
  const bloom={done:20,delays:0,dead:false,wilting:false,stage:5};
  el("plantSheet").innerHTML=`<div class="plantHero">${plantSVG(bloom,a)}</div>
    <h2>${SPECIES[kind]}</h2><p class="latin" translate="no">${info.latin}</p>
    <span class="familyTag" translate="no">${t.family}</span>
    <p class="small">${lang()==="en"?"The plant growing with":"La pianta che cresce con"} <b translate="no">${escapeHTML(a.name)}</b></p>
    ${t.facts.map((f,i)=>`<div class="fact" translate="no"><i>${i+1}</i><span>${f}</span></div>`).join("")}
    <div class="wow" translate="no"><b>${lang()==="en"?"Did you know?":"Lo sapevi?"}</b>${t.wow}</div>`;
}

/* --------------------------------------------------
   BACKUP
-------------------------------------------------- */
async function exportBackup() {
  const name=`little-by-little-backup-${dateKey(new Date())}.json`;
  const photos={};
  try {
    for(const m of Object.values(data.memories).flat()) if(m.photo) {
      const url=await getPhoto(m.photo);
      if(url) photos[m.photo]=url;
    }
    const own=await getPhoto("meow");
    if(own) photos.meow=own;
  } catch(e) { alert("Non riesco a leggere le foto: backup non creato. Riprova."); return; }
  const text=JSON.stringify({app:"little-by-little",data,photos});
  const file=new File([text],name,{type:"application/json"});
  // sul telefono si apre il menu "Condividi" (Salva su File, Drive, email...)
  if(matchMedia("(pointer: coarse)").matches && navigator.canShare?.({files:[file]})) {
    try { await navigator.share({files:[file]}); return; }
    catch(e) { if(e.name==="AbortError") return; }
  }
  const link=document.createElement("a");
  link.href=URL.createObjectURL(file); link.download=name;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
}
async function importBackup(input) {
  const file=input.files[0];
  input.value="";
  if(!file) return;
  let saved, photos={};
  try {
    const parsed=JSON.parse(await file.text());
    saved=parsed.data;
    photos=parsed.photos||{};
    if(parsed.app!=="little-by-little" || !Array.isArray(saved?.activities) || !Array.isArray(saved?.fixed)) throw new Error();
  } catch(e) { alert("Questo file non è un backup valido di Little by Little."); return; }
  if(!confirm("Il backup sostituirà tutti i dati presenti ora in questa app. Continuo?")) return;
  try {
    for(const [id,url] of Object.entries(photos))
      if(String(url).startsWith("data:image/") || (id==="meow" && String(url).startsWith("data:"))) await putPhoto(id,url);
    myMeow=null;
  } catch(e) { alert("Non riesco a ripristinare le foto. I dati attuali non sono stati modificati."); return; }
  data={...defaultData(),...saved};
  migrate();
  saveData(); refresh();
  alert("🌱 Backup ripristinato!");
}

function renderAll() {
  assignSpots(); renderToday(); renderTodos(); renderCalendar(); renderActivities(); renderWeek(); renderStats(); renderActivityChart(); renderCat(); renderGarden(); renderDiary(); loadPhotos();
}

// Porta i dati delle versioni precedenti a quella nuova, senza perdere niente
function migrate() {
  data.activities.forEach(a=>{ a.every ||= 1; a.start ||= dateKey(new Date()); });
  Object.values(data.spontaneous).flat().forEach(s=>{ s.id ||= uid(); });
  if(assignSpots()) saveData();
}
// una sola volta: ridistribuisce il futuro con le categorie in equilibrio (oggi resta com'è)
function upgradePlan() {
  if((data.schema||0)>=6) return;
  rememberHistory();
  buildPlan(true);
  data.schema=6; saveData();
}
/* --------------------------------------------------
   ENGLISH
   I testi dell'app vengono tradotti mentre compaiono. Quello che scrivi tu
   (nomi, note, ricordi) è segnato translate="no" e resta com'è.
   Nelle voci: § = parte da tradurre a sua volta, ¤ = parte da lasciare uguale.
-------------------------------------------------- */
const EN_TEXT=`
Impostazioni|Settings
Oggi|Today
Calendario|Calendar
Attività|Activities
Planner|Planner
Raccolto|Harvest
Diario|Diary
La tua giornata|Your day
Da confermare o recuperare|To confirm or catch up
Apri calendario|Open calendar
Anticipa attività|Do something early
Com'è andata oggi?|How was today?
Da non dimenticare|Don't forget
Qualcosa che voglio ricordare|Something I want to remember
Testo da ricordare|Text to remember
Un pensiero, un momento, un promemoria...|A thought, a moment, a reminder...
Aggiungi foto|Add photo
Salva ricordo|Save memory
Attività extra del giorno|Extra activities of the day
Per esempio: fare la spesa, fare un giretto con qualcuno, studio.|For example: grocery shopping, a stroll with someone, studying.
＋ Aggiungi attività extra|＋ Add extra activity
Modifica categorie|Edit categories
Mese precedente|Previous month
Mese successivo|Next month
Tocca un giorno per aprire l'elenco.|Tap a day to open its list.
Cose da fare in futuro|Things to do later
Con o senza data: qui non dimentichi niente.|With or without a date: nothing gets forgotten here.
＋ Aggiungi una cosa da fare|＋ Add a to-do
Le tue attività|Your activities
Le cose che vuoi coltivare nella tua vita.|The things you want to grow in your life.
＋ AGGIUNGI ATTIVITÀ|＋ ADD ACTIVITY
Nuova attività|New activity
Nome dell'attività|Activity name
Es. Dipingere|E.g. Painting
Le tue creaturine|Your little creatures
Ogni quanto?|How often?
Ogni quanti|Every how many
Periodo|Period
giorni|days
settimane|weeks
mesi|months
anni|years
Quante volte in quel periodo?|How many times in that period?
A partire da|Starting from
Durata|Duration
Unità|Unit
Minuti|Minutes
Ore|Hours
Momento preferito|Preferred time
Indifferente|Any time
Mattina|Morning
Pomeriggio|Afternoon
Sera|Evening
Categoria|Category
Creatività|Creativity
Corpo|Body
Mente|Mind
Studio|Study
Natura|Nature
Casa|Home
Relazioni|Relationships
Spirito|Spirit
Altro|Other
Intensità|Intensity
Leggera|Light
Media|Medium
Impegnativa|Demanding
Priorità|Priority
Bassa|Low
Normale|Normal
Alta|High
Tempo di percorrenza|Travel time
a volte per raggiungere un luogo di un impiego ci può volere tanto tempo! segna anche questo in modo da avere giornate più bilanciate!|sometimes getting to a place can take a long time! note it too, so your days are better balanced!
Minuti di viaggio in tutto (andata e ritorno)|Total travel minutes (there and back)
Es. 40|E.g. 40
SALVA ATTIVITÀ|SAVE ACTIVITY
Annulla|Cancel
Impegni obbligatori|Fixed commitments
Lavoro, accademia, appuntamenti e tutto ciò che non può essere spostato.|Work, classes, appointments and everything that can't be moved.
＋ Aggiungi impegno obbligatorio|＋ Add fixed commitment
Nuovo impegno|New commitment
Nome|Name
Es. Accademia|E.g. Academy
Giorni (puoi sceglierne più di uno)|Days (you can choose more than one)
Lun|Mon
Mar|Tue
Mer|Wed
Gio|Thu
Ven|Fri
Sab|Sat
Dom|Sun
Lunedì|Monday
Martedì|Tuesday
Mercoledì|Wednesday
Giovedì|Thursday
Venerdì|Friday
Sabato|Saturday
Domenica|Sunday
Inizio|Start
Fine|End
Colore:|Colour:
Colore|Colour
Usa questo colore per tutti gli orari con lo stesso nome|Use this colour for all times with the same name
SALVA IMPEGNO|SAVE COMMITMENT
Vacanze o periodi di pausa|Holidays or breaks
Sospendi insieme impegni e attività: nel periodo scelto non entrano nel programma.|Pause commitments and activities together: they stay off the schedule during that time.
Sospendi più cose insieme|Pause several things at once
Archivio|Archive
Il tuo incastro|Your schedule
Little by Little cerca di distribuire le attività nella settimana, tenendo conto dei tuoi impegni fissi e della durata.|Little by Little spreads your activities across the week, around your fixed commitments and their length.
RIDISTRIBUISCI LE MIE ATTIVITÀ|REARRANGE MY ACTIVITIES
Aggiungi attività e impegni obbligatori, poi genera il tuo programma.|Add activities and fixed commitments, then create your schedule.
Carico giornaliero|Daily load
Prossimi 7 giorni|Next 7 days
Il tuo diario|Your diary
Sfoglia con le frecce o scorrendo con il dito.|Turn pages with the arrows or by swiping.
← Prima|← Earlier
Dopo →|Later →
Scrivi un nuovo ricordo|Write a new memory
Il tuo raccolto|Your harvest
Fagiolini raccolti|Beans harvested
Attività extra|Extra activities
Giorni attivi|Active days
Attività diverse|Different activities
Valutazioni per attività|Ratings by activity
Scegli un'attività e guarda come sono cambiate le sue barrette.|Choose an activity and see how its ratings have changed.
Attività del grafico|Activity shown in the chart
Il tuo giardino|Your garden
Ogni attività è una pianta diversa. Scorri il prato per esplorarlo, toccalo per aprirlo in grande.|Each activity is a different plant. Scroll to explore the meadow, tap to open it full size.
Il tuo giardino, scorri per esplorarlo|Your garden, scroll to explore
Esplora a tutto schermo|Explore full screen
Ogni "Fatto" è un'annaffiatura. Dopo 3 rinvii di fila la pianta appassisce, dopo 10 muore.|Every "Done" waters the plant. After 3 postponements in a row it wilts, after 10 it dies.
← Mese prima|← Previous month
Mese dopo →|Next month →
Il tuo mese, giorno per giorno|Your month, day by day
Le attività coltivate|Activities you grew
Le attività extra del mese|This month's extra activities
La barra ha il colore della categoria.|Each bar has its category's colour.
Tempo extra per categoria|Extra time by category
Mese scelto|Chosen month
Da sempre|All time
Tutto il tuo tempo|All your time
Com'è fatta, in media, una tua giornata.|What your average day is made of.
Grafico dell'umore|Mood chart
Scorri per rivedere le faccine del passato.|Scroll to see past moods.
Nel mese scelto|In the chosen month
Best e worst|Best and worst
Il tuo amico confronta le faccine del giorno e le barrette (servono almeno 3 indizi). Sono coincidenze nei tuoi dati: non vuol dire per forza che la causa sia l'attività.|Your friend compares daily moods and ratings (at least 3 clues are needed). These are coincidences in your data: they don't necessarily mean the activity is the cause.
Best: ti fanno stare bene|Best: they make you feel good
Worst: da tenere d'occhio|Worst: keep an eye on these
Come stai andando nel tempo|How you're doing over time
I tuoi dati|Your data
Salva ogni tanto una copia di attività, impegni, mood e fagiolini. Con "Ripristina" puoi ricaricarla, anche su un altro dispositivo.|Save a copy of your activities, commitments, moods and beans now and then. With "Restore" you can load it again, even on another device.
SALVA BACKUP|SAVE BACKUP
Ripristina da un backup|Restore from a backup
Chiudi|Close
Cosa da fare|To-do
Che cosa?|What is it?
Scrivi qui|Write here
Nota (facoltativa)|Note (optional)
Data (facoltativa)|Date (optional)
Ora (facoltativa)|Time (optional)
Avviso|Reminder
Nessun avviso|No reminder
Al momento|At the time
Un'ora prima|One hour before
Il giorno prima|The day before
SALVA|SAVE
Metti in pausa|Pause
Dal|From
Fino al (facoltativo)|Until (optional)
Senza data di fine, resta in pausa finché non tocchi Riprendi.|With no end date, it stays paused until you tap Resume.
Seleziona tutto|Select all
Sospendi|Pause
Fare insieme|Do together
Che attività è?|What activity is it?
Scrivi il nome|Write the name
Le attività che hai già salvato|Activities you've already saved
Nome della nuova categoria|Name of the new category
Tempo stimato|Estimated time
ore|hours
minuti|minutes
Giorno|Day
L'ho già fatta|I've already done it
Le tue categorie|Your categories
Puoi cambiare nome e colore, aggiungerne o eliminarne.|You can change names and colours, add or delete them.
＋ Crea una nuova categoria|＋ Create a new category
Com'è andata?|How did it go?
Tutto facoltativo: muovi solo le barrette che vuoi. 0 = per niente, 100 = tantissimo.|All optional: move only the sliders you like. 0 = not at all, 100 = very much.
Non aprire più da solo (resta il pulsante "Valuta")|Don't open automatically (the "Rate" button stays)
Chiudi fumetto|Close bubble
Apri o chiudi il fumetto del tuo amico|Open or close your friend's bubble
Rimpicciolisci|Zoom out
Ingrandisci|Zoom in
Foto ingrandita|Enlarged photo
Tocca per chiudere|Tap to close
Musica e suoni|Music and sounds
Musica|Music
Suoni|Sounds
Volume della musica|Music volume
Scegli il tuo amico|Choose your friend
Il saluto del tuo amico|Your friend's greeting
Se vuoi, puoi usare un audio scelto da te.|If you like, you can use your own audio.
Ascolta|Listen
Usa un mio audio|Use my own audio
Torna a quello dell'app|Back to the app's sound
Apri da sole le barrette "Com'è andata?"|Open the "How did it go?" sliders automatically
Come funziona|How it works
Rivedi il tutorial|Replay the tutorial
Tieni premuto per 3 secondi su qualsiasi pulsante o riquadro: il tuo amico ti spiega a cosa serve.|Press and hold any button or box for 3 seconds: your friend explains what it does.
Cosa ti piace? Cosa cambieresti? Mi piacerebbe tanto saperlo.|What do you like? What would you change? I'd love to know.
Il tuo feedback|Your feedback
Scrivi qui...|Write here...
Invia con la tua email|Send with your email
Copia il messaggio|Copy the message
Puoi anche scrivere a|You can also write to
Salta il tutorial|Skip the tutorial
Indietro|Back
Avanti|Next
Ho capito|Got it
Bellissima|Wonderful
Buona|Good
Tranquilla|Calm
Così così|So-so
Difficile|Hard
Gattino|Kitten
Rana|Frog
Capibara|Capybara
Stella marina|Starfish
Fiorellino|Little flower
Conchiglia|Seashell
Pulcino|Chick
Falena|Moth
Pianeti|Planets
Volpina|Little fox
Pinguino|Penguin
Unicorno|Unicorn
in arrivo|coming soon
con te|with you
scegli|choose
Benessere personale|Personal wellbeing
Benessere sociale|Social wellbeing
Impegni pratici|Errands
Non riesco a salvare i dati in questo browser.|I can't save data in this browser.
Questo giorno non è ancora arrivato 🌱|This day hasn't arrived yet 🌱
🌿 Programma aggiornato. Non ho trovato posto per: ¤. Prova a ridurre durata o frequenza.|🌿 Schedule updated. I couldn't fit: ¤. Try a shorter duration or lower frequency.
🌿 Il tuo programma è aggiornato, senza sovrapposizioni con i tuoi impegni.|🌿 Your schedule is up to date, with no clashes with your commitments.
Prima aggiungi qualche attività nella sezione Attività 🌱|First add some activities in the Activities section 🌱
Non ho trovato uno spazio libero nei prossimi giorni.|I couldn't find a free slot in the next few days.
🌱 Ho spostato "¤" a § alle ¤.|🌱 I moved "¤" to § at ¤.
viaggio ¤|travel ¤
Fatto · Valuta|Done · Rate
Fatto|Done
Ricalcola|Reschedule
Non recuperare|Skip it
Valutazione|Rating
Valutazione ✓|Rated ✓
Valuta|Rate
Saltata o spostata|Skipped or moved
Ti ha accompagnato in: ¤|Kept you company during: ¤
1 fagiolino raccolto|1 bean harvested
¤ fagiolini raccolti|¤ beans harvested
¤ extra|¤ extra
Nessuna attività programmata. Puoi generare la tua settimana dal Planner ✨|Nothing scheduled. You can create your week from the Planner ✨
¤, ¤ fagiolini, ¤ attività extra|¤, ¤ beans, ¤ extra activities
¤ attività extra|¤ extra activities
Cose da fare|To-dos
Questo giorno è ancora un piccolo spazio vuoto. 🌿|This day is still a little empty space. 🌿
Da ricordare|To remember
＋ Attività extra del giorno|＋ Extra activity
Cioè: §|That is: §
Creaturina ¤|Little creature ¤
Scrivi il nome dell'attività 🌱|Write the activity's name 🌱
Vuoi eliminare questa attività? I fagiolini già raccolti restano.|Delete this activity? The beans you've harvested stay.
Crema|Cream
Salvia|Sage
Verde prato|Meadow green
Menta|Mint
Acqua|Aqua
Cielo|Sky
Pervinca|Periwinkle
Lavanda|Lavender
Glicine|Wisteria
Rosa cipria|Powder pink
Confetto|Candy pink
Corallo|Coral
Pesca|Peach
Miele|Honey
Giallo|Yellow
Nocciola|Hazelnut
Modifica orario|Edit time
Inserisci il nome dell'impegno.|Enter the commitment's name.
Scegli almeno un giorno.|Choose at least one day.
L'orario di fine deve essere dopo l'inizio.|The end time must be after the start.
Vuoi eliminare questo orario?|Delete this time?
Nuovo nome dell'impegno:|New name for the commitment:
Modifica|Edit
Salva nota|Save note
Scrivi una nota...|Write a note...
Nota|Note
Riprendi|Resume
Modifica nota|Edit note
Aggiungi nota|Add note
Aggiungi orario|Add time
＋ Aggiungi orario|＋ Add time
Rinomina|Rename
Archivia|Archive
Elimina|Delete
Grafico|Chart
La sua pianta|Its plant
Nessun impegno obbligatorio inserito.|No fixed commitments yet.
Non hai attività in corso. 🌱|You have no current activities. 🌱
Non hai ancora piantato nessuna attività. 🌱|You haven't planted any activity yet. 🌱
1 orario|1 time
¤ orari|¤ times
Senza categoria|No category
in programma|planned
Non fatto|Not done
Ripeti un altro giorno|Repeat on another day
Scegli una categoria…|Choose a category…
Modifica attività extra|Edit extra activity
Modifica attività|Edit activity
Scegli il giorno.|Choose the day.
Scegli una categoria.|Choose a category.
Scrivi il nome della nuova categoria.|Write the new category's name.
Ho segnato "¤" per §.|I've added "¤" for §.
Vuoi eliminare questa attività extra?|Delete this extra activity?
Nome categoria|Category name
Elimina categoria|Delete category
Non ci sono categorie. Puoi crearne una qui sotto.|There are no categories. You can create one below.
Nuova categoria|New category
Eliminare la categoria? Le sue attività passeranno in "Senza categoria".|Delete the category? Its activities will move to "No category".
Benessere ricavato|Wellbeing gained
Energie consumate|Energy used
Tempo investito|Time invested
Soldi spesi|Money spent
Stress|Stress
Soddisfazione|Satisfaction
Giornata piena|Full day
Giornata equilibrata|Balanced day
Giornata di relax|Relaxing day
Troviamo il tempo per ¤|Let's make time for ¤
Forse potresti riposare un attimo e rimandare i tuoi impegni!|Maybe you could rest a moment and postpone a few things!
Ricordati di prenderti cura di te 💚|Remember to take care of yourself 💚
Rimanda qualcosa|Postpone something
Oggi sei in pieno relax! Hai voglia di fare qualcosa?|Today is totally relaxed! Fancy doing something?
Anticipa un'attività|Do something early
Per oggi hai fatto tutto, che bel raccolto!|All done for today, what a lovely harvest!
Per oggi non c'è nulla in programma.|Nothing planned for today.
Cosa rimandiamo?|What shall we postpone?
L'ho fatta|I did it
Metti oggi|Move to today
Rimanda|Postpone
Prevista §|Planned for §
Non c'è nessuna attività da anticipare (quelle di tutti i giorni non si anticipano).|There's nothing to do early (daily activities can't be moved forward).
Non c'è nessuna attività da rimandare (quelle di tutti i giorni non si anticipano).|There's nothing to postpone.
Oggi non c'è più un orario libero abbastanza lungo. Meglio riposare 💤|There's no free slot long enough left today. Better rest 💤
🌱 "¤" è ora in programma oggi alle ¤.|🌱 "¤" is now planned today at ¤.
¤: ¤ fagiolini, ¤ extra|¤: ¤ beans, ¤ extra
Fagiolini|Beans
Massimo in un giorno: ¤|Most in one day: ¤
Il tuo raccolto apparirà qui quando inizierai a completare le attività 🌱|Your harvest will appear here once you start completing activities 🌱
In questo mese non ci sono attività extra fatte.|No extra activities done this month.
Il tuo mood mensile apparirà qui.|Your monthly mood will appear here.
Da quando usi l'app|Since you started using the app
di tempo extra|of extra time
La torta apparirà quando segnerai un'attività extra con il suo tempo.|The chart appears once you log an extra activity with its time.
1 attività non ha un tempo stimato e non compare nella torta. Puoi aggiungerlo con "Modifica".|1 activity has no estimated time, so it isn't in the chart. You can add it with "Edit".
¤ attività non hanno un tempo stimato e non compare nella torta. Puoi aggiungerlo con "Modifica".|¤ activities have no estimated time, so they aren't in the chart. You can add it with "Edit".
Attività da coltivare|Activities to grow
Spostamenti|Travel
Tempo libero (non registrato)|Free time (not logged)
registrate al giorno|logged per day
§ al giorno|§ per day
Media di 1 giorno (dal ¤ a oggi), senza contare il tempo per dormire e mangiare. Gli impegni obbligatori contano come svolti secondo il loro orario; attività da coltivare ed extra solo se segnate come fatte.|Average over 1 day (from ¤ to today), not counting time for sleeping and eating. Fixed commitments count as done at their set times; other activities only when marked as done.
Media di ¤ giorni (dal ¤ a oggi), senza contare il tempo per dormire e mangiare. Gli impegni obbligatori contano come svolti secondo il loro orario; attività da coltivare ed extra solo se segnate come fatte.|Average over ¤ days (from ¤ to today), not counting time for sleeping and eating. Fixed commitments count as done at their set times; other activities only when marked as done.
Scegli la faccina di oggi e comincerà il tuo grafico.|Pick today's face and your chart will begin.
Giornate registrate finora: ¤|Days logged so far: ¤
Mi risulta che stai particolarmente bene nei giorni in cui fai «¤».|It looks like you feel especially good on days when you do «¤».
«¤» ti ricarica: il benessere medio è ¤ su 100.|«¤» recharges you: average wellbeing is ¤ out of 100.
«¤» ti dà tanta soddisfazione (¤ su 100).|«¤» gives you a lot of satisfaction (¤ out of 100).
Forse «¤» ti stressa un po': ultimamente nei giorni in cui l'hai fatta hai scelto spesso un umore difficile.|Maybe «¤» stresses you a little: lately you often chose a hard mood on days when you did it.
Quando valuti «¤» lo stress è alto: in media ¤ su 100.|When you rate «¤», stress is high: ¤ out of 100 on average.
«¤» ti consuma tante energie e ti restituisce poco.|«¤» takes a lot of energy and gives little back.
«¤» è tra le cose in cui spendi di più.|«¤» is among the things you spend the most on.
«¤» è faticosa ma ti fa bene: lasciale un po' di riposo intorno.|«¤» is tiring but good for you: leave some rest around it.
Con «¤» le tue giornate e valutazioni sono tra le più serene.|With «¤», your days and ratings are among the calmest.
Con «¤» le giornate e le valutazioni sono un po' più faticose.|With «¤», days and ratings are a bit more tiring.
fatta in 1 giorno|done on 1 day
fatta in ¤ giorni|done on ¤ days
benessere ¤|wellbeing ¤
stress ¤|stress ¤
Non ho ancora abbastanza indizi.|I don't have enough clues yet.
Niente che pesi, per quello che vedo finora.|Nothing weighing on you, as far as I can see.
Quando completi un'attività puoi muovere le barrette "Com'è andata?". Qui vedrai come cambiano nel tempo.|When you complete an activity you can move the "How did it go?" sliders. Here you'll see how they change over time.
media ¤|average ¤
1 voto|1 rating
¤ voti|¤ ratings
media|average
Settimana del ¤: ¤|Week of ¤: ¤
§ nel tempo|§ over time
Un punto per ogni settimana (media da 0 a 100).|One point per week (average from 0 to 100).
Un punto per ogni settimana (media da 0 a 100), dal ¤ al ¤.|One point per week (average from 0 to 100), from ¤ to ¤.
Non riesco a leggere questa foto. Prova con un'immagine JPG o PNG.|I can't read this photo. Try a JPG or PNG image.
Togli foto|Remove photo
Anteprima|Preview
Scrivi qualcosa o scegli una foto 🌱|Write something or choose a photo 🌱
Non riesco a salvare la foto. Il tuo testo è ancora qui.|I can't save the photo. Your text is still here.
Vuoi eliminare questo ricordo?|Delete this memory?
Foto del ricordo|Memory photo
Elimina ricordo|Delete memory
Foto non disponibile|Photo unavailable
pagina ¤ di ¤|page ¤ of ¤
Il tuo diario è ancora bianco.|Your diary is still blank.
Scrivi il primo ricordo in "Oggi".|Write your first memory in "Today".
La registrazione è troppo grande: scegline una breve (massimo 2,5 MB).|The recording is too big: choose a short one (2.5 MB at most).
Fatto! Ora il tuo amico usa il tuo suono (i primi 4 secondi).|Done! Your friend now uses your sound (the first 4 seconds).
Non riesco a leggere questo audio. Prova con un file mp3, m4a o wav.|I can't read this audio. Try an mp3, m4a or wav file.
Musica: sì|Music: on
Musica: no|Music: off
Suoni: sì|Sounds: on
Suoni: no|Sounds: off
Eccomi! Da oggi sono con te.|Here I am! From today I'm with you.
Scrivi prima il tuo pensiero 🌱|Write your thought first 🌱
Ora premi Invia nella tua app di posta. Se non si è aperta, usa Copia il messaggio.|Now press Send in your email app. If it didn't open, use Copy the message.
Messaggio copiato. Incollalo in una email a ¤|Message copied. Paste it into an email to ¤
Tieni premuto sul testo selezionato per copiarlo.|Press and hold the selected text to copy it.
Non ti sembra una giornata così carina oggi?|Isn't it such a lovely day today?
Ho voglia di coccole!|I want cuddles!
Quando sorridi il tuo musino si illumina|When you smile, your little face lights up
Sono fortunato ad averti con me!|I'm lucky to have you with me!
Sono fortunato ad averti con me! Miao!|I'm lucky to have you with me! Meow!
Ricordati che il benessere nasce da un equilibrio fra mente, corpo e spirito|Remember that wellbeing comes from a balance of mind, body and spirit
Ciao!|Hello!
Sono con te in Little by Little. Facciamo un giretto: ti porto nei vari posti e illumino quello di cui ti parlo.|I'm with you in Little by Little. Let's take a stroll: I'll take you around and highlight what I'm talking about.
Cosa vuoi coltivare|What you want to grow
Si comincia da qui. Aggiungi un'attività, scegli quante volte e per quanto tempo: la distribuisco io nei giorni.|Start here. Add an activity, choose how often and for how long: I'll spread it across your days.
Gli orari che non si spostano, come il lavoro o le lezioni. Segna anche il tempo di percorrenza: il programma ci gira intorno.|Times that don't move, like work or lessons. Add travel time too: the schedule works around them.
Qui trovi le cose di oggi. Con Fatto raccogli un fagiolino; Ricalcola sposta un'attività da domani in poi.|Here are today's things. Done harvests a bean; Reschedule moves an activity to tomorrow or later.
Fare due cose insieme|Doing two things at once
Se fai due cose nello stesso momento, trascina la maniglia “insieme” di una sull'altra: il tempo si conta una volta sola.|If you do two things at the same time, drag the “together” handle of one onto the other: the time counts only once.
Hai voglia di fare oggi qualcosa dei prossimi giorni? Tocca qui.|Fancy doing something from the coming days today? Tap here.
La linea della giornata|The day line
Più si colora, più la giornata è piena. Verde scuro: impegni. Verde medio: attività. Verde chiaro: extra. Dorato: viaggi. Se diventa rossa, rallenta.|The more it fills, the busier the day. Dark green: commitments. Medium green: activities. Light green: extras. Gold: travel. If it turns red, slow down.
La spesa, un giretto, lo studio: le aggiungi qui. Dopo averle salvate puoi ripeterle in un altro giorno.|Shopping, a stroll, studying: add them here. Once saved, you can repeat them on another day.
Come ti senti|How you feel
Scegli la faccina che somiglia alla tua giornata.|Pick the face that matches your day.
Il mese intero. Tocca un giorno per vedere cosa c'è. Tocca una creaturina per sapere in quale attività ti ha accompagnato.|The whole month. Tap a day to see what's there. Tap a little creature to learn which activity it joined you in.
Appuntati quello che verrà, con o senza data. Se vuoi, puoi chiedere un avviso.|Note what's coming, with or without a date. You can ask for a reminder.
Qui puoi rimettere in ordine le attività da domani in poi. Sotto trovi quanto sono pieni i prossimi giorni.|Here you can rearrange activities from tomorrow on. Below you can see how busy the coming days are.
Ogni attività è una pianta e ogni Fatto la annaffia. Scorri il prato per esplorarlo.|Each activity is a plant and every Done waters it. Scroll to explore the meadow.
Torte e grafici|Charts
Nel Raccolto vedi dove va il tuo tempo. Più in basso ci sono l'umore, best e worst e l'andamento.|In Harvest you see where your time goes. Further down are moods, best and worst, and trends.
I tuoi ricordi e le tue foto, da sfogliare come un libro.|Your memories and photos, to leaf through like a book.
I tuoi dati al sicuro|Keeping your data safe
Ogni tanto, e prima di ogni aggiornamento, tocca Salva backup.|Now and then, and before every update, tap Save backup.
Dall'ingranaggio scegli il tuo amico e la musica, mandi un feedback e rivedi questo tutorial.|With the gear you choose your friend and music, send feedback and replay this tutorial.
Sempre con te|Always with you
Toccami per aprire il fumetto. Tieni premuto 3 secondi su qualsiasi cosa e te la spiego. Buon raccolto!|Tap me to open my bubble. Press and hold anything for 3 seconds and I'll explain it. Happy harvesting!
¤ di ¤|¤ of ¤
Iniziamo!|Let's start!
La linea mostra quanto è piena una giornata: più si colora, più cose ci sono.|The line shows how full a day is: the more it fills, the more there is to do.
Verde scuro: impegni obbligatori. Verde medio: attività da coltivare. Verde chiaro: attività extra. Dorato: viaggi.|Dark green: fixed commitments. Medium green: activities to grow. Light green: extra activities. Gold: travel.
Se diventa rossa la giornata è molto piena. Quando è quasi tutta vuota è una giornata di relax.|If it turns red, the day is very full. When it's nearly empty, it's a relaxing day.
Tengo già da parte il tempo per dormire e mangiare.|I've already set aside time for sleeping and eating.
Insieme|Together
insieme|together
Trascinala sopra un'altra voce dello stesso giorno se le fai nello stesso momento. Puoi anche toccarla e scegliere.|Drag it onto another item of the same day if you do them at the same time. You can also tap it and choose.
Fatte insieme|Done together
Fatte insieme · contano ¤|Done together · counts ¤
contano ¤|counts ¤
Separa|Separate
Il tempo si conta una volta sola, quello della più lunga. Con Separa tornano divise.|Time counts only once, using the longest one. Separate splits them again.
Promemoria con o senza data. Non occupano tempo nel programma.|Reminders with or without a date. They take no time in the schedule.
Grafico delle valutazioni|Ratings chart
Come sono cambiate nel tempo le barrette di una singola attività.|How one activity's ratings have changed over time.
La pianta|The plant
Qualche curiosità di botanica sulla pianta di questa attività.|A few botany facts about this activity's plant.
Le cose messe da parte. Non entrano nel programma e puoi ripristinarle.|Things set aside. They stay off the schedule and you can restore them.
Mette in pausa per un periodo, per esempio per le vacanze.|Pauses it for a while, for example during holidays.
La toglie dal programma senza cancellarla.|Takes it off the schedule without deleting it.
Copia questa attività extra in un nuovo giorno. Quella già salvata resta dov'è.|Copies this extra activity to a new day. The saved one stays where it is.
Scrivi cosa ti piace o cosa cambieresti. Si apre la tua posta: il messaggio parte solo quando premi Invia.|Write what you like or would change. Your email opens: the message is sent only when you press Send.
Il tuo amico|Your friend
Sono qui per ricordarti le attività di oggi, dirti se è il caso di riposare e raccontarti cosa noto. Toccami per aprire o chiudere il fumetto.|I'm here to remind you of today's activities, tell you when to rest and share what I notice. Tap me to open or close the bubble.
Qui trovi suoni, musica, la scelta del tuo amico, il tutorial, le categorie e le barrette.|Here are sounds, music, your friend, the tutorial, categories and ratings.
Musica di sottofondo|Background music
Accende, spegne o regola la musichina.|Turns the music on or off, or adjusts it.
Accende o spegne i suoni dei tocchi. La musica ha il suo pulsante.|Turns tap sounds on or off. Music has its own button.
È il compagno che ti sta accanto. Gli altri amici arriveranno con le loro immagini.|The companion by your side. More friends will arrive with their pictures.
La giornata in corso: cose da fare, faccina del giorno, ricordi e attività extra.|Today: things to do, your mood, memories and extra activities.
Il mese intero. Tocca un giorno per aprire il suo elenco.|The whole month. Tap a day to open its list.
Qui aggiungi le attività da coltivare e gli impegni obbligatori.|Add activities to grow and fixed commitments here.
I prossimi sette giorni e quanto sono pieni.|The next seven days and how full they are.
Giardino, grafici, torte, umore e best e worst.|Garden, charts, moods, best and worst.
I tuoi ricordi, da sfogliare come un libro.|Your memories, to leaf through like a book.
Porta a oggi un'attività dei prossimi giorni. Se l'hai già fatta raccogli subito il fagiolino.|Brings an upcoming activity to today. If you've already done it, you harvest the bean right away.
Le creaturine del giorno|The day's little creatures
Ognuna ti ha accompagnato in un'attività. Toccala per leggere quale.|Each one joined you in an activity. Tap it to see which.
Segna che questa attività extra l'hai fatta. Tocca di nuovo per togliere la spunta.|Marks this extra activity as done. Tap again to remove the tick.
Segna che non è andata: non occupa tempo e non entra nei grafici.|Marks that it didn't happen: it takes no time and isn't in the charts.
Segna che l'hai fatta. Le attività da coltivare ti danno un fagiolino e annaffiano la loro pianta.|Marks it as done. Activities to grow give you a bean and water their plant.
Sposta l'attività in un altro giorno, sempre a partire da domani.|Moves the activity to another day, from tomorrow on.
L'attività viene saltata e non sarà riprogrammata. La sua pianta non riceve acqua.|The activity is skipped and won't be rescheduled. Its plant gets no water.
Toglie la scelta fatta e riporta tutto com'era.|Undoes your choice and puts things back.
Apre le barrette di Com'è andata. Sono sempre facoltative.|Opens the How did it go sliders. They're always optional.
Le barrette|The sliders
Da 0, per niente, a 100, tantissimo. Salvo solo quelle che muovi.|From 0, not at all, to 100, very much. I only save the ones you move.
La faccina del giorno|Face of the day
Scegli come ti senti. Serve per il grafico dell'umore e per quello che noto sulle attività.|Choose how you feel. It feeds the mood chart and what I notice about activities.
Raggruppa le attività extra e colora la loro torta. Puoi cambiarle quando vuoi.|Groups extra activities and colours their chart. Change them whenever you like.
Categorie|Categories
Cambia nome e colore, aggiungi o elimina le categorie delle attività extra.|Change names and colours, add or delete extra activity categories.
Quanto pensi che duri. Lo uso per tenere equilibrate le giornate.|How long you think it takes. I use it to keep days balanced.
I minuti per andare e tornare. Si aggiungono al tempo occupato della giornata.|Minutes there and back. They add to the day's busy time.
Cose come la spesa, un giretto o lo studio. Non danno fagiolini, ma contano nel tempo e nei grafici.|Things like shopping, a stroll or studying. They give no beans, but count in your time and charts.
Gli orari che non si spostano, come lavoro o accademia. Il programma ci gira intorno.|Times that don't move, like work or classes. The schedule works around them.
Categoria dell'attività|Activity category
Quando posso, evito di mettere nello stesso giorno due attività della stessa categoria.|When I can, I avoid putting two activities of the same category on one day.
Cerco di non mettere insieme troppe attività impegnative.|I try not to put too many demanding activities together.
Se lo spazio è poco, sistemo prima quelle con priorità alta.|When space is tight, I place high priority ones first.
Attività da coltivare|Activities to grow
Scegli quante volte in un periodo vuoi farla: la distribuisco io. Ognuna ha la sua pianta.|Choose how often you want to do it: I'll spread it out. Each has its own plant.
Ridistribuisci|Rearrange
Rimette in ordine le attività da domani in poi. La giornata di oggi resta com'è.|Rearranges activities from tomorrow on. Today stays as it is.
I prossimi giorni|The coming days
Ogni riga o colonna è un giorno. Toccalo per aprirlo nel calendario.|Each row or column is a day. Tap it to open it in the calendar.
Un giorno del calendario|A calendar day
Le lineette sono gli impegni, la faccina è il tuo umore, i quadratini le attività extra. Tocca per aprire.|Lines are commitments, the face is your mood, squares are extra activities. Tap to open.
Il giardino|The garden
Ogni attività è una pianta. Scorri per esplorare. Ogni Fatto la annaffia; dopo 3 rinvii di fila appassisce, dopo 10 muore.|Each activity is a plant. Scroll to explore. Every Done waters it; after 3 postponements in a row it wilts, after 10 it dies.
La torta mostra quanto tempo va in ogni categoria delle attività extra.|The chart shows how much time goes to each extra activity category.
Una tua giornata media: impegni, attività da coltivare, extra, viaggi e tempo libero.|Your average day: commitments, activities, extras, travel and free time.
Tutte le faccine che hai scelto. Più una faccina è in alto, più la giornata è andata bene.|All the faces you've chosen. The higher the face, the better the day.
Confronto faccine e barrette. Sono coincidenze nei tuoi dati, non per forza cause.|I compare faces and ratings. These are coincidences in your data, not necessarily causes.
Andamento|Trends
Le medie delle barrette, settimana per settimana.|Rating averages, week by week.
Il mese giorno per giorno|The month day by day
In verde i fagiolini, in giallo le attività extra fatte.|Beans in green, extra activities done in yellow.
Salva backup|Save backup
Crea una copia di tutti i tuoi dati. Fallo ogni tanto e prima di ogni aggiornamento.|Creates a copy of all your data. Do it now and then and before every update.
Ripristina|Restore
Ricarica una copia salvata. Sostituisce i dati presenti nell'app.|Loads a saved copy. It replaces the data in the app.
Il diario|The diary
Sfoglia con le frecce o con il dito.|Turn pages with the arrows or your finger.
Ricordi|Memories
Salva un pensiero o una foto: li ritrovi nel diario.|Save a thought or a photo: you'll find them in the diary.
Il riassunto di oggi, con le creaturine che ti hanno accompagnato.|Today's summary, with the little creatures who joined you.
Gli impegni e le attività di oggi. La linea mostra quanto è piena la giornata.|Today's commitments and activities. The line shows how full the day is.
Scegli la faccina che somiglia alla tua giornata.|Pick the face that matches your day.
I numeri del mese scelto: fagiolini, attività extra e giorni attivi.|The chosen month in numbers: beans, extra activities and active days.
Quante volte hai fatto ogni attività nel mese scelto.|How many times you did each activity in the chosen month.
Quante volte e per quanto tempo, nel mese scelto.|How often and for how long, in the chosen month.
Qui salvi e ripristini la copia dei tuoi dati.|Save and restore a copy of your data here.
Pulsante|Button
Fa parte di "§". Un tocco normale lo attiva.|Part of "§". A normal tap activates it.
Questo è il riquadro "§".|This is the "§" box.
Una piccola struttura per una vita in fiore. Tieni premuto su un pulsante o un riquadro e ti spiego a cosa serve.|A little structure for a life in bloom. Press and hold a button or box and I'll explain it.
Seme|Seed
Germoglio|Sprout
Piantina|Young plant
Bocciolo|Bud
Fiore|Flower
Fiore rigoglioso|Lush bloom
Secca|Dried out
Margherita|Daisy
Tulipano|Tulip
Girasole|Sunflower
Rosellina|Little rose
Campanula|Bellflower
Cactus|Cactus
Fragolina|Little strawberry
Alberello in fiore|Little blossom tree
Soffione|Dandelion
Pomodorino|Cherry tomato
Funghetti|Little mushrooms
Carotina|Little carrot
Stellina|Little Star
È l'alba|It's dawn
È giorno|It's daytime
È notte|It's night
Tramonto|Sunset
Pianta il tuo primo seme|Plant your first seed
Il tuo giardino con ¤ piante|Your garden with ¤ plants
Scorri il prato e tocca una pianta per vedere come sta.|Scroll the meadow and tap a plant to see how it's doing.
sta appassendo|wilting
Prossima crescita tra ¤|Next growth in ¤
Pianta un nuovo seme|Plant a new seed
Annaffiature: ¤|Waterings: ¤
Rinvii di fila: ¤|Postponed in a row: ¤
Scopri la pianta|Discover the plant
¤: un po' d'acqua per la tua pianta!|¤: a little water for your plant!
Pausa dal §|Paused from §
Pausa dal § al §|Paused from § to §
In pausa fino al §|Paused until §
In pausa|Paused
Impegno|Commitment
Attività|Activities
Non c'è ancora niente da sospendere 🌱|There's nothing to pause yet 🌱
Scegli almeno una cosa da sospendere.|Choose at least one thing to pause.
La pausa può iniziare da oggi in poi.|A break can start today or later.
La data di fine deve venire dopo quella di inizio.|The end date must be after the start date.
La metto in archivio? Non entrerà più nel programma, ma potrai ripristinarla.|Archive it? It will leave the schedule, but you can restore it.
Vuoi eliminare definitivamente questo impegno?|Permanently delete this commitment?
Fai insieme a un'altra attività|Do together with another activity
Scegli con che cosa la fai nello stesso momento:|Choose what you do at the same time:
Non c'è nient'altro da unire in questo giorno.|There's nothing else to combine on this day.
L'avviso nell'app arriva mentre l'app è aperta. Per riceverlo anche quando è chiusa, dopo il salvataggio usa “Nel calendario del telefono”.|The in-app reminder arrives while the app is open. To be reminded when it's closed too, after saving use “Add to phone calendar”.
Per avere un avviso scegli prima una data.|To get a reminder, choose a date first.
Scrivi che cosa devi fare 🌱|Write what you need to do 🌱
L'orario dell'avviso è già passato, quindi non suonerà. Salvo lo stesso?|The reminder time has passed, so it won't go off. Save anyway?
Vuoi eliminare questa cosa da fare?|Delete this to-do?
Avviso:|Reminder:
Nel calendario del telefono|Add to phone calendar
Con una data|With a date
Quando vuoi|Whenever you like
Non c'è niente in sospeso. 🌿|Nothing pending. 🌿
Completate (¤)|Completed (¤)
＋ Cosa da fare in questo giorno|＋ To-do on this day
Promemoria: ¤|Reminder: ¤
Apri il file scaricato e aggiungilo al calendario.|Open the downloaded file and add it to your calendar.
Non ci sono ancora valutazioni per questa attività. Segnala come fatta e tocca Valuta.|No ratings for this activity yet. Mark it as done and tap Rate.
Aggiungi un'attività e valutala: qui comparirà il suo grafico.|Add an activity and rate it: its chart will appear here.
In basso le medie da 0 a 100. Tocca i nomi delle barrette per mostrarle o nasconderle.|Averages from 0 to 100 are below. Tap the rating names to show or hide them.
Valutazioni nel tempo|Ratings over time
Non riesco a leggere le foto: backup non creato. Riprova.|I can't read the photos: no backup created. Try again.
Questo file non è un backup valido di Little by Little.|This isn't a valid Little by Little backup.
Il backup sostituirà tutti i dati presenti ora in questa app. Continuo?|The backup will replace all data now in this app. Continue?
Non riesco a ripristinare le foto. I dati attuali non sono stati modificati.|I can't restore the photos. Your current data hasn't changed.
🌱 Backup ripristinato!|🌱 Backup restored!
`;
const locale=()=>data.lang==="en"?"en-GB":"it-IT";
const flat=s=>s.replace(/\s+/g," ").trim();
const EN=new Map(), EN_RULES=[];
EN_TEXT.trim().split("\n").forEach(line=>{
  const cut=line.indexOf("|"), it=flat(line.slice(0,cut)), en=line.slice(cut+1).trim();
  if(!/[§¤]/.test(it)) { if(!EN.has(it)) EN.set(it,en); return; }
  const kinds=it.match(/[§¤]/g);
  const re=new RegExp("^"+it.split(/[§¤]/).map(p=>p.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("((?:(?! · ).)+?)")+"$");   // una parte non scavalca mai il " · "
  EN_RULES.push({re,kinds,en,weight:it.replace(/[§¤]/g,"").length});
});
EN_RULES.sort((a,b)=>b.weight-a.weight);   // prima le frasi più precise
function frequencyEN(s) {
  const m=s.match(/^(\d+) (volta|volte) ogni (?:(\d+) )?(giorno|giorni|settimana|settimane|mese|mesi|anno|anni)$/);
  if(!m) return null;
  const unit={gio:"day",set:"week",mes:"month",ann:"year"}[m[4].slice(0,3)];
  return `${m[1]==="1"?"once":m[1]==="2"?"twice":m[1]+" times"} every ${m[3]?`${m[3]} ${unit}s`:unit}`;
}
function toEnglish(text) {   // null = non so tradurlo
  const s=flat(text);
  if(!s) return null;
  if(EN.has(s)) return EN.get(s);
  const freq=frequencyEN(s);
  if(freq) return freq;
  if(s.startsWith("Miao! ")) return "Meow! "+(toEnglish(s.slice(6))??s.slice(6));
  for(const rule of EN_RULES) {
    const m=s.match(rule.re);
    if(!m) continue;
    let n=0;
    return rule.en.replace(/[§¤]/g,()=>{ const part=m[n+1], translate=rule.kinds[n++]==="§"; return translate?(toEnglish(part)??part):part; });
  }
  const today=s.match(/^(Oggi ci sono: (.+?)\.|Oggi non c'è ancora niente\.) È (.+)\.$/);
  if(today) {
    const list=today[2]?.replace("impegni obbligatori","fixed commitments").replace("attività da coltivare","activities to grow")
      .replace("attività extra","extra activities").replace("viaggi","travel");
    const day={"una giornata piena":"a full day","una giornata equilibrata":"a balanced day","una giornata di relax":"a relaxing day"}[today[3]]||today[3];
    return `${list?`Today: ${list}.`:"There's nothing today yet."} It's ${day}.`;
  }
  const symbol=s.match(/^([＋✓✗↩↻✎×▶←📌🌱🌿☐]\s*)(.+)$/u);
  if(symbol) { const rest=toEnglish(symbol[2]); if(rest!==null) return symbol[1]+rest; }
  const weekday=s.match(/^(Lun|Mar|Mer|Gio|Ven|Sab|Dom) (\d{1,2})$/);
  if(weekday) return `${EN.get(weekday[1])} ${weekday[2]}`;
  // descrizioni dei grafici: "Voce 29%, Voce 6%" oppure "Voce: 45m", "data: Faccina"
  if(/\d+%$/.test(s)) {
    let known=false;
    const parts=s.split(", ").map(p=>p.replace(/^(.+?)( <?\d+%)$/,(m,name,n)=>{ if(!EN.has(name)) return m; known=true; return EN.get(name)+n; }));
    if(known) return parts.join(", ");
  }
  const pair=s.match(/^(.+?): ([^:]+)$/);
  if(pair && EN.has(pair[1]) && /\d/.test(pair[2])) return `${EN.get(pair[1])}: ${toEnglish(pair[2])??pair[2]}`;
  if(pair && EN.has(pair[2]) && /\d{4}/.test(pair[1])) return `${pair[1]}: ${EN.get(pair[2])}`;
  if(s.includes(" · ")) {
    let changed=false;
    const parts=s.split(" · ").map(p=>{ const t=toEnglish(p); if(t!==null) changed=true; return t??p; });
    if(changed) return parts.join(" · ");
  }
  if(s.startsWith("· ")) { const rest=toEnglish(s.slice(2)); if(rest!==null) return "· "+rest; }
  if(s.endsWith(" ·")) { const rest=toEnglish(s.slice(0,-2)); if(rest!==null) return rest+" ·"; }
  return null;
}
const untranslated=new Set();   // serve nei controlli per scovare testi dimenticati
function tr(text) {
  if(data.lang!=="en" || !text) return text;
  const whole=toEnglish(text);
  if(whole!==null) return text.match(/^\s*/)[0]+whole+text.match(/\s*$/)[0];
  if(text.includes("\n")) return text.split("\n").map(line=>flat(line)?tr(line):line).join("\n");
  if(/[a-zàèéìòù]{3}/i.test(text)) untranslated.add(flat(text));
  return text;
}
const written=new WeakMap();
function translateText(node) {
  const parent=node.parentElement;
  if(!parent || parent.closest('[translate="no"], script, style, textarea') || written.get(node)===node.nodeValue) return;
  // le scelte senza "value" devono conservare il valore italiano, quello salvato nei dati
  if(parent.tagName==="OPTION" && !parent.hasAttribute("value")) parent.setAttribute("value",parent.textContent);
  const out=tr(node.nodeValue);
  written.set(node,out);
  if(out!==node.nodeValue) node.nodeValue=out;
}
const ATTRIBUTES=["placeholder","aria-label","title","alt"];
function translateAttributes(element) {
  if(element.closest('[translate="no"]') && element.tagName!=="OPTION") return;
  ATTRIBUTES.forEach(name=>{
    const value=element.getAttribute(name);
    if(!value || element["en_"+name]===value) return;
    const out=tr(value); element["en_"+name]=out;
    if(out!==value) element.setAttribute(name,out);
  });
}
function translateTree(root) {
  if(root.nodeType===3) { translateText(root); return; }
  if(root.nodeType!==1) return;
  translateAttributes(root);
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()) node.nodeType===3?translateText(node):translateAttributes(node);
}
function startTranslation() {
  document.documentElement.lang=data.lang==="en"?"en":"it";
  if(data.lang!=="en") return;
  ["alert","confirm","prompt"].forEach(kind=>{ const native=window[kind].bind(window); window[kind]=(message,...rest)=>native(tr(String(message)),...rest); });
  translateTree(document.body);
  new MutationObserver(changes=>changes.forEach(c=>{
    if(c.type==="childList") c.addedNodes.forEach(translateTree);
    else if(c.type==="characterData") translateText(c.target);
    else translateAttributes(c.target);
  })).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRIBUTES});
}
function setLanguage(language) {
  if((data.lang||"it")===language) return;
  data.lang=language; saveData(); location.reload();   // si ricarica per applicare tutto in modo pulito
}

migrate();
startTranslation();

// All'apertura (e quando torni sull'app) completa da solo i giorni che mancano
function refresh() { rememberHistory(); upgradePlan(); showPlanMessage(buildPlan(false)); saveData(); renderAll(); }
document.addEventListener("visibilitychange",()=>{ if(!document.hidden) { refresh(); checkReminders(); } });
setInterval(()=>{ renderCat(); if(lightNow().id!==gardenLight) renderGarden(); },5*60*1000);
dragScroll(el("gardenMini").parentElement,e=>{ openGarden(e.target.closest(".plot")?.dataset.id||null); });
dragScroll(el("gardenBig").parentElement);
scheduleButterfly(4000);
updateSoundButton();
updateMusicButton();
refresh();
firstTutorial();
setInterval(checkReminders,30000);
setTimeout(checkReminders,1500);
document.getElementById("headerIcon").src=ICONS.app01;
