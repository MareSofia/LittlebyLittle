/* --------------------------------------------------
   DATI
-------------------------------------------------- */
const STORAGE_KEY = "beanflow_data_v1";   // stessa chiave: i tuoi dati restano

let DAY_START = 7*60;     // le attività vengono programmate dalle 07:00...
let DAY_END = 22*60;      // ...alle 22:00
const BUFFER = 15;          // pausa prima e dopo ogni impegno (minuti)
const MAX_PER_DAY = 240;    // massimo di minuti extra al giorno
const HORIZON = 35;         // il planner prepara i prossimi 35 giorni

// Carico giornaliero: 24 ore - 10 per dormire e mangiare
const AVAILABLE = (24-10)*60;
const LITTLE_FREE = 120;   // la linea diventa rossa solo con meno di 2 ore libere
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
  {id:"polipetto",name:"Polipetto",code:"pol"},{id:"fiorellino",name:"Fiorellino",code:"flo"},{id:"conchiglia",name:"Conchiglia",code:"con"},{id:"pulcino",name:"Pulcino",code:"chk"},
  {id:"falena",name:"Falena",code:"fal"},{id:"pianeti",name:"Pianeti",code:"pla"},{id:"volpina",name:"Volpina",code:"vol"},
  {id:"pinguino",name:"Pinguino",code:"pin"},{id:"unicorno",name:"Unicorno",code:"uni"},
  {id:"cagnolino",name:"Cagnolino",code:"dog"},{id:"riccetto",name:"Riccetto",code:"ric"},{id:"cricetino",name:"Cricetino",code:"ham"}];
const friend=()=>FRIENDS.find(f=>f.id===data.friend && f.code) || FRIENDS[0];
let chickShell=Math.random()<.5;   // il pulcino a volte ha il guscio, a volte no
const friendIcon=()=>ICONS[friend().code==="chk"?(chickShell?"chk07":"chk06"):friend().code+"06"];
const isCat=()=>friend().code==="cat";
const say=text=>`${voiceOf().call} ${text}`;   // ogni amico ha il suo verso
const range = p => Object.keys(ICONS).filter(k=>k.startsWith(p)).sort();
const bos=(a,b)=>range("bos").slice(a-1,b);
// ordine nell'elenco unico: prima i fagiolini, poi gli animaletti, poi il cibo, infine oggetti e simboli
const BEANS=[...["att","base","dif","esp","ext","ris","sta","nat"].flatMap(range),"mood06"];
const ANIMALS=[...range("bos"),...range("ani"),...range("pic"),...range("tav"),...range("mix"),...range("cat"),...range("dog"),...range("ham"),...range("ric"),...range("cpb"),
  ...range("chk"),...range("pin"),...range("ran"),...range("pol"),...range("uni"),...range("vol"),...range("fal"),...range("con"),...range("gru"),...range("stu"),...range("cos"),
  ...range("bal"),...range("mar"),...range("pet")];
const FOOD=[...range("fod"),...range("dol")];
const OBJECTS=[...range("ele"),...range("flo"),...range("spr"),...range("cas"),...range("sky"),...range("pla")];
const CREATURE_GROUPS=[["Fagiolini",BEANS],["Animaletti",ANIMALS],["Cibo",FOOD],["Oggetti e simboli",OBJECTS]].map(([t,ids])=>[t,[...new Set(ids)].filter(id=>ICONS[id])]);

const dayLong = ["Lunedì","Martedì","Mercoledì","Giovedì","Venerdì","Sabato","Domenica"];
const dayShort = ["Lun","Mar","Mer","Gio","Ven","Sab","Dom"];

const pickers = {
  activity:{id:"emojiPicker",selected:"att01"},
  spont:{id:"spontPicker",selected:"ext03"},
  rename:{id:"renamePicker",selected:"ext03"}
};

let openDay = null;       // giorno con la tendina aperta
let folderOpen = false;
let editingId = null;     // attività che stai modificando
let currentMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let data = loadData();
Object.assign(ICONS,data.customIcons||{});

function defaultData() {   // veil e todoFolders sono arrivati con le ultime novità
  return {activities:[],fixed:[],plan:{},logs:{},moods:{},spontaneous:{},fixedNotes:{},memories:{},garden:{},
    extraCats:[{id:"c1",name:"Benessere personale",color:"#7fb77e"},{id:"c2",name:"Benessere sociale",color:"#ee9ab0"},
               {id:"c3",name:"Impegni pratici",color:"#e9b653"}],
    fixedDone:{},ratings:{},fixedHistory:{},fixedTimes:{},notes:[],routine:null,missSince:"",gardenSpots:{},since:"",schema:0,askRatings:true,friend:"gattino",todos:[],together:{}};
}
function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? {...defaultData(), ...JSON.parse(saved)} : defaultData();
  } catch(e) { return defaultData(); }
}
function saveData() {
  try { const text=JSON.stringify(data); localStorage.setItem(STORAGE_KEY, text); trackHistory(text); }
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
const activeExtras=key=>extrasOn(key).filter(x=>!extraMissed(key,x));   // quelle "non fatte" non occupano tempo
function activityById(id) { return data.activities.find(a=>a.id===id); }
const isPausedOn=(item,key)=>(item.pauses||[]).some(p=>key>=p.from && (!p.to || key<=p.to));
const isActiveOn=(item,key)=>!item.archived && !isPausedOn(item,key);
function fixedFor(date) {
  const key=dateKey(date);
  // per i giorni passati vale la copia di allora: modificare un orario non riscrive la storia
  const list=key<dateKey(new Date()) && data.fixedHistory?.[key]
    ? data.fixedHistory[key] : data.fixed.filter(f=>Number(f.day)===weekIndex(date) && isActiveOn(f,key));
  const own=data.fixedTimes?.[key];   // orari cambiati solo per quel giorno
  return list.map(f=>own?.[f.id]?{...f,...own[f.id]}:f).sort((a,b)=>a.start.localeCompare(b.start));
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
/* creaturina del calendario: tutte stesse dimensioni, appoggiate sulla stessa linea */
function miniFit(item) {
  const id=item?.icon, b=typeof ICON_BOX!=="undefined"&&ICON_BOX[id];
  if(!ICONS[id]||!b) return iconHTML(item,"mini");
  const k=1/Math.max(b[2]-b[0],b[3]-b[1]), cx=(b[0]+b[2])/2;
  return `<span class="mini miniFit"><img src="${ICONS[id]}" alt="" style="width:${(k*100).toFixed(1)}%;left:${((0.5-k*cx)*100).toFixed(1)}%;top:${((1-k*b[3])*100).toFixed(1)}%"></span>`;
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
  return shownTasks(key).filter(x=>x.status==="done");
}
function setStatus(key,id,status) {
  const item=mergePlanAndLogs(key).find(x=>x.id===id);
  if(!item) return;
  const logs=data.logs[key] ||= [];
  const old=logs.find(x=>x.id===id);
  // spuntando un giorno passato, per la pianta vale quel giorno
  const at=key<dateKey(new Date())?parseDate(key).getTime()+86399000:Date.now();
  if(old) Object.assign(old,{status,at}); else logs.push({...item,status,at});
  if(status!=="done") delete data.ratings["a:"+id];
  saveData(); renderAll();
  playSound(status==="done"?"done":status==="skipped"?"flop":"pop");
}
function markDone(key,id) {
  if(key>dateKey(new Date())) { alert("Questo giorno non è ancora arrivato"); return; }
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
const around=(start,end,travel,flex=false)=>[start-Math.ceil(travel/2),end+Math.ceil(travel/2),flex];
const isFlex=t=>!!activityById(t.activityId)?.flex;   // tempo indicativo: si può incastrare di più
function busyIntervals(date,tasks) {   // il viaggio è diviso metà prima e metà dopo
  const key=dateKey(date), shared=sharedOn(key,dayItems(key,tasks));
  tasks=tasks.filter(t=>!shared.noTime.has("a:"+t.id));
  return fixedFor(date).filter(f=>!shared.noTime.has("f:"+f.id)).map(f=>around(toMin(f.start),toMin(f.end),travelOf(f)))
    .concat(tasks.filter(t=>t.time).map(t=>around(toMin(t.time),toMin(t.time)+minutesOf(t),travelOf(t),isFlex(t))))
    .concat(activeExtras(key).filter(x=>x.time && x.duration && !shared.noTime.has("e:"+x.id))
      .map(x=>around(toMin(x.time),toMin(x.time)+x.duration,travelOf(x))));
}

// Primo orario libero, partendo dal momento preferito. null = non c'è posto
function findSlot(date,duration,pref,tasks,travel=0,byHand=false,flex=false) {
  const now=new Date();
  const key=dateKey(date), todayKey=dateKey(now);
  if(key<todayKey || (!byHand && busyDay(key))) return null;
  let min=DAY_START;
  if(key===todayKey) min=Math.max(min,Math.ceil((now.getHours()*60+now.getMinutes()+10)/15)*15);

  const windows={morning:[0,12*60],afternoon:[12*60,18*60],evening:[18*60,24*60]};
  const picks=String(pref||"any").split(",").filter(p=>windows[p]);   // anche più di una fascia
  const wanted={morning:9*60,afternoon:14*60,evening:18*60+30};
  const busy=busyIntervals(date,tasks), half=Math.ceil(travel/2);
  if(!byHand) quietSlots().forEach(q=>busy.push([toMin(q.from),toMin(q.to),true]));
  const free=[];
  for(let s=Math.ceil((min+half)/15)*15; s+duration+half<=DAY_END; s+=15) {
    if(busy.every(([a,b,soft])=>{ const gap=flex||soft?0:BUFFER; return s+duration+half+gap<=a || s-half>=b+gap; })) free.push(s);
  }
  if(!free.length) return null;
  const inside=s=>!picks.length || picks.some(p=>s>=windows[p][0] && s<windows[p][1]);
  const score=s=>(inside(s)?0:10000) + (picks.length?Math.min(...picks.map(p=>Math.abs(s-wanted[p]))):Math.abs(s-10*60));
  free.sort((a,b)=>score(a)-score(b));
  return {time:toTime(free[0]), preferred:inside(free[0])};
}

// Quanto pesa un giorno: serve per distribuire in modo equilibrato
const planWeight=(t,min)=>isFlex(t)?Math.round(min*.75):min;
// chi consuma energia va dove c'è più riserva; chi ne dà, nei giorni più faticosi
function energyScore(a,w) {
  const d=energyOf(a,null);
  return d<0 ? Math.max(0,w.net)*6 : d>0 ? -Math.min(150,Math.max(0,w.net))*3 : 0;
}
function dayWeight(date,tasks) {
  const key=dateKey(date), shared=sharedOn(key,dayItems(key,tasks));
  const time=(ref,v)=>shared.noTime.has(ref)?0:v, way=(ref,v)=>shared.noTravel.has(ref)?0:v;
  const extra=tasks.reduce((s,t)=>s+time("a:"+t.id,planWeight(t,minutesOf(t)))+way("a:"+t.id,travelOf(t)),0)
    +activeExtras(key).reduce((s,x)=>s+time("e:"+x.id,x.duration||0)+way("e:"+x.id,travelOf(x)),0);
  const fixed=fixedFor(date).reduce((s,f)=>s+time("f:"+f.id,toMin(f.end)-toMin(f.start))+way("f:"+f.id,travelOf(f)),0);
  const hard=tasks.filter(t=>activityById(t.activityId)?.intensity==="high").length;
  const net=-tasks.reduce((s,t)=>s+energyOf(activityById(t.activityId),null),0);   // energia consumata, in più o in meno
  return {extra,hard,net,score:extra+fixed*0.4};
}
// quante ALTRE attività della stessa categoria (Corpo, Mente, Spirito...) ci sono già
function sameCategory(a,tasks) {
  if(!a || a.category==="Altro") return 0;
  return tasks.filter(t=>t.activityId!==a.id && activityById(t.activityId)?.category===a.category).length;
}

function newTask(a,time) {
  return {id:uid(),activityId:a.id,name:a.name,icon:a.icon,emoji:a.emoji,
          duration:a.duration,unit:a.unit,travel:travelOf(a),...(a.travelUse?{travelUse:{...a.travelUse}}:{}),time,status:"pending"};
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
let clearBusyManual=false;   // quando crei un impegno che occupa i giorni, via anche le attività messe a mano
function buildPlan(full,newId=null) {
  const today=dateKey(new Date());
  if(full) {
    Object.keys(data.plan).filter(k=>k>today || (k===today && busyDay(k))).forEach(k=>{
      // restano quelle spostate a mano, a meno che ora si sovrappongano a un impegno
      const date=parseDate(k);
      const clash=x=>{
        if(!x.time) return false;
        const [a,b]=around(toMin(x.time),toMin(x.time)+minutesOf(x),travelOf(x));
        return busyIntervals(date,[]).concat(quietSlots().map(q=>[toMin(q.from),toMin(q.to)])).some(([c,d])=>a<d && b>c);
      };
      const removed=new Set(mergePlanAndLogs(k).filter(x=>x.status==="pending" && !isGrouped(k,"a:"+x.id) &&
        (!x.moved || (!x.manual && (clash(x) || busyDay(k))) || (clearBusyManual && busyDay(k)))).map(x=>x.id));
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
  unplaced=[];
  jobs.forEach(({a,c,from,to})=>{
    if(!between(from>c.key?c.key:from,c.endKey).some(d=>isActiveOn(a,d.key))) return;
    const pick=candidates=>{
      const options=[];
      candidates.filter(day=>isActiveOn(a,day.key)).forEach(day=>{
        const w=dayWeight(day.date,day.tasks);
        // se ci sta in un viaggio non occupa altro tempo
        const ride=day.key===today?null:travelWindow(day.date,a,day.tasks);
        if(!ride && w.extra+planWeight({activityId:a.id},minutesOf(a))+travelOf(a)>MAX_PER_DAY) return;
        const slot=ride?{time:ride.time,preferred:true,during:ride.ref}
          :findSlot(day.date,minutesOf(a),a.time,day.tasks,travelOf(a),false,!!a.flex);
        if(!slot) return;
        const same=day.tasks.filter(t=>t.activityId===a.id).length;
        const outside=day.key<from || day.key>to;     // fuori dalla sua parte di ciclo
        options.push({day,slot,score:same*100000 + sameCategory(a,day.tasks)*50000 + (outside?20000:0)
          + (slot.preferred?0:300) + w.score + (slot.during?-1000:0)
          + (w.extra===0?-400:0) + (a.intensity==="high"?w.hard*250:0) + energyScore(a,w)});
      });
      return options.sort((x,y)=>x.score-y.score)[0];
    };
    // sceglie in tutto il ciclo: meglio categorie diverse, poi ripetizioni ben distanziate
    const best=pick(between(c.key>today?c.key:today,c.endKey).filter(d=>d.key>today || todayOpen(a)));
    if(!best) { missing[a.name]=(missing[a.name]||0)+1; unplaced.push({a,c}); return; }
    const task={...newTask(a,best.slot.time),cycle:c.key};
    if(best.slot.during) Object.assign(task,{during:best.slot.during,travel:0});
    best.day.tasks.push(task);
    (data.plan[best.day.key] ||= []).push(task);
  });
  data.plannedUntil=lastKey;
  saveData();
  return missing;
}

function showPlanMessage(missing) {
  const list=Object.entries(missing).filter(([n])=>!data.activities.some(a=>a.name===n && secretActivity(a)))
    .map(([n,c])=>`${n} (${c}×)`).join(", ");
  document.getElementById("plannerMessage").textContent = list
    ? `🌿 Programma aggiornato. Non ho trovato posto per: ${list}.`
    : "🌿 Il tuo programma è aggiornato, senza sovrapposizioni con i tuoi impegni.";
  document.getElementById("solveButton").hidden=!list;
}
function generatePlan() {
  if(!data.activities.length) {
    alert("Prima aggiungi qualche attività nella sezione Attività");
    goView("activities"); return;
  }
  showPlanMessage(buildPlan(true));
  renderAll();
  if(pendingSolutions().length) startSolving();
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
    if(w.extra+planWeight(item,minutesOf(item))+travelOf(item)>MAX_PER_DAY) continue;
    const slot=findSlot(date,minutesOf(item),a?.time,tasks,travelOf(item),false,!!a?.flex);
    if(!slot) continue;
    const same=tasks.some(t=>t.activityId===item.activityId);
    options.push({date,k,slot,score:(same?100000:0)+sameCategory(a,tasks)*50000+(slot.preferred?0:300)+w.score+i*60+energyScore(a,w)});
  }
  if(!options.length) { alert("Non ho trovato uno spazio libero nei prossimi giorni."); return; }
  options.sort((x,y)=>x.score-y.score);
  const best=options[0];

  (data.plan[best.k] ||= []).push({...item,id:uid(),time:best.slot.time,status:"pending",moved:true,replaced:false,during:undefined,travel:a?travelOf(a):travelOf(item)});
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
  const before=currentView();
  if(!goingBack && before!==name && !touring()) { viewTrail.push(before); viewAhead.length=0; if(viewTrail.length>30) viewTrail.shift(); }
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
  document.getElementById(name+"View").classList.add("active");
  document.querySelectorAll(".nav button").forEach(b=>b.classList.toggle("active",b===button));
  updateBack(); renderAll();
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
const travelUseText=x=>{
  const u=x.travelUse; if(!u) return "";
  const names=useValues(u).map(v=>u.type==="act"?activityById(v):{name:v}).filter(a=>a && !secretActivity(a)).map(a=>a.name);
  return names.length?`utile per: ${names.join(", ")}`:"";
};
const travelText=x=>travelOf(x)?[`viaggio ${hours(travelOf(x))}`,travelUseText(x)].filter(Boolean).join("\n· "):"";
const fixedSkipped=(key,id)=>(data.fixedSkipped?.[key]||[]).includes(id);
function skipFixed(key,id,skip=true) {
  const list=data.fixedSkipped[key] ||= [];
  if(skip && !list.includes(id)) list.push(id);
  if(!skip) data.fixedSkipped[key]=list.filter(x=>x!==id);
  if(!data.fixedSkipped[key].length) delete data.fixedSkipped[key];
  if(skip) data.fixedDone[key]=(data.fixedDone[key]||[]).filter(x=>x!==id);
  saveData(); renderAll(); playSound(skip?"pop":"save");
}
function fixedHTML(f,key="") {
  const note=noteOf(f.name), done=(data.fixedDone[key]||[]).includes(f.id);
  const past=key && key<=dateKey(new Date());
  const skipped=key && fixedSkipped(key,f.id);
  return `<div class="fixedItem taskCard ${skipped?"skippedFixed":""}" ${key?`data-skip="${key}:${escapeHTML(f.id)}"`:""} style="background:${escapeHTML(f.color||"#e9e5d8")}">
    <div class="sideCol"><div class="activityEmoji" aria-hidden="true">📌</div>${key?timeSlotMark:""}</div>
    <div class="activityInfo"><b translate="no">${escapeHTML(f.name)}</b>${skipped?` <span class="tag missedTag">Saltata</span>`:""}
    <div class="small">${[`${f.start} – ${f.end}`,travelText(f)].filter(Boolean).join(" · ")}</div>
    ${note?`<div class="noteText small" translate="no">${escapeHTML(note)}</div>`:""}</div>
    ${skipped?`<div class="cardTools">${moreMenu(`s:${key}:${f.id}`,`<button class="secondary" onclick="skipFixed('${key}','${f.id}',false)">Rimetti in programma</button>`)}</div>`
    :past?`<div class="cardTools">${tick(done,done?`undoFixed('${key}','${f.id}')`:`doneFixed('${key}','${f.id}')`)}
      ${done?moreMenu(`i:${key}:${f.id}`,`<button class="moveButton" onclick="doneFixed('${key}','${f.id}')">${data.ratings[`f:${f.id}:${key}`]?"Valutazione ✓":"Valuta"}</button>`):""}</div>`:""}</div>`;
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
  const v=view(item), status=item.status||"pending", missed=isOverdue(key,item);
  const meta=[showDay?formatDate(parseDate(key)):"", item.time||"", `${isFlex(item)?"≈ ":""}${item.duration||30} ${item.unit||"min"}`, travelText(item),
    item.rest?"rimanente":item.partial?"fatta in parte":"", duringLabel(key,item)]
    .filter(Boolean).join(" · ");
  const call=fn=>`${fn}('${key}','${item.id}')`;
  // una voce spostata non si può riattivare, altrimenti si sdoppia
  const moved=status==="skipped" && (item.replaced || item.givenUp);
  let menu="";
  if(status==="pending") menu=`<button class="moveButton" onclick="${call("reschedule")}">↻ Ricalcola</button>
      <button class="skipButton" onclick="${call("skipItem")}">Non recuperare</button>`;
  if(status==="done") menu=`<button class="moveButton" onclick="${call("rateItem")}">${data.ratings["a:"+item.id]?"Valutazione ✓":"Valuta"}</button>`;
  if(status==="skipped" && !moved) menu=`<button class="secondary" onclick="${call("undoDone")}">Rimetti in programma</button>`;
  const state=moved?`<span class="tag">${item.givenUp?"Rinuncia":"Spostata"}</span>`:status==="skipped"?`<span class="tag">Non recuperata</span>`
    :missed?`<span class="tag missedTag">Non fatto</span>`:"";
  return `<div class="activityItem taskCard ${status}">
    <div class="sideCol"><div class="activityEmoji">${iconHTML(v)}</div>${status==="skipped"?"":timeSlotMark}</div>
    <div class="activityInfo"><div class="activityName" translate="no">${escapeHTML(v.name)}</div>
    <div class="activityMeta">${meta}</div>${state}</div>
    <div class="cardTools">${moved?"":tick(status==="done",call(status==="done"?"undoDone":"markDone"))}
      ${menu?moreMenu(`i:${key}:${item.id}`,menu):""}</div></div>`;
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
  saveData(); renderAll(); if(data.moods[key]) tourDid("mood");
}

// ogni creaturina del giorno, toccata, dice in quale attività ti ha accompagnato
function companionsHTML(key) {
  const list=beansOf(key).map(view).concat(shownExtras(key).filter(isDone));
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
    +(shownExtras(today).some(isDone) ? ` · ${shownExtras(today).filter(isDone).length} extra` : "");

  const all=shownTasks(today);
  const rows=fixedFor(date).map(f=>({ref:"f:"+f.id,html:fixedHTML(f,today)}))
    .concat(all.map(x=>({ref:"a:"+x.id,html:taskHTML(today,x)})))
    .concat(shownExtras(today).map(s=>({ref:"e:"+s.id,extra:true,html:extraHTML(today,s)})));
  const stacked=stackDay(today,rows);
  let html=stacked.filter(r=>!r.extra).map(r=>r.html).join("")+(showRest(today)?restHTML(today):"");
  if(!all.length && !showRest(today)) html+=`<p class="small">Nessuna attività programmata. Puoi generare la tua settimana dal Planner</p>`;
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
/* ricerca: i giorni in cui l'hai fatta restano a colori, gli altri diventano grigi */
let calHits=null;
function calSearchNames() {
  const names=new Map();
  data.activities.filter(a=>!isHidden(a.id)).forEach(a=>names.set(nameKey(a.name),{name:a.name,kind:"a",id:a.id}));
  Object.values(data.spontaneous).flat().filter(x=>!secret(x)).forEach(x=>{ if(!names.has(nameKey(x.name))) names.set(nameKey(x.name),{name:x.name,kind:"e",id:nameKey(x.name)}); });
  return names;
}
function runCalSearch() {
  const q=nameKey(el("calSearch").value.trim()), names=calSearchNames();
  el("calSearchX").hidden=!q;
  let hit=names.get(q);
  if(!hit && q.length>=2) { const part=[...names.entries()].filter(([k])=>k.includes(q)); if(part.length===1) hit=part[0][1]; }
  if(!hit) { calHits=null; el("calHits").hidden=true; renderCalendar(); return; }
  const dates=new Set();
  if(hit.kind==="a") allItems().filter(x=>x.activityId===hit.id && x.status==="done").forEach(x=>dates.add(x.date));
  Object.entries(data.spontaneous).forEach(([day,list])=>list.forEach(x=>{ if(nameKey(x.name)===nameKey(hit.name) && isDone(x)) dates.add(day); }));
  allItems().filter(x=>hit.kind==="e" && nameKey(x.name)===hit.id && x.status==="done").forEach(x=>dates.add(x.date));
  calHits={name:hit.name,dates};
  const list=[...dates].sort().reverse();
  el("calHitsSummary").textContent=list.length?`Giorni in cui l'hai fatta: ${list.length}`:"Non l'hai ancora fatta";
  el("calHitsList").innerHTML=list.map(k=>`<button class="secondary hitDay" onclick="goToDay('${k}')">${escapeHTML(formatDate(parseDate(k)))}</button>`).join("");
  el("calHits").hidden=false; el("calHits").open=false;
  renderCalendar();
}
function clearCalSearch() { el("calSearch").value=""; runCalSearch(); }
function goToDay(key) { const d=parseDate(key); currentMonth=new Date(d.getFullYear(),d.getMonth(),1); openDay=key; renderCalendar(); el("calendarGrid").scrollIntoView({behavior:"smooth"}); }
function renderCalendar() {
  el("calSearchList").innerHTML=[...calSearchNames().values()].map(x=>`<option value="${escapeHTML(x.name)}"></option>`).join("");
  const grid=document.getElementById("calendarGrid");
  grid.innerHTML=dayShort.map(d=>`<div class="weekday">${d}</div>`).join("");
  document.getElementById("monthTitle").textContent=
    currentMonth.toLocaleDateString(locale(),{month:"long",year:"numeric"});

  const y=currentMonth.getFullYear(), m=currentMonth.getMonth();
  const offset=weekIndex(new Date(y,m,1)), total=new Date(y,m+1,0).getDate();
  const cells=Math.ceil((offset+total)/7)*7;
  let openRow=false;

  const lanes=eventLanes();
  for(let i=0;i<cells;i++) {
    const n=i-offset+1;
    if(n<1||n>total) grid.insertAdjacentHTML("beforeend",`<div class="day empty"></div>`);
    else {
      const date=new Date(y,m,n), key=dateKey(date), beans=beansOf(key), mood=data.moods[key];
      if(key===openDay) openRow=true;
      const cell=document.createElement("button");
      cell.className="day"+(key===openDay?" selected":"")+(key===dateKey(new Date())?" today":"")+(calHits?(calHits.dates.has(key)?" calHit":" calDim"):"");
      cell.setAttribute("aria-label",`${formatDate(date)}, ${beans.length} fagiolini, ${shownExtras(key).length} attività extra`);
      cell.setAttribute("aria-expanded",key===openDay);
      const bottom = mood
        ? `<div class="beanCount">${beans.length?`${beans.length} ${iconHTML({icon:"base01"},"countIco")}`:""}</div>`
        : `<div class="beanDots">${beans.slice(0,4).map(b=>`<span class="miniWrap" data-name="${escapeHTML(view(b).name)}">${miniFit(view(b))}</span>`).join("")}${beans.length>4?`<span>+${beans.length-4}</span>`:""}</div>`;
      const notes=todosOn(key).filter(t=>!t.done && !isLong(t)), spans=spansHTML(lanes,date);
      if(spans.label) cell.classList.add("hasLabel");
      const holBg=holidayStyle(key);
      if(holBg) { cell.classList.add("holiday"); cell.style.background=holBg; cell.title=holidaysOn(key).join(", "); }
      cell.innerHTML=`<span class="dayNumber">${n}</span>${notes.length?`<span class="todoMark" title="Cose da fare">${notes.length}</span>`:""}${data.fixedSkipped[key]?.length?`<span class="skipMark" title="Impegno saltato"></span>`:""}${spans.html}
        <div class="fixedLines">${fixedFor(date).slice(0,3).map(f=>
          `<i style="background:${escapeHTML(f.color||"#e9e5d8")}" title="${escapeHTML(f.name)}"></i>`).join("")}</div>
        ${marksOn(key).length?`<div class="markDots">${marksOn(key).slice(0,5).map(m=>m.kind==="birthday"?`<b class="bday" title="${escapeHTML(markName(m))}">🎂</b>`:`<i style="background:${escapeHTML(m.color)}" title="${escapeHTML(markName(m))}"></i>`).join("")}</div>`:""}
        ${moodHTML(mood,"bigMood")}${bottom}
        ${shownExtras(key).length?`<div class="extraDots" title="${shownExtras(key).length} attività extra">${shownExtras(key).slice(0,5).map(x=>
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
/* --------------------------------------------------
   BOLLINI COLORATI E COMPLEANNI SUL CALENDARIO
-------------------------------------------------- */
const PENCIL=`<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>`;
const MARK_COLORS=["#e8828f","#f2a65a","#f1d36b","#8fcf8f","#6fc3c9","#7fa6e0","#b79be0","#d9a0c7"];
function markHits(m,key) {
  if(key<m.date) return false; if(key===m.date) return true;
  const r=m.repeat || (m.yearly?{n:1,unit:"y"}:null); if(!r) return false;
  const a=parseDate(m.date), b=parseDate(key), n=Math.max(1,r.n||1), days=Math.round((b-a)/864e5);
  if(r.unit==="d") return days%n===0;
  if(r.unit==="w") return days%(7*n)===0;
  const months=(b.getFullYear()-a.getFullYear())*12+b.getMonth()-a.getMonth();
  const dayOk=b.getDate()===Math.min(a.getDate(),new Date(b.getFullYear(),b.getMonth()+1,0).getDate());
  if(r.unit==="mo") return dayOk && months%n===0;
  return dayOk && b.getMonth()===a.getMonth() && (b.getFullYear()-a.getFullYear())%n===0;
}
/* --------------------------------------------------
   FESTE ISTITUZIONALI DEL PAESE (secondo la lingua, o a scelta)
-------------------------------------------------- */
const LANG_COUNTRY={it:"it",en:"uk",fr:"fr",es:"es",de:"de",zh:"cn"};
// Several holiday calendars can be active together (data.holidayCountries); "" / empty = the language's country.
const holidayCountries=()=>{ const l=(data.holidayCountries||[]).filter(c=>HOLIDAYS[c]); return l.length?l:[LANG_COUNTRY[lang()]||"it"]; };
const holidayCountry=()=>holidayCountries()[0];
function easterOf(y) {
  const a_=y%19,b=Math.floor(y/100),c_=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h_=(19*a_+b-d-g+15)%30,
    i=Math.floor(c_/4),k=c_%4,l=(32+2*e+2*i-h_-k)%7,m=Math.floor((a_+11*h_+22*l)/451),mo=Math.floor((h_+l-7*m+114)/31),da=(h_+l-7*m+114)%31+1;
  return new Date(y,mo-1,da);
}
const plusDays=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
function nthDow(y,m,dow,n) {   // n-esimo giorno della settimana del mese (n=-1: l'ultimo)
  if(n>0) { const first=new Date(y,m,1), shift=(dow-first.getDay()+7)%7; return new Date(y,m,1+shift+(n-1)*7); }
  const last=new Date(y,m+1,0); return new Date(y,m,last.getDate()-((last.getDay()-dow+7)%7));
}
const lunarCache={};
function lunarHolidays(y) {   // capodanno cinese e altre feste lunari, dal calendario cinese del browser
  if(lunarCache[y]) return lunarCache[y];
  const out={};
  try {
    const f=new Intl.DateTimeFormat("en-u-ca-chinese",{month:"numeric",day:"numeric",timeZone:"Asia/Shanghai"});   // il calendario cinese conta i giorni a Pechino
    for(let d=new Date(y,0,1);d.getFullYear()===y;d=plusDays(d,1)) {
      const p=Object.fromEntries(f.formatToParts(new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate(),4))).map(x=>[x.type,x.value]));
      if(!/^\d+$/.test(p.month||"")) continue;   // salta i mesi bisestili
      out[p.month+"-"+p.day]=new Date(d);
    }
  } catch(e) {}
  // date ufficiali verificate: il calendario del browser a volte sbaglia di un giorno
  const CNY={2024:"02-10",2025:"01-29",2026:"02-17",2027:"02-06",2028:"01-26",2029:"02-13",2030:"02-03",2031:"01-23",2032:"02-11",2033:"01-31",2034:"02-19",2035:"02-08",2036:"01-28",2037:"02-15",2038:"02-04",2039:"01-24",2040:"02-12"};
  const DRAGON={2024:"06-10",2025:"05-31",2026:"06-19",2027:"06-09",2028:"05-28",2029:"06-16",2030:"06-05"};
  const MOON={2024:"09-17",2025:"10-06",2026:"09-25",2027:"09-15",2028:"10-03",2029:"09-22",2030:"09-12"};
  const at=md=>{ const [m,d]=md.split("-").map(Number); return new Date(y,m-1,d); };
  if(CNY[y]) { out["1-1"]=at(CNY[y]); out["1-15"]=plusDays(out["1-1"],14); }
  if(DRAGON[y]) out["5-5"]=at(DRAGON[y]);
  if(MOON[y]) out["8-15"]=at(MOON[y]);
  return lunarCache[y]=out;
}
const HOLIDAYS={
  it:y=>{ const E=easterOf(y); return [[new Date(y,0,1),"Capodanno"],[new Date(y,0,6),"Epifania"],[E,"Pasqua"],[plusDays(E,1),"Lunedì dell'Angelo"],[new Date(y,3,25),"Festa della Liberazione"],[new Date(y,4,1),"Festa dei lavoratori"],[new Date(y,5,2),"Festa della Repubblica"],[new Date(y,7,15),"Ferragosto"],[new Date(y,10,1),"Ognissanti"],[new Date(y,11,8),"Immacolata Concezione"],[new Date(y,11,25),"Natale"],[new Date(y,11,26),"Santo Stefano"]]; },
  fr:y=>{ const E=easterOf(y); return [[new Date(y,0,1),"Jour de l'An"],[E,"Pâques"],[plusDays(E,1),"Lundi de Pâques"],[new Date(y,4,1),"Fête du Travail"],[new Date(y,4,8),"Victoire 1945"],[plusDays(E,39),"Ascension"],[plusDays(E,50),"Lundi de Pentecôte"],[new Date(y,6,14),"Fête nationale"],[new Date(y,7,15),"Assomption"],[new Date(y,10,1),"Toussaint"],[new Date(y,10,11),"Armistice 1918"],[new Date(y,11,25),"Noël"]]; },
  es:y=>{ const E=easterOf(y); return [[new Date(y,0,1),"Año Nuevo"],[new Date(y,0,6),"Reyes Magos"],[plusDays(E,-2),"Viernes Santo"],[E,"Domingo de Pascua"],[new Date(y,4,1),"Fiesta del Trabajo"],[new Date(y,7,15),"Asunción"],[new Date(y,9,12),"Fiesta Nacional de España"],[new Date(y,10,1),"Todos los Santos"],[new Date(y,11,6),"Día de la Constitución"],[new Date(y,11,8),"Inmaculada Concepción"],[new Date(y,11,25),"Navidad"]]; },
  de:y=>{ const E=easterOf(y); return [[new Date(y,0,1),"Neujahr"],[plusDays(E,-2),"Karfreitag"],[E,"Ostersonntag"],[plusDays(E,1),"Ostermontag"],[new Date(y,4,1),"Tag der Arbeit"],[plusDays(E,39),"Christi Himmelfahrt"],[plusDays(E,50),"Pfingstmontag"],[new Date(y,9,3),"Tag der Deutschen Einheit"],[new Date(y,11,25),"Erster Weihnachtstag"],[new Date(y,11,26),"Zweiter Weihnachtstag"]]; },
  uk:y=>{ const E=easterOf(y); return [[new Date(y,0,1),"New Year's Day"],[plusDays(E,-2),"Good Friday"],[E,"Easter Sunday"],[plusDays(E,1),"Easter Monday"],[nthDow(y,4,1,1),"Early May bank holiday"],[nthDow(y,4,1,-1),"Spring bank holiday"],[nthDow(y,7,1,-1),"Summer bank holiday"],[new Date(y,11,25),"Christmas Day"],[new Date(y,11,26),"Boxing Day"]]; },
  us:y=>[[new Date(y,0,1),"New Year's Day"],[nthDow(y,0,1,3),"Martin Luther King Jr. Day"],[nthDow(y,1,1,3),"Presidents' Day"],[nthDow(y,4,1,-1),"Memorial Day"],[new Date(y,5,19),"Juneteenth"],[new Date(y,6,4),"Independence Day"],[nthDow(y,8,1,1),"Labor Day"],[nthDow(y,9,1,2),"Columbus Day"],[new Date(y,10,11),"Veterans Day"],[nthDow(y,10,4,4),"Thanksgiving"],[new Date(y,11,25),"Christmas Day"]],
  cn:y=>{ const L=lunarHolidays(y), out=[[new Date(y,0,1),"元旦"],[new Date(y,3,Math.floor((y%100)*0.2422+4.81)-Math.floor(((y%100)-1)/4)),"清明节"],[new Date(y,4,1),"劳动节"],[new Date(y,9,1),"国庆节"]];
    if(L["1-1"]) { out.push([L["1-1"],"春节"],[plusDays(L["1-1"],-1),"除夕"]); }
    if(L["1-15"]) out.push([L["1-15"],"元宵节"]);
    if(L["5-5"]) out.push([L["5-5"],"端午节"]);
    if(L["8-15"]) out.push([L["8-15"],"中秋节"]);
    return out; }
};
const HOL_BG=["#ffd9d9","#ffe6c7","#fff3b8","#dff2bd","#c9efd8","#c4eeec","#cde3fb","#d6d6f9","#e8d3f6","#f8d0e8","#f1dcc6","#dbe6c9"];
const HOL_DOT=["#e8828f","#f2a65a","#e6c14a","#8fcf8f","#5fbf86","#6fc3c9","#7fa6e0","#9a9be0","#b79be0","#e08fc0","#c9976a","#97b36a"];
const holNames={};
function holidayIdx(name) {   // ogni festa del paese ha il suo colore, sempre lo stesso
  for(const c of holidayCountries()) { holNames[c] ||= (HOLIDAYS[c]?.(2027)||[]).map(x=>x[1]);
    const i=holNames[c].indexOf(name); if(i>=0) return i%HOL_BG.length; }
  let h=0; for(const ch of name) h=(h*31+ch.charCodeAt(0))%997; return h%HOL_BG.length;
}
const holidayBg=name=>HOL_BG[holidayIdx(name)], holidayDot=name=>HOL_DOT[holidayIdx(name)];
function holidayStyle(key) {
  const l=holidaysOn(key); if(!l.length) return "";
  const cols=l.map(holidayBg);
  return cols.length===1?cols[0]:`linear-gradient(135deg,${cols.map((c,i)=>`${c} ${Math.round(i/cols.length*100)}% ${Math.round((i+1)/cols.length*100)}%`).join(",")})`;
}
const holidayCache={};
function holidaysOn(key) {
  if(data.holidayOff) return [];
  const y=Number(key.slice(0,4)), out=[];
  holidayCountries().forEach(country=>{
    const ck=country+y;
    if(!holidayCache[ck]) { const map={}; (HOLIDAYS[country]?.(y)||[]).forEach(([d,name])=>{ const k=dateKey(d); (map[k] ||= []).push(name); }); holidayCache[ck]=map; }
    (holidayCache[ck][key]||[]).forEach(n=>{ if(!out.includes(n)) out.push(n); });
  });
  return out;
}
function setHolidayOn(on) { data.holidayOff=!on; saveData(); renderCalendar(); }
function setHolidayCountries() {
  data.holidayCountries=[...document.querySelectorAll("#holidayCountries input:checked")].map(c=>c.value);
  saveData(); renderCalendar(); applyFestive();
}
function renderHolidaySettings() {
  const box=el("holidayCountries"); if(!box) return;
  const names={it:"Italia",fr:"Francia",es:"Spagna",de:"Germania",uk:"Regno Unito",us:"Stati Uniti",cn:"Cina"}, on=new Set(data.holidayCountries||[]);
  box.innerHTML=Object.keys(HOLIDAYS).map(c=>`<label class="checkLine"><input type="checkbox" value="${c}" ${on.has(c)?"checked":""} onchange="setHolidayCountries()"> ${names[c]||c}</label>`).join("");
}
function setFestOn(on) { data.festOff=!on; saveData(); applyFestive(); }

/* --------------------------------------------------
   FESTIVE DECORATIONS (today only) + New Year fireworks
-------------------------------------------------- */
function festKindToday(d=new Date()) {
  const y=d.getFullYear(), k=dateKey(d), E=easterOf(y), md=k.slice(5);
  if(md>="12-31"||md<="01-02") return "newyear";
  if(md>="12-20"&&md<="12-26") return "christmas";
  if(k>=dateKey(plusDays(E,-3)) && k<=dateKey(plusDays(E,1))) return "easter";
  if(md>="10-28"&&md<="10-31") return "halloween";
  if(md==="02-14") return "valentine";
  return "";
}
const FEST_ART={christmas:["🎄","⭐","🎁","🔔","❄️"],newyear:["🎉","✨","🥂","🎊","⭐"],easter:["🐣","🌷","🥚","🐰","🌼"],halloween:["🎃","🦇","🕸️","👻","🍬"],valentine:["💖","🌹","💌","💕","✨"]};
let fwTimer=0;
function applyFestive() {
  const kind=data.festOff?"":festKindToday(), root=document.documentElement;
  ["christmas","newyear","easter","halloween","valentine"].forEach(f=>root.classList.toggle("fest-"+f,f===kind));
  let layer=document.getElementById("festLayer");
  if(!kind) { layer?.remove(); document.getElementById("fireworks")?.remove(); cancelAnimationFrame(fwTimer); return; }
  if(!layer) { layer=document.createElement("div"); layer.id="festLayer"; layer.setAttribute("aria-hidden","true"); document.body.prepend(layer); }
  const art=FEST_ART[kind];
  layer.innerHTML=`<div class="festGarland">${Array.from({length:14},(_,i)=>`<span style="animation-delay:${(i%5)*.3}s">${art[i%art.length]}</span>`).join("")}</div>`
    +Array.from({length:10},(_,i)=>`<span class="festFall" style="left:${i*10+3}%;animation-duration:${9+i%4*3}s;animation-delay:${-i*1.7}s">${art[(i+2)%art.length]}</span>`).join("");
  if(kind==="newyear") startFireworks(); else { document.getElementById("fireworks")?.remove(); cancelAnimationFrame(fwTimer); }
}
function startFireworks() {
  let cv=document.getElementById("fireworks"); if(cv) return;
  cv=document.createElement("canvas"); cv.id="fireworks"; cv.setAttribute("aria-hidden","true"); document.body.prepend(cv);
  const ctx=cv.getContext("2d"), P=[]; let last=0;
  const fit=()=>{ cv.width=innerWidth; cv.height=innerHeight; }; fit(); addEventListener("resize",fit);
  const burst=()=>{ const x=cv.width*(.15+Math.random()*.7), y=cv.height*(.1+Math.random()*.4), hue=Math.random()*360, n=36;
    for(let i=0;i<n;i++) { const a=i/n*6.283, v=1.5+Math.random()*2.5; P.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1,hue}); } };
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const loop=t=>{
    if(!document.getElementById("fireworks")) return;
    if(!document.hidden && !reduce) {
      ctx.clearRect(0,0,cv.width,cv.height);
      if(t-last>900) { burst(); last=t; }
      for(let i=P.length-1;i>=0;i--) { const p=P[i]; p.x+=p.vx; p.y+=p.vy; p.vy+=.03; p.vx*=.99; p.life-=.012;
        if(p.life<=0) { P.splice(i,1); continue; }
        ctx.globalAlpha=p.life; ctx.fillStyle=`hsl(${p.hue},90%,55%)`; ctx.beginPath(); ctx.arc(p.x,p.y,2.2,0,6.283); ctx.fill(); }
    }
    fwTimer=requestAnimationFrame(loop);
  };
  fwTimer=requestAnimationFrame(loop);
}
function marksOn(key) {
  const list=(data.marks||[]).filter(m=>markHits(m,key));
  holidaysOn(key).forEach(name=>list.push({id:"h:"+name,kind:"holiday",label:name,color:holidayDot(name),virtual:true}));
  if(data.birthday && data.birthday.slice(5)===key.slice(5) && key>=data.birthday) list.push({id:"me",kind:"birthday",label:"Il tuo compleanno",color:"#f2a0b8",virtual:true});
  return list;
}
const markName=m=>m.kind==="holiday" ? m.label : m.kind==="birthday" ? (m.virtual?m.label:`Compleanno${m.label?" di "+m.label:""}`) : (m.label||(m.kind==="event"?"Evento":"Bollino"));
const UNIT_NAMES={d:["giorno","giorni"],w:["settimana","settimane"],mo:["mese","mesi"],y:["anno","anni"]};
function markUnitLabels(keep) {
  const n=Math.max(1,Math.round(Number(el("markEvery").value)||1)), cur=keep||el("markUnit").value||"w", i=n===1?0:1;
  el("markUnit").innerHTML=Object.entries(UNIT_NAMES).map(([v,names])=>`<option value="${v}" ${v===cur?"selected":""}>${names[i]}</option>`).join("");
}
function markRepeatChanged() { el("markRepeatRow").hidden=!el("markRepeat").value; markUnitLabels(); }
function marksHTML(key) {
  const list=marksOn(key);
  return `<h3 style="margin-top:18px">Sul calendario</h3>${list.length?list.map(m=>`<div class="markRow"><i style="background:${escapeHTML(m.color)}"></i>
    <span translate="no">${m.kind==="birthday"?"🎂 ":m.kind==="holiday"?"🎉 ":""}${escapeHTML(markName(m))}</span>
    ${m.virtual?"":`<button class="roundEdit" aria-label="Modifica" onclick="openMark('${m.id}')">${PENCIL}</button>`}</div>`).join(""):`<p class="small">Nessun bollino in questo giorno.</p>`}
    <button class="secondary" style="margin-top:8px" onclick="openMark(null,'${key}')">＋ Bollini / compleanni / eventi</button>`;
}
let editingMark=null, markColor=MARK_COLORS[0];
function renderMarkColors() {
  el("markColors").innerHTML=MARK_COLORS.map(col=>`<button type="button" class="${col===markColor?"on":""}" style="background:${col}" aria-label="${col}" onclick="markColor='${col}';renderMarkColors()"></button>`).join("");
}
function markKindChanged() {
  const k=el("markKind").value;
  el("markLabelText").textContent=k==="birthday"?"Di chi è?":k==="event"?"Come si chiama l'evento?":"Per cosa? (facoltativo)";
  if(!editingMark && k==="birthday") { el("markRepeat").value="1"; el("markEvery").value=1; markRepeatChanged(); markUnitLabels("y"); }
}
function openMark(id=null,key=openDay||dateKey(new Date())) {
  editingMark=id?data.marks.find(m=>m.id===id):null;
  const m=editingMark;
  el("markTitle").textContent=m?"Cambia il segno":"Sul calendario";
  el("markKind").value=m?.kind||"dot"; el("markKind").disabled=!!m;
  el("markLabel").value=m?.label||""; markColor=m?.color||MARK_COLORS[0];
  el("markDate").value=m?.date||key;
  const rp=m?.repeat||(m?.yearly?{n:1,unit:"y"}:null);
  el("markRepeat").value=rp?"1":""; el("markEvery").value=rp?.n||1; markRepeatChanged(); markUnitLabels(rp?.unit||"w");
  el("markRemind").value=m && m.remind!==null && m.remind!==undefined ? String(m.remind) : "";
  el("markDelete").hidden=!m; markKindChanged(); renderMarkColors();
  el("markDialog").showModal(); el("markDialog").scrollTop=0; playSound("tap");
}
function saveMark() {
  const kind=el("markKind").value, label=el("markLabel").value.trim(), date=el("markDate").value;
  if(!date) { alert("Scegli un giorno."); return; }
  if(kind==="birthday" && !label) { alert("Scrivi di chi è il compleanno."); return; }
  if(kind==="event" && !label) { alert("Scrivi come si chiama l'evento."); return; }
  data.marks ||= [];
  const entry={id:editingMark?.id||uid(),kind,label,color:markColor,date,repeat:el("markRepeat").value?{n:Math.max(1,Math.round(Number(el("markEvery").value)||1)),unit:el("markUnit").value}:null,
    remind:el("markRemind").value===""?null:Number(el("markRemind").value),notified:""};
  if(editingMark) Object.assign(editingMark,entry); else data.marks.push(entry);
  if(entry.remind!==null && "Notification" in window && Notification.permission==="default") { try { Notification.requestPermission(); } catch(e) {} }
  saveData(); el("markDialog").close(); renderAll(); playSound("save");
}
function deleteMark() {
  if(!editingMark || !confirm("Tolgo questo segno dal calendario?")) return;
  data.marks=data.marks.filter(m=>m.id!==editingMark.id); saveData(); el("markDialog").close(); renderAll(); playSound("pop");
}
// avvisi dei segni: alle 9 del giorno (o del giorno prima)
function dueMarks() {
  const now=new Date(), out=[];
  (data.marks||[]).filter(m=>m.remind!==null && m.remind!==undefined).forEach(m=>{
    [0,1,2].forEach(n=>{
      const key=dateKey(addDays(now,n));
      if(!markHits(m,key)) return;
      const when=parseDate(key); when.setHours(9,0,0,0); when.setMinutes(when.getMinutes()-Number(m.remind));
      const stamp=key+":"+m.remind;
      if(when<=now && key>=dateKey(now) && m.notified!==stamp) out.push({m,stamp,key});
    });
  });
  return out;
}
// il compleanno di chi usa l'app: auguri e coriandoli
function setBirthday(value) { data.birthday=value||""; data.birthdaySeen=""; saveData(); renderCalendar(); }
function confetti(host=document.body,ms=5200) {
  const cv=document.createElement("canvas"); cv.className="confettiCanvas";
  cv.width=innerWidth; cv.height=innerHeight; host.appendChild(cv);
  const ctx=cv.getContext("2d"), cols=["#e8828f","#f2a65a","#f1d36b","#8fcf8f","#6fc3c9","#7fa6e0","#b79be0"];
  const reduce=matchMedia("(prefers-reduced-motion:reduce)").matches;
  const bits=Array.from({length:reduce?30:140},()=>({x:Math.random()*cv.width,y:-20-Math.random()*cv.height*.6,w:6+Math.random()*7,h:4+Math.random()*6,
    vy:2+Math.random()*3.2,vx:-1+Math.random()*2,r:Math.random()*6,vr:-.2+Math.random()*.4,c:cols[Math.floor(Math.random()*cols.length)]}));
  const t0=performance.now();
  (function frame(now){
    ctx.clearRect(0,0,cv.width,cv.height);
    bits.forEach(b=>{ b.x+=b.vx+Math.sin(b.y/40)*.6; b.y+=b.vy; b.r+=b.vr; ctx.save(); ctx.translate(b.x,b.y); ctx.rotate(b.r); ctx.fillStyle=b.c; ctx.fillRect(-b.w/2,-b.h/2,b.w,b.h); ctx.restore(); });
    if(now-t0<ms) requestAnimationFrame(frame); else cv.remove();
  })(t0);
}
function showBirthday(test=false) {
  const name=data.userName;
  el("birthdayBody").innerHTML=`<div class="overviewHead"><img src="${friendIcon()}" alt=""><div><h2>${escapeHTML(name?`Tanti auguri, ${name}!`:"Tanti auguri!")}</h2></div></div>
    <p class="notice">${escapeHTML(say("Oggi è un giorno speciale: ti auguro un compleanno pieno di cose belle!"))}</p>
    <p>Grazie di essere qui, un passetto alla volta.</p>`;
  if(test) el("settingsDialog").close();
  el("birthdayDialog").showModal(); el("birthdayDialog").scrollTop=0; playSound("done");
  confetti(el("birthdayDialog"));
}
const isBirthdayToday=()=>!!data.birthday && data.birthday.slice(5)===dateKey(new Date()).slice(5) && dateKey(new Date())>=data.birthday;
function renderRainbow() { document.body.classList.toggle("rainbow",isBirthdayToday()); }
function checkBirthday() {
  const now=new Date(), year=String(now.getFullYear());
  if(!data.birthday || data.birthday.slice(5)!==dateKey(now).slice(5) || data.birthdaySeen===year || document.hidden || touring() || document.querySelector("dialog[open]")) return;
  data.birthdaySeen=year; saveData(); showBirthday();
}
function renderDayDrawer(key) {
  const date=parseDate(key), today=dateKey(new Date()), beans=beansOf(key);
  // un unico elenco in ordine di orario
  const rows=stackDay(key,fixedFor(date).map(f=>({ref:"f:"+f.id,time:f.start,html:fixedHTML(f,key)}))
    .concat(shownTasks(key).map(x=>({ref:"a:"+x.id,time:x.time||"99",html:taskHTML(key,x)})))
    .concat(shownExtras(key).map(s=>({ref:"e:"+s.id,time:s.time||"99",html:extraHTML(key,s)})))
    .sort((a,b)=>a.time.localeCompare(b.time)));

  let html=`<div class="dayTitle"><h3 style="margin:0">${formatDate(date)}</h3>
      <button class="secondary" aria-label="Chiudi" onclick="openDay=null;renderCalendar()">▲</button></div>
    <p class="small">${beans.length===1?"1 fagiolino raccolto":beans.length+" fagiolini raccolti"}</p>
    ${companionsHTML(key)}
    ${loadHTML(key)}
    ${rows.length||showRest(key)?`<details class="dayFolder" ${folderOpen?"open":""} ontoggle="folderOpen=this.open"><summary>Attività</summary><div>${rows.map(r=>r.html).join("")}${showRest(key)?restHTML(key):""}</div></details>`
      :`<p class="small">Questo giorno è ancora un piccolo spazio vuoto.</p>`}`;
  if(data.memories[key]?.length) html+=`<button class="secondary diaryLink" onclick="openDiaryAt('${key}')">Pagina del diario</button>`;
  if(key<=today) html+=`<h3 style="margin-top:18px">Com'è andata?</h3><div class="moodPicker" id="dayMoodPicker"></div>
`;
  html+=dayTodosHTML(key);
  html+=marksHTML(key);
  html+=`<button class="primary" style="margin-top:14px" onclick="openExtra('${key}')">＋ Attività extra del giorno</button>`;
  document.getElementById("dayDrawer").innerHTML=html;
  if(key<=today) renderMoodPicker("dayMoodPicker",key);
  loadPhotos();
}

/* --------------------------------------------------
   SELETTORE ICONE
-------------------------------------------------- */
function renderPicker(name) {
  const p=pickers[name], mine=Object.keys(data.customIcons||{});
  const all=[...CREATURE_GROUPS.flatMap(g=>g[1]),...mine];
  document.getElementById(p.id).innerHTML=`<button type="button" class="secondary wide" onclick="pickMyImage('${name}')">＋ Aggiungi una mia immagine dalla galleria</button>${mine.includes(p.selected)?`<button type="button" class="skipButton wide" onclick="removeMyImage('${name}')">× Togli questa immagine</button>`:""}
    <div class="iconGrid">${all.map(id=>
    `<button type="button" class="emojiOption ${id===p.selected?"selected":""}" aria-label="Creaturina ${id}"
      onclick="chooseIcon('${name}','${id}',this)"><img src="${ICONS[id]}" alt="" loading="lazy"></button>`).join("")}</div>`;
}
let myImageFor=null;
function pickMyImage(name) { myImageFor=name; let i=el("myImageInput"); if(!i) { i=document.createElement("input"); i.type="file"; i.accept="image/*"; i.id="myImageInput"; i.hidden=true; i.onchange=()=>addMyImage(i.files[0]); document.body.appendChild(i); } i.value=""; i.click(); }
function addMyImage(file) {
  if(!file) return;
  const img=new Image(), url=URL.createObjectURL(file);
  img.onload=()=>{
    const S=220, side=Math.min(img.width,img.height), cv=document.createElement("canvas"); cv.width=cv.height=S;
    const ctx=cv.getContext("2d"); ctx.beginPath(); ctx.arc(S/2,S/2,S/2-3,0,Math.PI*2); ctx.clip();
    ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,S,S);
    ctx.setTransform(1,0,0,1,0,0); ctx.beginPath(); ctx.arc(S/2,S/2,S/2-3,0,Math.PI*2); ctx.lineWidth=5; ctx.strokeStyle="#7a5a3c"; ctx.stroke();
    URL.revokeObjectURL(url);
    const id="mine"+uid().slice(0,6); data.customIcons ||= {}; data.customIcons[id]=cv.toDataURL("image/webp",.85);
    ICONS[id]=data.customIcons[id]; saveData(); pickers[myImageFor].selected=id; renderPicker(myImageFor);
  };
  img.onerror=()=>{ URL.revokeObjectURL(url); alert("Non riesco ad aprire questa immagine."); };
  img.src=url;
}
function removeMyImage(name) {
  const id=pickers[name].selected; if(!data.customIcons?.[id]) return;
  if(!confirm("Tolgo questa immagine? Le attività che la usano torneranno a una creaturina.")) return;
  delete data.customIcons[id]; delete ICONS[id];
  data.activities.forEach(a=>{ if(a.icon===id) a.icon="att01"; });
  Object.values(data.spontaneous).flat().forEach(x=>{ if(x.icon===id) x.icon="ext03"; });
  pickers[name].selected=name==="activity"?"att01":"ext03"; saveData(); renderPicker(name); renderAll();
}
function chooseIcon(name,id,button) {
  pickers[name].selected=id;
  button.parentNode.querySelectorAll(".emojiOption").forEach(b=>b.classList.toggle("selected",b===button));
}

/* --------------------------------------------------
   ATTIVITÀ E IMPEGNI
-------------------------------------------------- */
const el=id=>document.getElementById(id);

function setFlex(flex) {
  el("activityFlex").value=flex?"1":"0";
  document.querySelectorAll("#flexChips button").forEach(b=>{ const on=(b.dataset.flex==="1")===!!flex; b.classList.toggle("selected",on); b.setAttribute("aria-pressed",on); });
}
function setForm(a) {
  const v=a||{name:"",frequency:"weekly",every:1,count:3,duration:30,unit:"min",time:"any",
              category:"Creatività",intensity:"medium",priority:"normal",start:dateKey(new Date())};
  setTravel("activity",travelOf(a));
  setTravelUse("activity",a?.travelUse); setFlex(a?.flex);
  const fields={activityName:"name",activityFrequency:"frequency",activityEvery:"every",activityCount:"count",
    activityDuration:"duration",activityDurationUnit:"unit",activityTime:"time",activityCategory:"category",
    activityIntensity:"intensity",activityPriority:"priority",activityStart:"start"};
  Object.entries(fields).forEach(([id,p])=>el(id).value=v[p]);
  el("activityEnergyMode").value=a?.energyMode||""; el("activityEnergy").value=a?.energy||20; syncEnergy();
  const id=v.icon||"att01";
  pickers.activity.selected=id;
  syncTimeChips();
  el("activityFormTitle").textContent=a?"Modifica attività":"Nuova attività";
  el("formMic").hidden=!!a;
  updateFrequencyHint();
}
function syncEnergy() { el("energyAmountBox").hidden=!el("activityEnergyMode").value; }
function ratingBase(info) {   // l'energia già indicata per questa attività o questa extra
  if(!info || typeof info.ref!=="string") return 0;
  const id=info.ref.slice(2);
  if(info.ref[0]==="e") { const s=Object.values(data.spontaneous).flat().find(x=>x.id===id); return energyOf(s,null); }
  const item=mergePlanAndLogs(info.date).find(x=>x.id===id);
  return energyOf(item&&activityById(item.activityId),null);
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
  if(!name) { alert("Scrivi il nome dell'attività"); return; }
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
    travel:getTravel("activity"), travelUse:getTravelUse("activity"), flex:el("activityFlex").value==="1",
    energyMode:el("activityEnergyMode").value, energy:el("activityEnergyMode").value?Math.max(1,Math.min(100,Math.round(Number(el("activityEnergy").value)||20))):0
  };
  let replan=false;
  let newId=null;
  if(editingId) {
    const a=activityById(editingId);
    const changed=["frequency","every","count","start","duration","unit","time","category","intensity","priority","travel"]
      .some(p=>(a[p]||0)!==(values[p]||0))
      || !!a.flex!==values.flex || JSON.stringify(a.travelUse||null)!==JSON.stringify(values.travelUse);
    replan=changed && !!(a.travelUse||values.travelUse);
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
  if(replan || values.travelUse) showPlanMessage(buildPlan(true));
  renderAll(); if(newId) tourDid("activity");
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
    .forEach(x=>Object.assign(x,{name:a.name,icon:a.icon,emoji:a.emoji,category:a.category,...(a.private?{private:true}:{})}));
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
  setTravel("fixed",travelOf(f)); setTravelUse("fixed",f.travelUse);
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
  const use=getTravelUse("fixed");
  const entries=days.map((day,i)=>({id:(i===0 && index>=0)?editingFixed:uid(),name,day,start,end,color,travel,...(use?{travelUse:{...use}}:{}),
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
  rememberHistory();
  applyRename(key,name);
  closeFixedForm(); saveData(); renderAll();
}
function applyRename(key,name) {
  const next=nameKey(name), note=data.fixedNotes[key];
  Object.values(data.ratings).forEach(r=>{ if(r.group==="f:"+key) Object.assign(r,{group:"f:"+next,name}); });
  data.fixed.forEach(f=>{ if(nameKey(f.name)===key) f.name=name; });
  if(note && next!==key) {   // se unisci due gruppi, le note restano entrambe
    data.fixedNotes[next]=[data.fixedNotes[next],note].filter(Boolean).join("\n");
    delete data.fixedNotes[key];
  }
  if(openGroups.delete(key)) openGroups.add(next);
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
        ${moreMenu("t:"+f.id,`<button class="secondary" onclick="openFixedForm('${f.id}')">✎ Modifica</button>
        <button class="skipButton" onclick="deleteFixed('${f.id}')">× Elimina</button>`)}</div>`).join("")}
      ${openNotes.has(key)
        ? `<div class="noteBox"><textarea rows="3" aria-label="Nota" placeholder="Scrivi una nota...">${escapeHTML(note)}</textarea>
           <button class="secondary" data-act="saveNote">Salva nota</button></div>`
        : note?`<div class="notice noteText" translate="no">${escapeHTML(note)}</div>`:""}
      <div class="groupTools"><button class="secondary" data-act="editAll">✎ Modifica tutti insieme</button>
        ${moreMenu("g:"+key,`<button class="secondary" data-act="add">＋ Aggiungi orario</button>
        <button class="secondary" data-act="rename">Rinomina</button>
        ${pauseButtons(rows[0],label=>`<button class="secondary" data-act="pause">${label}</button>`,label=>`<button class="secondary" data-act="resume">${label}</button>`)}
        <button class="secondary" data-act="archive">Archivia</button>
        ${openNotes.has(key)?"":`<button class="yellowButton" data-act="note">${note?"Modifica nota":"Aggiungi nota"}</button>`}`)}
      </div></details>`;
  }).join("") || `<p class="small">Nessun impegno obbligatorio inserito.</p>`;

  list.querySelectorAll("details").forEach(d=>{
    const key=d.dataset.key;
    d.addEventListener("toggle",()=>d.open?openGroups.add(key):openGroups.delete(key));
    d.querySelectorAll("[data-act]").forEach(b=>b.onclick=()=>({
      editAll:()=>openGroupEdit(key), add:()=>openFixedForm(null,groupName(key)), rename:()=>renameGroup(key),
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
  const shown=data.activities.filter(a=>!a.archived && !secretActivity(a));
  const actRow=a=>`
    <div class="listItem"><div style="display:flex;align-items:center;gap:10px">
      <div class="activityEmoji">${iconHTML(a)}</div>
      <div><b translate="no">${escapeHTML(a.name)}</b>
        <div class="small">${[frequencyLabel(a),`${a.duration} ${a.unit}`,travelText(a)].filter(Boolean).join(" · ")}</div>
        <span class="tag">${escapeHTML(a.category)}</span>${a.private?`<span class="tag">Riservata</span>`:""}${pauseBadge(a)}</div></div>
      ${moreMenu("a:"+a.id,`<button class="secondary" onclick="openChart('${a.id}')">Grafico</button>
      <button class="secondary" onclick="openActivityForm('${a.id}')">✎ Modifica</button>
      ${pauseButtons(a,label=>`<button class="secondary" onclick="openPause('a:${a.id}')">${label}</button>`,label=>`<button class="secondary" onclick="resumeItem('a:${a.id}')">${label}</button>`)}
      <button class="secondary" onclick="archiveItem('a:${a.id}')">Archivia</button>
      <button class="secondary" onclick="togglePrivate('${a.id}')">${a.private?"Non nasconderla più":"Nascondi"}</button>
      <button class="skipButton" onclick="deleteActivity('${a.id}')">× Elimina</button>`)}</div>`;
  const byCategory={}; shown.forEach(a=>(byCategory[a.category] ||= []).push(a));
  const catColor=name=>(typeof CATEGORY_COLORS!=="undefined"&&CATEGORY_COLORS[name])||"#a7c7a2";
  el("activityList").innerHTML = shown.length ? Object.entries(byCategory).map(([cat,list])=>foldHTML("a:"+cat,catColor(cat),cat,list.length,list.map(actRow).join(""))).join("")
    : `<p class="small">Non hai ${data.activities.length?"attività in corso":"ancora piantato nessuna attività"}.</p>`;

  renderFixedList(); renderArchive(); renderExtraList(); renderPauseList();
}
const openFolds=new Set();
function foldToggle(key,open) { open?openFolds.add(key):openFolds.delete(key); }
function foldHTML(key,color,title,count,inner) {
  return `<details class="catFold" data-fold="${escapeHTML(key)}" ${openFolds.has(key)?"open":""} ontoggle="foldToggle(this.dataset.fold,this.open)"><summary><i style="background:${escapeHTML(color)}"></i><b translate="no">${escapeHTML(title)}</b><span class="small">${count}</span></summary>${inner}</details>`;
}
function renderExtraList() {
  const groups=new Map();
  Object.keys(data.spontaneous).sort().forEach(k=>data.spontaneous[k].filter(x=>!secret(x)).forEach(x=>{
    const g=groups.get(nameKey(x.name)) || {count:0,done:0};
    Object.assign(g,{...x,count:g.count+1,done:g.done+(isDone(x)?1:0)}); groups.set(nameKey(x.name),g);
  }));
  const list=[...groups.entries()].sort((a,b)=>b[1].count-a[1].count);
  const byCat=new Map();
  list.forEach(([key,g])=>{ const k=catById(g.category).id; (byCat.get(k)||byCat.set(k,[]).get(k)).push([key,g]); });
  const row=([key,g])=>`
    <div class="listItem"><div style="display:flex;align-items:center;gap:10px">
      <div class="activityEmoji">${iconHTML(g)}</div>
      <div><b translate="no">${escapeHTML(g.name)}</b>
        <div class="small">${[g.count===1?"1 volta":`${g.count} volte`,g.duration?hours(g.duration):""].filter(Boolean).join(" · ")}</div>
        <span class="tag" style="background:${escapeHTML(catById(g.category).color)}33" translate="no">${escapeHTML(catById(g.category).name)}</span></div></div>
      <button class="roundEdit" aria-label="Modifica" data-group="${escapeHTML("e:"+key)}" onclick="openRename(this.dataset.group)">${PENCIL}</button></div>`;
  el("extraList").innerHTML=list.length?[...byCat].map(([cid,items])=>foldHTML("x:"+cid,catById(cid).color,catById(cid).name,items.length,items.map(row).join(""))).join("")
    : `<p class="small">Non hai ancora aggiunto attività extra.</p>`;
}


/* --------------------------------------------------
   LA BATTERIA DELL'ENERGIA: si ricarica ogni mattina
-------------------------------------------------- */
/* --------------------------------------------------
   RIPOSO: se il giorno è troppo faticoso compare un'ora di pausa, da spuntare
-------------------------------------------------- */
const REST_AT=80, REST_MIN=60, REST_GIVES=30;
function dayDrain(key) {   // energia consumata in tutto il giorno (programma e extra fatte)
  let net=0;
  mergePlanAndLogs(key).filter(x=>x.status!=="skipped" && x.activityId).forEach(x=>{ net-=energyOf(activityById(x.activityId),data.ratings["a:"+x.id]); });
  activeExtras(key).filter(isDone).forEach(s=>{ net-=energyOf(s,data.ratings["e:"+s.id]); });
  return net;
}
const restAt=key=>REST_AT-Math.min(40,Math.round(sleepDeficit(key)*10));   // poco sonno: la soglia si abbassa
const showRest=key=>!!data.restDone?.[key] || (key>=dateKey(new Date()) && dayDrain(key)>=restAt(key));
function restHTML(key) {
  const done=!!data.restDone?.[key], canTick=key<=dateKey(new Date());
  return `<div class="activityItem taskCard restCard ${done?"done":"pending"}" onclick="restTap(event)">
    <div class="sideCol"><div class="activityEmoji">${iconHTML({icon:"cos05"})}</div></div>
    <div class="activityInfo"><div class="activityName">Riposo</div><div class="activityMeta">${REST_MIN} min</div></div>
    <div class="cardTools">${canTick?tick(done,`toggleRest('${key}')`):""}</div></div>`;
}
function restTap(e) { if(e.target.closest("button")) return; showChatter(say(sleepDeficit(dateKey(new Date()))>=1?"Hai dormito poco: oggi ti meriti almeno un'ora di riposo.":"Oggi ti meriti almeno un'ora di riposo.")); playSound("pop"); }
function toggleRest(key) {
  rememberHistory(); data.restDone ||= {};
  if(data.restDone[key]) delete data.restDone[key]; else data.restDone[key]=true;
  saveData(); renderAll(); playSound(data.restDone[key]?"done":"pop");
}
function energyOf(item,rating) {   // + dà energia, − ne consuma. Vale quello che indichi nella valutazione; altrimenti quello impostato nell'attività
  const v=rating?.values||{}, base=item?.energyMode&&item.energy?(item.energyMode==="give"?1:-1)*item.energy:0;
  if(v.energie===undefined && v.energiaDa===undefined) return base;
  return (v.energiaDa!==undefined?v.energiaDa:base>0?base:0)-(v.energie!==undefined?v.energie:base<0?-base:0);
}
function energyLevel() {
  const today=dateKey(new Date()), moves=[];
  mergePlanAndLogs(today).filter(x=>x.status==="done" && x.activityId).forEach(x=>
    moves.push({d:energyOf(activityById(x.activityId),data.ratings["a:"+x.id]),at:x.at||0}));
  extrasOn(today).filter(s=>isDone(s) && !extraMissed(today,s)).forEach(s=>
    moves.push({d:energyOf(s,data.ratings["e:"+s.id]),at:s.time?parseDate(today).setHours(Number(s.time.slice(0,2)),Number(s.time.slice(3,5))):0}));
  if(data.restDone?.[today]) moves.push({d:REST_GIVES,at:Infinity});
  let level=100;
  moves.filter(m=>m.d).sort((p,q)=>p.at-q.at).forEach(m=>{ level=Math.max(0,Math.min(100,level+m.d)); });
  return level;
}
/* --------------------------------------------------
   DETTARE LE ATTIVITÀ CON LA VOCE
-------------------------------------------------- */
const SpeechRec=window.SpeechRecognition||window.webkitSpeechRecognition;
const NUMW={un:1,uno:1,una:1,due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7,otto:8,nove:9,dieci:10,quindici:15,venti:20,trenta:30,quaranta:40,cinquanta:50,sessanta:60,
  one:1,once:1,two:2,twice:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,fifteen:15,twenty:20,thirty:30,forty:40,fifty:50,sixty:60};
const PERIODS={giorno:"daily",giorni:"daily",day:"daily",settimana:"weekly",week:"weekly",mese:"monthly",month:"monthly",anno:"yearly",year:"yearly"};
const numOf=w=>/^\d+$/.test(w)?Number(w):NUMW[w];
let recog=null, listening=false;
function parseChunk(raw,allowEmpty=false) {
  let t=" "+raw.toLowerCase().replace(/[.!?]/g," ").replace(/\s+/g," ")+" ";
  let duration=0, count=0, frequency="", time="";
  const PART={mattina:"morning",mattino:"morning",mattine:"morning",morning:"morning",pomeriggio:"afternoon",pomeriggi:"afternoon",afternoon:"afternoon",
    sera:"evening",stasera:"evening",sere:"evening",notte:"evening",evening:"evening",night:"evening"};
  // "alle 3 del pomeriggio", "alle 15", "verso le 8 di sera"
  t=t.replace(/\b(?:alle|verso le|intorno alle|per le|at|around)\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:del|di|della|in|nel|nella|am|pm)?\s*(mattina|mattino|pomeriggio|sera|notte|morning|afternoon|evening|night)?(?=\s|$)/,(m,hh,mm,part)=>{
    const h=Number(hh); if(h>24) return m;
    time=part?PART[part]:(h>=18||h===0)?"evening":h>=12?"afternoon":h>=7?"morning":"afternoon"; return " "; });
  if(!time) t=t.replace(/\b(?:ogni|tutte le|tutti i|ogni giorno (?:di|in|la|nel)|di|la|al|nel|in|durante il|durante la|the|in the|every)\s+(mattina|mattino|mattine|pomeriggio|pomeriggi|sera|sere|notte|morning|afternoon|evening|night)\b/,(m,part)=>{
    time=PART[part]; return /^(?:ogni|tutte|tutti|every)/.test(m)?m:" "; });
  if(!time) t=t.replace(/\b(stasera|mattina|mattino|pomeriggio|sera)\b/,(m,part)=>{ time=PART[part]; return " "; });
  t=t.replace(/\b(?:ogni|tutte le|tutti i)\s+(?:mattine|mattina|mattino|pomeriggi|pomeriggio|sere|sera)\b/,m=>{ time=time||PART[m.split(" ").pop().replace(/e$/,"a").replace(/i$/,"o")]||time; count=1; frequency="daily"; return " "; });
  t=t.replace(/\b(?:un'?\s?ora|un ora|an hour|one hour)\s+e\s+mezza\b|\bora e mezza\b/g," 90 minuti ")
     .replace(/\bmezz'?\s?ora\b|\bhalf an hour\b|\bhalf hour\b/g," 30 minuti ")
     .replace(/\bun quarto d'?ora\b|\ba quarter of an hour\b/g," 15 minuti ")
     .replace(/\bun'?\s?ora\b|\ban hour\b|\bone hour\b/g," 60 minuti ");
  t=t.replace(/(\d+|[a-zà]+)\s+(?:volt[ae]|times?)\s+(?:a|alla|al|ogni|in|per|each|a\s+per)\s+(settimana|mese|giorno|anno|week|month|day|year)\b/,(m,n,p)=>{
    const k=numOf(n), f=PERIODS[p]; if(!k||!f) return m; count=k; frequency=f; return " "; });
  if(!frequency) t=t.replace(/\b(?:ogni giorno|tutti i giorni|ogni mattina|ogni sera|quotidianamente|every day|daily)\b/,()=>{ count=1; frequency="daily"; return " "; })
    .replace(/\b(?:ogni settimana|settimanalmente|once a week|every week|weekly)\b/,()=>{ count=1; frequency="weekly"; return " "; })
    .replace(/\b(?:ogni mese|mensilmente|every month|monthly)\b/,()=>{ count=1; frequency="monthly"; return " "; });
  t=t.replace(/(\d+|[a-zà]+)\s*(?:minut[oi]|min|minutes?)\b/,(m,n)=>{ const k=numOf(n); if(!k) return m; duration=k; return " "; });
  if(!duration) t=t.replace(/(\d+|[a-zà]+)\s*(?:or[ae]|hours?)\b/,(m,n)=>{ const k=numOf(n); if(!k) return m; duration=k*60; return " "; });
  let name=t.replace(/\s+/g," ").trim();
  for(let i=0;i<4;i++) name=name.replace(/^(?:aggiungi|aggiungere|inserisci|voglio|vorrei|devo|mi piacerebbe|ho voglia di|iniziare a|cominciare a|iniziare|cominciare|mi va di|sì|si|ok|allora|ehi|ciao|in|al|alla|allo|add|i want to|i'd like to|poi|then|l'attività|l'?\s?attività|attività|una nuova attività|nuova attività|fare|praticare|andare a|andare|per|di|da|a|il|lo|la|un|una|my|the|to)\s+/,"");
  name=name.replace(/\s+(?:per|di|da|a|circa|ogni|for|of|about|in|alle|nel|al|verso|intorno|e|la|il|le|i|del|della)$/,"").replace(/\s+(?:per|di|da|a|circa|ogni|for|of|about|in|alle|nel|al|verso|intorno|e)$/,"").trim();
  if((!name || name.length<2) && !allowEmpty) return null;
  return {name:name?name[0].toUpperCase()+name.slice(1):"",count:count||3,frequency:frequency||"weekly",duration:duration||30,time:time||"",hasFreq:!!frequency,hasDur:!!duration,hasTime:!!time};
}
const VQ={name:"Che attività vuoi fare?",freq:"Con quale frequenza?",more:"Vuoi aggiungere delle info o la salviamo così?"};
let vflow=null;
const micSVG=`<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V22h2v-3.08A7 7 0 0 0 19 12z"/></svg>`;
function voiceControls() {
  const v=vflow, err=v.err?`<p class="notice vhint">${escapeHTML(v.err)}</p>`:"";
  const mic=`<button type="button" class="primary micButton vmic ${listening?"listening":""}" aria-label="Parla" onclick="toggleVoice()">${micSVG}<span>${listening?"Ti ascolto…":"Parla"}</span></button>`;
  if(v.step==="more") return `${err}<div class="vrow"><button type="button" class="primary" onclick="voiceMore()">Aggiungi info</button><button type="button" class="secondary" onclick="voiceSave()">Salviamo così</button></div>${mic}<button type="button" class="linkButton" onclick="voiceCancel()">Annulla</button>`;
  return `${err}${mic}<div class="vrow"><input id="vflowText" autocomplete="off" placeholder="Oppure scrivi qui" aria-label="La tua risposta" onkeydown="if(event.key==='Enter')voiceSend()"><button type="button" class="secondary" onclick="voiceSend()">Invia</button></div><button type="button" class="linkButton" onclick="voiceCancel()">Annulla</button>`;
}
function voiceRefresh() { if(vflow) { el("catExtra").dataset.k=""; renderCat(); } }
function openVoice() {
  stopVoice(); vflow={step:"name",item:null,err:""};
  el("catBubble").classList.add("voice"); document.querySelector(".cat").classList.add("voiceOn");
  playSound("tap"); catOpen=true; clearTimeout(catTimer); renderCat(); startVoice();
}
function voiceEnd() {
  stopVoice(); vflow=null; el("catBubble").classList.remove("voice"); document.querySelector(".cat").classList.remove("voiceOn");
  el("catExtra").dataset.k=""; renderCat();
}
function voiceCancel() { voiceEnd(); catOpen=false; el("catBubble").hidden=true; playSound("tap"); }
function voiceSend() { const t=el("vflowText")?.value||""; if(t.trim()) voiceHandle(t); }
function voiceHandle(text) {
  stopVoice();
  const v=vflow; if(!v) return;
  v.err="";
  const low=" "+text.toLowerCase().replace(/[.,!?]/g," ")+" ";
  if(v.step==="name") {
    const p=parseChunk(text);
    if(!p) v.err="Non ho capito il nome dell'attività: riprova.";
    else { v.item={name:p.name,count:p.count,frequency:p.frequency,duration:p.duration,time:p.time}; v.step=p.hasFreq?"more":"freq"; }
  } else if(v.step==="freq") {
    const p=parseChunk(text,true);
    if(/\b(non so|boh|come vuoi|a caso|i don't know|dunno)\b/.test(low)) v.step="more";
    else if(p && p.hasFreq) { Object.assign(v.item,{count:p.count,frequency:p.frequency}); if(p.hasDur) v.item.duration=p.duration; if(p.hasTime) v.item.time=p.time; v.step="more"; }
    else v.err="Prova con “tre volte a settimana” oppure “ogni giorno”.";
  } else {
    if(/\b(salva|salvala|salviamo|così|cosi|no|basta|non serve|va bene|save|enough|that's all)\b/.test(low)) { voiceSave(); return; }
    if(/\b(s[ìi]|aggiung\w*|info|ok|certo|volentieri|dettagli|yes|add|sure|more|vorrei)\b/.test(low)) { voiceMore(); return; }
    v.err="Dimmi “aggiungi info” oppure “salviamo così”.";
  }
  playSound("pop"); voiceRefresh(); if(vflow) startVoice();
}
function voiceItem() { return vflow?.item||{name:"",count:3,frequency:"weekly",duration:30}; }
function voiceSave() {
  const x=voiceItem(); if(!x.name) return;
  voiceEnd();
  const id=uid();
  data.activities.push({id,name:x.name.trim(),icon:VOICE_ICONS[data.activities.length%VOICE_ICONS.length],frequency:x.frequency,every:1,count:x.count,
    start:dateKey(new Date()),duration:x.duration,unit:"min",time:x.time||"any",category:"Creatività",intensity:"medium",priority:"normal",travel:0,flex:false});
  closeActivityForm(); playSound("save");
  showPlanMessage(buildPlan(false,id));
  renderAll(); tourDid("activity");
  showChatter(say(`Ho aggiunto “${x.name}”: la trovi in Attività.`));
}
function voiceMore() {
  const x=voiceItem(); voiceEnd();
  goView("activities"); openActivityForm();
  el("activityName").value=x.name; el("activityFrequency").value=x.frequency; el("activityEvery").value=1;
  el("activityCount").value=x.count; el("activityDuration").value=x.duration; el("activityDurationUnit").value="min"; updateFrequencyHint();
  if(x.time) { el("activityTime").value=x.time; syncTimeChips(); }
  showChatter(say("Ho preparato la scheda: controlla, aggiungi quello che vuoi e tocca SALVA."));
}
function voiceHint() {}
function updateMic() { voiceRefresh(); }
function startVoice() {
  if(!vflow) return;
  if(!SpeechRec) { vflow.err="Qui il microfono non è disponibile: scrivi la risposta nel riquadro."; voiceRefresh(); setTimeout(()=>el("vflowText")?.focus(),50); return; }
  try {
    const mine=recog=new SpeechRec(); mine.lang=voiceLang(); mine.interimResults=false; mine.continuous=false; mine.maxAlternatives=1;
    mine.onresult=e=>{ if(mine!==recog) return; const t=[...e.results].map(r=>r[0].transcript).join(" "); listening=false; voiceHandle(t); };
    mine.onerror=e=>{ if(mine!==recog) return; listening=false; if(vflow) vflow.err=e.error==="not-allowed"||e.error==="service-not-allowed"?"Per usare la voce devo avere il permesso di usare il microfono: intanto puoi scrivere.":"Non ho sentito bene: riprova, oppure scrivi."; voiceRefresh(); };
    mine.onend=()=>{ if(mine!==recog) return; listening=false; voiceRefresh(); };
    mine.start(); listening=true; voiceRefresh();
  } catch(e) { listening=false; if(vflow) vflow.err="Qui il microfono non è disponibile: scrivi la risposta nel riquadro."; voiceRefresh(); }
}
function stopVoice() { const r=recog; recog=null; try { r?.stop(); } catch(e) {} listening=false; }
function toggleVoice() { if(listening) { stopVoice(); voiceRefresh(); } else startVoice(); }
const voiceLang=()=>({it:"it-IT",en:"en-US",fr:"fr-FR",es:"es-ES",de:"de-DE",zh:"zh-CN"})[lang()]||"it-IT";
const VOICE_ICONS=["att01","att02","att03","att04","att05","att06","att07"];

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
  const cat=catById(s.category), past=key<=dateKey(new Date()), done=isDone(s), missed=extraMissed(key,s);
  return `<div class="activityItem extra taskCard">
    <div class="sideCol"><div class="activityEmoji">${iconHTML(s)}</div>${timeSlotMark}</div>
    <div class="activityInfo"><div class="activityName" translate="no">${escapeHTML(s.name)}</div>
    <div class="activityMeta">${[s.time,s.duration?hours(s.duration):"",travelText(s),past?"":"in programma"].filter(Boolean).join(" · ")}</div>
    <span class="catTag"><i style="background:${escapeHTML(cat.color)}"></i>${escapeHTML(cat.name)}</span>${missed?` <span class="tag missedTag">Non fatto</span>`:""}</div>
    <div class="cardTools">${past?tick(done,`setExtraState('${key}','${s.id}')`):""}
      ${moreMenu(`i:${key}:${s.id}`,`${done?`<button class="moveButton" onclick="rateExtra('${key}','${s.id}')">${data.ratings["e:"+s.id]?"Valutazione ✓":"Valuta"}</button>`:""}
      <button class="secondary repeatButton" onclick="repeatExtra('${key}','${s.id}')">↻ Ripeti un altro giorno</button>
      <button class="secondary" onclick="openExtra('${key}','${s.id}')">✎ Modifica</button>
      <button class="skipButton" onclick="deleteExtra('${key}','${s.id}')">× Elimina</button>`)}</div></div>`;
}
const extraInfo=(key,s)=>({ref:"e:"+s.id,kind:"extra",date:key,name:s.name,group:"e:"+nameKey(s.name)});
function rateExtra(key,id) { const s=extrasOn(key).find(x=>x.id===id); if(s) openRating(extraInfo(key,s)); }
function setExtraState(key,id) {   // una sola spunta: tocca per segnarla, ritocca per toglierla
  const s=extrasOn(key).find(x=>x.id===id);
  if(!s || key>dateKey(new Date())) return;
  const done=!isDone(s);
  s.done=done; s.missed=false;
  if(!done) delete data.ratings["e:"+s.id];
  saveData(); renderAll(); playSound(done?"done":"pop");
  if(done) askRating(extraInfo(key,s));
}
function pastExtras() {   // una voce per ogni nome già usato: prima le più recenti
  const seen=new Map();
  Object.keys(data.spontaneous).sort().reverse().forEach(k=>[...data.spontaneous[k]].reverse()
    .filter(s=>!secret(s)).forEach(s=>{ if(!seen.has(nameKey(s.name))) seen.set(nameKey(s.name),s); }));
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
    fillCategorySelect(catById(s.category).id); setDuration(s.duration||0); setTravel("spont",travelOf(s)); setTravelUse("spont",s.travelUse);
    el("spontPrivate").checked=!!s.private;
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
  setTravelUse("spont",s?.travelUse); el("spontPrivate").checked=!!s?.private;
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
  setDuration(s.duration||0); setTravel("spont",travelOf(s)); setTravelUse("spont",s.travelUse); el("spontTime").value=s.time||"";
  el("spontPrivate").checked=!!s.private;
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
  if(!name) { alert("Scrivi il nome dell'attività"); return; }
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
  const ride=getTravelUse("spont");
  if(ride) entry.travelUse=ride;
  if(el("spontPrivate").checked) { entry.private=true; if(!old?.private) data.veil=true; }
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
const METRICS=[["benessere","Benessere percepito","#5e9f6e"],["energie","Energie consumate","#d98a4b"],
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
  const base=ratingBase(info);   // + dà energia, − ne toglie: è il valore che vale se non lo cambi
  const sliders=base>0?METRICS.concat([["energiaDa","Energia ricevuta","#4f9a6a"]]):METRICS;
  el("ratingSliders").innerHTML=sliders.map(([id,label,color])=>{
    const set=ratingValues[id]!==undefined, def=!set && ((id==="energie" && base<0)?-base:(id==="energiaDa" && base>0)?base:null);
    const shown=set?ratingValues[id]:def;
    return `<div class="slider"><label for="r_${id}">${label}<b id="v_${id}">${shown!==null?shown:"–"}</b></label>
      <input type="range" id="r_${id}" min="0" max="100" value="${shown!==null?shown:50}" style="accent-color:${color}"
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
      .concat(shownTasks(key).filter(t=>t.status!=="skipped").map(t=>{
        const v=view(t);
        return {time:t.time||"",html:`<div class="weekTask ${t.status==="done"?"done":""}">${iconHTML(v,"weekIco")}<br><span translate="no">${escapeHTML(v.name)}</span><br>${t.time||""}${travelOf(t)?`<br><small>${travelText(t)}</small>`:""}</div>`};
      })).concat(activeExtras(key).filter(x=>!secret(x)).map(s=>({time:s.time||"99",html:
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
  const activities=sum(timed(tasks,"a:"),minutesOf)+(showRest(key)?REST_MIN:0), extra=sum(timed(extras,"e:"),x=>x.duration||0);
  const travel=sum(moving(list,"f:"),travelOf)+sum(moving(tasks,"a:"),travelOf)+sum(moving(extras,"e:"),travelOf);
  const room=availableOn(key);
  const total=fixed+activities+extra+travel, ratio=total/room, free=Math.max(0,room-total);
  return {fixed,activities,extra,travel,total,room,ratio,free,level:free<LITTLE_FREE?"heavy":ratio<=RELAX?"relax":"ok"};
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
    .map(([cls,min])=>{ const w=Math.max(0,Math.min(100-used,min/l.room*100)); used+=w; return `<div class="${cls}" style="width:${w}%"></div>`; }).join("");
  return `<div class="load ${l.level}" role="img" aria-label="${LOAD_NAMES[l.level]}"><div class="loadTrack">${bars}</div></div>
    <div class="small freeTime">Tempo restante inutilizzato: ${hours(l.free).replace(/^0m$/,"0h")}</div>`;
}

/* --------------------------------------------------
   IL GATTINO
-------------------------------------------------- */
let catOpen=true, catLast="", catTimer;
function autoCloseCat() {   // il fumetto si richiude da solo, così non copre lo schermo
  clearTimeout(catTimer); if(vflow) return;
  catTimer=setTimeout(()=>{ catOpen=false; chatter=""; el("catBubble").hidden=true; },chatter?10000:8000);
}

function catState() {
  const today=dateKey(new Date()), l=loadOf(today);
  const pending=shownTasks(today).filter(x=>x.status==="pending");
  const now=new Date(), nowTime=toTime(now.getHours()*60+now.getMinutes());
  const next=pending.find(x=>(x.time||"")>=nowTime) || pending[0];
  const remind=next ? say(`Troviamo il tempo per ${view(next).name}`) : "";

  if(l.level==="heavy") return {heavy:true,text: now.getDate()%2
      ? "Forse potresti riposare un attimo e rimandare i tuoi impegni!"
      : "Ricordati di prenderti cura di te",
    action: pending.length ? {label:"Rimanda qualcosa",run:"openCatList('later')"} : null};
  if(l.level==="relax") return {text:"Oggi sei in pieno relax! Hai voglia di fare qualcosa?",
    extra:remind, action: upcoming().length ? {label:"Anticipa un'attività",run:"openCatList('sooner')"} : null};
  if(next) return {text:remind};
  return {text: beansOf(today).length
    ? say("Per oggi hai fatto tutto, che bel raccolto!") : say("Per oggi non c'è nulla in programma.")};
}
function renderCat() {
  if(vflow) {
    el("catImage").src=friendIcon(); el("catImage").alt=friend().name;
    el("catBubble").hidden=false; el("catText").textContent=VQ[vflow.step]; el("catAction").innerHTML="";
    const k=vflow.step+"|"+(vflow.err||"")+"|"+listening;
    if(el("catExtra").dataset.k!==k) { el("catExtra").dataset.k=k; el("catExtra").innerHTML=voiceControls(); }
    return;
  }
  const s=catState(), message=s.text+(s.extra||"");
  if(message!==catLast) { catOpen=true; catLast=message; chatter=""; autoCloseCat(); }
  el("catImage").src=friendIcon(); el("catImage").alt=friend().name;
  el("catBubble").hidden=!catOpen;
  el("catText").textContent=chatter||s.text;
  el("catExtra").textContent=chatter?"":s.extra||"";
  el("catAction").innerHTML=s.action&&!chatter?`<button class="secondary" onclick="${s.action.run}">${s.action.label}</button>`:"";
}
function toggleCat() { if(vflow) { voiceCancel(); return; } catOpen=!catOpen; if(chatter) { chatter=""; catOpen=true; renderCat(); } el("catBubble").hidden=!catOpen; if(catOpen) autoCloseCat(); else clearTimeout(catTimer); }

// la prossima volta in programma di ogni attività (escluse quelle di tutti i giorni)
function upcoming() {   // le attività in pausa non hanno voci in programma
  const list=[], seen=new Set();
  for(let i=1;i<HORIZON;i++) {
    const key=dateKey(addDays(new Date(),i));
    shownTasks(key).forEach(x=>{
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
    : shownTasks(today).filter(x=>x.status==="pending").map(x=>({...x,date:today}));
  el("catDialogTitle").textContent = sooner ? "Anticipa un'attività" : "Cosa rimandiamo?";
  el("catList").innerHTML=items.map(x=>{
    const v=view(x), args=`'${x.date}','${x.id}'`;
    return `<div class="listItem anticipate"><div style="display:flex;align-items:center;gap:10px">
      <div class="activityEmoji">${iconHTML(v)}</div><div><b translate="no">${escapeHTML(v.name)}</b>
      <div class="small">${sooner?"Prevista "+formatDate(parseDate(x.date))+" · ":""}${x.time||""} · ${x.duration} ${x.unit}</div></div></div>
      <div class="rowButtons">${sooner
        ? `<button class="doneButton secondary" onclick="el('catDialog').close();askDone(${args})">✓ L'ho fatta</button>
           <button class="secondary" onclick="el('catDialog').close();anticipate(${args},false)">Metti oggi</button>`
        : `<button class="secondary" onclick="el('catDialog').close();reschedule(${args})">Rimanda</button>`}</div></div>`;
  }).join("") || `<p class="small">Non c'è nessuna attività da ${sooner?"anticipare":"rimandare"} (quelle di tutti i giorni non si anticipano).</p>`;
  el("catDialog").showModal();
}
function anticipate(from,id,done,minutes=0) {
  const today=dateKey(new Date());
  const item=mergePlanAndLogs(from).find(x=>x.id===id);
  if(!item) return;
  const a=activityById(item.activityId);
  const tasks=mergePlanAndLogs(today).filter(x=>x.status!=="skipped");
  const slot=done?null:findSlot(parseDate(today),minutesOf(item),a?.time,tasks,travelOf(item),false,!!a?.flex);
  if(!slot && !done) { alert("Oggi non c'è più un orario libero abbastanza lungo. Meglio riposare"); return; }
  const now=new Date();
  // mantiene il suo ciclo, così non viene programmata una seconda volta
  const cycle=item.cycle || cyclesBetween(a,from,from)[0]?.key;
  const rest=done && minutes>0 ? minutesOf(item)-minutes : 0;
  data.plan[from]=(data.plan[from]||[]).filter(x=>x.id!==id);
  if(data.logs[from]) data.logs[from]=data.logs[from].filter(x=>x.id!==id);
  const entry={...item,cycle,moved:true,status:"pending",time:done?toTime(now.getHours()*60+now.getMinutes()):slot.time};
  delete entry.during; delete entry.rest;
  if(done && minutes>0) Object.assign(entry,{duration:minutes,unit:"min"});
  if(rest>0) {   // la parte fatta non conta come volta intera: quella resta al rimanente, nel suo giorno
    Object.assign(entry,{id:uid(),partial:true,replaced:true});
    const left={...item,cycle,duration:rest,unit:"min",status:"pending",moved:true,manual:true,rest:true,replaced:false};
    delete left.during;
    (data.plan[from] ||= []).push(left);
  }
  (data.plan[today] ||= []).push(entry);
  if(done) markDone(today,entry.id); else playSound("pop");
  showPlanMessage(buildPlan(true));   // ricalcolo generale dai giorni successivi
  renderAll();
  if(rest>0) showChatter(say(`Bravissimo lo stesso! Restano ${hours(rest)} di "${view(item).name}".`));
  if(!done) alert(`🌱 "${view(item).name}" è ora in programma oggi alle ${slot.time}.`);
}

/* --------------------------------------------------
   RACCOLTO DEL MESE
-------------------------------------------------- */
let statRange="month";   // month · year · all
function rangeBounds(range=statRange) {
  if(typeof range==="object") return range;
  const y=currentMonth.getFullYear(), m=currentMonth.getMonth();
  if(range==="all") return {from:firstDay(),to:dateKey(new Date())};
  return range==="year" ? {from:`${y}-01-01`,to:`${y}-12-31`} : {from:dateKey(new Date(y,m,1)),to:dateKey(new Date(y,m+1,0))};
}
const inRange=(key,range=statRange)=>{ const b=rangeBounds(range); return key>=b.from && key<=b.to; };
function rangeKeys(range=statRange) {
  const b=rangeBounds(range), out=[];
  for(let d=parseDate(b.from); dateKey(d)<=b.to; d=addDays(d,1)) out.push(dateKey(d));
  return out;
}
function rangeLabel(range=statRange) {
  if(range==="all") return "Da quando usi l'app";
  return range==="year" ? String(currentMonth.getFullYear()) : currentMonth.toLocaleDateString(locale(),{month:"long",year:"numeric"});
}
function setRange(range) { statRange=range; renderStats(); playSound("tap"); }
function updateRangeButtons() { document.querySelectorAll("#rangeToggle button").forEach(b=>b.classList.toggle("active",b.dataset.range===statRange)); }
function renderStats() {
  const y=currentMonth.getFullYear(), m=currentMonth.getMonth();
  el("statsMonth").textContent=rangeLabel(); updateRangeButtons();
  const total=new Date(y,m+1,0).getDate();
  const perDay=[], extraDay=[], counts={}, extraCounts={}, moodCounts={};
  let totalBeans=0, totalExtra=0;

  for(let d=1;d<=total;d++) {
    const key=dateKey(new Date(y,m,d)), beans=beansOf(key), extras=shownExtras(key).filter(isDone);
    perDay.push(beans.length); extraDay.push(extras.length);
  }
  let daysActive=0;
  for(const key of rangeKeys()) {
    const beans=beansOf(key), extras=shownExtras(key).filter(isDone);
    if(beans.length || extras.length) daysActive++;
    totalBeans+=beans.length; totalExtra+=extras.length;
    beans.forEach(b=>{
      const v=view(b), id=b.activityId||"a:"+nameKey(v.name);
      if(!isHidden(id)) (counts[id] ||= {...v,count:0,group:id}).count++;
    });
    extras.forEach(s=>{
      const x=extraCounts[nameKey(s.name)] ||= {name:s.name,icon:s.icon,category:s.category,count:0,minutes:0};
      x.count++; x.minutes+=s.duration||0;
    });
    if(data.moods[key]) moodCounts[data.moods[key]]=(moodCounts[data.moods[key]]||0)+1;
  }
  const sum=list=>list.reduce((a,b)=>a+b,0);
  el("statBeans").textContent=totalBeans;
  el("statExtra").textContent=totalExtra;
  el("statDays").textContent=daysActive;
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
      <div class="barRow"><div class="barEmoji">${iconHTML(x)}</div><div class="barName ${x.group?"holdName":""}" ${x.group?`data-group="${escapeHTML(x.group)}" tabindex="0" role="button"`:""} translate="no">${escapeHTML(x.name)}</div>
      <div class="barTrack"><div class="barFill" style="width:${value(x)/max*100}%${color?`;background:${escapeHTML(color(x))}`:""}"></div></div>
      <div class="barCount">${text(x)}</div></div>`).join("");
  };
  el("statsBars").innerHTML=bars(Object.values(counts),x=>x.count,x=>x.count)
    || `<p class="small">Il tuo raccolto apparirà qui quando inizierai a completare le attività</p>`;
  el("statsExtraBars").innerHTML=bars(Object.values(extraCounts),x=>x.count,
      x=>`${x.count}${x.minutes?`<small>${hours(x.minutes)}</small>`:""}`,x=>catById(x.category).color)
    || `<p class="small">In questo periodo non ci sono attività extra fatte.</p>`;

  const top=Math.max(1,...Object.values(moodCounts));
  el("statsMood").innerHTML = Object.keys(moodCounts).length ? moods.map(mo=>{
    const n=moodCounts[mo.emoji]||0;
    return `<div class="barRow"><div class="barEmoji"><img class="ico" src="${ICONS[mo.icon]}" alt=""></div>
      <div class="barName">${mo.label}</div>
      <div class="barTrack"><div class="barFill" style="width:${n/top*100}%"></div></div>
      <div class="barCount">${n}</div></div>`;}).join("")
    : `<p class="small">Il tuo mood mensile apparirà qui.</p>`;

  renderExtraPie(); renderGlobalPie(); renderMoodChart(); renderInsights(); renderEnergyCard(); renderSleepCard(); renderTrends();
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
  const minutes={}; let untimed=0;
  Object.entries(data.spontaneous).filter(([k])=>inRange(k)).forEach(([,list])=>list.filter(isDone).forEach(s=>{
    const id=catById(s.category).id;
    if(s.duration) minutes[id]=(minutes[id]||0)+s.duration; else untimed++;
  }));
  const slices=Object.keys(minutes).map(id=>({name:catById(id).name,color:catById(id).color,value:minutes[id]}))
    .sort((a,b)=>b.value-a.value);
  const total=slices.reduce((a,s)=>a+s.value,0);
  el("pieExtraPeriod").textContent=rangeLabel();
  el("pieExtra").innerHTML=(donutHTML(slices,hours(total),"di tempo extra",hours)
    || `<p class="small">La torta apparirà quando segnerai un'attività extra con il suo tempo.</p>`)
    +(untimed?`<p class="small">${untimed===1?"1 attività non ha":untimed+" attività non hanno"} un tempo stimato e non compare nella torta. Puoi aggiungerlo con "Modifica".</p>`:"");
}
function firstDay() {
  const today=dateKey(new Date());
  return [data.since||today,...Object.keys(data.spontaneous),...Object.keys(data.logs),today]
    .filter(k=>k<=today).sort()[0];
}
function allTime() {   // tempo registrato nel periodo scelto, solo nei giorni in cui hai segnato qualcosa
  const today=dateKey(new Date()), t={fixed:0,activities:0,extra:0,travel:0,days:0};
  for(const key of rangeKeys()) {
    if(key>today) break;
    const d=parseDate(key), beans=mergePlanAndLogs(key).filter(x=>x.status==="done"), extras=extrasOn(key).filter(isDone);
    if(!beans.length && !extras.length && !(data.fixedDone[key]||[]).length && !data.moods[key]) continue;
    const list=fixedFor(d);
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
  const t=allTime(), note=el("pieGlobalNote");
  if(!t.days) { el("pieGlobal").innerHTML=`<p class="small">Qui comparirà la tua giornata media appena segnerai qualcosa come fatto.</p>`; note.innerHTML=""; return; }
  const avg=v=>v/t.days, used=avg(t.fixed+t.activities+t.extra+t.travel);
  const slices=[
    {name:"Impegni obbligatori",color:"#3f6f8f",value:avg(t.fixed)},
    {name:"Attività da coltivare",color:"#4f8a63",value:avg(t.activities)},
    {name:"Attività extra",color:"#e2a63d",value:avg(t.extra)},
    {name:"Spostamenti",color:"#c96f63",value:avg(t.travel)},
    {name:"Tempo libero o non segnato",color:"#d9d6c8",value:Math.max(0,availableOn(dateKey(new Date()))-used)}];
  el("pieGlobal").innerHTML=donutHTML(slices,hours(Math.round(used)),"registrate al giorno",v=>hours(Math.round(v))+" al giorno");
  note.innerHTML=`<p><b>${escapeHTML(rangeLabel())}</b></p><p>${t.days===1?"Media di 1 giorno con qualcosa di registrato.":`Media di ${t.days} giorni con qualcosa di registrato.`}</p>
    <p>Sono esclusi il sonno e le fasce senza attività che hai impostato in «Il tuo ritmo»: il tempo disponibile è quello in cui sei in piedi.</p>
    <p>Il grigio è tempo libero oppure tempo che non hai segnato: attività da coltivare ed extra contano solo se segnate come fatte, e gli spostamenti solo se hai scritto i minuti di viaggio.</p>`;
}

/* ---- grafico dell'umore: tutti i gattini ---- */
const moodScore=emoji=>{ const i=moods.findIndex(m=>m.emoji===emoji); return i<0?null:5-i; };
function renderMoodChart() {
  const box=el("moodChart"), today=dateKey(new Date());
  const recorded=Object.keys(data.moods).filter(k=>moodScore(data.moods[k])).sort();
  const inPeriod=recorded.filter(k=>inRange(k));
  if(!recorded.length) { box.innerHTML=`<p class="small">Scegli la faccina di oggi e comincerà il tuo grafico.</p>`; el("moodTotals").innerHTML=""; return; }
  const days=rangeKeys(statRange), n=days.length, S=340, left=46, right=326, top=26, bottom=284;
  const x=i=>n<2?(left+right)/2:left+i/(n-1)*(right-left), y=s=>top+(5-s)/4*(bottom-top);
  const index=new Map(days.map((k,i)=>[k,i]));
  const pts=inPeriod.map(k=>({k,i:index.get(k),sc:moodScore(data.moods[k])})).filter(p=>p.i!==undefined);
  const grid=[5,4,3,2,1].map(sc=>`<line x1="${left-6}" x2="${right+4}" y1="${y(sc)}" y2="${y(sc)}" class="moodGrid"/>
    <image href="${ICONS[moods[5-sc].icon]}" x="2" y="${y(sc)-16}" width="32" height="32"><title>${moods[5-sc].label}</title></image>`).join("");
  let line="", prev=null;
  pts.forEach(p=>{ line+=`${prev && p.i-prev.i<=3?"L":"M"}${x(p.i).toFixed(1)} ${y(p.sc).toFixed(1)} `; prev=p; });
  const step=n<2?right-left:(right-left)/(n-1), size=Math.min(30,step*.95);
  const marks=pts.map(p=>{
    const mood=moods[5-p.sc], d=parseDate(p.k), tip=`<title>${formatDate(d)}: ${mood.label}</title>`;
    return size>=13 ? `<image href="${ICONS[mood.icon]}" x="${x(p.i)-size/2}" y="${y(p.sc)-size/2}" width="${size}" height="${size}">${tip}</image>`
      : `<circle cx="${x(p.i)}" cy="${y(p.sc)}" r="${n>120?2:3}" class="moodDot">${tip}</circle>`;
  }).join("");
  // le date sotto: poche e leggibili
  const ticks=[];
  if(statRange==="month") days.forEach((k,i)=>{ const dn=Number(k.slice(8)); if(dn===1||dn%5===0) ticks.push([i,String(dn)]); });
  else {
    const monthStarts=days.map((k,i)=>[k,i]).filter(([k])=>k.endsWith("-01")), every=Math.max(1,Math.ceil(monthStarts.length/6));
    monthStarts.forEach(([k,i],m)=>{ if(m%every===0) { const d=parseDate(k); ticks.push([i,d.toLocaleDateString(locale(),statRange==="year"?{month:"short"}:{month:"short",year:"2-digit"})]); } });
  }
  const axis=ticks.map(([i,t])=>`<line x1="${x(i)}" x2="${x(i)}" y1="${top-8}" y2="${bottom+8}" class="moodTick"/><text x="${x(i)}" y="${S-10}" text-anchor="middle" class="moodDate">${t}</text>`).join("");
  box.innerHTML=`<div class="moodSquare"><svg viewBox="0 0 ${S} ${S}" role="img" aria-label="Umore nel tempo">${grid}${axis}<path d="${line}" class="moodLine"/>${marks}</svg></div>
    <p class="small moodRange" translate="no">${escapeHTML(rangeLabel())}</p>`;
  el("moodTotals").innerHTML=`<p class="small">Giornate registrate nel periodo: ${inPeriod.length}</p><div class="moodTotals">${moods.map(m=>
    `<div><img src="${ICONS[m.icon]}" alt="${m.label}"><b>${inPeriod.filter(k=>data.moods[k]===m.emoji).length}</b></div>`).join("")}</div>`;
}
function scrollMoodToEnd() {}

/* ---- best & worst ---- */
const mean=list=>list.reduce((a,b)=>a+b,0)/list.length;
const MIN_SAMPLES=3;
function groupStats(range=statRange) {
  const groups={}, today=dateKey(new Date());
  const get=(id,name,icon)=>groups[id] ||= {id,name,icon,days:new Set(),values:{}};
  const days=new Set([...Object.keys(data.logs),...Object.keys(data.spontaneous),...Object.keys(data.fixedDone)]);
  days.forEach(key=>{
    if(key>today || !inRange(key,range)) return;
    beansOf(key).forEach(b=>{ const v=view(b); get(b.activityId||"a:"+nameKey(v.name),v.name,v).days.add(key); });
    shownExtras(key).filter(isDone).forEach(s=>get("e:"+nameKey(s.name),s.name,s).days.add(key));
    (data.fixedDone[key]||[]).forEach(id=>{
      const f=fixedFor(parseDate(key)).find(x=>x.id===id);
      if(f) get("f:"+nameKey(f.name),f.name,null).days.add(key);
    });
  });
  Object.values(data.ratings).filter(r=>inRange(r.date,range)).forEach(r=>{
    const g=groups[r.group];
    if(g) Object.entries(r.values).forEach(([m,v])=>(g.values[m] ||= []).push(v));
  });
  return Object.values(groups);
}
function insights(range=statRange) {
  const moodKeys=Object.keys(data.moods).filter(k=>inRange(k,range) && moodScore(data.moods[k]));
  const all=moodKeys.map(k=>moodScore(data.moods[k]));
  const base=all.length?mean(all):3;
  const results=groupStats(range).map(g=>{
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
    const others=moodKeys.filter(k=>!g.days.has(k)).map(k=>moodScore(data.moods[k]));
    const moodOut=others.length>=MIN_SAMPLES?mean(others):null;
    return {...g,score:parts.length?mean(parts):null,mood,moodOut,wb,stress,samples:g.days.size,good,bad,notes};
  });
  const scored=results.filter(r=>r.score!==null);
  const best=scored.filter(r=>r.score>=60 && !r.bad.length).sort((a,b)=>b.score-a.score).slice(0,3);
  const worst=scored.filter(r=>r.score<=45 || r.bad.length).sort((a,b)=>a.score-b.score).slice(0,3);
  // andamento dell'umore: seconda metà del periodo contro la prima
  let trend=null;
  if(moodKeys.length>=6) {
    const sorted=[...moodKeys].sort(), half=Math.floor(sorted.length/2);
    const diff=mean(sorted.slice(half).map(k=>moodScore(data.moods[k])))-mean(sorted.slice(0,half).map(k=>moodScore(data.moods[k])));
    trend=diff>=.3?"up":diff<=-.3?"down":"flat";
  }
  return {best,worst,notes:results.flatMap(r=>r.notes),results,trend,moodDays:moodKeys.length};
}

/* --------------------------------------------------
   ENERGIA E ABITUDINI: cosa consuma, cosa ricarica, e come le abitudini si legano all'umore
-------------------------------------------------- */
const sgn=v=>(v>0?"+":v<0?"−":"")+Math.abs(Math.round(v));
/* Ogni consiglio ha la stessa forma: che cosa ho notato (due numeri a confronto), su quanti giorni, e cosa provare.
   Se ne mostrano al massimo 3, uno per tipo, e solo quelli con una differenza netta su abbastanza giorni. */
const TIP_MIN_DAYS=4, TIP_ENERGY=20, TIP_MOOD=.5, TIP_MAX=3;
function energyReport(range=statRange) {
  const today=dateKey(new Date()), keys=rangeKeys(range).filter(k=>k<=today);
  const acts={}, days={}, skips={};
  const note=(id,name,icon)=>acts[id] ||= {id,name,icon,n:0,sum:0,days:new Set()};
  keys.forEach(key=>{
    const day=days[key]={key,net:0,hasE:false,ids:new Set(),mood:moodScore(data.moods[key])};
    const put=(id,name,icon,e)=>{
      const a=note(id,name,icon); a.days.add(key); day.ids.add(id);
      if(e) { a.n++; a.sum+=e; day.net+=e; day.hasE=true; }
    };
    mergePlanAndLogs(key).filter(x=>x.activityId).forEach(x=>{
      const a=activityById(x.activityId); if(!a||secretActivity(a)||isHidden(a.id)) return;
      if(x.status==="done") put(a.id,a.name,a,energyOf(a,data.ratings["a:"+x.id]));
      else if(x.status==="skipped" && key<today) (skips[a.id] ||= {name:a.name,days:new Set()}).days.add(key);
    });
    shownExtras(key).filter(isDone).forEach(s=>put("e:"+nameKey(s.name),s.name,s,energyOf(s,data.ratings["e:"+s.id])));
  });
  const list=Object.values(acts), dayList=Object.values(days);
  const moodOf=ds=>ds.map(k=>days[k]?.mood).filter(Boolean);
  const withE=dayList.filter(d=>d.hasE), avgNet=ds=>ds.length?mean(ds.map(d=>d.net)):0;
  const cands=[];   // {kind,title,rows:[[label,value-A,value-B]...],days,advice,strength}
  const E=(a,b)=>[ "Energia",sgn(a),sgn(b) ], M=(a,b)=>[ "Umore",a.toFixed(1)+"/5",b.toFixed(1)+"/5" ];
  const strength=(dE,dM,n)=>Math.max(Math.abs(dE)/50,Math.abs(dM)/1.5)*Math.min(1,n/8);

  // attività insieme nello stesso giorno
  const pairs={};
  withE.forEach(d=>{ const ids=[...d.ids]; for(let i=0;i<ids.length;i++) for(let j=i+1;j<ids.length;j++) (pairs[ids[i]+"|"+ids[j]] ||= []).push(d); });
  Object.entries(pairs).filter(([,ds])=>ds.length>=TIP_MIN_DAYS).forEach(([k,ds])=>{
    const [a,b]=k.split("|"), rest=withE.filter(d=>!ds.includes(d)); if(rest.length<TIP_MIN_DAYS) return;
    const dE=avgNet(ds)-avgNet(rest); if(Math.abs(dE)<TIP_ENERGY) return;
    cands.push({kind:"together",title:`${acts[a].name} + ${acts[b].name}`,labels:["Insieme","Altri giorni"],rows:[E(avgNet(ds),avgNet(rest))],days:ds.length,
      advice:dE<0?"Prova a metterle in giorni diversi.":"Funzionano bene insieme: puoi abbinarle.",strength:strength(dE,0,ds.length)});
  });
  // giornate piene
  const full=withE.filter(d=>d.ids.size>=4), light=withE.filter(d=>d.ids.size<=2);
  if(full.length>=TIP_MIN_DAYS && light.length>=TIP_MIN_DAYS) {
    const dE=avgNet(full)-avgNet(light), mf=moodOf(full.map(d=>d.key)), ml=moodOf(light.map(d=>d.key));
    const dM=mf.length>=TIP_MIN_DAYS&&ml.length>=TIP_MIN_DAYS?mean(mf)-mean(ml):0;
    if(dE<=-TIP_ENERGY || dM<=-TIP_MOOD) cands.push({kind:"full",title:"4 cose o più in un giorno",labels:["Giornate piene","Giornate leggere"],
      rows:[E(avgNet(full),avgNet(light)),...(dM?[M(mean(mf),mean(ml))]:[])],days:full.length,advice:"Prova a distribuire meglio la settimana.",strength:strength(dE,dM,full.length)});
  }
  // più giorni di fila, quante volte a settimana
  const weeks=[...new Set(keys.map(k=>dateKey(mondayOf(parseDate(k)))))];
  list.forEach(a=>{
    const streak=[], other=[];
    [...a.days].sort().forEach(k=>{ const p1=dateKey(addDays(parseDate(k),-1)), p2=dateKey(addDays(parseDate(k),-2)); (a.days.has(p1)&&a.days.has(p2)?streak:other).push(k); });
    const ms=moodOf(streak), mo=moodOf(other);
    if(ms.length>=TIP_MIN_DAYS && mo.length>=TIP_MIN_DAYS && Math.abs(mean(ms)-mean(mo))>=TIP_MOOD) cands.push({kind:"streak",title:a.name,labels:["Giorni di fila","Altri giorni"],
      rows:[M(mean(ms),mean(mo))],days:ms.length,advice:mean(ms)>mean(mo)?"Tenere il ritmo ti fa bene.":"Prova ad alternarla con un giorno di pausa.",strength:strength(0,mean(ms)-mean(mo),ms.length)});
    const rows=weeks.map(w=>{ const ds=Array.from({length:7},(_,i)=>dateKey(addDays(parseDate(w),i))).filter(k=>days[k]);
      const m=moodOf(ds); return {n:ds.filter(k=>a.days.has(k)).length,m:m.length>=3?mean(m):null}; }).filter(r=>r.m!==null);
    const max=Math.max(0,...rows.map(r=>r.n)); if(max<2) return;
    const T=Math.max(2,Math.ceil(max/2)), hi=rows.filter(r=>r.n>=T), lo=rows.filter(r=>r.n<T);
    if(hi.length>=3 && lo.length>=3 && Math.abs(mean(hi.map(r=>r.m))-mean(lo.map(r=>r.m)))>=TIP_MOOD) {
      const up=mean(hi.map(r=>r.m))>mean(lo.map(r=>r.m));
      cands.push({kind:"freq",title:a.name,labels:[`${T} volte a settimana o più`,"Meno spesso"],rows:[M(mean(hi.map(r=>r.m)),mean(lo.map(r=>r.m)))],days:hi.length*7,
        advice:up?"Ti fa bene la costanza.":"Forse è meglio farla meno spesso.",strength:strength(0,mean(hi.map(r=>r.m))-mean(lo.map(r=>r.m)),hi.length*3)});
    }
  });
  // quando la salti
  Object.entries(skips).forEach(([id,s])=>{
    const a=acts[id]; if(!a) return;
    const ms=moodOf([...s.days].filter(k=>!a.days.has(k))), md=moodOf([...a.days]);
    if(ms.length>=TIP_MIN_DAYS && md.length>=TIP_MIN_DAYS && Math.abs(mean(ms)-mean(md))>=TIP_MOOD) cands.push({kind:"skip",title:s.name,labels:["Quando la salti","Quando la fai"],
      rows:[M(mean(ms),mean(md))],days:ms.length,advice:mean(ms)<mean(md)?"Sembra che ti manchi: proteggi questo momento.":"Forse ti pesa: prova ad alleggerirla.",strength:strength(0,mean(ms)-mean(md),ms.length)});
  });
  // breaks: one single card for all paused activities together
  const allKeys=rangeKeys("all").filter(k=>k<=today), seenP=new Set(), paused=[];
  [...data.activities.filter(a=>!secretActivity(a)),...data.fixed].filter(x=>(x.pauses||[]).length).forEach(item=>{
    const ref=refOfItem(item); if(!seenP.has(ref)) { seenP.add(ref); paused.push({ref,name:item.name}); } });
  if(paused.length) {
    const inP=allKeys.filter(k=>paused.some(p=>itemsOf(p.ref).some(it=>isPausedOn(it,k)))), out=allKeys.filter(k=>!inP.includes(k));
    const mi=inP.map(k=>moodScore(data.moods[k])).filter(Boolean), mo=out.map(k=>moodScore(data.moods[k])).filter(Boolean), many=paused.length>1;
    if(mi.length>=TIP_MIN_DAYS && mo.length>=TIP_MIN_DAYS && Math.abs(mean(mi)-mean(mo))>=TIP_MOOD) cands.push({kind:"pause",title:paused.map(p=>p.name).join(", "),labels:["In pausa","Nel resto del tempo"],
      rows:[M(mean(mi),mean(mo))],days:mi.length,advice:mean(mi)<mean(mo)?(many?"Forse ti mancavano: valuta di riprenderle.":"Forse ti mancava: valuta di riprenderla."):(many?"La pausa ti ha fatto bene: puoi tenerle più leggere.":"La pausa ti ha fatto bene: puoi tenerla più leggera."),strength:strength(0,mean(mi)-mean(mo),mi.length)});
  }
  // activities that are often skipped: look at the reasons before advising
  oftenSkippedTips(allKeys,today).forEach(c=>cands.push(c));
  // i più solidi, uno per tipo
  const tips=[], used=new Set();
  cands.sort((x,y)=>y.strength-x.strength).forEach(c=>{ if(tips.length<TIP_MAX && !used.has(c.kind)) { used.add(c.kind); tips.push(c); } });
  const avg=a=>a.sum/a.n;
  return {use:list.filter(a=>a.n&&avg(a)<0).sort((x,y)=>avg(x)-avg(y)).slice(0,5).map(a=>({...a,v:avg(a)})),
    give:list.filter(a=>a.n&&avg(a)>0).sort((x,y)=>avg(y)-avg(x)).slice(0,5).map(a=>({...a,v:avg(a)})),tips};
}
// Often-skipped activities: the advice depends on how you feel when you do them (wellbeing rating)
// and on what the data say about why they get skipped. Each sentence is a separate string for translation.
const OFTEN_WB=70, OFTEN_MIN=5;
function oftenSkippedTips(keys,today) {
  const recs={}, dayIds={}, dayLoad={};
  keys.forEach(key=>{
    const its=mergePlanAndLogs(key).filter(x=>x.activityId); dayIds[key]=new Set(its.map(x=>x.activityId)); dayLoad[key]=its.length;
    its.forEach(x=>{
      const a=activityById(x.activityId); if(!a||a.archived||secretActivity(a)||isHidden(a.id)) return;
      const st=x.status==="done"?"done":(x.status==="skipped"||(x.status==="pending"&&key<today))?"skip":null; if(!st) return;
      const wb=data.ratings["a:"+x.id]?.values?.benessere;
      (recs[a.id] ||= {a,rows:[]}).rows.push({key,st,time:x.time||"",wb});
    });
  });
  const out=[], pc=(n,d)=>Math.round(n/d*100), band=t=>{ const h=Number((t||"12").slice(0,2)); return h<12?"mattina":h<18?"pomeriggio":"sera"; };
  Object.values(recs).forEach(({a,rows})=>{
    const done=rows.filter(r=>r.st==="done"), sk=rows.filter(r=>r.st==="skip");
    if(rows.length<OFTEN_MIN || done.length/rows.length>.4) return;
    const wbs=done.map(r=>r.wb).filter(v=>v!==undefined), wb=wbs.length>=3?mean(wbs):null, lines=[], reasons=[];
    const rate=(list)=>list.length?list.filter(r=>r.st==="skip").length/list.length:0;
    // 1) other activities on the same days
    const others={}; rows.forEach(r=>dayIds[r.key].forEach(id=>{ if(id!==a.id) (others[id] ||= new Set()).add(r.key); }));
    Object.entries(others).forEach(([id,ds])=>{ const w=rows.filter(r=>ds.has(r.key)), wo=rows.filter(r=>!ds.has(r.key)), b=activityById(id);
      if(b && w.length>=3 && wo.length>=3 && rate(w)-rate(wo)>=.3) reasons.push({score:rate(w)-rate(wo),text:`Nei giorni in cui c'è anche «${b.name}» la salti più spesso (${pc(w.filter(r=>r.st==="skip").length,w.length)}% contro ${pc(wo.filter(r=>r.st==="skip").length,wo.length)}%): prova a tenerle in giorni diversi.`}); });
    // 2) very full days
    const lsk=mean(sk.map(r=>dayLoad[r.key])), ldo=done.length?mean(done.map(r=>dayLoad[r.key])):null;
    if(ldo!==null && lsk-ldo>=1) reasons.push({score:(lsk-ldo)/2,text:`La salti soprattutto nei giorni pieni (in media ${lsk.toFixed(1)} attività contro ${ldo.toFixed(1)} quando la fai): prova a collocarla in un giorno più tranquillo.`});
    // 3) weekday
    const byDay=[0,1,2,3,4,5,6].map(d=>rows.filter(r=>weekIndex(parseDate(r.key))===d));
    byDay.forEach((l,d)=>{ const rest=rows.filter(r=>!l.includes(r)); if(l.length>=3 && rest.length>=4 && rate(l)>=.75 && rate(l)-rate(rest)>=.3) {
      const day=addDays(mondayOf(new Date()),d).toLocaleDateString(locale(),{weekday:"long"});
      reasons.push({score:rate(l)-rate(rest),text:`La salti soprattutto di ${day} (${pc(l.filter(r=>r.st==="skip").length,l.length)}% delle volte): prova a collocarla in un altro giorno della settimana.`}); } });
    // 4) time of day
    const bands=["mattina","pomeriggio","sera"].map(n=>({n,l:rows.filter(r=>r.time&&band(r.time)===n)})), doneBand=bands.filter(b=>b.l.length>=3).sort((x,y)=>rate(x.l)-rate(y.l))[0];
    bands.forEach(b=>{ if(b.l.length>=3 && rate(b.l)>=.75 && doneBand && doneBand.n!==b.n && rate(b.l)-rate(doneBand.l)>=.3)
      reasons.push({score:rate(b.l)-rate(doneBand.l),text:`La salti soprattutto di ${b.n}: prova a metterla in un altro momento della giornata, di solito la fai di ${doneBand.n}.`}); });
    // 5) wellbeing when done together with another activity
    if(wb!==null) {
      const bIds=new Set(); done.forEach(r=>dayIds[r.key].forEach(id=>{ if(id!==a.id) bIds.add(id); }));
      bIds.forEach(id=>{ const b=activityById(id), w=done.filter(r=>r.wb!==undefined&&dayIds[r.key].has(id)), wo=done.filter(r=>r.wb!==undefined&&!dayIds[r.key].has(id));
        if(!b||w.length<2||wo.length<2) return; const x=mean(w.map(r=>r.wb)), y=mean(wo.map(r=>r.wb)), f=Math.round;
        if(x-y>=15) reasons.push({score:(x-y)/60,text:`Nei giorni in cui fai anche «${b.name}» ti senti meglio (benessere ${f(x)} contro ${f(y)} su 100): prova ad abbinarle.`});
        else if(y-x>=15) reasons.push({score:(y-x)/60,text:`Nei giorni in cui fai anche «${b.name}» il benessere scende (${f(x)} contro ${f(y)} su 100): meglio tenerle in momenti diversi.`}); });
    }
    reasons.sort((x,y)=>y.score-x.score);
    if(wb===null) lines.push("Non ho ancora tue valutazioni di questa attività: dopo averla fatta muovi le barrette di Com'è andata, così capisco se ti fa stare bene.");
    else if(wb>=OFTEN_WB) { lines.push(`Quando la fai il benessere medio è ${Math.round(wb)} su 100: vale la pena ritagliarle un po' di tempo.`);
      if(reasons.length) reasons.slice(0,2).forEach(r=>lines.push(r.text)); else lines.push("Nei dati non vedo un motivo chiaro: chiediti cosa te la fa saltare (stanchezza, poco tempo, altro) e prova a darle uno spazio fisso."); }
    else { lines.push(`Quando la fai il benessere medio è solo ${Math.round(wb)} su 100: forse ti pesa. Prova ad alleggerirla, con meno volte o meno tempo.`);
      const pair=reasons.find(r=>/ti senti meglio|scende/.test(r.text)); if(pair) lines.push(pair.text); }
    out.push({kind:"often",title:a.name,labels:["Fatta","Saltata"],rows:[["Volte",String(done.length),String(sk.length)],...(wb!==null?[["Benessere",`${Math.round(wb)}/100`,"—"]]:[])],days:rows.length,advice:lines,
      strength:1+sk.length/rows.length+Math.min(1,rows.length/10)});
  });
  return out.sort((x,y)=>y.strength-x.strength).slice(0,1);
}
const TIP_KINDS={together:"Attività insieme",full:"Giornate piene",streak:"Giorni di fila",freq:"Quante volte a settimana",skip:"Quando la salti",often:"La salti spesso",pause:"Durante una pausa"};
function tipHTML(t) {
  return `<div class="tipCard"><div class="tipKind">${TIP_KINDS[t.kind]||""}</div><div class="tipTitle" translate="no">${escapeHTML(t.title)}</div>
    <div class="tipCmp"><span></span><b>${t.labels[0]}</b><b>${t.labels[1]}</b></div>
    ${t.rows.map(r=>`<div class="tipCmp"><span>${r[0]}</span><i>${r[1]}</i><i>${r[2]}</i></div>`).join("")}
    <p class="tipDays">Basato su ${t.days} giorni</p>
    <div class="tipAdvice"><b>Cosa provare:</b>${Array.isArray(t.advice)?`<ul>${t.advice.map(x=>`<li>${escapeHTML(x)}</li>`).join("")}</ul>`:` ${t.advice}`}</div></div>`;
}
function renderEnergyCard() {
  if(!el("energyUse")) return;
  const r=energyReport();
  const bars=(rows,cls,empty)=>rows.length?rows.map(x=>`<div class="barRow"><div class="barEmoji">${x.icon?iconHTML(x.icon):""}</div>
    <div class="barName" translate="no">${escapeHTML(x.name)}</div>
    <div class="barTrack"><div class="barFill ${cls}" style="width:${Math.min(100,Math.abs(x.v))}%"></div></div>
    <div class="barCount">${sgn(x.v)}</div></div>`).join(""):`<p class="small">${empty}</p>`;
  el("energyUse").innerHTML=bars(r.use,"use","Non c'è ancora nessuna attività che consuma energia.");
  el("energyGive").innerHTML=bars(r.give,"give","Non c'è ancora nessuna attività che dà energia.");
  el("energyTips").innerHTML=r.tips.length?r.tips.map(tipHTML).join("")
    :`<p class="small">Non ho ancora trovato niente di chiaro: servono più giorni di dati. Meglio pochi consigli solidi che tanti casuali.</p>`;
}



/* --------------------------------------------------
   TEMI: STAGIONI (colori dell'app e giardino) E TEMA NOTTURNO
-------------------------------------------------- */
function seasonOf(date=new Date()) {
  const v=(date.getMonth()+1)*100+date.getDate();
  return v>=1221||v<320 ? "inverno" : v<621 ? "primavera" : v<923 ? "estate" : "autunno";
}
const currentSeason=()=>{ const t=data.theme||"standard"; return t==="auto"?seasonOf():t; };
const SEASON_UI={   // tonalità verso cui spostare i verdi dell'app, e sfondo
  primavera:{hue:338,cream:"#fcf1f4",bar:"#fcf1f4"},
  estate:{hue:192,cream:"#eef7f8",bar:"#eef7f8"},
  autunno:{hue:24,cream:"#f9efe2",bar:"#f9efe2"},
  inverno:{hue:224,cream:"#eef2f8",bar:"#eef2f8"}};
function toHSL(r,g,b) {
  r/=255; g/=255; b/=255; const mx=Math.max(r,g,b), mn=Math.min(r,g,b), l=(mx+mn)/2; let h=0, s=0;
  if(mx!==mn) { const d=mx-mn; s=l>.5?d/(2-mx-mn):d/(mx+mn);
    h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4; h*=60; }
  return [h,s,l];
}
function fromHSL(h,s,l) {
  const f=n=>{ const k=(n+h/30)%12, a=s*Math.min(l,1-l); return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))); };
  return [f(0),f(8),f(4)];
}
function shiftColor(str,target) {
  return str.replace(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b|rgba?\([^)]*\)/gi,m=>{
    let r,g,b,a=null;
    if(m[0]==="#") { let x=m.slice(1); if(x.length===3) x=[...x].map(c=>c+c).join(""); r=parseInt(x.slice(0,2),16); g=parseInt(x.slice(2,4),16); b=parseInt(x.slice(4,6),16); if(x.length===8) a=parseInt(x.slice(6,8),16)/255; }
    else { const n=m.match(/[\d.]+/g).map(Number); [r,g,b]=n; if(n.length>3) a=n[3]; }
    const [h,s,l]=toHSL(r,g,b);
    if(s<.1 || h<60 || h>200) return m;
    const [nr,ng,nb]=fromHSL((target+(h-140)*.45+360)%360,s,l);
    return a===null?`rgb(${nr},${ng},${nb})`:`rgba(${nr},${ng},${nb},${a.toFixed(3)})`;
  });
}
let themeProps=null, themeApplied="standard";
function collectThemeProps() {
  const out=[];
  const walk=rules=>[...rules].forEach(r=>{
    if(r.cssRules) walk(r.cssRules);
    if(r.style) for(let i=0;i<r.style.length;i++) {
      const p=r.style[i], v=r.style.getPropertyValue(p);
      if(/#[0-9a-f]{3,8}\b|rgba?\(/i.test(v)) out.push([r.style,p,v,r.style.getPropertyPriority(p)]);
    }
  });
  [...document.styleSheets].forEach(ss=>{ try { if(!ss.href || ss.href.startsWith(location.origin)) walk(ss.cssRules); } catch(e) {} });
  return out;
}
function applyTheme() {
  const season=currentSeason(), ui=SEASON_UI[season];
  document.documentElement.dataset.season=season;
  if(season!==themeApplied) {
    themeProps ||= collectThemeProps();
    themeProps.forEach(([st,p,v,pr])=>st.setProperty(p,ui?shiftColor(v,ui.hue):v,pr));
    themeApplied=season;
  }
  document.documentElement.style.setProperty("--cream",ui?ui.cream:"#f6f4ec");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",nightOn()?"#1a1a1a":(ui?ui.bar:"#f6f4ec"));
  if(el("themeSel")) { el("themeSel").value=data.theme||"standard"; el("nightSel").value=data.night||"off"; }
}
const nightOn=()=>{ const n=data.night||"off"; if(n==="on") return true; if(n!=="auto") return false; const h=new Date().getHours(); return h>=20||h<5; };
function applyNight() {
  document.documentElement.classList.toggle("night",nightOn());
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",nightOn()?"#1a1a1a":(SEASON_UI[currentSeason()]?.bar||"#f6f4ec"));
}
function setTheme(v) { data.theme=v; saveData(); applyTheme(); renderGarden(); }
function setNight(v) { data.night=v; saveData(); applyNight(); }
setInterval(()=>{ applyNight(); if(!!document.getElementById('festLayer')!==!!(!data.festOff&&festKindToday())) applyFestive(); if(themeApplied!==currentSeason()) applyTheme(); if(gardenSeasonId&&gardenSeasonId!==seasonOf()) renderGarden(); },60000);

/* il giardino segue la stagione */
const GARDEN_SEASONS={
  primavera:{sky:["#bfe3f7","#f3fbf0"],hill:"#b4d98a",ground:"#b5dc84",patch:"#c4e695",tuft:"#78a850",leaf:"#a6d17a",leafS:"#74a252",fruit:"#f7b6cb",flakes:["#f9c6d6","#ffe3ec","#ffffff"],flakeN:1.6},
  estate:{sky:["#8fd0f2","#e9f7f6"],hill:"#98c46c",ground:"#9cc866",patch:"#aad474",tuft:"#5f9a3f",leaf:"#6fae4c",leafS:"#4a8236",fruit:"#f5707a",flakes:["#fff3a8","#ffe27a"],flakeN:.6},
  autunno:{sky:["#d9c3b0","#fbe7cc"],hill:"#cfa85a",ground:"#c9b062",patch:"#d6bd74",tuft:"#a8803a",leaf:"#e08a3c",leafS:"#b5602a",fruit:"#c9552e",flakes:["#e5893c","#c7552b","#e8b04a"],flakeN:1.8},
  inverno:{sky:["#b9cadf","#eef3f8"],hill:"#dfe9ef",ground:"#eaf1f5",patch:"#f7fafc",tuft:"#9fb4bf",leaf:"#a7c3b3",leafS:"#7c9a8b",fruit:"#ffffff",flakes:["#ffffff","#e4f0fa"],flakeN:1.6}};
let GS=null;

/* --------------------------------------------------
   ASPETTO: GRANDEZZA DEI TESTI E FONT
-------------------------------------------------- */
const FONTS={
  nunito:`"Nunito",ui-rounded,"SF Pro Rounded","Trebuchet MS",sans-serif`,
  atkinson:`"Atkinson Hyperlegible","Nunito",ui-rounded,Verdana,sans-serif`,
  lora:`"Lora",Georgia,"Times New Roman",serif`,
  hand:`"Patrick Hand","Comic Sans MS","Segoe Print",cursive`,
  quicksand:`"Quicksand","Nunito",ui-rounded,sans-serif`,
  fredoka:`"Fredoka","Nunito",ui-rounded,sans-serif`,
  comfortaa:`"Comfortaa","Nunito",ui-rounded,sans-serif`,
  poppins:`"Poppins","Nunito",system-ui,sans-serif`,
  merriweather:`"Merriweather",Georgia,"Times New Roman",serif`,
  playfair:`"Playfair Display",Georgia,"Times New Roman",serif`,
  caveat:`"Caveat","Patrick Hand","Comic Sans MS",cursive`,
  dancing:`"Dancing Script","Segoe Script","Brush Script MT",cursive`,
  system:`system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`};
let scaleStyle=null;
function buildScaleRules() {   // tutti i font-size in px del foglio di stile, moltiplicati per --fs
  const out=[];
  const walk=(rules,wrap)=>[...rules].forEach(r=>{
    if(r.cssRules && r.media) { const inner=[]; walk(r.cssRules,x=>inner.push(x)); if(inner.length) out.push(`@media ${r.media.mediaText}{${inner.join("")}}`); }
    else if(r.style && r.selectorText && /^[\d.]+px$/.test(r.style.fontSize)) wrap(`${r.selectorText}{font-size:calc(${r.style.fontSize} * var(--fs,1)) !important}`);
  });
  [...document.styleSheets].forEach(ss=>{ try { if(ss.cssRules && !ss.href?.startsWith("http")) walk(ss.cssRules,x=>out.push(x)); } catch(e) {} });
  return out.join("\n");
}
function applyAppearance() {
  const root=document.documentElement, sc=(data.fontScale||100)/100;
  root.style.setProperty("--fs",String(sc));
  root.style.setProperty("--ff",FONTS[data.fontFamily]||FONTS.nunito);
  if(sc!==1 && !scaleStyle) { scaleStyle=document.createElement("style"); scaleStyle.textContent=buildScaleRules(); document.head.appendChild(scaleStyle); }
  document.body.style.fontSize=`calc(16px * ${sc})`;
  if(el("fontScale")) { el("fontScale").value=data.fontScale||100; el("fontScaleVal").textContent=(data.fontScale||100)+"%"; el("fontFamily").value=data.fontFamily||"nunito"; }
}
function setFontScale(v) { data.fontScale=Math.max(85,Math.min(130,Number(v)||100)); saveData(); applyAppearance(); }
function setFontFamily(v) { data.fontFamily=FONTS[v]?v:"nunito"; saveData(); applyAppearance(); }

/* --------------------------------------------------
   SONNO E USO DEL TELEFONO
   Dentro l'app Android può esserci il plugin nativo "LittleDevice" (window.Capacitor.Plugins.LittleDevice) con:
     getSleep({days}) -> {items:[{date:"AAAA-MM-GG",bed:"HH:MM",wake:"HH:MM"}]}   (ultimo schermo spento / prima accensione)
     getUsage({days,packages}) -> {items:[{date,package,minutes}]}
     listApps() -> {apps:[{package,label}]}      requestUsageAccess()
   Dal browser il telefono non lascia leggere questi dati: si usa l'ultima/prima apertura dell'app, o l'orario scritto a mano.
-------------------------------------------------- */
// Native plugin bridge (Android app only). Capacitor 8 needs registerPlugin for custom plugins.
let _ld;
function LD() {
  if(_ld!==undefined) return _ld;
  const C=window.Capacitor;
  try { _ld=(C&&C.isNativePlatform&&C.isNativePlatform()&&C.registerPlugin)?C.registerPlugin("LittleDevice"):null; } catch(e) { _ld=null; }
  return _ld;
}
const isNative=()=>!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
// Calls a plugin method; returns {ok,value,code}. "UNIMPLEMENTED" means the installed app is older than the web files.
async function callDevice(method,args) {
  const d=LD(); if(!d) return {ok:false,code:"WEB"};
  try { return {ok:true,value:await d[method](args||{})}; }
  catch(e) { const m=String(e&&(e.code||e.message)||e); return {ok:false,code:/UNIMPLEMENTED|not implemented/i.test(m)?"OLD_APP":/NO_ACCESS/i.test(m)?"NO_ACCESS":"ERROR",msg:m}; }
}
function deviceMessage(code) {
  if(code==="WEB") return "Questa funzione legge i dati del telefono e funziona solo nell'app Android installata, non dal browser.";
  if(code==="OLD_APP") return "L'app installata sul telefono è una versione vecchia e non ha ancora questa funzione. Installa l'ultima versione dell'app e riprova.";
  if(code==="NO_ACCESS") return "Manca il permesso «Accesso ai dati di utilizzo». Si attiva a mano: nelle impostazioni di Android cerca Little by Little e accendi il permesso, poi torna qui.";
  return "Non sono riuscita a leggere i dati del telefono. Riprova tra un attimo.";
}
const hhmm=d=>`${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
function sleepHours(e) { if(!e||!e.bed||!e.wake) return null; let m=toMin(e.wake)-toMin(e.bed); if(m<=0) m+=1440; return Math.round(m/6)/10; }
const sleepOf=key=>sleepHours((data.sleep||{})[key]);
const sleepDeficit=key=>{ const h=sleepOf(key); return h===null?0:Math.max(0,7-h); };
const SEEN_KEY="lbl_last_seen";
function sleepBeat() { try { localStorage.setItem(SEEN_KEY,String(Date.now())); } catch(e) {} }
function sleepCheck() {
  if(data.sleepAuto) {
    let last=0; try { last=Number(localStorage.getItem(SEEN_KEY)||0); } catch(e) {}
    const now=Date.now();
    if(last && now-last>=3*36e5 && now-last<=18*36e5) {
      const b=new Date(last), w=new Date(now), key=dateKey(w);
      if((b.getHours()>=19||b.getHours()<6) && w.getHours()>=3 && w.getHours()<15 && (!(data.sleep||{})[key]||data.sleep[key].src==='app')) {
        (data.sleep ||= {})[key]={bed:hhmm(b),wake:hhmm(w),src:"app"}; saveData(); renderAll();
      }
    }
  }
  sleepBeat(); syncDevice();
}
async function syncDevice() {
  if(!LD()) return;
  let changed=false;
  if(data.sleepAuto) {
    const r=await callDevice("getSleep",{days:7});
    if(r.ok) { (r.value.items||[]).forEach(i=>{ const cur=(data.sleep ||= {})[i.date]; if(!cur||cur.src!=="manual") { data.sleep[i.date]={bed:i.bed,wake:i.wake,src:"phone"}; changed=true; } }); }
    else if(r.code==="NO_ACCESS") data.deviceNote=deviceMessage("NO_ACCESS");
  }
  if(data.usageOn && (data.usageApps||[]).length) {
    const r=await callDevice("getUsage",{days:7,packages:data.usageApps.map(a=>a.pkg)});
    if(r.ok) { data.usage ||= {}; (r.value.items||[]).forEach(i=>{ (data.usage[i.date] ||= {})[i.package]=i.minutes; }); changed=true; }
  }
  if(changed) { saveData(); renderAll(); renderSleepSettings(); }
}
async function ensureUsageAccess() {
  const r=await callDevice("hasUsageAccess");
  if(!r.ok) { alert(deviceMessage(r.code)); return false; }
  if(r.value.granted) return true;
  alert("Android vuole che tu dia il permesso a mano: si apre la pagina «Accesso ai dati di utilizzo». Cerca Little by Little, accendi l'interruttore e poi torna nell'app. I dati restano solo sul tuo telefono.");
  await callDevice("requestUsageAccess");
  return false;
}
async function setSleepAuto(on) {
  if(on && isNative()) { if(!(await ensureUsageAccess())) { data.sleepAuto=true; saveData(); renderSleepSettings(); return; } }
  data.sleepAuto=on; saveData(); if(on) { sleepBeat(); syncDevice(); } renderSleepSettings(); renderAll();
}
async function setUsageOn(on) {
  if(on) {
    if(!LD()) { alert(deviceMessage("WEB")); el("usageOn").checked=false; return; }
    data.usageOn=true; saveData(); renderSleepSettings();
    if(await ensureUsageAccess()) syncDevice();
    return;
  }
  data.usageOn=false; saveData(); renderSleepSettings();
}
function filterApps() {
  const q=el("appSearch").value.trim().toLowerCase();
  document.querySelectorAll("#usageApps .pickRow").forEach(r=>r.hidden=!!q && !r.textContent.toLowerCase().includes(q));
}
async function chooseApps() {
  if(!LD()) { alert(deviceMessage("WEB")); return; }
  const r=await callDevice("listApps");
  if(!r.ok) { alert(deviceMessage(r.code)); return; }
  const chosen=new Set((data.usageApps||[]).map(a=>a.pkg));
  el("usageApps").innerHTML=`<input id="appSearch" type="search" placeholder="Cerca un'app" oninput="filterApps()">`+(r.value.apps||[]).map(a=>`<label class="pickRow"><input type="checkbox" value="${escapeHTML(a.package)}" data-label="${escapeHTML(a.label)}" ${chosen.has(a.package)?"checked":""} onchange="saveApps()"><span translate="no">${escapeHTML(a.label)}</span></label>`).join("");
}
function saveApps() { data.usageApps=[...document.querySelectorAll("#usageApps input:checked")].map(c=>({pkg:c.value,label:c.dataset.label})); saveData(); renderAll(); }
function saveSleepManual() {
  const bed=el("sleepBed").value, wake=el("sleepWake").value;
  if(!bed||!wake) { alert("Scrivi entrambi gli orari."); return; }
  (data.sleep ||= {})[dateKey(new Date())]={bed,wake,src:"manual"}; saveData(); renderSleepSettings(); renderAll(); playSound("save");
}
function renderSleepSettings() {
  if(!el("sleepAuto")) return;
  el("sleepAuto").checked=!!data.sleepAuto; el("usageOn").checked=!!data.usageOn;
  const keys=Object.keys(data.sleep||{}).sort(), last=keys[keys.length-1], e=last&&data.sleep[last];
  el("sleepLast").textContent=e?`${shortDay(last)}: ${e.bed} → ${e.wake} (${sleepOf(last)} h)`:"Non c'è ancora nessuna notte salvata.";
  if(e) { el("sleepBed").value=e.bed; el("sleepWake").value=e.wake; }
  if(!(data.usageApps||[]).length || !el("usageApps").querySelector("input")) el("usageApps").innerHTML=(data.usageApps||[]).length
    ?`<p class="small">App controllate: <span translate="no">${escapeHTML(data.usageApps.map(a=>a.label).join(", "))}</span></p>`:`<p class="small">Nessuna app scelta.</p>`;
}
function renderSleepCard() {
  if(!el("sleepBars")) return;
  const today=dateKey(new Date()), keys=rangeKeys().filter(k=>k<=today), f1=v=>v.toFixed(1);
  const nights=keys.filter(k=>sleepOf(k)!==null), hrs=nights.map(sleepOf), tips=[];
  el("sleepBars").innerHTML=nights.length?`<p class="small">Sonno medio: ${f1(mean(hrs))} ore in ${nights.length} notti</p>`
    +nights.slice(-7).map(k=>`<div class="barRow"><div class="barName" translate="no">${shortDay(k)}</div><div class="barTrack"><div class="barFill ${sleepOf(k)<6?"use":"give"}" style="width:${Math.min(100,sleepOf(k)/10*100)}%"></div></div><div class="barCount">${sleepOf(k)} h</div></div>`).join("")
    :`<p class="small">Non ci sono ancora notti salvate: attiva il salvataggio automatico nelle impostazioni o scrivi tu gli orari.</p>`;
  const mood=k=>moodScore(data.moods[k]), shortN=nights.filter(k=>sleepOf(k)<6&&mood(k)), longN=nights.filter(k=>sleepOf(k)>=7&&mood(k));
  if(nights.length>=MIN_SAMPLES && mean(hrs)<6.5) tips.push(`Dormi in media ${f1(mean(hrs))} ore a notte: è un po' poco, e lo tengo in conto quando propongo il riposo.`);
  if(shortN.length>=MIN_SAMPLES && longN.length>=MIN_SAMPLES && mean(shortN.map(mood))<=mean(longN.map(mood))-.3)
    tips.push(`Dopo una notte corta (meno di 6 ore) l'umore è più basso: ${f1(mean(shortN.map(mood)))} contro ${f1(mean(longN.map(mood)))} su 5 dopo una notte di 7 ore o più. Prova ad andare a letto un po' prima.`);
  const apps=data.usageApps||[], per=app=>keys.map(k=>({k,m:(data.usage?.[k]||{})[app.pkg]})).filter(x=>x.m!==undefined);
  const rows=apps.map(a=>({a,list:per(a)})).filter(r=>r.list.length);
  el("usageBars").innerHTML=rows.length?rows.map(r=>{ const avg=mean(r.list.map(x=>x.m));
      return `<div class="barRow"><div class="barName" translate="no">${escapeHTML(r.a.label)}</div><div class="barTrack"><div class="barFill use" style="width:${Math.min(100,avg/180*100)}%"></div></div><div class="barCount">${Math.round(avg)} min</div></div>`; }).join("")
      +`<p class="small">Media al giorno.</p>`
    :`<p class="small">Non ci sono ancora dati sull'uso delle app: attivali nelle impostazioni (serve l'app Android).</p>`;
  rows.forEach(r=>{
    const withMood=r.list.filter(x=>mood(x.k)); if(withMood.length<6) return;
    const med=mean(withMood.map(x=>x.m));
    const hi=withMood.filter(x=>x.m>med), lo=withMood.filter(x=>x.m<=med);
    if(hi.length>=MIN_SAMPLES && lo.length>=MIN_SAMPLES && Math.abs(mean(hi.map(x=>mood(x.k)))-mean(lo.map(x=>mood(x.k))))>=.3) tips.push(mean(hi.map(x=>mood(x.k)))<mean(lo.map(x=>mood(x.k)))
      ?`Nei giorni in cui usi molto «${r.a.label}» (più di ${Math.round(med)} minuti) l'umore è più basso: ${f1(mean(hi.map(x=>mood(x.k))))} contro ${f1(mean(lo.map(x=>mood(x.k))))} su 5. Magari prova a ridurlo.`
      :`Nei giorni in cui usi molto «${r.a.label}» (più di ${Math.round(med)} minuti) l'umore è più alto: ${f1(mean(hi.map(x=>mood(x.k))))} contro ${f1(mean(lo.map(x=>mood(x.k))))} su 5.`);
  });
  el("sleepTips").innerHTML=tips.length?tips.map(t=>`<p class="notice">${escapeHTML(t)}</p>`).join(""):`<p class="small">Non ho ancora abbastanza dati per dirti qualcosa.</p>`;
}
document.addEventListener("visibilitychange",()=>{ if(document.hidden) sleepBeat(); else sleepCheck(); });
window.addEventListener("pagehide",sleepBeat);
setInterval(()=>{ if(!document.hidden) sleepBeat(); },60000);
setTimeout(sleepCheck,2000);
function renderInsights() {
  const r=insights();
  const card=(x,kind)=>{
    const text=(kind==="best"?x.good:x.bad)[0] || (kind==="best"
      ? `Sembrerebbe che con «${x.name}» le tue giornate e valutazioni siano tra le più serene.`
      : `Sembrerebbe che con «${x.name}» le giornate e le valutazioni siano un po' più faticose.`);
    return `<div class="insight ${kind}"><div class="activityEmoji">${x.icon?iconHTML(x.icon):`<img class="ico" src="${friendIcon()}" alt="">`}</div>
      <div><b translate="no">${escapeHTML(x.name)}</b><p>${escapeHTML(text)}</p>
      ${x.mood!==null&&x.moodOut!==null?`<p class="small">${x.mood>x.moodOut+.2?"Nei giorni in cui la fai l'umore è più alto":x.mood<x.moodOut-.2?"Nei giorni in cui la fai l'umore è più basso":"Nei giorni in cui la fai l'umore è simile agli altri"}: ${x.mood.toFixed(1)} contro ${x.moodOut.toFixed(1)} su 5.</p>`:""}
      <small>${[x.samples===1?"fatta in 1 giorno":`fatta in ${x.samples} giorni`,x.wb!==null?`benessere ${Math.round(x.wb)}`:"",x.stress!==null?`stress ${Math.round(x.stress)}`:""].filter(Boolean).join(" · ")}</small></div></div>`;
  };
  const names=list=>list.map(x=>x.name).join(", ");
  el("insightSummary").innerHTML=[
    r.best.length?`Sembrerebbe che le tue giornate migliori ruotino attorno a «${escapeHTML(names(r.best))}».`:"",
    r.worst.length?`Sembrerebbe che «${escapeHTML(names(r.worst))}» sia ciò che ti pesa di più in questo periodo.`:"",
    r.trend==="up"?"Sembrerebbe che il tuo umore stia salendo rispetto all'inizio del periodo.":r.trend==="down"?"Sembrerebbe che il tuo umore sia un po' sceso rispetto all'inizio del periodo: magari concediti qualcosa di dolce.":r.trend==="flat"?"Sembrerebbe che il tuo umore si mantenga stabile nel periodo.":""
  ].filter(Boolean).map(t=>`<p class="notice">${t}</p>`).join("");
  el("insightBest").innerHTML=r.best.map(x=>card(x,"best")).join("")||`<p class="small">Non ho ancora abbastanza indizi.</p>`;
  el("insightWorst").innerHTML=r.worst.map(x=>card(x,"worst")).join("")||`<p class="small">Niente che pesi, per quello che vedo finora.</p>`;
  el("insightNotes").innerHTML=r.notes.slice(0,3).map(t=>`<p class="notice">${escapeHTML(t)}</p>`).join("");
}
function catThought() {   // un pensiero al giorno, preso dalle statistiche
  const r=insights("all");
  const list=r.best.flatMap(x=>x.good.slice(0,1)).concat(r.worst.flatMap(x=>x.bad.slice(0,1)),r.notes);
  return list.length ? list[Math.floor(Date.now()/86400000)%list.length] : "";
}

/* ---- panoramica ogni tre mesi (e a capodanno) ---- */
const periodStartKey=d=>`${d.getFullYear()}-${String(Math.floor(d.getMonth()/3)*3+1).padStart(2,"0")}-01`;
function periodReport(from,to) {
  const today=dateKey(new Date()), end=to>today?today:to, range={from,to:end};
  const keys=[]; for(let d=parseDate(from); dateKey(d)<=end; d=addDays(d,1)) keys.push(dateKey(d));
  const counts={}, extra={count:0,minutes:0}; let beans=0, active=0;
  keys.forEach(key=>{
    const b=beansOf(key), ex=shownExtras(key).filter(isDone);
    if(b.length||ex.length) active++;
    beans+=b.length; extra.count+=ex.length; extra.minutes+=ex.reduce((a,x)=>a+(x.duration||0),0);
    b.forEach(x=>{ const v=view(x), id=x.activityId||"a:"+nameKey(v.name); if(!isHidden(id)) (counts[id] ||= {name:v.name,count:0}).count++; });
  });
  const moodKeys=Object.keys(data.moods).filter(k=>moodScore(data.moods[k])), inP=moodKeys.filter(k=>k>=from&&k<=end);
  const mood=inP.length>=3?mean(inP.map(k=>moodScore(data.moods[k]))):null;
  const moodAll=moodKeys.length>=6?mean(moodKeys.map(k=>moodScore(data.moods[k]))):null;
  const first=firstDay(), totalKeys=Math.max(1,Math.round((parseDate(today)-parseDate(first))/864e5)+1);
  let activeAll=0; for(let d=parseDate(first); dateKey(d)<=today; d=addDays(d,1)) { const k=dateKey(d); if(beansOf(k).length||shownExtras(k).some(isDone)) activeAll++; }
  const ratings=Object.values(data.ratings).filter(r=>r.date>=from&&r.date<=end);
  const avg=m=>{ const v=ratings.map(r=>r.values[m]).filter(v=>v!==undefined); return v.length>=3?mean(v):null; };
  // l'attività saltata più spesso
  const skipped={}; allItems().filter(x=>x.activityId && !x.replaced && x.date>=from && x.date<=end && (x.date<today||x.status!=="pending")).forEach(x=>{
    const a=activityById(x.activityId); if(!a||isHidden(a.id)) return; const o=skipped[a.id] ||= {name:a.name,total:0,done:0}; o.total++; if(x.status==="done") o.done++; });
  const often=Object.values(skipped).filter(o=>o.total>=4 && o.done/o.total<=.4).sort((a,b)=>a.done/a.total-b.done/b.total)[0];
  const ins=insights(range);
  return {days:keys.length,active,beans,extra,top:Object.values(counts).sort((a,b)=>b.count-a.count)[0],mood,moodAll,
    rate:keys.length?active/keys.length:0,rateAll:activeAll/totalKeys,wb:avg("benessere"),stress:avg("stress"),often,best:ins.best[0],worst:ins.worst[0]};
}
function overviewLines(r) {
  const out=[];
  if(r.active<3) return ["In questo periodo non ho ancora abbastanza dati per dirti qualcosa: continua a segnare quello che fai e la prossima panoramica sarà più ricca."];
  out.push(`In questo periodo hai completato ${r.beans} ${r.beans===1?"attività":"attività"} in ${r.active} giorni su ${r.days}.`);
  if(r.extra.count) out.push(r.extra.minutes?`Hai anche fatto ${r.extra.count} attività extra, per ${hours(r.extra.minutes)} in tutto.`:`Hai anche fatto ${r.extra.count} attività extra.`);
  if(r.top) out.push(`Quella che hai coltivato di più è «${r.top.name}» (${r.top.count} volte).`);
  if(r.mood!==null) {
    out.push(`Il tuo umore medio è stato ${r.mood.toFixed(1)} su 5.`);
    if(r.moodAll!==null) out.push(r.mood>=r.moodAll+.25?`È più alto della tua media da quando usi l'app (${r.moodAll.toFixed(1)}).`:r.mood<=r.moodAll-.25?`È un po' più basso della tua media da quando usi l'app (${r.moodAll.toFixed(1)}).`:`È in linea con la tua media da quando usi l'app (${r.moodAll.toFixed(1)}).`);
  }
  const p=v=>Math.round(v*100);
  out.push(r.rate>=r.rateAll+.08?`Sei più costante del solito: nel ${p(r.rate)}% dei giorni hai fatto qualcosa, contro il ${p(r.rateAll)}% da quando usi l'app.`
    :r.rate<=r.rateAll-.08?`È stato un periodo più calmo del solito: nel ${p(r.rate)}% dei giorni hai fatto qualcosa, contro il ${p(r.rateAll)}% da quando usi l'app.`:"");
  if(r.wb!==null) out.push(r.stress!==null?`Nelle valutazioni, il tuo benessere medio è ${Math.round(r.wb)} su 100 e lo stress ${Math.round(r.stress)} su 100.`:`Nelle valutazioni, il tuo benessere medio è ${Math.round(r.wb)} su 100.`);
  if(r.best) out.push(`Sembrerebbe che «${r.best.name}» ti faccia bene.`);
  if(r.worst) out.push(`Sembrerebbe che «${r.worst.name}» ti pesi un po': magari concediti più respiro intorno.`);
  if(r.often) out.push(`Ti capita di saltare spesso «${r.often.name}»: in Energia e abitudini trovi qualche spunto sul perché.`);
  out.push(r.mood===null?"Continua a scegliere la faccina di ogni giorno: mi aiuta a capire come stai.":r.mood>=4?"Nel complesso sembra un periodo sereno: continua così, un passetto alla volta.":r.mood<=2.5?"Nel complesso è stato un periodo faticoso: ricordati di essere gentile con te e di chiedere una mano quando serve.":"Nel complesso è stato un periodo con alti e bassi, ed è del tutto normale. Ci sei, e questo conta.");
  return out.filter(Boolean);
}
function openOverview(kind,from,to) {
  const r=periodReport(from,to), month=d=>d.toLocaleDateString(locale(),{month:"long"});
  const f=parseDate(from), t=parseDate(to>dateKey(new Date())?dateKey(new Date()):to);
  const title=kind==="year"?`Panoramica del ${f.getFullYear()}`:kind==="quarter"?"Panoramica degli ultimi tre mesi":"Panoramica fino a oggi";
  const period=kind==="year"?String(f.getFullYear()):`${month(f)} – ${month(t)} ${t.getFullYear()}`;
  const face=r.mood===null?friendIcon():ICONS[moods[Math.max(0,Math.min(4,5-Math.round(r.mood)))].icon];
  el("overviewBody").innerHTML=`<div class="overviewHead"><img src="${friendIcon()}" alt=""><div><h2>${title}</h2><small translate="no">${escapeHTML(period)}</small></div></div>
    <p class="notice">${escapeHTML(say(data.userName?`${data.userName}, guarda quanta strada hai fatto!`:"Guarda quanta strada hai fatto!"))}</p>
    ${r.active>=3?`<div class="statsGrid overviewStats">
      <div class="statBox"><div class="statNumber">${r.beans}</div><div class="statLabel">Fagiolini raccolti</div></div>
      <div class="statBox"><div class="statNumber">${r.active}</div><div class="statLabel">Giorni attivi</div></div>
      <div class="statBox"><div class="statNumber">${r.extra.count}</div><div class="statLabel">Attività extra</div></div>
      <div class="statBox"><div class="statNumber">${r.mood===null?"–":`<img class="ico" src="${face}" alt="">`}</div><div class="statLabel">Umore medio</div></div></div>`:""}
    ${overviewLines(r).map(x=>`<p>${escapeHTML(x)}</p>`).join("")}`;
  el("overviewDialog").showModal(); el("overviewDialog").scrollTop=0; playSound("done");
}
function lastQuarter() {
  const now=new Date(), start=new Date(now.getFullYear(),Math.floor(now.getMonth()/3)*3,1);
  const from=new Date(start.getFullYear(),start.getMonth()-3,1);
  return {from:dateKey(from),to:dateKey(addDays(start,-1)),january:start.getMonth()===0};
}
function checkOverview() {
  const key=periodStartKey(new Date());
  if(data.overviewSeen===key || document.hidden || touring() || document.querySelector("dialog[open]")) return;
  const q=lastQuarter();
  data.overviewSeen=key; saveData();
  if(q.january) {   // a capodanno: l'anno appena finito
    const y=Number(q.to.slice(0,4)), from=`${y}-01-01`>firstDay()?`${y}-01-01`:firstDay();
    if(periodReport(from,q.to).active>=3) openOverview("year",from,q.to);
  } else if(q.to>=firstDay() && periodReport(q.from>firstDay()?q.from:firstDay(),q.to).active>=3) openOverview("quarter",q.from>firstDay()?q.from:firstDay(),q.to);
}
function showOverviewNow(kind) {
  const today=dateKey(new Date());
  if(kind==="year") openOverview("year",`${currentMonth.getFullYear()}-01-01`>firstDay()?`${currentMonth.getFullYear()}-01-01`:firstDay(),`${currentMonth.getFullYear()}-12-31`);
  else { const q=lastQuarter(); openOverview("quarter",q.from>firstDay()?q.from:firstDay(),q.to<firstDay()?today:q.to); }
}
setTimeout(checkBirthday,1800); setTimeout(checkOverview,2500); document.addEventListener("visibilitychange",()=>{ setTimeout(checkBirthday,1200); setTimeout(checkOverview,1500); });

/* ---- le barrette nel tempo ---- */
function renderTrends() {
  const all=Object.values(data.ratings).filter(r=>Object.keys(r.values).length && inRange(r.date));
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
// Ask the WebView to keep our storage (photos live in IndexedDB inside the app) instead of evicting it when space is low.
function keepStorage() { try { navigator.storage?.persist?.(); } catch(e) {} }
keepStorage();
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
    ? `<img src="${pendingPhoto}" alt="Anteprima"><button class="danger" onclick="pendingPhoto='';pendingCaption='';showPreview()">Togli foto</button>
       <input maxlength="200" aria-label="Descrizione della foto" placeholder="Descrizione della foto (facoltativa)" value="${escapeHTML(pendingCaption)}" oninput="pendingCaption=this.value">` : "";
}
let savingMemory=false;
async function saveMemory() {
  const text=el("memoryText").value.trim();
  if(savingMemory) return;
  if(!text && !pendingPhoto) { alert("Scrivi qualcosa o scegli una foto"); return; }
  savingMemory=true;
  const memory={id:uid(),text,photo:null};
  if(pendingPhoto && pendingCaption.trim()) memory.caption=pendingCaption.trim();
  try {
    if(pendingPhoto) { memory.photo=memory.id; await putPhoto(memory.photo,pendingPhoto); }
    (data.memories[dateKey(new Date())] ||= []).push(memory);
    saveData();
    el("memoryText").value=""; pendingPhoto=""; pendingCaption=""; showPreview(); diaryIndex=null; renderAll(); playSound("save");
  } catch(e) { alert("Non riesco a salvare la foto. Il tuo testo è ancora qui."); }
  finally { savingMemory=false; }
}
function deleteMemory(key,id) {
  if(!confirm("Vuoi eliminare questo ricordo?")) return;
  const m=(data.memories[key]||[]).find(x=>x.id===id);
  if(m?.photo) trashPhoto(m.photo);
  data.memories[key]=data.memories[key].filter(x=>x.id!==id);
  playSound("bin"); saveData(); renderAll();
}
function memoriesHTML(key) {
  return (data.memories[key]||[]).map(m=>`<div class="memory">
    ${m.photo?`<img data-photo="${escapeHTML(m.photo)}" alt="Foto del ricordo" onclick="zoomPhoto(this)">`:""}
    ${m.caption?`<div class="photoCaption" translate="no">${escapeHTML(m.caption)}</div>`:""}
    <div class="noteText" translate="no">${escapeHTML(m.text)}</div>
    <button class="secondary editButton" onclick="editMemory('${key}','${escapeHTML(m.id)}')">✎ Modifica</button>
    <button class="danger" aria-label="Elimina ricordo" onclick="deleteMemory('${key}','${escapeHTML(m.id)}')">×</button></div>`).join("");
}
function loadPhotos() {
  document.querySelectorAll("img[data-photo]:not([src])").forEach(img=>
    getPhoto(img.dataset.photo).then(url=>{ if(url) img.src=url; else { img.alt="Foto non disponibile"; img.classList.add("photoMissing"); } }).catch(()=>{ img.classList.add("photoMissing"); }));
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
  return `<button class="pageDate" onclick="openDiaryDays()">${formatDate(parseDate(entry.key))}</button>
    <div class="pageBody">
      ${entry.photo?`<div class="polaroid"><img data-photo="${escapeHTML(entry.photo)}" alt="Foto del ricordo" onclick="zoomPhoto(this)">${entry.caption?`<div class="photoCaption" translate="no">${escapeHTML(entry.caption)}</div>`:""}</div>`:""}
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
  el("diaryTools").hidden=!list.length;
  renderRecall();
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
  if(!myMeow) { (GREET_FN[data.greetSound]||VOICE_SOUNDS[friend().code]||cuddle)(); return; }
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
let band=null;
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
function saveMusic() { try { localStorage.setItem(MUSIC_KEY,JSON.stringify(music)); } catch(e) {} }
function updateMusicButton() {
  el("musicButton").textContent=music.on?"Musica: sì":"Musica: no";
  el("musicButton").setAttribute("aria-pressed",music.on);
  document.querySelectorAll(".musicStyles button").forEach(b=>{
    const on=b.dataset.music===styleOf(); b.classList.toggle("selected",on); b.setAttribute("aria-pressed",on);
  });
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
  if(!e.target.closest?.("#musicButton, .musicStyles")) startMusic();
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
const GREET_SOUNDS=[["amico","Il suono del mio amico"],["carillon","Carillon"],["campanelle","Campanelle"],["bolle","Bollicine"],["arpa","Arpa"],["uccellino","Uccellino"],["stelline","Stelline"]];
function renderGreetSounds() {
  const cur=data.greetSound||"amico";
  el("greetSounds").innerHTML=GREET_SOUNDS.map(([id,name])=>`<button type="button" class="${id===cur?"selected":""}" aria-pressed="${id===cur}" onclick="chooseGreet('${id}')">${name}</button>`).join("");
}
function chooseGreet(id) { data.greetSound=id; saveData(); renderGreetSounds(); playSound("meow"); }
function chooseFriend(id) {
  data.friend=id; saveData(); renderAll(); renderFriends(); playSound("meow");
  showChatter(say(voiceOf().hello));
}
function setUserName(value) { data.userName=value.trim(); saveData(); }
function setupSettings() {   // ogni voce delle impostazioni diventa una tendina
  const dialog=el("settingsDialog"); if(dialog.dataset.ready) return; dialog.dataset.ready="1";
  let body=null;
  [...dialog.children].forEach(n=>{
    if(n.matches(".closeX") || n.tagName==="H2") return;
    if(n.tagName==="H3") {
      const sec=document.createElement("section"); sec.className="setSec collapsed";
      body=document.createElement("div"); body.className="setBody";
      n.tabIndex=0; n.setAttribute("role","button"); n.setAttribute("aria-expanded","false");
      dialog.insertBefore(sec,n); sec.append(n,body);
    } else if(body) body.append(n);
  });
}
function toggleSetting(sec) { sec.classList.toggle("collapsed"); sec.firstElementChild.setAttribute("aria-expanded",String(!sec.classList.contains("collapsed"))); }
document.addEventListener("click",e=>{ const head=e.target.closest?.(".setSec > h3"); if(head) toggleSetting(head.parentElement); });
document.addEventListener("keydown",e=>{ if((e.key==="Enter"||e.key===" ") && e.target.matches?.(".setSec > h3")) { e.preventDefault(); toggleSetting(e.target.parentElement); } });
function openSettings() {
  setupSettings();
  el("settingsName").value=data.userName||""; el("settingsBirthday").value=data.birthday||""; el("aboutCat").src=ICONS.cat06;
  renderFriends(); renderGreetSounds();
  el("holidayOn").checked=!data.holidayOff; el("festOn").checked=!data.festOff; renderHolidaySettings();
  document.querySelectorAll(".langButtons button").forEach(b=>b.classList.toggle("selected",b.dataset.lang===(data.lang||"it")));
  el("settingsAsk").checked=data.askRatings;
  openRoutine(); renderSleepSettings(); applyAppearance(); applyTheme();
  updateSoundButton(); updateMusicButton(); updateVeilButtons(); playSound("tap");
  el("settingsDialog").showModal();
}

const FEEDBACK_EMAIL="sofi.mare.miao@gmail.com";
const feedbackText=()=>el("feedbackText").value.trim();
// si invia solo quello che la persona ha scritto: nessun dato dell'app
const feedbackURL=text=>`mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent("Feedback su Little by Little")}&body=${encodeURIComponent(text.replace(/\r?\n/g,"\r\n"))}`;
function feedbackStatus(message) { el("feedbackStatus").textContent=message; }
// Feedback goes straight to the authors through a Netlify Form (no email app, no address needed from the user).
// In the web app the form is posted to the site itself; the native app needs the site's full address here.
const FEEDBACK_SITE="";   // e.g. "https://your-site.netlify.app" (needed only for the Android app)
function anonUser() {
  let id=""; try { id=localStorage.getItem("lbl_anon")||""; if(!id) { id=Math.random().toString(36).slice(2,8).toUpperCase(); localStorage.setItem("lbl_anon",id); } } catch(e) { id="ANON"; }
  return "Utente "+id;
}
async function sendFeedback() {
  const text=feedbackText();
  if(!text) { feedbackStatus("Scrivi prima il tuo pensiero"); el("feedbackText").focus(); return; }
  const base=FEEDBACK_SITE||(/^https?:$/.test(location.protocol)&&!isNative()?"":null);
  if(base===null) { feedbackStatus("Qui non riesco a inviarlo da sola: usa Copia il messaggio e scrivimi."); return; }
  feedbackStatus("Sto inviando...");
  try {
    const body=new URLSearchParams({"form-name":"feedback",user:anonUser(),message:text,lang:lang(),version:el("appVersion")?.textContent||""});
    const res=await fetch(base+"/",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:body.toString()});
    if(!res.ok) throw new Error(res.status);
    el("feedbackText").value=""; feedbackStatus("Grazie! Il tuo messaggio è arrivato."); playSound("save");
  } catch(e) { feedbackStatus("Non sono riuscita a inviarlo: controlla la connessione e riprova, oppure usa Copia il messaggio."); }
}
async function copyFeedback() {
  const text=feedbackText();
  if(!text) { feedbackStatus("Scrivi prima il tuo pensiero"); el("feedbackText").focus(); return; }
  try { await navigator.clipboard.writeText(text); feedbackStatus("Messaggio copiato. Incollalo in una email a "+FEEDBACK_EMAIL); }
  catch(e) { el("feedbackText").select(); feedbackStatus("Tieni premuto sul testo selezionato per copiarlo."); }
}

/* --------------------------------------------------
   FRASI DOLCI: ogni tanto, a caso, ben distanziate
-------------------------------------------------- */
const CHAT_KEY="little_by_little_chat";
const SWEET=[
  ()=>say("Non ti sembra una giornata così carina oggi?"),
  ()=>voiceOf().lines[0],
  ()=>voiceOf().lines[1],
  ()=>voiceOf().lines[2],
  ()=>say("Quando sorridi il tuo musino si illumina"),
  ()=>data.userName?say(`Come stai oggi, ${data.userName}?`):"",
  ()=>say("Che fortuna averti con me!"),
  ()=>"Ricordati che il benessere nasce da un equilibrio fra mente, corpo e spirito",
  ()=>"È il momento di qualche coccola e un abbraccio!"+(isCat()?" Prrrr":""),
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
  return SWEET[0]();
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
  {view:"today",title:"Ciao!",text:()=>say("Ti mostro le cose essenziali e le proviamo insieme. Ci vuole un attimo.")},
  {view:"activities",act:"activity",target:"#activityFormCard",title:"Aggiungiamo la prima attività",
    text:()=>"Tocca “Detta” oppure scrivi il nome di qualcosa che ti fa bene (per esempio Yoga), scegli quante volte e tocca SALVA. Io ti aspetto qui."},
  {view:"today",target:cardOf("#todayTasks"),title:"La tua giornata",
    text:()=>"Qui trovi le cose di oggi. Con Fatto raccogli un fagiolino; se un giorno non va, le sposto io nei giorni dopo."},
  {view:"today",act:"mood",target:cardOf("#todayMoodPicker"),title:"Come ti senti?",
    text:()=>"Provaci: tocca la faccina che somiglia alla tua giornata di oggi."},
  {view:"today",target:cardOf("#todayView [onclick*=openSpontaneous]"),title:"Attività extra",
    text:()=>"La spesa, un giretto, lo studio: le aggiungi qui, fuori dal programma. Le ritrovi in “Le tue attività”."},
  {view:"activities",target:cardOf("#fixedList"),title:"Impegni obbligatori",
    text:()=>"Lavoro, lezioni, appuntamenti: gli orari che non si spostano. Il programma ci gira intorno."},
  {view:"calendar",target:cardOf("#calendarGrid"),title:"Calendario",
    text:()=>"Tocca un giorno per vederlo. Da lì puoi mettere bollini colorati e compleanni."},
  {view:"stats",target:cardOf("#statBeans"),title:"Il tuo raccolto",
    text:()=>"Giardino, torte e grafici: vedi dove va il tuo tempo e come stai nei mesi."},
  {view:"today",target:"#settingsButton",title:"Impostazioni",
    text:()=>"Dall'ingranaggio scegli il tuo amico, scrivi nome e compleanno e salva il backup dei dati."},
  {view:"today",target:".catButton",title:"Sempre con te",
    text:()=>"Toccami per ascoltare cosa noto. Tieni premuto su qualsiasi cosa e te la spiego. Buon raccolto!"}
];
let tourStep=0, tourTimers=[];
const touring=()=>!el("tourLayer").hidden;
const tourDoing=()=>touring() && el("tourLayer").classList.contains("doing");
function tourDid(act) {   // un passo "fallo insieme a me" è riuscito: si va avanti
  if(tourDoing() && TOUR[tourStep]?.act===act) { const at=tourStep; setTimeout(()=>{ if(touring() && tourStep===at) tourMove(1); },900); }
}
const tourTarget=step=>typeof step.target==="function"?step.target():step.target?document.querySelector(step.target):null;
function placeTour() {   // porta la pagina sul punto spiegato e lo illumina, senza coprirlo
  if(!touring()) return;
  const step=TOUR[tourStep], target=tourTarget(step);
  target?.closest?.(".card.collapsed") && toggleCard(target.closest(".card"),true);
  const layer=el("tourLayer"), spot=el("tourSpot"), card=el("tourCard");
  const H=layer.clientHeight, W=layer.clientWidth;
  if(step.act) {   // passo da fare insieme: niente buio, il pannello sta in basso
    Object.assign(spot.style,{width:"0px",height:"0px",borderWidth:"0px"});
    card.style.top=""; card.style.bottom=""; layer.classList.remove("center");
    if(target) { const safe=parseFloat(getComputedStyle(document.body).paddingTop)||0; window.scrollTo({top:Math.max(0,target.getBoundingClientRect().top+window.scrollY-safe-8),behavior:"smooth"}); }
    return;
  }
  card.style.top=""; card.style.bottom="";
  layer.classList.toggle("center",!target);
  if(!target) { Object.assign(spot.style,{left:W/2+"px",top:H/2+"px",width:"0px",height:"0px",borderWidth:"0px"}); return; }
  const safe=parseFloat(getComputedStyle(document.body).paddingTop)||0;
  const fixed=!!target.closest(".cat");
  if(!fixed) window.scrollTo({top:Math.max(0,target.getBoundingClientRect().top+window.scrollY-safe-12),behavior:"instant"});
  // il pannello resta al centro; quello di cui parla si illumina sopra o sotto
  const height=card.offsetHeight, cardTop=Math.max(safe+8,(H-height)/2);
  card.style.top=cardTop+"px";
  const r=target.getBoundingClientRect(), pad=6;
  const below=r.top+r.height/2>cardTop+height/2;
  const top=Math.max(below?cardTop+height+8:4,r.top-pad);
  const bottom=Math.min(below?H-4:cardTop-8,r.bottom+pad);
  const left=Math.max(4,r.left-pad), right=Math.min(W-4,r.right+pad);
  Object.assign(spot.style,{left:left+"px",top:top+"px",width:(right-left)+"px",height:Math.max(0,bottom-top)+"px",borderWidth:""});
}
function renderTour() {
  const step=TOUR[tourStep], app=document.querySelector(".app");
  el("tourLayer").classList.toggle("doing",!!step.act);
  app.inert=!step.act; app.style.paddingBottom=step.act?"":innerHeight+"px";
  if(step.act!=="activity" && el("activityFormCard").style.display!=="none") closeActivityForm();
  goView(step.view);
  if(step.act==="activity") openActivityForm();
  const tab=document.querySelector(".nav button.active")?.textContent.trim();
  el("tourImage").src=friendIcon(); el("tourTitle").textContent=step.title; el("tourText").textContent=step.text();
  el("tourWhere").textContent=`${tab} · ${tourStep+1} di ${TOUR.length}`;
  el("tourBar").style.width=((tourStep+1)/TOUR.length*100)+"%";
  el("tourBack").style.visibility=tourStep?"visible":"hidden";
  el("tourNext").textContent=step.act?"Salta questo passo":tourStep===TOUR.length-1?"Iniziamo!":"Avanti";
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
  goView("today"); viewTrail.length=0; viewAhead.length=0; updateBack(); window.scrollTo({top:0,behavior:"instant"}); playSound("pop");
}
window.addEventListener("resize",()=>{ if(touring()) { document.querySelector(".app").style.paddingBottom=innerHeight+"px"; placeTour(); } });
document.addEventListener("keydown",e=>{ if(e.key==="Escape" && touring()) closeTutorial(); });
["wheel","touchmove"].forEach(type=>document.addEventListener(type,e=>{
  if(touring() && !tourDoing() && !e.target.closest?.("#tourCard")) e.preventDefault();
},{passive:false}));
function rememberTutorial() { try { localStorage.setItem(TUTORIAL_KEY,"1"); } catch(e) {} }
function firstTutorial() {
  let seen=false;
  try { seen=!!localStorage.getItem(TUTORIAL_KEY); } catch(e) {}
  if(!seen) openTutorial();
}

/* --------------------------------------------------
   IL GATTINO SPIEGA: hold for 2 seconds on anything
-------------------------------------------------- */
const HOLD=2000;
function explainLine() {
  const l=loadOf(dateKey(new Date()));
  const parts=[["impegni obbligatori",l.fixed],["attività da coltivare",l.activities],["attività extra",l.extra],["viaggi",l.travel]]
    .filter(p=>p[1]).map(p=>`${p[0]} ${hours(p[1])}`).join(", ");
  showHelp("La linea della giornata",`Come si legge: più la linea si colora, più la giornata è piena.
Colori: verde scuro impegni obbligatori, verde medio attività da coltivare, verde chiaro attività extra, dorato viaggi.
Rossa: la giornata è molto piena. Quasi vuota: è una giornata di relax.
Tempo riservato: tengo già da parte il tempo per dormire e mangiare.
${parts?`Oggi ci sono: ${parts}.`:"Oggi non c'è ancora niente."} È ${LOAD_NAMES[l.level].toLowerCase().replace("giornata","una giornata")}.`);
}
const HELP=[
  ["#energyUse, #energyGive, #energyTips","Energia e abitudini","Cosa ti consuma: le attività con il punteggio di energia più basso nelle tue valutazioni, in ore e in quanto pesano.\nCosa ti dà energia: quelle con il punteggio più alto.\nCosa ho notato: pochi consigli, ognuno con i numeri a confronto. Vengono da coppie fatte insieme, giorni di fila, pause e attività saltate spesso.\nSono coincidenze nei tuoi dati, non per forza cause: servono almeno 4 giorni di dati e una differenza netta."],
  ["#sleepBars, #usageBars, #sleepTips","Sonno e telefono","Sonno: le barre mostrano le ore delle ultime notti; sotto le 6 ore diventano arancioni.\nUso delle app: i minuti medi al giorno delle app che hai scelto.\nConsigli: confronto l'umore dopo notti corte e lunghe e nei giorni di uso alto o basso di un'app."],
  ["#insightBest, #insightWorst, #insightNotes, #insightSummary","Best e worst","Best: le attività con il benessere medio più alto nelle tue valutazioni.\nWorst: quelle con il benessere medio più basso, da tenere d'occhio.\nServono alcune valutazioni per ogni attività. Sono coincidenze nei tuoi dati, non per forza cause."],
  [".slider","Le barrette","Scala: da 0, per niente, a 100, tantissimo.\nSalvataggio: salvo solo le barrette che muovi, le altre restano vuote.\nA cosa servono: alimentano Best e worst, Energia e abitudini e i consigli sulle attività."],
  ["#gardenSquare, .gardenSquare, .gardenScroll, #miniStage, #bigStage","Il giardino","Piante: ogni attività è una pianta; scorri per esplorare e tocca una pianta per conoscerla.\nCrescita: ogni Fatto la annaffia e la fa crescere. Se la salti a lungo rispetto al suo ritmo appassisce.\nPausa e stagioni: in pausa la pianta si congela e non appassisce. Il giardino cambia con le stagioni."],
  ["#pauseSaved, [onclick*=openPauseEdit], [onclick*=openPauseGroup]","Periodi di pausa","Cosa sono: giorni in cui le attività scelte sono in pausa. Non contano come saltate e le piante non appassiscono.\nModificarle: tocca una pausa per cambiare inizio e fine, oppure riprendere subito. Il calendario e il programma si aggiornano."],
  [".dragHandle","Gestione orario","Tocca per cambiare orario o fare insieme a un'altra cosa. Oppure trascina: in mezzo per farle insieme, sul bordo di sopra o di sotto per spostarla prima o dopo."],
  [".togetherBox","Fatte insieme","Il tempo si conta una volta sola, quello della più lunga. Con Separa tornano divise."],
  ["#todoCard, #todoTodayCard","Cose da fare in futuro","Promemoria con o senza data. Non occupano tempo nel programma."],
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
  [".check.done","Fatto","Tocca quando l'hai fatta. Se il giorno finisce senza spunta risulta non fatta: puoi correggerla dal calendario."],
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
  [".quietHelp","Fasce orarie senza attività","In queste fasce orarie non verrà collocata nessuna attività! Tieniti questo tempo per te!"],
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
  [".gardenSquare, .gardenScroll, #miniStage, #bigStage","Il giardino","Ogni attività è una pianta. Scorri per esplorare. Ogni Fatto la annaffia: prenditene cura!"],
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
  el("helpImage").src=friendIcon(); el("helpTitle").textContent=title;
  // Lines like "Label: explanation" become a bold label plus text; other lines stay plain.
  el("helpText").innerHTML=String(text).split("\n").map(l=>{ const t=lang()==="it"?l:(toEnglish(l)??l), m=t.match(/^([^:：]{2,40})[:：]\s*(.+)$/);
    return m?`<span class="helpRow"><b>${escapeHTML(m[1])}</b> ${escapeHTML(m[2])}</span>`:`<span class="helpRow">${escapeHTML(t)}</span>`; }).join("");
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
  if(!target || !e.isPrimary || e.button>0 || target.closest("input:not([type=checkbox]):not([type=range]), textarea, select, #helpDialog, #tourLayer, .dragHandle, .holdName, .moveChip")) return;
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
function catTap() { playSound("meow"); if(friend().code==="chk") { chickShell=!chickShell; el("catImage").src=friendIcon(); } toggleCat(); }
document.querySelectorAll(".nav button").forEach(b=>b.addEventListener("click",()=>{
  playSound("tap");
  if((b.getAttribute("onclick")||"").includes("stats")) { scrollMoodToEnd(); focusPlots(); scheduleButterfly(2500); }
}));

/* --------------------------------------------------
   IL GIARDINO
-------------------------------------------------- */
const WILT_AT=3;    // periodi (il ritmo dell'attività) senza acqua: la pianta appassisce
const SHRINK_AT=5;  // ... diventa tutta raggrinzita
const DIE_AT=7;     // ... muore e compare una croce
// annaffiature totali per ogni fase: 3, poi altre 5, 6, 7, 9, 10, 12 e 13 a partire dall'ultima crescita
const STAGES=[[0,"Seme"],[3,"Germoglio"],[8,"Piantina"],[14,"Bocciolo"],[21,"Fiore"],[30,"Fiore rigoglioso"],[40,"Pianta alta"],[52,"Pianta imponente"],[65,"Pianta maestosa"]];
const CYCLE=65, MAX_KIDS=12;   // a 65 annaffiature la pianta è adulta e nasce un figlio accanto
const stageAt=n=>{ let st=0; STAGES.forEach(([need],i)=>{ if(n>=need) st=i; }); return st; };
function graveSVG(x,y,k=1) {
  return `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="20" rx="13" ry="4" fill="#8a6a48" opacity=".55"/>
    <path d="M-3.5 -24 h7 v11 h11 v7 h-11 v26 h-7 v-26 h-11 v-7 h11z" fill="#d8c9a6" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/></g>`;
}
const graveCount=(a,p)=>Math.min(3,(data.graves?.[a.id]||0)+(p.dead?1:0));

// La pianta si calcola dalla storia: così "Annulla" corregge anche il giardino.
// Ogni CYCLE annaffiature nasce un figlio; se smetti di annaffiare muore prima il più recente.
// il "periodo" di un'attività è il tempo fra una volta e l'altra: 4 volte a settimana ≈ 2 giorni, 1 volta al mese = 30 giorni
function periodMs(a) {
  const span={daily:1,weekly:7,monthly:30,yearly:365}[a.frequency]||7;
  return Math.max(.5,span*(a.every||1)/Math.max(1,a.count||1))*864e5;
}
const pausesOf=a=>(a.pauses||[]).map(p=>[parseDate(p.from).getTime(),p.to?parseDate(p.to).getTime()+864e5:Infinity]).sort((x,y)=>x[0]-y[0]);
function advanceActive(t,ms,pauses) {   // quando passa il tempo "attivo" ms, senza contare le pause
  for(const [f,to] of pauses) {
    if(to<=t) continue;
    if(f>t) { const gap=f-t; if(gap>=ms) return t+ms; ms-=gap; }
    t=Math.max(t,to); if(t===Infinity) return Infinity;
  }
  return t+ms;
}
function activeBetween(t0,t1,pauses) {
  let ms=t1-t0; pauses.forEach(([f,to])=>{ const o=Math.min(t1,to)-Math.max(t0,f); if(o>0) ms-=o; });
  return Math.max(0,ms);
}
// La pianta si calcola dalla storia: così "Annulla" corregge anche il giardino.
// Ogni CYCLE annaffiature nasce un figlio; se smetti di annaffiare muore prima il più recente.
// Il tempo senza acqua si misura in periodi dell'attività; durante una pausa la pianta è congelata e il tempo non passa.
function plantOf(a) {
  const since=data.garden[a.id]||0, now=Date.now(), P=periodMs(a), pz=pausesOf(a);
  const events=allItems().filter(x=>x.activityId===a.id && !x.givenUp && x.status==="done")
    .map(x=>({at:x.at||parseDate(x.date).getTime()})).filter(x=>x.at>since).sort((x,y)=>x.at-y.at);
  let done=0, dead=false, last=Math.max(since,parseDate(a.start||dateKey(new Date())).getTime()); const gone=new Set();
  const kill=()=>{ let v=Math.min(MAX_KIDS,Math.floor(done/CYCLE)); while(v>0 && gone.has(v)) v--; gone.add(v); if(v===0) dead=true; };
  const dieAt=()=>advanceActive(last,DIE_AT*P,pz);
  for(const e of events) {
    let d; while(!dead && (d=dieAt())<e.at) { kill(); last=d; }
    if(dead) break;
    done++; last=Math.max(last,e.at);
  }
  if(!dead) { let d; while((d=dieAt())<=now) { kill(); last=d; if(dead) break; } }
  const idle=dead?0:activeBetween(last,now,pz)/P;
  const top=Math.min(MAX_KIDS,Math.floor(done/CYCLE));
  let newest=top; while(newest>0 && gone.has(newest)) newest--;
  const local=Math.max(0,Math.min(CYCLE,done-newest*CYCLE)), stage=stageAt(Math.min(done,CYCLE));
  const next=STAGES[stageAt(local)+1];
  return {done,delays:Math.floor(idle),idle,dead,stage,wilting:!dead && idle>=WILT_AT,shrunk:!dead && idle>=SHRINK_AT,frozen:!!activePause(a),gone,top,newest,
    label:dead?"Secca":STAGES[stage][1], toNext:!dead && next && newest===top?next[0]-local:0};
}
// come sta il membro g della famiglia (0 = la prima pianta)
function plantView(p,g) {
  const dead=p.gone.has(g), local=Math.max(0,Math.min(CYCLE,p.done-g*CYCLE)), st=stageAt(local);
  return {dead,wilting:!dead && p.newest===g && p.wilting,shrunk:!dead && p.newest===g && p.shrunk,stage:st,done:local};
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
const SPECIES=["Margherita","Tulipano","Girasole","Lavanda","Rosellina","Campanula","Cactus","Fragolina","Alberello in fiore","Soffione","Pomodorino","Funghetti","Carotina","Stellina","Ibisco","Pothos"];
const PETALS=["#f29bb2","#bda0e0","#f6cb52","#f59a73","#8ebbe8","#fff3dc","#e87f8e","#7fc9bd"];
const spotOf=a=>data.gardenSpots[a.id]||0;
const speciesOf=a=>spotOf(a)%SPECIES.length;
function plantSVG(p,a) {
  const spot=spotOf(a), kind=speciesOf(a);
  const dry=p.dead, shr=!!p.shrunk && !dry, droop=p.wilting||p.dead, ink="#6e4f35";
  const tint=c=>dry?"#9b7f60":shr?"#b8a07a":p.wilting?"#d6bd86":c;
  const own=["#fff8ec","#f29bb2","#f6c43e","#a98bd8","#e87f8e","#8ebbe8","#f59ac4","#fff8ec","#f6b6cd","#fffdf5","#e8664f","#e58b70","#f19a58","#7fc9bd","#e8505b","#6fae57"];
  // dalla quindicesima pianta le specie tornano, ma con un altro colore
  const color=tint(spot<SPECIES.length ? own[kind] : PETALS[(spot*3)%PETALS.length]);
  const greens=["#8cc665","#79bb76","#9fcb5a","#8fb7a0","#6fae57","#a4cf7c"];
  const leaf=dry?"#b3946c":shr?"#b3a05e":p.wilting?"#d2bd58":greens[spot%greens.length];
  const stem=dry?"#94775a":shr?"#97834d":p.wilting?"#aa9a48":"#5f9448";
  const rawStage=dry?Math.max(2,p.stage):p.stage, stage=Math.min(5,rawStage), grow=[1,1.05,1.1,1.16][Math.max(0,rawStage-5)]*(shr?.86:1), more=Math.max(0,rawStage-5);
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
      +(stage===5?petals(15,84-h*.35-18,5,3,5,4,color)+dot(15,84-h*.35-18,2.5,"#ffe27a"):"")
      +(more?petals(64,84-h*.55-14,5,3,5,4,color)+dot(64,84-h*.55-14,2.5,"#ffe27a"):"")
      +[[10,24,1],[70,19,2],[22,13,3],[58,11,3]].filter(([,,m])=>more>=m).map(([x,hh])=>`<rect x="${x-6}" y="${84-hh}" width="12" height="${hh}" rx="6" fill="${leaf}" ${line}/>`
        +petals(x,84-hh-3,5,2.6,4.4,3.6,color)+dot(x,84-hh-3,2.2,"#ffe27a")).join("");
  } else if(kind===15) {   // pothos: rampicante con foglie a cuore
    const heart=(x,y,s,rot)=>`<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M0 7 c-10 -6 -11 -16 -4.5 -18 c3 -1 4.5 1 4.5 3.5 c0 -2.5 1.5 -4.5 4.5 -3.5 c6.5 2 5.5 12 -4.5 18z" fill="${leaf}" ${line}/><path d="M0 5 q-1 -8 -3 -11 M0 5 q1 -8 4 -10" fill="none" stroke="${dry?"#a2865f":shr?"#cdbb7a":"#d9e88c"}" stroke-width="1.5" stroke-linecap="round"/></g>`;
    const vines=[[40,84,30,52,16,34],[40,84,52,48,66,30],[40,84,40,50,41,18],[40,84,16,66,8,50],[40,84,64,66,74,50],[40,84,26,44,34,16],[40,84,56,40,50,12],[40,84,10,76,4,62]];
    const n=Math.min(8,[0,1,2,3,4,5][stage]+Math.min(3,more));
    let stems="", leaves="";
    vines.slice(0,n).forEach(([x0,y0,cx,cy,x1,y1],v)=>{
      stems+=stroke(`M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`,2.2);
      const count=2+Math.floor(stage/2)+(more?1:0);
      for(let i=0;i<count;i++) {
        const t=(i+1)/(count+.4), px=(1-t)*(1-t)*x0+2*(1-t)*t*cx+t*t*x1, py=(1-t)*(1-t)*y0+2*(1-t)*t*cy+t*t*y1;
        leaves+=heart(px,py,(1.1-.35*t)*(.58+stage*.045),(i+v)%2?(droop?150:52):(droop?-150:-52));
      }
    });
    svg=stems+leaves;
  } else if(kind===11) {   // famigliola di funghetti
    const shroom=(x,s)=>`<path d="M${x-4*s} ${84-17*s} v${17*s} q${4*s} 3 ${8*s} 0 v${-17*s}z" fill="#fff1d8" ${line}/><path d="M${x-14*s} ${84-15*s} q${2*s} ${-18*s} ${14*s} ${-18*s} q${12*s} 0 ${14*s} ${18*s} q${-14*s} ${6*s} ${-28*s} 0z" fill="${color}" ${line}/>${dot(x-5*s,84-24*s,2.4*s,"#fff1d8","")}${dot(x+6*s,84-20*s,1.8*s,"#fff1d8","")}`;
    svg=shroom(40,[0,.6,.9,1.15,1.35,1.55][stage]*(1+more*.07))+(stage>2?shroom(18,.75):"")+(stage>3?shroom(63,.9):"")+(stage===5?shroom(30,.45)+shroom(54,.4):"")
      +(more?shroom(30,.45)+shroom(54,.4)+shroom(7,.5):"")+(more>1?shroom(74,.55):"")+(more>2?shroom(24,.3)+shroom(60,.3)+shroom(46,.28):"");
  } else {
    const height=[0,18,32,44,50,56][stage]*([1,1,1.12,1,.9,.96,1,.62,.95,1.05,.9,1,.55,.9,1.05,1][kind]);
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
      if(more) {   // la chioma si allarga: nuovi rami e tanti fiori
        const lobes=[[-2.1,12],[2.1,10],[-1.15,-9],[1.2,-10],[0,-16],[-2.9,20],[2.9,18]].slice(0,more*2+1);
        svg=lobes.map(([dx,dy])=>stroke(`M40 ${ty+34} Q${40+dx*r*.5} ${ty+22} ${tx+dx*r} ${ty+dy}`,2.4)).join("")+svg;
        lobes.forEach(([dx,dy])=>svg+=dot(tx+dx*r,ty+dy,r*.62,leaf)+petals(tx+dx*r,ty+dy,5,2.2,3.2,2.8,color)+dot(tx+dx*r,ty+dy,1.6,"#ffe27a",""));
      }
    } else if(kind===12 && stage>=2) {   // carotina: ciuffo in alto, radice che spunta
      svg+=[-24,-8,8,24].map(x=>stroke(`M40 78 Q${40+x*.4} ${ty+16} ${40+x} ${droop?ty+22:ty+(Math.abs(x)>10?8:0)}`,3)).join("")
        +`<path d="M${32-stage} 78 q${8+stage} -8 ${16+stage*2} 0 q-3 ${5+stage*2} -${8+stage} ${9+stage*2} q-${5+stage} -4 -${8+stage} -${9+stage*2}z" fill="${color}" ${line}/>`;
      if(more) {   // più ciuffi e il fiorellino bianco della carota
        svg+=[-36,36,-16,16].slice(0,more+1).map(x=>stroke(`M40 78 Q${40+x*.4} ${ty+14} ${40+x} ${ty+5+Math.abs(x)*.15}`,2.8)).join("");
        if(more>1) svg+=stroke(`M40 76 Q40 ${ty-2} ${tx} ${ty-12}`,2.4)+[-9,0,9].map(dx=>dot(tx+dx,ty-14+Math.abs(dx)*.35,4.2,"#fff8ec")).join("")+(more>2?dot(tx,ty-19,3.6,"#fff8ec"):"");
      }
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
        if(kind===14) return petals(x,y,5,6.5*s,8.5*s,7.5*s,color)+dot(x,y,3.4*s,tint("#a3283a"))+`<path d="M${x} ${y} q${5*s} ${-6*s} ${11*s} ${-9*s}" fill="none" stroke="${ink}" stroke-width="${2.2*s}" stroke-linecap="round"/>`+dot(x+11*s,y-9*s,2.3*s,tint("#ffd34f"))+dot(x+8*s,y-11.5*s,1.5*s,tint("#ffd34f"),"");
        if(kind===9) return dot(x,y,12*s,color,`stroke="${ink}" stroke-width="1.2" stroke-dasharray="2 3"`)+petals(x,y,12,1.4*s,4*s,10*s,color)+dot(x,y,3*s,"#d8c07a")+dot(x+17*s,y-9*s,2*s,color)+dot(x+21*s,y+1*s,1.6*s,color);
        if(kind===10) return [[-9,5],[8,10],[1,-6]].map(([dx,dy])=>dot(x+dx*s,y+dy*s,7.5*s,color)+`<path d="M${x+dx*s-4*s} ${y+dy*s-6*s} l${4*s} ${3*s} ${4*s} ${-3*s}" fill="none" stroke="${stem}" stroke-width="${2.4*s}" stroke-linecap="round"/>`+dot(x+dx*s-2.5*s,y+dy*s-1*s,1.6*s,"#fff6e8","")).join("");
        return `<path d="M${x} ${y-14*s} l${4*s} ${9*s} ${10*s} ${1*s} ${-7.5*s} ${6.5*s} ${2.5*s} ${10*s} ${-9*s} ${-5.5*s} ${-9*s} ${5.5*s} ${2.5*s} ${-10*s} ${-7.5*s} ${-6.5*s} ${10*s} ${-1*s}z" fill="${color}" ${line}/>`+dot(x,y,4*s,"#ffe27a");
      };
      svg+=bloom(tx,ty,1);
      if(stage===5) svg+=bloom(kind===3?23:18,kind===3?top+4:57,.64)+bloom(kind===3?59:63,kind===3?top+2:63,.64);
      if(more) {   // fasi 6-9: la pianta mette rami nuovi, con foglie e altri fiori
        const limbs=[[-1,68,11,40],[1,62,69,36],[-1,54,19,21],[1,48,61,17],[-1,80,9,66],[1,77,71,64]].slice(0,more*2);
        let back="", front="";
        limbs.forEach(([dir,y0,xe,ye])=>{ back+=stroke(`M40 ${y0} Q${40+dir*13} ${y0-3} ${xe} ${ye+8}`,2.4)+leafAt(40+dir*12,y0-3,dir); front+=bloom(xe,ye,.56); });
        if(more>2) front+=bloom(tx-13,ty+10,.5)+bloom(tx+13,ty+13,.5);
        svg=back+svg+front;
      }
    }
  }
  const spark=rawStage>=8 && !droop ? [[12,30],[68,24],[58,8]].map(([x,y])=>`<path d="M${x} ${y-4} l1.4 2.6 2.6 1.4 -2.6 1.4 -1.4 2.6 -1.4 -2.6 -2.6 -1.4 2.6 -1.4z" fill="#ffd95a"/>`).join("") : "";
  const wrinkles=shr?`<path d="M33 72 q3 2 0 5 M47 63 q-3 2 0 5 M38 53 q3 2 0 4 M45 78 q3 1 1 4 M30 60 q3 1 1 4" fill="none" stroke="#7d6540" stroke-width="1.4" stroke-linecap="round"/>`:"";
  return `<svg viewBox="0 0 80 96" aria-hidden="true"><g transform="translate(40 88) scale(${grow}) translate(-40 -88)">${svg}${wrinkles}</g>${spark}</svg>`;
}

/* decorazioni del prato */
const INK="#7a5a3c";
// il vento passa come un'onda: ogni ciuffo si piega un attimo dopo quello alla sua sinistra
const windy=(shape,x,i=0)=>`<g class="sway" style="animation-delay:${(x/260+noise(i)*.35-12).toFixed(2)}s">${shape}</g>`;
const tuft=(x,y)=>`<path d="M${x-9} ${y} l3 -9 3 8 3 -13 3 13 4 -8 2 9" fill="none" stroke="${GS?.tuft||"#6f9a4d"}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
const stone=(x,y,r)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*.58}" fill="#c9bfa6" stroke="#8f8068" stroke-width="2"/>`;
const daisy=(x,y,c)=>[[0,-5],[5,0],[0,5],[-5,0]].map(([a,b])=>`<circle cx="${x+a}" cy="${y+b}" r="4" fill="${c}"/>`).join("")+`<circle cx="${x}" cy="${y}" r="3" fill="#f6c84c"/>`;
const mushroom=(x,y)=>`<path d="M${x-5} ${y} v12 q5 4 10 0 v-12z" fill="#fff1d8" stroke="${INK}" stroke-width="2"/><path d="M${x-15} ${y+1} q2 -17 15 -17 q13 0 15 17 q-15 6 -30 0z" fill="#e58b70" stroke="${INK}" stroke-width="2"/><circle cx="${x-5}" cy="${y-7}" r="2.5" fill="#fff1d8"/><circle cx="${x+6}" cy="${y-4}" r="2" fill="#fff1d8"/>`;
const fence=(x,y,n)=>`<path d="M${x} ${y+9} h${(n-1)*24} M${x} ${y+22} h${(n-1)*24}" stroke="${INK}" stroke-width="6"/><path d="M${x} ${y+9} h${(n-1)*24} M${x} ${y+22} h${(n-1)*24}" stroke="#d6a873" stroke-width="3"/>`
  +Array.from({length:n},(_,i)=>`<path d="M${x+i*24-5} ${y+34} v-30 l5 -7 5 7 v30z" fill="#dfb37f" stroke="${INK}" stroke-width="2"/>`).join("");
const pond=(x,y)=>`<path d="M${x-52} ${y} q4 -30 48 -27 q52 -4 56 24 q-4 30 -52 28 q-50 3 -52 -25z" fill="#a9d8dc" stroke="#8f8068" stroke-width="5"/><path d="M${x-28} ${y-7} q10 -6 20 0 M${x+4} ${y+11} q11 -6 22 0" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="${x+20}" cy="${y-8}" rx="13" ry="7" fill="#8cc665" stroke="#5f9448" stroke-width="2"/>${daisy(x+22,y-11,"#f6c1d0")}`;
const bushyTree=(x,y)=>`<path d="M${x-9} ${y+22} q5 34 -9 56 h38 q-14 -22 -9 -56z" fill="#c4905f" stroke="${INK}" stroke-width="3"/>`
  +[[-34,12,30],[34,12,30],[0,22,34],[-18,-18,32],[20,-18,32],[0,-30,28]].map(([a,b,r])=>`<circle cx="${x+a}" cy="${y+b}" r="${r}" fill="${GS?.leaf||"#85b55c"}" stroke="${GS?.leafS||"#5c8442"}" stroke-width="3"/>`).join("")
  +`<circle cx="${x}" cy="${y-2}" r="35" fill="${GS?.leaf||"#85b55c"}"/>`
  +[[-28,2],[18,-22],[30,20],[-6,24]].map(([a,b])=>`<circle cx="${x+a}" cy="${y+b}" r="6" fill="${GS?.fruit||"#f59a73"}" stroke="${INK}" stroke-width="2"/>`).join("");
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
function offshoots() {   // i figli crescono accanto: una foresta che si allarga
  let place=Math.max(-1,...data.activities.map(spotOf))+1;
  return data.activities.filter(a=>!isHidden(a.id)).flatMap(a=>
    Array.from({length:plantOf(a).top},(_,i)=>({a,place:place++,twin:true,gen:i+1})));
}
// pianta in pausa: tutta ricoperta di ghiaccio
function iceSVG(cx,cy) {
  const shard=(dx,dy,rot,s)=>`<g transform="translate(${cx+dx} ${cy+dy}) rotate(${rot})"><path d="M0 ${-s} L${s*.5} ${-s*.1} L${s*.3} ${s*.8} L${-s*.4} ${s*.7} L${-s*.55} ${-s*.15}z" fill="#d9f3fc" fill-opacity=".85" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M${-s*.1} ${-s*.6} L${s*.2} ${-s*.05}" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/></g>`;
  const spark=(dx,dy,r)=>`<path d="M${cx+dx} ${cy+dy-r} l${r*.3} ${r*.7} ${r*.7} ${r*.3} -${r*.7} ${r*.3} -${r*.3} ${r*.7} -${r*.3} -${r*.7} -${r*.7} -${r*.3} ${r*.7} -${r*.3}z" fill="#fff"/>`;
  return `<g class="ice" pointer-events="none"><rect x="${cx-46}" y="${cy-62}" width="92" height="124" rx="34" fill="#cfeffb" fill-opacity=".42" stroke="#f2fcff" stroke-width="3.5"/>
    <path d="M${cx-30} ${cy-40} q-5 20 -2 46 M${cx+26} ${cy-44} q6 26 1 52" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"/>
    ${[[-40,-46,-20,16],[36,-52,15,15],[-48,0,-80,14],[48,-6,70,13],[-38,48,25,15],[40,50,-30,16],[2,-68,5,13],[-6,58,-8,12],[-22,-20,12,9],[24,14,-18,9]].map(s=>shard(...s)).join("")}
    ${spark(-30,-58,6)+spark(34,-30,5)+spark(-16,40,5)+spark(14,-8,4)}</g>`;
}
function plotSVG({a,place,twin,gen}) {
  const full=plantOf(a), p=plantView(full,twin?gen:0), {x,y:ground}=spotXY(place), y=ground-133;
  const art=plantSVG(p,a).replace("<svg ",`<svg x="${x-76}" y="${y+8}" width="112" height="134" overflow="visible" `);
  const creature=twin ? "" : ICONS[a.icon]
    ? `<g class="pet"><g class="breathe" style="animation-delay:-${(noise(spotOf(a)+5)*4).toFixed(2)}s"><image href="${ICONS[a.icon]}" x="${x+12}" y="${y+60}" width="86" height="86" ${p.dead?'opacity=".6"':""}/></g></g>`
    : `<text x="${x+54}" y="${y+130}" font-size="52" text-anchor="middle">${escapeHTML(a.emoji||"🌱")}</text>`;
  const soil=["#c9b17c","#cdb887","#c2ab74"][spotOf(a)%3];
  return `<g class="plot" data-id="${escapeHTML(a.id)}" data-x="${x}"><g class="grow">
    <path d="M${x-96} ${y+131} q-2 -36 54 -37 q24 -16 64 -2 q73 -2 75 39 q2 34 -67 37 q-45 11 -85 -3 q-41 -4 -41 -34z" fill="${soil}" stroke="#9fae6a" stroke-width="5"/>
    <ellipse cx="${x-20}" cy="${y+133}" rx="49" ry="17" fill="#9a7250" stroke="${INK}" stroke-width="2.5"/>
    <ellipse cx="${x-20}" cy="${y+129}" rx="36" ry="9" fill="#b58a63"/>
    <g class="${p.dead||full.frozen?"":"plantSway"}" style="animation-delay:-${(noise(spotOf(a)+31)*6).toFixed(2)}s${full.frozen?";filter:saturate(.55) brightness(1.1) hue-rotate(12deg)":""}">${art}</g>${full.frozen&&!p.dead?iceSVG(x-20,y+82):""}${creature}
    <g transform="rotate(${[-3,2,0,3,-2][spotOf(a)%5]} ${x} ${y+165})">
    <path d="M${x-30} ${y+171} v21 M${x+30} ${y+171} v21" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <rect x="${x-72}" y="${y+149}" width="144" height="31" rx="7" fill="#f7e6bd" stroke="${INK}" stroke-width="2.5"/>
    <text x="${x}" y="${y+170}" text-anchor="middle" font-size="17" font-weight="800" fill="#6b4b30" translate="no">${escapeHTML(shorten(a.name))}</text></g>
    ${spotOf(a)%2?stone(x-87,y+155,9)+tuft(x+90,y+160):tuft(x-90,y+160)+daisy(x+88,y+158,"#fff8e8")}
    ${Array.from({length:twin?(p.dead?1:0):graveCount(a,p)},(_,i)=>graveSVG(x-83+i*21,y+118+i*3,.8-i*.08)).join("")}
    ${p.wilting||p.dead?`<circle cx="${x+78}" cy="${y+52}" r="15" fill="#fff6dc" stroke="${INK}" stroke-width="2.5"/><text x="${x+78}" y="${y+59}" text-anchor="middle" font-size="20" font-weight="800" fill="#b5684f">!</text>`:""}
  </g></g>`;
}

/* Seasonal garden scenery: always follows the real season of the year, whatever theme is chosen. */
const shellSVG=(x,y,c)=>`<g transform="translate(${x} ${y})" pointer-events="none"><path d="M-9 4 Q-11 -8 0 -10 Q11 -8 9 4 Q0 9 -9 4Z" fill="${c}" stroke="${INK}" stroke-width="1.5"/><path d="M0 4 V-9 M-4 3 L-6 -7 M4 3 L6 -7" stroke="${INK}" stroke-width="1" opacity=".6" fill="none"/></g>`;
const pumpkinSVG=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})" pointer-events="none"><ellipse cx="0" cy="0" rx="17" ry="13" fill="#ec8a2f" stroke="${INK}" stroke-width="2"/><path d="M-6 -12 Q-9 0 -6 12 M6 -12 Q9 0 6 12 M0 -13 V13" stroke="#c4631a" stroke-width="1.6" fill="none"/><path d="M0 -13 q1 -7 5 -8" stroke="#5f8a3a" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>`;
const blossomSVG=(x,y,c,r=4)=>`<g pointer-events="none">${[0,72,144,216,288].map(a=>`<circle cx="${(x+Math.cos(a*Math.PI/180)*r).toFixed(1)}" cy="${(y+Math.sin(a*Math.PI/180)*r).toFixed(1)}" r="${r*.8}" fill="${c}"/>`).join("")}<circle cx="${x}" cy="${y}" r="${r*.6}" fill="#f6c84c"/></g>`;
function friendAt(x,y,size,rot=0) { const I=friendIcon(); return I?`<image href="${I}" x="${-size/2}" y="${-size}" width="${size}" height="${size}" transform="translate(${x} ${y}) rotate(${rot} 0 ${-size/2})" pointer-events="none"/>`:""; }
function seasonProps(season,W) {
  let o="";
  const spots=[]; for(let x=900;x<W-200;x+=1480) spots.push(x);   // one scene every ~1500px, in the free strip at the bottom
  if(season==="estate") {
    for(let i=0;i<Math.round(W/55);i++) o+=shellSVG(noise(i+301)*W,225+noise(i+333)*480,["#fde7da","#f7c9c0","#fff4e6","#f3d9a8"][i%4]);
    spots.forEach(x=>{ o+=`<g pointer-events="none"><rect x="${x-62}" y="676" width="124" height="34" rx="6" fill="#f26d7d" stroke="${INK}" stroke-width="2.5"/>${[-42,-14,14,42].map(d=>`<rect x="${x+d-7}" y="678" width="14" height="30" fill="#fff6e6" opacity=".9"/>`).join("")}<circle cx="${x+78}" cy="690" r="10" fill="#7ec8e3" stroke="${INK}" stroke-width="2"/></g>`+friendAt(x,694,66,90); });
  } else if(season==="primavera") {
    for(let i=0;i<Math.round(W/16);i++) o+=windy(blossomSVG(noise(i+401)*W,205+noise(i+433)*505,["#f9b4cc","#fff4b8","#c9b6f2","#ffffff","#ffc9a8"][i%5],3+noise(i)*2.5),noise(i+401)*W,i);
    spots.forEach(x=>{ o+=`<g pointer-events="none"><path d="M${x+30} 706 L${x+52} 640 M${x+96} 706 L${x+74} 640 M${x+63} 706 V648" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><rect x="${x+28}" y="592" width="70" height="52" rx="4" fill="#fffdf3" stroke="${INK}" stroke-width="3"/><path d="M${x+32} 632 Q${x+50} 610 ${x+64} 626 T${x+94} 620 V640 H${x+32}Z" fill="#a9d580"/><circle cx="${x+80}" cy="606" r="6" fill="#ffd966"/><path d="M${x+38} 622 l4 -8 l4 8z" fill="#f49ac0"/></g>`+friendAt(x-4,704,66)+`<g pointer-events="none"><path d="M${x+22} 676 L${x+38} 650" stroke="#8b5e34" stroke-width="3" stroke-linecap="round"/><circle cx="${x+40}" cy="647" r="4" fill="#f06a8a"/></g>`; });
  } else if(season==="autunno") {
    const n=Math.round(W/95); for(let i=0;i<n;i++) o+=pumpkinSVG(noise(i+501)*W,235+noise(i+533)*470,.7+noise(i+7)*.6);
  } else if(season==="inverno") {
    for(let i=0;i<Math.round(W/150);i++) o+=`<ellipse cx="${noise(i+601)*W}" cy="${230+noise(i+633)*470}" rx="${24+noise(i)*26}" ry="${8+noise(i)*5}" fill="#fff" opacity=".85" pointer-events="none"/>`;
    spots.forEach(x=>{ o+=`<g pointer-events="none"><circle cx="${x}" cy="684" r="30" fill="#fff" stroke="${INK}" stroke-width="2.5"/><circle cx="${x}" cy="644" r="22" fill="#fff" stroke="${INK}" stroke-width="2.5"/><circle cx="${x}" cy="612" r="15" fill="#fff" stroke="${INK}" stroke-width="2.5"/><circle cx="${x-5}" cy="609" r="2" fill="${INK}"/><circle cx="${x+5}" cy="609" r="2" fill="${INK}"/><path d="M${x} 614 l14 3 l-14 3z" fill="#f28c38"/><path d="M${x-15} 621 q15 8 30 0 l-2 7 q-13 6 -26 0z" fill="#e8546a"/><rect x="${x-13}" y="589" width="26" height="8" fill="#5b4a6e"/><rect x="${x-9}" y="574" width="18" height="16" fill="#5b4a6e"/><path d="M${x-21} 640 L${x-46} 622 M${x+21} 640 L${x+46} 622" stroke="#8b5e34" stroke-width="3.5" stroke-linecap="round"/><circle cx="${x}" cy="640" r="2.5" fill="${INK}"/><circle cx="${x}" cy="652" r="2.5" fill="${INK}"/></g>`; });
  }
  return o;
}
function gardenScene(light) {
  const list=data.activities.filter(a=>!isHidden(a.id)), n=list.length;
  const plots=list.map(a=>({a,place:spotOf(a)})).concat(offshoots());
  const far=Math.max(0,...plots.map(p=>spotXY(p.place).x));
  GS=GARDEN_SEASONS[seasonOf()]||null; gardenSeasonId=seasonOf();   // the garden always follows the real season
  const sky=GS&&light.id==="giorno"?GS.sky:light.sky, hillCol=GS?GS.hill:light.hill;
  const W=Math.max(1500,far+280), H=WORLD_H, uid_="sky"+Math.random().toString(36).slice(2,7);
  let svg=`<defs><linearGradient id="${uid_}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>
    <rect width="${W}" height="230" fill="url(#${uid_})"/>`;
  if(light.sun) svg+=`<circle cx="${light.sun[0]}" cy="${light.sun[1]}" r="54" fill="${light.sun[2]}" opacity=".35"/><circle cx="${light.sun[0]}" cy="${light.sun[1]}" r="34" fill="${light.sun[2]}"/>`;
  if(light.id!=="notte") for(let x=480,i=0;x<W;x+=470,i++) svg+=`<g fill="#fff" opacity=".85" class="cloud"><ellipse cx="${x}" cy="${62+i%3*24}" rx="52" ry="18"/><circle cx="${x-14}" cy="${50+i%3*24}" r="21"/><circle cx="${x+20}" cy="${54+i%3*24}" r="15"/></g>`;
  let hills=`M0 190`;
  for(let x=0,i=0;x<W;x+=260,i++) hills+=` Q${x+130} ${112+noise(i)*50} ${x+260} 190`;
  svg+=`<path d="${hills} V240 H0Z" fill="${hillCol}"/><rect y="188" width="${W}" height="${H-188}" fill="${GS?.ground||"#a9c978"}"/>`;
  // prato: chiazze, erbetta e fiorellini sparsi
  for(let i=0;i<Math.round(W/9);i++) {
    const x=noise(i+1)*W, y=215+noise(i+501)*(H-225);
    svg+= i%5===0 ? `<ellipse cx="${x}" cy="${y}" rx="${26+noise(i)*30}" ry="${11+noise(i)*10}" fill="${GS?.patch||"#b7d488"}" opacity=".65"/>`
      : windy(i%7===0 ? daisy(x,y,["#fff8e8","#f6c1d0","#cdb9ee"][i%3]) : tuft(x,y),x,i);
  }
  svg+=fence(10,176,Math.floor((W-20)/24)+1);
  for(let x=95,i=0;x<W;x+=790,i++) {
    svg+=bushyTree(x+(i?noise(i)*80:0),185);
    if(x+410<W) svg+=lamp(x+395,232);
    if(x+590<W) svg+= i%2 ? basket(x+590,252) : pond(x+590,256)+mushroom(x+668,262)+mushroom(x+692,278);
  }
  for(let i=0;i<Math.round(W/190);i++) svg+= i%3 ? stone(noise(i+90)*W,670+noise(i+7)*35,9+noise(i)*8) : mushroom(noise(i+40)*W,668+noise(i+3)*20);

  svg+=seasonProps(seasonOf(),W);
  svg+=plots.slice().sort((a,b)=>spotXY(a.place).y-spotXY(b.place).y).map(plotSVG).join("");
  if(!n) svg+=`<rect x="205" y="400" width="330" height="60" rx="14" fill="#f7e6bd" stroke="${INK}" stroke-width="3"/><text x="370" y="437" text-anchor="middle" font-size="20" font-weight="800" fill="#6b4b30">Pianta il tuo primo seme</text>`;

  // folate di vento, petali che volano, lucine e cerchi nell'acqua
  for(let i=0;i<Math.round(W/520);i++) svg+=`<path class="gust" style="animation-delay:${(i*2.3-9).toFixed(1)}s" d="M${i*520+60} ${268+noise(i+3)*330} q40 -16 80 0 t80 -4 q18 -4 10 -16 q-12 -6 -14 6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" pointer-events="none"/>`;
  for(let i=0;i<Math.round(W/170*(GS?.flakeN||1));i++) svg+=`<ellipse class="petal" style="animation-delay:-${(noise(i+71)*14).toFixed(1)}s" cx="${noise(i+13)*W}" cy="${180+noise(i+29)*250}" rx="6" ry="3.4" fill="${(GS?.flakes||["#f6c1d0","#fff3dc","#c9e19a","#f8d77a"])[i%(GS?.flakes.length||4)]}" pointer-events="none"/>`;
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
let gardenZoom=1, gardenPlot=null, gardenLight="", gardenSeasonId="";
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
  if(!a || isHidden(a.id)) { box.innerHTML=`<p class="small">Scorri il prato e tocca una pianta per vedere come sta.</p>`; return; }
  const p=plantOf(a);
  box.innerHTML=`<div class="plotCard"><div class="plotArt">${plantSVG(plantView(p,0),a)}</div><div><b translate="no">${escapeHTML(a.name)}</b>
    <div>${p.stage||p.dead?SPECIES[speciesOf(a)]:"Piantina misteriosa"} · ${p.label}${p.shrunk?" · è tutta raggrinzita":p.wilting?" · sta appassendo":""}${p.frozen?" · congelata":""}</div>
    <div class="small">Annaffiature: ${p.done}${!p.dead && p.toNext?` · Prossima crescita tra ${p.toNext}`:""}</div>
    ${p.top&&!p.dead?`<div class="small">Famiglia di ${1+p.top-[...p.gone].filter(g=>g>0).length} piante</div>`:""}
    ${(data.graves?.[a.id]||0)?`<div class="small">${data.graves[a.id]===1?"Qui riposa 1 piantina: ogni seme è un nuovo inizio.":`Qui riposano ${data.graves[a.id]} piantine: ogni seme è un nuovo inizio.`}</div>`:""}
    <button class="primary plantLink" onclick="openPlant(gardenPlot)">Scopri la pianta</button>
    ${p.frozen?`<button class="secondary" onclick="thaw(gardenPlot)">Scongela</button>`:""}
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
function thaw(id) {   // fine della pausa: la pianta si scongela e l'attività torna nel programma
  resumeItem("a:"+id); renderAll(); if(el("gardenDialog").open) { renderGarden(); renderPlotInfo(); }
}
function replant(id) {
  const a=activityById(id), pl=a&&plantOf(a); if(pl?.dead) { data.graves ||= {}; data.graves[id]=(data.graves[id]||0)+Math.max(1,pl.gone.size); }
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
      <div class="wateredPlant">${plantSVG(plantView(p,0),a)}</div></div>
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
const kindLabel=k=>lang()==="it"?k:(toEnglish(k==="Impegno"?"Impegno":"Attività")??k);
const currentPause=item=>(item.pauses||[]).find(p=>!p.to || p.to>=dateKey(new Date()));
const activePause=item=>(item.pauses||[]).find(p=>p.from<=dateKey(new Date()) && (!p.to || p.to>=dateKey(new Date())));
const pauseButtons=(item,pause,resume)=>activePause(item) ? resume("▶ Riprendi")
  : pause("Sospendi")+(currentPause(item)?resume("Annulla la pausa in programma")
    +`<div class="small pauseNote">Pausa in programma<span translate="no"> · ${shortDay(currentPause(item).from)}${currentPause(item).to?" → "+shortDay(currentPause(item).to):""}</span></div>`:"");
const shortDay=key=>parseDate(key).toLocaleDateString(locale(),{day:"numeric",month:"short"});
const refOfItem=item=>data.activities.includes(item)?"a:"+item.id:"f:"+nameKey(item.name);
function pauseBadge(item) {
  const p=activePause(item), attr=`data-pref="${escapeHTML(refOfItem(item))}" title="Tieni premuto per cambiare le date della pausa"`;
  if(!p) return currentPause(item)?`<span class="pauseBadge soon" ${attr}>Pausa in programma</span>`:"";
  return `<span class="pauseBadge" ${attr}>${p.to?`In pausa fino al ${shortDay(p.to)}`:"In pausa"}</span>`;
}
/* tenendo premuto "In pausa fino al…" (o con la matita nell'elenco) si cambiano le date */
let editPause=null, pauseHold=null, pauseHeld=false, pauseStart=null;
function openPauseEdit(refs,from,to) {
  if(from===undefined) {
    const item=itemsOf(refs[0])[0], p=item&&currentPause(item); if(!p) return;
    from=p.from; to=p.to||"";
  }
  const today=dateKey(new Date());
  editPause={refs,from,to:to||""};
  el("pauseEditFrom").value=from; el("pauseEditFrom").removeAttribute("min"); el("pauseEditFrom").disabled=false;
  el("pauseEditTo").value=to||"";
  const names=refs.map(r=>{ const it=itemsOf(r)[0]; return it?it.name:""; }).filter(Boolean);
  el("pauseEditNames").textContent=names.join(", "); el("pauseEditNames").setAttribute("translate","no");
  el("pauseEditDialog").showModal(); playSound("tap");
}
function matchPause(p) { return p.from===editPause.from && (p.to||"")===editPause.to; }
function savePauseEdit() {
  const today=dateKey(new Date()), yesterday=dateKey(addDays(new Date(),-1)), {refs,from}=editPause, nf=el("pauseEditFrom").value||from, nt=el("pauseEditTo").value;
  if(nt && nt<nf) { alert("La data di fine deve venire dopo quella di inizio."); return; }
  rememberHistory();
  refs.forEach(ref=>{
    itemsOf(ref).forEach(item=>(item.pauses||[]).forEach(p=>{ if(matchPause(p)) { p.from=nf; p.to=nt; } }));
    if(ref[0]==="a") dropPendingBetween(ref.slice(2),nf,nt);
    if(ref[0]==="f") refreshHistoryFor(itemsOf(ref),from<nf?from:nf,yesterday);
  });
  el("pauseEditDialog").close(); fixedChanged(); renderCalendar(); playSound("save");
}
// Past days keep a frozen copy of the weekly schedule; after a pause is edited, rebuild
// the frozen entries of these fixed items so the calendar shows the corrected pause dates.
function refreshHistoryFor(items,fromKey,toKey) {
  for(let d=parseDate(fromKey); dateKey(d)<=toKey; d=addDays(d,1)) {
    const k=dateKey(d), list=data.fixedHistory[k]; if(!list) continue;
    const ids=new Set(items.map(f=>f.id));
    data.fixedHistory[k]=list.filter(x=>!ids.has(x.id)).concat(
      items.filter(f=>Number(f.day)===weekIndex(d) && isActiveOn(f,k)).map(f=>({...f})));
  }
}
function endPauseEdit() {   // riprendi ora: i giorni già passati restano in pausa nella storia
  const today=dateKey(new Date()), yesterday=dateKey(addDays(new Date(),-1));
  rememberHistory();
  editPause.refs.forEach(ref=>itemsOf(ref).forEach(item=>{
    item.pauses=(item.pauses||[]).map(p=>matchPause(p)?(p.from<=yesterday?{from:p.from,to:yesterday}:null):p).filter(Boolean);
  }));
  el("pauseEditDialog").close(); fixedChanged(); playSound("save");
}
let pauseGroups=[];
function renderPauseList() {
  const box=el("pauseSaved"); if(!box) return;
  const today=dateKey(new Date()), groups=new Map(), seen=new Set();
  const add=(ref,item)=>(item.pauses||[]).forEach(p=>{
    const k=p.from+"|"+(p.to||""), g=groups.get(k)||{from:p.from,to:p.to||"",refs:[],names:[]};
    if(!g.refs.includes(ref)) { g.refs.push(ref); g.names.push(item.name); }
    groups.set(k,g);
  });
  data.fixed.filter(f=>!f.archived).forEach(f=>{ const r="f:"+nameKey(f.name); if(!seen.has(r)) { seen.add(r); add(r,f); } else add(r,f); });
  data.activities.filter(a=>!a.archived && !secretActivity(a)).forEach(a=>add("a:"+a.id,a));
  const all=[...groups.values()].sort((a,b)=>a.from.localeCompare(b.from));
  const live=all.filter(g=>!g.to||g.to>=today), past=all.filter(g=>g.to&&g.to<today);
  pauseGroups=live;
  const row=(g,i,editable)=>`<div class="pauseSavedRow"><div><b translate="no">${shortDay(g.from)}${g.to?" → "+shortDay(g.to):""}</b>
    <span class="small">${!g.to?"senza fine":""}${g.from<=today&&(!g.to||g.to>=today)?(g.to?"":" · ")+"In corso":""}</span>
    <div class="small" translate="no">${escapeHTML(g.names.join(", "))}</div></div>
    ${editable?`<button class="roundEdit" aria-label="Modifica la pausa" onclick="openPauseGroup(${i})">${PENCIL}</button>`:""}</div>`;
  box.innerHTML=`<h4>Pause salvate</h4>`+(live.length?live.map((g,i)=>row(g,i,true)).join(""):`<p class="small">Nessuna pausa salvata.</p>`)
    +(past.length?`<details><summary>Pause passate</summary>${past.reverse().map(g=>row(g,0,false)).join("")}</details>`:"");
}
function openPauseGroup(i) { const g=pauseGroups[i]; if(g) openPauseEdit(g.refs,g.from,g.to); }
document.addEventListener("pointerdown",e=>{
  const b=e.target.closest?.(".pauseBadge[data-pref]"); if(!b || !e.isPrimary) return;
  pauseStart={x:e.clientX,y:e.clientY}; clearTimeout(pauseHold);
  pauseHold=setTimeout(()=>{ pauseHeld=true; openPauseEdit([b.dataset.pref]); },550);
});
document.addEventListener("pointermove",e=>{ if(pauseStart && Math.hypot(e.clientX-pauseStart.x,e.clientY-pauseStart.y)>10) { clearTimeout(pauseHold); pauseStart=null; } });
["pointerup","pointercancel"].forEach(t=>document.addEventListener(t,()=>{ clearTimeout(pauseHold); pauseStart=null; }));
document.addEventListener("scroll",()=>clearTimeout(pauseHold),true);
document.addEventListener("click",e=>{ if(pauseHeld && e.target.closest?.(".pauseBadge")) { e.preventDefault(); e.stopPropagation(); } pauseHeld=false; },true);
document.addEventListener("contextmenu",e=>{ if(e.target.closest?.(".pauseBadge[data-pref]")) e.preventDefault(); });
function pausable() {   // tutto quello che si può sospendere
  const names=new Map();
  data.fixed.filter(f=>!f.archived).forEach(f=>names.set(nameKey(f.name),f.name));
  return [...names].map(([k,name])=>({ref:"f:"+k,name,kind:"Impegno"}))
    .concat(data.activities.filter(a=>!a.archived && !secretActivity(a)).map(a=>({ref:"a:"+a.id,name:a.name,kind:"Attività"})));
}
function openPause(ref="") {
  const list=pausable();
  if(!list.length) { alert("Non c'è ancora niente da sospendere"); return; }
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
  if(ref[0]==="a") { askArchive(ref); return; }
  if(!confirm("La metto in archivio? Non entrerà più nel programma, ma potrai ripristinarla.")) return;
  doArchive(ref,false);
}
function doArchive(ref,fully) {
  rememberHistory();
  const today=dateKey(new Date());
  itemsOf(ref).forEach(item=>{ item.archived=true; item.archivedFrom=today; if(fully) item.hidden=true; });
  if(ref[0]==="a") { dropPendingBetween(ref.slice(2),today,""); if(editingId===ref.slice(2)) closeActivityForm(); }
  else closeFixedForm();
  fixedChanged(); playSound("pop");
}
function restoreItem(ref) {
  rememberHistory();
  itemsOf(ref).forEach(item=>{ delete item.archived; delete item.archivedFrom; delete item.hidden; endPause(item); });
  fixedChanged(); playSound("save");
}
function renderArchive() {
  const groups=new Map();
  data.fixed.filter(f=>f.archived).forEach(f=>groups.set(nameKey(f.name),f.name));
  const list=[...groups].map(([k,name])=>({ref:"f:"+k,name,kind:"Impegno"}))
    .concat(data.activities.filter(a=>a.archived && !secretActivity(a)).map(a=>({ref:"a:"+a.id,name:a.name,kind:"Attività",id:a.id,hidden:!!a.hidden})));
  el("archiveCard").style.display=list.length?"block":"none";
  el("archiveCount").textContent=list.length?`(${list.length})`:"";
  const box=el("archiveList");
  box.innerHTML=list.map(x=>`<div class="listItem"><div><b translate="no">${escapeHTML(x.name)}</b><div class="small" translate="no">${kindLabel(x.kind)}</div>${x.hidden?`<div class="small">Archiviata del tutto</div>`:""}</div>
    <div class="rowButtons wrapButtons"><button class="secondary" data-do="restore">Ripristina</button>${x.id && !x.hidden?`<button class="secondary" data-do="hide">Nascondi del tutto</button>`:""}<button class="danger" aria-label="Elimina" data-do="remove">×</button></div></div>`).join("");
  box.querySelectorAll(".listItem").forEach((row,i)=>{
    const x=list[i];
    row.querySelector('[data-do=restore]').onclick=()=>restoreItem(x.ref);
    const hide=row.querySelector('[data-do=hide]'); if(hide) hide.onclick=()=>hideCompletely(x.id);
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
  return fixedFor(parseDate(key)).map(f=>({ref:"f:"+f.id,name:f.name,min:toMin(f.end)-toMin(f.start),travel:travelOf(f),use:f.travelUse,start:toMin(f.start)}))
    .concat(tasks.map(t=>({ref:"a:"+t.id,name:view(t).name,min:minutesOf(t),travel:travelOf(t),use:t.travelUse,start:t.time?toMin(t.time):null,during:t.during,activityId:t.activityId,hidden:secret(t)})))
    .concat(extras.map(x=>({ref:"e:"+x.id,name:x.name,min:x.duration||0,travel:travelOf(x),use:x.travelUse,start:x.time?toMin(x.time):null,hidden:secret(x)})))
    .concat(showRest(key)?[{ref:"r:"+key,name:"Riposo",min:REST_MIN,travel:0,use:null,start:null}]:[]);
}
function groupsOn(key,items=dayItems(key)) {
  const known=new Set(items.map(i=>i.ref));
  return (data.together?.[key]||[]).map(g=>g.filter(r=>known.has(r))).filter(g=>g.length>1);
}
const isGrouped=(key,ref)=>(data.together?.[key]||[]).some(g=>g.length>1 && g.includes(ref));
// chi non va contato: in ogni gruppo vale solo la durata (e il viaggio) più lunga
function sharedOn(key,items) {
  const noTime=new Set(), noTravel=new Set();
  travelPlan(key,items).inside.forEach((host,ref)=>{ noTime.add(ref); noTravel.add(ref); });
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
function stackDay(key,rows) {   // aggiunge "gestione orario" e raccoglie nello stesso riquadro quello che si fa insieme
  const items=dayItems(key), known=new Set(items.map(i=>i.ref)), groups=groupsOn(key,items);
  const wrap=(row,inside)=>{
    if(!known.has(row.ref)) return row.html;
    return `<div class="stackItem" data-day="${key}" data-ref="${escapeHTML(row.ref)}">${row.html.replace(timeSlotMark,
      `<button class="dragHandle" aria-label="Gestione orario">gestione orario</button>`)}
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
  const others=items.filter(i=>!mine.includes(i.ref) && !i.hidden);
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
function dragZone(node,x,y) {   // sopra: prima · in mezzo: insieme · sotto: dopo
  const box=node.getBoundingClientRect(), at=(y-box.top)/box.height;
  const side=at<.3?"before":at>.7?"after":"into";
  if(side==="into") return {side,time:null};
  const time=timeBeside(drag.day,drag.ref,node.dataset.ref,side);
  return time===null?{side:"into",time:null}:{side,time};
}
function dragMove(x,y) {
  drag.ghost.style.left=x+"px"; drag.ghost.style.top=y+"px";
  document.querySelectorAll(".dropHere,.dropBefore,.dropAfter").forEach(n=>n.classList.remove("dropHere","dropBefore","dropAfter"));
  const target=dropTargetAt(x,y), name=dayItems(drag.day).find(i=>i.ref===drag.ref)?.name||"";
  let hint="";
  if(target) {
    const zone=dragZone(target,x,y);
    target.classList.add({before:"dropBefore",after:"dropAfter",into:"dropHere"}[zone.side]);
    hint=zone.side==="into"?"Fai insieme":`Sposta alle ${toTime(Math.max(0,Math.min(1439,zone.time)))}`;
  }
  drag.ghost.innerHTML=`<span translate="no">${escapeHTML(name)}</span>${hint?`<small>${hint}</small>`:""}`;
}
function dragStop() {
  if(!drag) return;
  clearInterval(drag.scroller); drag.ghost?.remove(); drag.source.classList.remove("dragging");
  document.querySelectorAll(".dropHere,.dropBefore,.dropAfter").forEach(n=>n.classList.remove("dropHere","dropBefore","dropAfter"));
  drag=null;
}
document.addEventListener("pointerdown",e=>{
  const handle=e.target.closest?.(".dragHandle");
  if(!handle || !e.isPrimary || e.button>0) return;
  const source=handle.closest(".stackItem");
  drag={source,ref:source.dataset.ref,day:source.dataset.day,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,ghost:null};
  try { handle.setPointerCapture(e.pointerId); } catch(err) {}
});
document.addEventListener("pointermove",e=>{
  if(!drag) return;
  drag.px=e.clientX; drag.py=e.clientY;
  if(!drag.ghost) {
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8) return;
    const ghost=document.createElement("div"); ghost.className="dragGhost";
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
    const zone=target && dragZone(target,e.clientX,e.clientY);
    dragEndedAt=Date.now(); dragStop();
    if(!target) return;
    if(zone.side==="into") joinTogether(day,ref,target.dataset.ref); else setTime(day,ref,zone.time);
  } else dragStop();
});
document.addEventListener("pointercancel",dragStop);
document.addEventListener("click",e=>{   // un tocco (o la tastiera) apre l'elenco tra cui scegliere
  const handle=e.target.closest?.(".dragHandle");
  if(handle && Date.now()-dragEndedAt>400) { const row=handle.closest(".stackItem"); openTime(row.dataset.day,row.dataset.ref); }
});

/* --------------------------------------------------
   COSE DA FARE IN FUTURO
-------------------------------------------------- */
let editingTodo=null;
const todoById=id=>data.todos.find(t=>t.id===id);
const todosOn=key=>data.todos.filter(t=>covers(t,key));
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
  el("todoLong").checked=!!(t && isLong(t)); el("todoEnd").value=t?.end||""; el("todoBusy").checked=!!t?.busy;
  el("todoColor").value=t?.color||EVENT_COLORS[0]; renderEventColors();
  fillFolderSelect(t?.folder||"");
  syncLong(); el("todoDialog").showModal(); playSound("tap");
}
function syncRemind() {
  const dated=!!el("todoDate").value;
  el("todoFolderBox").hidden=dated;
  el("todoRemind").disabled=!dated; if(!dated) el("todoRemind").value="";
  el("remindHint").textContent=dated
    ? "L'avviso nell'app arriva mentre l'app è aperta. Per riceverlo anche quando è chiusa, dopo il salvataggio usa “Nel calendario del telefono”."
    : "Per avere un avviso scegli prima una data.";
}
function saveTodo() {
  const title=el("todoTitle").value.trim();
  if(!title) { alert("Scrivi che cosa devi fare"); return; }
  const old=editingTodo && todoById(editingTodo);
  const long=el("todoLong").checked;
  if(long && (!el("todoDate").value || !el("todoEnd").value || el("todoEnd").value<=el("todoDate").value)) { alert("Scegli il giorno di inizio e uno di fine più avanti."); return; }
  const entry={id:old?.id||uid(),title,note:el("todoNote").value.trim(),date:el("todoDate").value,time:el("todoTime").value,
    remind:el("todoRemind").value===""?null:Number(el("todoRemind").value),done:old?.done||false,notified:""};
  if(!entry.date && el("todoFolder").value) { entry.folder=el("todoFolder").value; openFolders.add(entry.folder); }
  if(long) Object.assign(entry,{end:el("todoEnd").value,busy:el("todoBusy").checked,color:el("todoColor").value});
  const when=remindAt(entry);
  if(when && when<=new Date() && !confirm("L'orario dell'avviso è già passato, quindi non suonerà. Salvo lo stesso?")) return;
  if(when && when<=new Date()) entry.notified=String(when.getTime());
  else if(old?.notified && when && old.notified===String(when.getTime())) entry.notified=old.notified;
  const replan=!!(entry.busy || old?.busy);
  if(old) { ["end","busy","color","folder"].forEach(k=>delete old[k]); Object.assign(old,entry); } else data.todos.push(entry);
  el("todoDialog").close(); saveData();
  if(replan) { clearBusyManual=!!entry.busy; try { showPlanMessage(buildPlan(true)); } finally { clearBusyManual=false; } }
  renderAll(); playSound("save");
  if(when && "Notification" in window && Notification.permission==="default") {
    try { Notification.requestPermission(); } catch(e) {}
  }
}
function toggleTodo(id) { const t=todoById(id); if(!t) return; t.done=!t.done; saveData(); if(t.busy) showPlanMessage(buildPlan(true)); renderAll(); playSound(t.done?"done":"pop"); }
function deleteTodo(id) {
  if(!confirm("Vuoi eliminare questa cosa da fare?")) return;
  const busy=todoById(id)?.busy;
  data.todos=data.todos.filter(t=>t.id!==id); saveData(); if(busy) showPlanMessage(buildPlan(true)); renderAll(); playSound("bin");
}
function todoHTML(t) {
  const today=dateKey(new Date()), alarm=t.remind!==null && t.remind!==undefined;
  const when=[isLong(t)?`${shortDay(t.date)} → ${shortDay(t.end)}`:t.date?formatDate(parseDate(t.date)):"",t.time,t.busy?"giorni occupati":""].filter(Boolean).join(" · ");
  return `<div class="todoRow ${t.done?"done":""} ${!t.done && t.date && (t.end||t.date)<today?"late":""}">
    ${!t.done && !t.date?`<button class="todoHandle" data-todo="${t.id}" aria-label="Trascina in una cartella">⠿</button>`:""}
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
  el("todoList").innerHTML=(part("Con una data",dated)
    +(open.length?"":`<p class="small">Non c'è niente in sospeso.</p>`)+freeHTML(free))
    +(finished.length?`<details><summary class="small">Completate (${finished.length})</summary>${finished.map(todoHTML).join("")}</details>`:"");
  renderEventList();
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
  const marks=dueMarks();
  if(!due.length && !marks.length) return;
  due.forEach(t=>{ t.notified=String(remindAt(t).getTime()); notifyPhone(t); });
  const markTitles=marks.map(({m,stamp,key})=>{ m.notified=stamp; const title=(m.kind==="birthday"?"🎂 ":"")+markName(m)+(key!==dateKey(new Date())?" (domani)":""); notifyPhone({title,id:"m"+m.id}); return title; });
  saveData();
  showChatter(`Promemoria: ${due.map(t=>t.title).concat(markTitles).join(", ")}`); playSound("meow");
}
async function notifyPhone(t) {
  if(!("Notification" in window) || Notification.permission!=="granted") return;
  const options={body:t.title,icon:"icon-192-v15.png",tag:t.id};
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
  if(!t.time || isLong(t)) times=[`DTSTART;VALUE=DATE:${day}`,`DTEND;VALUE=DATE:${dateKey(addDays(parseDate(t.end||t.date),1)).replaceAll("-","")}`];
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
   PICCOLA BOTANICA (nello stesso ordine di SPECIES)
-------------------------------------------------- */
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
  en:{family:"Borage family",facts:["Little Star is a make-believe flower in your garden. In nature, borage has star-shaped flowers.","Borage has five pointed petals, usually blue.","Its leaves and stems are covered in bristly hairs."],wow:"Its flowers can open pinkish and then turn blue. Bees love them."}},
 {latin:"Hibiscus rosa-sinensis",
  it:{family:"Malvacee",facts:["Ogni fiore dura spesso un solo giorno: si apre al mattino e a sera si richiude.","Il lungo stame al centro porta il polline in punta, pronto per api e colibrì.","Gli ibischi sono parenti della malva e del cotone."],wow:"L'ibisco è il fiore nazionale della Malesia, dove si chiama bunga raya."},
  en:{family:"Mallow family",facts:["Each flower often lasts just one day: it opens in the morning and closes by evening.","The long column in the middle carries the pollen at its tip, ready for bees and hummingbirds.","Hibiscus is a relative of mallow and cotton."],wow:"Hibiscus is the national flower of Malaysia, where it is called bunga raya."}},
 {latin:"Epipremnum aureum",
  it:{family:"Aracee",facts:["È una liana tropicale: in natura si arrampica sugli alberi con le radici aeree.","Le foglie giovani sono piccole, ma quelle che si arrampicano possono diventare enormi.","È famosa come pianta da appartamento perché sopporta poca luce e qualche dimenticanza."],wow:"In inglese è detta anche «pianta del diavolo»: è davvero difficile da far morire."},
  en:{family:"Arum family",facts:["It is a tropical vine: in the wild it climbs trees using aerial roots.","Young leaves are small, but climbing ones can grow enormous.","It is a famous houseplant because it copes with low light and the odd missed watering."],wow:"It is nicknamed “devil's ivy” because it is so hard to kill."}}
];
const PLANT_LABELS={it:["La pianta che cresce con","Lo sapevi?"],en:["The plant growing with","Did you know?"],fr:["La plante qui grandit avec","Le savais-tu ?"],
  es:["La planta que crece con","¿Lo sabías?"],de:["Diese Pflanze wächst mit","Wusstest du das?"],zh:["陪这项活动一起长大：","你知道吗？"]};
let plantShown=null;
function openPlant(id) {
  const a=activityById(id);
  if(!a) return;
  assignSpots(); plantShown=id; renderPlant();
  el("plantDialog").showModal(); el("plantDialog").scrollTop=0; playSound("pop");
}
function renderPlant() {
  const a=activityById(plantShown), kind=speciesOf(a), info=PLANTS[kind], t=info[lang()]||window.LANG_PLANTS?.[lang()]?.[kind]||info.it, p=plantOf(a);
  const back=`<button class="secondary wide" onclick="document.getElementById('plantDialog').close()">← Torna al giardino</button>`;
  if(p.stage<3 && !p.dead || p.stage===0) {   // prima di prendere forma resta un piccolo segreto
    el("plantSheet").innerHTML=`<div class="plantHero">${plantSVG(plantView(p,0),a)}</div>
      <p class="plantSecret">${p.stage===0?"Mi sa che bisogna aspettare per conoscerla...":`Sembrerebbe proprio il germoglio di ${SPECIES[kind]}!`}</p>${back}`;
    return;
  }
  const bloom={done:20,delays:0,dead:false,wilting:false,stage:5};
  el("plantSheet").innerHTML=`<div class="plantHero">${plantSVG(bloom,a)}</div>
    <h2>${SPECIES[kind]}</h2><p class="latin" translate="no">${info.latin}</p>
    <span class="familyTag" translate="no">${t.family}</span>
    <p class="small">${PLANT_LABELS[lang()][0]} <b translate="no">${escapeHTML(a.name)}</b></p>
    ${t.facts.map((f,i)=>`<div class="fact" translate="no"><i>${i+1}</i><span>${f}</span></div>`).join("")}
    <div class="wow" translate="no"><b>${PLANT_LABELS[lang()][1]}</b>${t.wow}</div>`;
  el("plantSheet").insertAdjacentHTML("beforeend",back);
}

/* --------------------------------------------------
   FRECCIA INDIETRO
-------------------------------------------------- */
const viewTrail=[], viewAhead=[];
const currentView=()=>document.querySelector(".view.active")?.id.replace("View","")||"today";
function updateBack() { updateHistoryBar(); }
function goBack() {
  const here=currentView(), name=viewTrail.pop()||"today";
  if(name!==here) viewAhead.push(here);
  goingBack=true; goView(name); goingBack=false;
  playSound("tap"); window.scrollTo({top:0,behavior:"instant"});
}
function goForward() {
  if(!viewAhead.length) return;
  viewTrail.push(currentView());
  const name=viewAhead.pop();
  goingBack=true; goView(name); goingBack=false;
  playSound("tap"); window.scrollTo({top:0,behavior:"instant"});
}
let goingBack=false;

/* --------------------------------------------------
   LA PRIMA DOMANDA: LA LINGUA
-------------------------------------------------- */
function firstQuestion() {
  if(data.lang) { firstTutorial(); return; }
  el("langImage").src=friendIcon(); el("langDialog").showModal();
}
function chooseLanguage(language) {
  data.lang=language; saveData();
  if(language!=="it") { location.reload(); return; }
  el("langDialog").close(); renderAll(); firstTutorial();
}

/* --------------------------------------------------
   OGNI AMICO HA LA SUA VOCE E LE SUE PAROLE
-------------------------------------------------- */
const VOICES={
  cat:{call:"Miao!",en:"Meow!",fr:"Miaou !",es:"¡Miau!",de:"Miau!",zh:"喵！",hello:"Eccomi! Da oggi sono con te.",
    lines:["Ho voglia di coccole!","Faccio le fusa: mi piace stare con te.","Ci stiracchiamo un momento insieme?"]},
  ran:{call:"Cra cra!",en:"Ribbit!",fr:"Croa croa !",es:"¡Croac croac!",de:"Quak quak!",zh:"呱呱！",hello:"Eccomi, con un bel saltello!",
    lines:["Un saltino alla volta si arriva lontano.","Hai bevuto un po' d'acqua? A me piace tanto!","Oggi ci tuffiamo in qualcosa di bello?"]},
  cpb:{call:"Mmh mmh…",en:"Mmh mmh…",fr:"Mmh mmh…",es:"Mmm mmm…",de:"Mmh mmh…",zh:"嗯嗯……",hello:"Eccomi. Prendiamocela con calma, insieme.",
    lines:["Con calma: va tutto bene anche piano.","Che ne dici di un bel respiro lento?","Il mio posto preferito è vicino a te."]},
  con:{call:"Fruuush!",en:"Whoosh!",fr:"Fruuush !",es:"¡Fruuush!",de:"Rauschhh!",zh:"哗啦～",hello:"Eccomi! Ti porto un po' di mare.",
    lines:["Ascolta: dentro di me c'è il rumore del mare.","Le cose belle si formano un po' alla volta, come le perle.","Lascia che i pensieri vadano e vengano, come le onde."]},
  fal:{call:"Frr frr!",en:"Flutter!",fr:"Frr frr !",es:"¡Frr frr!",de:"Flatter flatter!",zh:"扑棱棱！",hello:"Eccomi qui con te, pronta per prendermi cura delle tue giornate!",
    lines:["Anche di sera c'è una piccola luce da seguire.","Un battito d'ali e ricominciamo, con leggerezza.","Stasera concediti un riposo morbido."]},
  pla:{call:"Bip bip!",en:"Beep beep!",fr:"Bip bip !",es:"¡Bip bip!",de:"Piep piep!",zh:"哔哔！",hello:"Eccoci! Da oggi orbitiamo con te.",
    lines:["Ogni cosa ha la sua orbita, anche i tuoi tempi.","Da quassù vedo quanta strada hai fatto.","Brilla con calma, c'è spazio per tutto."]},
  vol:{call:"Yip yip!",en:"Yip yip!",fr:"Yip yip !",es:"¡Yip yip!",de:"Jip jip!",zh:"嘤嘤！",hello:"Eccomi! Esploriamo insieme?",
    lines:["Curiosiamo? Oggi può nascere un'idea nuova.","Ho nascosto un abbraccio nella mia coda: è per te.","Passo leggero e orecchie attente: ascoltati."]},
  pin:{call:"Squiik!",en:"Squeak!",fr:"Couic !",es:"¡Cuic!",de:"Quiek!",zh:"啾啾！",hello:"Eccomi, un passettino alla volta!",
    lines:["Se fa freddo, stiamo vicini vicini.","Un passetto buffo è comunque un passo avanti.","Ti ho portato il sassolino più bello che ho trovato."]},
  uni:{call:"Plin plin!",en:"Twinkle!",fr:"Dring dring !",es:"¡Tilín tilín!",de:"Kling kling!",zh:"叮铃铃！",hello:"Eccomi! Porto un po' di magia.",
    lines:["Oggi ho trovato un pizzico di magia: sei tu.","I desideri crescono quando te ne prendi cura.","Metti un po' di arcobaleno nella giornata."]},
  pol:{call:"Blub blub!",en:"Blub blub!",fr:"Glou glou !",es:"¡Glub glub!",de:"Blubb blubb!",zh:"咕噜噜！",hello:"Eccomi! Ho otto braccia, tutte per te.",
    lines:["Con otto braccia posso abbracciarti ovunque!","Un germoglio alla volta: anche le giornate grandi crescono così.","Ti porto un po' di fondale tranquillo."]},
  flo:{call:"Lalalà!",en:"Lalala!",fr:"Lalala !",es:"¡Lalalá!",de:"Lalala!",zh:"啦啦啦！",hello:"Eccomi! Sono sbocciato per te.",
    lines:["Ogni giorno è un petalo che si apre.","Anche i fiori hanno bisogno di sole: prenditi il tuo.","Sboccia con calma: non c'è nessuna fretta."]},
  dog:{call:"Bau bau!",en:"Woof woof!",fr:"Ouaf ouaf !",es:"¡Guau guau!",de:"Wuff wuff!",zh:"汪汪！",hello:"Eccomi! Scodinzolo per te!",
    lines:["Una passeggiata fa bene al cuore, e anche a me!","Sono fiero di te, anche per le cose piccole.","Annusa l'aria: oggi c'è qualcosa di bello."]},
  ric:{call:"Snif snif!",en:"Sniff sniff!",fr:"Snif snif !",es:"¡Snif snif!",de:"Schnuff schnuff!",zh:"嗅嗅！",hello:"Eccomi! Con me gli aculei sono morbidissimi.",
    lines:["Ogni tanto ci si arrotola un po': poi si riparte.","Un passetto tra le foglie alla volta.","Se hai bisogno di un abbraccio, io sono qui."]},
  ham:{call:"Squit squit!",en:"Squeak squeak!",fr:"Couic couic !",es:"¡Cuic cuic!",de:"Quiek quiek!",zh:"吱吱！",hello:"Eccomi! Ho le guance piene di buone idee.",
    lines:["Metti da parte un po' di energia per domani.","Un semino alla volta si riempie la dispensa.","Anche la ruota gira un giro alla volta, e tu vai avanti."]},
  chk:{call:"Pio pio!",en:"Peep peep!",fr:"Piou piou !",es:"¡Pío pío!",de:"Piep piep!",zh:"啾啾！",hello:"Eccomi! Un piccolo pio per te.",
    lines:["Anche uscire dal guscio richiede un po' di coraggio.","Pio! Oggi mi sento leggero come una piuma.","Si comincia sempre da piccoli: ce la facciamo."]}
};
const GREET_FN={
  carillon:()=>cuddle(),
  campanelle:()=>[1319,1568,2093,1568].forEach((f,i)=>note(f,{at:i*.12,length:.9,volume:.05})),
  bolle:()=>[0,.1,.19,.33,.42].forEach((d,i)=>note(500+i%3*140,{at:d,to:900+i%3*120,length:.13,volume:.06,attack:.01})),
  arpa:()=>[523,659,784,1047,1319].forEach((f,i)=>note(f,{at:i*.09,length:1.2,volume:.06})),
  uccellino:()=>[0,.13,.26,.5,.63].forEach((d,i)=>note(2000+i%2*400,{at:d,to:2700,length:.08,volume:.04,attack:.01})),
  stelline:()=>[2093,2637,3136,2637,3520].forEach((f,i)=>note(f,{at:i*.07,length:.5,volume:.03}))
};
const voiceOf=()=>VOICES[friend().code]||VOICES.cat;
// il saluto di ognuno, creato con le note del browser
const VOICE_SOUNDS={
  cat:()=>cuddle(),
  ran:()=>[0,.24].forEach(at=>[0,.045,.09].forEach((d,i)=>note(196+i*18,{at:at+d,to:150,length:.07,volume:.11,attack:.008}))),
  cpb:()=>{ note(196,{to:220,length:.65,volume:.12,attack:.09}); note(165,{at:.36,to:147,length:.9,volume:.1,attack:.1}); },
  con:()=>{ rustle(1.3,.22,350,1100); note(659,{at:.25,length:1.2,volume:.05}); note(988,{at:.5,length:1.4,volume:.035}); },
  fal:()=>{ [0,.09,.18,.27].forEach(d=>rustle(.075,.2,1600,2600,d)); note(1319,{at:.34,length:.8,volume:.04}); note(1760,{at:.46,length:.9,volume:.025}); },
  pla:()=>{ note(220,{to:880,length:.8,volume:.07,attack:.12}); note(1175,{at:.55,length:.16,volume:.055}); note(1568,{at:.75,length:.5,volume:.045}); },
  vol:()=>{ note(587,{to:988,length:.17,volume:.09,attack:.012}); note(698,{at:.2,to:1175,length:.2,volume:.08,attack:.012}); },
  pin:()=>{ note(784,{to:523,length:.22,volume:.1,attack:.015}); note(880,{at:.25,to:587,length:.3,volume:.09,attack:.015}); },
  uni:()=>[784,988,1175,1568,1976,2349].forEach((f,i)=>note(f,{at:i*.075,length:.8,volume:.045-i*.004})),
  pol:()=>[0,.11,.22].forEach((d,i)=>note(420+i*140,{at:d,to:620+i*160,length:.12,volume:.07,attack:.015})),
  flo:()=>[880,1109,1319].forEach((f,i)=>note(f,{at:i*.13,length:.5,volume:.06})),
  dog:()=>[0,.22].forEach(d=>note(330,{at:d,to:190,length:.13,volume:.11,attack:.01})),
  ric:()=>[0,.1,.2,.3].forEach(d=>note(1500,{at:d,to:1900,length:.05,volume:.05,attack:.008})),
  ham:()=>[0,.12].forEach(d=>note(1900,{at:d,to:2600,length:.07,volume:.055,attack:.008})),
  chk:()=>[0,.17].forEach(d=>note(1500,{at:d,to:2100,length:.09,volume:.06,attack:.01}))
};

/* --------------------------------------------------
   MUSICA: ogni brano è preparato per intero e poi gira in cerchio.
   Così non si inceppa anche se il telefono è impegnato.
-------------------------------------------------- */
const SEA_SONG=[
  {chord:[50,57,66,69],tune:[[0,78],[2,81]]},{chord:[47,54,62,69],tune:[[.5,74],[2.5,78]]},
  {chord:[43,50,59,66],tune:[[0,71],[1.5,74],[3,78]]},{chord:[45,52,61,64],tune:[[1,76],[3,73]]},
  {chord:[50,57,62,66],tune:[[0,74],[2,69]]},{chord:[42,49,57,64],tune:[[.5,73],[2.5,76]]},
  {chord:[43,50,59,62],tune:[[0,79],[2,74]]},{chord:[45,52,57,64],tune:[[0,76],[2,73],[3,69]]}
];
const WOOD_SONG=[
  {chord:[45,52,60],tune:[[0,69],[.75,72],[1.5,76],[3,74]]},{chord:[48,55,64],tune:[[0,76],[1,79],[2,76],[2.75,74]]},
  {chord:[43,50,59],tune:[[0,74],[1.5,71],[2,67],[3,69]]},{chord:[45,52,64],tune:[[0,69],[2,76]]},
  {chord:[41,48,57],tune:[[0,72],[.75,76],[1.5,81],[3,79]]},{chord:[48,55,64],tune:[[0,79],[1,76],[2.5,72]]},
  {chord:[43,50,62],tune:[[0,74],[.5,76],[1,79],[2.5,74]]},{chord:[45,52,60],tune:[[0,72],[1.5,69],[3,64]]}
];
const MUSIC_STYLES={
  standard:{name:"Standard",bpm:68,rounds:3},
  mare:{name:"Mare",bpm:54,rounds:2},
  foresta:{name:"Foresta",bpm:72,rounds:2}
};
const styleOf=()=>MUSIC_STYLES[music.style]?music.style:"standard";
function tone(ctx,out,freq,t,length,volume,attack,partials) {
  partials.forEach(([ratio,share,hold=1])=>{
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.type="sine"; osc.frequency.value=freq*ratio;
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(volume*share,t+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,t+Math.max(attack+.05,length*hold));
    osc.connect(gain).connect(out);
    osc.start(t); osc.stop(t+length+.05);
  });
}
// rumore morbido che si richiude su se stesso senza scatti
function softNoise(n,smooth) {
  const fade=4000, raw=new Float32Array(n+fade);
  let a=0, b=0;
  for(let i=0;i<raw.length;i++) { a+=(Math.random()*2-1-a)*smooth; b+=(a-b)*smooth; raw[i]=b; }
  let peak=0;
  for(let i=0;i<fade;i++) raw[i]=raw[i]*(i/fade)+raw[n+i]*(1-i/fade);
  for(let i=0;i<n;i++) peak=Math.max(peak,Math.abs(raw[i]));
  for(let i=0;i<n;i++) raw[i]/=peak||1;
  return raw.subarray(0,n);
}
function addAmbience(out,rate,style) {
  const n=out.length, seconds=n/rate;
  if(style==="mare") {
    const deep=softNoise(n,.08), foam=softNoise(n,.35);
    const k1=Math.max(1,Math.round(seconds/9)), k2=Math.max(1,Math.round(seconds/13.5));
    for(let i=0;i<n;i++) {
      const w1=Math.pow(.5-.5*Math.cos(2*Math.PI*k1*i/n),2), w2=Math.pow(.5-.5*Math.cos(2*Math.PI*k2*i/n+2),3);
      out[i]+=deep[i]*(.025+.11*w1+.06*w2)+foam[i]*(.05*w1*w1+.02*w2);
    }
    return;
  }
  const air=softNoise(n,style==="foresta"?.42:.1);
  const k=Math.max(1,Math.round(seconds/11));
  for(let i=0;i<n;i++) out[i]+=air[i]*(style==="foresta"?.014:.022)*(1+.7*Math.sin(2*Math.PI*k*i/n));
  if(style!=="foresta") return;
  // uccellini: piccoli fischi sparsi, ognuno con il suo verso
  for(let at=1.5, b=0; at<seconds-2; at+=2.2+Math.random()*3.5, b++) {
    const kind=b%3, base=[2300,3000,2650][kind], times=[2,4,3][kind], volume=.018+Math.random()*.02;
    for(let j=0;j<times;j++) {
      const start=Math.floor((at+j*[.19,.09,.14][kind])*rate), len=Math.floor([.13,.06,.1][kind]*rate);
      let phase=0;
      for(let i=0;i<len && start+i<n;i++) {
        const p=i/len;
        const f=base*(kind===0?1+.28*Math.sin(Math.PI*p):kind===1?1.1-.22*p:.92+.25*p);
        phase+=2*Math.PI*f/rate;
        out[start+i]+=Math.sin(phase)*Math.sin(Math.PI*p)**2*volume;
      }
    }
  }
}
async function renderLoop(style) {
  const info=MUSIC_STYLES[style], beat=60/info.bpm, rate=22050;
  const song={standard:SONG,mare:SEA_SONG,foresta:WOOD_SONG}[style];
  const bars=song.length*info.rounds, length=Math.round(bars*4*beat*rate), tail=6*rate;
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const ctx=new Offline(1,length+tail,rate);
  const bus=ctx.createBiquadFilter(), delay=ctx.createDelay(2), back=ctx.createGain(), wet=ctx.createGain();
  bus.type="lowpass"; bus.frequency.value=style==="foresta"?3400:2600;
  delay.delayTime.value=beat*.75; back.gain.value=.28; wet.gain.value=style==="mare"?.38:.28;
  bus.connect(ctx.destination); bus.connect(delay); delay.connect(back).connect(delay); delay.connect(wet).connect(ctx.destination);
  for(let n=0;n<bars;n++) {
    const bar=song[n%song.length], round=Math.floor(n/song.length), t=.02+n*4*beat;
    if(style==="mare") {          // accordi lunghi che salgono piano, come l'acqua
      bar.chord.forEach((m,i)=>tone(ctx,bus,hz(m),t+i*.32,beat*4.8,i?.032:.05,.7,[[1,1],[2,.12],[1.004,.5]]));
      bar.tune.forEach(([b,m])=>tone(ctx,bus,hz(m-(round?12:0)),t+b*beat,3.4,.06,.09,[[1,1],[2,.1],[3,.03,.5]]));
    } else if(style==="foresta") { // note di legno, tipo marimba, e un flauto lontano
      bar.chord.forEach((m,i)=>tone(ctx,bus,hz(m+12),t+i*beat*1.3,1.3,.045,.012,[[1,1],[3.9,.18,.25]]));
      tone(ctx,bus,hz(bar.chord[0]),t,beat*4.4,.04,.4,[[1,1],[2,.15]]);
      if(round) bar.tune.filter((x,i)=>i%2===0).forEach(([b,m])=>tone(ctx,bus,hz(m),t+b*beat,1.7,.05,.14,[[1,1],[2,.07]]));
      else bar.tune.forEach(([b,m])=>tone(ctx,bus,hz(m),t+b*beat,1.2,.075,.012,[[1,1],[4,.14,.22],[10,.03,.1]]));
    } else {
      bar.chord.forEach((m,i)=>tone(ctx,bus,hz(m),t+i*.06,beat*4.6,i?.035:.055,1.1,[[1,1]]));
      if(round===2) bar.chord.slice(1).forEach((m,i)=>tone(ctx,bus,hz(m+12),t+(i+.5)*beat,2.2,.04,.02,[[1,1],[2,.1]]));
      else bar.tune.forEach(([b,m])=>tone(ctx,bus,hz(m+(round===1&&b===0?12:0)),t+b*beat,2.1,.075,.015,[[1,1],[2,.14]]));
    }
  }
  const raw=(await ctx.startRendering()).getChannelData(0);
  const loop=new Float32Array(length);
  loop.set(raw.subarray(0,length));
  for(let i=0;i<tail;i++) loop[i]+=raw[length+i];   // le code finiscono all'inizio del giro
  addAmbience(loop,rate,style);
  let peak=0;
  for(let i=0;i<length;i++) peak=Math.max(peak,Math.abs(loop[i]));
  if(peak>.55) for(let i=0;i<length;i++) loop[i]*=.55/peak;
  return {samples:loop,rate};
}
let loopCache=null;    // {style, promise}
function loopFor(style) {
  if(loopCache?.style!==style) loopCache={style,promise:renderLoop(style).catch(e=>{ loopCache=null; throw e; })};
  return loopCache.promise;
}
const loudness=()=>Math.pow(music.volume/100,1.4)*1.5;
function fadeMusic(to,time) {
  const gain=band.out.gain, t=audio.currentTime;
  gain.cancelScheduledValues(t); gain.setValueAtTime(gain.value,t); gain.linearRampToValueAtTime(to,t+time);
}
let musicStarting=false, musicAt=0;
async function startMusic() {
  if(!music.on || document.hidden) return;
  try {
    audio ||= new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state!=="running") await audio.resume();
    if(band || musicStarting) return;
    musicStarting=true;
    const style=styleOf();
    let loop;
    try { loop=await loopFor(style); } finally { musicStarting=false; }
    if(!music.on || document.hidden || band) return;
    if(style!==styleOf()) { startMusic(); return; }
    const buffer=audio.createBuffer(1,loop.samples.length,loop.rate);
    buffer.getChannelData(0).set(loop.samples);
    const source=audio.createBufferSource(), out=audio.createGain();
    source.buffer=buffer; source.loop=true; out.gain.value=0;
    source.connect(out).connect(audio.destination);
    const offset=musicAt%buffer.duration;
    source.start(0,offset);
    band={ctx:audio,out,source,style,started:audio.currentTime-offset};
    fadeMusic(loudness(),2);
  } catch(e) {}
}
function stopMusic() {
  if(!band) return;
  const old=band; band=null;
  try {
    const t=old.ctx.currentTime;
    musicAt=t-old.started;
    old.out.gain.cancelScheduledValues(t);
    old.out.gain.setValueAtTime(old.out.gain.value,t); old.out.gain.linearRampToValueAtTime(0,t+.35);
    old.source.stop(t+.4);
    setTimeout(()=>old.out.disconnect(),600);
  } catch(e) {}
}
function chooseMusic(style) {
  music.style=style; music.on=true; saveMusic(); stopMusic(); musicAt=0;
  updateMusicButton(); startMusic(); playSound("tap");
}

/* --------------------------------------------------
   MOMENTO PREFERITO: anche più di uno
-------------------------------------------------- */
function syncTimeChips() {
  const picks=el("activityTime").value.split(",");
  document.querySelectorAll("#timeChips button").forEach(b=>{
    const on=picks.includes(b.dataset.time);
    b.classList.toggle("selected",on); b.setAttribute("aria-pressed",on);
  });
}
function toggleTime(time) {
  let picks=el("activityTime").value.split(",").filter(p=>p!=="any" && p);
  if(time==="any") picks=[];
  else picks=picks.includes(time)?picks.filter(p=>p!==time):picks.concat(time);
  el("activityTime").value=["morning","afternoon","evening"].filter(p=>picks.includes(p)).join(",")||"any";
  syncTimeChips(); playSound("tap");
}

/* --------------------------------------------------
   EVENTI CONTINUATI (più giorni di fila, per esempio un viaggio)
-------------------------------------------------- */
const EVENT_COLORS=["#bfe0e8","#c4d8f2","#e5daed","#f6c1d0","#f8cfae","#f0e3a3","#b9dcb0","#dccab5"];
const isLong=t=>!!(t.date && t.end && t.end>t.date);
const covers=(t,key)=>t.date===key || (isLong(t) && key>=t.date && key<=t.end);
const busyDay=key=>data.todos.some(t=>t.busy && !t.done && covers(t,key));
function renderEventColors() {
  const current=el("todoColor").value;
  el("todoPalette").innerHTML=PALETTE.filter(p=>EVENT_COLORS.includes(p[0])).map(([color,name])=>
    `<button type="button" class="swatch ${color===current?"selected":""}" style="background:${color}" title="${name}" aria-label="${name}"
      aria-pressed="${color===current}" onclick="el('todoColor').value='${color}';renderEventColors()">${color===current?"✓":""}</button>`).join("");
}
function syncLong() {
  const long=el("todoLong").checked;
  el("todoLongBox").hidden=!long;
  el("todoDateLabel").textContent=long?"Dal":"Data (facoltativa)";
  if(long) {
    if(!el("todoDate").value) el("todoDate").value=dateKey(new Date());
    el("todoEnd").min=el("todoDate").value;
    if(!el("todoEnd").value || el("todoEnd").value<=el("todoDate").value) el("todoEnd").value=dateKey(addDays(parseDate(el("todoDate").value),2));
  }
  syncRemind();
}
function openEvent() {
  openTodo();
  el("todoLong").checked=true; el("todoBusy").checked=true; syncLong();
  el("todoDialogTitle").textContent="Impegno continuato";
}
// le lineette continue del calendario: a ognuna la sua riga, così non si spezzano
function eventLanes() {
  const ends=[];
  return data.todos.filter(t=>isLong(t)).sort((a,b)=>a.date.localeCompare(b.date)||b.end.localeCompare(a.end)).map(t=>{
    let lane=ends.findIndex(end=>end<t.date);
    if(lane<0) lane=ends.length;
    ends[lane]=t.end;
    return {t,lane};
  });
}
function spansHTML(lanes,date) {
  const key=dateKey(date), monday=mondayOf(date), from=dateKey(monday), to=dateKey(addDays(monday,6));
  const week=lanes.filter(x=>x.t.date<=to && x.t.end>=from);
  const rows=Math.min(3,Math.max(0,...week.map(x=>x.lane+1)));
  if(!rows) return {html:"",label:false};
  let html="", label=false;
  for(let i=0;i<rows;i++) {
    const t=week.find(x=>x.lane===i && covers(x.t,key))?.t;
    if(!t) { html+=`<i class="span blank"></i>`; continue; }
    const first=key===t.date || weekIndex(date)===0 || date.getDate()===1;
    let days=1;
    if(first) {
      const last=new Date(date.getFullYear(),date.getMonth()+1,0);
      while(weekIndex(date)+days<7 && date.getDate()+days<=last.getDate() && dateKey(addDays(date,days))<=t.end) days++;
      label=true;
    }
    html+=`<i class="span ${key===t.date?"first":""} ${key===t.end?"lastDay":""} ${t.done?"doneSpan":""}" style="background:${escapeHTML(t.color||EVENT_COLORS[0])}">
      ${first?`<b style="--days:${days}" translate="no">${t.done?"✓ ":""}${escapeHTML(t.title)}</b>`:""}</i>`;
  }
  return {html:`<div class="spans">${html}</div>`,label};
}
function renderEventList() {
  const today=dateKey(new Date()), list=data.todos.filter(t=>isLong(t) && t.busy && !t.done && t.end>=today).sort(byWhen);
  el("eventList").innerHTML=list.map(t=>`<div class="listItem"><div><i class="eventDot" style="background:${escapeHTML(t.color||EVENT_COLORS[0])}"></i><b translate="no">${escapeHTML(t.title)}</b>
    <div class="small">${shortDay(t.date)} → ${shortDay(t.end)}</div></div>
    ${moreMenu("v:"+t.id,`<button class="secondary" onclick="openTodo('${t.id}')">✎ Modifica</button><button class="skipButton" onclick="deleteTodo('${t.id}')">× Elimina</button>`)}</div>`).join("");
}

/* --------------------------------------------------
   SELEZIONE MANUALE: sposti le attività nei giorni
-------------------------------------------------- */
let picked=null, chipDrag=null, chipDragEnded=0, manualMsg="";
function openManual() {
  picked=null; manualMsg=""; renderManual(); el("manualDialog").showModal(); el("manualDialog").scrollTop=0; playSound("tap");
}
function renderManual() {
  const now=new Date(), today=dateKey(now), last=dateKey(addDays(now,HORIZON-1));
  const start=mondayOf(now);
  let html=dayShort.map(d=>`<div class="weekday">${d}</div>`).join("");
  for(let d=new Date(start); dateKey(d)<=last || weekIndex(d)!==0; d=addDays(d,1)) {
    const key=dateKey(d), open=key>=today && key<=last;
    const tasks=open?shownTasks(key).filter(x=>x.status!=="skipped"):[];
    const event=data.todos.find(t=>isLong(t) && !t.done && covers(t,key));
    const month=(d.getDate()===1 || key===dateKey(start)) ? d.toLocaleDateString(locale(),{month:"short"}) : "";
    html+=`<div class="manualDay ${open?"":"off"} ${key===today?"today":""} ${picked && open && picked.day!==key?"target":""}" ${open?`data-day="${key}" tabindex="0" role="button" aria-label="${formatDate(d)}"`:""}>
      <span class="manualNumber">${d.getDate()}<small translate="no">${month}</small></span>
      <div class="fixedLines">${open?fixedFor(d).slice(0,3).map(f=>`<i style="background:${escapeHTML(f.color||"#e9e5d8")}"></i>`).join(""):""}
        ${event?`<i class="eventLine" style="background:${escapeHTML(event.color||EVENT_COLORS[0])}"></i>`:""}</div>
      ${tasks.map(x=>{
        const v=view(x), movable=(x.status||"pending")==="pending";
        return `<button class="moveChip ${movable?"":"fixedDone"} ${picked?.id===x.id?"picked":""}" data-from="${key}" data-id="${escapeHTML(x.id)}"
          aria-label="${escapeHTML(v.name)}" aria-pressed="${picked?.id===x.id}" ${movable?"":"disabled"}>${iconHTML(v,"mini")}</button>`;}).join("")}</div>`;
  }
  el("manualGrid").innerHTML=html;
  const item=picked && mergePlanAndLogs(picked.day).find(x=>x.id===picked.id);
  el("manualBar").innerHTML=(manualMsg&&!item?`<div class="manualDone" role="status">${manualMsg}</div>`:"")+(item
    ? `${iconHTML(view(item),"mini")}<div><b translate="no">${escapeHTML(view(item).name)}</b>
       <div class="small">${[formatDate(parseDate(picked.day)),item.time||"",`${item.duration||30} ${item.unit||"min"}`].filter(Boolean).join(" · ")}</div>
       <div class="small">Ora tocca il giorno in cui spostarla.</div></div><button class="secondary" onclick="picked=null;renderManual()">Annulla</button>`
    : `<div class="small">Tocca una creaturina e poi il giorno nuovo, oppure trascinala. Le linee colorate sono gli impegni.</div>`);
}
function moveTask(from,id,to) {
  const item=mergePlanAndLogs(from).find(x=>x.id===id);
  picked=null;
  if(!item || (item.status||"pending")!=="pending" || from===to) { renderManual(); return; }
  const a=activityById(item.activityId), tasks=mergePlanAndLogs(to).filter(x=>x.status!=="skipped");
  const slot=findSlot(parseDate(to),minutesOf(item),a?.time,tasks,travelOf(item),true,!!a?.flex);
  if(!slot && !confirm("Quel giorno non trovo un orario libero. La sposto comunque, senza orario?")) { renderManual(); return; }
  [data.plan,data.logs].forEach(box=>{ if(box[from]) box[from]=box[from].filter(x=>x.id!==id); });
  if(data.together?.[from]) {
    data.together[from]=data.together[from].map(g=>g.filter(r=>r!=="a:"+id)).filter(g=>g.length>1);
    if(!data.together[from].length) delete data.together[from];
  }
  (data.plan[to] ||= []).push({...item,time:slot?slot.time:"",status:"pending",moved:true,manual:true,during:undefined,travel:a?travelOf(a):travelOf(item)});
  manualMsg=`Hai spostato "${escapeHTML(view(item).name)}" a ${dayName(to)}.`;
  saveData(); renderAll(); renderManual(); playSound("save");
}
function tapManual(e) {
  if(Date.now()-chipDragEnded<400) return;
  const chip=e.target.closest(".moveChip"), day=e.target.closest(".manualDay")?.dataset.day;
  if(chip && !(picked && picked.day!==chip.dataset.from)) {
    picked=picked?.id===chip.dataset.id?null:{day:chip.dataset.from,id:chip.dataset.id}; renderManual(); playSound("tap");
  } else if(picked && day) moveTask(picked.day,picked.id,day);
}
function manualKey(e) {
  if((e.key==="Enter"||e.key===" ") && e.target.classList.contains("manualDay")) { e.preventDefault(); tapManual(e); }
}
function chipStop() {
  chipDrag?.ghost?.remove();
  document.querySelectorAll(".manualDay.dropHere").forEach(n=>n.classList.remove("dropHere"));
  chipDrag=null;
}
const manualAt=(x,y)=>document.elementFromPoint(x,y)?.closest(".manualDay[data-day]");
document.addEventListener("pointerdown",e=>{
  const chip=e.target.closest?.(".moveChip");
  if(!chip || chip.disabled || !e.isPrimary || e.button>0) return;
  chipDrag={day:chip.dataset.from,id:chip.dataset.id,x:e.clientX,y:e.clientY,html:chip.innerHTML,ghost:null};
});
document.addEventListener("pointermove",e=>{
  if(!chipDrag) return;
  if(!chipDrag.ghost) {
    if(Math.hypot(e.clientX-chipDrag.x,e.clientY-chipDrag.y)<8) return;
    const ghost=document.createElement("div"); ghost.className="chipGhost"; ghost.innerHTML=chipDrag.html;
    el("manualDialog").appendChild(ghost); chipDrag.ghost=ghost;
  }
  chipDrag.ghost.style.left=e.clientX+"px"; chipDrag.ghost.style.top=e.clientY+"px";
  document.querySelectorAll(".manualDay.dropHere").forEach(n=>n.classList.remove("dropHere"));
  manualAt(e.clientX,e.clientY)?.classList.add("dropHere");
});
document.addEventListener("pointerup",e=>{
  if(!chipDrag) return;
  if(!chipDrag.ghost) { chipStop(); return; }
  const target=manualAt(e.clientX,e.clientY), {day,id}=chipDrag;
  chipDragEnded=Date.now(); chipStop();
  if(target) moveTask(day,id,target.dataset.day);
});
document.addEventListener("pointercancel",chipStop);

/* --------------------------------------------------
   ARCHIVIA DEL TUTTO
-------------------------------------------------- */
let archiving="";
function askArchive(ref) {
  archiving=ref;
  const a=activityById(ref.slice(2));
  el("archiveName").textContent=a?.name||"";
  el("archiveDialog").showModal(); playSound("tap");
}
function confirmArchive(fully) {
  el("archiveDialog").close();
  doArchive(archiving,fully);
}
function hideCompletely(id) {
  if(!confirm("La nascondo anche da giardino, valutazioni e Raccolto? I dati restano e puoi ripristinarla.")) return;
  const a=activityById(id); if(!a) return;
  a.hidden=true; saveData(); renderAll(); playSound("pop");
}
const isHidden=id=>!!activityById(id)?.hidden || secretGroup(id);

/* --------------------------------------------------
   IL DIARIO: scegliere un giorno, ricordi che ritornano, modifiche
-------------------------------------------------- */
let diaryMonth=null, editingMemory=null, pendingCaption="";
function openDiaryAt(key) {
  goView("diary");
  const i=diaryEntries().findIndex(e=>e.key===key);
  if(i>=0) { diaryIndex=i; renderDiary(); playSound("page"); }
  el("diaryPage").scrollIntoView({behavior:"smooth",block:"center"});
}
function openDiaryDays() {
  const list=diaryEntries();
  if(!list.length) { alert("Il diario è ancora bianco: scrivi il primo ricordo"); return; }
  const d=parseDate(list[diaryIndex??list.length-1].key);
  diaryMonth=new Date(d.getFullYear(),d.getMonth(),1);
  renderDiaryDays(); el("diaryDaysDialog").showModal(); playSound("tap");
}
function renderDiaryDays() {
  const y=diaryMonth.getFullYear(), m=diaryMonth.getMonth(), list=diaryEntries();
  const written=new Set(list.map(e=>e.key)), open=list[diaryIndex]?.key;
  el("diaryMonthTitle").textContent=diaryMonth.toLocaleDateString(locale(),{month:"long",year:"numeric"});
  const month=dateKey(diaryMonth).slice(0,7);
  el("diaryMonthPrev").disabled=!list.some(e=>e.key.slice(0,7)<month);
  el("diaryMonthNext").disabled=!list.some(e=>e.key.slice(0,7)>month);
  let html=dayShort.map(d=>`<div class="weekday">${d}</div>`).join("")+"<span></span>".repeat(weekIndex(diaryMonth));
  for(let n=1;n<=new Date(y,m+1,0).getDate();n++) {
    const key=dateKey(new Date(y,m,n));
    html+=written.has(key)
      ? `<button class="written ${key===open?"selected":""}" aria-label="${formatDate(parseDate(key))}" onclick="document.getElementById('diaryDaysDialog').close();openDiaryAt('${key}')">${n}</button>`
      : `<span>${n}</span>`;
  }
  el("diaryDaysGrid").innerHTML=html;
}
function moveDiaryMonth(step) {   // salta ai mesi in cui c'è scritto qualcosa
  const month=dateKey(diaryMonth).slice(0,7), months=[...new Set(diaryEntries().map(e=>e.key.slice(0,7)))];
  const next=step<0?months.filter(x=>x<month).pop():months.find(x=>x>month);
  if(!next) return;
  diaryMonth=parseDate(next+"-01"); renderDiaryDays(); playSound("tap");
}
// due volte al mese (una per metà mese, in un giorno a sorpresa) riaffiora un ricordo
function recallNow() {
  const now=new Date(), today=dateKey(now), half=now.getDate()<=15?1:2, slot=`${today.slice(0,7)}-${half}`;
  let r=data.recall;
  let changed=false;
  if(r?.slot!==slot) {
    r=data.recall={slot,day:(half===1?1:16)+Math.floor(Math.random()*12)}; changed=true;
  }
  if(!r.shown && now.getDate()>=r.day) {
    const old=dateKey(addDays(now,-7));
    let pool=diaryEntries().filter(e=>e.text && e.key<=old);
    if(pool.length>1) pool=pool.filter(e=>e.id!==data.lastRecall);
    if(pool.length) {
      const pick=pool[Math.floor(Math.random()*pool.length)];
      Object.assign(r,{shown:today,id:pick.id}); data.lastRecall=pick.id; changed=true;
    }
  }
  if(changed) saveData();
  if(!r.shown || r.closed || today>dateKey(addDays(parseDate(r.shown),2))) return null;
  return diaryEntries().find(e=>e.id===r.id)||null;
}
function renderRecall() {
  const m=recallNow(), box=el("recallBox");
  box.hidden=!m;
  if(!m) { box.innerHTML=""; return; }
  const d=parseDate(m.key), options={day:"numeric",month:"long"};
  if(d.getFullYear()!==new Date().getFullYear()) options.year="numeric";
  box.innerHTML=`<button class="closeX" aria-label="Chiudi" onclick="data.recall.closed=true;saveData();renderRecall()">×</button>
    <b>Il giorno ${d.toLocaleDateString(locale(),options)} dicevi:</b>
    <blockquote translate="no">${escapeHTML(m.text)}</blockquote>
    <button class="secondary" onclick="openDiaryAt('${m.key}')">Rileggi quella pagina</button>`;
}
function editMemory(key,id) {
  const m=(data.memories[key]||[]).find(x=>x.id===id);
  if(!m) return;
  editingMemory={key,id};
  el("editText").value=m.text||""; el("editCaption").value=m.caption||"";
  el("editCaptionBox").hidden=!m.photo;
  el("memoryDialog").showModal(); playSound("tap");
}
function editPage() {
  const m=diaryEntries()[diaryIndex];
  if(m) editMemory(m.key,m.id);
}
function saveEdit() {
  const m=(data.memories[editingMemory.key]||[]).find(x=>x.id===editingMemory.id);
  if(!m) return;
  const text=el("editText").value.trim();
  if(!text && !m.photo) { alert("Scrivi qualcosa, oppure elimina il ricordo con la ×."); return; }
  m.text=text;
  if(m.photo) { const c=el("editCaption").value.trim(); if(c) m.caption=c; else delete m.caption; }
  saveData(); el("memoryDialog").close(); renderAll(); playSound("save");
}

/* --------------------------------------------------
   VALUTAZIONI: tieni premuto un nome e si apre il suo pannello a colonne
-------------------------------------------------- */
let chartChoice="", chartMetric="";
const SHORT_METRIC={benessere:"Benessere",energie:"Energie",tempo:"Tempo",soldi:"Soldi",stress:"Stress",soddisfazione:"Soddisf."};
function chartGroups() {
  const groups=new Map(data.activities.filter(a=>!isHidden(a.id)).map(a=>[a.id,{name:a.name,list:[]}]));
  Object.values(data.ratings).filter(r=>Object.keys(r.values||{}).length && !isHidden(r.group))
    .sort((a,b)=>a.date.localeCompare(b.date))
    .forEach(r=>{
      if(!groups.has(r.group)) groups.set(r.group,{name:r.name,list:[]});
      const g=groups.get(r.group);
      if(!activityById(r.group)) g.name=r.name;
      g.list.push(r);
    });
  return groups;
}
let renaming="";
function openRename(group) {
  renaming=group;
  const key=group.slice(2), list=Object.values(data.spontaneous).flat().filter(x=>nameKey(x.name)===key), last=list[list.length-1];
  el("renameName").value=last?.name||chartGroups().get(group)?.name||"";
  pickers.rename.selected=last?.icon||"ext03"; renderPicker("rename");
  const more=group.startsWith("e:") && !!list.length;   // categoria e tempo: solo per le attività extra salvate
  el("renameMore").hidden=!more; el("renameDelete").hidden=!more;
  el("renameCat").innerHTML=data.extraCats.map(c=>`<option value="${escapeHTML(c.id)}">${escapeHTML(c.name)}</option>`).join("");
  el("renameCat").value=catById(last?.category).id; el("renameMin").value=last?.duration||0;
  el("renameDialog").showModal(); el("renameDialog").scrollTop=0; playSound("tap");
}
function saveRename() {
  const name=el("renameName").value.trim();
  if(!name) { alert("Inserisci un nome."); return; }
  const key=renaming.slice(2), next="e:"+nameKey(name);
  const more=!el("renameMore").hidden, today=dateKey(new Date()), minutes=Math.max(0,Math.round(Number(el("renameMin").value)||0));
  Object.entries(data.spontaneous).forEach(([day,list])=>list.forEach(x=>{ if(nameKey(x.name)===key) {
    x.name=name; x.icon=pickers.rename.selected;
    if(more) { x.category=el("renameCat").value; if(day>=today && !isDone(x)) x.duration=minutes; }
  } }));
  Object.values(data.ratings).forEach(r=>{ if(r.group===renaming) { r.group=next; r.name=name; } });
  saveData(); el("renameDialog").close(); renderAll(); playSound("save");
}
function deleteExtraGroup() {
  const key=renaming.slice(2), today=dateKey(new Date());
  if(!confirm("Tolgo questa attività extra dai giorni che devono ancora arrivare? Quelle già fatte restano nelle statistiche.")) return;
  Object.keys(data.spontaneous).forEach(day=>{ if(day>=today) data.spontaneous[day]=data.spontaneous[day].filter(x=>nameKey(x.name)!==key || isDone(x)); });
  saveData(); el("renameDialog").close(); renderAll(); playSound("pop");
}
const plain=t=>String(t).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
function openChart(id) {
  if(!chartGroups().has(id)) return;
  chartChoice=id; chartMetric=""; renderActivityChart();
  el("chartDialog").showModal(); el("chartDialog").scrollTop=0; playSound("pop");
}
function pickMetric(id) { chartMetric=id; renderActivityChart(); playSound("tap"); }
function columnsHTML(items,wide) {
  return `<div class="columns ${wide?"spread":""}">${items.map(c=>`<div class="column" title="${escapeHTML(c.title)}">
    <div class="columnPlot"><b>${c.value}</b><i style="height:${c.value*.82}%;background:${c.color}"></i></div><small>${c.label}</small></div>`).join("")}</div>`;
}
function renderActivityChart() {
  const group=chartGroups().get(chartChoice), box=el("activityChart");
  if(!group) { el("chartTitle").textContent=""; box.innerHTML=""; return; }
  el("chartTitle").textContent=group.name;
  const list=group.list;
  if(!list.length) { box.innerHTML=`<p class="small">Non ci sono ancora valutazioni per questa attività. Segnala come fatta e tocca Valuta.</p>`; return; }
  const used=METRICS.filter(([id])=>list.some(r=>r.values[id]!==undefined));
  if(!used.some(m=>m[0]===chartMetric)) chartMetric=used[0][0];
  const averages=used.map(([id,label,color])=>{
    const value=Math.round(mean(list.map(r=>r.values[id]).filter(v=>v!==undefined)));
    return {value,color,label:SHORT_METRIC[id],title:`${label}: ${value}`};
  });
  box.innerHTML=`<h3>Le medie</h3><p class="small">Da 0, per niente, a 100, tantissimo.</p>${columnsHTML(averages,true)}
    <h3>Cosa dicono le statistiche</h3>${activityComments(chartChoice).map(t=>`<p class="notice">${t}</p>`).join("")}`;
}
function activityComments(id) {
  const g=chartGroups().get(id), name=escapeHTML(g.name), list=g.list, out=[];
  const avg=m=>{ const v=list.map(r=>r.values[m]).filter(v=>v!==undefined); return v.length>=2?mean(v):null; };
  const wb=avg("benessere"), stress=avg("stress"), energy=avg("energie");
  if(wb!==null && wb>=65) out.push(`In base alle statistiche, praticare «${name}» sembrerebbe farti bene: il benessere medio è ${Math.round(wb)} su 100.`);
  if(stress!==null && stress>=60) out.push(`In base alle statistiche, «${name}» sembrerebbe stressarti un po': lo stress medio è ${Math.round(stress)} su 100.`);
  if(energy!==null && wb!==null && energy>=70 && wb<=45) out.push(`Sembrerebbe che «${name}» ti richieda molte energie e ti restituisca poco.`);
  const st=insights("all").results.find(x=>x.id===id);
  if(st && st.mood!==null && st.moodOut!==null) {
    if(st.mood>=st.moodOut+.3) out.push(`Sembrerebbe che nei giorni in cui fai «${name}» il tuo umore sia più alto del solito.`);
    else if(st.mood<=st.moodOut-.3) out.push(`Sembrerebbe che nei giorni in cui fai «${name}» il tuo umore sia più basso del solito.`);
  }
  if(!String(id).startsWith("e:")) {
    const today=dateKey(new Date()), from=dateKey(addDays(new Date(),-56));
    const items=allItems().filter(x=>x.activityId===id && !x.replaced && x.date>=from && x.date<=today && (x.date<today || x.status!=="pending"));
    const done=items.filter(x=>x.status==="done").length;
    if(items.length>=4) {
      const rate=done/items.length;
      out.push(rate>=.8?`Sei molto costante con «${name}»: ne hai fatte ${done} su ${items.length} nelle ultime settimane.`
        :rate<=.4?`Ti capita spesso di saltare «${name}»: ne hai fatte ${done} su ${items.length}. Forse conviene spostarla in un momento più comodo o alleggerirla.`
        :`Con «${name}» vai a corrente alternata: ne hai fatte ${done} su ${items.length}. Va benissimo, ogni passetto conta.`);
    }
  }
  return out.length?out:[`Servono ancora qualche valutazione e qualche giornata per dirti qualcosa su «${name}».`];
}
let namePress=null;
function cancelNamePress() { if(namePress) { clearTimeout(namePress.timer); namePress.node.classList.remove("pressing"); namePress=null; } }
document.addEventListener("pointerdown",e=>{
  cancelNamePress();
  const node=e.target.closest?.(".holdName");
  if(!node || !e.isPrimary || e.button>0) return;
  node.classList.add("pressing");
  namePress={node,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
    const id=node.dataset.group; cancelNamePress(); swallowUntil=Infinity; openChart(id);
  },600)};
});
document.addEventListener("pointermove",e=>{ if(namePress && Math.hypot(e.clientX-namePress.x,e.clientY-namePress.y)>12) cancelNamePress(); });
["pointerup","pointercancel"].forEach(type=>document.addEventListener(type,()=>{
  cancelNamePress();
}));
document.addEventListener("scroll",cancelNamePress,true);
document.addEventListener("click",e=>{   // dalla tastiera basta Invio
  const node=e.target.closest?.(".holdName");
  if(node && e.detail===0) openChart(node.dataset.group);
});
document.addEventListener("keydown",e=>{
  if((e.key==="Enter"||e.key===" ") && e.target.matches?.(".barName.holdName")) { e.preventDefault(); openChart(e.target.dataset.group); }
});

/* --------------------------------------------------
   ATTIVITÀ RISERVATE: quando sono nascoste non compaiono da nessuna parte,
   ma il loro tempo resta occupato nel programma
-------------------------------------------------- */
const secret=x=>!!data.veil && !!(x?.private || (x?.activityId && activityById(x.activityId)?.private));
const secretActivity=a=>!!data.veil && !!a?.private;
const shownTasks=key=>mergePlanAndLogs(key).filter(x=>!secret(x));
const shownExtras=key=>extrasOn(key).filter(x=>!secret(x));
function secretGroup(id) {
  if(!data.veil) return false;
  if(String(id).startsWith("e:")) return Object.values(data.spontaneous).flat().some(s=>s.private && "e:"+nameKey(s.name)===id);
  return !!activityById(id)?.private || Object.values(data.logs).flat().some(x=>x.activityId===id && x.private);
}
function setVeil(on) {
  data.veil=on; saveData(); closeActivityForm(); renderAll(); updateVeilButtons(); playSound("tap");
}
function updateVeilButtons() {
  document.querySelectorAll("#veilButtons button").forEach(b=>{
    const on=(b.dataset.veil==="1")===!!data.veil;
    b.classList.toggle("selected",on); b.setAttribute("aria-pressed",on);
  });
}
function togglePrivate(id) {
  const a=activityById(id); if(!a) return;
  if(a.private) { delete a.private; saveData(); renderAll(); playSound("pop"); return; }
  if(!confirm("La nascondo? Resterà nel programma ma non si vedrà da nessuna parte. Per rivederla: Impostazioni, poi Attività riservate.")) return;
  a.private=true; setVeil(true);
}

/* --------------------------------------------------
   I TRE PUNTINI: le azioni stanno in una tendina
-------------------------------------------------- */
const openMenus=new Set();
function moreMenu(id,buttons) {
  return `<details class="more" data-menu="${escapeHTML(id)}" ${openMenus.has(id)?"open":""}>
    <summary aria-label="Altre azioni"><span aria-hidden="true">⋮</span></summary><div class="moreList">${buttons}</div></details>`;
}
document.addEventListener("toggle",e=>{
  const menu=e.target;
  if(!menu.matches?.("details.more")) return;
  if(!menu.open) { openMenus.delete(menu.dataset.menu); return; }
  openMenus.add(menu.dataset.menu);
  document.querySelectorAll("details.more[open]").forEach(d=>{ if(d!==menu) d.open=false; });
},true);
document.addEventListener("click",e=>{   // toccando fuori, o scegliendo una voce, la tendina si chiude
  const inside=e.target.closest?.("details.more");
  const chose=e.target.closest?.(".moreList button");
  document.querySelectorAll("details.more[open]").forEach(d=>{
    if(d!==inside || chose) { openMenus.delete(d.dataset.menu); d.open=false; }
  });
},true);

/* --------------------------------------------------
   IL TEMPO DI VIAGGIO PUÒ SERVIRE A UN'ATTIVITÀ
-------------------------------------------------- */
const ACTIVITY_CATEGORIES=()=>[...el("activityCategory").options].map(o=>o.value);
const travelState={};
const useValues=use=>use?.values || (use?.value?[use.value]:[]);
function setTravelUse(prefix,use) {
  travelState[prefix]=use?{on:true,type:use.type,values:[...useValues(use)]}:{on:false,type:"cat",values:[]};
  renderTravelUse(prefix);
}
function renderTravelUse(prefix) {
  const s=travelState[prefix], box=el(prefix+"TravelUse");
  const chip=(on,label,run)=>`<button type="button" class="${on?"selected":""}" aria-pressed="${on}" onclick="${run}">${label}</button>`;
  let html=`<p class="travelQuestion">Questo tempo può essere impiegato in qualche attività?</p>
    <div class="timeChips">${chip(s.on,"Sì",`changeTravelUse('${prefix}',{on:true})`)}${chip(!s.on,"No",`changeTravelUse('${prefix}',{on:false})`)}</div>`;
  if(s.on) {
    const own=prefix==="activity"?editingId:null;
    const options=s.type==="cat"
      ? ACTIVITY_CATEGORIES().map(c=>[c,c,""])
      : data.activities.filter(a=>!a.archived && a.id!==own && !secretActivity(a)).map(a=>[a.id,a.name,'translate="no"']);
    const chosen=options.filter(([v])=>s.values.includes(v));
    html+=`<div class="timeChips">${chip(s.type==="cat","Categoria di attività",`changeTravelUse('${prefix}',{type:'cat',values:[]})`)}
        ${chip(s.type==="act","Attività specifica",`changeTravelUse('${prefix}',{type:'act',values:[]})`)}</div>
      <div class="timeChips">${chosen.map(([v,label,extra])=>`<button type="button" class="selected" aria-label="Togli" onclick="dropTravelValue('${prefix}','${escapeHTML(v)}')"><span ${extra}>${escapeHTML(label)}</span> ×</button>`).join("")}</div>
      <select aria-label="Quale?" onchange="addTravelValue('${prefix}',this.value)">
        <option value="">${chosen.length?"＋ Aggiungine un'altra…":s.type==="cat"?"Seleziona la categoria…":"Seleziona l'attività…"}</option>
        ${options.filter(([v])=>!s.values.includes(v)).map(([v,label,extra])=>`<option value="${escapeHTML(v)}" ${extra}>${escapeHTML(label)}</option>`).join("")}</select>
      <p class="small">Se ci sta tutta nel viaggio, la programmo lì e il tempo si conta una volta sola.</p>`;
  }
  box.innerHTML=html;
}
function changeTravelUse(prefix,change) { Object.assign(travelState[prefix],change); renderTravelUse(prefix); playSound("tap"); }
function addTravelValue(prefix,value) { if(value) changeTravelUse(prefix,{values:[...travelState[prefix].values,value]}); }
function dropTravelValue(prefix,value) { changeTravelUse(prefix,{values:travelState[prefix].values.filter(v=>v!==value)}); }
function getTravelUse(prefix) {
  const s=travelState[prefix];
  return getTravel(prefix)>0 && s?.on && s.values.length ? {type:s.type,values:[...s.values]} : null;
}
const fitsTravel=(use,a)=>!!a && useValues(use).includes(use.type==="act" ? a.id : a.category);
// quali attività del giorno stanno dentro un viaggio (e in quale), più i viaggi ancora liberi
function travelPlan(key,items) {
  const hosts=items.filter(i=>i.travel>0 && i.use && !i.during).map(i=>({...i,left:i.travel}));
  const inside=new Map();
  items.filter(i=>i.during).forEach(i=>{
    const host=hosts.find(h=>h.ref===i.during && h.left>=i.min && fitsTravel(h.use,activityById(i.activityId)));
    if(host) { host.left-=i.min; inside.set(i.ref,host); }
  });
  return {hosts,inside};
}
function travelWindow(date,a,tasks) {   // un viaggio libero in cui questa attività ci sta tutta
  const key=dateKey(date);
  const host=travelPlan(key,dayItems(key,tasks)).hosts.find(h=>fitsTravel(h.use,a) && h.left>=minutesOf(a) && h.activityId!==a.id);
  if(!host) return null;
  return {ref:host.ref,time:host.start===null?"":toTime(Math.max(0,host.start-Math.ceil(host.travel/2)+(host.travel-host.left)))};
}
function duringLabel(key,item) {
  if(!item.during) return "";
  const host=travelPlan(key,dayItems(key)).inside.get("a:"+item.id);
  if(!host) return "";
  return data.veil && host.hidden ? "Durante il viaggio" : `Durante il viaggio: ${host.name}`;
}

/* --------------------------------------------------
   ANTICIPO SOLO IN PARTE: il resto rimane in programma
-------------------------------------------------- */
let partial=null;
function askDone(from,id) {
  const item=mergePlanAndLogs(from).find(x=>x.id===id);
  if(!item) return;
  const total=minutesOf(item);
  partial={from,id,total};
  el("partialName").textContent=view(item).name;
  el("partialPlanned").textContent=`In programma: ${hours(total)}`;
  const asHours=total>=60 && total%30===0;
  el("partialUnit").value=asHours?"h":"min";
  el("partialAmount").value=asHours?total/60:total;
  updatePartial();
  el("partialDialog").showModal(); playSound("tap");
}
const partialMinutes=()=>Math.round((Number(String(el("partialAmount").value).replace(",","."))||0)*(el("partialUnit").value==="h"?60:1));
function updatePartial() {
  const done=partialMinutes(), rest=partial.total-done;
  el("partialRest").textContent=done<=0?"":rest>0?`Restano da fare: ${hours(rest)}`:"L'hai fatta tutta!";
}
function savePartial() {
  const minutes=partialMinutes();
  if(minutes<=0) { alert("Scrivi per quanto tempo l'hai fatta."); return; }
  el("partialDialog").close();
  anticipate(partial.from,partial.id,true,minutes);
}

/* --------------------------------------------------
   MODIFICARE INSIEME TUTTI GLI ORARI DI UN IMPEGNO
-------------------------------------------------- */
let groupEditing=null;
const groupRows=key=>data.fixed.filter(f=>!f.archived && nameKey(f.name)===key);
const chosenRows=()=>{ const ids=new Set([...el("groupEditRows").querySelectorAll("input:checked")].map(c=>c.value)); return groupRows(groupEditing.key).filter(f=>ids.has(f.id)); };
const common=(rows,get)=>rows.every(r=>JSON.stringify(get(r))===JSON.stringify(get(rows[0]))) ? get(rows[0]) : undefined;
function openGroupEdit(key) {
  const rows=groupRows(key);
  if(!rows.length) return;
  const start=common(rows,f=>f.start), end=common(rows,f=>f.end), color=common(rows,f=>f.color||"#e9e5d8");
  const travel=common(rows,travelOf), use=common(rows,f=>f.travelUse||null);
  groupEditing={key,start,end,color,travel,use,newColor:color||""};
  el("groupEditName").value=rows[0].name;
  el("groupEditCount").textContent=`Orari che modifichi insieme: ${rows.length}. I campi diversi tra loro restano come sono, se li lasci vuoti.`;
  el("groupEditStart").value=start||""; el("groupEditEnd").value=end||"";
  ["Start","End"].forEach((n,i)=>el("groupEdit"+n+"Note").hidden=!!(i?end:start));
  el("groupEditTravel").value=travel===undefined?"":travel||0;
  el("groupEditTravel").placeholder=travel===undefined?"Diversi: lascia vuoto":"0";
  el("groupEditKeepUse").hidden=use!==undefined; el("groupEditKeep").checked=use===undefined;
  setTravelUse("groupEdit",use||null); syncGroupUse();
  el("groupEditNoteText").value=data.fixedNotes[key]||"";
  el("groupEditRows").innerHTML=[...rows].sort((a,b)=>(a.day-b.day)||a.start.localeCompare(b.start)).map(f=>
    `<label class="checkLine"><input type="checkbox" value="${escapeHTML(f.id)}" checked> <span>${dayLong[f.day]}</span> <small>${f.start} – ${f.end}</small></label>`).join("");
  renderGroupPalette();
  el("groupDialog").showModal(); el("groupDialog").scrollTop=0; playSound("tap");
}
function syncGroupUse() { el("groupEditTravelUse").hidden=el("groupEditKeep").checked; }
function renderGroupPalette() {
  el("groupEditPalette").innerHTML=PALETTE.map(([color,name])=>
    `<button type="button" class="swatch ${color===groupEditing.newColor?"selected":""}" style="background:${color}" title="${name}" aria-label="${name}"
      aria-pressed="${color===groupEditing.newColor}" onclick="groupEditing.newColor='${color}';renderGroupPalette()">${color===groupEditing.newColor?"✓":""}</button>`).join("");
}
function saveGroupEdit() {
  const {key}=groupEditing, rows=chosenRows();
  const name=el("groupEditName").value.trim(), start=el("groupEditStart").value, end=el("groupEditEnd").value;
  const travelText_=el("groupEditTravel").value.trim();
  if(!name) { alert("Inserisci il nome dell'impegno."); return; }
  if(!rows.length) { alert("Scegli almeno un orario da modificare."); return; }
  if(rows.some(f=>(end||f.end)<=(start||f.start))) { alert("L'orario di fine deve essere dopo l'inizio."); return; }
  const minutes=travelText_!==""?Math.max(0,Math.round(Number(travelText_)||0)):null;
  if(!el("groupEditKeep").checked && travelState.groupEdit.on && travelState.groupEdit.values.length && !rows.some(f=>(minutes!==null?minutes:travelOf(f))>0)) {
    alert("Per usare il tempo di viaggio scrivi quanti minuti di viaggio ci sono."); return;
  }
  rememberHistory();
  const keep=el("groupEditKeep").checked, s=travelState.groupEdit;
  rows.forEach(f=>{
    if(start) f.start=start;
    if(end) f.end=end;
    if(groupEditing.newColor) f.color=groupEditing.newColor;
    if(travelText_!=="") f.travel=Math.max(0,Math.round(Number(travelText_)||0));
    if(!keep) { if(s.on && s.values.length && travelOf(f)>0) f.travelUse={type:s.type,values:[...s.values]}; else delete f.travelUse; }
  });
  const note=el("groupEditNoteText").value.trim();
  if(note) data.fixedNotes[key]=note; else delete data.fixedNotes[key];
  if(name!==groupName(key)) applyRename(key,name);
  // i nuovi orari valgono anche dove avevo cambiato un singolo giorno
  const today=dateKey(new Date());
  if(start||end) Object.keys(data.fixedTimes).filter(k=>k>=today).forEach(k=>rows.forEach(f=>delete data.fixedTimes[k][f.id]));
  el("groupDialog").close(); closeFixedForm(); playSound("save"); fixedChanged();
  showChatter(say(`Orari aggiornati: ${rows.length}.`));
}

/* --------------------------------------------------
   LE CARTELLE DI "QUANDO VUOI"
-------------------------------------------------- */
const openFolders=new Set();
const folderById=id=>data.todoFolders.find(f=>f.id===id);
function newFolder() {
  const name=(prompt("Come si chiama la nuova cartella?")||"").trim();
  if(!name) return;
  const folder={id:uid(),name};
  data.todoFolders.push(folder); openFolders.add(folder.id); saveData(); renderAll(); playSound("save");
}
function renameFolder(id) {
  const folder=folderById(id); if(!folder) return;
  const name=(prompt("Nuovo nome della cartella:",folder.name)||"").trim();
  if(!name) return;
  folder.name=name; saveData(); renderAll(); playSound("save");
}
function deleteFolder(id) {
  if(!confirm("Elimino la cartella? Le cose che contiene restano, fuori dalla cartella.")) return;
  data.todos.forEach(t=>{ if(t.folder===id) delete t.folder; });
  data.todoFolders=data.todoFolders.filter(f=>f.id!==id); saveData(); renderAll(); playSound("bin");
}
function addInFolder(id) { openTodo(); el("todoFolder").value=id; }
function fillFolderSelect(selected) {
  el("todoFolder").innerHTML=`<option value="">Nessuna cartella</option>`
    +data.todoFolders.map(f=>`<option value="${escapeHTML(f.id)}" translate="no">${escapeHTML(f.name)}</option>`).join("");
  el("todoFolder").value=folderById(selected)?selected:"";
}
function freeHTML(free) {
  const folders=data.todoFolders.map(f=>{
    const list=free.filter(t=>t.folder===f.id);
    return `<div class="todoFolder" data-drop="${escapeHTML(f.id)}"><details data-folder="${escapeHTML(f.id)}" ${openFolders.has(f.id)?"open":""}
        ontoggle="this.open?openFolders.add(this.dataset.folder):openFolders.delete(this.dataset.folder)">
      <summary><b translate="no">${escapeHTML(f.name)}</b> <span class="small">${list.length}</span></summary>
      ${list.map(todoHTML).join("")||`<p class="small">La cartella è vuota.</p>`}
      <button class="secondary wide" onclick="addInFolder('${f.id}')">＋ Aggiungi qui</button></details>
      ${moreMenu("folder:"+f.id,`<button class="secondary" onclick="renameFolder('${f.id}')">Rinomina</button>
        <button class="skipButton" onclick="deleteFolder('${f.id}')">× Elimina cartella</button>`)}</div>`;
  }).join("");
  const loose=free.filter(t=>!folderById(t.folder));
  return `<h3 class="todoGroup">Quando vuoi</h3>${folders}
    <div class="looseZone" data-drop="">${data.todoFolders.length?`<p class="small looseHint">Fuori dalle cartelle: trascina qui per toglierla.</p>`:""}${loose.map(todoHTML).join("")}</div>
    ${data.todoFolders.length && free.length?`<p class="small">Tieni premuto ⠿ e trascina dentro o fuori da una cartella.</p>`:""}
    <button class="secondary wide" onclick="newFolder()">📁 Nuova cartella</button>`;
}

/* --------------------------------------------------
   IL TUO RITMO: sveglia, riposo e fasce da tenere per te
-------------------------------------------------- */
function applyRoutine() {
  const r=data.routine;
  DAY_START=r?toMin(r.wake):7*60;
  DAY_END=r?(toMin(r.sleep)>toMin(r.wake)?toMin(r.sleep):24*60):22*60;
}
const quietSlots=()=>(data.routine?.quiet||[]).filter(q=>q.from && q.to && q.to>q.from);
// le ore a disposizione di un giorno: quelle da sveglia, meno le fasce che tieni per te
function availableOn(key) {
  if(!data.routine) return AVAILABLE;
  const busy=fixedFor(parseDate(key)).map(f=>[toMin(f.start),toMin(f.end)]);
  let reserved=0;
  const taken=new Set();
  quietSlots().forEach(q=>{
    for(let m=Math.max(DAY_START,toMin(q.from));m<Math.min(DAY_END,toMin(q.to));m++)
      if(!busy.some(([a,b])=>m>=a && m<b)) taken.add(m);
  });
  reserved=taken.size;
  return Math.max(60,DAY_END-DAY_START-reserved);
}
let routineDraft=null;
function openRoutine() {
  const r=data.routine||{wake:"07:00",sleep:"22:00",quiet:[]};
  routineDraft=(r.quiet||[]).map(q=>({...q}));
  el("routineWake").value=r.wake; el("routineSleep").value=r.sleep;
  renderQuiet();
}
function renderQuiet() {
  el("quietList").innerHTML=routineDraft.map((q,i)=>`<div class="quietRow">
      <label>Dalle<input type="time" value="${q.from}" onchange="routineDraft[${i}].from=this.value"></label>
      <label>Alle<input type="time" value="${q.to}" onchange="routineDraft[${i}].to=this.value"></label>
      <button class="danger" aria-label="Elimina" onclick="routineDraft.splice(${i},1);renderQuiet()">×</button></div>`).join("");
}
function addQuiet() { routineDraft.push({from:"13:00",to:"14:00"}); renderQuiet(); playSound("tap"); }
function saveRoutine() {
  const wake=el("routineWake").value, sleep=el("routineSleep").value;
  if(!wake || !sleep) { alert("Scrivi a che ora ti svegli e a che ora vai a dormire."); return; }
  const end=toMin(sleep)>toMin(wake)?toMin(sleep):24*60;
  if(end-toMin(wake)<120) { alert("Tra sveglia e riposo servono almeno due ore."); return; }
  if(routineDraft.some(q=>!q.from || !q.to || q.to<=q.from)) { alert("In ogni fascia l'orario di fine deve essere dopo l'inizio."); return; }
  data.routine={wake,sleep,quiet:routineDraft.map(q=>({...q}))};
  applyRoutine(); saveData(); showPlanMessage(buildPlan(true)); renderAll(); playSound("save");
  alert(toMin(sleep)<=toMin(wake) && sleep!=="00:00"
    ? "Ritmo salvato 🌙 Per ora il programma si ferma a mezzanotte. Ho ricalcolato da domani."
    : "Ritmo salvato 🌙 Ho ricalcolato il programma da domani.");
}

/* --------------------------------------------------
   LE SPUNTE: una sola. Se il giorno finisce senza, è "non fatto"
-------------------------------------------------- */
const isOverdue=(key,item)=>(item.status||"pending")==="pending" && key<dateKey(new Date()) && !!data.missSince && key>=data.missSince;
const extraMissed=(key,x)=>!!x.missed || (!isDone(x) && !!data.missSince && key>=data.missSince && key<dateKey(new Date()));
const tick=(on,run,label="Fatto")=>`<button class="check done ${on?"on":""}" aria-pressed="${on}" onclick="${run}"><i>${on?"✓":""}</i>${label}</button>`;
const timeSlotMark="<!--orario-->";

/* --------------------------------------------------
   GESTIONE ORARIO di una singola occasione
-------------------------------------------------- */
let timeTarget=null;
function openTime(key,ref) {
  const items=dayItems(key), me=items.find(i=>i.ref===ref);
  if(!me) return;
  timeTarget={key,ref};
  el("timeName").textContent=me.name;
  el("timeWhen").textContent=formatDate(parseDate(key));
  el("timeValue").value=me.start===null || me.start===undefined ? "" : toTime(me.start);
  const isFixed=ref[0]==="f", fid=ref.split(":")[1];
  el("timeSkipBox").hidden=!isFixed;
  if(isFixed) { const sk=fixedSkipped(key,fid); el("timeSkip").textContent=sk?"Rimetti in programma":"Salta questo impegno";
    el("timeSkip").onclick=()=>{ el("timeDialog").close(); skipFixed(key,fid,!sk); }; }
  el("timeEndBox").hidden=ref[0]!=="f"; el("timeEnd").value=ref[0]==="f" && me.start!==null ? toTime(me.start+me.min) : "";
  const mine=groupsOn(key,items).find(g=>g.includes(ref))||[ref];
  const others=items.filter(i=>!mine.includes(i.ref) && !i.hidden);
  el("timeOverlap").innerHTML=others.map(i=>
    `<button class="secondary wide"><span translate="no">${escapeHTML(i.name)}</span>${i.start===null?"":` · ${toTime(i.start)}`}${i.min?` · ${hours(i.min)}`:""}</button>`).join("")
    || `<p class="small">Non c'è nient'altro da unire in questo giorno.</p>`;
  el("timeOverlap").querySelectorAll("button").forEach((b,n)=>b.onclick=()=>{ el("timeDialog").close(); joinTogether(key,ref,others[n].ref); });
  el("timeDialog").showModal(); el("timeDialog").scrollTop=0; playSound("tap");
}
function saveTime() {
  const value=el("timeValue").value;
  if(!value) { alert("Scegli un orario."); return; }
  const end=timeTarget.ref[0]==="f" && el("timeEnd").value ? toMin(el("timeEnd").value) : null;
  if(end!==null && end<=toMin(value)) { alert("L'orario di fine deve essere dopo l'inizio."); return; }
  if(setTime(timeTarget.key,timeTarget.ref,toMin(value),end)) el("timeDialog").close();
}
function setTime(key,ref,start,end=null) {
  const me=dayItems(key).find(i=>i.ref===ref);
  if(!me) return false;
  if(end!==null) me.min=end-start;
  if(start<0 || start+(me.min||0)>24*60) { alert("A quell'ora non ci sta nella giornata."); return false; }
  const id=ref.slice(2), time=toTime(start);
  if(ref[0]==="f") {
    ((data.fixedTimes[key] ||= {}))[id]={start:time,end:toTime(Math.min(start+me.min,24*60-1))};
  } else if(ref[0]==="e") {
    const x=extrasOn(key).find(s=>s.id===id); if(x) x.time=time;
  } else {
    [data.plan[key],data.logs[key]].forEach(list=>(list||[]).filter(t=>t.id===id).forEach(t=>{
      const a=activityById(t.activityId);
      if(t.during) { delete t.during; t.travel=a?travelOf(a):0; }
      Object.assign(t,{time,moved:true,manual:true});
    }));
  }
  // cambiando orario non si fa più insieme alle altre
  if(data.together[key]) {
    data.together[key]=data.together[key].map(g=>g.filter(r=>r!==ref)).filter(g=>g.length>1);
    if(!data.together[key].length) delete data.together[key];
  }
  togetherChanged(key); playSound("done");
  const now=dayItems(key), mine=now.find(i=>i.ref===ref);
  const clash=now.filter(i=>i.ref!==ref && !i.hidden && i.start!==null && mine && i.start<mine.start+mine.min && i.start+i.min>mine.start);
  if(clash.length) showChatter(say(`Attenzione: ora si sovrappone a "${clash[0].name}".`));
  return true;
}
// dove andrebbe a finire se la lasci prima o dopo un'altra cosa
function timeBeside(key,ref,targetRef,side) {
  const items=dayItems(key), me=items.find(i=>i.ref===ref);
  const group=groupsOn(key,items).find(g=>g.includes(targetRef))||[targetRef];
  const list=items.filter(i=>group.includes(i.ref) && i.ref!==ref && i.start!==null);
  if(!me || !list.length || !me.min) return null;
  const half=i=>Math.ceil((i.travel||0)/2);
  const value=side==="before"
    ? Math.min(...list.map(i=>i.start-half(i)))-15-half(me)-me.min
    : Math.max(...list.map(i=>i.start+i.min+half(i)))+15+half(me);
  return Math.round(value/5)*5;
}

/* --------------------------------------------------
   IL GRAFICO DELLA GIORNATA: colonne in 3D, l'altezza è il tempo occupato
-------------------------------------------------- */
let dayPick=-1;
function dayBlocks(key) {
  const tasks=shownTasks(key).filter(x=>x.status!=="skipped"), extras=activeExtras(key).filter(x=>!secret(x));
  const all=dayItems(key), shared=sharedOn(key,all), visible=new Set(tasks.map(t=>"a:"+t.id).concat(extras.map(x=>"e:"+x.id)).concat(showRest(key)?["r:"+key]:[]));
  return all.filter(i=>i.ref[0]==="f" ? !fixedSkipped(key,i.ref.slice(2)) : visible.has(i.ref)).map(i=>{
    const type=i.ref[0]==="f"?"loadFixed":i.ref[0]==="a"||i.ref[0]==="r"?"loadActs":"loadExtra";
    const min=shared.noTime.has(i.ref)?0:i.min, way=shared.noTravel.has(i.ref)?0:i.travel;
    const hard=activityById(i.activityId)?.intensity==="high";
    return {name:i.name,type,min,way,total:min+way,start:i.start,hard};
  }).filter(b=>b.total>0).sort((a,b)=>(a.start??9999)-(b.start??9999));
}
const BLOCK_COLORS={loadFixed:"#285c3e",loadActs:"#5c9270",loadExtra:"#a9c99a",loadTravel:"#c9a15f"};
function shade(hex,k) {
  const n=parseInt(hex.slice(1),16);
  return "#"+[16,8,0].map(s=>Math.max(0,Math.min(255,Math.round(((n>>s)&255)*k))).toString(16).padStart(2,"0")).join("");
}
function sleepLeftText() {
  const r=data.routine, n=new Date(), now=n.getHours()*60+n.getMinutes();
  const wake=r?toMin(r.wake):7*60, bed=r?toMin(r.sleep):22*60+30;
  let left=bed-now;
  if(bed<=wake) left=now<=bed?bed-now:bed+1440-now;   // si va a dormire dopo mezzanotte
  else if(now<wake) return "È ancora notte: riposa pure";
  if(left<=0) return "È ora di riposare";
  const r5=Math.round(left/5)*5;
  if(r5<=0) return "Manca pochissimo a quando vai a dormire";
  return "Mancano circa "+hours(r5)+" prima di andare a dormire";
}
const sleepLeftHTML=()=>`<p class="small sleepLeft" id="sleepLeft">${sleepLeftText()}</p>`;
setInterval(()=>{ const n=document.getElementById("sleepLeft"); if(n) n.textContent=sleepLeftText(); },30000);
function renderDayChart() {
  const key=dateKey(new Date()), blocks=dayBlocks(key), box=el("dayChart");
  if(!blocks.length) { box.innerHTML=`<p class="small">Oggi il grafico è tutto libero.</p>`+sleepLeftHTML(); return; }
  const avail=Math.max(60,availableOn(key)), parts=[];
  blocks.forEach((b,n)=>{
    if(b.min>0) parts.push({n,min:b.min,color:shade(BLOCK_COLORS[b.type],n%2?.9:1.07)});
    if(b.way>0) parts.push({n,min:b.way,color:BLOCK_COLORS.loadTravel});
  });
  const used=parts.reduce((t,p)=>t+p.min,0), whole=Math.max(avail,used), over=used>avail;
  const cx=150, cy=146, R=128, r=76, pt=(rad,a)=>[cx+rad*Math.cos(a),cy-rad*Math.sin(a)];
  const slice=(from,to,out,color,extra="")=>{
    const [x1,y1]=pt(out,from), [x2,y2]=pt(out,to), [x3,y3]=pt(r,to), [x4,y4]=pt(r,from);
    return `<path d="M${x1} ${y1} A${out} ${out} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${r} ${r} 0 0 0 ${x4} ${y4}Z" fill="${color}" stroke="#fff" stroke-width="1.5" ${extra}/>`;
  };
  let angle=Math.PI, svg="";
  parts.forEach(p=>{
    const next=angle-p.min/whole*Math.PI, on=dayPick===p.n;
    svg+=`<g class="slice ${on?"picked":""}" onclick="pickBlock(${p.n})">${slice(angle,next,on?R+7:R,p.color)}</g>`;
    angle=next;
  });
  if(!over && angle>0.001) svg+=slice(angle,0,R,"#e9eee4");
  const pct=Math.round(used/avail*100);
  svg+=`<text x="${cx}" y="${cy-22}" text-anchor="middle" class="halfPct ${over?"over":""}">${pct}%</text><text x="${cx}" y="${cy-2}" text-anchor="middle" class="halfSub" translate="no">${hours(used)}</text>`;
  const share=v=>Math.round(v/avail*100);
  box.innerHTML=`<div class="halfPie"><svg viewBox="0 0 300 168" role="img" aria-label="Quanto è pieno il giorno">${svg}</svg></div>
    ${sleepLeftHTML()}
    <ol class="chartList">${blocks.map((b,n)=>`<li class="${dayPick===n?"picked":""}" onclick="pickBlock(${n})"><i style="background:${BLOCK_COLORS[b.type]}">${n+1}</i>
      <span><span translate="no">${escapeHTML(b.name)}</span>${b.hard?` <small>· impegnativa</small>`:""}</span>
      <b>${hours(b.total)} · ${share(b.total)}%</b></li>`).join("")}</ol>
    <div class="chartKey">${[["loadFixed","Impegni"],["loadActs","Attività"],["loadExtra","Extra"],["loadTravel","Viaggio"]].map(([c,t])=>`<span><i style="background:${BLOCK_COLORS[c]}"></i>${t}</span>`).join("")}<span><i style="background:#e9eee4"></i>Tempo libero</span></div>
    <p class="small">${over?"Oggi hai segnato più cose del tempo che hai a disposizione: magari rallenta un po'.":"L'arco intero è il tempo che hai a disposizione oggi; la parte colorata è quella già occupata."}</p>`;
}
function pickBlock(n) { dayPick=dayPick===n?-1:n; renderDayChart(); }

/* --------------------------------------------------
   TROVARE POSTO A TUTTO: le soluzioni quando qualcosa non ci sta
-------------------------------------------------- */
let unplaced=[], solveSkipped=new Set(), solveJob=null, solveDay="";
const jobId=j=>j.a.id+"|"+j.c.key;
const pendingSolutions=()=>unplaced.filter(j=>!solveSkipped.has(jobId(j)) && !secretActivity(j.a));
function startSolving() { solveSkipped=new Set(); nextSolution(); }
function nextSolution() {
  solveJob=pendingSolutions()[0]||null;
  if(!solveJob) {
    if(el("solveDialog").open) { el("solveDialog").close(); showChatter(say("Fatto! Ho guardato tutto quello che non ci stava.")); }
    return;
  }
  solveDay=""; renderSolve("");
  if(!el("solveDialog").open) el("solveDialog").showModal();
  el("solveDialog").scrollTop=0;
}
function solveDays() {
  const today=dateKey(new Date()), {a,c}=solveJob, list=[];
  for(let d=addDays(parseDate(today),1), n=0; n<HORIZON-1 && dateKey(d)<=c.endKey; d=addDays(d,1), n++) {
    const k=dateKey(d);
    if(k>=c.key && isActiveOn(a,k)) list.push(k);
  }
  return list;
}
const tasksOf=key=>mergePlanAndLogs(key).filter(x=>x.status!=="skipped");
function freeSpot() {   // un orario libero, anche se la giornata supera il limite
  const {a}=solveJob;
  return solveDays().map(k=>{
    const tasks=tasksOf(k), slot=findSlot(parseDate(k),minutesOf(a),a.time,tasks,travelOf(a),false,!!a.flex);
    return slot && {k,time:slot.time,score:dayWeight(parseDate(k),tasks).score+(slot.preferred?0:300)};
  }).filter(Boolean).sort((x,y)=>x.score-y.score)[0];
}
function overlapChoices() {
  const {a}=solveJob, need=minutesOf(a), out=[];
  solveDays().forEach(k=>dayItems(k).filter(i=>!i.hidden && i.start!==null && i.min>0 && i.activityId!==a.id)
    .forEach(i=>out.push({k,host:i,gain:Math.min(need,i.min)})));
  return out.sort((x,y)=>(y.gain-x.gain) || x.k.localeCompare(y.k)).slice(0,24);
}
const dayName=k=>parseDate(k).toLocaleDateString(locale(),{weekday:"long",day:"numeric",month:"long"});
function renderSolve(mode) {
  const {a,c}=solveJob, box=el("solveBody");
  el("solveName").textContent=a.name;
  el("solveWhy").textContent=`Non ho trovato posto per una volta (${hours(minutesOf(a))}) entro il ${shortDay(c.endKey)}. Restano da sistemare: ${pendingSolutions().length}.`;
  const back=`<button class="secondary wide" onclick="renderSolve('')">← Altre soluzioni</button>
    <button class="secondary wide" onclick="skipSolution()">Lascia così per ora</button>`;
  if(!solveDays().length) { box.innerHTML=`<p class="small">In questo periodo non ci sono più giorni disponibili.</p><button class="secondary wide" onclick="skipSolution()">Lascia così per ora</button>`; return; }
  if(mode==="") {
    const spot=freeSpot();
    box.innerHTML=`${spot?`<button class="primary wide" onclick="solveWithSpot()">Mettila ${dayName(spot.k)} alle ${spot.time}</button>
        <p class="small">C'è un orario libero, ma quella giornata diventa più piena.</p>`:""}
      <p><b>Potresti svolgere questa attività contemporaneamente a un'altra?</b></p>
      <div class="timeChips"><button type="button" onclick="renderSolve('overlap')">Sì</button>
        <button type="button" onclick="renderSolve('manual')">No, la metto io in un giorno</button></div>
      <button class="secondary wide" onclick="skipSolution()">Lascia così per ora</button>
      ${pendingSolutions().filter(j=>j.a.id===a.id).length>1?`<button class="linkButton" onclick="skipActivity()">Lascia così tutte le volte di questa attività</button>`:""}`;
  } else if(mode==="overlap") {
    const list=overlapChoices();
    box.innerHTML=`<p><b>Con quale? Ecco quanto tempo guadagni.</b></p>`+(list.map((o,n)=>
      `<button class="secondary wide solveChoice" data-n="${n}"><span>${dayName(o.k)} · ${toTime(o.host.start)}</span><b translate="no">${escapeHTML(o.host.name)}</b><small>Guadagni ${hours(o.gain)}</small></button>`).join("")
      || `<p class="small">Non c'è niente a cui unirla in questo periodo.</p>`)+back;
    box.querySelectorAll(".solveChoice").forEach(b=>b.onclick=()=>solveTogether(list[Number(b.dataset.n)]));
  } else {
    const days=solveDays();
    if(!days.includes(solveDay)) solveDay=days[0];
    const give=tasksOf(solveDay).filter(t=>(t.status||"pending")==="pending" && t.activityId!==a.id && !secret(t));
    const extras=activeExtras(solveDay).filter(x=>!isDone(x) && !secret(x));
    const spot=findSlot(parseDate(solveDay),minutesOf(a),a.time,tasksOf(solveDay),travelOf(a),true,!!a.flex);
    box.innerHTML=`<div class="formGroup"><label for="solveDate">In quale giorno?</label>
        <select id="solveDate" onchange="solveDay=this.value;renderSolve('manual')">${days.map(k=>`<option value="${k}" ${k===solveDay?"selected":""}>${dayName(k)}</option>`).join("")}</select></div>
      <p><b>A cosa rinunci quel giorno?</b></p>
      ${give.map(t=>`<label class="checkLine"><input type="checkbox" class="giveUp" value="a:${escapeHTML(t.id)}" onchange="updateSolveTime()"> <span translate="no">${escapeHTML(view(t).name)}</span> <small>${t.time||""} · ${hours(minutesOf(t))}</small></label>`).join("")}
      ${extras.map(x=>`<label class="checkLine"><input type="checkbox" class="giveUp" value="e:${escapeHTML(x.id)}" onchange="updateSolveTime()"> <span translate="no">${escapeHTML(x.name)}</span> <small>${x.time||""}</small></label>`).join("")}
      ${give.length+extras.length?"":`<p class="small">Quel giorno non c'è niente a cui rinunciare: gli impegni obbligatori restano.</p>`}
      <div class="formGroup"><label for="solveTime">A che ora?</label><input type="time" id="solveTime" value="${spot?spot.time:""}"></div>
      <p class="small" id="solveHint">${spot?"":"Non c'è ancora un orario libero: scegli a cosa rinunciare."}</p>
      <button class="primary wide" onclick="solveByHand()">Sistemala</button>${back}`;
  }
}
const givenUp=()=>[...el("solveBody").querySelectorAll(".giveUp:checked")].map(c=>c.value);
function updateSolveTime() {
  const {a}=solveJob, gone=new Set(givenUp());
  const tasks=tasksOf(solveDay).filter(t=>!gone.has("a:"+t.id));
  const keep=data.spontaneous[solveDay];
  if(keep) data.spontaneous[solveDay]=keep.filter(x=>!gone.has("e:"+x.id));
  const spot=findSlot(parseDate(solveDay),minutesOf(a),a.time,tasks,travelOf(a),true,!!a.flex);
  if(keep) data.spontaneous[solveDay]=keep;
  el("solveTime").value=spot?spot.time:"";
  el("solveHint").textContent=spot?"":"Non c'è ancora un orario libero: scegli a cosa rinunciare.";
}
function placeSolved(key,time) {
  const task={...newTask(solveJob.a,time),cycle:solveJob.c.key,moved:true,manual:true};
  (data.plan[key] ||= []).push(task);
  return task;
}
function afterSolution() { saveData(); showPlanMessage(buildPlan(true)); renderAll(); playSound("done"); nextSolution(); }
function skipSolution() { solveSkipped.add(jobId(solveJob)); nextSolution(); }
function skipActivity() { const id=solveJob.a.id; pendingSolutions().filter(j=>j.a.id===id).forEach(j=>solveSkipped.add(jobId(j))); nextSolution(); }
function solveWithSpot() { const spot=freeSpot(); if(spot) { placeSolved(spot.k,spot.time); afterSolution(); } }
function solveTogether(choice) {
  const task=placeSolved(choice.k,toTime(choice.host.start));
  const groups=(data.together[choice.k]||[]).map(g=>[...g]);
  const home=groups.find(g=>g.includes(choice.host.ref));
  if(home) home.push("a:"+task.id); else groups.push([choice.host.ref,"a:"+task.id]);
  data.together[choice.k]=groups;
  afterSolution();
}
function solveByHand() {
  const time=el("solveTime").value;
  if(!time) { alert("Scegli a cosa rinunciare, oppure scrivi tu l'orario."); return; }
  const gone=givenUp();
  gone.forEach(ref=>{
    const id=ref.slice(2);
    if(ref[0]==="e") { const x=extrasOn(solveDay).find(s=>s.id===id); if(x) x.missed=true; return; }
    const item=mergePlanAndLogs(solveDay).find(t=>t.id===id), logs=data.logs[solveDay] ||= [];
    let old=logs.find(t=>t.id===id);
    if(!old) logs.push(old={...item});
    // rinuncia scelta: non viene riprogrammata e la pianta non ne soffre
    Object.assign(old,{status:"skipped",givenUp:true});
    delete data.together[solveDay];
  });
  placeSolved(solveDay,time);
  afterSolution();
}

/* --------------------------------------------------
   LE NOTE, anche con le liste da spuntare
-------------------------------------------------- */
let noteId=null;
const noteById=id=>data.notes.find(n=>n.id===id);
const sortedItems=n=>n.items.filter(i=>!i.done).concat(n.items.filter(i=>i.done));   // le spuntate vanno in fondo
const noteEmpty=n=>!n.title.trim() && !n.text.trim() && !n.items.some(i=>i.text.trim());
const noteFolderOf=id=>data.noteFolders.find(f=>f.id===id);
const noteCardHTML=n=>`<div class="noteCard"><div class="noteHead"><button class="todoHandle" data-note="${n.id}" aria-label="Trascina in una cartella">⠿</button>
    <button class="noteOpen" onclick="openNote('${n.id}')"><b translate="no">${escapeHTML(n.title)}</b>${n.title.trim()?"":`<b>Nota senza titolo</b>`}
      ${n.text.trim()?`<span class="notePreview" translate="no">${escapeHTML(n.text)}</span>`:""}</button></div>
    ${sortedItems(n).filter(i=>i.text.trim()).slice(0,6).map(i=>`<label class="noteLine ${i.done?"done":""}"><input type="checkbox" ${i.done?"checked":""} onchange="toggleLine('${n.id}','${i.id}')"><span translate="no">${escapeHTML(i.text)}</span></label>`).join("")}
    ${n.items.length>6?`<button class="linkButton" onclick="openNote('${n.id}')">Vedi tutta la lista</button>`:""}</div>`;
function renderNotes() {
  const list=[...data.notes].sort((a,b)=>b.updated-a.updated);
  const folders=data.noteFolders.map(f=>{
    const mine=list.filter(n=>n.folder===f.id);
    return `<div class="todoFolder" data-drop="${escapeHTML(f.id)}"><details data-folder="${escapeHTML(f.id)}" ${openFolders.has(f.id)?"open":""}
        ontoggle="this.open?openFolders.add(this.dataset.folder):openFolders.delete(this.dataset.folder)">
      <summary><b translate="no">${escapeHTML(f.name)}</b> <span class="small">${mine.length}</span></summary>
      ${mine.map(noteCardHTML).join("")||`<p class="small">La cartella è vuota.</p>`}
      <button class="secondary wide" onclick="openNote(null,'${f.id}')">＋ Aggiungi qui</button></details>
      ${moreMenu("nf:"+f.id,`<button class="secondary" onclick="renameNoteFolder('${f.id}')">Rinomina</button>
        <button class="skipButton" onclick="deleteNoteFolder('${f.id}')">× Elimina cartella</button>`)}</div>`;
  }).join("");
  const loose=list.filter(n=>!noteFolderOf(n.folder));
  el("noteList").innerHTML=(list.length||folders?`${folders}<div class="looseZone" data-drop="">${data.noteFolders.length?`<p class="small looseHint">Fuori dalle cartelle: trascina qui per toglierla.</p>`:""}${loose.map(noteCardHTML).join("")}</div>
    ${data.noteFolders.length&&list.length?`<p class="small">Tieni premuto ⠿ e trascina dentro o fuori da una cartella.</p>`:""}`
    :`<p class="small">Non ci sono ancora note. Scrivi la prima!</p>`)
    +`<button class="secondary wide" onclick="newNoteFolder()">Nuova cartella</button>`;
}
function newNoteFolder() {
  const name=(prompt("Come si chiama la nuova cartella?")||"").trim(); if(!name) return;
  const f={id:uid(),name}; data.noteFolders.push(f); openFolders.add(f.id); saveData(); renderAll(); playSound("save");
}
function renameNoteFolder(id) {
  const f=noteFolderOf(id); if(!f) return;
  const name=(prompt("Nuovo nome della cartella:",f.name)||"").trim(); if(!name) return;
  f.name=name; saveData(); renderAll(); playSound("save");
}
function deleteNoteFolder(id) {
  if(!confirm("Elimino la cartella? Le cose che contiene restano, fuori dalla cartella.")) return;
  data.notes.forEach(n=>{ if(n.folder===id) n.folder=""; });
  data.noteFolders=data.noteFolders.filter(f=>f.id!==id); saveData(); renderAll(); playSound("bin");
}
function moveNote(id,folder) {
  const n=noteById(id); if(!n || (n.folder||"")===folder) return;
  n.folder=folder; if(folder) openFolders.add(folder);
  saveData(); renderAll(); playSound("done");
}
function fillNoteFolders(selected) {
  el("noteFolder").innerHTML=`<option value="">Nessuna cartella</option>`+data.noteFolders.map(f=>`<option value="${escapeHTML(f.id)}" translate="no">${escapeHTML(f.name)}</option>`).join("");
  el("noteFolder").value=noteFolderOf(selected)?selected:"";
}
function openNote(id=null,folder="") {
  let n=id && noteById(id);
  if(!n) { n={id:uid(),title:"",text:"",items:[],updated:Date.now(),folder}; data.notes.push(n); }
  noteId=n.id;
  el("noteTitle").value=n.title; el("noteText").value=n.text; fillNoteFolders(n.folder);
  renderLines();
  el("noteDialog").showModal(); el("noteDialog").scrollTop=0; playSound("tap");
}
function noteChanged() {
  const n=noteById(noteId); if(!n) return;
  n.title=el("noteTitle").value; n.text=el("noteText").value; n.folder=el("noteFolder").value; n.updated=Date.now(); saveData();
}
function renderLines(focus="") {
  const n=noteById(noteId); if(!n) return;
  el("noteLines").innerHTML=sortedItems(n).map(i=>`<div class="noteLine ${i.done?"done":""}">
      <input type="checkbox" ${i.done?"checked":""} aria-label="Fatto" onchange="toggleLine('${n.id}','${i.id}')">
      <input type="text" data-line="${i.id}" value="${escapeHTML(i.text)}" aria-label="Voce della lista"
        oninput="editLine('${i.id}',this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();addLine('${i.id}')}">
      <button class="danger" aria-label="Elimina" onclick="removeLine('${i.id}')">×</button></div>`).join("");
  if(focus) el("noteLines").querySelector(`[data-line="${focus}"]`)?.focus();
}
function addLine(after="") {
  const n=noteById(noteId), line={id:uid(),text:"",done:false};
  const at=n.items.findIndex(i=>i.id===after);
  if(at<0) n.items.push(line); else n.items.splice(at+1,0,line);
  saveData(); renderLines(line.id);
}
function editLine(id,text) { const n=noteById(noteId); n.items.find(i=>i.id===id).text=text; n.updated=Date.now(); saveData(); }
function toggleLine(noteKey,id) {
  const n=noteById(noteKey), line=n.items.find(i=>i.id===id);
  line.done=!line.done; saveData(); playSound(line.done?"done":"pop");
  if(el("noteDialog").open) renderLines();
  renderNotes();
}
function removeLine(id) { const n=noteById(noteId); n.items=n.items.filter(i=>i.id!==id); saveData(); renderLines(); }
function closeNote() {
  const n=noteById(noteId);
  if(n) { n.items=n.items.filter(i=>i.text.trim()); if(noteEmpty(n)) data.notes=data.notes.filter(x=>x!==n); saveData(); }
  noteId=null; renderNotes();
}
function deleteNote() {
  if(!confirm("Vuoi eliminare questa nota?")) return;
  data.notes=data.notes.filter(n=>n.id!==noteId); saveData();
  el("noteDialog").close(); playSound("bin");
}

/* --------------------------------------------------
   TRASCINARE UNA COSA DA FARE DENTRO E FUORI DALLE CARTELLE
-------------------------------------------------- */
let todoDrag=null;
function todoDropAt(x,y) { return document.elementFromPoint(x,y)?.closest("[data-drop]"); }
function todoDragMove(x,y) {
  todoDrag.ghost.style.left=x+"px"; todoDrag.ghost.style.top=y+"px";
  document.querySelectorAll(".dropHere").forEach(n=>n.classList.remove("dropHere"));
  todoDropAt(x,y)?.classList.add("dropHere");
}
function todoDragStop() {
  if(!todoDrag) return;
  clearInterval(todoDrag.scroller); todoDrag.ghost?.remove();
  document.querySelectorAll(".dropHere").forEach(n=>n.classList.remove("dropHere"));
  document.body.classList.remove("movingTodo");
  todoDrag=null;
}
function moveTodo(id,folder) {
  const t=todoById(id); if(!t || (t.folder||"")===folder) return;
  if(folder) { t.folder=folder; openFolders.add(folder); } else delete t.folder;
  saveData(); renderAll(); playSound("done");
}
document.addEventListener("pointerdown",e=>{
  const handle=e.target.closest?.(".todoHandle");
  if(!handle || !e.isPrimary || e.button>0) return;
  todoDrag={id:handle.dataset.todo||handle.dataset.note,kind:handle.dataset.note?"note":"todo",x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,ghost:null};
  try { handle.setPointerCapture(e.pointerId); } catch(err) {}
});
document.addEventListener("pointermove",e=>{
  if(!todoDrag) return;
  todoDrag.px=e.clientX; todoDrag.py=e.clientY;
  if(!todoDrag.ghost) {
    if(Math.hypot(e.clientX-todoDrag.x,e.clientY-todoDrag.y)<8) return;
    const ghost=document.createElement("div"); ghost.className="dragGhost";
    ghost.textContent=(todoDrag.kind==="note"?noteById(todoDrag.id)?.title:todoById(todoDrag.id)?.title)||"…";
    document.body.appendChild(ghost); todoDrag.ghost=ghost; document.body.classList.add("movingTodo");
    todoDrag.scroller=setInterval(()=>{
      const step=todoDrag.py<80?-12:todoDrag.py>innerHeight-80?12:0;
      if(step) { window.scrollBy({top:step,behavior:"instant"}); todoDragMove(todoDrag.px,todoDrag.py); }
    },30);
  }
  todoDragMove(e.clientX,e.clientY);
});
document.addEventListener("pointerup",e=>{
  if(!todoDrag) return;
  const target=todoDrag.ghost && todoDropAt(e.clientX,e.clientY), id=todoDrag.id, kind=todoDrag.kind;
  todoDragStop();
  if(target) (kind==="note"?moveNote:moveTodo)(id,target.dataset.drop);
});
document.addEventListener("pointercancel",todoDragStop);

/* --------------------------------------------------
   ANNULLA E RIPRISTINA
-------------------------------------------------- */
const undoStack=[], redoStack=[];
let lastSaved=null, armed=false, recorded=false, disarmTimer=null, typingField=null;
function armHistory(e) {
  if(e.target.closest?.(".arrows")) return;
  const typing=e.type==="keydown" && e.target.matches?.("input[type=text],input:not([type]),textarea");
  if(typing && typingField===e.target) { armed=true; recorded=true; }   // scrivere di seguito è una sola modifica
  else { armed=true; recorded=false; typingField=typing?e.target:null; }
  clearTimeout(disarmTimer); disarmTimer=setTimeout(()=>armed=false,2500);
}
["click","change","keydown","pointerup"].forEach(type=>window.addEventListener(type,e=>{
  if(type==="pointerup" && !e.target.closest?.(".dragHandle,.todoHandle")) return;
  armHistory(e);
},true));
function trackHistory(next) {
  if(lastSaved!==null && next!==lastSaved && armed && !recorded) {
    undoStack.push(lastSaved); if(undoStack.length>25) undoStack.shift();
    redoStack.length=0; recorded=true;
  }
  lastSaved=next; updateHistoryBar();
}
function updateHistoryBar() {   // le frecce in alto: indietro = annulla, avanti = ripristina
  const back=document.getElementById("backButton"), fwd=document.getElementById("forwardButton");
  if(!back || !fwd) return;
  back.disabled=!undoStack.length; fwd.disabled=!redoStack.length;
}
function clearHistory() { undoStack.length=0; redoStack.length=0; updateHistoryBar(); }
function travelInTime(from,to) {
  if(!from.length) return;
  to.push(JSON.stringify(data));
  // quello che è nascosto resta nascosto, e la lingua non cambia
  const veil=data.veil, language=data.lang, fontScale=data.fontScale, fontFamily=data.fontFamily, themeKeep=data.theme, nightKeep=data.night, hiddenIds=new Set(data.activities.filter(a=>a.private).map(a=>a.id));
  data={...defaultData(),...JSON.parse(from.pop())};
  data.veil=veil; data.lang=language; data.fontScale=fontScale; data.fontFamily=fontFamily; data.theme=themeKeep; data.night=nightKeep;
  data.activities.forEach(a=>{ if(hiddenIds.has(a.id)) a.private=true; });
  migrate(); applyRoutine();
  armed=false;
  lastSaved=JSON.stringify(data);
  try { localStorage.setItem(STORAGE_KEY,lastSaved); } catch(e) {}
  closeActivityForm(); closeFixedForm(); renderAll(); updateHistoryBar(); playSound("pop");
}
const undo=()=>{ travelInTime(undoStack,redoStack); };
const redo=()=>{ travelInTime(redoStack,undoStack); };

// le foto dei ricordi eliminati si cancellano al prossimo avvio, così "Annulla" può ritrovarle
const TRASH_KEY="little_by_little_trash";
const trashList=()=>{ try { return JSON.parse(localStorage.getItem(TRASH_KEY))||[]; } catch(e) { return []; } };
function trashPhoto(id) { try { localStorage.setItem(TRASH_KEY,JSON.stringify([...trashList(),id])); } catch(e) {} }
function emptyTrash() {
  const used=new Set(Object.values(data.memories).flat().map(m=>m.photo).filter(Boolean));
  trashList().filter(id=>!used.has(id)).forEach(id=>removePhoto(id).catch(()=>{}));
  try { localStorage.removeItem(TRASH_KEY); } catch(e) {}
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
  const before=lang();
  data={...defaultData(),...saved}; data.lang ||= before;
  migrate();
  saveData(); refresh();
  alert("🌱 Backup ripristinato!");
  if(lang()!==before) location.reload();
}

function renderAll() {
  assignSpots(); renderRainbow(); renderToday(); renderDayChart(); renderNotes(); renderTodos(); renderCalendar(); renderActivities(); renderWeek(); renderStats(); if(el("chartDialog").open) renderActivityChart(); renderCat(); renderGarden(); renderDiary(); loadPhotos();
}

// Porta i dati delle versioni precedenti a quella nuova, senza perdere niente
function migrate() {
  if(!data.overviewSeen) data.overviewSeen=periodStartKey(new Date());   // la prima panoramica arriva al prossimo cambio di trimestre
  if(data.holidayCountry && !data.holidayCountries) data.holidayCountries=[data.holidayCountry];
  data.todoFolders ||= []; data.veil=!!data.veil; data.marks ||= []; data.customIcons ||= {}; data.graves ||= {}; data.birthday ||= ""; data.birthdaySeen ||= "";
  data.notes ||= []; data.noteFolders ||= []; data.fixedSkipped ||= {}; data.fixedTimes ||= {};
  // "non fatto" automatico solo da quando arriva questa novità: il passato resta com'era
  data.missSince ||= dateKey(new Date());
  applyRoutine();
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
Torna indietro|Go back
Nuovi piccoli amici|New little friends
In coppia e in gruppo|Pairs and groups
I primi amici|The first friends
Mi sa che bisogna aspettare per conoscerla...|I think we'll have to wait to get to know it...
Sembrerebbe proprio il germoglio di §!|It really looks like a § sprout!
← Torna al giardino|← Back to the garden
← Indietro|← Back
Piantina misteriosa|Mystery plant
Eccomi, con un bel saltello!|Here I am, with a big hop!
Eccomi. Prendiamocela con calma, insieme.|Here I am. Let's take it slow, together.
Eccomi! Ti porto un po' di mare.|Here I am! I've brought you a little bit of sea.
Eccomi qui con te, pronta per prendermi cura delle tue giornate!|Here I am with you, ready to take care of your days!
Eccoci! Da oggi orbitiamo con te.|Here we are! From today we orbit with you.
Eccomi! Esploriamo insieme?|Here I am! Shall we explore together?
Eccomi, un passettino alla volta!|Here I am, one little step at a time!
Eccomi! Porto un po' di magia.|Here I am! I've brought a little magic.
Faccio le fusa: mi piace stare con te.|I'm purring: I like being with you.
Ci stiracchiamo un momento insieme?|Shall we stretch together for a moment?
Un saltino alla volta si arriva lontano.|One little hop at a time takes you far.
Hai bevuto un po' d'acqua? A me piace tanto!|Have you had some water? I love it!
Oggi ci tuffiamo in qualcosa di bello?|Shall we dive into something lovely today?
Con calma: va tutto bene anche piano.|Take it easy: slowly is fine too.
Che ne dici di un bel respiro lento?|How about a nice slow breath?
Il mio posto preferito è vicino a te.|My favourite place is next to you.
Ascolta: dentro di me c'è il rumore del mare.|Listen: the sound of the sea is inside me.
Le cose belle si formano un po' alla volta, come le perle.|Lovely things form little by little, like pearls.
Lascia che i pensieri vadano e vengano, come le onde.|Let your thoughts come and go, like waves.
Anche di sera c'è una piccola luce da seguire.|Even in the evening there's a little light to follow.
Un battito d'ali e ricominciamo, con leggerezza.|A flutter of wings and we start again, lightly.
Stasera concediti un riposo morbido.|Treat yourself to a soft rest tonight.
Ogni cosa ha la sua orbita, anche i tuoi tempi.|Everything has its orbit, your own pace too.
Da quassù vedo quanta strada hai fatto.|From up here I can see how far you've come.
Brilla con calma, c'è spazio per tutto.|Shine gently, there's room for everything.
Curiosiamo? Oggi può nascere un'idea nuova.|Shall we look around? A new idea could be born today.
Ho nascosto un abbraccio nella mia coda: è per te.|I hid a hug in my tail: it's for you.
Passo leggero e orecchie attente: ascoltati.|Light steps and open ears: listen to yourself.
Se fa freddo, stiamo vicini vicini.|If it's cold, let's stay very close.
Un passetto buffo è comunque un passo avanti.|A funny little step is still a step forward.
Ti ho portato il sassolino più bello che ho trovato.|I brought you the prettiest pebble I found.
Oggi ho trovato un pizzico di magia: sei tu.|Today I found a pinch of magic: it's you.
I desideri crescono quando te ne prendi cura.|Wishes grow when you take care of them.
Metti un po' di arcobaleno nella giornata.|Add a bit of rainbow to your day.
Che fortuna averti con me!|How lucky I am to have you with me!
Tipo di musica|Music style
Standard|Standard
Mare|Sea
Foresta|Forest
Quel giorno non trovo un orario libero. La sposto comunque, senza orario?|I can't find a free time on that day. Move it anyway, without a time?
Momento preferito (anche più di uno)|Preferred time (you can pick more than one)
Impegno continuato|Multi-day commitment
＋ Impegno continuato di più giorni|＋ Multi-day commitment
Continuata: dura più giorni di fila|Continuous: lasts several days in a row
Fino al|Until
Colore nel calendario|Colour on the calendar
Occupa le giornate: in quei giorni non programmare attività|Takes up the whole days: don't plan activities then
Scegli il giorno di inizio e uno di fine più avanti.|Pick a start day and a later end day.
giorni occupati|busy days
Selezione manuale|Move by hand
Ora tocca il giorno in cui spostarla.|Now tap the day you want to move it to.
Tocca una creaturina e poi il giorno nuovo, oppure trascinala. Le linee colorate sono gli impegni.|Tap a little creature and then the new day, or drag it. The coloured lines are commitments.
La nascondo anche da giardino, valutazioni e Raccolto? I dati restano e puoi ripristinarla.|Hide it from the garden, ratings and Harvest too? The data stays and you can restore it.
Archiviata del tutto|Fully archived
Nascondi del tutto|Hide completely
Non entrerà più nel programma. La storia resta salvata e puoi ripristinarla quando vuoi.|It won't be planned any more. Its history is kept and you can restore it whenever you like.
Solo dal programma: la pianta resta in giardino|Only from the plan: the plant stays in the garden
Del tutto: via anche da giardino, valutazioni e Raccolto|Completely: also off the garden, ratings and Harvest
Pagina del diario|Diary page
Il diario è ancora bianco: scrivi il primo ricordo|Your diary is still blank: write your first memory
Il giorno § dicevi:|On § you said:
Rileggi quella pagina|Read that page again
Scrivi qualcosa, oppure elimina il ricordo con la ×.|Write something, or delete the memory with the ×.
Descrizione della foto (facoltativa)|Photo description (optional)
Descrizione della foto|Photo description
Sfoglia con le frecce o con il dito. Tocca la data per andare a un altro giorno.|Turn pages with the arrows or your finger. Tap the date to go to another day.
Vai a un giorno|Go to a day
✎ Modifica pagina|✎ Edit page
Modifica il ricordo|Edit memory
Le tue parole|Your words
Quale giorno rileggi?|Which day would you like to reread?
Si possono toccare i giorni in cui hai scritto qualcosa.|You can tap the days when you wrote something.
I tuoi ricordi e le tue foto, da sfogliare come un libro. Tocca la data per andare a un altro giorno.|Your memories and photos, to leaf through like a book. Tap the date to go to another day.
Valutazione attività|Activity ratings
Tieni premuto un nome per aprire il suo pannello.|Press and hold a name to open its panel.
Tieni premuto un nome per aprire il suo pannello con i grafici a colonne.|Press and hold a name to open its panel with column charts.
Aggiungi un'attività e valutala: qui comparirà il suo nome.|Add an activity and rate it: its name will appear here.
Le medie|Averages
Da 0, per niente, a 100, tantissimo.|From 0, not at all, to 100, very much.
Volta per volta|Time by time
Benessere|Wellbeing
Energie|Energy
Tempo|Time
Soldi|Money
Soddisf.|Joy
Salva una copia prima di ogni aggiornamento.|Save a copy before every update.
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
Ricordati di annaffiare le tue piantine prima che appassiscano!|Remember to water your little plants before they wilt!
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
Questo giorno non è ancora arrivato|This day hasn't arrived yet
🌿 Programma aggiornato. Non ho trovato posto per: ¤. Prova a ridurre durata o frequenza.|🌿 Schedule updated. I couldn't fit: ¤. Try a shorter duration or lower frequency.
🌿 Il tuo programma è aggiornato, senza sovrapposizioni con i tuoi impegni.|🌿 Your schedule is up to date, with no clashes with your commitments.
Prima aggiungi qualche attività nella sezione Attività|First add some activities in the Activities section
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
Nessuna attività programmata. Puoi generare la tua settimana dal Planner|Nothing scheduled. You can create your week from the Planner
¤, ¤ fagiolini, ¤ attività extra|¤, ¤ beans, ¤ extra activities
¤ attività extra|¤ extra activities
Cose da fare|To-dos
Questo giorno è ancora un piccolo spazio vuoto.|This day is still a little empty space.
Da ricordare|To remember
＋ Attività extra del giorno|＋ Extra activity
Cioè: §|That is: §
Creaturina ¤|Little creature ¤
Scrivi il nome dell'attività|Write the activity's name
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
Non hai attività in corso.|You have no current activities.
Non hai ancora piantato nessuna attività.|You haven't planted any activity yet.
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
Ricordati di prenderti cura di te|Remember to take care of yourself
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
Oggi non c'è più un orario libero abbastanza lungo. Meglio riposare|There's no free slot long enough left today. Better rest
🌱 "¤" è ora in programma oggi alle ¤.|🌱 "¤" is now planned today at ¤.
¤: ¤ fagiolini, ¤ extra|¤: ¤ beans, ¤ extra
Fagiolini|Beans
Massimo in un giorno: ¤|Most in one day: ¤
Il tuo raccolto apparirà qui quando inizierai a completare le attività|Your harvest will appear here once you start completing activities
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
Scrivi qualcosa o scegli una foto|Write something or choose a photo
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
Scrivi prima il tuo pensiero|Write your thought first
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
Ogni attività è una pianta. Scorri per esplorare. Ogni Fatto la annaffia: prenditene cura!|Each activity is a plant. Scroll to explore. Every Done waters it: take care of it!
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
Non c'è ancora niente da sospendere|There's nothing to pause yet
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
Scrivi che cosa devi fare|Write what you need to do
L'orario dell'avviso è già passato, quindi non suonerà. Salvo lo stesso?|The reminder time has passed, so it won't go off. Save anyway?
Vuoi eliminare questa cosa da fare?|Delete this to-do?
Avviso:|Reminder:
Nel calendario del telefono|Add to phone calendar
Con una data|With a date
Quando vuoi|Whenever you like
Non c'è niente in sospeso.|Nothing pending.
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
Tempo restante inutilizzato: ¤|Unused time left: ¤
È il momento di qualche coccola e un abbraccio!|It's time for some cuddles and a hug!
È il momento di qualche coccola e un abbraccio! Prrrr|It's time for some cuddles and a hug! Prrrr
Altre azioni|More actions
📊 Grafico|📊 Chart
× Elimina|× Delete
🙈 Nascondi|🙈 Hide
👀 Non nasconderla più|👀 Stop hiding it
🙈 Riservata|🙈 Private
La nascondo? Resterà nel programma ma non si vedrà da nessuna parte. Per rivederla: Impostazioni, poi Attività riservate.|Hide it? It stays in your schedule but won't be shown anywhere. To see it again: Settings, then Private activities.
Attività riservate|Private activities
Le attività nascoste con 🙈 restano nel programma, ma non si vedono. Utile quando mostri l'app a qualcuno.|Activities hidden with 🙈 stay in your schedule but can't be seen. Handy when you show the app to someone.
Nascoste|Hidden
Visibili|Visible
🙈 Riservata: nascondila|🙈 Private: hide it
Questo tempo può essere impiegato in qualche attività?|Can this time be used for an activity?
Sì|Yes
No|No
Categoria di attività|Activity category
Attività specifica|Specific activity
Quale?|Which one?
Seleziona la categoria…|Choose the category…
Seleziona l'attività…|Choose the activity…
Se ci sta tutta nel viaggio, la programmo lì e il tempo si conta una volta sola.|If it fits entirely within the trip, I schedule it there and the time counts only once.
Durante il viaggio|During the trip
Durante il viaggio: ¤|During the trip: ¤
rimanente|remaining part
fatta in parte|partly done
Per quanto tempo l'hai fatta?|How long did you do it for?
In programma: ¤|Planned: ¤
Quanto|How long
Restano da fare: ¤|Still to do: ¤
L'hai fatta tutta!|You did all of it!
Scrivi per quanto tempo l'hai fatta.|Write how long you did it for.
Bravissimo lo stesso! Restano ¤ di "¤".|Well done anyway! ¤ of "¤" left.
✎ Modifica tutti insieme|✎ Edit all together
Modifica tutti insieme|Edit all together
Orari che modifichi insieme: ¤. I campi diversi tra loro restano come sono, se li lasci vuoti.|Time slots you're editing together: ¤. Fields that differ stay as they are if you leave them empty.
Diversi tra loro|They differ
Diversi: lascia vuoto|They differ: leave empty
Lascia com'è l'uso del tempo di viaggio|Keep travel time use as it is
Questo tempo è|This time is
Tempo obbligatorio|Fixed time
Tempo indicativo|Approximate time
Con il tempo indicativo posso incastrare le cose più vicine, senza pause fisse.|With approximate time I can fit things closer together, without fixed breaks.
Nessuna cartella|No folder
Cartella (facoltativa)|Folder (optional)
Come si chiama la nuova cartella?|What's the new folder called?
Nuovo nome della cartella:|New folder name:
Elimino la cartella? Le cose che contiene restano, fuori dalla cartella.|Delete the folder? The things in it stay, outside the folder.
La cartella è vuota.|The folder is empty.
＋ Aggiungi qui|＋ Add here
× Elimina cartella|× Delete folder
📁 Nuova cartella|📁 New folder
gestione orario|manage time
Gestione orario|Manage time
Cambia l'orario di questa volta|Change the time just this once
Nuovo orario di inizio|New start time
Salva orario|Save time
Sovrapponi a un'altra attività|Overlap with another activity
Puoi anche tenere premuto "gestione orario" e trascinare: in mezzo a un riquadro le fai insieme, sul bordo di sopra o di sotto la sposti prima o dopo.|You can also hold "manage time" and drag: onto the middle of a card to do them together, onto its top or bottom edge to move it before or after.
Scegli un orario.|Choose a time.
A quell'ora non ci sta nella giornata.|It doesn't fit in the day at that time.
Attenzione: ora si sovrappone a "¤".|Careful: it now overlaps with "¤".
Fai insieme|Do together
Sposta alle ¤|Move to ¤
Non recuperata|Not rescheduled
Spostata|Moved
Rinuncia|Given up
Rimetti in programma|Put back in schedule
Tocca quando l'hai fatta. Se il giorno finisce senza spunta risulta non fatta: puoi correggerla dal calendario.|Tap when you've done it. If the day ends without a tick it counts as not done: you can fix it from the calendar.
Tocca per cambiare orario o fare insieme a un'altra cosa. Oppure trascina: in mezzo per farle insieme, sul bordo di sopra o di sotto per spostarla prima o dopo.|Tap to change the time or do it together with something else. Or drag: onto the middle to do them together, onto the top or bottom edge to move it before or after.
Annulla la pausa in programma|Cancel the planned pause
Il tuo ritmo|Your rhythm
Le attività vengono distribuite solo mentre sei in piedi.|Activities are only scheduled while you're up.
Mi sveglio|I wake up
Vado a dormire|I go to bed
Fasce orarie senza attività (facoltativo)|Activity-free time slots (optional)
Fasce orarie senza attività|Activity-free time slots
Tieni premuto per la spiegazione.|Press and hold for an explanation.
In queste fasce orarie non verrà collocata nessuna attività! Tieniti questo tempo per te!|No activity will be placed in these time slots! Keep this time for yourself!
Dalle|From
Alle|To
＋ Aggiungi una fascia|＋ Add a time slot
Salva il mio ritmo|Save my rhythm
Scrivi a che ora ti svegli e a che ora vai a dormire.|Enter when you wake up and when you go to bed.
Tra sveglia e riposo servono almeno due ore.|There must be at least two hours between waking and bedtime.
In ogni fascia l'orario di fine deve essere dopo l'inizio.|In each slot the end time must be after the start.
Ritmo salvato 🌙 Per ora il programma si ferma a mezzanotte. Ho ricalcolato da domani.|Rhythm saved 🌙 For now the schedule stops at midnight. I recalculated from tomorrow.
Ritmo salvato 🌙 Ho ricalcolato il programma da domani.|Rhythm saved 🌙 I recalculated the schedule from tomorrow.
Quanto è pieno il giorno|How full the day is
Oggi il grafico è tutto libero.|Today's chart is completely free.
· impegnativa|· demanding
Impegni|Commitments
Extra|Extra
Viaggio|Travel
L'altezza è il tempo occupato; la percentuale è la parte delle tue ore a disposizione.|Height is the time taken; the percentage is its share of your available hours.
Trova una soluzione|Find a solution
🌿 Programma aggiornato. Non ho trovato posto per: ¤.|🌿 Schedule updated. I couldn't fit: ¤.
Troviamole un posto|Let's find it a spot
Non ho trovato posto per una volta (¤) entro il ¤. Restano da sistemare: ¤.|I couldn't fit one session (¤) by ¤. Still to sort out: ¤.
Potresti svolgere questa attività contemporaneamente a un'altra?|Could you do this activity at the same time as another one?
No, la metto io in un giorno|No, I'll pick a day myself
Mettila ¤ alle ¤|Put it on ¤ at ¤
C'è un orario libero, ma quella giornata diventa più piena.|There's a free time, but that day gets fuller.
Lascia così per ora|Leave it for now
Lascia così tutte le volte di questa attività|Leave all sessions of this activity as they are
← Altre soluzioni|← Other solutions
Con quale? Ecco quanto tempo guadagni.|With which one? Here's how much time you gain.
Guadagni ¤|You gain ¤
Non c'è niente a cui unirla in questo periodo.|There's nothing to combine it with in this period.
In questo periodo non ci sono più giorni disponibili.|There are no more available days in this period.
In quale giorno?|On which day?
A cosa rinunci quel giorno?|What will you give up that day?
Quel giorno non c'è niente a cui rinunciare: gli impegni obbligatori restano.|There's nothing to give up that day: fixed commitments stay.
A che ora?|At what time?
Non c'è ancora un orario libero: scegli a cosa rinunciare.|There's still no free time: choose what to give up.
Sistemala|Place it
Scegli a cosa rinunciare, oppure scrivi tu l'orario.|Choose what to give up, or enter the time yourself.
Fatto! Ho guardato tutto quello che non ci stava.|Done! I went through everything that didn't fit.
Aggiungine un'altra|Add another
＋ Aggiungine un'altra…|＋ Add another…
Togli|Remove
Quali orari modifico?|Which time slots should I edit?
Scegli almeno un orario da modificare.|Choose at least one time slot to edit.
Orari aggiornati: ¤.|Time slots updated: ¤.
Piccoli amici|Little friends
Note|Notes
Le tue note|Your notes
Pensieri veloci e liste da spuntare.|Quick thoughts and checklists.
＋ Nuova nota|＋ New note
Nota senza titolo|Untitled note
Vedi tutta la lista|See the whole list
Non ci sono ancora note. Scrivi la prima!|No notes yet. Write the first one!
Voce della lista|List item
Titolo|Title
＋ Aggiungi una voce da spuntare|＋ Add a checklist item
Fatto, chiudi|Done, close
× Elimina nota|× Delete note
Vuoi eliminare questa nota?|Delete this note?
Trascina in una cartella|Drag into a folder
Fuori dalle cartelle: trascina qui per toglierla.|Outside folders: drag here to take it out.
Tieni premuto ⠿ e trascina dentro o fuori da una cartella.|Hold ⠿ and drag into or out of a folder.
↶ Annulla|↶ Undo
Vai avanti|Go forward
Nascondi|Hide
Non nasconderla più|Stop hiding it
Riservata|Private
Riservata: nascondila|Private: hide it
Le attività nascoste restano nel programma, ma non si vedono. Utile quando mostri l'app a qualcuno.|Hidden activities stay in your schedule but can't be seen. Handy when you show the app to someone.
↷ Ripristina|↷ Redo
Nuovo orario di fine|New end time
Annulla l'ultima modifica|Undo the last change
Ripeti la modifica annullata|Redo the undone change
Hai spostato "¤" a ¤.|You moved "¤" to ¤.
Cambia nome o icona|Change name or icon
Inserisci un nome.|Enter a name.
Per usare il tempo di viaggio scrivi quanti minuti di viaggio ci sono.|To use the travel time, enter how many minutes of travel there are.
· utile per: ¤|· useful for: ¤
Polipetto|Octopus
Cerca un'attività…|Search for an activity…
Cerca un'attività|Search for an activity
Mostra le attività|Show the activities
Nessuna attività con questo nome.|No activity with this name.
Saltata|Skipped
Salta questo impegno|Skip this commitment
Impegno saltato|Commitment skipped
Cagnolino|Puppy
Riccetto|Hedgehog
Cricetino|Hamster
Eccomi! Sono sbocciato per te.|Here I am! I bloomed just for you.
Ogni giorno è un petalo che si apre.|Every day is a petal opening.
Anche i fiori hanno bisogno di sole: prenditi il tuo.|Even flowers need sunshine: take yours.
Sboccia con calma: non c'è nessuna fretta.|Bloom calmly: there is no rush.
Eccomi! Scodinzolo per te!|Here I am! Wagging my tail for you!
Una passeggiata fa bene al cuore, e anche a me!|A walk is good for the heart, and for me too!
Sono fiero di te, anche per le cose piccole.|I'm proud of you, even for the little things.
Annusa l'aria: oggi c'è qualcosa di bello.|Sniff the air: there is something lovely today.
Eccomi! Con me gli aculei sono morbidissimi.|Here I am! With me the spikes are super soft.
Ogni tanto ci si arrotola un po': poi si riparte.|Sometimes we curl up a little: then we set off again.
Un passetto tra le foglie alla volta.|One little step among the leaves at a time.
Se hai bisogno di un abbraccio, io sono qui.|If you need a hug, I'm here.
Eccomi! Ho le guance piene di buone idee.|Here I am! My cheeks are full of good ideas.
Metti da parte un po' di energia per domani.|Save a little energy for tomorrow.
Un semino alla volta si riempie la dispensa.|One little seed at a time fills the pantry.
Anche la ruota gira un giro alla volta, e tu vai avanti.|Even the wheel turns one lap at a time, and you move forward.
Eccomi! Ho otto braccia, tutte per te.|Here I am! I have eight arms, all for you.
Con otto braccia posso abbracciarti ovunque!|With eight arms I can hug you anywhere!
Un germoglio alla volta: anche le giornate grandi crescono così.|One sprout at a time: big days grow that way too.
Ti porto un po' di fondale tranquillo.|I'm bringing you a bit of calm seabed.
Eccomi! Un piccolo pio per te.|Here I am! A little peep for you.
Anche uscire dal guscio richiede un po' di coraggio.|Even leaving the shell takes a little courage.
Pio! Oggi mi sento leggero come una piuma.|Peep! Today I feel light as a feather.
Si comincia sempre da piccoli: ce la facciamo.|We always start small: we can do it.
Mese in corso|Current month
Anno in corso|Current year
Tutto|All
In questo periodo|In this period
In questo periodo non ci sono attività extra fatte.|There are no extra activities done in this period.
Qui comparirà la tua giornata media appena segnerai qualcosa come fatto.|Your average day will appear here as soon as you mark something as done.
Tempo libero o non segnato|Free time or not logged
Media di 1 giorno con qualcosa di registrato.|Average over 1 day with something logged.
Media di ¤ giorni con qualcosa di registrato.|Average over ¤ days with something logged.
Sono esclusi il sonno e le fasce senza attività che hai impostato in «Il tuo ritmo»: il tempo disponibile è quello in cui sei in piedi.|Sleep and the no-activity slots you set in "Your rhythm" are excluded: the available time is the time you are up and about.
Il grigio è tempo libero oppure tempo che non hai segnato: attività da coltivare ed extra contano solo se segnate come fatte, e gli spostamenti solo se hai scritto i minuti di viaggio.|Grey is free time or time you haven't logged: activities to cultivate and extras only count if marked as done, and travel only if you wrote the travel minutes.
Sembrerebbe che le tue giornate migliori ruotino attorno a «¤».|It seems your best days revolve around "¤".
Sembrerebbe che «¤» sia ciò che ti pesa di più in questo periodo.|It seems "¤" is what weighs on you most in this period.
Sembrerebbe che il tuo umore stia salendo rispetto all'inizio del periodo.|It seems your mood is rising compared to the start of the period.
Sembrerebbe che il tuo umore sia un po' sceso rispetto all'inizio del periodo: magari concediti qualcosa di dolce.|It seems your mood has dipped a little since the start of the period: maybe treat yourself to something sweet.
Sembrerebbe che il tuo umore si mantenga stabile nel periodo.|It seems your mood has stayed steady over the period.
Sembrerebbe che con «¤» le tue giornate e valutazioni siano tra le più serene.|It seems that with "¤" your days and ratings are among the most serene.
Sembrerebbe che con «¤» le giornate e le valutazioni siano un po' più faticose.|It seems that with "¤" days and ratings are a little harder.
Nei giorni in cui la fai l'umore è più alto: ¤ contro ¤ su 5.|On the days you do it your mood is higher: ¤ versus ¤ out of 5.
Nei giorni in cui la fai l'umore è più basso: ¤ contro ¤ su 5.|On the days you do it your mood is lower: ¤ versus ¤ out of 5.
Nei giorni in cui la fai l'umore è simile agli altri: ¤ contro ¤ su 5.|On the days you do it your mood is similar to other days: ¤ versus ¤ out of 5.
Cosa dicono le statistiche|What the statistics say
In base alle statistiche, praticare «¤» sembrerebbe farti bene: il benessere medio è ¤ su 100.|Based on the statistics, practising "¤" seems to do you good: the average wellbeing is ¤ out of 100.
In base alle statistiche, «¤» sembrerebbe stressarti un po': lo stress medio è ¤ su 100.|Based on the statistics, "¤" seems to stress you a little: the average stress is ¤ out of 100.
Sembrerebbe che «¤» ti richieda molte energie e ti restituisca poco.|It seems "¤" takes a lot of energy and gives little back.
Sembrerebbe che nei giorni in cui fai «¤» il tuo umore sia più alto del solito.|It seems that on the days you do "¤" your mood is higher than usual.
Sembrerebbe che nei giorni in cui fai «¤» il tuo umore sia più basso del solito.|It seems that on the days you do "¤" your mood is lower than usual.
Sei molto costante con «¤»: ne hai fatte ¤ su ¤ nelle ultime settimane.|You are very consistent with "¤": you did ¤ out of ¤ in the last few weeks.
Ti capita spesso di saltare «¤»: ne hai fatte ¤ su ¤. Forse conviene spostarla in un momento più comodo o alleggerirla.|You often skip "¤": you did ¤ out of ¤. Maybe move it to a more convenient time or lighten it.
Con «¤» vai a corrente alternata: ne hai fatte ¤ su ¤. Va benissimo, ogni passetto conta.|With "¤" you go on and off: you did ¤ out of ¤. That's perfectly fine, every little step counts.
Servono ancora qualche valutazione e qualche giornata per dirti qualcosa su «¤».|I still need a few ratings and a few days to tell you something about "¤".
Il tuo nome|Your name
Se vuoi, ogni tanto il tuo amico ti chiamerà per nome.|If you like, your friend will sometimes call you by name.
Come stai oggi, ¤?|How are you today, ¤?
Informazioni sull'app|About the app
Come nasce Little by little?|How was Little by little born?
Miao! Vuoi sapere come nasce questa app? Beh, è una storia semplice e un po' curiosa:|Meow! Do you want to know how this app was born? Well, it's a simple and slightly curious story:
Io sono Mare, una ragazza che cerca di coltivare nella sua vita mille cose diverse. Durante i miei studi in università mi sono accorta che mi stavo dimenticando di prendermi cura di altre parti di me che reputo importanti. Così mi sono chiesta: ma è possibile che non riesca davvero a trovare il tempo per fare tutto quello che vorrei? Perché poi mi accorgevo che nell'arco di una giornata tanto tempo si sprecava tra un fare e l'altro...|I am Mare, a girl who tries to cultivate a thousand different things in her life. During my university studies I realised I was forgetting to take care of other parts of me that I consider important. So I asked myself: is it really possible that I can't find the time to do everything I would like? Because I then noticed that over the course of a day a lot of time was wasted between one thing and the next...
Ecco così che nasce Little by little! La risposta di cui avevo bisogno. Una piccola app gentile che ti aiuta a organizzarti in maniera efficace, ti tiene compagnia e ti ricorda di prenderti cura di tutti i tuoi sogni! L'ho trovata molto utile e per questo ho desiderato condividerla.|And so Little by little was born! The answer I needed. A small, kind app that helps you organise yourself effectively, keeps you company and reminds you to take care of all your dreams! I found it very useful and that's why I wanted to share it.
La creazione è totalmente amatoriale: se noti qualche difetto scrivimi e provvederò a sistemarla!|It was made entirely as a hobby: if you notice any flaw, write to me and I'll fix it!
Un abbraccio e in bocca al lupo per tutte le tue avventure!|A hug and good luck with all your adventures!
La tua panoramica|Your overview
Ogni tre mesi, e a capodanno per tutto l'anno, il tuo amico ti racconta com'è andata. Qui puoi rileggerla quando vuoi.|Every three months, and on New Year's Day for the whole year, your friend tells you how it went. Here you can read it again whenever you like.
Ultimi tre mesi|Last three months
Quest'anno|This year
GRAZIE!|THANKS!
Nuova cartella|New folder
Non ci sono ancora note. Scrivi la prima!|There are no notes yet. Write the first one!
Panoramica del ¤|Overview of ¤
Panoramica degli ultimi tre mesi|Overview of the last three months
Panoramica fino a oggi|Overview up to today
Guarda quanta strada hai fatto!|Look how far you've come!
¤, guarda quanta strada hai fatto!|¤, look how far you've come!
Umore medio|Average mood
In questo periodo non ho ancora abbastanza dati per dirti qualcosa: continua a segnare quello che fai e la prossima panoramica sarà più ricca.|In this period I don't have enough data yet to tell you anything: keep logging what you do and the next overview will be richer.
In questo periodo hai completato ¤ attività in ¤ giorni su ¤.|In this period you completed ¤ activities in ¤ days out of ¤.
Hai anche fatto ¤ attività extra, per ¤ in tutto.|You also did ¤ extra activities, ¤ in total.
Hai anche fatto ¤ attività extra.|You also did ¤ extra activities.
Quella che hai coltivato di più è «¤» (¤ volte).|The one you cultivated most is "¤" (¤ times).
Il tuo umore medio è stato ¤ su 5.|Your average mood was ¤ out of 5.
È più alto della tua media da quando usi l'app (¤).|It's higher than your average since you started using the app (¤).
È un po' più basso della tua media da quando usi l'app (¤).|It's a little lower than your average since you started using the app (¤).
È in linea con la tua media da quando usi l'app (¤).|It's in line with your average since you started using the app (¤).
Sei più costante del solito: nel ¤% dei giorni hai fatto qualcosa, contro il ¤% da quando usi l'app.|You are more consistent than usual: on ¤% of days you did something, versus ¤% since you started using the app.
È stato un periodo più calmo del solito: nel ¤% dei giorni hai fatto qualcosa, contro il ¤% da quando usi l'app.|It was a calmer period than usual: on ¤% of days you did something, versus ¤% since you started using the app.
Nelle valutazioni, il tuo benessere medio è ¤ su 100 e lo stress ¤ su 100.|In the ratings, your average wellbeing is ¤ out of 100 and stress ¤ out of 100.
Nelle valutazioni, il tuo benessere medio è ¤ su 100.|In the ratings, your average wellbeing is ¤ out of 100.
Sembrerebbe che «¤» ti faccia bene.|It seems "¤" does you good.
Sembrerebbe che «¤» ti pesi un po': magari concediti più respiro intorno.|It seems "¤" weighs on you a bit: maybe give yourself more breathing room around it.
Ti capita di saltare spesso «¤»: forse puoi alleggerirla o spostarla.|You often skip "¤": maybe you can lighten it or move it.
Continua a scegliere la faccina di ogni giorno: mi aiuta a capire come stai.|Keep choosing the face of each day: it helps me understand how you are.
Nel complesso sembra un periodo sereno: continua così, un passetto alla volta.|Overall it seems a serene period: keep going, one little step at a time.
Nel complesso è stato un periodo faticoso: ricordati di essere gentile con te e di chiedere una mano quando serve.|Overall it was a tiring period: remember to be kind to yourself and to ask for a hand when you need it.
Nel complesso è stato un periodo con alti e bassi, ed è del tutto normale. Ci sei, e questo conta.|Overall it was a period with ups and downs, which is perfectly normal. You're here, and that counts.
Giornate registrate nel periodo: ¤|Days logged in the period: ¤
Premi ancora indietro per uscire|Press back again to exit
Detta le attività con la voce|Dictate activities with your voice
Detta con la voce|Dictate with your voice
Le tue attività extra|Your extra activities
Quelle che hai aggiunto nei vari giorni. Toccane una per cambiarla.|The ones you added on the various days. Tap one to change it.
Non hai ancora aggiunto attività extra.|You haven't added any extra activities yet.
1 volta · ¤|1 time · ¤
¤ volte · ¤|¤ times · ¤
1 volta|1 time
¤ volte|¤ times
Tempo stimato (minuti)|Estimated time (minutes)
Il tempo cambia solo per le prossime volte, non per quelle già fatte.|The time changes only for the next times, not for those already done.
× Elimina le prossime volte|× Delete the next times
Tolgo questa attività extra dai giorni che devono ancora arrivare? Quelle già fatte restano nelle statistiche.|Remove this extra activity from the days still to come? Those already done stay in the statistics.
Sul calendario|On the calendar
Cambia il segno|Change the mark
Cosa vuoi mettere?|What do you want to add?
Un bollino colorato|A coloured dot
Un compleanno|A birthday
Per cosa? (facoltativo)|For what? (optional)
Di chi è?|Whose is it?
Si ripete ogni anno|Repeats every year
Il giorno stesso, alle 9|On the day, at 9
Il giorno prima, alle 9|The day before, at 9
Nessun bollino in questo giorno.|No dots on this day.
＋ Bollino o compleanno|＋ Dot or birthday
Scegli un giorno.|Choose a day.
Scrivi di chi è il compleanno.|Write whose birthday it is.
Tolgo questo segno dal calendario?|Remove this mark from the calendar?
Il tuo compleanno|Your birthday
Il giorno del tuo compleanno il tuo amico ti fa gli auguri, con tanti coriandoli.|On your birthday your friend wishes you well, with lots of confetti.
Prova i coriandoli|Try the confetti
Tanti auguri!|Happy birthday!
Tanti auguri, ¤!|Happy birthday, ¤!
Oggi è un giorno speciale: ti auguro un compleanno pieno di cose belle!|Today is a special day: I wish you a birthday full of lovely things!
Grazie di essere qui, un passetto alla volta.|Thank you for being here, one little step at a time.
Dimmi le attività|Tell me the activities
Per esempio: “yoga tre volte a settimana per mezz'ora, lettura ogni giorno venti minuti”.|For example: “yoga three times a week for half an hour, reading every day twenty minutes”.
Parla|Speak
Ti ascolto… tocca per fermare|I'm listening… tap to stop
Qui compare quello che dici. Puoi anche scrivere.|What you say appears here. You can also type.
AGGIUNGI|ADD
Qui il microfono non è disponibile: scrivi nel riquadro, oppure usa il microfono della tastiera del telefono.|The microphone isn't available here: type in the box, or use the microphone on your phone keyboard.
Qui il microfono non è disponibile: scrivi nel riquadro.|The microphone isn't available here: type in the box.
Per usare la voce devo avere il permesso di usare il microfono.|To use your voice I need permission to use the microphone.
Non ho sentito bene: riprova, oppure scrivi nel riquadro.|I didn't hear well: try again, or type in the box.
volte per|times per
giorno|day
settimana|week
mese|month
anno|year
min|min
Tempo libero|Free time
Oggi hai segnato più cose del tempo che hai a disposizione: magari rallenta un po'.|Today you've logged more things than the time you have: maybe slow down a little.
L'arco intero è il tempo che hai a disposizione oggi; la parte colorata è quella già occupata.|The whole arc is the time you have available today; the coloured part is what's already taken.
Ti mostro le cose essenziali e le proviamo insieme. Ci vuole un attimo.|I'll show you the essentials and we'll try them together. It only takes a moment.
Aggiungiamo la prima attività|Let's add your first activity
Tocca “Detta” oppure scrivi il nome di qualcosa che ti fa bene (per esempio Yoga), scegli quante volte e tocca SALVA. Io ti aspetto qui.|Tap “Dictate” or type the name of something good for you (for example Yoga), choose how often and tap SAVE. I'll wait here.
Qui trovi le cose di oggi. Con Fatto raccogli un fagiolino; se un giorno non va, le sposto io nei giorni dopo.|Here you find today's things. With Done you collect a little bean; if a day goes badly, I move them to the following days.
Provaci: tocca la faccina che somiglia alla tua giornata di oggi.|Give it a try: tap the face that looks like your day today.
La spesa, un giretto, lo studio: le aggiungi qui, fuori dal programma. Le ritrovi in “Le tue attività”.|Shopping, a stroll, studying: add them here, outside the schedule. You'll find them in “Your activities”.
Lavoro, lezioni, appuntamenti: gli orari che non si spostano. Il programma ci gira intorno.|Work, lessons, appointments: the times that don't move. The schedule works around them.
Tocca un giorno per vederlo. Da lì puoi mettere bollini colorati e compleanni.|Tap a day to see it. From there you can add coloured dots and birthdays.
Giardino, torte e grafici: vedi dove va il tuo tempo e come stai nei mesi.|Garden, pies and charts: see where your time goes and how you are over the months.
Dall'ingranaggio scegli il tuo amico, scrivi nome e compleanno e salva il backup dei dati.|From the gear choose your friend, write your name and birthday and save a backup of your data.
Toccami per ascoltare cosa noto. Tieni premuto su qualsiasi cosa e te la spiego. Buon raccolto!|Tap me to hear what I notice. Press and hold anything and I'll explain it. Happy harvest!
Salta questo passo|Skip this step
Come ti senti?|How do you feel?
Benessere percepito|Perceived wellbeing
Un evento|An event
Come si chiama l'evento?|What is the event called?
Scrivi come si chiama l'evento.|Write what the event is called.
Ripetizione|Repeat
Non si ripete|Doesn't repeat
Si ripete|Repeats
ogni|every
＋ Bollini / compleanni / eventi|＋ Dots / birthdays / events
Cerca un'attività sul calendario…|Search for an activity on the calendar…
Giorni in cui l'hai fatta: ¤|Days you did it: ¤
Non l'hai ancora fatta|You haven't done it yet
Le mie immagini|My images
＋ Aggiungi una mia immagine dalla galleria|＋ Add my own image from the gallery
× Togli questa immagine|× Remove this image
Tolgo questa immagine? Le attività che la usano torneranno a una creaturina.|Remove this image? Activities using it will go back to a little friend.
Non riesco ad aprire questa immagine.|I can't open this image.
Cibo e sport|Food and sport
Piccoli amici da coccolare|Little friends to cuddle
Le balenottere|The little whales
Qui riposa 1 piantina: ogni seme è un nuovo inizio.|1 little plant rests here: every seed is a new beginning.
Qui riposano ¤ piantine: ogni seme è un nuovo inizio.|¤ little plants rest here: every seed is a new beginning.
Energia (facoltativo)|Energy (optional)
Non indicata|Not specified
Consuma energia|Uses energy
Dà energia|Gives energy
Quanta energia? (da 1 a 100)|How much energy? (from 1 to 100)
La tua energia di oggi è al ¤%: sei in forma!|Your energy today is at ¤%: you're in good shape!
La tua energia di oggi è al ¤%: vai con calma.|Your energy today is at ¤%: take it easy.
La tua energia di oggi è al ¤%: concediti una pausa.|Your energy today is at ¤%: give yourself a break.
Pianta alta|Tall plant
Pianta imponente|Imposing plant
Pianta maestosa|Majestic plant
Famiglia di ¤ piante|Family of ¤ plants
Dati personali|Personal details
Calendario e feste|Calendar and holidays
Backup|Backup
Il giorno del tuo compleanno il tuo amico ti fa gli auguri e tutta l'app si veste d'arcobaleno.|On your birthday your friend wishes you well and the whole app dresses up in rainbow colours.
Scegli un suono carino, oppure usa un audio tuo.|Pick a cute sound, or use an audio of your own.
Il suono del mio amico|My friend's own sound
Carillon|Music box
Campanelle|Little bells
Bollicine|Bubbles
Arpa|Harp
Uccellino|Little bird
Stelline|Little stars
Mostra le feste sul calendario|Show holidays on the calendar
Feste di quale paese?|Holidays of which country?
Quello della lingua scelta|The one for the chosen language
Italia|Italy
Francia|France
Spagna|Spain
Germania|Germany
Cina|China
Regno Unito|United Kingdom
Stati Uniti|United States
Energia|Energy
Non cambia|No change
Mi ha consumato energia|It used up my energy
Mi ha dato energia|It gave me energy
Quanta?|How much?
Pausa in programma|Pause planned
Mancano circa ¤ prima di andare a dormire|About ¤ left before bedtime
È ancora notte: riposa pure|It's still night: keep resting
È ora di riposare|Time to rest
Manca pochissimo a quando vai a dormire|Almost time for bed
Che attività vuoi fare?|What activity do you want to do?
Con quale frequenza?|How often?
Vuoi aggiungere delle info o la salviamo così?|Do you want to add some details, or shall we save it like this?
Ti ascolto…|I'm listening…
Oppure scrivi qui|Or type here
Invia|Send
Aggiungi info|Add details
Salviamo così|Save it like this
Non ho capito il nome dell'attività: riprova.|I didn't catch the activity name: try again.
Prova con “tre volte a settimana” oppure “ogni giorno”.|Try “three times a week” or “every day”.
Dimmi “aggiungi info” oppure “salviamo così”.|Say “add details” or “save it like this”.
Qui il microfono non è disponibile: scrivi la risposta nel riquadro.|The microphone isn't available here: type your answer in the box.
Per usare la voce devo avere il permesso di usare il microfono: intanto puoi scrivere.|To use your voice I need permission to use the microphone: meanwhile you can type.
Non ho sentito bene: riprova, oppure scrivi.|I didn't hear well: try again, or type.
Ho aggiunto “¤”: la trovi in Attività.|I added “¤”: you'll find it in Activities.
Ho preparato la scheda: controlla, aggiungi quello che vuoi e tocca SALVA.|I've prepared the form: check it, add whatever you like and tap SAVE.
DIbisco|Hibiscus
Pothos|Pothos
Scongela|Thaw
congelata|frozen
è tutta raggrinzita|it's all shriveled up
Riposo|Rest
Oggi ti meriti almeno un'ora di riposo.|Today you deserve at least an hour of rest.
Energia ricevuta|Energy received
Detta|Dictate
Energia e abitudini|Energy and habits
Cosa ti consuma, cosa ti ricarica e come le tue abitudini si legano al tuo umore. Sono coincidenze nei tuoi dati, non certezze.|What drains you, what recharges you and how your habits relate to your mood. These are coincidences in your data, not certainties.
Cosa ti consuma di più|What drains you most
Cosa ti dà più energia|What gives you the most energy
Consigli e coincidenze|Tips and patterns
Non c'è ancora nessuna attività che consuma energia.|There is no activity that uses energy yet.
Non c'è ancora nessuna attività che dà energia.|There is no activity that gives energy yet.
Non ho ancora abbastanza dati: segna come fatte le attività con la loro energia e scegli la faccina del giorno.|I don't have enough data yet: mark activities as done with their energy and pick the day's face.
Fare «¤» e «¤» nello stesso giorno ti consuma di più: il bilancio dell'energia è ¤ contro ¤ negli altri giorni. Prova a separarle.|Doing "¤" and "¤" on the same day drains you more: the energy balance is ¤ versus ¤ on other days. Try separating them.
«¤» e «¤» nello stesso giorno ti consumano meno: il bilancio dell'energia è ¤ contro ¤ negli altri giorni. Funzionano bene insieme.|"¤" and "¤" on the same day drain you less: the energy balance is ¤ versus ¤ on other days. They work well together.
Nelle giornate piene (4 cose o più) l'energia ne risente: bilancio ¤ contro ¤ delle giornate leggere. Prova a distribuire meglio la settimana.|On full days (4 things or more) your energy suffers: balance ¤ versus ¤ on lighter days. Try spreading the week out better.
Nelle giornate piene l'umore è ¤ su 5, contro ¤ delle giornate più leggere.|On full days your mood is ¤ out of 5, versus ¤ on lighter days.
Quando fai «¤» per più giorni di fila l'umore sale: ¤ contro ¤ su 5 negli altri giorni in cui la fai.|When you do "¤" several days in a row your mood goes up: ¤ versus ¤ out of 5 on the other days you do it.
Quando fai «¤» per più giorni di fila l'umore scende: ¤ contro ¤ su 5 negli altri giorni in cui la fai. Forse conviene alternarla con un giorno di pausa.|When you do "¤" several days in a row your mood goes down: ¤ versus ¤ out of 5 on the other days you do it. Maybe alternate it with a rest day.
Nelle settimane in cui fai «¤» spesso (¤ volte o più) l'umore è più alto: ¤ contro ¤ su 5. Ti fa bene la costanza.|In weeks when you do "¤" often (¤ times or more) your mood is higher: ¤ versus ¤ out of 5. Being consistent does you good.
Nelle settimane in cui fai «¤» spesso (¤ volte o più) l'umore è più basso: ¤ contro ¤ su 5. Forse è meglio farla meno spesso.|In weeks when you do "¤" often (¤ times or more) your mood is lower: ¤ versus ¤ out of 5. Maybe do it less often.
Nei giorni in cui salti «¤» l'umore è più basso: ¤ contro ¤ su 5 quando la fai. Sembra che ti manchi.|On days when you skip "¤" your mood is lower: ¤ versus ¤ out of 5 when you do it. It seems you miss it.
Nei giorni in cui salti «¤» l'umore è più alto: ¤ contro ¤ su 5 quando la fai. Forse ti pesa e puoi alleggerirla.|On days when you skip "¤" your mood is higher: ¤ versus ¤ out of 5 when you do it. Maybe it weighs on you and you can lighten it.
Durante la pausa di «¤» l'umore è stato più basso: ¤ contro ¤ nel resto del tempo. Forse ti mancava.|During the break from "¤" your mood was lower: ¤ versus ¤ the rest of the time. Maybe you missed it.
Durante la pausa di «¤» l'umore è stato più alto: ¤ contro ¤ nel resto del tempo. Forse la pausa ti ha fatto bene.|During the break from "¤" your mood was higher: ¤ versus ¤ the rest of the time. Maybe the break did you good.
Nei giorni di pausa di «¤» hai più energia: bilancio ¤ contro ¤ nel resto del tempo.|On the break days from "¤" you have more energy: balance ¤ versus ¤ the rest of the time.
Tieni premuto per cambiare le date della pausa|Press and hold to change the dates of the break
Tieni premuto «In pausa fino al…» su un'attività sospesa, oppure tocca la matita qui sotto, per cambiare le date.|Press and hold "On break until…" on a paused activity, or tap the pencil below, to change the dates.
Pause salvate|Saved breaks
Nessuna pausa salvata.|No saved breaks.
Pause passate|Past breaks
senza fine|no end date
In corso|Ongoing
Modifica la pausa|Edit the break
La pausa è già iniziata: puoi cambiare solo la data di fine.|The break has already started: you can only change the end date.
Riprendi ora|Resume now
Sonno e telefono|Sleep and phone
Salva in automatico quando vado a dormire e quando mi sveglio|Save automatically when I go to bed and when I wake up
Nell'app installata uso l'ultimo spegnimento dello schermo e la prima accensione. Dal browser uso l'ultima e la prima volta che apri l'app: è un'approssimazione.|In the installed app I use the last screen-off and the first screen-on. In the browser I use the last and first time you open the app: it is an approximation.
Correggi l'ultima notte|Fix last night
A letto alle|In bed at
Sveglia alle|Wake-up at
Salva la notte|Save the night
Controlla l'uso delle app|Track app usage
Scegli tu le app da controllare (per esempio Instagram o WhatsApp). Il telefono me le mostra e io le conto ogni giorno. Funziona solo nell'app Android installata e chiede il permesso speciale «Accesso ai dati di utilizzo».|You choose which apps to track (for example Instagram or WhatsApp). The phone shows them to me and I count them every day. It only works in the installed Android app and asks for the special permission “Usage access”.
Scegli le app|Choose apps
Nessuna app scelta.|No apps chosen.
App controllate: |Tracked apps: 
Questa funzione legge i dati del telefono e funziona solo nell'app Android installata, non dal browser.|This feature reads phone data and only works in the installed Android app, not from the browser.
Scrivi entrambi gli orari.|Enter both times.
Non c'è ancora nessuna notte salvata.|There is no saved night yet.
Come dormi e quanto usi il telefono, messi accanto al tuo umore. Sono coincidenze nei tuoi dati, non certezze.|How you sleep and how much you use your phone, next to your mood. These are coincidences in your data, not certainties.
Come dormi|How you sleep
Uso delle app|App usage
Media al giorno.|Daily average.
Non ci sono ancora notti salvate: attiva il salvataggio automatico nelle impostazioni o scrivi tu gli orari.|There are no saved nights yet: turn on automatic saving in settings or write the times yourself.
Non ci sono ancora dati sull'uso delle app: attivali nelle impostazioni (serve l'app Android).|There is no app usage data yet: turn it on in settings (the Android app is needed).
Sonno medio: ¤ ore in ¤ notti|Average sleep: ¤ hours over ¤ nights
Dormi in media ¤ ore a notte: è un po' poco, e lo tengo in conto quando propongo il riposo.|You sleep ¤ hours a night on average: it's a little low, and I take it into account when I suggest rest.
Dopo una notte corta (meno di 6 ore) l'umore è più basso: ¤ contro ¤ su 5 dopo una notte di 7 ore o più. Prova ad andare a letto un po' prima.|After a short night (under 6 hours) your mood is lower: ¤ versus ¤ out of 5 after a night of 7 hours or more. Try going to bed a bit earlier.
Nei giorni in cui usi molto «¤» (più di ¤ minuti) l'umore è più basso: ¤ contro ¤ su 5. Magari prova a ridurlo.|On days when you use "¤" a lot (more than ¤ minutes) your mood is lower: ¤ versus ¤ out of 5. Maybe try cutting down.
Nei giorni in cui usi molto «¤» (più di ¤ minuti) l'umore è più alto: ¤ contro ¤ su 5.|On days when you use "¤" a lot (more than ¤ minutes) your mood is higher: ¤ versus ¤ out of 5.
Non ho ancora abbastanza dati per dirti qualcosa.|I don't have enough data yet to tell you anything.
Hai dormito poco: oggi ti meriti almeno un'ora di riposo.|You slept little: today you deserve at least an hour of rest.
Guida ai pannelli|Guide to the panels
Qui trovi la giornata: i fagiolini (le attività da coltivare) da spuntare, le attività extra e gli impegni obbligatori. Sotto c'è il grafico del tempo occupato con il conto alla rovescia fino all'ora di dormire. Quando spunti qualcosa il tuo amico annaffia la pianta e puoi dire com'è andata. Se la giornata è molto faticosa compare il riposo.|Here you find the day: the beans (activities to cultivate) to tick off, the extra activities and the fixed commitments. Below is the chart of busy time with a countdown to bedtime. When you tick something your friend waters the plant and you can say how it went. If the day is very tiring, rest appears.
Il mese con i fagiolini e la faccina di ogni giorno. Tocca un giorno per aprirlo, vedere il programma e aggiungere bollini, compleanni ed eventi, anche ripetuti. Le feste del paese scelto colorano tutto il quadrante. Con la ricerca trovi dove cade un'attività.|The month with the beans and the face of each day. Tap a day to open it, see the schedule and add dots, birthdays and events, even repeating ones. The holidays of the chosen country colour the whole day square. With search you find where an activity falls.
Qui crei le attività da coltivare, con frequenza, durata, momento della giornata, categoria ed energia (se consumano o danno). Ci sono poi le attività extra, le cose da fare in futuro e gli impegni obbligatori con i loro orari. Puoi sospendere per un periodo, archiviare, e modificare le pause salvate.|Here you create the activities to cultivate, with frequency, duration, time of day, category and energy (whether they use or give it). Then there are the extra activities, things to do in the future and fixed commitments with their times. You can pause for a period, archive, and edit the saved pauses.
Distribuisce le attività nella settimana tenendo conto degli impegni, della durata e dell'energia, così le giornate restano equilibrate. Puoi ridistribuire tutto, scegliere a mano, vedere il carico di ogni giorno e i prossimi sette giorni, e spostare le attività trascinandole.|It spreads the activities across the week taking into account commitments, duration and energy, so days stay balanced. You can redistribute everything, choose by hand, see each day's load and the next seven days, and move activities by dragging them.
Le tue statistiche: fagiolini raccolti, giardino (una pianta per attività, che cresce quando la fai, appassisce se la salti a lungo in proporzione al suo ritmo e si congela in pausa), tempo per categoria, umore, best e worst, energia e abitudini, sonno e telefono, panoramica e backup. Tieni premuto un nome nelle barre per vedere i grafici di quell'attività.|Your statistics: beans harvested, garden (one plant per activity, which grows when you do it, wilts if you skip it for long in proportion to its rhythm and freezes during a break), time per category, mood, best and worst, energy and habits, sleep and phone, overview and backup. Press and hold a name in the bars to see that activity's charts.
Una pagina per ogni giorno, con i tuoi ricordi e le foto. Sfoglia con le frecce o con il dito, tocca la data per andare a un altro giorno. Ogni tanto il tuo amico ti ripropone un ricordo del passato.|A page for each day, with your memories and photos. Browse with the arrows or your finger, tap the date to go to another day. Every now and then your friend brings back a memory from the past.
Pensieri veloci e liste da spuntare, organizzati in cartelle. Non occupano tempo nel programma.|Quick thoughts and lists to tick off, organised in folders. They don't take up time in the schedule.
Lingua, dati personali (nome, compleanno, ritmo, backup), il tuo amico e i suoi saluti, musica e suoni, attività riservate, calendario e feste, sonno e telefono, tutorial e feedback.|Language, personal data (name, birthday, rhythm, backup), your friend and their greetings, music and sounds, private activities, calendar and holidays, sleep and phone, tutorial and feedback.
Cosa ho notato|What I noticed
Non ho ancora trovato niente di chiaro: servono più giorni di dati. Meglio pochi consigli solidi che tanti casuali.|I haven't found anything clear yet: more days of data are needed. Better a few solid tips than many random ones.
Attività insieme|Activities together
Giornate piene|Full days
Giorni di fila|Days in a row
Quante volte a settimana|Times per week
Quando la salti|When you skip it
Quando la fai|When you do it
Durante una pausa|During a break
Altri giorni|Other days
Giornate leggere|Light days
¤ volte a settimana o più|¤ times a week or more
Meno spesso|Less often
Nel resto del tempo|The rest of the time
Umore|Mood
Basato su ¤ giorni|Based on ¤ days
Cosa provare:|What to try:
Prova a metterle in giorni diversi.|Try putting them on different days.
Funzionano bene insieme: puoi abbinarle.|They work well together: you can pair them.
Prova a distribuire meglio la settimana.|Try spreading the week out better.
Tenere il ritmo ti fa bene.|Keeping the rhythm does you good.
Prova ad alternarla con un giorno di pausa.|Try alternating it with a rest day.
Ti fa bene la costanza.|Being consistent does you good.
Forse è meglio farla meno spesso.|Maybe it's better to do it less often.
Sembra che ti manchi: proteggi questo momento.|It seems you miss it: protect this time.
Forse ti pesa: prova ad alleggerirla.|Maybe it weighs on you: try making it lighter.
Forse ti mancava: valuta di riprenderla.|Maybe you missed it: consider restarting it.
La pausa ti ha fatto bene: puoi tenerla più leggera.|The break did you good: you can keep it lighter.
4 cose o più in un giorno|4 things or more in a day
Aspetto|Appearance
Grandezza dei testi|Text size
Predefinita|Default
Font|Font
Nunito (predefinito)|Nunito (default)
Leggibile (Atkinson Hyperlegible)|Easy to read (Atkinson Hyperlegible)
Con grazie (Lora)|With serifs (Lora)
A mano (Patrick Hand)|Handwritten (Patrick Hand)
Di sistema|System font
Così si leggono i tuoi testi.|This is how your texts look.
I caratteri si scaricano la prima volta che sei online; senza connessione l'app usa un carattere simile.|Fonts download the first time you're online; without a connection the app uses a similar one.
Tema|Theme
Automatico (cambia con la stagione)|Automatic (changes with the season)
Primavera|Spring
Estate|Summer
Autunno|Autumn
Inverno|Winter
Con «Automatico» i colori e il giardino cambiano da soli con la stagione: primavera dal 20 marzo, estate dal 21 giugno, autunno dal 23 settembre, inverno dal 21 dicembre. Il tema standard resta quello di sempre.|With "Automatic" the colours and the garden change by themselves with the season: spring from 20 March, summer from 21 June, autumn from 23 September, winter from 21 December. The standard theme stays the one you know.
Tema notturno|Night theme
Spento|Off
Automatico (la sera e la notte)|Automatic (evening and night)
Sempre acceso|Always on
Fagiolini: sono le attività da coltivare di oggi. Spunta quando le fai: il tuo amico annaffia la pianta e ricevi un fagiolino.|Beans: today's activities to grow. Tick them when done: your friend waters the plant and you get a bean.
Impegni obbligatori: sono gli orari fissi della settimana, come lavoro o scuola. Puoi spostarli solo per oggi senza cambiare gli altri giorni.|Fixed commitments: the set times of your week, like work or school. You can move them for today only without changing other days.
Attività extra: le cose che fai senza averle programmate. Le aggiungi da «Attività extra del giorno» e contano nel tempo della giornata.|Extra activities: things you do without planning them. Add them from «Extra activities of the day»; they count towards the day's time.
Linea della giornata: più si colora, più la giornata è piena. Verde scuro impegni, verde medio attività, verde chiaro extra, dorato viaggi. Diventa rossa se è molto piena.|Day line: the more it fills, the fuller the day. Dark green is commitments, mid green activities, light green extras, gold travel. It turns red when very full.
Com'è andata: barrette facoltative da 0 a 100 (benessere, stress, energia e altre) che puoi muovere dopo ogni attività. Salvo solo quelle che tocchi, e alimentano statistiche e consigli.|How did it go: optional sliders from 0 to 100 (wellbeing, stress, energy and more) after each activity. I only save the ones you move, and they feed your statistics and advice.
Faccina del giorno: l'umore di oggi da 1 a 5. Con il tempo diventa il grafico dell'umore e serve a capire cosa ti fa stare meglio.|Face of the day: today's mood from 1 to 5. Over time it becomes the mood chart and helps work out what makes you feel better.
Il mese: ogni giorno mostra la faccina, i fagiolini raccolti, i puntini degli impegni e delle attività extra.|The month: each day shows the face, the beans collected, and dots for commitments and extra activities.
Giorno aperto: tocca un giorno per vedere il programma, cambiare lo stato delle attività e aggiungere bollini, compleanni ed eventi, anche ripetuti.|Open day: tap a day to see its schedule, change the state of activities and add marks, birthdays and events, even repeating ones.
Feste: le feste dei paesi che scegli nelle impostazioni colorano tutto il quadrante, ognuna con il suo colore. Puoi tenere più calendari insieme.|Holidays: the holidays of the countries you choose in settings colour the whole square, each with its own colour. You can keep several calendars together.
Pause: i giorni in cui un'attività è in pausa non contano come saltati. Se modifichi l'inizio o la fine di una pausa, il calendario si aggiorna.|Breaks: days when an activity is paused do not count as skipped. If you change the start or end of a break, the calendar updates.
Ricerca: scrivi il nome di un'attività e il calendario evidenzia i giorni in cui cade.|Search: type an activity's name and the calendar highlights the days it falls on.
Attività da coltivare: scegli frequenza, durata, momento della giornata, categoria ed energia (se consuma o dà energia). Ognuna ha la sua pianta nel giardino.|Activities to grow: choose frequency, duration, time of day, category and energy (whether it drains or gives energy). Each has its own plant in the garden.
Impegni obbligatori: attività fisse con il loro orario, ripetute ogni settimana. Il planner ci lavora intorno.|Fixed commitments: set activities with their time, repeated every week. The planner works around them.
Extra e cose da fare: le attività extra sono cose già fatte o occasionali. Le cose da fare in futuro sono promemoria che non occupano tempo nel programma.|Extras and to-dos: extra activities are things already done or occasional. Future to-dos are reminders that take no time in the schedule.
Pausa, archivio e orari: sospendi per un periodo (per esempio le vacanze), archivia per toglierla senza cancellarla. Le pause salvate si modificano, anche nella data di inizio.|Breaks, archive and times: pause for a while (for example a holiday), or archive to remove without deleting. Saved breaks can be edited, including the start date.
Attività riservate: nelle impostazioni puoi nasconderle quando mostri l'app a qualcuno.|Private activities: in settings you can hide them when showing the app to someone.
Distribuzione: mette le attività nella settimana tenendo conto di impegni, durata, momento preferito ed energia, così le giornate restano equilibrate.|Distribution: places activities across the week considering commitments, duration, preferred time and energy, so days stay balanced.
Carico giornaliero e prossimi 7 giorni: mostrano quanto è piena ogni giornata. Le attività si possono trascinare o spostare a mano.|Daily load and next 7 days: show how full each day is. Activities can be dragged or moved by hand.
Fare insieme: due attività possono sovrapporsi. Il tempo conta una sola volta (quello della più lunga) e l'app osserva se farle insieme ti fa stare meglio o peggio.|Doing together: two activities can overlap. Time counts once (the longer one), and the app checks whether doing them together makes you feel better or worse.
Il tuo raccolto: i numeri del periodo scelto, cioè fagiolini raccolti, attività extra e giorni attivi.|Your harvest: the numbers for the chosen period: beans collected, extra activities and active days.
Giardino: una pianta per attività. Cresce quando la fai, appassisce se la salti a lungo rispetto al suo ritmo e si congela mentre è in pausa. Cambia con le stagioni.|Garden: one plant per activity. It grows when you do it, wilts if you skip it for long compared with its rhythm, and freezes while paused. It changes with the seasons.
Attività coltivate: quante volte hai fatto ogni attività rispetto a quelle previste. Tieni premuto un nome per vedere il grafico di quell'attività.|Activities grown: how many times you did each activity compared with those planned. Press and hold a name to see that activity's chart.
Tempo per categoria e Tutto il tuo tempo: grafici a torta di come ripartisci il tempo tra le categorie (extra) o tra tutto quello che fai.|Time by category and All your time: pie charts of how you split time between categories (extras) or everything you do.
Grafico dell'umore: la media delle faccine da 1 a 5 nel tempo. «In questo periodo» riassume in una frase come sei andato/a.|Mood chart: the average of the faces from 1 to 5 over time. «In this period» sums up in a sentence how you have been.
Best e worst: le attività con il benessere medio più alto e più basso tra le tue valutazioni. Servono alcune valutazioni per ciascuna per comparire.|Best and worst: the activities with the highest and lowest average wellbeing in your ratings. Each needs a few ratings to appear.
Sonno e telefono: ore medie di sonno, confronto tra notti corte e lunghe e umore, e quanto usi le app scelte rispetto al tuo umore.|Sleep and phone: average hours of sleep, short versus long nights against mood, and how much you use the apps you chose against your mood.
Energia e abitudini: cosa ti consuma di più e cosa ti dà più energia, dalle tue valutazioni. «Cosa ho notato» mostra pochi consigli ben fatti, ognuno con i numeri a confronto. Compaiono solo con abbastanza giorni di dati e differenze nette.|Energy and habits: what drains you most and what gives you most energy, from your ratings. «What I noticed» shows a few well-built tips, each with the numbers compared. They only appear with enough days of data and clear differences.
Panoramica e dati: a ogni cambio di trimestre trovi un riepilogo. In «I tuoi dati» salvi e ripristini il backup, foto comprese.|Overview and data: at each change of quarter you get a summary. In «Your data» you save and restore the backup, photos included.
Pagine: una pagina per ogni giorno, con ricordi e foto. Sfoglia con le frecce o con il dito e tocca la data per andare a un altro giorno.|Pages: one page per day, with memories and photos. Flip with the arrows or your finger and tap the date to go to another day.
Foto: vengono copiate dentro l'app, quindi restano anche se le sposti o le cancelli dal telefono. Sono incluse nel backup.|Photos: they are copied inside the app, so they stay even if you move or delete them from the phone. They are included in the backup.
Ricordi dal passato: ogni tanto il tuo amico ti ripropone un ricordo di un altro giorno.|Memories from the past: now and then your friend shows you a memory from another day.
Note e liste: pensieri veloci e liste da spuntare, organizzati in cartelle. Non occupano tempo nel programma.|Notes and lists: quick thoughts and tick lists, organised in folders. They take no time in the schedule.
Dati personali: nome, compleanno, il tuo ritmo (sveglia, sonno e fasce senza attività), sonno automatico, calendario e feste e backup.|Personal data: name, birthday, your rhythm (wake-up, sleep and quiet slots), automatic sleep, calendar and holidays, and backup.
Attività: le barrette si aprono da sole o no, categorie, attività riservate e uso del telefono (scegli le app da controllare; serve l'app Android e un permesso speciale che dai a mano).|Activities: sliders open by themselves or not, categories, private activities and phone use (choose the apps to track; needs the Android app and a special permission you grant by hand).
Aspetto e suoni: grandezza dei testi, font, tema delle stagioni o automatico, tema notturno, musica e suoni. Durante le feste l'app si addobba da sola.|Look and sounds: text size, font, seasonal or automatic theme, night theme, music and sounds. During holidays the app decorates itself.
Spiegazioni: tieni premuto per 2 secondi su qualsiasi pulsante o riquadro e il tuo amico ti spiega a cosa serve.|Explanations: press and hold any button or box for 2 seconds and your friend explains what it does.
Tieni premuto per 2 secondi su qualsiasi pulsante o riquadro: il tuo amico ti spiega a cosa serve.|Press and hold any button or box for 2 seconds: your friend explains what it does.
Cosa ti consuma: le attività con il punteggio di energia più basso nelle tue valutazioni, in ore e in quanto pesano.|What drains you: the activities with the lowest energy score in your ratings, in hours and in how heavy they are.
Cosa ti dà energia: quelle con il punteggio più alto.|What gives you energy: those with the highest score.
Cosa ho notato: pochi consigli, ognuno con i numeri a confronto. Vengono da coppie fatte insieme, giorni di fila, pause e attività saltate spesso.|What I noticed: a few tips, each with the numbers compared. They come from pairs done together, consecutive days, breaks and often-skipped activities.
Sono coincidenze nei tuoi dati, non per forza cause: servono almeno 4 giorni di dati e una differenza netta.|They are coincidences in your data, not necessarily causes: they need at least 4 days of data and a clear difference.
Sonno: le barre mostrano le ore delle ultime notti; sotto le 6 ore diventano arancioni.|Sleep: the bars show hours for the last nights; under 6 hours they turn orange.
Uso delle app: i minuti medi al giorno delle app che hai scelto.|App use: the average daily minutes of the apps you chose.
Consigli: confronto l'umore dopo notti corte e lunghe e nei giorni di uso alto o basso di un'app.|Tips: I compare mood after short and long nights and on days of high or low use of an app.
Best: le attività con il benessere medio più alto nelle tue valutazioni.|Best: the activities with the highest average wellbeing in your ratings.
Worst: quelle con il benessere medio più basso, da tenere d'occhio.|Worst: those with the lowest average wellbeing, worth watching.
Servono alcune valutazioni per ogni attività. Sono coincidenze nei tuoi dati, non per forza cause.|Each activity needs a few ratings. They are coincidences in your data, not necessarily causes.
Scala: da 0, per niente, a 100, tantissimo.|Scale: from 0, not at all, to 100, very much.
Salvataggio: salvo solo le barrette che muovi, le altre restano vuote.|Saving: I only save the sliders you move; the others stay empty.
A cosa servono: alimentano Best e worst, Energia e abitudini e i consigli sulle attività.|What they are for: they feed Best and worst, Energy and habits and the advice on activities.
Piante: ogni attività è una pianta; scorri per esplorare e tocca una pianta per conoscerla.|Plants: each activity is a plant; scroll to explore and tap a plant to learn about it.
Crescita: ogni Fatto la annaffia e la fa crescere. Se la salti a lungo rispetto al suo ritmo appassisce.|Growth: each Done waters it and makes it grow. If you skip it for long compared with its rhythm it wilts.
Pausa e stagioni: in pausa la pianta si congela e non appassisce. Il giardino cambia con le stagioni.|Breaks and seasons: during a break the plant freezes and does not wilt. The garden changes with the seasons.
Cosa sono: giorni in cui le attività scelte sono in pausa. Non contano come saltate e le piante non appassiscono.|What they are: days when the chosen activities are on break. They do not count as skipped and the plants do not wilt.
Modificarle: tocca una pausa per cambiare inizio e fine, oppure riprendere subito. Il calendario e il programma si aggiornano.|Editing: tap a break to change its start and end, or to resume now. The calendar and the schedule update.
Periodi di pausa|Break periods
Come si legge: più la linea si colora, più la giornata è piena.|How to read it: the more the line fills, the fuller the day.
Colori: verde scuro impegni obbligatori, verde medio attività da coltivare, verde chiaro attività extra, dorato viaggi.|Colours: dark green fixed commitments, mid green activities to grow, light green extra activities, gold travel.
Rossa: la giornata è molto piena. Quasi vuota: è una giornata di relax.|Red: the day is very full. Almost empty: it's a relaxing day.
Tempo riservato: tengo già da parte il tempo per dormire e mangiare.|Reserved time: I already set aside time for sleeping and eating.
Uso del telefono|Phone use
Sonno|Sleep
Puoi tenere più calendari insieme: spunta tutti i paesi che vuoi. Se non ne scegli nessuno, uso quello della lingua.|You can keep several calendars together: tick all the countries you like. If you pick none, I use the one for your language.
Addobba l'app durante le feste (Natale, Pasqua, Capodanno con i fuochi d'artificio...)|Decorate the app during holidays (Christmas, Easter, New Year with fireworks...)
Cerca un'app|Search for an app
L'app installata sul telefono è una versione vecchia e non ha ancora questa funzione. Installa l'ultima versione dell'app e riprova.|The app installed on your phone is an old version and does not have this feature yet. Install the latest version of the app and try again.
Manca il permesso «Accesso ai dati di utilizzo». Si attiva a mano: nelle impostazioni di Android cerca Little by Little e accendi il permesso, poi torna qui.|The "Usage access" permission is missing. It is turned on by hand: in Android settings find Little by Little and switch the permission on, then come back here.
Non sono riuscita a leggere i dati del telefono. Riprova tra un attimo.|I couldn't read the phone's data. Try again in a moment.
Android vuole che tu dia il permesso a mano: si apre la pagina «Accesso ai dati di utilizzo». Cerca Little by Little, accendi l'interruttore e poi torna nell'app. I dati restano solo sul tuo telefono.|Android wants you to grant the permission by hand: the "Usage access" page opens. Find Little by Little, switch it on and come back to the app. The data stays only on your phone.
La salti spesso|You often skip it
Fatta|Done
Volte|Times
mattina|morning
pomeriggio|afternoon
sera|evening
Non ho ancora tue valutazioni di questa attività: dopo averla fatta muovi le barrette di Com'è andata, così capisco se ti fa stare bene.|I don't have your ratings for this activity yet: after doing it, move the How did it go sliders so I can tell whether it makes you feel good.
Quando la fai il benessere medio è ¤ su 100: vale la pena ritagliarle un po' di tempo.|When you do it your average wellbeing is ¤ out of 100: it's worth carving out some time for it.
Nei dati non vedo un motivo chiaro: chiediti cosa te la fa saltare (stanchezza, poco tempo, altro) e prova a darle uno spazio fisso.|I see no clear reason in the data: ask yourself what makes you skip it (tiredness, little time, something else) and try giving it a fixed slot.
Quando la fai il benessere medio è solo ¤ su 100: forse ti pesa. Prova ad alleggerirla, con meno volte o meno tempo.|When you do it your average wellbeing is only ¤ out of 100: maybe it weighs on you. Try lightening it, with fewer times or less time.
Nei giorni in cui c'è anche «¤» la salti più spesso (¤% contro ¤%): prova a tenerle in giorni diversi.|On days when «¤» is also there you skip it more often (¤% versus ¤%): try keeping them on different days.
La salti soprattutto nei giorni pieni (in media ¤ attività contro ¤ quando la fai): prova a collocarla in un giorno più tranquillo.|You mostly skip it on full days (on average ¤ activities versus ¤ when you do it): try placing it on a calmer day.
La salti soprattutto di ¤ (¤% delle volte): prova a collocarla in un altro giorno della settimana.|You mostly skip it on ¤ (¤% of the time): try placing it on another day of the week.
La salti soprattutto di §: prova a metterla in un altro momento della giornata, di solito la fai di §.|You mostly skip it in the §: try putting it at another time of day; you usually do it in the §.
Nei giorni in cui fai anche «¤» ti senti meglio (benessere ¤ contro ¤ su 100): prova ad abbinarle.|On days when you also do «¤» you feel better (wellbeing ¤ versus ¤ out of 100): try pairing them.
Nei giorni in cui fai anche «¤» il benessere scende (¤ contro ¤ su 100): meglio tenerle in momenti diversi.|On days when you also do «¤» wellbeing drops (¤ versus ¤ out of 100): better keep them at different times.
Forse ti mancavano: valuta di riprenderle.|Maybe you missed them: consider restarting them.
La pausa ti ha fatto bene: puoi tenerle più leggere.|The break did you good: you can keep them lighter.
Ti capita di saltare spesso «¤»: in Energia e abitudini trovi qualche spunto sul perché.|You often skip "¤": in Energy and habits you'll find some ideas about why.
Invia il feedback|Send feedback
Sto inviando...|Sending...
Grazie! Il tuo messaggio è arrivato.|Thank you! Your message has arrived.
Non sono riuscita a inviarlo: controlla la connessione e riprova, oppure usa Copia il messaggio.|I couldn't send it: check your connection and try again, or use Copy the message.
Qui non riesco a inviarlo da sola: usa Copia il messaggio e scrivimi.|I can't send it by myself here: use Copy the message and write to me.
Il messaggio arriva direttamente a noi, firmato con un numero anonimo: non serve la tua email.|The message reaches us directly, signed with an anonymous number: we don't need your email.
Morbido (Quicksand)|Soft (Quicksand)
Tondo e giocoso (Fredoka)|Round and playful (Fredoka)
Rotondo (Comfortaa)|Rounded (Comfortaa)
Moderno (Poppins)|Modern (Poppins)
Da libro (Merriweather)|Bookish (Merriweather)
Elegante (Playfair Display)|Elegant (Playfair Display)
Scritto veloce (Caveat)|Quick handwriting (Caveat)
Corsivo (Dancing Script)|Script (Dancing Script)
`;
// le lingue dell'app: l'italiano è l'originale, per le altre c'è un dizionario
const LANGUAGES={it:"Italiano",en:"English",fr:"Français",es:"Español",de:"Deutsch",zh:"中文（普通话）"};
const LOCALES={it:"it-IT",en:"en-GB",fr:"fr-FR",es:"es-ES",de:"de-DE",zh:"zh-CN"};
const lang=()=>LANGUAGES[data.lang]?data.lang:"it";
const locale=()=>LOCALES[lang()];
const flat=s=>s.replace(/\s+/g," ").trim();
const EN=new Map(), EN_RULES=[];   // il dizionario della lingua scelta (in origine solo inglese)
const otherText=window.LANG_TEXT?.[lang()]?.trim().split("\n");
EN_TEXT.trim().split("\n").forEach((line,index)=>{
  const cut=line.indexOf("|"), it=flat(line.slice(0,cut)), en=(otherText?otherText[index]:line.slice(cut+1)).trim();
  if(!/[§¤]/.test(it)) { if(!EN.has(it)) EN.set(it,en); return; }
  const kinds=it.match(/[§¤]/g);
  const re=new RegExp("^"+it.split(/[§¤]/).map(p=>p.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("((?:(?! · ).)+?)")+"$");   // una parte non scavalca mai il " · "
  EN_RULES.push({re,kinds,en,counter:it==="¤ di ¤",weight:it.replace(/[§¤]/g,"").length});
});
EN_RULES.sort((a,b)=>b.weight-a.weight);   // prima le frasi più precise
function frequencyEN(s) {
  const m=s.match(/^(\d+) (volta|volte) ogni (?:(\d+) )?(giorno|giorni|settimana|settimane|mese|mesi|anno|anni)$/);
  if(!m) return null;
  const unit={gio:0,set:1,mes:2,ann:3}[m[4].slice(0,3)], times=m[1], every=m[3], pick=list=>list[unit];
  switch(lang()) {
    case "fr": return `${times} fois ${every?`${unit===1?"toutes les":"tous les"} ${every} ${pick(["jours","semaines","mois","ans"])}`:`par ${pick(["jour","semaine","mois","an"])}`}`;
    case "es": return `${times} ${times==="1"?"vez":"veces"} ${every?`cada ${every} ${pick(["días","semanas","meses","años"])}`:`por ${pick(["día","semana","mes","año"])}`}`;
    case "de": return `${times}-mal ${every?`alle ${every} ${pick(["Tage","Wochen","Monate","Jahre"])}`:`pro ${pick(["Tag","Woche","Monat","Jahr"])}`}`;
    case "zh": return `每${every?every+pick(["天","周","个月","年"]):pick(["天","周","月","年"])}${times}次`;
  }
  const word=pick(["day","week","month","year"]);
  return `${times==="1"?"once":times==="2"?"twice":times+" times"} every ${every?`${every} ${word}s`:word}`;
}
// la frase "Oggi ci sono: ..." si compone a pezzi
const TODAY_WORDS={
  en:{parts:["fixed commitments","activities to grow","extra activities","travel"],days:["a full day","a balanced day","a relaxing day"],has:(l,d)=>`Today: ${l}. It's ${d}.`,none:d=>`There's nothing today yet. It's ${d}.`},
  fr:{parts:["obligations","activités à cultiver","activités en plus","trajets"],days:["une journée chargée","une journée équilibrée","une journée détente"],has:(l,d)=>`Aujourd'hui : ${l}. C'est ${d}.`,none:d=>`Il n'y a encore rien aujourd'hui. C'est ${d}.`},
  es:{parts:["compromisos","actividades por cultivar","actividades extra","viajes"],days:["un día lleno","un día equilibrado","un día de relax"],has:(l,d)=>`Hoy hay: ${l}. Es ${d}.`,none:d=>`Hoy todavía no hay nada. Es ${d}.`},
  de:{parts:["feste Termine","Aktivitäten","Zusatzaktivitäten","Wege"],days:["ein voller Tag","ein ausgewogener Tag","ein entspannter Tag"],has:(l,d)=>`Heute: ${l}. Es ist ${d}.`,none:d=>`Heute steht noch nichts an. Es ist ${d}.`},
  zh:{parts:["固定安排","培养中的活动","额外活动","路上时间"],days:["充实的一天","均衡的一天","放松的一天"],has:(l,d)=>`今天有：${l}。这是${d}。`,none:d=>`今天还什么都没有。这是${d}。`}
};
function toEnglish(text) {   // null = non so tradurlo
  const s=flat(text);
  if(!s) return null;
  if(EN.has(s)) return EN.get(s);
  const freq=frequencyEN(s);
  if(freq) return freq;
  const friendCall=Object.values(VOICES).find(v=>s.startsWith(v.call+" "));
  if(friendCall) { const rest=s.slice(friendCall.call.length+1); return friendCall[lang()]+" "+(toEnglish(rest)??rest); }
  const today=s.match(/^(Oggi ci sono: (.+?)\.|Oggi non c'è ancora niente\.) È (.+)\.$/);
  if(today) {
    const words=TODAY_WORDS[lang()];
    const list=today[2]&&["impegni obbligatori","attività da coltivare","attività extra","viaggi"].reduce((t,name,i)=>t.replace(name,words.parts[i]),today[2]);
    const level={"una giornata piena":0,"una giornata equilibrata":1,"una giornata di relax":2}[today[3]];
    const day=words.days[level]??today[3];
    return list?words.has(list,day):words.none(day);
  }
  for(const rule of EN_RULES) {
    const m=s.match(rule.re);
    if(!m) continue;
    if(rule.counter && !/^\d+$/.test(m[1])) continue;   // "3 di 18", non "una giornata di relax"
    let n=0;
    return rule.en.replace(/[§¤]/g,()=>{ const part=m[n+1], translate=rule.kinds[n++]==="§"; return translate?(toEnglish(part)??part):part; });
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
  if(lang()==="it" || !text) return text;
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
  document.documentElement.lang=lang()==="zh"?"zh-CN":lang();
  if(lang()==="it") return;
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

let swipeFixed=null;
document.addEventListener("pointerdown",e=>{
  swipeFixed=null;
  const card=e.target.closest?.(".fixedItem[data-skip]");
  if(!card || !e.isPrimary || e.button>0 || e.target.closest("button, a, input, select, .dragHandle")) return;
  swipeFixed={card,x:e.clientX,y:e.clientY,dx:0,live:false};
});
document.addEventListener("pointermove",e=>{
  if(!swipeFixed) return;
  const dx=e.clientX-swipeFixed.x, dy=e.clientY-swipeFixed.y;
  if(!swipeFixed.live && Math.abs(dy)>Math.abs(dx) && Math.abs(dy)>10) { swipeFixed.card.style.transform=""; swipeFixed=null; return; }
  if(dx<-10) { swipeFixed.live=true; swipeFixed.dx=dx; swipeFixed.card.style.transform=`translateX(${Math.max(dx,-120)}px)`; swipeFixed.card.style.opacity=String(1+Math.max(dx,-120)/300); }
});
["pointerup","pointercancel"].forEach(type=>document.addEventListener(type,()=>{
  if(!swipeFixed) return;
  const {card,dx,live}=swipeFixed; swipeFixed=null;
  card.style.transform=""; card.style.opacity="";
  if(live) { swallowUntil=Date.now()+400; if(type==="pointerup" && dx<-80) { const [k,id]=card.dataset.skip.split(":").length>2?[card.dataset.skip.slice(0,10),card.dataset.skip.slice(11)]:card.dataset.skip.split(":"); if(!fixedSkipped(k,id)) skipFixed(k,id,true); } }
}));

/* --------------------------------------------------
   PANNELLI A TENDINA: tocchi il titolo e si apre
-------------------------------------------------- */
function toggleCard(card,open) {
  const closed=open===undefined?!card.classList.contains("collapsed"):!open;
  card.classList.toggle("collapsed",closed);
  card.querySelector(":scope > .cardHead")?.setAttribute("aria-expanded",String(!closed));
}
function setupCards() {
  const never=["#todayGreeting","#todayTasks","#todayMoodPicker","#memoryList","#calendarGrid","#gardenMini","#plannerMessage","#loadTable",
    "#activityFormCard","#fixedFormCard","#archiveCard"].map(q=>document.querySelector(q)?.closest(".card")).filter(Boolean);
  never.push(document.querySelector("#todayView [onclick*=openSpontaneous]")?.closest(".card"));
  const startOpen=["#noteList","#activityList","#fixedList","#todoToday","#statBeans","#diaryView .card"].map(q=>document.querySelector(q)?.closest(".card")).filter(Boolean);
  document.querySelectorAll("section.view .card").forEach(card=>{
    if(never.includes(card)) return;
    const title=card.querySelector("h2, h3"); if(!title) return;
    let head=title; while(head.parentElement!==card) head=head.parentElement;
    head.classList.add("cardHead"); head.tabIndex=0; head.setAttribute("role","button");
    card.classList.add("collapsible");
    toggleCard(card,startOpen.includes(card));
  });
}
document.addEventListener("click",e=>{
  const head=e.target.closest?.(".card.collapsible > .cardHead");
  if(head && !e.target.closest("button, a, input, select, textarea, label")) toggleCard(head.parentElement);
});
document.addEventListener("keydown",e=>{
  if((e.key==="Enter"||e.key===" ") && e.target.matches?.(".card.collapsible > .cardHead")) { e.preventDefault(); toggleCard(e.target.parentElement); }
});

migrate();
applyAppearance(); applyTheme(); applyNight(); applyFestive();
setupCards();
startTranslation();

// All'apertura (e quando torni sull'app) completa da solo i giorni che mancano
function refresh() { rememberHistory(); upgradePlan(); showPlanMessage(buildPlan(false)); saveData(); renderAll(); }
document.addEventListener("visibilitychange",()=>{ if(!document.hidden) { refresh(); checkReminders(); } });
setInterval(()=>{ renderCat(); if(lightNow().id!==gardenLight||seasonOf()!==gardenSeasonId) renderGarden(); },5*60*1000);
dragScroll(el("gardenMini").parentElement,e=>{ openGarden(e.target.closest(".plot")?.dataset.id||null); });
dragScroll(el("gardenBig").parentElement);
scheduleButterfly(4000);
updateSoundButton();
updateMusicButton();
refresh();
emptyTrash();
updateBack();
firstQuestion();
setInterval(checkReminders,30000);
setTimeout(checkReminders,1500);
document.getElementById("headerIcon").src=ICONS.app01;

/* --------------------------------------------------
   TASTO INDIETRO DEL TELEFONO
   chiude la finestra aperta, poi torna alla schermata precedente;
   dalla prima schermata serve un secondo "indietro" per uscire
-------------------------------------------------- */
(function setupPhoneBack(){
  let armed=false, timer=null;
  try{ history.replaceState({lbl:"base"},""); history.pushState({lbl:"app"},""); }catch(e){ return; }
  window.addEventListener("popstate",()=>{
    const open=[...document.querySelectorAll("dialog[open]")].pop();
    if(open){ open.close(); history.pushState({lbl:"app"},""); return; }
    if(viewTrail.length){ goBack(); history.pushState({lbl:"app"},""); return; }
    if(currentView()!=="today"){ goView("today"); history.pushState({lbl:"app"},""); return; }
    if(!armed){
      armed=true; clearTimeout(timer); timer=setTimeout(()=>{armed=false;},2500);
      history.pushState({lbl:"app"},"");
      const t=document.createElement("div"); t.className="exitToast"; t.textContent="Premi ancora indietro per uscire"; t.setAttribute("translate","yes");
      document.body.appendChild(t); setTimeout(()=>t.remove(),2200);
      return;
    }
    history.back();
  });
})();
