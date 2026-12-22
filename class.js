/* Developer Clash — CLASS MODE multiplayer server (zero dependencies, raw WebSockets).
   The server is authoritative: it owns rooms, players, turn order, health, energy, charge,
   cooldowns, damage and victories. Clients only send intentions ("I attack X with move 2"). */
'use strict';
const crypto=require('crypto'),fs=require('fs'),path=require('path'),vm=require('vm');
/* ---------- roster: read the real fighter data out of the built game page ---------- */
function loadRoster(file){const s=fs.readFileSync(file,'utf8');const a=s.indexOf('const mv='),b=s.indexOf('const F=['),c=(m=>m<0?-1:b+m)(s.slice(b).search(/\n\s*(?:const|let) mk=/));if(a<0||b<0||c<0)throw new Error('roster not found in '+file);
 const code=s.slice(a,s.indexOf('\n',a))+'\n'+s.slice(b,c)+'\nthis.F=F;this.mv=mv;this.DCRULE=DCRULE;this.XFP=XFP;this.SCR=SCR;this.XFSTAGE2=XFSTAGE2;this.EYE=EYE;';const ctx={};vm.runInNewContext(code,ctx,{timeout:1000});
 /* Doku's Plague Doctor moves (added by the client module m92 at runtime) — same order as the client so move numbers match */
 {const d=ctx.F.find(x=>x.id=='doku');if(d&&ctx.mv&&!d.sp.some(m=>m.k=='dk_slam'))d.sp.push(ctx.mv('Plague Staff Slam',30,2.6,'#9d3','dk_slam',{xo:1,ic:'🦯'}),ctx.mv("The Doctor's Curse",35,1.4,'#9d3','dk_curse',{xo:1,ic:'☁️'}),ctx.mv('Doctor! Doctor!',100,4.8,'#9d3','dk_doctor',{xo:1,big:1,ic:'🩺'}))}
ctx.F.DCRULE=ctx.DCRULE;ctx.F.XFP=ctx.XFP;ctx.F.SCR=ctx.SCR;ctx.F.XFSTAGE2=ctx.XFSTAGE2;ctx.F.EYE=ctx.EYE;return ctx.F}
const EL=['fire','lightning','flowers','plants','water','ice','light','darkness','wind','earth','poison','sound','crystal','metal'];
const MS={blast:[20,1.9,'cblast'],beam:[25,2.2,'beam'],ball:[25,2.2,'orb'],punch:[20,1.9,'punch'],shield:[15,0,'shieldx'],barrage:[35,2.7,'cbarrage']},US={nova:'orb',mega:'beam',storm:'cbarrage'};
const txt=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,n);
function customDef(sp){if(!sp||typeof sp!=='object')return null;const el=EL.includes(sp.el)?sp.el:'fire';const moves=(Array.isArray(sp.moves)?sp.moves:[]).slice(0,4).map(m=>{const q=MS[m&&m.st]||MS.blast;return{n:txt(m&&m.n,24)||'Attack',cost:q[0],m:q[1],k:q[2],col:'#fff'}});while(moves.length<4)moves.push({n:'Blast',cost:20,m:1.9,k:'cblast'});
 return{id:'custom',custom:1,n:txt(sp.name,16)||'Custom',t:'Custom Fighter',tag:el.toUpperCase(),hp:330,atk:23,sp:moves,ul:{n:txt(sp.ult&&sp.ult.n,24)||'Ultimate',cost:100,m:4.4,k:US[sp.ult&&sp.ult.st]||'orb'},spec:{name:txt(sp.name,16),el,skin:txt(sp.skin,9),hair:txt(sp.hair,9),outfit:txt(sp.outfit,9),accent:txt(sp.accent,9),acc:txt(sp.acc,8),aura:[0,1,2].includes(sp.aura)?sp.aura:1,tf:['body','giant','monster'].includes(sp.tf)?sp.tf:'body',moves:moves.map((m,i)=>({st:(sp.moves[i]&&MS[sp.moves[i].st])?sp.moves[i].st:'blast',n:m.n})),ult:{st:US[sp.ult&&sp.ult.st]?sp.ult.st:'nova',n:txt(sp.ult&&sp.ult.n,24)||'Ultimate'}}}}
/* ---------- minimal RFC 6455 WebSocket ---------- */
function wsAccept(req,sock){const key=req.headers['sec-websocket-key'];if(!key)return false;const acc=crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+acc+'\r\n\r\n');return true}
function wsFrame(str){const p=Buffer.from(str);let h;if(p.length<126)h=Buffer.from([0x81,p.length]);else if(p.length<65536){h=Buffer.alloc(4);h[0]=0x81;h[1]=126;h.writeUInt16BE(p.length,2)}else{h=Buffer.alloc(10);h[0]=0x81;h[1]=127;h.writeBigUInt64BE(BigInt(p.length),2)}return Buffer.concat([h,p])}
function wsReader(sock,onMsg,onClose){let buf=Buffer.alloc(0);sock.on('data',d=>{buf=Buffer.concat([buf,d]);if(buf.length>1<<20)return sock.destroy();while(buf.length>=2){const op=buf[0]&15,mask=buf[1]&128;let len=buf[1]&127,o=2;if(len==126){if(buf.length<4)return;len=buf.readUInt16BE(2);o=4}else if(len==127){if(buf.length<10)return;len=Number(buf.readBigUInt64BE(2));o=10}if(len>65536)return sock.destroy();const need=o+(mask?4:0)+len;if(buf.length<need)return;let pl=buf.slice(o+(mask?4:0),need);if(mask){const m=buf.slice(o,o+4);pl=Buffer.from(pl.map((b,i)=>b^m[i%4]))}buf=buf.slice(need);
 if(op==8){try{sock.write(Buffer.from([0x88,0]))}catch{}sock.destroy();return}if(op==9){try{sock.write(Buffer.concat([Buffer.from([0x8a,pl.length]),pl]))}catch{}continue}if(op==1)onMsg(pl.toString('utf8'))}});sock.on('close',onClose);sock.on('error',()=>{})}
/* ---------- rooms ---------- */
const rooms=new Map(),ALPH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',MAXP=40,MODES=['duel','team','turn','royale'];
const code6=()=>{let c;do{c=[...crypto.randomBytes(6)].map(b=>ALPH[b%ALPH.length]).join('')}while(rooms.has(c));return c};
const rnd=()=>Math.random();
function fighterState(d){const sam=d.id=='samuel';return{hp:d.hp*(sam?1.1:1.4),max:d.hp*(sam?1.1:1.4),atk:d.atk*(sam?1:1.15),en:0,cg:0,def:1,blk:0,dg:0,ch:0,xf:0,stun:0,cd:{},boost:0}}
function createAPI(opts){const roster=loadRoster(opts.page),getRole=opts.getRole||(()=>'none'),log=opts.log||(()=>{});
const byId=Object.fromEntries(roster.map(d=>[d.id,d]));const DR=roster.DCRULE,XFP=roster.XFP||{},SCR=roster.SCR||{dur:3,dmg:.1,deb:.1,dis:1},XS2=roster.XFSTAGE2||{},EYE=roster.EYE||{dodge:[0,0,0,0],atk:[1,1,1,1],def:[1,1,1,1],ctr:[0,0,0,0],name:[]},official=roster.filter(d=>!d.boss);
const rm=(r,k)=>{let v=0;if(r&&r.rule)r.rule.mods.forEach(id=>{const q=DR.MODS[id];if(q&&q[k])v+=q[k]});return v};
function ruleMatch(r,name){const n=String(name).toLowerCase().replace(/[^a-z]/g,'');let best=null;(r.set.rules||[]).forEach(x=>{if(n.startsWith(x.p)&&(!best||x.p.length>best.p.length))best=x});return best&&byId[best.id]?best.id:null}
function defFor(fighter){if(fighter&&fighter.custom)return customDef(fighter.custom);const d=byId[fighter&&fighter.id];return d||byId.kuroga}
function snapshot(r){return{t:'state',code:r.code,mode:r.mode,set:r.set,locked:r.locked,paused:r.paused,round:r.round,started:r.started,host:r.host,turn:r.turn,royale:r.royale?{phase:r.royale.phase,waiting:r.royale.alive.filter(id=>!r.royale.picks[id])}:null,
 battles:[...r.battles.values()].map(b=>({id:b.id,type:b.type,members:b.members,teams:b.teams,active:b.order?b.order[b.ti%b.order.length]:null,deadline:b.deadline,startAt:b.startAt,stats:b.stats,t0:b.t0})),
 rule:r.rule?{text:r.rule.text,mods:r.rule.mods}:null,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,fighter:p.fighter,dn:p.alias||p.def.n,alias:p.alias||null,goat:!!p.f.goat,gmax:!!p.f.gmax,scr:p.f.scr||0,eye:p.f.eye||0,bloom:p.f.bloom||0,scrDis:p.f.scrDis||0,xs2:!!p.f.xs2,prUsed:!!p.f.prUsed,asc:!!p.f.asc,team:p.team,status:p.status,online:!!p.sock,st:p.st,dev:!!p.dev,hp:Math.round(p.f.hp),max:Math.round(p.f.max),en:Math.round(p.f.en),cg:p.f.cg,xf:p.f.xf,cd:p.f.cd,battle:p.battle,pending:p.pending?p.pending.from:null,outgoing:p.outgoing||null,watch:p.watch||null,muted:!!(r.muted&&r.muted[p.cid||p.id])}))}}
function send(p,o){if(p.sock)try{p.sock.write(wsFrame(JSON.stringify(o)))}catch{}}
function bcast(r,o){const f=wsFrame(JSON.stringify(o));for(const p of r.players.values())if(p.sock)try{p.sock.write(f)}catch{}}
const push=r=>bcast(r,snapshot(r));
function resetF(p){p.f=fighterState(p.def);if(p.dev)devBoost(p,true);const ru=p.rm&&p.rm.rule;if(ru)ru.mods.forEach(id=>{const q=DR.MODS[id];if(!q)return;if(q.hp){p.f.max*=q.hp;p.f.hp=p.f.max}if(q.atk)p.f.atk*=q.atk})}
function devBoost(p,on){const F=p.f;if(!F)return;if(on&&!F.dvb){F.dvb=1;const r=F.hp/F.max;F.max*=1.25;F.hp=F.max*r}else if(!on&&F.dvb){F.dvb=0;const r=F.hp/F.max;F.max/=1.25;F.hp=F.hp>0?Math.max(1,F.max*r):0}}
/* ---- combat (authoritative) ---- */
function act(r,a,t,kind,mi,choice){const F=a.f,T=t.f,ev={a:a.id,t:t.id,kind,move:null,dmg:0,miss:false,notes:[]};F.blk=0;F.dg=0;const rand=()=>.9+rnd()*.2;let m=null;if(F.cough>0&&['atk','sp','ul'].includes(kind)){F.cough--;if(rnd()<.4){ev.notes.push('COUGHING — TURN LOST');ev.cough=1;F.blk=0;ev.hpA=Math.round(F.hp);ev.hpT=Math.round(T.hp);return{ev}}ev.notes.push('COUGHING — WEAKER ATTACK');F.coughW=1}if(F.bloom>0&&['atk','sp','ul','blk','dg','ch','xf','dxf','asc'].includes(kind)){const d=F.bloom;F.bloom=0;F.hp=Math.max(0,F.hp-d);ev.bloomTick=d;ev.notes.push('GALE PETALS -'+d)}
 const hit=(raw)=>{if(T.dg&&rnd()<.65+rm(r,'dodge')+(T.eye?EYE.dodge[T.eye]:0)){ev.miss=true;if(T.eye&&F.hp>0){const c=Math.max(1,Math.round(T.atk*EYE.ctr[T.eye]/(F.def||1)));F.hp=Math.max(0,F.hp-c);ev.counter=(ev.counter||0)+c;ev.notes.push('ECLIPSE COUNTER')}if(t.def.id=='hakuto'&&F.hp>0){const c=Math.round(F.hp*.45);F.hp-=c;ev.counter=c;ev.notes.push('WHOOP')}return 0}const XA=XFP[a.def.id],XT=XFP[t.def.id];let d=raw;if(F.xf===1&&XA)d*=(kind=='sp'?XA.s:kind=='ul'?XA.u:kind=='atk'?XA.a:1)*((kind=='sp'||kind=='ul')&&F.xs2?1.1:1);if(T.xf===1&&XT)d/=XT.d;if(F.scr>0)d*=1-SCR.deb;if(T.scr>0)d/=1-SCR.deb;if(T.adef){d*=.12;T.adef=0;ev.notes.push('ABSOLUTE DEFENSE BROKEN')}else if(T.blk)d*=T.blk>1?.12:.35;if(F.coughW)d*=.75;d=Math.round(d/(T.def||1));T.hp=Math.max(0,T.hp-d);T.en=Math.min(100,T.en+10);ev.dmg+=d;return d};
 if(F.scrDis>0&&['atk','sp','ul'].includes(kind))return{err:'Disoriented — you can only Block, Dodge or Charge this turn'};
 const tk=a.def.id=='taro'?1+Math.min(1000,F.cg||0)/1000:1;
 if(kind=='atk'){hit(F.atk*(F.ch?1.6:1)*rand()*(F.boost?1.1:1)*(F.dvb?1.25:1)*tk);F.ch=0;F.en=Math.min(100,F.en+14)}
 else if(kind=='ch'){F.ch=1;F.en=Math.min(100,F.en+30);F.cg=Math.min(1000,F.cg+100);if(F.cg>=1000){const d=Math.round(T.hp*.5);T.hp-=d;ev.dmg=d;ev.notes.push('MAX CHARGE BLAST');F.cg=0}}
 else if(kind=='blk'){F.blk=1;F.en=Math.min(100,F.en+10)}else if(kind=='dg'){F.dg=1;F.en=Math.min(100,F.en+10)}
 else if(kind=='asc'){if(!a.def.ascN)return{err:'This fighter cannot ascend'};if(F.asc)return{err:'Already ascended'};if(F.en<100)return{err:'Ascension needs 100 energy'};F.asc=1;F.en=0;F.atk*=1.2;F.def=Math.max(F.def||1,1.2);ev.notes.push(a.def.ascN)}
 else if(kind=='dxf'){if(F.xf!==1)return{err:'Not transformed'};if(a.def.id=='abbot')return{err:'Dr. Abbott stays transformed for the whole match'};F.xf=0;F.xs2=0;F.atk/=1.35*1.15;F.max/=1.2*1.15;F.hp=Math.max(1,Math.min(F.max,F.hp/1.38));if(!F.xft)F.xfUsed=0;F.xft=0;ev.notes.push('DE-TRANSFORMED')}
 else if(kind=='xf'){if(F.xf||F.xfUsed)return{err:'Already transformed'};F.xf=1;F.xfUsed=1;F.xft={vix:2}[a.def.id]||0;F.atk*=1.15;F.max*=1.15;F.atk*=1.35;const old=F.max;F.max*=1.2;F.hp=Math.min(F.max,F.hp+old*.15)}
 else if(kind=='sp'||kind=='ul'){m=kind=='ul'?a.def.ul:a.def.sp[mi|0];if(!m)return{err:'Unknown move'};if(m.goat&&!F.goat)return{err:'Only while THE DEVELOPER power-up is active'};if(m.asc&&!F.asc)return{err:'Only while ascended'};if(m.xo&&F.xf!==1)return{err:'Only while transformed'};if(m.eye3&&(F.eye||0)<3)return{err:'Needs the Eclipse Eye at stage 3'};if(m.st2&&!F.xs2)return{err:'Only in Spirit Warrior form (stage 2)'};if(m.k=='eeye'&&(F.eye||0)>=3)return{err:'The eclipse is already total'};ev.move=kind=='ul'?'ul':mi|0;
  if(m.dev&&!a.dev)return{err:'This ability needs developer access'};if(kind=='ul'&&F.en<100)return{err:'Ultimate needs 100 energy'};if(kind=='sp'&&F.en<m.cost)return{err:'Not enough energy'};if(F.cd[m.n]>0)return{err:'On cooldown'};
  F.en=kind=='ul'?0:F.en-m.cost;if(m.cd)F.cd[m.n]=m.cd+1;const mult=m.m*(F.ch?1.6:1);F.ch=0;const k=m.k;
  if(k=='goat'){const ch=[1,2,3].includes(choice)?choice:2;ev.choice=ch;if(ch==1){if(!F.goat){F.goat=1;F.atk*=1.15*1.35;F.def=Math.max(F.def||1,1.4)}F.en=20;ev.notes.push('THE DEVELOPER — POWER-UP')}else if(ch==3){F.goat=1;F.gmax=1;F.atk*=2;F.def=2;F.en=100;ev.notes.push('SECRET MAXIMUM POWER')}else{F.goat=1;if(r.set.bal)hit(F.atk*4);else{ev.dmg=Math.ceil(T.hp);T.hp=0;ev.notes.push('THE DEVELOPER')}}}
  else if(k=='dk_curse'){hit(F.atk*mult*rand());if(T.hp>0){T.cough=2;ev.notes.push("THE DOCTOR'S CURSE — COUGHING FOR 2 TURNS")}}
  else if(k=='dk_slam'){hit(F.atk*mult*rand());if(T.hp>0)ev.notes.push('PLAGUE STAFF SLAM — KNOCKED BACK')}
  else if(k=='dk_doctor'){hit(F.atk*mult*rand());ev.notes.push('DOCTOR! DOCTOR!')}
  else if(k=='fivehead'){const d=Math.round(T.hp*.35);T.hp-=d;ev.dmg=d}
  else if(k=='cage'||k=='tfreeze'){if(m.det){const c=Math.round(F.hp*.1);F.hp-=c;ev.self=c}T.stun=1;ev.notes.push('TRAPPED');if(m.m)hit(F.atk*m.m*rand())}
  else if(['shieldx','celshield','authority','aura','adef'].includes(k)){F.blk=2;if(k=='adef')F.adef=1;if(k=='aura')F.hp=Math.min(F.max,F.hp+F.max*.12)}
  else if(k=='eeye'){const pv=F.eye||0,nx=Math.min(3,pv+1);F.eye=nx;F.atk*=EYE.atk[nx]/EYE.atk[pv];F.def=(F.def||1)*EYE.def[nx]/EYE.def[pv];ev.eye=nx;ev.notes.push('ECLIPSE EYE STAGE '+nx)}
  else if(k=='kz_bloom'){hit(F.atk*mult*rand());if(T.hp>0){T.bloom=Math.round(F.atk*1.4/(T.def||1));ev.notes.push('GALE PETALS LINGER')}}
  else if(k=='scramble'){hit(F.atk*m.m*rand());if(T.hp>0){if(t.def.id=='samuel')ev.notes.push('SAMUEL IS IMMUNE');else if(T.scr>0){T.scr=SCR.dur;ev.notes.push('SCRAMBLE REFRESHED')}else{const d=Math.round(T.max*SCR.dmg);T.hp=Math.max(0,T.hp-d);ev.dmg+=d;T.scr=SCR.dur;T.scrDis=SCR.dis;ev.scr='new';ev.notes.push('SYSTEM SCRAMBLED')}}}
  else if(k=='precover'){if(F.prUsed)return{err:'Partial Recovery was already used this match'};F.prUsed=1;const g=Math.max(0,Math.min(F.max*.18,F.max*.85-F.hp));F.hp+=g;ev.heal=Math.round(g)}
  else if(k=='heal'||k=='rewind'){F.hp=Math.min(F.max,F.hp+F.max*.22)}
  else if(k=='phoenix'){F.atk*=1.2;F.hp=Math.min(F.max,F.hp+F.max*.18)}
  else if(['wings','catxf','bless'].includes(k)){F.atk*=1.12}
  else if(k=='codex'){if(!a.dev)return{err:'This ability needs developer access'};F.atk*=2;F.def=2}
  else if(m.m>0){if(XS2[k]&&F.xf===1&&!F.xs2){F.xs2=1;ev.notes.push('STAGE 2')}hit(F.atk*mult*rand()*(['ifist','x_taro_0','x_taro_2'].includes(k)?tk:1))}
 }else return{err:'Unknown action'};
 if(F.xft&&kind!='xf'){F.xft--;if(!F.xft){F.xf=0;F.atk/=1.35*1.15;F.max/=1.2*1.15;F.hp=Math.min(F.hp,F.max);ev.notes.push('FORM ENDED')}}
 if(r.rule){const en=rm(r,'en'),hl=rm(r,'heal'),cg=rm(r,'cg');if(en)F.en=Math.min(100,F.en+en);if(hl&&F.hp>0)F.hp=Math.min(F.max,F.hp+F.max*hl);if(cg)F.cg=Math.min(990,F.cg+cg)}
 if(F.xf===1&&kind!='xf')F.en=Math.min(100,F.en+4);if(F.scr>0&&kind!='xf'){if(F.scrDis>0&&!['atk','sp','ul'].includes(kind))F.scrDis--;F.scr--;if(!F.scr){F.scrDis=0;ev.notes.push('SYSTEM RESTORED')}}
 for(const n in F.cd)if(F.cd[n]>0)F.cd[n]--;ev.hpA=Math.round(F.hp);ev.hpT=Math.round(T.hp);F.coughW=0;return{ev}}
const BADW=/f+u+c+k|sh[i1]t|b[i1]tch|\ba+s+s+(hole)?\b|d[i1]ck|pussy|cunt|nigg|fag|retard|\bslut|\bwhore|porn|\bsex\b|kys|kill yourself/gi;
function cleanChat(t){return String(t==null?'':t).replace(/[\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,200).replace(BADW,m=>'*'.repeat(m.length))}
let mseq=1;function sys(r,text){const m={t:'chat',id:'m'+(mseq++),ch:'sys',text,ts:Date.now()};(r.chat=r.chat||[]).push(m);if(r.chat.length>120)r.chat.shift();bcast(r,m)}
function cancelPending(r,p){for(const q of r.players.values()){if(q.pending&&q.pending.from===p.id){q.pending=null;send(q,{t:'chalCancel',from:p.id})}}if(p.outgoing){const to=r.players.get(p.outgoing);if(to&&to.pending&&to.pending.from===p.id){to.pending=null;send(to,{t:'chalCancel',from:p.id})}p.outgoing=null}if(p.pending){const fr=r.players.get(p.pending.from);if(fr){fr.outgoing=null;send(fr,{t:'declined',name:p.name})}p.pending=null}}
function removePlayer(r,p,why){if(!r.players.has(p.id))return;cancelPending(r,p);clearTimeout(p.gone);
 if(p.battle&&p.battle!=='royale'){const b=r.battles.get(p.battle);if(b){p.f.hp=0;p.status='ELIMINATED';if(b.type=='duel'||b.type=='team'){b.members=b.members.filter(x=>x!==p.id);if(b.teams)b.teams=b.teams.map(t=>t.filter(x=>x!==p.id));b.order=b.order.filter(x=>x!==p.id);const over=battleOver(r,b)||{win:b.members.filter(x=>r.players.get(x)&&r.players.get(x).f.hp>0)};finish(r,b,over)}else{b.order=b.order.filter(x=>x!==p.id);b.members=b.members.filter(x=>x!==p.id)}}}
 if(r.royale)r.royale.alive=r.royale.alive.filter(x=>x!==p.id);
 (r.past=r.past||{})[p.cid||p.id]={name:p.name,st:p.st,team:p.team,fighter:p.fighter,alias:p.alias};r.players.delete(p.id);
 if(r.host===p.id){const next=[...r.players.values()].find(x=>x.sock);r.host=next?next.id:null;if(next)bcast(r,{t:'event',ev:{kind:'hostTransfer',a:next.id}})}
 sys(r,p.name+(why=='drop'?' lost connection and left Class Mode.':' has left Class Mode.'));if(!r.players.size){rooms.delete(r.code);return}push(r)}
function eliminated(r,p,killer){if(p.status=='ELIMINATED')return;p.status='ELIMINATED';p.st.l++;if(killer)killer.st.el++;bcast(r,{t:'event',ev:{kind:'elim',a:p.id}})}
/* ---- battles ---- */
let bseq=1;function newBattle(r,type,members,teams){const b={id:'b'+(bseq++),type,members,teams:teams||null,order:null,ti:0,deadline:null,startAt:Date.now()+3200,t0:Date.now(),stats:Object.fromEntries(members.map(id=>[id,{dmg:0,hits:0,miss:0,moves:0,heal:0}]))};if(type=='duel')b.order=members.slice();if(type=='team'){const[A,B]=teams;b.order=[];for(let i=0;i<Math.max(A.length,B.length);i++){if(A[i])b.order.push(A[i]);if(B[i])b.order.push(B[i])}}
 members.forEach(id=>{const p=r.players.get(id);resetF(p);p.status='FIGHTING';p.battle=b.id;p.pending=null;p.outgoing=null});r.battles.set(b.id,b);armTimer(r,b);if(type=='duel'||type=='team')bcast(r,{t:'event',ev:{kind:'countdown',battle:b.id,members}});return b}
function armTimer(r,b){clearTimeout(b.tm);b.deadline=null;if(!r.set.timer||r.paused)return;b.deadline=Date.now()+r.set.timer*1000;b.tm=setTimeout(()=>{if(r.paused)return;const id=b.order[b.ti%b.order.length];bcast(r,{t:'event',ev:{kind:'skip',a:id}});advance(r,b)},r.set.timer*1000)}
function advance(r,b){const live=id=>r.players.get(id)&&r.players.get(id).f.hp>0;for(let k=0;k<b.order.length;k++){b.ti++;const id=b.order[b.ti%b.order.length];if(!live(id))continue;const p=r.players.get(id);if(p.f.stun){p.f.stun=0;bcast(r,{t:'event',ev:{kind:'stunned',a:id}});continue}break}
 const over=battleOver(r,b);if(over)return finish(r,b,over);armTimer(r,b);push(r)}
function battleOver(r,b){const live=id=>r.players.get(id)&&r.players.get(id).f.hp>0&&r.players.get(id).status!='ELIMINATED';if(b.type=='team'){const[A,B]=b.teams;if(!A.some(live))return{win:B};if(!B.some(live))return{win:A};return null}const L=b.members.filter(live);return L.length<=1?{win:L}:null}
function finish(r,b,over){clearTimeout(b.tm);r.battles.delete(b.id);const W=over.win||[];
 if(b.type=='duel'||b.type=='team'){W.forEach(id=>{const p=r.players.get(id);p.st.w++;if(b.type=='team')p.st.tw++});b.members.forEach(id=>{const p=r.players.get(id);if(!p)return;p.battle=null;p.status='READY';resetF(p)})}
 else{const c=r.players.get(W[0]);if(c){c.status='CHAMPION';c.st.w++}r.turn=null}
 const names=W.map(id=>r.players.get(id)).filter(Boolean).map(p=>p.name);bcast(r,{t:'event',ev:{kind:'battleEnd',type:b.type,win:W,battle:b.id,members:b.members,stats:b.stats,secs:Math.round((Date.now()-b.t0)/1000),turns:b.ti}});if(names.length)sys(r,names.join(' & ')+(names.length>1?' have':' has')+' won the battle!');push(r)}
function startRoomBattle(r){r.round++;for(const p of r.players.values()){resetF(p);p.battle=null;if(p.status!='SPECTATING')p.status='WAITING'}r.battles.forEach(b=>clearTimeout(b.tm));r.battles.clear();r.royale=null;r.turn=null;
 const ids=[...r.players.values()].filter(p=>p.status!='SPECTATING').map(p=>p.id);if(r.mode=='turn'){if(ids.length<2)return;const b=newBattle(r,'turn',shuffle(ids));b.order=b.members.slice();r.turn=b.id;armTimer(r,b)}
 else if(r.mode=='royale'){if(ids.length<2)return;ids.forEach(id=>{const p=r.players.get(id);p.status='READY';p.battle='royale'});r.royale={alive:ids.slice(),picks:{},phase:'pick'};bcast(r,{t:'event',ev:{kind:'royaleIntro'}});armRoyale(r)}
 else for(const p of r.players.values())if(p.status!='SPECTATING')p.status='READY';push(r)}
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function armRoyale(r){clearTimeout(r.rtm);if(r.set.timer&&!r.paused)r.rtm=setTimeout(()=>resolveRoyale(r),r.set.timer*1000)}
function resolveRoyale(r){const R=r.royale;if(!R||R.phase!='pick')return;clearTimeout(r.rtm);R.phase='resolve';const evs=[];
 for(const id of shuffle(Object.keys(R.picks))){const a=r.players.get(id);if(!a||a.f.hp<=0)continue;const k=R.picks[id];let t=r.players.get(k.target);if(!t||t.f.hp<=0){const v=R.alive.map(x=>r.players.get(x)).filter(x=>x&&x!==a&&x.f.hp>0);if(!v.length)break;t=v[Math.floor(rnd()*v.length)]}
  const res=act(r,a,t,k.kind,k.move);if(res.ev){evs.push(res.ev);bcast(r,{t:'event',ev:res.ev});for(const x of [t,a])if(x.f.hp<=0)eliminated(r,x,x===t?a:t)}}
 R.alive=R.alive.filter(id=>{const p=r.players.get(id);return p&&p.f.hp>0});R.picks={};if(R.alive.length<=1){const c=r.players.get(R.alive[0]);if(c){c.status='CHAMPION';c.st.w++}r.royale=null;bcast(r,{t:'event',ev:{kind:'battleEnd',type:'royale',win:R.alive}});return push(r)}
 r.round++;R.phase='pick';armRoyale(r);push(r)}
/* ---- message handling ---- */
function handle(ws,raw){let m;try{m=JSON.parse(raw)}catch{return}if(!m||typeof m.t!=='string')return;const now=Date.now();ws.rl=(ws.rl||[]).filter(x=>now-x<1000);ws.rl.push(now);if(ws.rl.length>25)return;
 const err=e=>{try{ws.sock.write(wsFrame(JSON.stringify({t:'error',msg:e})))}catch{}};
 if(m.t=='quick'||m.t=='qcancel')return quickMsg(ws,m,err);
 if(m.t=='host'||m.t=='join'){const name=txt(m.name,16).replace(/[^\p{L}\p{N} _.-]/gu,'');if(!name)return err('Enter a display name');let r;
  if(m.t=='host'){r={code:code6(),players:new Map(),battles:new Map(),host:null,mode:'turn',set:{timer:30,bal:true,ff:false,pool:'both',chal:true,assign:'pick',rules:[]},locked:false,paused:false,round:0,started:false,created:now};rooms.set(r.code,r)}
  else{r=rooms.get(String(m.code||'').toUpperCase().trim());if(!r)return err('Room not found — check the code')}
  const cid=txt(m.cid,40).replace(/[^a-z0-9]/gi,'');let p=m.token&&[...r.players.values()].find(x=>x.token===m.token);if(!p&&cid)p=[...r.players.values()].find(x=>x.cid===cid);if(p&&p.sock&&p.sock!==ws.sock){try{send(p,{t:'replaced'});p.sock.end()}catch{}}
  if(p){p.sock=ws.sock;p.dev=ws.dev;p.sk=ws.sk;ws.room=r;ws.pid=p.id;clearTimeout(p.gone);p.online=true;send(p,{t:'joined',code:r.code,you:p.id,token:p.token,host:r.host===p.id,reconnected:true});(r.chat||[]).slice(-40).forEach(c=>send(p,c));log('class-reconnect',{room:r.code});if(r.host===p.id&&r.hostGone){r.hostGone=false;clearTimeout(r.hostTm);r.paused=false}return push(r)}
  if(m.t=='join'&&r.locked)return err('This class is locked by the host');if(r.players.size>=MAXP)return err('This class is full (40 players)');if([...r.players.values()].some(x=>x.name.toLowerCase()==name.toLowerCase()))return err('That name is already taken in this class');const past=cid&&r.past&&r.past[cid];
  if(m.fighter&&m.fighter.custom&&r.set.pool=='official')return err('The host only allows official fighters');if(m.fighter&&!m.fighter.custom&&r.set.pool=='custom')return err('The host only allows custom fighters');
  let def=defFor(m.fighter),how=null;if(r.set.assign=='auto'&&r.set.pool!='custom'){const rid=ruleMatch(r,name);if(rid){def=byId[rid];how='rule'}else{def=official[Math.floor(rnd()*official.length)];how='draw'}}p={id:crypto.randomBytes(4).toString('hex'),token:crypto.randomBytes(16).toString('hex'),name,fighter:!how&&m.fighter&&m.fighter.custom?{custom:def.spec}:{id:def.id},def,rm:r,chosen:how=='draw'&&def.id=='samuel',cid,team:past?past.team:null,status:'READY',st:past?past.st:{w:0,l:0,el:0,tw:0},alias:past&&past.alias||null,sock:ws.sock,dev:ws.dev,sk:ws.sk,battle:null};resetF(p);r.players.set(p.id,p);if(!r.host)r.host=p.id;ws.room=r;ws.pid=p.id;
  send(p,{t:'joined',code:r.code,you:p.id,token:p.token,host:r.host===p.id,welcomeBack:!!past});(r.chat||[]).slice(-40).forEach(c=>send(p,c));log('class-join',{room:r.code,n:r.players.size});sys(r,p.name+(past?' is back in Class Mode.':' has joined Class Mode.'));if(past)delete r.past[cid];push(r);if(how=='draw')bcast(r,{t:'event',ev:{kind:'draw',a:p.id,name:p.name,fid:def.id,ruleSet:!!r.rule}});else if(how=='rule')bcast(r,{t:'event',ev:{kind:'assigned',a:p.id,dn:def.n,how:'rule'}});return}
 const r=ws.room;if(!r)return err('Join a class first');const me=r.players.get(ws.pid);if(!me)return err('You are no longer in this class');const isHost=r.host===me.id;
 const hostOnly=()=>{if(!isHost){err('Only the host can do that');return false}return true};
 if(r.quick){if(m.t=='emote'||m.t=='qrematch')return quickRoomMsg(r,me,m,err);if(!['act','leave','ping','revoke'].includes(m.t))return err('Not available in Quick Match')}
 switch(m.t){
 case'settings':if(!hostOnly())return;if(MODES.includes(m.mode))r.mode=m.mode;if(m.set){const s=m.set;if([0,15,30,60].includes(s.timer))r.set.timer=s.timer;['bal','ff','chal'].forEach(k=>{if(typeof s[k]=='boolean')r.set[k]=s[k]});if(['both','official','custom'].includes(s.pool))r.set.pool=s.pool;if(['pick','auto'].includes(s.assign))r.set.assign=s.assign;if(Array.isArray(s.rules))r.set.rules=s.rules.slice(0,80).filter(x=>x&&/^[a-z]{2,3}$/.test(String(x.p))&&byId[x.id]&&!byId[x.id].boss).map(x=>({p:String(x.p),id:String(x.id)}))}return push(r);
 case'lock':if(!hostOnly())return;r.locked=!!m.v;return push(r);
 case'kick':{if(!hostOnly())return;const p=r.players.get(m.id);if(!p||p.id===me.id)return;if(p.battle&&p.battle!=='royale')return err('Wait until their battle ends');send(p,{t:'kicked'});try{p.sock&&p.sock.end()}catch{}r.players.delete(p.id);if(r.royale)r.royale.alive=r.royale.alive.filter(x=>x!==p.id);return push(r)}
 case'spectate':{if(!hostOnly())return;const p=r.players.get(m.id);if(!p||p.battle)return err('Player is in a battle');p.status=p.status=='SPECTATING'?'READY':'SPECTATING';if(p.status=='SPECTATING')cancelPending(r,p);else p.watch=null;return push(r)}
 case'team':{if(!hostOnly())return;const p=r.players.get(m.id);if(p&&Number.isInteger(m.team)&&m.team>=0&&m.team<15)p.team=m.team;return push(r)}
 case'autoteams':{if(!hostOnly())return;let i=0;for(const p of r.players.values())if(p.status!='SPECTATING')p.team=Math.floor(i++/2);return push(r)}
 case'start':case'newround':if(!hostOnly())return;r.started=true;r.paused=false;startRoomBattle(r);return;
 case'pause':if(!hostOnly())return;r.paused=!r.paused;r.battles.forEach(b=>r.paused?(clearTimeout(b.tm),b.deadline=null):armTimer(r,b));if(r.royale)r.paused?clearTimeout(r.rtm):armRoyale(r);return push(r);
 case'end':if(!hostOnly())return;r.battles.forEach(b=>clearTimeout(b.tm));r.battles.clear();clearTimeout(r.rtm);r.royale=null;r.turn=null;for(const p of r.players.values()){p.battle=null;if(p.status!='SPECTATING')p.status='READY';resetF(p)}bcast(r,{t:'event',ev:{kind:'ended'}});return push(r);
 case'resetscores':if(!hostOnly())return;for(const p of r.players.values())p.st={w:0,l:0,el:0,tw:0};return push(r);
 case'assign':{if(!hostOnly())return;const a=r.players.get(m.a),b=r.players.get(m.b);if(!a||!b||a===b||a.battle||b.battle)return err('Both players must be free');if(r.mode=='team'){if(a.team==null||b.team==null||a.team===b.team)return err('Pick players from two different teams');const A=[...r.players.values()].filter(p=>p.team===a.team&&!p.battle).map(p=>p.id),B=[...r.players.values()].filter(p=>p.team===b.team&&!p.battle).map(p=>p.id);newBattle(r,'team',A.concat(B),[A,B])}else newBattle(r,'duel',[a.id,b.id]);return push(r)}
 case'challenge':{if(!r.set.chal)return err('The host has turned off challenges');if(r.paused)return err('The class is paused');if(me.status=='SPECTATING')return err('You cannot participate in a battle while spectating. Exit spectator mode before challenging another player.');const to=r.players.get(m.to);if(!to||to===me||me.battle||to.battle||to.status=='SPECTATING'||!to.sock)return err('That player is not available right now');if(me.outgoing)return err('You already have a challenge waiting — cancel it first');if(to.pending)return err(to.name+' is already answering another challenge');if(r.royale||r.turn)return err('Wait until the current class round ends');
  if(r.mode!='team'){to.pending={from:me.id,type:'duel'};me.outgoing=to.id;send(to,{t:'challenged',from:me.id,name:me.name,fighter:me.alias||me.def.n,type:'duel'});send(me,{t:'chalSent',to:to.id,name:to.name});sys(r,me.name+' has challenged '+to.name+'.');clearTimeout(to.chTm);to.chTm=setTimeout(()=>{if(to.pending&&to.pending.from===me.id){to.pending=null;me.outgoing=null;send(to,{t:'chalCancel',from:me.id});send(me,{t:'declined',name:to.name,timeout:true});push(r)}},30000);return push(r)}
  if(r.mode=='team'){if(me.team==null||to.team==null||me.team===to.team)return err('Challenge someone on another team');to.pending={from:me.id,type:'team'};send(to,{t:'challenged',from:me.id,name:me.name,fighter:me.def.n,type:'team',team:me.team});return}return err('Challenges are not used in this battle mode')}
 case'answer':{const pd=me.pending;me.pending=null;clearTimeout(me.chTm);if(!pd||pd.from!==m.from)return push(r);const from=r.players.get(pd.from);if(!from)return push(r);from.outgoing=null;if(!m.accept){send(from,{t:'declined',name:me.name});sys(r,me.name+' declined '+from.name+'\'s challenge.');return push(r)}if(from.battle||me.battle||!from.sock)return err('That player is no longer available');sys(r,'Challenge accepted. '+from.name+' vs '+me.name+' — battle starting!');
  if(pd.type=='duel')newBattle(r,'duel',[from.id,me.id]);else{const A=[...r.players.values()].filter(p=>p.team===from.team&&!p.battle).map(p=>p.id),B=[...r.players.values()].filter(p=>p.team===me.team&&!p.battle).map(p=>p.id);newBattle(r,'team',A.concat(B),[A,B])}return push(r)}
 case'act':{if(r.paused)return err('The class is paused');const t=r.players.get(m.target);const kind=String(m.kind);
  if(r.royale&&me.battle==='royale'){const R=r.royale;if(R.phase!='pick'||!R.alive.includes(me.id))return err('Not your turn');if(!t||!R.alive.includes(t.id)||t===me)return err('Pick a living opponent');if(R.picks[me.id])return err('You already chose this round');
   const chk=validate(me,kind,m.move);if(chk)return err(chk);R.picks[me.id]={target:t.id,kind,move:m.move|0};send(me,{t:'picked'});if(R.alive.every(id=>R.picks[id]))resolveRoyale(r);else push(r);return}
  const b=r.battles.get(me.battle);if(!b)return err('You are not in a battle');if(b.startAt&&Date.now()<b.startAt-300)return err('Get ready — the fight is about to begin');if(b.order[b.ti%b.order.length]!==me.id)return err('It is not your turn');if(!t||!b.members.includes(t.id)||t===me||t.f.hp<=0)return err('Pick a valid opponent');
  if(b.type=='team'&&!r.set.ff){const mine=b.teams[0].includes(me.id)?b.teams[0]:b.teams[1];if(mine.includes(t.id))return err('Friendly fire is off')}
  const res=act(r,me,t,kind,m.move,m.choice|0);if(res.err)return err(res.err);if(b.stats&&b.stats[me.id]){const S_=b.stats[me.id];S_.moves++;if(res.ev.dmg){S_.dmg+=res.ev.dmg;S_.hits++}if(res.ev.miss)S_.miss++}bcast(r,{t:'event',ev:{...res.ev,battle:b.id}});for(const x of [t,me])if(x.f.hp<=0&&(b.type=='turn'))eliminated(r,x,x===t?me:t);return advance(r,b)}
 case'revoke':{if(!['perm','own15','revoke'].includes(ws.role))return err('Only the owner can end developer access');const targets=m.id==='all'?[...r.players.values()]:[r.players.get(m.id)].filter(Boolean);for(const p of targets){if(p.sk&&opts.endSession)opts.endSession(p.sk);p.dev=false;devBoost(p,false);send(p,{t:'devRevoked'})}if(m.id==='all'&&opts.endAll)opts.endAll();log('class-revoke',{room:r.code,n:targets.length});return push(r)}
 case'rule':{if(!me.chosen)return err('Only the Chosen One can rewrite a rule');if(r.rule)return err('A rule has already been rewritten this match');const c=DR.check(m.text,[...r.players.values()].map(p=>p.name));if(!c.ok)return err(c.msg);r.rule={text:c.text,mods:c.mods,by:me.name};for(const p of r.players.values())if(!p.battle)resetF(p);log('class-rule',{room:r.code});bcast(r,{t:'event',ev:{kind:'rewritten',text:c.text,a:me.id}});return push(r)}
 case'rename':{if(!me.chosen||me.def.id!='samuel')return err('Only the Chosen One can rename Samuel');const c=DR.name(m.name);if(!c.ok)return err(c.msg);me.alias=c.name;me.chosen=false;bcast(r,{t:'event',ev:{kind:'renamed',a:me.id,name:c.name}});return push(r)}
 case'setfighter':{if(!hostOnly())return;const p=r.players.get(m.id),d=byId[m.fid];if(!p||!d||d.boss)return err('Unknown fighter');if(p.battle)return err('Wait until their battle ends');p.def=d;p.fighter={id:d.id};p.alias=null;p.chosen=false;resetF(p);bcast(r,{t:'event',ev:{kind:'assigned',a:p.id,dn:d.n,how:'host'}});return push(r)}
 case'cancelchal':{if(!me.outgoing)return;const to=r.players.get(me.outgoing);me.outgoing=null;if(to&&to.pending&&to.pending.from===me.id){to.pending=null;clearTimeout(to.chTm);send(to,{t:'chalCancel',from:me.id})}return push(r)}
 case'leave':return removePlayer(r,me,'leave');
 case'watch':{if(me.battle&&me.battle!=='royale')return err('You are in a battle');if(m.on){me.pendingSpec=null;cancelPending(r,me);me.status='SPECTATING';me.watch=txt(m.battle,12)||null;const b=r.battles.get(me.watch);if(b){const ns=b.members.map(id=>r.players.get(id)).filter(Boolean).map(p=>p.name);send(me,{t:'chat',id:'m'+(mseq++),ch:'sys',text:'You are now spectating '+ns.join(' vs. ')+'.',ts:Date.now(),private:1})}}else{me.status='READY';me.watch=null;send(me,{t:'chat',id:'m'+(mseq++),ch:'sys',text:'You have returned to the lobby.',ts:Date.now(),private:1})}return push(r)}
 case'chat':{const now2=Date.now();me.chatT=(me.chatT||[]).filter(x=>now2-x<8000);if(r.muted&&r.muted[me.cid||me.id])return err('You have been muted by the host');if(me.chatT.length>=4||now2-(me.lastChat||0)<700)return err('Slow down — you are sending messages too fast');const text=cleanChat(m.text);if(!text)return;if(text===me.lastText&&now2-(me.lastChat||0)<10000)return err('You just sent that');me.chatT.push(now2);me.lastChat=now2;me.lastText=text;const ch=['lobby','battle','spec'].includes(m.ch)?m.ch:'lobby';const msg={t:'chat',id:'m'+(mseq++),ch,from:me.id,name:me.name,text,ts:now2,battle:ch=='battle'?me.battle:ch=='spec'?(me.watch||null):null};if(ch=='battle'){for(const q of r.players.values())if(q.battle===me.battle||q.watch===me.battle)send(q,msg);return}(r.chat=r.chat||[]).push(msg);if(r.chat.length>120)r.chat.shift();bcast(r,msg);return}
 case'report':{const msg=(r.chat||[]).find(c=>c.id===m.id);if(!msg)return;log('class-report',{room:r.code,by:me.name,who:msg.name,text:msg.text});const h=r.players.get(r.host);if(h&&h!==me)send(h,{t:'chat',id:'m'+(mseq++),ch:'sys',text:'⚑ '+me.name+' reported a message from '+msg.name+': "'+msg.text+'"',ts:Date.now(),private:1});send(me,{t:'chat',id:'m'+(mseq++),ch:'sys',text:'Thanks — your report was sent to the host.',ts:Date.now(),private:1});return}
 case'mute':{if(!isHost&&!me.dev)return err('Only the host or a developer can mute');const p=r.players.get(m.id);if(!p||p===me)return;r.muted=r.muted||{};const k=p.cid||p.id;r.muted[k]=!r.muted[k];sys(r,p.name+(r.muted[k]?' was muted by the host.':' can chat again.'));return push(r)}
 case'delmsg':{if(!isHost&&!me.dev)return err('Only the host or a developer can remove messages');r.chat=(r.chat||[]).filter(c=>c.id!==m.id);bcast(r,{t:'chatDel',id:m.id});return}
 case'ping':return send(me,{t:'pong'});
 }}
function validate(p,kind,mi){if(!['atk','sp','ul','ch','blk','dg','xf','asc','dxf'].includes(kind))return'Unknown action';if(kind=='dxf'&&p.f.xf!==1)return'Not transformed';if(kind=='asc'&&(!p.def.ascN||p.f.asc||p.f.en<100))return'Ascension needs 100 energy';if(kind=='sp'){const m=p.def.sp[mi|0];if(!m)return'Unknown move';if(m.dev&&!p.dev)return'This ability needs developer access';if(m.goat&&!p.f.goat)return'Only while THE DEVELOPER power-up is active';if(m.asc&&!p.f.asc)return'Only while ascended';if(p.f.en<m.cost)return'Not enough energy';if(p.f.cd[m.n]>0)return'On cooldown'}if(kind=='ul'&&p.f.en<100)return'Ultimate needs 100 energy';if(kind=='xf'&&(p.f.xf||p.f.xfUsed))return'Already transformed';return null}
function onClose(ws){const r=ws.room;if(!r)return;const p=r.players.get(ws.pid);if(!p||p.sock!==ws.sock)return;p.sock=null;
 if(r.host===p.id){r.hostGone=true;r.paused=true;r.battles.forEach(b=>clearTimeout(b.tm));clearTimeout(r.rtm);bcast(r,{t:'event',ev:{kind:'hostAway'}});r.hostTm=setTimeout(()=>{const next=[...r.players.values()].find(x=>x.sock&&x.id!==p.id);if(next){r.host=next.id;r.hostGone=false;r.paused=false;r.battles.forEach(b=>armTimer(r,b));bcast(r,{t:'event',ev:{kind:'hostTransfer',a:next.id}})}push(r)},opts.hostGrace||20000)}
 clearTimeout(p.gone);p.gone=setTimeout(()=>{if(!p.sock&&r.players.get(p.id)===p)removePlayer(r,p,'drop');if(rooms.get(r.code)===r&&![...r.players.values()].some(x=>x.sock)){clearTimeout(r.hostTm);rooms.delete(r.code)}},opts.dropAfter||45000);push(r)}
/* ---- QUICK MATCH: automatic matchmaking for everyone (phones + computers): Versus 1v1 or Co-op Boss Rush ----
   Fights run on the server exactly like Class Mode (same act/hit rules, developer checks and Samuel lock). No typed chat — preset reactions only. */
const QQ={versus:[],coop:[]},QM=['versus','coop'],EMO=6;
const BOSSPOOL=()=>official.filter(d=>!['samuel','drabbit'].includes(d.id));
const wsSend=(ws,o)=>{try{ws.sock.write(wsFrame(JSON.stringify(o)))}catch{}};
function qDrop(ws){for(const k of QM){const i=QQ[k].findIndex(e=>e.ws===ws);if(i>=0)QQ[k].splice(i,1)}}
function quickMsg(ws,m,err){
 if(m.t=='qcancel'){qDrop(ws);return wsSend(ws,{t:'qcancelled'})}
 const qm=QM.includes(m.qmode)?m.qmode:null;if(!qm)return err('Pick Versus or Co-op');
 const name=txt(m.name,16).replace(/[^\p{L}\p{N} _.-]/gu,'');if(!name)return err('Enter a nickname');
 const def=defFor(m.fighter);if(!def||def.boss)return err('Pick a fighter');
 if(def.id=='samuel'&&!ws.dev)return err('Samuel is locked in Quick Match — he needs developer access.');
 if(ws.room){const r0=ws.room;if(!r0.quick)return err('Leave your class first');const p0=r0.players.get(ws.pid);if(p0)quickClose(r0,p0,'left');ws.room=null}
 qDrop(ws);const now=Date.now();QQ[qm]=QQ[qm].filter(e=>e.ws.sock&&!e.ws.sock.destroyed&&now-e.t<15*60e3);
 const cid=txt(m.cid,40).replace(/[^a-z0-9]/gi,'');const me={ws,name,def,fighter:m.fighter&&m.fighter.custom?{custom:def.spec}:{id:def.id},cid,t:now};
 const i=QQ[qm].findIndex(e=>e.ws!==ws&&(!cid||e.cid!==cid));
 if(i<0){QQ[qm].push(me);log('quick-queue',{mode:qm});return wsSend(ws,{t:'queued',qmode:qm})}
 const mate=QQ[qm].splice(i,1)[0];quickStart(qm,[mate,me])}
function quickStart(qm,es){const now=Date.now();const r={code:code6(),players:new Map(),battles:new Map(),host:null,mode:qm=='coop'?'team':'duel',set:{timer:30,bal:true,ff:false,pool:'both',chal:false,assign:'pick',rules:[]},locked:true,paused:false,round:1,started:true,created:now,quick:qm,wave:1,best:0,rv:{}};rooms.set(r.code,r);
 if(es[1].name.toLowerCase()==es[0].name.toLowerCase())es[1].name=es[1].name.slice(0,15)+'2';
 es.forEach((e,k)=>{const p={id:crypto.randomBytes(4).toString('hex'),token:crypto.randomBytes(16).toString('hex'),name:e.name,fighter:e.fighter,def:e.def,rm:r,chosen:false,cid:e.cid,team:qm=='coop'?0:k,status:'READY',st:{w:0,l:0,el:0,tw:0},alias:null,sock:e.ws.sock,dev:e.ws.dev,sk:e.ws.sk,battle:null,ws:e.ws};resetF(p);r.players.set(p.id,p);e.ws.room=r;e.ws.pid=p.id;send(p,{t:'joined',code:r.code,you:p.id,token:p.token,host:false,quick:qm})});
 log('quick-match',{mode:qm});quickRound(r)}
const quickHumans=r=>[...r.players.values()].filter(p=>!p.ai);
function quickRound(r){r.qT=null;if(!rooms.has(r.code)||r.closing)return;r.rv={};const H=quickHumans(r).map(p=>p.id);if(H.length<2)return;
 if(r.quick=='versus'){newBattle(r,'duel',H);push(r);return}
 for(const p of [...r.players.values()])if(p.ai)r.players.delete(p.id);
 const pool=BOSSPOOL(),d=pool[Math.floor(rnd()*pool.length)],w=r.wave;
 const boss={id:'boss'+crypto.randomBytes(3).toString('hex'),name:(w>=10?'☠ ':w>=5?'🔥 ':'👹 ')+'BOSS '+d.n.toUpperCase(),fighter:{id:d.id},def:d,rm:r,chosen:false,cid:null,team:1,status:'READY',st:{w:0,l:0,el:0,tw:0},alias:null,sock:null,dev:false,battle:null,ai:true};
 resetF(boss);r.players.set(boss.id,boss);H.forEach(id=>r.players.get(id).team=0);push(r);
 const bt=newBattle(r,'team',H.concat(boss.id),[H,[boss.id]]);bt.order=H.concat(boss.id);
 /* the boss moves once after both players; each wave: more health, harder hits, tougher armour */
 const k=1+.4*(w-1),ka=1+.13*(w-1);boss.f.max=boss.f.hp=boss.f.max*1.9*k;boss.f.atk*=1.05*ka;boss.f.def=Math.min(1.8,1+.05*(w-1));
 push(r);aiKick(r)}
function aiKick(r){for(const b of r.battles.values()){if(!b.order)continue;const p=r.players.get(b.order[b.ti%b.order.length]);if(!p||!p.ai||p.f.hp<=0)continue;clearTimeout(b.tm);b.deadline=null;clearTimeout(b.aiT);const wait=Math.max(0,(b.startAt||0)-Date.now())+1700;b.aiT=setTimeout(()=>aiTurn(r,b,p),wait)}}
function aiTurn(r,b,p){if(!rooms.has(r.code)||r.closing||!r.battles.has(b.id)||r.paused)return;if(b.order[b.ti%b.order.length]!==p.id||p.f.hp<=0)return;
 const foes=b.members.map(id=>r.players.get(id)).filter(q=>q&&!q.ai&&q.f.hp>0);if(!foes.length)return;
 const t=rnd()<.6?foes.reduce((a,c)=>c.f.hp<a.f.hp?c:a):foes[Math.floor(rnd()*foes.length)],F=p.f;let kind='atk',mi=0;
 if(F.en>=100&&!validate(p,'ul',0))kind='ul';
 else{const ok=p.def.sp.map((m,i)=>i).filter(i=>{const m=p.def.sp[i];return !validate(p,'sp',i)&&!m.dev&&!m.goat&&!m.asc&&!m.xo&&!m.eye3&&!m.st2&&m.m>0});
  if(!F.xf&&!F.xfUsed&&r.wave>=3&&rnd()<.25&&!validate(p,'xf',0))kind='xf';else if(ok.length&&rnd()<.6){kind='sp';mi=ok[Math.floor(rnd()*ok.length)]}else if(F.en<35&&rnd()<.3)kind='ch';else if(rnd()<.08)kind='blk'}
 let res=act(r,p,t,kind,mi,0);if(res.err)res=act(r,p,t,'atk',0,0);if(!res.err)bcast(r,{t:'event',ev:{...res.ev,battle:b.id}});advance(r,b)}
function quickAfter(r,b,over){const W=over.win||[];
 if(r.quick=='versus'){r.rv={};bcast(r,{t:'event',ev:{kind:'qdone',win:W}});return push(r)}
 if(W.some(id=>{const p=r.players.get(id);return p&&!p.ai})){r.best=Math.max(r.best,r.wave);r.wave++;bcast(r,{t:'event',ev:{kind:'wave',wave:r.wave}});clearTimeout(r.qT);r.qT=setTimeout(()=>quickRound(r),4500);return push(r)}
 r.best=Math.max(r.best,r.wave-1);r.rv={};bcast(r,{t:'event',ev:{kind:'coopOver',wave:r.wave,best:r.best}});push(r)}
function quickRoomMsg(r,me,m,err){
 if(m.t=='emote'){const i=m.i|0;if(i<0||i>=EMO)return;const now=Date.now();if(now-(me.emT||0)<1500)return;me.emT=now;return bcast(r,{t:'emote',from:me.id,i})}
 if(m.t=='qrematch'){if(r.battles.size||r.qT)return;r.rv[me.id]=1;const H=quickHumans(r);if(H.length<2)return;if(H.every(p=>r.rv[p.id])){if(r.quick=='coop')r.wave=1;return quickRound(r)}return push(r)}}
function quickClose(r,p,why){if(r.closing)return;r.closing=true;clearTimeout(r.qT);for(const b of r.battles.values()){clearTimeout(b.tm);clearTimeout(b.aiT)}r.battles.clear();
 for(const q of r.players.values()){clearTimeout(q.gone);if(q!==p&&!q.ai){send(q,{t:'qend',why,name:p.name});if(q.ws&&q.ws.room===r)q.ws.room=null}}if(p.ws&&p.ws.room===r)p.ws.room=null;rooms.delete(r.code);log('quick-end',{why})}
advance=(f=>function(r,b){const x=f(r,b);if(r.quick&&!r.closing)aiKick(r);return x})(advance);
finish=(f=>function(r,b,over){f(r,b,over);if(r.quick&&!r.closing)quickAfter(r,b,over)})(finish);
removePlayer=(f=>function(r,p,why){if(r.quick)return quickClose(r,p,why=='drop'?'drop':'left');return f(r,p,why)})(removePlayer);
onClose=(f=>function(ws){qDrop(ws);return f(ws)})(onClose);
snapshot=(f=>function(r){const s=f(r);if(r.quick){s.quick=r.quick;s.wave=r.wave;s.best=r.best;s.rv=Object.keys(r.rv||{});s.between=!!r.qT;s.players.forEach(x=>{const p=r.players.get(x.id);if(p&&p.ai)x.ai=1})}return s})(snapshot);
function revokeAll(){for(const r of rooms.values())for(const p of r.players.values())if(p.dev){p.dev=false;devBoost(p,false);send(p,{t:'devRevoked'})}for(const r of rooms.values())push(r)}
return{revokeAll,upgrade(req,sock){if(new URL(req.url,'http://x').pathname!=='/class')return false;if(!wsAccept(req,sock))return false;const role=getRole(req);const ws={sock,role,sk:opts.sessKey?opts.sessKey(req):null,dev:['perm','own15','limited','free'].includes(role)};wsReader(sock,s=>handle(ws,s),()=>onClose(ws));return true},rooms,_act:act}}
module.exports={createAPI,loadRoster,wsAccept,wsFrame,wsReader};
