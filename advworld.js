'use strict';
/* Adventure Mode online exploring: see other players on the same planet and explore together.
   WebSocket at /adv. Server relays positions only (no combat), sanitises everything, rate-limits, 40 players per shard.
   Shards: planet + public (auto-split when full) or planet + private party code.
   The valley ('vale') is somebody's own kingdom: without an open gate a player is alone there; with a gate code friends can come in.
   A kingdom is only a small list of buildings and furniture, checked field by field. Visitors can look, never change anything. */
const {wsAccept,wsFrame,wsReader}=require('./class.js');
const crypto=require('crypto'),fs=require('fs'),path=require('path');
const PLANETS=['earth','cryon','infernia','cyberion','umbra','celestia','titanp','unknown','vale','ac_hi','ac_st','ac_da','ac_ni','ug_tholn','ug_vell','ug_nodo'],MAX=40,HEX=/^#[0-9a-fA-F]{3,6}$/,WORD=/^[a-z]{0,12}$/;
const BAD=/f+u+c+k|sh[i1]t|b[i1]tch|\ba+s+s+(hole)?\b|d[i1]ck|pussy|cunt|nigg|fag|retard|\bslut|\bwhore|porn|\bsex\b|kys/gi;
const cleanName=t=>String(t==null?'':t).replace(/[\u0000-\u001f<>&"'`]/g,'').replace(/\s+/g,' ').trim().slice(0,16).replace(BAD,m=>'*'.repeat(m.length))||'Hero';
const num=(v,lo,hi,d)=>{v=+v;return Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d};
function cleanHero(h){h=h&&typeof h==='object'?h:{};const o={};for(const k of['skin','hairC','top','bot','shoe','eye','ecol','armC'])if(typeof h[k]==='string'&&HEX.test(h[k]))o[k]=h[k];for(const k of['hair','power','armor','acc','back','aura','face','eyeS','brow','mouth','beard','mark','stance'])if(typeof h[k]==='string'&&WORD.test(h[k]))o[k]=h[k];o.body=num(h.body,0,2,1)|0;o.ht=num(h.ht,.8,1.4,1);return o}
const HWORD=s=>typeof s==='string'&&/^[a-z]{1,12}$/.test(s)?s:'';/* the horse a player rides and its saddle */
const cleanCode=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
/* ---- kingdoms that are open to visitors ---- */
const RMAX=2000,GCODE=/^[A-Z2-9]{6}$/,GA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',int=(v,lo,hi)=>num(v,lo,hi,lo)|0;
const newCode=()=>{let c='';const b=crypto.randomBytes(6);for(let i=0;i<6;i++)c+=GA[b[i]%GA.length];return c};
const kHash=k=>typeof k==='string'&&/^[a-zA-Z0-9]{16,40}$/.test(k)?crypto.createHash('sha256').update('kv:'+k).digest('hex'):'';
function cleanRealm(d){d=d&&typeof d==='object'?d:{};const o={n:String(d.n==null?'':d.n).replace(/[\u0000-\u001f<>&"`]/g,'').replace(/\s+/g,' ').trim().slice(0,18).replace(BAD,m=>'*'.repeat(m.length))||'A quiet valley',fl:{},te:{heart:1},b:{},dc:[],pp:int(d.pp,0,300),gd:int(d.gd,0,60),md:int(d.md,0,100),cw:d.cw?1:0};
 const f=d.fl&&typeof d.fl==='object'?d.fl:{};o.fl={a:int(f.a,0,9),b:int(f.b,0,9),e:int(f.e,0,7)};const t=d.te&&typeof d.te==='object'?d.te:{};for(const k of['west','south','lake','north'])if(t[k])o.te[k]=1;
 const b=d.b&&typeof d.b==='object'?d.b:{};let n=0;for(const k of Object.keys(b).slice(0,60)){const v=b[k];if(!/^[a-z]{1,2}[0-9]?$/.test(k)||!v||typeof v!=='object'||!/^[a-z]{1,10}$/.test(v.k)||n++>=40)continue;o.b[k]={k:v.k,l:int(v.l,1,4)};if(typeof v.s==='string'&&/^[a-z]{1,8}$/.test(v.s))o.b[k].s=v.s}
 if(Array.isArray(d.dc))for(const v of d.dc.slice(0,60))if(v&&typeof v.n==='string'&&/^[a-z]{1,6}$/.test(v.n))o.dc.push({n:v.n,x:num(v.x,-400,400,0),y:num(v.y,-50,200,0),z:num(v.z,-400,400,0),r:num(v.r,-60,60,0)});return o}
function createAdvWorld(opts){const log=(opts&&opts.log)||(()=>{});const shards=new Map();let nextId=1;
 const realms=new Map(),RF=opts&&opts.data?path.join(opts.data,'realms.json'):'';let rt=0;
 if(RF)try{for(const[k,v]of Object.entries(JSON.parse(fs.readFileSync(RF,'utf8'))))if(GCODE.test(k)&&v&&v.h)realms.set(k,{h:String(v.h),who:cleanName(v.who),hero:cleanHero(v.hero),d:cleanRealm(v.d),at:+v.at||0,g:Array.isArray(v.g)?v.g.slice(0,20).map(g=>({n:cleanName(g.n),e:int(g.e,0,5),at:+g.at||0})):[]})}catch{}
 const rSave=()=>{if(!RF||rt)return;rt=setTimeout(()=>{rt=0;try{const t=RF+'.tmp';fs.writeFileSync(t,JSON.stringify(Object.fromEntries(realms)));fs.renameSync(t,RF)}catch{}},8000);if(rt.unref)rt.unref()};
 const inRealm=c=>shards.get('vale|K:'+c)||new Map(),home=c=>[...inRealm(c).values()].some(q=>q.own===c);
 const send=(p,o)=>{try{p.sock.write(wsFrame(JSON.stringify(o)))}catch{}};
 const bcast=(sh,o,except)=>{const f=wsFrame(JSON.stringify(o));for(const p of sh.values())if(p!==except)try{p.sock.write(f)}catch{}};
 const pub=p=>({id:p.id,name:p.name,hero:p.hero,x:p.x,y:p.y,z:p.z,ry:p.ry,fly:p.fly,room:p.room,hv:p.hv||'',hk:p.hk||'',cr:p.cr?1:0});
 function shardKey(planet,party,p){if(planet==='vale')return p.realm&&realms.has(p.realm)?'vale|K:'+p.realm:'vale|H:'+p.id;if(party)return planet+'|P:'+party;for(let n=1;;n++){const k=planet+'|pub'+n,s=shards.get(k);if(!s||s.size<MAX)return k}}
 function leave(p,notify){if(!p.key)return;const sh=shards.get(p.key);if(sh){sh.delete(p.id);if(notify!==false)bcast(sh,{t:'leave',id:p.id});if(!sh.size)shards.delete(p.key)}p.key=null}
 function join(p){const key=shardKey(p.planet,p.party,p);let sh=shards.get(key);if(!sh){sh=new Map();shards.set(key,sh)}if(sh.size>=MAX){send(p,{t:'full'});return}p.key=key;send(p,{t:'welcome',id:p.id,planet:p.planet,party:p.party||'',players:[...sh.values()].map(pub)});sh.set(p.id,p);bcast(sh,{t:'join',...pub(p)},p)}
 function handle(p,raw){let m;try{m=JSON.parse(raw)}catch{return}if(!m||typeof m.t!=='string')return;const now=Date.now();p.rl=(p.rl||[]).filter(x=>now-x<1000);p.rl.push(now);if(p.rl.length>20)return;
  if(m.t==='hello'){if(p.hello)return;p.hello=1;p.name=cleanName(m.name);p.hero=cleanHero(m.hero);p.planet=PLANETS.includes(m.planet)?m.planet:'earth';p.party=cleanCode(m.party);p.realm=cleanCode(m.realm);p.x=num(m.x,-400,400,0);p.y=num(m.y,-100,800,0);p.z=num(m.z,-400,400,0);p.ry=num(m.ry,-50,50,0);join(p);return}
  if(!p.hello)return;
  if(m.t==='pos'){p.x=num(m.x,-400,400,p.x);p.y=num(m.y,-100,800,p.y);p.z=num(m.z,-400,400,p.z);p.ry=num(m.ry,-50,50,p.ry);p.fly=m.fly?1:0;p.sp=num(m.sp,0,3,0);p.room=m.room?1:0;p.hv=HWORD(m.hv);p.hk=HWORD(m.hk);p.cr=m.cr?1:0;const sh=shards.get(p.key);if(sh)bcast(sh,{t:'pos',id:p.id,x:p.x,y:p.y,z:p.z,ry:p.ry,fly:p.fly,sp:p.sp,room:p.room,hv:p.hv,hk:p.hk,cr:p.cr},p);return}
  if(m.t==='planet'){const pl=PLANETS.includes(m.planet)?m.planet:null;const rl=cleanCode(m.realm);if(!pl||pl===p.planet&&(pl!=='vale'||p.key===shardKey('vale','',{realm:rl,id:p.id})))return;leave(p);p.planet=pl;p.realm=rl;p.x=p.z=0;join(p);return}
  if(m.t==='party'){const c=cleanCode(m.code);if(c===p.party)return;leave(p);p.party=c;join(p);return}
  if(m.t==='realm'){/* the owner opens the gate, or brings news of what was built */if(now-(p.rt||0)<1500)return;p.rt=now;const h=kHash(m.key);if(!h)return;let c=cleanCode(m.code),R=realms.get(c);if(R&&R.h!==h||!GCODE.test(c)){R=null;c=''}if(!R){if((p.rn=(p.rn||0)+1)>4)return;for(const[k,v]of realms)if(v.h===h){R=v;c=k}}
   if(!R){if(!c||realms.has(c))do c=newCode();while(realms.has(c));if(realms.size>=RMAX){let o=null;for(const[k,v]of realms)if(!home(k)&&(!o||v.at<realms.get(o).at))o=k;if(o)realms.delete(o)}R={h,g:[]};realms.set(c,R)}R.d=cleanRealm(m.d);R.who=p.name;R.hero=p.hero;R.at=now;p.own=c;rSave();send(p,{t:'realm',ok:1,code:c,guests:R.g});return}
  if(m.t==='unrealm'){const c=cleanCode(m.code),R=realms.get(c);if(!R||R.h!==kHash(m.key))return;realms.delete(c);rSave();const L=[...inRealm(c).values()];p.own='';for(const q of L){if(q!==p)send(q,{t:'closed'});leave(q);q.realm='';join(q)}send(p,{t:'realm',ok:0});return}
  if(m.t==='visit'){if(now-(p.vt||0)<900)return;p.vt=now;const c=cleanCode(m.code),R=realms.get(c);send(p,R?{t:'visit',ok:1,code:c,who:R.who,hero:R.hero,d:R.d,here:home(c)?1:0,mine:p.own===c?1:0}:{t:'visit',ok:0});return}
  if(m.t==='sign'){const c=p.realm,R=realms.get(c);if(!R||p.planet!=='vale'||p.own===c||p.key!=='vale|K:'+c)return;const old=R.g.find(g=>g.n===p.name);if(old&&now-old.at<6e5)return;const g={n:p.name,e:int(m.e,0,5),at:now};R.g.unshift(g);R.g.length=Math.min(20,R.g.length);rSave();bcast(inRealm(c),{t:'sign',...g});return}
  if(m.t==='emote'){const e=num(m.e,0,5,0)|0;const sh=shards.get(p.key);if(sh)bcast(sh,{t:'emote',id:p.id,e},p);return}
  if(m.t==='hero'){p.hero=cleanHero(m.hero);p.name=cleanName(m.name||p.name);const sh=shards.get(p.key);if(sh)bcast(sh,{t:'hero',id:p.id,name:p.name,hero:p.hero},p);return}}
 return{shards,realms,upgrade(req,sock){let path;try{path=new URL(req.url,'http://x').pathname}catch{return false}if(path!=='/adv')return false;if(!wsAccept(req,sock))return false;const p={id:nextId++,sock,name:'Hero',hero:{},planet:'earth',party:'',x:0,y:0,z:0,ry:0,fly:0};wsReader(sock,s=>handle(p,s),()=>leave(p));return true}}}
module.exports={createAdvWorld};
