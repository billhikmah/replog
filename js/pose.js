"use strict";
// 3D athlete drawn with WebGL. x = lateral, y = up, z = forward. Bone lengths are fixed.
const athlete=(()=>{
 const add=(...v)=>v.reduce((a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]),mul=(a,n)=>[a[0]*n,a[1]*n,a[2]*n],sub=(a,b)=>add(a,mul(b,-1)),
 dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),
 cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 mix=(a,b,t)=>a+(b-a)*t,mix3=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t)),rad=a=>a*Math.PI/180,sides=[-1,1];
 // rotate direction a toward direction b
 const slerp=(a,b,t)=>{
 a=unit(a);b=unit(b);const o=Math.acos(Math.max(-1,Math.min(1,dot(a,b))));
 return o<.001?a:add(mul(a,Math.sin((1-t)*o)/Math.sin(o)),mul(b,Math.sin(t*o)/Math.sin(o)))
 };
 // two-bone solver: returns [joint, end] for a limb from root reaching toward target, bending toward pole
 const reach=(root,target,l1,l2,pole)=>{
 const v=sub(target,root),d=Math.max(Math.abs(l1-l2)+.1,Math.min(l1+l2-.05,len(v))),dir=unit(v),a=(l1*l1-l2*l2+d*d)/(2*d),
 side=unit(sub(pole,mul(dir,dot(pole,dir))));
 return [add(root,mul(dir,a),mul(side,Math.sqrt(Math.max(0,l1*l1-a*a)))),add(root,mul(dir,d))]
 };

 // camera [yaw, elevation] and highlighted muscle per move
 const view={row:[82,14],hammer:[38,12],concentration:[44,16],curl:[38,12],pullover:[68,24],floor:[48,30],squeeze:[52,28],fly:[38,34],push:[66,18],squat:[60,12],calf:[68,10],dead:[72,12],sit:[72,18],plank:[66,18],press:[24,10],lateral:[18,12],front:[64,12],rear:[22,20],ext:[58,10],kick:[72,12],bar:[50,30],skull:[68,22],knee:[32,12],stretch:[14,10]};
 const muscles={row:'back',hammer:'biceps',concentration:'biceps',curl:'biceps',pullover:'chest',floor:'chest',squeeze:'chest',fly:'chest',push:'triceps',bar:'chest',squat:'legs',calf:'calves',dead:'legs',sit:'abs',plank:'abs',knee:'abs',stretch:'abs',press:'shoulders',lateral:'shoulders',front:'shoulders',rear:'shoulders',ext:'triceps',kick:'triceps',skull:'triceps'};

 // joint positions of one move at progress t (0 = start, 1 = end)
 function rig(k,t){
 const lying=['pullover','floor','squeeze','fly','bar','skull','sit'].includes(k),prone=k==='push'||k==='plank';
 let P=[0,79,0],pitch=0,roll=0,twist=0,tilt=0,ankle,feet,knees;
 if(lying){P=[0,10,10];pitch=k==='sit'?mix(-90,-28,t):-90;feet=sides.map(j=>[j*13,5,56]);knees=sides.map(j=>[j*.15,1,0])}
 if(prone){
 const shoulderY=k==='push'?mix(56,22,t):28+Math.sin(t*Math.PI*2)*.6,a=Math.asin((shoulderY-9)/113);
 P=[0,9+74.5*Math.sin(a),-60+74.5*Math.cos(a)];pitch=90-a*180/Math.PI;
 feet=sides.map(j=>[j*9,9,-60]);knees=sides.map(()=>[0,-1,0]);
 tilt=-60+113*Math.cos(Math.asin(((k==='push'?56:28)-9)/113))
 }
 if(k==='row'){P=[0,68,-8];pitch=74}
 if(k==='rear'){P=[0,68,-10];pitch=68}
 if(k==='kick'){P=[0,69,-8];pitch=60}
 if(k==='squat'){P=[0,mix(79,46,t),mix(0,-20,t)];pitch=mix(2,36,t)}
 if(k==='dead'){P=[0,mix(79,69,t),mix(0,-17,t)];pitch=mix(2,78,t)}
 if(k==='concentration'){P=[0,40,0];pitch=30;feet=sides.map(j=>[j*29,5,34]);knees=sides.map(j=>[j*.4,.6,1])}
 if(k==='stretch')roll=mix(-17,17,t);
 if(k==='knee'){pitch=mix(0,14,t);twist=mix(0,-28,t)}
 if(k==='calf'){const a=rad(mix(14,52,t));ankle=[2+12.4*Math.sin(a),12-12.4*Math.cos(a)];P=[0,ankle[0]+74,ankle[1]]}
 feet??=sides.map(j=>ankle?[j*10,...ankle]:[j*(k==='squat'?15:11),5,0]);
 knees??=sides.map(j=>[j*.12,0,1]);

 const p=rad(pitch),r=rad(roll),w=rad(twist),
 turn=v=>{v=[v[0]*Math.cos(w)+v[2]*Math.sin(w),v[1],-v[0]*Math.sin(w)+v[2]*Math.cos(w)];return [v[0]*Math.cos(r)-v[1]*Math.sin(r),v[0]*Math.sin(r)+v[1]*Math.cos(r),v[2]]},
 R=turn([1,0,0]),U=turn([0,Math.cos(p),Math.sin(p)]),F=turn([0,-Math.sin(p),Math.cos(p)]),
 C=add(P,mul(U,42)),head=add(C,mul(U,19),mul(F,1.5));
 const out={P,C,head,R,U,F,lying,prone,legs:[],arms:[],bells:[],track:[]};
 // direction given as (away from body, along spine, out of chest) for side j
 const body=(j,[o,u,f])=>add(mul(R,j*o),mul(U,u),mul(F,f)),world=(j,[x,y,z])=>[j*x,y,z];

 sides.forEach((j,i)=>{
 const H=add(P,[j*9.5,0,0]);
 let [K,A]=reach(H,feet[i],38,37,knees[i]);
 if(k==='knee'&&j===1){K=add(H,mul(slerp([0,-1,0],[-.4,.15,1],t),38));A=add(K,mul(slerp([0,-1,0],[0,-1,-.15],t),37))}
 const toe=add(A,prone?[0,-7,5]:k==='calf'?sub([j*10,2,12],A):k==='knee'&&j===1?[0,mix(-3,-9,t),mix(12,8,t)]:[j*2,-3,12]);
 out.legs.push([H,K,A,toe]);

 const S=add(C,mul(R,j*18),mul(U,-4));
 let u,f,arm;
 const fk=(a,b,frame=body)=>{u=unit(frame(j,a));f=unit(frame(j,b))},
 swing=(a,b,c,d,frame=body)=>{u=slerp(frame(j,a),frame(j,c),t);f=slerp(frame(j,b),frame(j,d),t)},
 ik=(target,pole)=>{arm=reach(S,target,28,26,pole)};
 switch(k){
 case 'row':if(j===1)swing([.06,-.27,.96],[.02,-.27,.96],[.2,-.93,-.32],[0,-.3,.95]);else fk([.04,-.27,.96],[-.04,-.27,.96]);break;
 case 'curl':case 'hammer':swing([.14,-1,.02],[.12,-1,.14],[.1,-.97,.24],[.04,.82,.57]);break;
 case 'concentration':if(j===1)swing([-.12,-.68,.72],[0,-.68,.72],[-.12,-.68,.72],[-.05,.74,-.31]);else fk([.12,-.75,.66],[-.3,-.45,.84]);break;
 case 'pullover':swing([-.08,1,0],[-.55,.83,-.05],[-.08,.08,1],[-.55,.05,.83]);break;
 case 'floor':swing([.9,-.43,-.08],[-.05,0,1],[.14,0,1],[-.08,0,1]);break;
 case 'bar':swing([.9,-.43,-.08],[0,0,1],[.28,0,.96],[0,0,1]);break;
 case 'squeeze':swing([.22,-.97,-.08],[-.62,.2,.76],[-.2,0,.98],[-.28,0,.96]);break;
 case 'fly':swing([1,0,-.06],[.95,0,.3],[.08,0,1],[-.24,0,.97]);break;
 case 'skull':swing([.06,.12,1],[-.12,.95,-.3],[.06,.12,1],[-.14,.1,1]);break;
 case 'press':swing([.95,-.3,.12],[-.02,1,.1],[.3,.95,.04],[-.28,.96,0]);break;
 case 'lateral':swing([.14,-1,0],[.12,-1,.08],[1,0,.12],[1,-.02,.18]);break;
 case 'front':swing([.1,-1,.05],[.08,-1,.08],[.02,.06,1],[-.02,.08,1]);break;
 case 'rear':swing([.12,-1,.05],[0,-1,.1],[1,-.05,.02],[1,-.16,.1],world);break;
 case 'kick':swing([.1,-.99,-.06],[0,-.5,.87],[.1,-.99,-.06],[.02,-1,-.02]);break;
 case 'ext':swing([.14,.99,.06],[-.62,-.3,-.72],[.14,.99,.06],[-.62,.78,0]);break;
 case 'squat':ik(add(C,mul(F,17),mul(U,-13),mul(R,j*4.5)),add(mul(U,-1),mul(R,j*.45),mul(F,-.1)));break;
 case 'calf':fk([.15,-1,0],[.08,-1,.05]);break;
 case 'dead':fk([.06,-1,.02],[.02,-1,.04],world);break;
 case 'push':ik([j*23,3,tilt],[j*.75,0,-1]);break;
 case 'plank':fk([.02,-1,0],[-.16,-.02,1],world);break;
 case 'sit':ik(add(head,mul(R,j*9),mul(F,-5)),add(mul(R,j),mul(F,.5)));break;
 case 'knee':ik(add(head,mul(R,j*9),mul(F,-5)),add(mul(R,j),mul(F,-.25),mul(U,-.3)));break;
 case 'stretch':fk([.3,.95,0],[-.2,.98,.02]);break;
 default:fk([.14,-1,0],[.1,-1,.1])
 }
 if(!arm){const E=add(S,mul(u,28));arm=[E,add(E,mul(f,26))]}
 const [E,hand]=arm;f??=unit(sub(hand,E));
 out.arms.push([S,E,hand]);

 const axis={curl:R,press:R,front:R,floor:R,squat:R,dead:R,calf:F,lateral:F,rear:[0,0,1],fly:U,squeeze:U,row:U}[k]??unit(cross(f,R));
 if(['curl','hammer','press','lateral','front','rear','floor','squeeze','fly','skull','dead','calf','kick'].includes(k)||(['row','concentration'].includes(k)&&j===1)){
 out.bells.push([add(hand,mul(f,1.5)),axis]);
 if(!['squat','calf'].includes(k))out.track.push(hand)
 }
 });
 const [left,right]=out.arms,middle=mix3(left[2],right[2],.5);
 // one dumbbell held by both hands, standing along the forearms
 if(k==='pullover'||k==='ext'){
 const a=unit(add(sub(left[2],left[1]),sub(right[2],right[1])));
 out.bells.push([add(middle,mul(a,3)),a]);out.track.push(middle)
 }
 if(k==='squat')out.bells.push([add(middle,[0,-2,0]),[0,1,0]]);
 if(k==='bar'){out.bar=middle;out.track.push(middle)}
 if(k==='sit')out.track.push(head);
 if(k==='push')out.track.push(C);
 if(k==='knee')out.track.push(out.legs[1][1]);
 return out
 }

 const ACCENT=[.17,.93,.74],SKIN=[.80,.56,.43],SHIRT=[.13,.19,.29],SHORTS=[.075,.085,.12],HAIR=[.11,.075,.06],
 SHOE=[.90,.92,.95],SOLE=[.20,.23,.30],METAL=[.62,.66,.74],PLATE=[.10,.11,.14],BENCH=[.17,.22,.33],MAT=[.11,.17,.25];
 const norm=a=>unit(a),lerp3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],
 clamp=v=>Math.max(0,Math.min(1,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v)},
 // 1 inside [a,b], fading out over w on both sides
 band=(v,a,b,w)=>smooth((v-a)/w+.5)*smooth((b-v)/w+.5);

 // ---- geometry buffer ----
 const MAX=40000,V=new Float32Array(MAX*10),Ix=new Uint16Array(MAX*6);let nv=0,ni=0;
 const vert=(p,n,c,g)=>{const o=nv*10;V[o]=p[0];V[o+1]=p[1];V[o+2]=p[2];V[o+3]=n[0];V[o+4]=n[1];V[o+5]=n[2];V[o+6]=c[0];V[o+7]=c[1];V[o+8]=c[2];V[o+9]=g;return nv++};
 const tri=(a,b,c)=>{Ix[ni++]=a;Ix[ni++]=b;Ix[ni++]=c};
 const SEG=20;
 // closed surface through elliptical rings {c,u,v,rx,ry,s,t}
 function surface(rings,color,gloss){
 const P=rings.map(r=>seq(SEG).map(k=>{const a=k/SEG*Math.PI*2,x=Math.cos(a)*r.rx,y=Math.sin(a)*r.ry;return [r.c[0]+r.u[0]*x+r.v[0]*y,r.c[1]+r.u[1]*x+r.v[1]*y,r.c[2]+r.u[2]*x+r.v[2]*y]})),
 base=nv,last=rings.length-1;
 rings.forEach((r,i)=>{for(let k=0;k<SEG;k++){
 const p=P[i][k],du=sub(P[i][(k+1)%SEG],P[i][(k+SEG-1)%SEG]),dv=sub(P[Math.min(last,i+1)][k],P[Math.max(0,i-1)][k]);
 let n=cross(du,dv);
 if(len(n)<1e-4)n=mul(r.t,i?1:-1);else{n=norm(n);if(dot(n,sub(p,r.c))<0)n=mul(n,-1)}
 vert(p,n,typeof color==='function'?color(r.s,n):color,gloss)
 }});
 for(let i=0;i<last;i++)for(let k=0;k<SEG;k++){const a=base+i*SEG+k,b=base+i*SEG+(k+1)%SEG;tri(a,b,a+SEG);tri(b,b+SEG,a+SEG)}
 }
 // add rounded ends to a list of rings
 function capped(rings,h0=1,h1=1){
 const cap=(r,dir,h)=>[1,2,3].map(k=>{const a=k*Math.PI/6,q=Math.max(.02,Math.cos(a));
 return {...r,c:add(r.c,mul(r.t,dir*Math.sin(a)*Math.min(r.rx,r.ry)*h)),rx:r.rx*q,ry:r.ry*q}});
 return [...cap(rings[0],-1,h0).reverse(),...rings,...cap(rings.at(-1),1,h1)]
 }
 // rings along a centre line; size(s) gives [rx,ry]; frame starts from ref and is carried along
 function sweep(points,size,ref){
 let u;
 return points.map(({c,s},i)=>{
 const t=norm(sub(points[Math.min(points.length-1,i+1)].c,points[Math.max(0,i-1)].c));
 u=u??ref;u=sub(u,mul(t,dot(u,t)));if(len(u)<.05)u=cross(t,[0,0,1]);u=norm(u);
 const [rx,ry]=size(s);return {c,u,v:cross(t,u),rx,ry,s,t}
 })
 }
 const table=(rows,s)=>{
 if(s<=rows[0][0])return rows[0].slice(1);
 for(let i=1;i<rows.length;i++)if(s<=rows[i][0]){const a=rows[i-1],b=rows[i],t=(s-a[0])/(b[0]-a[0]);return a.slice(1).map((v,k)=>v+(b[k+1]-v)*t)}
 return rows.at(-1).slice(1)
 };
 // centre line of a two-bone limb, s 0..2, with a rounded bend so the skin is continuous
 const bend=(A,J,B)=>s=>{
 const d=.2;
 if(s<=1-d)return lerp3(A,J,s);
 if(s>=1+d)return lerp3(J,B,s-1);
 const q=(s-1+d)/(2*d);return lerp3(lerp3(lerp3(A,J,1-d),J,q),lerp3(J,lerp3(J,B,d),q),q)
 };
 const ARM=[[0,4.9],[.2,5.7],[.5,5.5],[.8,4.5],[1,3.9],[1.25,4.7],[1.6,3.8],[2,2.4]],
 LEG=[[0,6.6],[.25,8.1],[.7,6.9],[1,5],[1.28,6.1],[1.55,4.9],[2,2.8]];
 const limb=(line,rows,s0,s1,grow,color,ref,gloss,h0=1,h1=1)=>{
 const n=Math.max(4,Math.round((s1-s0)*14)),pts=seq(n+1).map(i=>{const s=s0+(s1-s0)*i/n;return {c:line(s),s}});
 surface(capped(sweep(pts,s=>{const r=table(rows,s)[0]+grow;return [r,r]},ref),h0,h1),color,gloss)
 };
 const ball=(c,x,y,z,R,U,F,color,gloss=.15)=>surface(capped(seq(5).map(i=>{const h=-.8+i*.4,q=Math.sqrt(1-h*h);return {c:add(c,mul(U,h*y)),u:R,v:F,rx:x*q,ry:z*q,s:h,t:U}}),.5,.5),color,gloss);
 // flat shaded prism around an axis
 function prism(c,axis,r,half,sides,color,gloss,round){
 const a=norm(cross(axis,Math.abs(axis[1])<.9?[0,1,0]:[1,0,0])),b=cross(axis,a),
 dir=k=>{const w=k/sides*Math.PI*2;return add(mul(a,Math.cos(w)),mul(b,Math.sin(w)))},
 at=(k,o,s=r)=>add(c,mul(axis,o),mul(dir(k),s));
 for(let k=0;k<sides;k++){
 const n0=dir(round?k:k+.5),n1=dir(round?k+1:k+.5),i=nv;
 vert(at(k,-half),n0,color,gloss);vert(at(k+1,-half),n1,color,gloss);vert(at(k+1,half),n1,color,gloss);vert(at(k,half),n0,color,gloss);tri(i,i+1,i+2);tri(i,i+2,i+3);
 for(const e of [-1,1]){const n=mul(axis,e),j=nv;vert(add(c,mul(axis,e*half)),n,color,gloss);vert(at(k,e*half,r*.92),n,color,gloss);vert(at(k+1,e*half,r*.92),n,color,gloss);tri(j,j+1,j+2)}
 }
 }
 const box=(x0,x1,y0,y1,z0,z1,color)=>{
 const q=(a,b,c,d,n)=>{const i=nv;[a,b,c,d].forEach(p=>vert(p,n,color,.2));tri(i,i+1,i+2);tri(i,i+2,i+3)};
 q([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],[0,1,0]);q([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0]);
 q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1]);q([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[0,0,-1]);
 q([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0],[1,0,0]);q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0])
 };

 // torso cross sections: height above the pelvis, half width, half depth, forward shift
 const TORSO=[[-6,6,4.5,0],[-2,12.2,7.8,-.4],[4,12.4,8,-.3],[12,9.3,6.3,.2],[20,10,6.8,.4],[28,12.6,8.6,.9],[34,14.6,9,.9],[38,16,7.8,.2],[42,11,6,-.2],[45,5.2,4.6,0]];
 const HEAD=[[-9.6,1.6,1.8,3.4],[-7.6,4.4,5,2.2],[-4,6.4,7.4,.8],[0,7.3,8.3,0],[4,7.4,8.5,-.3],[7.5,6,7,-.5],[10,2.6,3,-.6]];

 function build(k,t){
 nv=ni=0;
 const m=rig(k,t),{P,C,head,R,U,F}=m,target=muscles[k],glow=(base,w)=>lerp3(base,ACCENT,clamp(w)*.78),arms=target==='biceps'||target==='triceps',single=k==='row'||k==='concentration';

 // benches
 if(k==='row'){const [x,y,z]=m.arms[0][2];box(x-4,x+4,0,y-9,z-3,z+3,BENCH);box(x-10,x+10,y-9,y-3.5,z-14,z+14,BENCH)}
 if(k==='concentration'){box(-7,7,0,25,-8,4,BENCH);box(-16,16,25,31,-15,12,BENCH)}

 // torso
 const spine=TORSO.map(([h,w,d,f])=>({c:add(P,mul(U,h),mul(F,f)),u:R,v:F,rx:w,ry:d,s:h,t:U}));
 surface(capped(spine,.7,.35),(h,n)=>{
 if(h<7)return SHORTS;
 const front=dot(n,F),w=target==='chest'?band(h,27,37,5)*smooth((front-.25)*2.2):target==='abs'?band(h,9,25,6)*smooth(((m.prone?Math.abs(dot(n,R))+.15:front)-.35)*2.4):target==='back'?band(h,17,37,6)*smooth((-front-.2)*2):0;
 return glow(h>43?SKIN:SHIRT,w)
 },.16);
 // neck and head
 surface(sweep([0,1,2,3].map(i=>({c:lerp3(add(C,mul(U,1)),add(head,mul(U,-5),mul(F,-.6)),i/3),s:i/3})),()=>[4.3,4.3],R),SKIN,.12);
 const skull=HEAD.map(([h,w,d,f])=>({c:add(head,mul(U,h),mul(F,f)),u:R,v:F,rx:w,ry:d,s:h,t:U}));
 surface(capped(skull,.5,.6),(h,n)=>h>4.6||dot(n,F)<-.2&&h>-3.5||Math.abs(dot(n,R))>.8&&h>1.5?HAIR:SKIN,.12);
 for(const j of sides){
 ball(add(head,mul(R,j*7.3),mul(U,-.4),mul(F,-.8)),1.2,2.3,1.6,R,U,F,SKIN);
 ball(add(head,mul(R,j*2.7),mul(U,.9),mul(F,7.75)),1.05,.7,.7,R,U,F,[.07,.05,.05],.5);
 ball(add(head,mul(R,j*2.8),mul(U,2.6),mul(F,7.5)),1.9,.45,.8,R,U,F,HAIR)
 }
 ball(add(head,mul(U,-1.4),mul(F,8.3)),1.25,2,1.7,R,U,F,SKIN);
 ball(add(head,mul(U,-4.8),mul(F,7.2)),2.3,.6,.8,R,U,F,[.55,.29,.27]);

 // arms
 m.arms.forEach(([S,E,H],i)=>{
 const line=bend(S,E,H),on=arms&&(!single||i),side=target==='triceps'?-1:1;
 limb(line,ARM,0,2,0,(s,n)=>on?glow(SKIN,band(s,.15,.82,.3)*(.45+.55*smooth(dot(n,F)*side+.5))):SKIN,R,.14,.5);
 limb(line,ARM,0,.42,.55,(s,n)=>target==='shoulders'?glow(SHIRT,1-smooth((s-.25)*4)*.5):SHIRT,R,.16,.6,.15);
 // hand closed around the grip
 const f=norm(sub(H,E)),grip=m.bells[single?0:i]?.[1]??R,
 pts=[0,2.5,5,7].map(d=>({c:add(H,mul(f,d-1)),s:d}));
 surface(capped(sweep(pts,s=>table([[0,2.4,2.2],[2.5,3.7,2.7],[5,3.6,2.8],[7,2.6,2.2]],s),grip),.6,.8),SKIN,.14)
 });
 // legs and shoes
 m.legs.forEach(([H,K,A,T])=>{
 const line=bend(H,K,A);
 limb(line,LEG,.08,2,0,(s,n)=>glow(SKIN,target==='legs'?band(s,.2,.95,.3):target==='calves'?band(s,1.1,1.6,.25)*(.5+.5*smooth(.5-dot(n,F))):0),R,.14,.2);
 limb(line,LEG,0,.66,.75,(s,n)=>target==='legs'?glow(SHORTS,band(s,.15,.8,.3)*.7):SHORTS,R,.14,.35,.15);
 limb(line,LEG,1.82,2,.35,SHOE,R,.2,.15,.3);
 const toe=norm(sub(T,A)),flat=norm([toe[0],0,toe[2]]),heel=add(A,mul(flat,-3),[0,-1.6,0]),tip=add(T,mul(toe,1.5));
 const pts=seq(6).map(i=>({c:lerp3(heel,tip,i/5),s:i/5}));
 surface(capped(sweep(pts,s=>table([[0,3.5,3.3],[.35,4.2,3.9],[.65,4,2.9],[1,3.3,2.1]],s),R),.8,1),(s,n)=>n[1]<-.45?SOLE:SHOE,.35)
 });

 // dumbbells and barbell
 for(const [c,a] of m.bells){
 prism(c,a,1.5,9,10,METAL,.9,true);
 for(const j of sides){prism(add(c,mul(a,j*9.2)),a,6.4,2.6,6,PLATE,.55);prism(add(c,mul(a,j*12.1)),a,4.2,.4,6,METAL,.8)}
 }
 if(m.bar){
 prism(m.bar,[1,0,0],1.5,55,10,METAL,.9,true);
 for(const j of sides){prism(add(m.bar,[j*43,0,0]),[1,0,0],13,2.4,24,PLATE,.55,true);prism(add(m.bar,[j*48.5,0,0]),[1,0,0],10,2,24,PLATE,.55,true);prism(add(m.bar,[j*52,0,0]),[1,0,0],3,1.4,12,METAL,.8,true)}
 }
 return m
 }

 // ---- WebGL ----
 const VS=`attribute vec3 p,n;attribute vec4 c;uniform mat4 m;varying vec3 vn,vp;varying vec4 vc;
 void main(){vn=n;vp=p;vc=c;gl_Position=m*vec4(p,1.);}`,
 FS=`precision mediump float;varying vec3 vn,vp;varying vec4 vc;uniform vec3 eye,key,rim;uniform vec4 solid;
 void main(){
 if(solid.a>0.){gl_FragColor=vec4(solid.rgb*solid.a,solid.a);return;}
 vec3 N=normalize(vn),Vd=normalize(eye-vp),H=normalize(key+Vd);
 float d=max((dot(N,key)+.25)/1.25,0.),fr=pow(1.-max(dot(N,Vd),0.),3.);
 vec3 amb=mix(vec3(.20,.19,.24),vec3(.46,.51,.60),N.y*.5+.5);
 vec3 col=vc.rgb*(amb+vec3(1.02,.94,.86)*d*.86);
 col+=vec3(1.,.96,.92)*pow(max(dot(N,H),0.),36.)*vc.a*.7;
 col+=vec3(.30,.72,.88)*fr*(.25+.75*max(dot(N,rim),0.))*.62;
 gl_FragColor=vec4(pow(col,vec3(.94)),1.);
 }`;

 function renderer(canvas){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,stencil:true,preserveDrawingBuffer:true});
 if(!gl)return null;
 const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s},prog=gl.createProgram();
 gl.attachShader(prog,shader(gl.VERTEX_SHADER,VS));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return null;
 gl.useProgram(prog);
 const vbo=gl.createBuffer(),ibo=gl.createBuffer(),loc=n=>gl.getUniformLocation(prog,n),U={m:loc('m'),eye:loc('eye'),key:loc('key'),rim:loc('rim'),solid:loc('solid')};
 gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
 [['p',3,0],['n',3,12],['c',4,24]].forEach(([name,size,offset])=>{const a=gl.getAttribLocation(prog,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,40,offset)});
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);

 return (k,t,trail)=>{
 const w=canvas.width,h=canvas.height,cam=camera(k,w/h),m=build(k,t),bodyEnd=ni;
 // floor under the figure
 const lying=m.lying||m.prone,disc=(r,y)=>{const i=nv,up=[0,1,0];vert([0,y,0],up,MAT,0);seq(48).forEach(n=>vert([Math.cos(n*Math.PI/24)*r,y,Math.sin(n*Math.PI/24)*r],up,MAT,0));for(let n=0;n<48;n++)tri(i,i+1+(n+1)%48,i+1+n)};
 const floorStart=ni;
 if(lying)box(-27,27,-1.6,-.2,-72,68,MAT);else disc(40,-.3);
 const floorEnd=ni;if(!lying)disc(25,-.2);const innerEnd=ni;
 // movement path, as a string of beads
 if(trail)for(let n=0;n<m.track.length;n++){
 const path=seq(15).map(i=>rig(k,i/14).track[n]);
 if(len(sub(path[14],path[0]))>9)path.forEach(p=>prism(p,cam.dir,.75,.2,8,ACCENT,0,true))
 }
 const trailEnd=ni;

 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
 gl.bufferData(gl.ARRAY_BUFFER,V.subarray(0,nv*10),gl.DYNAMIC_DRAW);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,Ix.subarray(0,ni),gl.DYNAMIC_DRAW);
 gl.uniformMatrix4fv(U.m,false,cam.matrix);gl.uniform3fv(U.eye,cam.eye);gl.uniform3fv(U.key,cam.key);gl.uniform3fv(U.rim,cam.rim);
 const draw=(from,to,solid)=>{gl.uniform4fv(U.solid,solid??[0,0,0,0]);if(to>from)gl.drawElements(gl.TRIANGLES,to-from,gl.UNSIGNED_SHORT,from*2)};
 gl.enable(gl.BLEND);gl.depthMask(false);
 draw(floorStart,floorEnd,[.36,.50,.72,.13]);draw(floorEnd,innerEnd,[.36,.50,.72,.09]);
 // shadow: the body flattened onto the floor; the stencil keeps overlaps from darkening twice
 const flat=[1,0,0,0, -.28,0,-.18,0, 0,0,1,0, 0,.15,0,1],mvp=cam.matrix,out=new Float32Array(16);
 for(let c=0;c<4;c++)for(let r=0;r<4;r++)out[c*4+r]=[0,1,2,3].reduce((s,i)=>s+mvp[i*4+r]*flat[c*4+i],0);
 gl.uniformMatrix4fv(U.m,false,out);gl.disable(gl.DEPTH_TEST);gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);
 draw(0,bodyEnd,[.01,.02,.05,.34]);
 gl.disable(gl.STENCIL_TEST);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.uniformMatrix4fv(U.m,false,mvp);
 draw(0,bodyEnd);
 gl.enable(gl.BLEND);draw(innerEnd,trailEnd,[...ACCENT,.75])
 }
 }

 // ---- camera: one fixed framing per move, so only the athlete moves ----
 const bounds={};
 function camera(k,aspect){
 const [yaw,el]=view[k].map(rad),right=[Math.cos(yaw),0,-Math.sin(yaw)],dir=[Math.sin(yaw)*Math.cos(el),Math.sin(el),Math.cos(yaw)*Math.cos(el)],up=cross(dir,right);
 const b=bounds[k]??=(()=>{
 const pts=[];
 for(const t of [0,.25,.5,.75,1]){
 const m=rig(k,t),put=(p,r)=>pts.push([p,r]);
 put(m.head,12);put(m.P,12);put(m.C,17);
 m.arms.forEach(a=>a.forEach(p=>put(p,6)));
 m.legs.forEach(l=>{put(l[1],7);put(l[2],6);put(l[3],4)});
 m.bells.forEach(x=>put(x[0],13));
 if(m.bar)for(const j of sides)put(add(m.bar,[j*52,0,0]),13)
 }
 const xs=[1e9,-1e9],ys=[1e9,-1e9],zs=[1e9,-1e9],grow=(a,v,r)=>{a[0]=Math.min(a[0],v-r);a[1]=Math.max(a[1],v+r)};
 for(const [p,r] of pts){grow(xs,dot(p,right),r);grow(ys,dot(p,up),r);grow(zs,dot(p,dir),r)}
 const mid=a=>(a[0]+a[1])/2;
 return {target:add(mul(right,mid(xs)),mul(up,mid(ys)),mul(dir,mid(zs))),x:(xs[1]-xs[0])/2,y:(ys[1]-ys[0])/2,z:(zs[1]-zs[0])/2}
 })();
 const tan=Math.tan(rad(12)),dist=Math.max(b.y/tan,b.x/(tan*aspect))*1.04+b.z*.6,eye=add(b.target,mul(dir,dist)),
 near=10,far=dist+400,fx=1/(tan*aspect),fy=1/tan,A=(far+near)/(near-far),B=2*far*near/(near-far),
 e=[-dot(right,eye),-dot(up,eye),-dot(dir,eye)];
 // projection * view, column major
 const matrix=new Float32Array(16);
 [0,1,2].forEach(c=>{matrix[c*4]=fx*right[c];matrix[c*4+1]=fy*up[c];matrix[c*4+2]=A*dir[c];matrix[c*4+3]=-dir[c]});
 matrix[12]=fx*e[0];matrix[13]=fy*e[1];matrix[14]=A*e[2]+B;matrix[15]=-e[2];
 return {matrix,eye,dir,key:unit(add(mul(right,-.45),mul(up,.75),mul(dir,.55))),rim:unit(add(mul(right,.7),mul(up,.35),mul(dir,-.6)))}
 }

 // ---- public: still images and one live canvas ----
 let still,stillDraw,live,liveDraw;
 const cache=new Map();
 function image(k,t=.75,size=160){
 const key=k+':'+t+':'+size;
 if(cache.has(key))return cache.get(key);
 if(!still){still=document.createElement('canvas');stillDraw=renderer(still)}
 if(!view[k]||!stillDraw)return null;
 still.width=still.height=size;stillDraw(k,t,size>400);
 const url=still.toDataURL();cache.set(key,url);return url
 }
 function stage(container,k){
 if(!live){live=document.createElement('canvas');live.setAttribute('role','img');liveDraw=renderer(live)}live.setAttribute('aria-label',L('Animasi gerakan','Exercise animation'));
 if(!liveDraw)return null;
 container.prepend(live);
 return t=>{
 const ratio=Math.min(2,Math.max(1.5,devicePixelRatio||1)),w=Math.round(live.clientWidth*ratio),h=Math.round(live.clientHeight*ratio);
 if(!w||!h)return;
 if(live.width!==w||live.height!==h){live.width=w;live.height=h}
 liveDraw(k,t,true)
 }
 }
 return {image,stage,has:k=>!!view[k]}
})();

// still picture of a move as HTML; free-form moves get an icon
function pose(k,t=.75,size=160){
 const url=athlete.has(k)&&athlete.image(k,t,size);
 return url?`<img class="pose" src="${url}" alt="" draggable="false">`:I('gym',31)
}
