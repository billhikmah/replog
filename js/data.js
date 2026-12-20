"use strict";
// two languages: every text is written as L(Indonesian, English). The choice is stored apart from the workout data.
const langKey='replog.lang';
let lang=/^id\b/i.test(navigator.language)?'id':'en';
try{const v=localStorage.getItem(langKey);if(v==='id'||v==='en')lang=v}catch{}
function setLang(v){lang=v;try{localStorage.setItem(langKey,v)}catch{}}
const L=(id,en)=>lang==='en'?en:id,locale=()=>L('id-ID','en-GB');
const many=(n,word)=>n+' '+word+(n===1?'':'s'),nSet=n=>L(n+' set',many(n,'set')),nMove=n=>L(n+' gerakan',many(n,'exercise'));
// dark is the default look; light is a choice kept like the language
const themeKey='replog.theme',isLight=()=>document.documentElement.dataset.theme==='light';
try{if(localStorage.getItem(themeKey)==='light')document.documentElement.dataset.theme='light'}catch{}
function setTheme(v){document.documentElement.dataset.theme=v;try{localStorage.setItem(themeKey,v)}catch{}}
const $=id=>document.getElementById(id), modal=$('modal'), clone=structuredClone;
const icons={
grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
dumb:'M6 3 3 6l15 15 3-3zM9 6l2-2M4 11l2-2m9 9-2 2m7-7-2 2M3 3l1.5 1.5m15 15L21 21',
gym:'m6 7 11 11m-9-8-2 2-5-5 2-2m7 3 2-2-5-5-2 2m11 13-2 2 5 5 2-2m-3-3 3 3m-3-7 5 5-2 2m-7-7 2-2m-1 9-4-4 2-2M3 3l2 2',
weight:'M3 9v6m3-9v12m12-12v12m3-9v6M6 12h12M1 12h2m18 0h2',
cal:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18m-13 4h.3m3.7 0h.3m3.7 0h.3M8 17h.3m3.7 0h.3',
history:'M3 4v5h5M3.4 9A9 9 0 1 1 3 15m9-8v5l3 2',
graph:'M3 3v18h18M8 16v-4m5 4V6m5 10V9',
settings:'M10 2h4l.8 2.5 2.1 1.2 2.5-.5 2 3.5-1.7 2v2.5l1.7 2-2 3.5-2.5-.5-2.1 1.2L14 22h-4l-.8-2.6-2.1-1.2-2.5.5-2-3.5 1.7-2v-2.5l-1.7-2 2-3.5 2.5.5 2.1-1.2zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
plus:'M12 5v14M5 12h14',close:'m6 6 12 12M18 6 6 18',check:'m4 12 5 5L20 6',right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',arrow:'M4 12h16m-6-6 6 6-6 6',
layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
edit:'m15 5 4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1z',
play:'M6 4.5Q6 3 7.5 4l12 7q1.5 1 0 2l-12 7Q6 21 6 19.5Z',pause:'M7 5h3v14H7zM14 5h3v14h-3z',
bin:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-8 4v7m4-7v7',
save:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',up:'M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5',
moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
target:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9m-4 0v4h4',
rise:'m3 17 7-7 4 4 7-8m-6 0h6v6',down:'M6 9l6 6 6-6',lift:'M6 15l6-6 6 6'
};
icons.gym='m6 4-2 2 5 5 2-2zM4 8l-2 2 3 3 2-2m1-7 2-2 3 3-2 2M9 9l6 6m0-2-2 2 5 5 2-2zm2 0 2-2 3 3-2 2m-7 1-2 2 3 3 2-2';
icons.gym='M3 9v6m3-9v12m12-12v12m3-9v6M6 12h12M1 12h2m18 0h2';
const I=(k,n=19)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="${['play','pause'].includes(k)?'currentColor':'none'}" stroke="currentColor" stroke-width="${k==='gym'?2.6:1.85}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}" ${k==='gym'?'transform="rotate(-43 12 12)"':''}/></svg>`;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const B=(act,label,k='',style='out')=>`<button type="button" class="btn ${style}" data-do="${act}">${k?I(k,17):''}${label}</button>`;
const ic=(act,k,title,style='')=>`<button type="button" class="icon ${style}" data-do="${act}" title="${esc(title)}" aria-label="${esc(title)}">${I(k)}</button>`;
const link=(act,label,k='')=>`<button type="button" class="link" data-do="${act}">${label}${k?I(k,16):''}</button>`;
const opt=(val,name,v)=>`<option value="${esc(val)}" ${String(val)===String(v)?'selected':''}>${esc(name)}</option>`;
const seq=n=>Array.from({length:n},(_,i)=>i),num=n=>n.toLocaleString(locale(),{maximumFractionDigits:2});
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'), dt=s=>new Date(s+'T12:00:00'),now=()=>iso(new Date()),shift=(s,n)=>{let d=dt(s);d.setDate(d.getDate()+n);return iso(d)},wd=s=>(dt(s).getDay()+6)%7,mon=s=>shift(s,-wd(s)),fmt=(s,o={day:'numeric',month:'short'})=>dt(s).toLocaleDateString(locale(),o),full=s=>fmt(s,{weekday:'long',day:'numeric',month:'long',year:'numeric'}),days=['Sen','Sel','Rab','Kam','Jum','Sab','Min'];
const source=[
['Back & Bicep','Pull',[
['Dumbbell Single-Arm Row',3,'20/20/20',11,'row'],['Dumbbell Hammer Curl',3,'10/10/10',11,'hammer'],['Dumbbell Concentration Curl',3,'5/6/6',11,'concentration'],['Dumbbell Bicep Curl',3,'10',8,'curl'],['Dumbbell Pullover',3,'25',8,'pullover']]],
['Chest','Push',[
['Dumbbell Floor Press',4,'30',9.5,'floor'],['Dumbbell Floor Squeeze Press',3,'15',8,'squeeze'],['Dumbbell Fly',3,'12',8.25,'fly'],['Push-up',3,'10',0,'push']]],
['Legs & Abs','',[
['Dumbbell Squat',3,'15',8,'squat'],['Dumbbell Calf Raises',3,'20',8,'calf',2],['Dumbbell Deadlift',3,'20',8,'dead',2],['Sit Up',3,'10',0,'sit'],['Plank',1,'50',0,'plank',1,'s']]],
['Shoulder','',[
['Shoulder Press',3,'10',8,'press',2],['Lateral Raise dengan Dumbbell',4,'10',5,'lateral'],['Front Raise',3,'10',5,'front'],['Rear Delt',3,'7',5,'rear']]],
['Tricep','Push Heavy',[
['Overhead Tricep Extension',3,'10',6.5,'ext'],['Tricep Kickback',3,'10',5.5,'kick'],['Barbell Floor Press',4,'15',16.5,'bar'],['Skull Crusher',3,'6',5.5,'skull']]],
['Core & Recovery','',[
['Cross Body Knee Raises',2,'50',0,'knee'],['Plank',1,'30',0,'plank',1,'s'],['Mobility / Stretching',1,'60',0,'stretch',1,'s'],['Light Technique Work',1,'60',0,'stretch',1,'s']]]
];
