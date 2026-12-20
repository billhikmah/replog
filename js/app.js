"use strict";
const initial=()=>({version:1,program:source.map(([name,tag,items])=>({name,tag,items:items.map(([name,n,reps,w,move,m=1,unit='r'])=>({name,n,reps,w,move,m,unit}))})),week:seq(7).map(i=>(i-wd(now())+7)%7),overrides:{},logs:[],draft:null});
const key='replog.local.v1';
let db=initial(),available=true,raw=null,page=0,programIndex=0,filter=-1,search='',edit,session,metric='vol',focusMove='',activeFrame,toastTimer,view=null,moveAt=0,editAt=0,historyOffset=0;
function loadLocal(){try{raw=localStorage.getItem(key);if(raw!==null)db=validate(JSON.parse(raw));else localStorage.setItem(key,raw=JSON.stringify(db))}catch{available=false}}
function persist(){
 try{if(!available)throw Error();if(localStorage.getItem(key)!==raw){available=false;throw Error()}
 let next=JSON.stringify(db);localStorage.setItem(key,next);raw=next;return true}catch{available=false;warn(L('Penyimpanan gagal atau ada perubahan di tab lain. Ekspor data sebelum menutup.','Saving failed or data changed in another tab. Export your data before closing.'));return false}
}
function toast(msg){clearTimeout(toastTimer);$('toast').textContent=msg;toastTimer=setTimeout(()=>$('toast').textContent='',3500)}
function warn(msg){if(modal.open){$('error').hidden=false;$('error').textContent=msg}else toast(msg)}
function popup(title,body,foot='',wide=false,keep=false){
 queueMicrotask(shrink);
 cancelAnimationFrame(activeFrame);let y=modal.scrollTop;
 modal.className=wide?'wide':'';
 modal.innerHTML=`<div class="head between"><h2>${esc(title)}</h2>${ic('close','close',L('Tutup','Close'))}</div><div class="pad stack">${body}</div><div id="error" role="alert" class="alert" hidden></div>${foot?'<div class="foot between">'+foot+'</div>':''}`;
 if(!modal.open)modal.showModal();modal.scrollTop=keep?y:0
}
// a draft that was never timed and still equals the plan is not a session yet
const pristine=l=>!l.notes&&!l.minutes&&!l.started&&!l.elapsed&&JSON.stringify(l.items)===JSON.stringify(newSession(l.pid,l.date).items);
function closePop(){
 if(db.draft&&pristine(db.draft)){db.draft=null;persist()}
 cancelAnimationFrame(activeFrame);modal.close();modal.innerHTML=''
}
modal.oncancel=e=>{e.preventDefault();closePop();render()};

const title=i=>db.program[i]?.name??L('Istirahat','Rest'),options=i=>db.program.map((p,j)=>opt(j,p.name,i)).join('');
const count=p=>p.items.reduce((n,x)=>n+x.n,0),weight=x=>x.w?num(x.w)+' kg'+(x.m===2?' × 2':''):L('Tanpa beban','No weight'),rep=x=>x.reps?(x.reps.split('/').map(Number).map(num).join('/')+(x.unit==='s'?L(L(' dtk',' sec'),' sec'):'')):L('Bebas','Free');
const sorted=()=>[...db.logs].reverse().sort((a,b)=>b.date.localeCompare(a.date));
const inRange=(a,b)=>db.logs.filter(l=>l.date>=a&&l.date<=b),onDate=d=>db.logs.filter(l=>l.date===d),weekOf=d=>seq(7).map(i=>shift(mon(d),i));
// volume of one set: reps × kg × dumbbells, and × 2 when each side is done on its own (reps are per side)
const load=(x,s)=>x.unit==='s'?0:s.r*s.w*s.m*(twoSides(x)?2:1);
function stats(logs,name=''){
 let sets=0,reps=0,sec=0,vol=0,max=0,minutes=0;
 for(const l of logs){minutes+=+l.minutes;for(const x of l.items)if(!name||name===x.name)for(const s of x.sets)if(s.ok){
 sets++;if(x.unit==='s')sec+=+s.r;else {reps+=+s.r;vol+=load(x,s)}max=Math.max(max,+s.w)
 }}
 return {sets,reps,sec,vol,max,minutes}
}

// ---- which session is it? The programs rotate: each finished one unlocks the next, however long the break ----
function current(){
 if(db.draft)return db.draft.pid;
 const today=onDate(now()),chosen=db.overrides[now()];
 if(chosen<db.program.length)return chosen;
 if(today.length)return today.at(-1).pid;
 const last=sorted()[0];return last?(last.pid+1)%db.program.length:0
}
const following=i=>(i+1)%db.program.length;

// ---- one global stopwatch, kept in the draft; only the user starts and stops it ----
const elapsed=l=>(l.elapsed||0)+(l.started?Math.max(0,Date.now()-l.started):0);
const clockText=ms=>{const t=Math.floor(ms/1000),h=Math.floor(t/3600),two=n=>String(n).padStart(2,'0');return (h?h+':'+two(Math.floor(t/60)%60):two(Math.floor(t/60)))+':'+two(t%60)};
// ---- rest between sets: starts on each tick, rings when it is over ----
let restEnd=0,audio,beeps=[];
const restSec=()=>db.rest??120,restLeft=()=>clockText(Math.max(0,restEnd-Date.now())+999);
function silence(){beeps.forEach(o=>o.disconnect());beeps=[]}
// booked on the audio clock, so it still rings on time when the tab is in the background
function ring(sec){
 silence();
 try{audio??=new AudioContext();audio.resume();
 beeps=[0,.3,.6].map(t=>{const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime+sec+t;o.frequency.value=880;g.gain.setValueAtTime(.4,at);g.gain.exponentialRampToValueAtTime(.001,at+.25);o.connect(g).connect(audio.destination);o.start(at);o.stop(at+.25);return o})
 }catch{}
}
function stopRest(){restEnd=0;silence()}
// no rest for past or saved sessions, after an untick, or after the last set
function rested(l,on){
 if(l.id||!l.timed)return;
 if(!on||l.items.every(x=>x.sets.every(s=>s.ok)))return stopRest();
 restEnd=Date.now()+restSec()*1000;ring(restSec())
}
// picking a length restarts a running countdown with it, and keeps it for the next rests
function pickRest(sec){
 db.rest=sec;persist();
 if(restEnd){restEnd=Date.now()+sec*1000;ring(sec)}
 paintTimer()
}
const restPick=([sec,label])=>`<button type="button" class="${restSec()===sec?'on':''}" data-do="rest:${sec}" aria-pressed="${restSec()===sec}">${label}</button>`;
function timerHTML(){
 const d=db.draft;
 if(restEnd&&d?.timed)return `<span class="timer resting"><span class="time"><small>${L('Istirahat','Rest')}</small><b class="tval rval">${restLeft()}</b></span><span class="tactions"><span class="picks" role="group" aria-label="${L('Lama istirahat','Rest length')}">${[[15,'15s'],[30,'30s'],[60,'1m'],[120,'2m']].map(restPick).join('')}</span><button type="button" class="tbtn go" data-do="skiptimer" title="${L('Lewati istirahat','Skip rest')}" aria-label="${L('Lewati istirahat','Skip rest')}">${I('right',16)}</button></span></span>`;
 if(d&&!d.timed)return `<button type="button" class="btn out compact" data-do="resume">${L('Draf','Draft')} ${fmt(d.date)}</button>`;
 const run=!!d?.started,ms=d?elapsed(d):0,some=run||ms>0,ticked=!!d?.items.some(x=>x.sets.some(s=>s.ok));
 const button=(act,icon,label,style)=>`<button type="button" class="tbtn ${style}" data-do="${act}">${I(icon,14)}<span>${label}</span></button>`;
 return `<span class="timer ${run?'running':some?'paused':''}"><span class="time"><small>${run?L('Berjalan','Running'):some?L('Dijeda','Paused'):L('Durasi','Duration')}</small><b class="tval">${clockText(ms)}</b></span><span class="tactions">${run?button('tpause','pause',L('Jeda','Pause'),''):button('tstart','play',some?L('Lanjut','Resume'):L('Mulai','Start'),some?'':'go')}${some||ticked?button('tfinish','check',L('Selesai','Finish'),run||some?'go':''):''}</span></span>`
}
function paintTimer(){
 if(!db.draft&&restEnd)stopRest();
 $('timer').innerHTML=page===1&&db.draft?timerHTML():'';
 for(const id of ['heroTimer','dlgTimer'])if($(id))$(id).innerHTML=timerHTML()
}
setInterval(()=>{
 if(restEnd){
 if(Date.now()>=restEnd){restEnd=0;paintTimer()}
 else document.querySelectorAll('.rval').forEach(e=>e.textContent=restLeft())
 }
 if(!db.draft?.started)return;const text=clockText(elapsed(db.draft));document.querySelectorAll('.tval:not(.rval)').forEach(e=>e.textContent=text)
},500);
const begun=d=>!d.timed||!!d.started||!!d.elapsed||d.items.some(x=>x.sets.some(s=>s.ok));
function newSession(pid,date){
 const p=db.program[pid];
 return {pid,date,name:p.name,notes:'',minutes:0,elapsed:0,timed:date===now(),started:0,items:p.items.map(x=>{
 const rs=x.reps.split('/');return {...x,sets:seq(x.n||1).map(j=>({r:+(rs[j]??rs[0]),w:x.w,m:x.m,ok:false}))}
 })}
}
function timerStart(){
 const fresh=!db.draft;
 if(fresh){const i=current();db.draft=newSession(i,now())}
 const d=db.draft;d.timed=true;if(!d.started)d.started=Date.now();persist();
 render();
 if(modal.open&&modal.classList.contains('session')&&session===d)logForm()
}
function timerPause(){
 const d=db.draft;if(!d?.started)return;
 d.elapsed=Math.max(1,elapsed(d));d.started=0;persist();paintTimer()
}

// ---- pages ----
const pages=()=>[[L('Latihan','Workout'),'gym'],[L('Riwayat','History'),'history']];
// a change of "Sisi" reaches the running session too, not only the next one
function syncSides(){
 const plan=db.draft&&db.program[db.draft.pid];
 if(plan)for(const x of db.draft.items){const lr=plan.items.find(v=>v.name===x.name)?.lr;if(lr!==undefined)x.lr=lr}
}
function render(){
 syncSides();
 document.documentElement.lang=lang;document.title=L('RepLog · Jurnal Latihan','RepLog · Workout Log');
 document.querySelector('.brand').setAttribute('aria-label',L('RepLog, beranda','RepLog, home'));
 $('nav').innerHTML=pages().map(([n,icon],i)=>`<button type="button" class="${page===i?'on':''}" data-do="nav:${i}" ${page===i?'aria-current="page"':''}>${I(icon,17)}${n}</button>`).join('');
 $('tools').innerHTML=ic('settings','settings',L('Pengaturan dan cadangan','Settings and backup'),'out');
 $('main').innerHTML=(!available?'<div class="alert">'+L('Penyimpanan lokal tidak tersedia atau data berubah di tab lain. Ekspor cadangan sebelum menutup halaman.','Local storage is unavailable or data changed in another tab. Export a backup before closing this page.')+'</div>':'')+[home,historyPage][page]();
 paintTimer();queueMicrotask(shrink)
}
function nav(i){page=i;view=null;historyOffset=0;render();window.scrollTo(0,0)}

// time to rest: six days in a row, or a full round of programs just finished
let restSkipped='';
function restReason(){
 const today=now(),dates=new Set(db.logs.map(l=>l.date));
 let day=dates.has(today)?today:shift(today,-1),streak=0;
 while(dates.has(day)){streak++;day=shift(day,-1)}
 if(streak>=6)return L('Sudah '+streak+' hari berturut-turut latihan.',streak+' days of training in a row.');
 const last=sorted()[0];
 return last&&last.pid===db.program.length-1&&last.date>=shift(today,-1)?L('Satu putaran program sudah selesai.','A full round of programs is done.'):''
}
function home(){
 const i=current(),p=db.program[i],d=db.draft,s=count(p);
 const heroMove=['curl','press','squat','fly','ext'].find(k=>p.items.some(x=>x.move===k))??p.items.find(x=>x.move!=='none')?.move??'stretch';
 const reason=restReason(),resting=reason&&!d&&!onDate(now()).length&&restSkipped!==now();
 const eyebrow=!d?L('Sesi hari ini',"Today's session"):d.date!==now()?L('Belum selesai · ','Unfinished · ')+fmt(d.date):d.started?L('Sedang berjalan','In progress'):elapsed(d)?L('Dijeda','Paused'):L('Sesi hari ini',"Today's session");
 const today_=cardState(i),live=!!d&&begun(d);
 // once a session exists there is nothing to switch to: only the timer remains
 const actions=`<div id="heroTimer">${timerHTML()}</div>${d&&begun(d)?'':B('pick',L('Ganti Sesi','Change Session'),'','out')}`;
 const hero=resting?`<section class="hero rest"><div class="herotext"><span class="eyebrow">${L('Waktunya libur','Time to rest')}</span><h1>${L('Istirahat Dulu','Take a Rest')}</h1>
 <p>${reason} ${L('Besok lanjut','Next up tomorrow:')} <b>${L('Hari','Day')} ${i+1} · ${esc(p.name)}</b>.</p><div class="herobar">${B('skiprest',L('Tetap Latihan Hari Ini','Train Today Anyway'),'','out')}</div></div>
 <div class="heroart" aria-hidden="true">${pose('stretch',.5,600)}</div></section>`:`<section class="hero" data-do="info" aria-label="${L('Buka info sesi','Open session info')}"><div class="herotext">
 <span class="eyebrow">${eyebrow} · ${L('Hari','Day')} ${i+1} ${L('dari','of')} ${db.program.length}</span>
 <h1>${esc(p.name)}</h1>
 <div class="meta"><span>${nMove(p.items.length)}</span>${live?`<span id="progText">${today_.ticked} / ${nSet(today_.total)}</span>`:`<span>${nSet(s)}</span>`}${p.tag?`<span>${esc(p.tag)}</span>`:''}</div>
 <div class="herobar" data-do="noop">${actions}</div></div>
 <div class="heroart" aria-hidden="true">${pose(heroMove,.8,600)}</div>${live?`<div class="headbar"><div class="bar" id="progBar" style="width:${today_.total?100*today_.ticked/today_.total:0}%"></div></div>`:''}</section>`;
 const week=weekOf(now()),logs=inRange(week[0],week[6]),st=stats(logs);
 const order=`<section class="card pad stack ordercard"><div class="between"><h2>${L('Program Latihan','Programs')}</h2>${ic('addprogram','plus',L('Tambah program','Add program'),'out mini')}</div><ol class="order">${db.program.map((q,k)=>`<li><button type="button" class="${k===i?'on':''} ${k===(view??i)?'viewing':''}" data-do="view:${k}"><b>${k+1}</b><span class="grow">${esc(q.name)}</span><small>${k===i?L('Sekarang','Now'):k===following(i)?L('Berikutnya','Next'):''}</small></button></li>`).join('')}</ol></section>`;
 const weekCard=`<section class="card pad stack weekcard"><h2>${L('Minggu Ini','This Week')}</h2><div class="tiles">${[[L('Sesi','Sessions'),logs.length],[L('Set','Sets'),st.sets],['Volume (kg)',num(st.vol)],[L('Durasi (mnt)','Time (min)'),num(st.minutes)]].map(([n,v])=>`<div class="tile"><small>${n}</small><b>${v}</b></div>`).join('')}</div></section>`;
 return hero+`<div class="grid"><div class="stack">${order}${weekCard}</div>${sessionCard(view??i)}</div>`
}

// one side at a time: a set is done once both left (0) and right (1) are ticked
const twoSides=x=>x.lr??['row','concentration','knee'].includes(x.move),sideName=['L','R'],sideFull=n=>[L('kiri','left'),L('kanan','right')][n];
const sideOn=(s,n)=>s.ok||s.half===n;
function check(s,on,n){
 const other=n!==undefined&&sideOn(s,1-n);
 s.ok=n===undefined?on:on&&other;
 if(!s.ok&&(on?n!==undefined:other))s.half=on?n:1-n;else delete s.half
}
const sameMove=(items,x,j)=>items[j]?.name===x.name?items[j]:items.find(v=>v.name===x.name);
// what has been ticked for program i in the running session; a saved one leaves the card clean
function cardState(i){
 const p=db.program[i],draft=db.draft?.pid===i?db.draft:null;
 let total=0,ticked=0;
 const rows=p.items.map((x,j)=>{
 const mine=draft&&sameMove(draft.items,x,j),reps=x.reps.split('/');
 const sets=mine?mine.sets:seq(x.n||1).map(k=>({r:+(reps[k]??reps[0]),ok:false}));
 const n=sets.filter(s=>s.ok).length;total+=sets.length;ticked+=n;
 return {x,sets,n,all:n>0&&n===sets.length,two:twoSides(mine||x)}
 });
 return {p,draft,rows,total,ticked}
}
// "3 × 20" when every set has the same target, else "3 × 5/6/6"
function target(x){
 if(!x.n)return rep(x);
 const r=progReps(x);return x.n+' × '+(r.every(v=>v===r[0])?r[0]:r.join('/'))+(x.unit==='s'?L(' dtk',' sec'):'')
}
function sessionCard(i){
 const {p,draft,rows}=cardState(i),live=i===current()&&!!draft&&begun(draft),active=i===current();
 const look=({x},j)=>`<div class="move" data-do="open:${i}:${j}">
 <span></span>
 <span class="thumb">${pose(x.move,.75)}</span>
 <button type="button" class="moveinfo" data-do="open:${i}:${j}"><b>${esc(x.name)}</b><small>${weight(x)}</small></button>
 <span class="target">${target(x)}</span>
 <span class="nocount"></span></div>`;
 const reps=(s,x)=>s.r?num(+s.r)+(x.unit==='s'?'<small>s</small>':''):I('check',14);
 const setTicks=(x,s,j,k,two)=>two?`<span class="pair">${[0,1].map(h=>`<button type="button" class="tick side ${sideOn(s,h)?'on':''}" data-do="tick:${i}:${j}:${k}:${h}" aria-pressed="${sideOn(s,h)}" aria-label="${esc(x.name)} set ${k+1} ${sideFull(h)} ${L('selesai','done')}"><span>${reps(s,x)}</span><small>${sideName[h]}</small></button>`).join('')}</span>`
 :`<button type="button" class="tick ${s.ok?'on':''}" data-do="tick:${i}:${j}:${k}" aria-pressed="${s.ok}" aria-label="${esc(x.name)} set ${k+1} ${L('selesai','done')}">${reps(s,x)}</button>`;
 const row=({x,sets,n,all,two},j)=>`<div class="move ${all?'done':''}" data-do="open:${i}:${j}" data-row="${j}">
 <button type="button" class="tickmove ${all?'on':''}" data-do="tickmove:${i}:${j}" aria-pressed="${all}" aria-label="${esc(x.name)} ${L('selesai','done')}">${I('check',15)}</button>
 <span class="thumb">${pose(x.move,.75)}</span>
 <button type="button" class="moveinfo" data-do="open:${i}:${j}"><b>${esc(x.name)}</b><small>${weight(x)}</small></button>
 <span class="ticks ${two?'two':''}" data-do="noop">${sets.map((s,k)=>setTicks(x,s,j,k,two)).join('')}</span>
 <span class="setcount">${n}/${sets.length}</span></div>`;
 return `<section class="card session-card"><div class="head between"><div class="row gap grow"><span class="pno ${active?'on':''}">${i+1}</span><div class="grow"><h2>${esc(p.name)}</h2><small>${live?L('Angka: centang · Baris: detail','Number: tick · Row: details'):L('Ketuk baris untuk detail','Tap a row for details')}</small></div></div>${B('edit:'+i,'Edit','edit','out compact')}</div>
 <div class="moves ${rows.length>6?'dense':rows.length>5?'many':''}">${rows.map(live?row:look).join('')}</div></section>`
}
// update the ticks in place so nothing on the page moves
function paintChecks(i){
 const {rows,total,ticked}=cardState(i);
 rows.forEach(({sets,n,all,two},j)=>{
 const row=document.querySelector('[data-row="'+j+'"]');if(!row)return;
 row.classList.toggle('done',all);row.querySelector('.tickmove').classList.toggle('on',all);row.querySelector('.setcount').textContent=n+'/'+sets.length;
 row.querySelectorAll('.tick').forEach((b,t)=>{const s=sets[two?t>>1:t],on=!!s&&(two?sideOn(s,t%2):s.ok);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})
 });
 $('progText').textContent=ticked+' / '+nSet(total);$('progBar').style.width=(total?100*ticked/total:0)+'%'
}
const busy=()=>toast(L('Selesaikan atau buang sesi '+db.draft.name+' dulu','Finish or discard the '+db.draft.name+' session first'));
function tick(pid,j,k,h){
 if(db.draft&&db.draft.pid!==pid)return busy();
 db.draft??=newSession(pid,now());
 const item=sameMove(db.draft.items,db.program[pid].items[j],j);
 if(!item)return toast(L('Gerakan ini belum ada di sesi yang berjalan.','This exercise is not in the running session yet.'));
 let on;
 if(k===undefined){on=item.sets.some(s=>!s.ok);item.sets.forEach(s=>check(s,on))}
 else if(item.sets[k]){const s=item.sets[k];on=h===undefined?!s.ok:!sideOn(s,h);check(s,on,h)}
 rested(db.draft,on);
 if(pristine(db.draft))db.draft=null;
 persist();paintChecks(pid);paintTimer()
}

// ---- running session dialog ----
// j = movement of program pid, or -1 for the info tab
function openSession(pid,j){
 if(db.draft&&db.draft.pid!==pid)return busy();
 if(!db.draft){db.draft=newSession(pid,now());persist()}
 session=db.draft;
 const x=db.program[pid].items[j],found=x&&sameMove(session.items,x,j);
 moveAt=j<0?-1:found?session.items.indexOf(found):0;logForm()
}
function resume(){session=db.draft;if(!session)return;moveAt=Math.max(0,session.items.findIndex(x=>x.sets.some(s=>!s.ok)));logForm()}
function record(d=now()){
 if(db.draft)return resume();
 popup(L('Catat Sesi Lampau','Log a Past Session'),`<label>${L('Tanggal Latihan','Workout Date')}<input type="date" id="recordDate" min="1900-01-01" max="${now()}" value="${d}"></label><label>Program<select id="recordPlan">${options(current())}</select></label><p class="small">${L('Isi hasil tiap set, lalu centang set yang selesai.','Fill in each set, then tick the finished ones.')}</p>`,B('close',L('Batal','Cancel'))+B('new',L('Buka Catatan','Open Log'),'arrow','primary'))
}
function start(pid,date){
 if(db.draft)return resume();
 if(!validDate(date)||date>now())return warn(L('Pilih tanggal hari ini atau sebelumnya.','Pick today or an earlier date.'));
 session=db.draft=newSession(pid,date);moveAt=0;persist();logForm()
}
const validDate=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&iso(dt(s))===s&&s>='1900-01-01'&&s<='2199-12-31';
const totalDone=()=>session.items.flatMap(x=>x.sets).filter(s=>s.ok).length;
const allSets=()=>session.items.flatMap(x=>x.sets).length;
const setNote=x=>x.sets.filter(s=>s.ok).length+' / '+nSet(x.sets.length);
const allDone=x=>x.sets.length>0&&x.sets.every(s=>s.ok);
function tabbed(title,tabs,pane,foot,id,side,tip){
 const old=modal.querySelector('.tabs'),oldPane=modal.querySelector('.pane'),at=old?[old.scrollTop,old.scrollLeft]:[0,0],y=oldPane?.dataset.id===id?oldPane.scrollTop:0,focus=document.activeElement?.dataset?.do;
 popup(title,`<nav class="tabs">${tabs}</nav><div class="pane" data-id="${id}">${pane}</div>`,foot);
 modal.classList.add('tabbed');
 if(side){
 const sheet=document.createElement('div');sheet.className='sheet';sheet.append(...modal.childNodes);modal.append(sheet);
 modal.insertAdjacentHTML('beforeend',`<div class="notes"><aside class="sidenote" aria-label="${L('Riwayat sesi sebelumnya','Previous sessions')}">${side}</aside><aside class="insight" aria-label="Insight">${tip}</aside></div>`);modal.classList.add('session')
 }
 const list=modal.querySelector('.tabs'),body=modal.querySelector('.pane');
 list.scrollTop=at[0];list.scrollLeft=at[1];body.scrollTop=y;
 list.querySelector('.on')?.scrollIntoView({block:'nearest',inline:'nearest'});
 if(focus)modal.querySelector('[data-do="'+focus+'"]')?.focus({preventScroll:true})
}
const tabBtn=(act,name,note,on,done=false)=>`<button type="button" class="tabitem ${on?'on':''} ${done?'done':''}" data-do="${act}" aria-pressed="${on}"><b>${esc(name)}</b><small>${esc(note)}</small></button>`;
const seg=(act,values,label)=>`<div class="seg" role="group" aria-label="${label}">${values.map(([v,n,on])=>`<button type="button" class="${on?'on':''}" data-do="${act}:${v}" aria-pressed="${on}">${n}</button>`).join('')}</div>`;
const control=(name,body)=>`<div class="control"><small>${name}</small>${body}</div>`;
const stepBtn=(act,label,dir)=>`<button type="button" class="stepbtn" data-do="${act}:${dir}" aria-label="${(dir>0?L('Tambah ','Increase '):L('Kurangi ','Decrease '))+label}">${dir>0?'+':'−'}</button>`;
const stepper=(act,label,middle)=>`<span class="stepper">${stepBtn(act,label,-1)}${middle}${stepBtn(act,label,1)}</span>`;
const bump=(v,k,dir,unit)=>{const step=k==='w'?.25:unit==='s'?5:1,min=k==='w'?0:1,max=k==='w'?9999:99999;return Math.min(max,Math.max(min,Math.round(((+v||0)+dir*step)*100)/100))};
function stepSet(i,j,k,dir){
 const x=session.items[i],s=x.sets[j];s[k]=bump(s[k],k,dir,x.unit);
 modal.querySelector('[data-set="'+i+':'+j+':'+k+'"]').value=s[k];draftSave()
}
// earlier results for this movement, or for this program on the info tab
function pastNote(l,x){
 const past=sorted().filter(v=>v.id!==l.id&&v.date<=l.date&&(x?v.items.some(y=>y.name===x.name):v.pid===l.pid)).slice(0,4);
 const entry=v=>{
 const t=stats([v],x?.name);
 const body=x?v.items.filter(y=>y.name===x.name).flatMap(y=>y.sets.map((s,j)=>`<div class="between"><span>Set ${j+1}</span><b>${s.r} ${y.unit==='s'?L('dtk','sec'):'rep'}${s.w?' · '+weight(s):''}</b></div>`)).join('')
 :`<div>${nSet(t.sets)} ·${num(t.vol)} kg${v.minutes?' · '+v.minutes+L(' mnt',' min'):''}</div>`;
 return `<div class="past"><small>${fmt(v.date,{weekday:'short',day:'numeric',month:'short'})}</small>${body}${v.notes?'<em class="wraptext">'+esc(v.notes)+'</em>':''}</div>`
 };
 return `<h3>${L('Sesi Sebelumnya','Previous Sessions')}</h3><small>${esc(x?x.name:l.name)}</small>${past.length?past.map(entry).join(''):'<div class="past">'+L('Belum ada riwayat.','No history yet.')+'</div>'}`
}
const change=(a,b)=>{const f=a.sec?'sec':a.vol?'vol':'reps',diff=a[f]-b[f];
 if(!diff)return L('Sesi terbaru sama dengan sesi sebelumnya.','Latest session matches the one before.');
 const by=num(Math.abs(diff))+({sec:L(' detik',' sec'),vol:' kg volume',reps:L(' repetisi',' reps')})[f];
 return L('Sesi terbaru '+(diff>0?'bertambah ':'berkurang ')+by+' dari sesi sebelumnya.','Latest session is '+(diff>0?'up ':'down ')+by+' from the one before.')};
// what the history says about this movement, or about this program on the info tab
function insight(l,x){
 const past=sorted().filter(v=>v.id!==l.id&&v.date<=l.date&&(x?v.items.some(y=>y.name===x.name):v.pid===l.pid)),lines=[];
 if(past.length){
 const all=past.map(v=>stats([v],x?.name)),days=Math.round((dt(l.date)-dt(past[0].date))/864e5),best=Math.max(...all.map(t=>t.max));
 lines.push(L('Terakhir dilatih <b>'+(days?days+' hari lalu':'hari ini')+'</b>, total '+past.length+' sesi.','Last trained <b>'+(days?many(days,'day')+' ago':'today')+'</b>, '+many(past.length,'session')+' in total.'));
 if(x&&best)lines.push(L('Beban tertinggi <b>','Heaviest weight <b>')+num(best)+' kg</b>.');
 if(all[1])lines.push(change(all[0],all[1]));
 }
 return `<h3>Insight</h3><small>${esc(x?x.name:l.name)}</small>${(lines.length?lines:[L('Belum ada data. Insight muncul setelah sesi tersimpan.','No data yet. Insights appear after a session is saved.')]).map(t=>'<div class="past"><span>'+t+'</span></div>').join('')}`
}
function logForm(){
 const l=session;
 if(moveAt>=l.items.length)moveAt=0;
 const live=!!l.id||begun(l);
 const i=moveAt,x=l.items[i],all=l.items.flatMap(v=>v.sets),note=pastNote(l,x),tip=insight(l,x);
 const tabs=tabBtn('moveAt:-1',L('Info Sesi','Session Info'),L('Tanggal, catatan','Date, notes'),i<0)+l.items.map((v,j)=>tabBtn('moveAt:'+j,v.name,live?setNote(v):nSet(v.sets.length),i===j,allDone(v))).join('');
 const two=!!x&&twoSides(x),goal=x&&(db.program[l.pid]?.items.find(v=>v.name===x.name)??x);
 const box=(s,j,h)=>`<input type="checkbox" aria-label="Set ${j+1}${h===undefined?'':' '+sideFull(h)} ${L('selesai','done')}" data-set="${i}:${j}:ok${h===undefined?'':':'+h}" ${h===undefined?'':'data-side="'+sideName[h]+'"'} ${(h===undefined?s.ok:sideOn(s,h))?'checked':''}>`;
 const setRow=(s,j)=>`<div class="setrow ${s.ok?'checked':''}"><b>${j+1}</b>${stepper(`step:${i}:${j}:r`,(x.unit==='s'?L('detik','seconds'):L('repetisi','reps'))+' set '+(j+1),`<input aria-label="${x.unit==='s'?L('Detik','Seconds'):L('Repetisi','Reps')} set ${j+1}" data-set="${i}:${j}:r" min="1" max="99999" type="number" value="${s.r||''}">`)}${stepper(`step:${i}:${j}:w`,L('beban set ','weight set ')+(j+1),`<input aria-label="${L('Beban kg set','Weight in kg, set')} ${j+1}" data-set="${i}:${j}:w" min="0" max="9999" type="number" step="any" value="${s.w}">`)}${two?`<span class="sides">${box(s,j,0)}${box(s,j,1)}</span>`:box(s,j)}</div>`;
 const pane=!x?`<div class="fields"><label>${L('Tanggal','Date')}<input type="date" id="sessionDate" min="1900-01-01" max="${now()}" value="${esc(l.date)}"></label><label>${L('Durasi (Menit)','Duration (Minutes)')}<input id="minutes" type="number" min="0" max="1440" value="${l.minutes||''}" placeholder="${L('Otomatis dari timer','Filled by the timer')}"></label></div>
 <label>${L('Catatan Sesi','Session Notes')}<textarea id="notes" rows="4" maxlength="2000" placeholder="${L('Opsional','Optional')}">${esc(l.notes)}</textarea></label>
 <div class="row gap wrap">${B('markall',totalDone()===all.length?L('Hapus Semua Centang','Clear All Ticks'):L('Centang Semua Set','Tick All Sets'),'check')}${l.id||!l.timed||!live?'':B('discard',L('Buang Sesi','Discard Session'),'bin','danger')}</div>
 <div class="history-inline">${note}</div><div class="history-inline insight">${tip}</div>`
 :`<div class="panehead"><h3>${esc(x.name)}</h3><small>Target ${target(goal)} · ${weight(goal)}</small></div>
 ${stageHTML(x.move)}
 <div class="setside"><div class="controls-row">${control(L('Jumlah Set','Sets'),stepper('count:'+i,'set',`<b>${x.sets.length}</b>`))}${control(L('Jumlah Dumbbell','Dumbbells'),seg('tool:'+i,[1,2].map(m=>[m,L(m+' buah',String(m)),x.sets.length>0&&x.sets.every(s=>s.m===m)]),L('Jumlah dumbbell','Number of dumbbells')))}<p class="small hint">${two?L('Kg per dumbbell, rep per sisi. Volume = rep × kg × dumbbell × 2 sisi.','Kg per dumbbell, reps per side. Volume = reps × kg × dumbbells × 2.'):L('Kg diisi per dumbbell. Volume = rep × kg × jumlah dumbbell.','Kg is per dumbbell. Volume = reps × kg × dumbbells.')}</p></div>
 <div class="sets"><div class="setrow sethead"><small>Set</small><small>${x.unit==='s'?L('Detik','Seconds'):L('Repetisi','Reps')}</small><small>Kg</small><button type="button" class="checkall ${allDone(x)?'on':''}" data-do="mark:${i}" title="${L('Centang semua set gerakan ini','Tick all sets of this exercise')}" aria-label="${L('Centang semua set gerakan ini','Tick all sets of this exercise')}">${I('check',16)}</button></div>${x.sets.map(setRow).join('')}</div></div>
 <div class="history-inline">${note}</div><div class="history-inline insight">${tip}</div>`;
 tabbed((l.id?L('Edit Sesi · ','Edit Session · '):'')+l.name,tabs,pane,
 l.id?`<span></span><div class="row gap">${B('close',L('Batal','Cancel'),'','out')}${B('savelog',L('Simpan Perubahan','Save Changes'),'check','primary')}</div>`:l.timed?'':`${B('discard',L('Buang Sesi','Discard Session'),'bin','danger')}${B('tfinish',L('Selesai','Finish'),'check','primary')}`,'log'+i,note,tip);
 modal.classList.toggle('idle',!live);
 modal.querySelector('.head h2').outerHTML=`<div class="grow"><h2>${esc(l.name)}</h2><small>${live?`<b id="counter">${totalDone()} / ${nSet(allSets())}</b> · `:''}${l.id?L('Edit Sesi · ','Edit Session · ')+fmt(l.date):l.timed?L('Timer tetap jalan walau dialog ditutup','The timer keeps running if you close this'):L('Sesi lampau · ','Past session · ')+fmt(l.date)}</small></div>${l.id||!l.timed?'':`<div id="dlgTimer">${timerHTML()}</div>`}`;
 if(live)modal.querySelector('.head').insertAdjacentHTML('beforeend',`<div class="headbar"><div class="bar" id="sessbar" style="width:${allSets()?100*totalDone()/allSets():0}%"></div></div>`);
 shrink();
 animate(x?.move)
}
function draftSave(){if(!session.id){db.draft=session;persist()}}
modal.addEventListener('input',e=>{
 const el=e.target;
 if(el.dataset.set){
 const [i,j,k,h]=el.dataset.set.split(':'),s=session.items[i].sets[j];
 if(k==='ok')check(s,el.checked,h===undefined?undefined:+h);else s[k]=el.value===''?'':+el.value;
 if(k==='ok'){
 rested(session,el.checked);
 el.closest('.setrow').classList.toggle('checked',s.ok);$('counter').textContent=totalDone()+' / '+nSet(allSets());$('sessbar').style.width=100*totalDone()/allSets()+'%';
 const x=session.items[i],tab=modal.querySelector('[data-do="moveAt:'+i+'"]');tab.classList.toggle('done',allDone(x));tab.querySelector('small').textContent=setNote(x);
 modal.querySelector('.checkall').classList.toggle('on',allDone(x))
 }
 }else if(el.id==='sessionDate')session.date=el.value;
 else if(el.id==='minutes')session.minutes=el.value===''?0:+el.value;
 else if(el.id==='notes')session.notes=el.value;
 else if(el.dataset.meta){edit[el.dataset.meta]=el.value;return}
 else if(el.dataset.rep){const [j,n]=el.dataset.rep.split(':').map(Number),x=edit.items[j],r=progReps(x);r[n]=el.value;x.reps=r.join('/');return}
 else if(el.dataset.field){
 const [j,k]=el.dataset.field.split(':'),x=edit.items[j];x[k]=el.value;if(k==='name')modal.querySelector('[data-do="editAt:'+j+'"] b').textContent=el.value||L('Gerakan Baru','New Exercise');return
 }else return;
 draftSave();if(el.dataset.set)paintTimer()
});

// ---- finishing ----
function askFinish(){
 const d=db.draft;if(!d)return toast(L('Belum ada sesi berjalan.','No session is running.'));
 const inDialog=modal.open&&modal.classList.contains('session'),sets=d.items.flatMap(x=>x.sets),done=sets.filter(s=>s.ok),ms=elapsed(d);
 session=d;
 const back=inDialog?'resume':'close';
 if(!done.length)return popup(L('Belum Ada Set yang Dicentang','No Sets Ticked Yet'),`<p>${L('Centang minimal satu set supaya sesi <b>'+esc(d.name)+'</b> bisa disimpan.','Tick at least one set to save the <b>'+esc(d.name)+'</b> session.')}</p>`,B('dropdraft',L('Buang Sesi','Discard Session'),'bin','danger')+B(back,L('Lanjut Latihan','Keep Training'),'','primary'));
 const st=stats([d]);
 popup(L('Sudah Selesai Latihan?','Done Training?'),`<p>${L('Sesi <b>'+esc(d.name)+'</b> akan disimpan ke riwayat.','The <b>'+esc(d.name)+'</b> session will be saved to history.')}</p>
 <div class="tiles">${[[L('Set Selesai','Sets Done'),done.length+' / '+sets.length],[L('Durasi','Duration'),d.minutes?d.minutes+L(' mnt',' min'):ms?clockText(ms):'—'],['Volume',num(st.vol)+' kg']].map(([n,v])=>`<div class="tile"><small>${n}</small><b>${v}</b></div>`).join('')}</div>`,B(back,L('Belum, Lanjut','Not Yet'))+B('savesession',L('Ya, Simpan','Yes, Save'),'check','primary'))
}
function finish(){
 const l=clone(session),fresh=!l.id;
 if(!validDate(l.date)||l.date>now())return warn(L('Periksa tanggal latihan.','Check the workout date.'));
 if(!l.items.some(x=>x.sets.some(s=>s.ok)))return warn(L('Centang minimal satu set yang selesai.','Tick at least one finished set.'));
 const ms=elapsed(l);
 if(fresh&&!l.minutes&&ms)l.minutes=Math.min(1440,Math.max(1,Math.round(ms/60000)));
 if(!Number.isInteger(l.minutes)||l.minutes<0||l.minutes>1440)return warn(L('Isi durasi antara 0 dan 1.440 menit.','Enter a duration between 0 and 1,440 minutes.'));
 for(const x of l.items){
 x.sets=x.sets.filter(s=>s.ok);
 for(const s of x.sets){if(!Number.isInteger(s.r)||s.r<1||s.r>99999||typeof s.w!=='number'||s.w<0||s.w>9999)return warn(L('Periksa '+x.name+'. Isi repetisi atau detik dan beban. Masukkan 0 jika tanpa beban.','Check '+x.name+'. Enter reps or seconds and a weight. Use 0 for no weight.'))}
 }
 l.items=l.items.filter(x=>x.sets.length);l.started=0;l.timed=false;l.elapsed=0;
 if(l.id)db.logs[db.logs.findIndex(v=>v.id===l.id)]=l;
 else{l.id=crypto.randomUUID();db.logs.push(l);db.draft=null;delete db.overrides[l.date]}
 const saved=persist();closePop();view=null;filter=-1;search='';render();if(saved)toast(restReason()&&l.date===now()?L('Sesi tersimpan. Besok waktunya libur.','Session saved. Tomorrow is a rest day.'):L('Sesi tersimpan · ','Session saved · ')+nSet(stats([l]).sets))
}
function confirmBox(title,msg,act,label,back){
 popup(title,'<p class="wraptext">'+esc(msg)+'</p>',B(back,L('Batal','Cancel'))+B(act,label,'','danger'))
}
function pickSession(){
 popup(L('Ganti Sesi Hari Ini',"Change Today's Session"),`<p class="small">${L('Setelah sesi ini selesai, urutan lanjut dari program yang dipilih.','After this session, the order continues from the program you pick.')}</p><div class="choices two">${db.program.map((p,i)=>`<button type="button" class="choice ${i===current()?'on':''}" data-do="choose:${i}"><b>${i+1}</b><span class="grow"><strong>${esc(p.name)}</strong><small>${nMove(p.items.length)} · ${nSet(count(p))}</small></span>${I('right',16)}</button>`).join('')}</div>`)
}

// ---- history and insight ----
function historyItem(l){
 const s=stats([l]);return `<button type="button" class="between logitem" data-do="detail:${l.id}"><span class="datebox"><b>${+l.date.slice(8)}</b><small>${fmt(l.date,{month:'short'})}</small></span><span class="grow"><h3>${esc(l.name)}</h3><small>${nSet(s.sets)} · ${s.reps} rep${s.sec?' · '+s.sec+L(' dtk',' sec'):''} · ${num(s.vol)} kg${l.minutes?' · '+l.minutes+L(' mnt',' min'):''}</small></span>${I('right',16)}</button>`
}
const fitted=()=>matchMedia('(min-width:861px) and (min-height:440px)').matches;
const fit=(used,each,min,max)=>Math.max(min,Math.min(max,Math.floor((innerHeight-used)/each)));
function historyResults(){
 const list=sorted().filter(l=>(filter<0||l.pid===filter)&&[l.name,l.notes,l.date,...l.items.map(x=>x.name)].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
 const size=fitted()?fit(378,65.5,3,14):6;
 if(historyOffset>=list.length)historyOffset=0;
 const end=Math.min(list.length,historyOffset+size),buttons=list.length>size?'<div class="pager">'+(historyOffset?B('historyPage:'+(historyOffset-size),L('Sebelumnya','Previous'),'left','out compact'):'<span></span>')+'<small>'+(historyOffset+1)+'–'+end+' / '+list.length+'</small>'+(end<list.length?B('historyPage:'+end,L('Berikutnya','Next'),'right','out compact'):'<span></span>')+'</div>':'';
 return list.length?list.slice(historyOffset,end).map(historyItem).join('')+buttons:`<div class="empty">${I('history',34)}<h3>${db.logs.length?L('Sesi tidak ditemukan','No matching session'):L('Belum ada sesi tercatat','No sessions yet')}</h3><small>${db.logs.length?L('Coba kata kunci lain.','Try another keyword.'):L('Hasil latihan yang disimpan akan muncul di sini.','Saved workouts will show up here.')}</small></div>`
}
function historyPage(){
 const total=stats(db.logs);
 const weeks=seq(6).map(i=>shift(mon(now()),7*(i-5))),data=weeks.map(d=>inRange(d,shift(d,6))),series=data.map(l=>stats(l)[metric]),max=Math.max(...series,1),last=series.at(-1),prev=series.at(-2);
 const moves=[...new Set([...sorted().flatMap(l=>l.items.map(x=>x.name)),...db.program.flatMap(p=>p.items.map(x=>x.name))])];
 if(!moves.includes(focusMove))focusMove=moves[0];
 moveList=moves;
 const {runs,lines}=moveProgress(focusMove);
 const pct=prev?num(Math.round(Math.abs((last-prev)/prev*100))):0;
 const msg=prev?L(`${pct}% ${last===prev?'perubahan':last>prev?'lebih tinggi':'lebih rendah'} dibanding minggu lalu. Minggu ini masih berjalan.`,`${pct}% ${last===prev?'change from':last>prev?'higher than':'lower than'} last week. This week is still in progress.`):L('Perbandingan muncul setelah minggu lalu punya catatan.','A comparison appears once last week has a record.');
 return `<div class="between titlebar"><h1>${L('Riwayat','History')}</h1>${B('record',L('Catat Sesi Lampau','Log a Past Session'),'plus','out')}</div>
 <div class="tiles big">${[[L('Total Sesi','Sessions'),db.logs.length],[L('Set Selesai','Sets Done'),num(total.sets)],['Volume',num(total.vol)+' kg'],[L('Durasi','Duration'),num(total.minutes)+L(' mnt',' min')]].map(([n,v])=>`<div class="tile"><small>${n}</small><b>${v}</b></div>`).join('')}</div>
 <div class="grid even"><section class="card pad stack"><h2>${L('Sesi Tercatat','Logged Sessions')}</h2><div class="row gap wrap"><input class="grow" placeholder="${L('Cari gerakan atau catatan…','Search exercises or notes…')}" aria-label="${L('Cari riwayat','Search history')}" id="search" type="search" value="${esc(search)}"><select id="filter" aria-label="${L('Filter program','Filter by program')}">${opt(-1,L('Semua Sesi','All Sessions'),filter)+options(filter)}</select></div><div id="results">${historyResults()}</div></section>
 <div class="stack"><section class="card pad stack"><div class="between wrap"><h2>${L('Tren 6 Minggu','6-Week Trend')}</h2><select id="metric" aria-label="${L('Metrik','Metric')}">${Object.entries({vol:'Volume (kg)',sets:L('Jumlah Set','Sets'),reps:L('Repetisi','Reps'),minutes:L('Durasi (Menit)','Duration (Minutes)')}).map(([k,n])=>opt(k,n,metric)).join('')}</select></div>
 <div class="chart">${weeks.map((d,i)=>`<div class="col ${series[i]?'':'zero'}"><b>${num(series[i])}</b><div style="height:calc((100% - 40px) * ${series[i]/max})"></div><span>${fmt(d)}</span></div>`).join('')}</div><small>${msg}</small></section>
 <section class="card pad stack"><h2>${L('Progres per Gerakan','Progress per Exercise')}</h2><button type="button" class="selectlike" data-do="pickfocus" aria-haspopup="dialog"><span>${esc(focusMove)}</span><i>▼</i></button>
 <div class="note gains">${lines.map(([k,t])=>`<div><small>${k}</small><span>${t}</span></div>`).join('')}</div>
 ${runs.slice(0,fitted()?6:8).map(r=>`<button type="button" class="between record" data-do="detail:${r.id}"><small>${fmt(r.date,{day:'numeric',month:'short',year:'numeric'})}</small><b>${r.reps.join(' · ')}${r.unit}</b><span>${r.top?num(r.top)+' kg':L('Tanpa beban','No weight')}</span></button>`).join('')}</section></div></div>`
}
let moveList=[];
// one exercise in one saved session: the ticked sets, newest session first
function moveRun(l,name){
 const xs=l.items.filter(x=>x.name===name),x=xs[0],sets=xs.flatMap(v=>v.sets.filter(s=>s.ok)),sec=x.unit==='s';
 return {id:l.id,date:l.date,x,sets,sec,reps:sets.map(s=>+s.r),total:sets.reduce((n,s)=>n+ +s.r,0),top:Math.max(0,...sets.map(s=>+s.w)),
 unit:(sec?L(' dtk',' sec'):' rep')+(twoSides(x)?L('/sisi','/side'):'')}
}
// heaviest set, and the most reps or seconds at that weight
const better=(a,b)=>!b||+a.w>+b.w||+a.w===+b.w&&+a.r>+b.r;
const topSet=sets=>sets.reduce((b,s)=>better(s,b)?s:b,null);
// home-workout progress: best set, change since last time, what to do next, how often
function moveProgress(name){
 const runs=sorted().filter(l=>l.items.some(x=>x.name===name)).map(l=>moveRun(l,name)).filter(r=>r.sets.length);
 if(!runs.length)return {runs,lines:[[L('Belum Ada Data','No Data Yet'),L('Insight muncul setelah gerakan ini tersimpan di satu sesi.','Insights appear once this exercise is saved in a session.')]]};
 const [a,b]=runs,u=a.unit,lines=[],setText=s=>(+s.w?num(s.w)+' kg × ':'')+s.r+u;
 // 1. personal best
 const best=topSet(a.sets),before=topSet(runs.slice(1).flatMap(r=>r.sets)),ever=better(best,before)?best:before,fresh=b&&ever===best;
 const when=runs.find(r=>r.sets.includes(ever)).date;
 lines.push([L('Set Terbaik','Best Set'),'<b>'+setText(ever)+'</b> · '+(fresh?L('rekor baru di sesi terakhir','new record last session'):fmt(when))]);
 // 2. compared with the session before
 let vs;
 if(!b)vs=L('Sesi pertama. Perbandingan muncul setelah sesi berikutnya.','First session. A comparison appears after the next one.');
 else if(a.top!==b.top)vs=L('Beban '+(a.top>b.top?'naik':'turun')+' <b>'+num(b.top)+' → '+num(a.top)+' kg</b>.','Weight '+(a.top>b.top?'up':'down')+' <b>'+num(b.top)+' → '+num(a.top)+' kg</b>.');
 else{const d=a.total-b.total,what=a.sec?L('Total durasi','Total time'):L('Total repetisi','Total reps'),u=a.sec?L(' dtk',' sec'):' rep';
 vs=d?what+' <b>'+(d>0?'+':'−')+num(Math.abs(d))+u+'</b> ('+num(b.total)+' → '+num(a.total)+').':L('Sama dengan sesi sebelumnya, ','Same as last time, ')+num(a.total)+u+'.'}
 lines.push([L('Dibanding Sesi Lalu','Since Last Time'),vs]);
 // 3. next step: once every set reaches its target, add a little (a home set of dumbbells rarely has small jumps)
 const goal=a.x.n?progReps(a.x).map(Number):[];
 if(goal.length){
 const hit=goal.filter((g,j)=>(a.reps[j]??0)>=g).length,step=a.sec?L('5–10 detik','5–10 sec'):L('1–2 rep','1–2 reps');
 lines.push([L('Langkah Berikutnya','Next Step'),hit===goal.length
 ?L('Semua target tercapai. Tambah <b>'+step+'</b> per set'+(a.top?', atau naikkan beban kalau dumbbell memungkinkan.':', atau pilih variasi yang lebih berat.'),'Every target reached. Add <b>'+step+'</b> per set'+(a.top?', or go heavier if your dumbbells allow.':', or pick a harder variation.'))
 :L('Target tercapai di <b>'+hit+' dari '+goal.length+' set</b>. Ulangi '+(a.top?'beban ini':'target ini')+' sampai semua set tercapai.','Target reached in <b>'+hit+' of '+goal.length+' sets</b>. Repeat '+(a.top?'this weight':'this target')+' until every set gets there.')])
 }
 // 4. how often
 const ago=Math.round((dt(now())-dt(a.date))/864e5),month=runs.filter(r=>r.date>=shift(now(),-27)).length;
 lines.push([L('Frekuensi','Frequency'),L('<b>'+month+'× dalam 4 minggu</b> · terakhir '+(ago?ago+' hari lalu':'hari ini'),'<b>'+month+'× in 4 weeks</b> · last '+(ago?many(ago,'day')+' ago':'today'))+(ago>=14?L('. Mulai sedikit lebih ringan.','. Ease back in a little lighter.'):'')]);
 return {runs,lines}
}
function pickFocus(){
 popup(L('Pilih Gerakan','Pick an Exercise'),`<div class="choices three">${moveList.map((n,k)=>`<button type="button" class="choice mini ${n===focusMove?'on':''}" data-do="focusmove:${k}">${esc(n)}</button>`).join('')}</div>`,'',true)
}
function detail(id){
 const l=db.logs.find(v=>v.id===id),s=stats([l]);
 popup(l.name,`<div><b>${full(l.date)}</b><p class="small">${nSet(s.sets)} · ${num(s.vol)} kg · ${l.minutes?l.minutes+L(' menit',' min'):L('Durasi tidak dicatat','Duration not recorded')}</p></div>
 <div class="detailgrid">${l.items.map(x=>`<div class="tile"><h3>${esc(x.name)}</h3><div class="done-sets">${x.sets.map(s=>`<span>${s.r}${x.unit==='s'?L(' dtk',' sec'):''}${s.w?' × '+num(s.w)+' kg':x.unit==='s'?'':' rep'}</span>`).join('')}</div></div>`).join('')}</div>${l.notes?'<div class="note wraptext" style="white-space:pre-wrap">'+esc(l.notes)+'</div>':''}`,B('remove:'+id,L('Hapus','Delete'),'bin','danger')+B('revise:'+id,L('Edit Sesi','Edit Session'),'edit','primary'),true)
}
function settings(){
 const item=(act,icon,name,note)=>`<button type="button" class="choice" data-do="${act}"><i>${I(icon,18)}</i><span class="grow"><strong>${name}</strong><small>${note}</small></span>${I('right',16)}</button>`;
 popup(L('Pengaturan','Settings'),`<div class="choices">${item('export','save',L('Ekspor Cadangan','Export Backup'),L('Simpan seluruh data sebagai file JSON','Save all data as a JSON file'))}${item('import','up',L('Impor Cadangan','Import Backup'),L('Pulihkan data dari file JSON','Restore data from a JSON file'))}${item('csv','layers',L('Unduh CSV','Download CSV'),L('Hasil per set untuk spreadsheet','Per-set results for spreadsheets'))}</div>
 ${control(L('Bahasa','Language'),seg('lang',[['id','Indonesia',lang==='id'],['en','English',lang==='en']],L('Bahasa','Language')))}
 ${control(L('Tema','Theme'),seg('theme',[['dark',L('Gelap','Dark'),!isLight()],['light',L('Terang','Light'),isLight()]],L('Tema','Theme')))}
 <p class="small">${L(db.logs.length+' sesi tersimpan di browser ini. Data tidak dikirim ke mana pun. Ekspor cadangan sebelum menghapus data browser atau memindahkan file.',many(db.logs.length,'session')+' saved in this browser. Nothing is sent anywhere. Export a backup before clearing browser data or moving the files.')}</p>`)
}

// ---- program editor ----
const progReps=x=>{const r=String(x.reps).split('/');return seq(+x.n||0).map(n=>r[n]??r.at(-1))};
const progNote=x=>nSet(+x.n);
function programForm(){
 if(editAt>=edit.items.length)editAt=edit.items.length-1;
 const j=editAt,x=edit.items[j];
 const tabs=tabBtn('editAt:-1',L('Info Program','Program Info'),L('Nama, jenis','Name, type'),j<0)+edit.items.map((v,k)=>tabBtn('editAt:'+k,v.name||L('Gerakan Baru','New Exercise'),progNote(v),j===k)).join('')+B('addmove',L('Tambah Gerakan','Add Exercise'),'plus','out compact');
 const moves=[...new Map(source.flatMap(p=>p[2]).filter(a=>a[0]!=='Light Technique Work').map(a=>[a[4],a[0]]))].filter(a=>a[0]!=='none');
 const unit=x?.unit==='s'?L('Detik','Seconds'):L('Repetisi','Reps');
 const pane=!x?`<label>${L('Nama Program','Program Name')}<input data-meta="name" value="${esc(edit.name)}" maxlength="35"></label><label>${L('Jenis Program','Program Type')}<input data-meta="tag" maxlength="16" value="${esc(edit.tag)}" placeholder="${L('Opsional','Optional')}"></label>${programIndex>=source.length&&programIndex<db.program.length?`<div>${B('dropprogram',L('Hapus Program','Delete Program'),'bin','danger')}</div>`:''}`
 :`<div class="fields moverow"><label>${L('Nama Gerakan','Exercise Name')}<input data-field="${j}:name" maxlength="80" value="${esc(x.name)}" placeholder="${L('Nama gerakan','Exercise name')}"></label><label>${L('Contoh Animasi','Animation')}<select data-field="${j}:move">${opt('none',L('Tanpa animasi','No animation'),x.move)+moves.map(([id,n])=>opt(id,n,x.move)).join('')}</select></label></div>
 <div class="trio">${control(L('Jumlah Set','Sets'),stepper('pcount:'+j,'set',`<b>${esc(x.n)}</b>`))}${control('Kg per Dumbbell',stepper('pweight:'+j,L('beban','weight'),`<input data-field="${j}:w" aria-label="${L('Beban kg per alat','Weight in kg per dumbbell')}" type="number" step="any" min="0" value="${esc(x.w)}">`))}${control(L('Jumlah Dumbbell','Dumbbells'),seg('ptool:'+j,[1,2].map(m=>[m,L(m+' buah',String(m)),+x.m===m]),L('Jumlah dumbbell','Number of dumbbells')))}<label>${L('Satuan','Unit')}<select data-field="${j}:unit">${opt('r',L('Repetisi','Reps'),x.unit)+opt('s',L('Detik','Seconds'),x.unit)}</select></label>${control(L('Sisi','Sides'),seg('pside:'+j,[[0,L('Bersama','Both'),!twoSides(x)],[1,'L &amp; R',twoSides(x)]],L('Sisi','Sides')))}</div>
 <div class="tiles reps">${progReps(x).map((r,n)=>`<div class="tile"><small>Set ${n+1} · ${unit}</small>${stepper('prep:'+j+':'+n,unit.toLowerCase()+' set '+(n+1),`<input data-rep="${j}:${n}" aria-label="${unit} set ${n+1}" type="number" min="1" max="99999" value="${esc(r)}">`)}</div>`).join('')}</div>
 <div class="row gap wrap">${j?B('raise:'+j,L('Naikkan','Move Up'),'lift','out compact'):''}${j<edit.items.length-1?B('lower:'+j,L('Turunkan','Move Down'),'down','out compact'):''}<button type="button" class="link quiet push" data-do="drop:${j}">${I('bin',16)}${L('Hapus Gerakan','Delete Exercise')}</button></div>`;
 tabbed(programIndex<db.program.length?'Edit Program · '+edit.name:L('Program Baru','New Program'),tabs,pane,B('close',L('Batal','Cancel'))+B('saveprogram',L('Simpan Program','Save Program'),'check','primary'),'prog'+j);
 modal.classList.add('editor')
}
function stepProgram(action,j,n,dir){
 const x=edit.items[j];
 if(action==='pcount'){const r=progReps(x);x.n=Math.min(50,Math.max(1,(+x.n||0)+dir));x.reps=seq(x.n).map(k=>r[k]??r.at(-1)??'10').join('/')}
 else if(action==='pweight')x.w=bump(x.w,'w',dir);
 else{const r=progReps(x);r[n]=bump(r[n],'r',dir,x.unit);x.reps=r.join('/')}
 programForm()
}
function validTarget(x){
 let a=x.reps.split('/');
 return x.name&&Number.isInteger(x.n)&&x.n>=0&&x.n<=50&&x.w>=0&&x.w<=9999&&[1,2].includes(x.m)&&['r','s'].includes(x.unit)&&(!x.n&&!x.reps||x.n>0&&(a.length===1||a.length===x.n)&&a.every(r=>/^\d{1,5}$/.test(r)&&+r>0))
}
function saveProgram(){
 let p=clone(edit);p.name=p.name.trim();p.tag=p.tag.trim();
 if(!p.name){editAt=-1;programForm()}
 if(!p.name||!p.items.length)return warn(L('Isi nama program dan minimal satu gerakan.','Enter a program name and at least one exercise.'));
 for(let [j,x] of p.items.entries()){
 x.name=x.name.trim();x.n=+x.n;x.w=+x.w;x.m=+x.m;x.reps=x.reps.replace(/\s/g,'');
 if(!x.n)x.reps='';
 if(!validTarget(x)){editAt=j;programForm();return warn(L('Periksa gerakan '+(j+1)+'. Isi nama, 0–50 set dan target sesuai jumlah set.','Check exercise '+(j+1)+'. Enter a name, 0–50 sets and a target matching the set count.'))}
 }
 const added=programIndex===db.program.length;
 db.program[programIndex]=p;view=programIndex;
 const ok=persist();closePop();view=programIndex;render();if(ok)toast(added?L('Program ditambahkan','Program added'):L('Program diperbarui','Program updated'))
}
function addProgram(){
 if(db.program.length>=30)return toast(L('Maksimum 30 program.','Maximum 30 programs.'));
 programIndex=db.program.length;editAt=-1;
 edit={name:'',tag:'',items:[{name:'',n:3,reps:'10',w:0,m:1,unit:'r',move:'none'}]};programForm()
}
// saved history keeps its own names; only the position numbers move up
function removeProgram(){
 const at=programIndex,shiftPid=l=>{if(l.pid>at)l.pid--;else if(l.pid===at)l.pid=at-1};
 if(db.draft?.pid===at)return toast(L('Selesaikan atau buang sesi program ini dulu.',"Finish or discard this program's session first."));
 db.program.splice(at,1);db.logs.forEach(shiftPid);if(db.draft)shiftPid(db.draft);
 for(const [k,v] of Object.entries(db.overrides))if(v===at)delete db.overrides[k];else if(v>at&&v<=db.program.length)db.overrides[k]=v-1;
 view=null;filter=-1;commit(L('Program dihapus','Program deleted'))
}
function commit(msg){let ok=persist();closePop();render();if(ok)toast(msg)}

// ---- files ----
function download(name,text,type){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download='RepLog-'+now()+name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function exportCSV(){
 let rows=[L(["Tanggal","Sesi","Durasi sesi (menit)","Gerakan","Set","Repetisi","Detik","Kg per alat","Jumlah alat","Volume (kg)","Catatan"],["Date","Session","Session duration (min)","Exercise","Set","Reps","Seconds","Kg per dumbbell","Dumbbells","Volume (kg)","Notes"])];
 for(const l of sorted())for(const x of l.items)x.sets.forEach((s,j)=>rows.push([l.date,l.name,l.minutes,x.name,j+1,x.unit==='r'?s.r:'',x.unit==='s'?s.r:'',s.w,s.m,load(x,s),l.notes]));
 download('.csv','\ufeff'+rows.map(row=>row.map(v=>'"'+String(v).replace(/^(?=\s*[-+=@])/,"'").replace(/"/g,'""')+'"').join(';')).join('\r\n'),'text/csv;charset=utf-8')
}
function validate(d){
 function assert(v){if(!v)throw Error('Format tidak sesuai')}
 const str=(s,n=100)=>typeof s==='string'&&s.length<=n,idx=(n,max=6)=>Number.isInteger(n)&&n>=0&&n<=max;
 assert(d.rest===undefined||idx(d.rest,600));
 assert(d.version===1&&Array.isArray(d.program)&&d.program.length>=source.length&&d.program.length<=30&&Array.isArray(d.week)&&d.week.length===7&&d.week.every(i=>idx(i))&&d.overrides&&typeof d.overrides==='object'&&!Array.isArray(d.overrides)&&Array.isArray(d.logs));
 for(let [k,v] of Object.entries(d.overrides))assert(validDate(k)&&idx(v,30));
 const moves=['none',...source.flatMap(a=>a[2].map(b=>b[4]))];
 function checkItem(x){assert(str(x.name)&&str(x.reps,300)&&typeof x.w==='number'&&validTarget(x)&&moves.includes(x.move)&&(x.lr===undefined||typeof x.lr==='boolean'))}
 for(let p of d.program){assert(str(p.name,35)&&p.name&&str(p.tag,16)&&Array.isArray(p.items)&&p.items.length&&p.items.length<=60);p.items.forEach(checkItem)}
 let ids=new Set();
 function checkLog(l,draft){
 assert(str(l.name,35)&&idx(l.pid,29)&&str(l.notes,2000)&&Array.isArray(l.items)&&l.items.length&&l.items.length<=60&&typeof l.started==='number'&&isFinite(l.started)&&typeof l.minutes==='number'&&isFinite(l.minutes));
 assert((l.elapsed===undefined||typeof l.elapsed==='number'&&isFinite(l.elapsed)&&l.elapsed>=0)&&(l.timed===undefined||typeof l.timed==='boolean'));if(!draft){assert(validDate(l.date)&&idx(l.minutes,1440)&&str(l.id)&&/^[a-f0-9-]{36}$/.test(l.id)&&!ids.has(l.id));ids.add(l.id)}
 else assert(!l.id&&str(l.date,15));
 for(let x of l.items){checkItem(x);assert(Array.isArray(x.sets)&&x.sets.length<=50);
 for(let s of x.sets){assert(typeof s.ok==='boolean'&&[1,2].includes(s.m)&&[s.r,s.w].every(n=>typeof n==='number'&&isFinite(n)||draft&&n===''));if(!draft)assert(s.ok&&idx(s.r,99999)&&(s.r>0||!x.n)&&s.w>=0&&s.w<=9999)}
 }
 }
 d.logs.forEach(l=>checkLog(l,false));if(d.draft!==null)checkLog(d.draft,true);return upgrade(d)
}
// data saved with "free" exercises (no sets) gets one set, ready to edit
function upgrade(d){
 const give=x=>{if(x.name==='Light Technique Work'&&x.move==='none')x.move='stretch';if(x.n)return false;x.n=1;x.reps=x.unit==='s'?'60':'10';return true};
 d.program.forEach(p=>p.items.forEach(give));
 d.draft?.items.forEach(x=>{if(give(x))x.sets.forEach(s=>s.r||=+x.reps)});
 return d
}
let incoming;
$('file').onchange=async e=>{
 let f=e.target.files[0];if(!f)return;e.target.value='';
 try{if(f.size>6000000)throw Error();incoming=validate(JSON.parse(await f.text()));
 popup(L('Pulihkan cadangan?','Restore backup?'),`<p>${L('Cadangan berisi '+incoming.logs.length+' sesi. Impor akan mengganti semua data saat ini, termasuk draf dan jadwal.','This backup has '+many(incoming.logs.length,'session')+'. Importing replaces all current data, including the draft and schedule.')}</p>${B('export',L('Cadangkan data saat ini','Back up current data'),'save')}`,B('settings',L('Batal','Cancel'))+B('restore',L('Ganti data','Replace data'),'','danger'))
 }catch{warn(L('File tidak cocok. Pilih JSON hasil ekspor RepLog.','That file does not match. Pick a JSON exported by RepLog.'))}
};
