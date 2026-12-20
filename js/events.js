"use strict";
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,slow=false,phase=.2;
// one rep: lift, hold, lower more slowly, rest
const ease=v=>v*v*v*(v*(v*6-15)+10),tempo=p=>p<.4?ease(p/.4):p<.5?1:p<.94?1-ease((p-.5)/.44):0;
// instead of scrollbars, make whatever does not fit a little smaller (wide screens only)
function shrink(){
 trim(document.querySelector('.grid.even>div.stack'),'.record');trim(document.querySelector('.sidenote'),'.past');
 const pad=modal.querySelector(':scope>.pad:not(:has(.tabs,.detailgrid))');
 const boxes=[...document.querySelectorAll('.moves,.ordercard,.tabs,.pane:not(:has(.setside,[data-rep]))')].map(e=>[e,e]);
 if(pad&&modal.open)boxes.push([modal,pad]);
 for(const [box,content] of boxes){
 content.style.zoom='';
 if(innerWidth<=860||[...content.querySelectorAll('.ticks')].some(t=>t.children.length>6))continue;
 for(let z=.96;z>=.48&&(box.scrollHeight>box.clientHeight+1||box.scrollWidth>box.clientWidth+1);z-=.04)content.style.zoom=z
 }
}
function trim(box,entry){
 if(!box||innerWidth<=860)return;
 for(let items=box.querySelectorAll(entry);items.length>1&&box.scrollHeight>box.clientHeight+1;items=box.querySelectorAll(entry))items[items.length-1].remove()
}
function stageHTML(move){
 if(!athlete.has(move))return '<div class="note">'+L('Gerakan ini tanpa animasi.','No animation for this exercise.')+'</div>';
 const controls=move==='plank'?'':`<div class="controls">${B('speed',slow?L('0,5×','0.5×'):'1×','','out compact')}${ic('pause',paused?'play':'pause',L('Putar atau jeda animasi','Play or pause animation'),'out')}</div>`;
 return `<div class="stage" id="scene" data-move="${move}">${controls}</div>`
}
function animate(move){
 const scene=$('scene');if(!scene)return;
 const draw=athlete.stage(scene,move);
 if(!draw){scene.textContent=L('Browser ini tidak mendukung animasi 3D.','This browser does not support 3D animation.');return}
 let last=performance.now(),dirty=true;
 const frame=t=>{
 if(!scene.isConnected)return;
 if(!paused){phase+=(t-last)*(slow?.00014:.00028);dirty=true}
 last=t;
 if(dirty){draw(tempo(phase%1));dirty=paused?false:dirty}
 activeFrame=requestAnimationFrame(frame)
 };
 draw(tempo(phase%1));activeFrame=requestAnimationFrame(frame)
}
function demo(x){
 popup(x.name,`${stageHTML(x.move)}<div class="between"><b>Target</b><span class="wraptext">${target(x)} · ${weight(x)}</span></div>`,B('close',L('Tutup','Close')));
 animate(x.move)
}

document.addEventListener('input',e=>{if(e.target.id==='search'){search=e.target.value;historyOffset=0;$('results').innerHTML=historyResults()}});
document.addEventListener('change',e=>{
 switch(e.target.id){
 case 'filter':historyOffset=0;filter=+e.target.value;$('results').innerHTML=historyResults();break;
 case 'metric':metric=e.target.value;render();break
 }
 if(e.target.dataset.field?.match(/:(unit|move)$/))programForm();
});
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-do]');if(!button)return;
 const parts=button.dataset.do.split(':'),[action,a,b]=parts,i=+a,j=+b;
 switch(action){
 case 'close':closePop();render();break;
 case 'nav':nav(i);break;
 case 'view':view=i;render();break;
 case 'open':if(i!==current())demo(db.program[i].items[j]);else openSession(i,j);break;
 case 'info':openSession(current(),-1);break;
 case 'tick':tick(i,j,+parts[3],parts[4]&&+parts[4]);break;
 case 'tickmove':tick(i,j);break;
 case 'tstart':timerStart();break;
 case 'skiprest':restSkipped=now();render();break;
 case 'tpause':timerPause();break;
 case 'rest':pickRest(i);break;
 case 'skiptimer':stopRest();paintTimer();break;
 case 'tfinish':askFinish();break;
 case 'savesession':session=db.draft;if(session)finish();break;
 case 'savelog':finish();break;
 case 'pick':pickSession();break;
 case 'choose':if(db.draft&&!begun(db.draft))db.draft=null;db.overrides[now()]=i;view=null;persist();closePop();render();break;
 case 'moveAt':moveAt=i;logForm();break;
 case 'editAt':editAt=i;programForm();break;
 case 'historyPage':historyOffset=i;$('results').innerHTML=historyResults();break;
 case 'step':stepSet(+parts[1],+parts[2],parts[3],+parts[4]);break;
 case 'speed':slow=!slow;button.textContent=slow?L('0,5×','0.5×'):'1×';break;
 case 'pause':paused=!paused;button.innerHTML=I(paused?'play':'pause');break;
 case 'settings':settings();break;
 case 'lang':setLang(a);render();settings();break;
 case 'theme':setTheme(a);settings();break;
 case 'pickfocus':pickFocus();break;
 case 'focusmove':focusMove=moveList[i];closePop();render();break;
 case 'export':download('.json',JSON.stringify(db),'application/json');break;
 case 'csv':exportCSV();break;
 case 'import':$('file').click();break;
 case 'restore':{
 if(!available)return warn(L('Penyimpanan lokal tidak tersedia. Coba muat ulang di browser yang mengizinkan penyimpanan.','Local storage is unavailable. Reload in a browser that allows storage.'));
 let old=db;db=incoming;if(!persist()){db=old;return}
 incoming=null;closePop();nav(0);toast(L('Cadangan dipulihkan','Backup restored'));break}
 case 'record':record();break;
 case 'new':start(+$('recordPlan').value,$('recordDate').value);break;
 case 'resume':resume();break;
 case 'discard':confirmBox(L('Buang Sesi?','Discard Session?'),L('Centang, catatan, dan waktu sesi ini akan hilang.','Ticks, notes and time of this session will be lost.'),'dropdraft',L('Buang Sesi','Discard Session'),'resume');break;
 case 'dropdraft':db.draft=null;commit(L('Sesi dibuang','Session discarded'));break;
 case 'markall':case 'mark':{
 const sets=(action==='mark'?[session.items[i]]:session.items).flatMap(x=>x.sets),on=sets.some(s=>!s.ok);sets.forEach(s=>check(s,on));rested(session,on);draftSave();logForm();break}
 case 'count':{
 const x=session.items[i],s=x.sets.at(-1);
 if(j<0){if(x.sets.length>1)x.sets.pop()}else if(x.sets.length<50)x.sets.push({r:s?.r??(+x.reps.split('/')[0]),w:s?.w??x.w,m:s?.m??x.m,ok:false});
 draftSave();logForm();break}
 case 'pcount':case 'pweight':stepProgram(action,i,0,j);break;
 case 'prep':stepProgram(action,i,j,+parts[3]);break;
 case 'ptool':edit.items[i].m=j;programForm();break;
 case 'pside':edit.items[i].lr=!!j;programForm();break;
 case 'tool':session.items[i].sets.forEach(s=>s.m=j);draftSave();logForm();break;
 case 'detail':detail(a);break;
 case 'revise':moveAt=0;session=clone(db.logs.find(l=>l.id===a));logForm();break;
 case 'remove':confirmBox(L('Hapus Sesi?','Delete Session?'),L('Sesi ini akan dihapus dari riwayat dan statistik.','This session will be removed from history and statistics.'),'delete:'+a,L('Hapus Sesi','Delete Session'),'detail:'+a);break;
 case 'delete':db.logs=db.logs.filter(l=>l.id!==a);commit(L('Sesi dihapus','Session deleted'));break;
 case 'edit':editAt=0;programIndex=i;edit=clone(db.program[i]);programForm();break;
 case 'raise':case 'lower':case 'drop':case 'addmove':{
 const items=edit.items;
 if(action==='drop')items.splice(i,1);
 else if(action==='addmove'){
 if(items.length>=60)return warn(L('Maksimum 60 gerakan per sesi.','Maximum 60 exercises per session.'));
 items.push({name:'',n:3,reps:'10',w:0,m:1,unit:'r',move:'none'})
 }else{const dest=i+(action==='raise'?-1:1);[items[i],items[dest]]=[items[dest],items[i]]}
 editAt=action==='addmove'?items.length-1:action==='drop'?Math.max(0,Math.min(i,items.length-1)):action==='raise'?i-1:i+1;programForm();if(action==='addmove'){modal.querySelector('[data-field="'+(items.length-1)+':name"]').focus()}break}
 case 'saveprogram':saveProgram();break;
 case 'addprogram':addProgram();break;
 case 'dropprogram':confirmBox(L('Hapus Program?','Delete Program?'),L('Program "'+edit.name+'" akan dihapus. Riwayat latihannya tetap ada.','Program "'+edit.name+'" will be deleted. Its workout history stays.'),'removeprogram',L('Hapus Program','Delete Program'),'close');break;
 case 'removeprogram':removeProgram();break
 }
});
// a press and release outside the dialog closes it
let pressedOutside=false;
modal.addEventListener('pointerdown',e=>{
 const r=modal.getBoundingClientRect(),inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
 // the session dialog is a see-through frame: its gaps count as outside
 pressedOutside=e.target===modal&&(!inside||modal.classList.contains('session'))
});
modal.addEventListener('click',e=>{if(pressedOutside&&e.target===modal){closePop();render()}pressedOutside=false});
window.addEventListener('resize',()=>{if(page===1&&!modal.open)render();else shrink()});
let dayAtLoad=now();
function midnight(){if(!modal.open&&now()!==dayAtLoad){dayAtLoad=now();view=null;render()}}
setInterval(midnight,30000);
window.addEventListener('focus',midnight);
window.addEventListener('storage',e=>{if(e.key===key&&e.newValue!==raw){available=false;render();warn(L('Data berubah di tab lain. Muat ulang untuk melihat data terbaru.','Data changed in another tab. Reload to see the latest.'))}});
loadLocal();
render();
