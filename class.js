/* Developer Clash — CLASS MODE multiplayer server (zero dependencies, raw WebSockets).
   The server is authoritative: it owns rooms, players, turn order, health, energy, charge,
   cooldowns, damage and victories. Clients only send intentions ("I attack X with move 2"). */
'use strict';
const crypto=require('crypto'),fs=require('fs'),path=require('path'),vm=require('vm');
/* ---------- roster: read the real fighter data out of the built game page ---------- */
function loadRoster(file){const s=fs.readFileSync(file,'utf8');const a=s.indexOf('const mv='),b=s.indexOf('const F=['),c=s.indexOf('const mk=');if(a<0||b<0||c<0)throw new Error('roster not found in '+file);
 const code=s.slice(a,s.indexOf('\n',a))+'\n'+s.slice(b,c)+'\nthis.F=F;this.DCRULE=DCRULE;';const ctx={};vm.runInNewContext(code,ctx,{timeout:1000});ctx.F.DCRULE=ctx.DCRULE;return ctx.F}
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
const byId=Object.fromEntries(roster.map(d=>[d.id,d]));const DR=roster.DCRULE,official=roster.filter(d=>!d.boss);
const rm=(r,k)=>{let v=0;if(r&&r.rule)r.rule.mods.forEach(id=>{const q=DR.MODS[id];if(q&&q[k])v+=q[k]});return v};
function ruleMatch(r,name){const n=String(name).toLowerCase().replace(/[^a-z]/g,'');let best=null;(r.set.rules||[]).forEach(x=>{if(n.startsWith(x.p)&&(!best||x.p.length>best.p.length))best=x});return best&&byId[best.id]?best.id:null}
function defFor(fighter){if(fighter&&fighter.custom)return customDef(fighter.custom);const d=byId[fighter&&fighter.id];return d||byId.kuroga}
function snapshot(r){return{t:'state',code:r.code,mode:r.mode,set:r.set,locked:r.locked,paused:r.paused,round:r.round,started:r.started,host:r.host,turn:r.turn,royale:r.royale?{phase:r.royale.phase,waiting:r.royale.alive.filter(id=>!r.royale.picks[id])}:null,
 battles:[...r.battles.values()].map(b=>({id:b.id,type:b.type,members:b.members,teams:b.teams,active:b.order?b.order[b.ti%b.order.length]:null,deadline:b.deadline})),
 rule:r.rule?{text:r.rule.text,mods:r.rule.mods}:null,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,fighter:p.fighter,dn:p.alias||p.def.n,alias:p.alias||null,goat:!!p.f.goat,asc:!!p.f.asc,team:p.team,status:p.status,online:!!p.sock,st:p.st,dev:!!p.dev,hp:Math.round(p.f.hp),max:Math.round(p.f.max),en:Math.round(p.f.en),cg:p.f.cg,xf:p.f.xf,cd:p.f.cd,battle:p.battle}))}}
function send(p,o){if(p.sock)try{p.sock.write(wsFrame(JSON.stringify(o)))}catch{}}
function bcast(r,o){const f=wsFrame(JSON.stringify(o));for(const p of r.players.values())if(p.sock)try{p.sock.write(f)}catch{}}
const push=r=>bcast(r,snapshot(r));
function resetF(p){p.f=fighterState(p.def);if(p.dev)devBoost(p,true);const ru=p.rm&&p.rm.rule;if(ru)ru.mods.forEach(id=>{const q=DR.MODS[id];if(!q)return;if(q.hp){p.f.max*=q.hp;p.f.hp=p.f.max}if(q.atk)p.f.atk*=q.atk})}
function devBoost(p,on){const F=p.f;if(!F)return;if(on&&!F.dvb){F.dvb=1;const r=F.hp/F.max;F.max*=1.25;F.hp=F.max*r}else if(!on&&F.dvb){F.dvb=0;const r=F.hp/F.max;F.max/=1.25;F.hp=F.hp>0?Math.max(1,F.max*r):0}}
/* ---- combat (authoritative) ---- */
function act(r,a,t,kind,mi){const F=a.f,T=t.f,ev={a:a.id,t:t.id,kind,move:null,dmg:0,miss:false,notes:[]};F.blk=0;F.dg=0;const rand=()=>.9+rnd()*.2;let m=null;
 const hit=(raw)=>{if(T.dg&&rnd()<.65+rm(r,'dodge')){ev.miss=true;if(t.def.id=='hakuto'&&F.hp>0){const c=Math.round(F.hp*.45);F.hp-=c;ev.counter=c;ev.notes.push('WHOOP')}return 0}let d=raw;if(T.adef){d*=.12;T.adef=0;ev.notes.push('ABSOLUTE DEFENSE BROKEN')}else if(T.blk)d*=T.blk>1?.12:.35;d=Math.round(d/(T.def||1));T.hp=Math.max(0,T.hp-d);T.en=Math.min(100,T.en+10);ev.dmg+=d;return d};
 const tk=a.def.id=='taro'?1+Math.min(1000,F.cg||0)/1000:1;
 if(kind=='atk'){hit(F.atk*(F.ch?1.6:1)*rand()*(F.boost?1.1:1)*(F.dvb?1.25:1)*tk);F.ch=0;F.en=Math.min(100,F.en+14)}
 else if(kind=='ch'){F.ch=1;F.en=Math.min(100,F.en+30);F.cg=Math.min(1000,F.cg+100);if(F.cg>=1000){const d=Math.round(T.hp*.5);T.hp-=d;ev.dmg=d;ev.notes.push('MAX CHARGE BLAST');F.cg=0}}
 else if(kind=='blk'){F.blk=1;F.en=Math.min(100,F.en+10)}else if(kind=='dg'){F.dg=1;F.en=Math.min(100,F.en+10)}
 else if(kind=='asc'){if(!a.def.ascN)return{err:'This fighter cannot ascend'};if(F.asc)return{err:'Already ascended'};if(F.en<100)return{err:'Ascension needs 100 energy'};F.asc=1;F.en=0;F.atk*=1.2;F.def=Math.max(F.def||1,1.2);ev.notes.push(a.def.ascN)}
 else if(kind=='dxf'){if(F.xf!==1)return{err:'Not transformed'};F.xf=0;F.atk/=1.35*1.15;F.max/=1.2*1.15;F.hp=Math.max(1,Math.min(F.max,F.hp/1.38));if(!F.xft)F.xfUsed=0;F.xft=0;ev.notes.push('DE-TRANSFORMED')}
 else if(kind=='xf'){if(F.xf||F.xfUsed)return{err:'Already transformed'};F.xf=1;F.xfUsed=1;F.xft={abbot:3,vix:2}[a.def.id]||0;F.atk*=1.15;F.max*=1.15;F.atk*=1.35;const old=F.max;F.max*=1.2;F.hp=Math.min(F.max,F.hp+old*.15)}
 else if(kind=='sp'||kind=='ul'){m=kind=='ul'?a.def.ul:a.def.sp[mi|0];if(!m)return{err:'Unknown move'};if(m.goat&&!F.goat)return{err:'Only while THE DEVELOPER power-up is active'};if(m.asc&&!F.asc)return{err:'Only while ascended'};ev.move=kind=='ul'?'ul':mi|0;
  if(m.dev&&!a.dev)return{err:'This ability needs developer access'};if(kind=='ul'&&F.en<100)return{err:'Ultimate needs 100 energy'};if(kind=='sp'&&F.en<m.cost)return{err:'Not enough energy'};if(F.cd[m.n]>0)return{err:'On cooldown'};
  F.en=kind=='ul'?0:F.en-m.cost;if(m.cd)F.cd[m.n]=m.cd+1;const mult=m.m*(F.ch?1.6:1);F.ch=0;const k=m.k;
  if(k=='goat'){F.goat=1;if(r.set.bal)hit(F.atk*4);else{ev.dmg=Math.ceil(T.hp);T.hp=0;ev.notes.push('THE DEVELOPER')}}
  else if(k=='fivehead'){const d=Math.round(T.hp*.35);T.hp-=d;ev.dmg=d}
  else if(k=='cage'||k=='tfreeze'){if(m.det){const c=Math.round(F.hp*.1);F.hp-=c;ev.self=c}T.stun=1;ev.notes.push('TRAPPED');if(m.m)hit(F.atk*m.m*rand())}
  else if(['shieldx','celshield','authority','aura','adef'].includes(k)){F.blk=2;if(k=='adef')F.adef=1;if(k=='aura')F.hp=Math.min(F.max,F.hp+F.max*.12)}
  else if(k=='heal'||k=='rewind'){F.hp=Math.min(F.max,F.hp+F.max*.22)}
  else if(k=='phoenix'){F.atk*=1.2;F.hp=Math.min(F.max,F.hp+F.max*.18)}
  else if(['wings','catxf','bless'].includes(k)){F.atk*=1.12}
  else if(k=='codex'){if(!a.dev)return{err:'This ability needs developer access'};F.atk*=2;F.def=2}
  else if(m.m>0)hit(F.atk*mult*rand()*(['ifist','x_taro_0','x_taro_2'].includes(k)?tk:1));
 }else return{err:'Unknown action'};
 if(F.xft&&kind!='xf'){F.xft--;if(!F.xft){F.xf=0;F.atk/=1.35*1.15;F.max/=1.2*1.15;F.hp=Math.min(F.hp,F.max);ev.notes.push('FORM ENDED')}}
 if(r.rule){const en=rm(r,'en'),hl=rm(r,'heal'),cg=rm(r,'cg');if(en)F.en=Math.min(100,F.en+en);if(hl&&F.hp>0)F.hp=Math.min(F.max,F.hp+F.max*hl);if(cg)F.cg=Math.min(990,F.cg+cg)}
 for(const n in F.cd)if(F.cd[n]>0)F.cd[n]--;ev.hpA=Math.round(F.hp);ev.hpT=Math.round(T.hp);return{ev}}
function eliminated(r,p,killer){if(p.status=='ELIMINATED')return;p.status='ELIMINATED';p.st.l++;if(killer)killer.st.el++;bcast(r,{t:'event',ev:{kind:'elim',a:p.id}})}
/* ---- battles ---- */
let bseq=1;function newBattle(r,type,members,teams){const b={id:'b'+(bseq++),type,members,teams:teams||null,order:null,ti:0,deadline:null};if(type=='duel')b.order=members.slice();if(type=='team'){const[A,B]=teams;b.order=[];for(let i=0;i<Math.max(A.length,B.length);i++){if(A[i])b.order.push(A[i]);if(B[i])b.order.push(B[i])}}
 members.forEach(id=>{const p=r.players.get(id);resetF(p);p.status='FIGHTING';p.battle=b.id});r.battles.set(b.id,b);armTimer(r,b);return b}
function armTimer(r,b){clearTimeout(b.tm);b.deadline=null;if(!r.set.timer||r.paused)return;b.deadline=Date.now()+r.set.timer*1000;b.tm=setTimeout(()=>{if(r.paused)return;const id=b.order[b.ti%b.order.length];bcast(r,{t:'event',ev:{kind:'skip',a:id}});advance(r,b)},r.set.timer*1000)}
function advance(r,b){const live=id=>r.players.get(id)&&r.players.get(id).f.hp>0;for(let k=0;k<b.order.length;k++){b.ti++;const id=b.order[b.ti%b.order.length];if(!live(id))continue;const p=r.players.get(id);if(p.f.stun){p.f.stun=0;bcast(r,{t:'event',ev:{kind:'stunned',a:id}});continue}break}
 const over=battleOver(r,b);if(over)return finish(r,b,over);armTimer(r,b);push(r)}
function battleOver(r,b){const live=id=>r.players.get(id)&&r.players.get(id).f.hp>0&&r.players.get(id).status!='ELIMINATED';if(b.type=='team'){const[A,B]=b.teams;if(!A.some(live))return{win:B};if(!B.some(live))return{win:A};return null}const L=b.members.filter(live);return L.length<=1?{win:L}:null}
function finish(r,b,over){clearTimeout(b.tm);r.battles.delete(b.id);const W=over.win||[];
 if(b.type=='duel'||b.type=='team'){W.forEach(id=>{const p=r.players.get(id);p.st.w++;if(b.type=='team')p.st.tw++});b.members.forEach(id=>{const p=r.players.get(id);if(!p)return;p.battle=null;p.status='READY';resetF(p)})}
 else{const c=r.players.get(W[0]);if(c){c.status='CHAMPION';c.st.w++}r.turn=null}
 bcast(r,{t:'event',ev:{kind:'battleEnd',type:b.type,win:W}});push(r)}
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
 if(m.t=='host'||m.t=='join'){const name=txt(m.name,16).replace(/[^\p{L}\p{N} _.-]/gu,'');if(!name)return err('Enter a display name');let r;
  if(m.t=='host'){r={code:code6(),players:new Map(),battles:new Map(),host:null,mode:'turn',set:{timer:30,bal:true,ff:false,pool:'both',chal:true,assign:'pick',rules:[]},locked:false,paused:false,round:0,started:false,created:now};rooms.set(r.code,r)}
  else{r=rooms.get(String(m.code||'').toUpperCase().trim());if(!r)return err('Room not found — check the code')}
  let p=m.token&&[...r.players.values()].find(x=>x.token===m.token);
  if(p){p.sock=ws.sock;p.dev=ws.dev;p.sk=ws.sk;ws.room=r;ws.pid=p.id;clearTimeout(p.gone);send(p,{t:'joined',code:r.code,you:p.id,token:p.token,host:r.host===p.id,reconnected:true});log('class-reconnect',{room:r.code});if(r.host===p.id&&r.hostGone){r.hostGone=false;clearTimeout(r.hostTm);r.paused=false}return push(r)}
  if(m.t=='join'&&r.locked)return err('This class is locked by the host');if(r.players.size>=MAXP)return err('This class is full (40 players)');if([...r.players.values()].some(x=>x.name.toLowerCase()==name.toLowerCase()))return err('That name is already taken in this class');
  if(m.fighter&&m.fighter.custom&&r.set.pool=='official')return err('The host only allows official fighters');if(m.fighter&&!m.fighter.custom&&r.set.pool=='custom')return err('The host only allows custom fighters');
  let def=defFor(m.fighter),how=null;if(r.set.assign=='auto'&&r.set.pool!='custom'){const rid=ruleMatch(r,name);if(rid){def=byId[rid];how='rule'}else{def=official[Math.floor(rnd()*official.length)];how='draw'}}p={id:crypto.randomBytes(4).toString('hex'),token:crypto.randomBytes(16).toString('hex'),name,fighter:!how&&m.fighter&&m.fighter.custom?{custom:def.spec}:{id:def.id},def,rm:r,chosen:how=='draw'&&def.id=='samuel',team:null,status:r.started?'SPECTATING':'READY',st:{w:0,l:0,el:0,tw:0},sock:ws.sock,dev:ws.dev,sk:ws.sk,battle:null};resetF(p);r.players.set(p.id,p);if(!r.host)r.host=p.id;ws.room=r;ws.pid=p.id;
  send(p,{t:'joined',code:r.code,you:p.id,token:p.token,host:r.host===p.id});log('class-join',{room:r.code,n:r.players.size});push(r);if(how=='draw')bcast(r,{t:'event',ev:{kind:'draw',a:p.id,name:p.name,fid:def.id,ruleSet:!!r.rule}});else if(how=='rule')bcast(r,{t:'event',ev:{kind:'assigned',a:p.id,dn:def.n,how:'rule'}});return}
 const r=ws.room;if(!r)return err('Join a class first');const me=r.players.get(ws.pid);if(!me)return err('You are no longer in this class');const isHost=r.host===me.id;
 const hostOnly=()=>{if(!isHost){err('Only the host can do that');return false}return true};
 switch(m.t){
 case'settings':if(!hostOnly())return;if(MODES.includes(m.mode))r.mode=m.mode;if(m.set){const s=m.set;if([0,15,30,60].includes(s.timer))r.set.timer=s.timer;['bal','ff','chal'].forEach(k=>{if(typeof s[k]=='boolean')r.set[k]=s[k]});if(['both','official','custom'].includes(s.pool))r.set.pool=s.pool;if(['pick','auto'].includes(s.assign))r.set.assign=s.assign;if(Array.isArray(s.rules))r.set.rules=s.rules.slice(0,80).filter(x=>x&&/^[a-z]{2,3}$/.test(String(x.p))&&byId[x.id]&&!byId[x.id].boss).map(x=>({p:String(x.p),id:String(x.id)}))}return push(r);
 case'lock':if(!hostOnly())return;r.locked=!!m.v;return push(r);
 case'kick':{if(!hostOnly())return;const p=r.players.get(m.id);if(!p||p.id===me.id)return;if(p.battle&&p.battle!=='royale')return err('Wait until their battle ends');send(p,{t:'kicked'});try{p.sock&&p.sock.end()}catch{}r.players.delete(p.id);if(r.royale)r.royale.alive=r.royale.alive.filter(x=>x!==p.id);return push(r)}
 case'spectate':{if(!hostOnly())return;const p=r.players.get(m.id);if(!p||p.battle)return err('Player is in a battle');p.status=p.status=='SPECTATING'?'READY':'SPECTATING';return push(r)}
 case'team':{if(!hostOnly())return;const p=r.players.get(m.id);if(p&&Number.isInteger(m.team)&&m.team>=0&&m.team<15)p.team=m.team;return push(r)}
 case'autoteams':{if(!hostOnly())return;let i=0;for(const p of r.players.values())if(p.status!='SPECTATING')p.team=Math.floor(i++/2);return push(r)}
 case'start':case'newround':if(!hostOnly())return;r.started=true;r.paused=false;startRoomBattle(r);return;
 case'pause':if(!hostOnly())return;r.paused=!r.paused;r.battles.forEach(b=>r.paused?(clearTimeout(b.tm),b.deadline=null):armTimer(r,b));if(r.royale)r.paused?clearTimeout(r.rtm):armRoyale(r);return push(r);
 case'end':if(!hostOnly())return;r.battles.forEach(b=>clearTimeout(b.tm));r.battles.clear();clearTimeout(r.rtm);r.royale=null;r.turn=null;for(const p of r.players.values()){p.battle=null;if(p.status!='SPECTATING')p.status='READY';resetF(p)}bcast(r,{t:'event',ev:{kind:'ended'}});return push(r);
 case'resetscores':if(!hostOnly())return;for(const p of r.players.values())p.st={w:0,l:0,el:0,tw:0};return push(r);
 case'assign':{if(!hostOnly())return;const a=r.players.get(m.a),b=r.players.get(m.b);if(!a||!b||a===b||a.battle||b.battle)return err('Both players must be free');if(r.mode=='team'){if(a.team==null||b.team==null||a.team===b.team)return err('Pick players from two different teams');const A=[...r.players.values()].filter(p=>p.team===a.team&&!p.battle).map(p=>p.id),B=[...r.players.values()].filter(p=>p.team===b.team&&!p.battle).map(p=>p.id);newBattle(r,'team',A.concat(B),[A,B])}else newBattle(r,'duel',[a.id,b.id]);return push(r)}
 case'challenge':{if(!r.set.chal)return err('The host has turned off challenges');if(r.paused)return err('The class is paused');const to=r.players.get(m.to);if(!to||to===me||me.battle||to.battle||to.status=='SPECTATING'||me.status=='SPECTATING')return err('That player is not available');
  if(r.mode=='duel'){to.pending={from:me.id,type:'duel'};send(to,{t:'challenged',from:me.id,name:me.name,fighter:me.def.n,type:'duel'});return}
  if(r.mode=='team'){if(me.team==null||to.team==null||me.team===to.team)return err('Challenge someone on another team');to.pending={from:me.id,type:'team'};send(to,{t:'challenged',from:me.id,name:me.name,fighter:me.def.n,type:'team',team:me.team});return}return err('Challenges are not used in this battle mode')}
 case'answer':{const pd=me.pending;me.pending=null;if(!pd||pd.from!==m.from)return;const from=r.players.get(pd.from);if(!from)return;if(!m.accept){send(from,{t:'declined',name:me.name});return}if(from.battle||me.battle)return err('Someone is already in a battle');
  if(pd.type=='duel')newBattle(r,'duel',[from.id,me.id]);else{const A=[...r.players.values()].filter(p=>p.team===from.team&&!p.battle).map(p=>p.id),B=[...r.players.values()].filter(p=>p.team===me.team&&!p.battle).map(p=>p.id);newBattle(r,'team',A.concat(B),[A,B])}return push(r)}
 case'act':{if(r.paused)return err('The class is paused');const t=r.players.get(m.target);const kind=String(m.kind);
  if(r.royale&&me.battle==='royale'){const R=r.royale;if(R.phase!='pick'||!R.alive.includes(me.id))return err('Not your turn');if(!t||!R.alive.includes(t.id)||t===me)return err('Pick a living opponent');if(R.picks[me.id])return err('You already chose this round');
   const chk=validate(me,kind,m.move);if(chk)return err(chk);R.picks[me.id]={target:t.id,kind,move:m.move|0};send(me,{t:'picked'});if(R.alive.every(id=>R.picks[id]))resolveRoyale(r);else push(r);return}
  const b=r.battles.get(me.battle);if(!b)return err('You are not in a battle');if(b.order[b.ti%b.order.length]!==me.id)return err('It is not your turn');if(!t||!b.members.includes(t.id)||t===me||t.f.hp<=0)return err('Pick a valid opponent');
  if(b.type=='team'&&!r.set.ff){const mine=b.teams[0].includes(me.id)?b.teams[0]:b.teams[1];if(mine.includes(t.id))return err('Friendly fire is off')}
  const res=act(r,me,t,kind,m.move);if(res.err)return err(res.err);bcast(r,{t:'event',ev:{...res.ev,battle:b.id}});for(const x of [t,me])if(x.f.hp<=0&&(b.type=='turn'))eliminated(r,x,x===t?me:t);return advance(r,b)}
 case'revoke':{if(!['perm','own15','revoke'].includes(ws.role))return err('Only the owner can end developer access');const targets=m.id==='all'?[...r.players.values()]:[r.players.get(m.id)].filter(Boolean);for(const p of targets){if(p.sk&&opts.endSession)opts.endSession(p.sk);p.dev=false;devBoost(p,false);send(p,{t:'devRevoked'})}if(m.id==='all'&&opts.endAll)opts.endAll();log('class-revoke',{room:r.code,n:targets.length});return push(r)}
 case'rule':{if(!me.chosen)return err('Only the Chosen One can rewrite a rule');if(r.rule)return err('A rule has already been rewritten this match');const c=DR.check(m.text,[...r.players.values()].map(p=>p.name));if(!c.ok)return err(c.msg);r.rule={text:c.text,mods:c.mods,by:me.name};for(const p of r.players.values())if(!p.battle)resetF(p);log('class-rule',{room:r.code});bcast(r,{t:'event',ev:{kind:'rewritten',text:c.text,a:me.id}});return push(r)}
 case'rename':{if(!me.chosen||me.def.id!='samuel')return err('Only the Chosen One can rename Samuel');const c=DR.name(m.name);if(!c.ok)return err(c.msg);me.alias=c.name;me.chosen=false;bcast(r,{t:'event',ev:{kind:'renamed',a:me.id,name:c.name}});return push(r)}
 case'setfighter':{if(!hostOnly())return;const p=r.players.get(m.id),d=byId[m.fid];if(!p||!d||d.boss)return err('Unknown fighter');if(p.battle)return err('Wait until their battle ends');p.def=d;p.fighter={id:d.id};p.alias=null;p.chosen=false;resetF(p);bcast(r,{t:'event',ev:{kind:'assigned',a:p.id,dn:d.n,how:'host'}});return push(r)}
 case'ping':return send(me,{t:'pong'});
 }}
function validate(p,kind,mi){if(!['atk','sp','ul','ch','blk','dg','xf','asc','dxf'].includes(kind))return'Unknown action';if(kind=='dxf'&&p.f.xf!==1)return'Not transformed';if(kind=='asc'&&(!p.def.ascN||p.f.asc||p.f.en<100))return'Ascension needs 100 energy';if(kind=='sp'){const m=p.def.sp[mi|0];if(!m)return'Unknown move';if(m.dev&&!p.dev)return'This ability needs developer access';if(m.goat&&!p.f.goat)return'Only while THE DEVELOPER power-up is active';if(m.asc&&!p.f.asc)return'Only while ascended';if(p.f.en<m.cost)return'Not enough energy';if(p.f.cd[m.n]>0)return'On cooldown'}if(kind=='ul'&&p.f.en<100)return'Ultimate needs 100 energy';if(kind=='xf'&&(p.f.xf||p.f.xfUsed))return'Already transformed';return null}
function onClose(ws){const r=ws.room;if(!r)return;const p=r.players.get(ws.pid);if(!p||p.sock!==ws.sock)return;p.sock=null;
 if(r.host===p.id){r.hostGone=true;r.paused=true;r.battles.forEach(b=>clearTimeout(b.tm));clearTimeout(r.rtm);bcast(r,{t:'event',ev:{kind:'hostAway'}});r.hostTm=setTimeout(()=>{const next=[...r.players.values()].find(x=>x.sock&&x.id!==p.id);if(next){r.host=next.id;r.hostGone=false;r.paused=false;r.battles.forEach(b=>armTimer(r,b));bcast(r,{t:'event',ev:{kind:'hostTransfer',a:next.id}})}push(r)},opts.hostGrace||60000)}
 p.gone=setTimeout(()=>{if(!p.sock&&!p.battle){r.players.delete(p.id);push(r)}if(![...r.players.values()].some(x=>x.sock)){clearTimeout(r.hostTm);rooms.delete(r.code)}},opts.dropAfter||120000);push(r)}
function revokeAll(){for(const r of rooms.values())for(const p of r.players.values())if(p.dev){p.dev=false;devBoost(p,false);send(p,{t:'devRevoked'})}for(const r of rooms.values())push(r)}
return{revokeAll,upgrade(req,sock){if(new URL(req.url,'http://x').pathname!=='/class')return false;if(!wsAccept(req,sock))return false;const role=getRole(req);const ws={sock,role,sk:opts.sessKey?opts.sessKey(req):null,dev:['perm','own15','limited','free'].includes(role)};wsReader(sock,s=>handle(ws,s),()=>onClose(ws));return true},rooms,_act:act}}
module.exports={createAPI,loadRoster};
