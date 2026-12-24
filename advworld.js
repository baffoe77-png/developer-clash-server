'use strict';
/* Adventure Mode online exploring: see other players on the same planet and explore together.
   WebSocket at /adv. Server relays positions only (no combat), sanitises everything, rate-limits, 40 players per shard.
   Shards: planet + public (auto-split when full) or planet + private party code. */
const {wsAccept,wsFrame,wsReader}=require('./class.js');
const PLANETS=['earth','cryon','infernia','cyberion','umbra','celestia','titanp','unknown'],MAX=40,HEX=/^#[0-9a-fA-F]{3,6}$/,WORD=/^[a-z]{0,12}$/;
const BAD=/f+u+c+k|sh[i1]t|b[i1]tch|\ba+s+s+(hole)?\b|d[i1]ck|pussy|cunt|nigg|fag|retard|\bslut|\bwhore|porn|\bsex\b|kys/gi;
const cleanName=t=>String(t==null?'':t).replace(/[\u0000-\u001f<>&"'`]/g,'').replace(/\s+/g,' ').trim().slice(0,16).replace(BAD,m=>'*'.repeat(m.length))||'Hero';
const num=(v,lo,hi,d)=>{v=+v;return Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d};
function cleanHero(h){h=h&&typeof h==='object'?h:{};const o={};for(const k of['skin','hairC','top','bot','shoe','eye','ecol','armC'])if(typeof h[k]==='string'&&HEX.test(h[k]))o[k]=h[k];for(const k of['hair','power','armor','acc','back','aura','face','eyeS','brow','mouth','beard','mark','stance'])if(typeof h[k]==='string'&&WORD.test(h[k]))o[k]=h[k];o.body=num(h.body,0,2,1)|0;o.ht=num(h.ht,.8,1.4,1);return o}
const HWORD=s=>typeof s==='string'&&/^[a-z]{1,12}$/.test(s)?s:'';/* the horse a player rides and its saddle */
const cleanCode=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
function createAdvWorld(opts){const log=(opts&&opts.log)||(()=>{});const shards=new Map();let nextId=1;
 const send=(p,o)=>{try{p.sock.write(wsFrame(JSON.stringify(o)))}catch{}};
 const bcast=(sh,o,except)=>{const f=wsFrame(JSON.stringify(o));for(const p of sh.values())if(p!==except)try{p.sock.write(f)}catch{}};
 const pub=p=>({id:p.id,name:p.name,hero:p.hero,x:p.x,y:p.y,z:p.z,ry:p.ry,fly:p.fly,room:p.room,hv:p.hv||'',hk:p.hk||'',cr:p.cr?1:0});
 function shardKey(planet,party){if(party)return planet+'|P:'+party;for(let n=1;;n++){const k=planet+'|pub'+n,s=shards.get(k);if(!s||s.size<MAX)return k}}
 function leave(p,notify){if(!p.key)return;const sh=shards.get(p.key);if(sh){sh.delete(p.id);if(notify!==false)bcast(sh,{t:'leave',id:p.id});if(!sh.size)shards.delete(p.key)}p.key=null}
 function join(p){const key=shardKey(p.planet,p.party);let sh=shards.get(key);if(!sh){sh=new Map();shards.set(key,sh)}if(sh.size>=MAX){send(p,{t:'full'});return}p.key=key;send(p,{t:'welcome',id:p.id,planet:p.planet,party:p.party||'',players:[...sh.values()].map(pub)});sh.set(p.id,p);bcast(sh,{t:'join',...pub(p)},p)}
 function handle(p,raw){let m;try{m=JSON.parse(raw)}catch{return}if(!m||typeof m.t!=='string')return;const now=Date.now();p.rl=(p.rl||[]).filter(x=>now-x<1000);p.rl.push(now);if(p.rl.length>20)return;
  if(m.t==='hello'){if(p.hello)return;p.hello=1;p.name=cleanName(m.name);p.hero=cleanHero(m.hero);p.planet=PLANETS.includes(m.planet)?m.planet:'earth';p.party=cleanCode(m.party);p.x=num(m.x,-400,400,0);p.y=num(m.y,-100,800,0);p.z=num(m.z,-400,400,0);p.ry=num(m.ry,-50,50,0);join(p);return}
  if(!p.hello)return;
  if(m.t==='pos'){p.x=num(m.x,-400,400,p.x);p.y=num(m.y,-100,800,p.y);p.z=num(m.z,-400,400,p.z);p.ry=num(m.ry,-50,50,p.ry);p.fly=m.fly?1:0;p.sp=num(m.sp,0,3,0);p.room=m.room?1:0;p.hv=HWORD(m.hv);p.hk=HWORD(m.hk);p.cr=m.cr?1:0;const sh=shards.get(p.key);if(sh)bcast(sh,{t:'pos',id:p.id,x:p.x,y:p.y,z:p.z,ry:p.ry,fly:p.fly,sp:p.sp,room:p.room,hv:p.hv,hk:p.hk,cr:p.cr},p);return}
  if(m.t==='planet'){const pl=PLANETS.includes(m.planet)?m.planet:null;if(!pl||pl===p.planet)return;leave(p);p.planet=pl;p.x=p.z=0;join(p);return}
  if(m.t==='party'){const c=cleanCode(m.code);if(c===p.party)return;leave(p);p.party=c;join(p);return}
  if(m.t==='emote'){const e=num(m.e,0,5,0)|0;const sh=shards.get(p.key);if(sh)bcast(sh,{t:'emote',id:p.id,e},p);return}
  if(m.t==='hero'){p.hero=cleanHero(m.hero);p.name=cleanName(m.name||p.name);const sh=shards.get(p.key);if(sh)bcast(sh,{t:'hero',id:p.id,name:p.name,hero:p.hero},p);return}}
 return{shards,upgrade(req,sock){let path;try{path=new URL(req.url,'http://x').pathname}catch{return false}if(path!=='/adv')return false;if(!wsAccept(req,sock))return false;const p={id:nextId++,sock,name:'Hero',hero:{},planet:'earth',party:'',x:0,y:0,z:0,ry:0,fly:0};wsReader(sock,s=>handle(p,s),()=>leave(p));return true}}}
module.exports={createAdvWorld};
