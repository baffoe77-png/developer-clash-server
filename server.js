#!/usr/bin/env node
/* Developer Clash — developer-access server. Zero dependencies (Node 18+).
   Run:  node server.js init     (generates a permanent key + hash, prints the key ONCE)
         node server.js          (starts the server; see README.md for environment variables) */
'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),zlib=require('zlib');const GZ=new Map();
const PORT=+process.env.PORT||8080,DATA=process.env.DC_DATA_DIR||path.join(__dirname,'data'),SECURE=process.env.DC_SECURE=='1';
const PERM_HASH=process.env.DC_PERM_HASH||'',OWN_HASH=process.env.DC_OWN15_HASH||'',REV_HASH=process.env.DC_REVOKE_HASH||'',ORIGIN=process.env.DC_ALLOWED_ORIGIN||'';
const LIMITED_MS=15*60*1000,FREE_MS=60*1000,PERM_SESSION_MS=12*3600*1000;
const scryptHash=(k,salt=crypto.randomBytes(16))=>'scrypt$'+salt.toString('hex')+'$'+crypto.scryptSync(k,salt,32).toString('hex');
const NORM=k=>String(k||'').toUpperCase().replace(/[^A-Z0-9]/g,'');/* keys are case-insensitive: spaces, dashes and capitals are ignored */
const scryptCheck=(k,h)=>{if(!h)return false;k=NORM(k);try{const[,s,x]=h.split('$'),y=crypto.scryptSync(k,Buffer.from(s,'hex'),32);return crypto.timingSafeEqual(y,Buffer.from(x,'hex'))}catch{return false}};
if(process.argv[2]=='hash'){const k=process.argv.slice(3).join(' ');if(!NORM(k)){console.error('Usage: node server.js hash "your key text"');process.exit(1)}console.log(scryptHash(NORM(k)));process.exit(0)}
if(process.argv[2]=='init'){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const k='DC-'+[...crypto.randomBytes(24)].map(b=>A[b%A.length]).join('');console.log('\nPERMANENT DEVELOPER KEY (shown once — store it in a password manager):\n\n  '+k+'\n\nSet this environment variable on your server (never commit it):\n\n  DC_PERM_HASH='+scryptHash(NORM(k))+'\n');process.exit(0)}
if(!PERM_HASH){console.error('DC_PERM_HASH is not set. Run "node server.js init" first.');process.exit(1)}
fs.mkdirSync(DATA,{recursive:true});const DB=path.join(DATA,'db.json'),LOG=path.join(DATA,'audit.log');
let db={sessions:{},grants:{},devices:{}};try{db=JSON.parse(fs.readFileSync(DB,'utf8'))}catch{}
const SGF=path.join(DATA,'suggestions.json');let SGD=null;const sugg=()=>{if(!SGD){try{SGD=JSON.parse(fs.readFileSync(SGF,'utf8'))}catch{SGD={}}SGD.list=SGD.list||[];SGD.votes=SGD.votes||{};SGD.ed=SGD.ed||{};SGD.rate=SGD.rate||{}}return SGD};const saveSugg=()=>{const t=SGF+'.tmp';fs.writeFileSync(t,JSON.stringify(SGD));fs.renameSync(t,SGF)};
const SG_BAD=/\b(fuck|shit|bitch|cunt|nigg|fag|retard|whore|slut|dick|pussy|kill yourself|kys)/i;
const save=()=>{const t=DB+'.tmp';fs.writeFileSync(t,JSON.stringify(db));fs.renameSync(t,DB)};
const audit=(ev,d)=>fs.appendFileSync(LOG,JSON.stringify({t:new Date().toISOString(),ev,...d})+'\n');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex'),now=()=>Date.now();
const sweep=()=>{const n=now();for(const[k,s]of Object.entries(db.sessions))if(s.expiresAt<=n-3600e3)delete db.sessions[k];save()};setInterval(sweep,600e3);
/* rate limiting: 5 wrong keys / 15 min / IP, then 15 min lockout */
const fails=new Map();const ipOf=r=>(process.env.DC_TRUST_PROXY=='1'&&r.headers['x-forwarded-for']||'').split(',')[0].trim()||r.socket.remoteAddress;
const locked=ip=>{const f=fails.get(ip);return f&&f.until>now()?Math.ceil((f.until-now())/1000):0};
const failed=ip=>{const f=fails.get(ip)||{n:0,t:now()};if(now()-f.t>900e3){f.n=0;f.t=now()}f.n++;if(f.n>=5)f.until=now()+900e3;fails.set(ip,f)};
const cookies=r=>Object.fromEntries((r.headers.cookie||'').split(';').map(c=>c.trim().split('=')).filter(a=>a[0]));
const setCookie=(res,name,val,ms)=>{const c=`${name}=${val}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(ms/1000)}${SECURE?'; Secure':''}`;const p=res.getHeader('Set-Cookie')||[];res.setHeader('Set-Cookie',[].concat(p,c))};
function session(r){const id=cookies(r).dcs;if(!id)return null;const s=db.sessions[sha(id)];if(!s||s.revoked||s.expiresAt<=now())return null;const pp=profOf(r);if((s.pid||null)!==(pp?pp.id:null))return null;return{...s,key:sha(id)}}
/* ===== PLAYER PROFILES — each player has a password-protected profile; saves and developer access are kept per profile, on the server ===== */
db.profiles=db.profiles||{};db.psess=db.psess||{};const PDIR=path.join(DATA,'profiles');fs.mkdirSync(PDIR,{recursive:true});
const PSESS_MS=30*86400e3,pfails=new Map();
const pwCheck=(pw,h)=>{try{const[,sl,x]=String(h).split('$'),y=crypto.scryptSync(String(pw),Buffer.from(sl,'hex'),32),z=Buffer.from(x,'hex');return z.length==y.length&&crypto.timingSafeEqual(y,z)}catch{return false}};
const plocked=k=>{const f=pfails.get(k);return f&&f.until>now()?Math.ceil((f.until-now())/1000):0};const pfailed=k=>{const f=pfails.get(k)||{n:0,t:now()};if(now()-f.t>900e3){f.n=0;f.t=now()}f.n++;if(f.n>=8)f.until=now()+900e3;pfails.set(k,f)};
function profOf(r){const t=cookies(r).dcp;if(!t||!/^[A-Za-z0-9_-]{20,}$/.test(t))return null;const s=db.psess[sha(t)];if(!s||s.exp<=now()||!db.profiles[s.pid])return null;return{id:s.pid,...db.profiles[s.pid]}}
const pname=x=>String(x||'').replace(/[\u0000-\u001f<>"'`]/g,'').trim().slice(0,20);
function pLogin(res,pid){const t=crypto.randomBytes(24).toString('base64url');db.psess[sha(t)]={pid,exp:now()+PSESS_MS};save();setCookie(res,'dcp',t,PSESS_MS)}
async function profileApi(r,res,p,b,ip){if(!p.startsWith('/api/profile'))return false;const me=profOf(r);
 if(p=='/api/profile/list'&&r.method=='GET'){J(res,200,{profiles:Object.entries(db.profiles).map(([id,x])=>({id,name:x.name,made:x.made})).sort((a,b)=>a.made-b.made),me:me?{id:me.id,name:me.name}:null});return true}
 if(p=='/api/profile/create'&&r.method=='POST'){const n=pname(b.name),pw=String(b.pw||'');if(n.length<2)return J(res,400,{error:'Pick a name with at least 2 letters.'}),true;if(pw.length<4||pw.length>100)return J(res,400,{error:'The password needs at least 4 characters.'}),true;
  if(Object.values(db.profiles).some(x=>x.name.toLowerCase()==n.toLowerCase()))return J(res,409,{error:'That name is taken — pick another one.'}),true;if(Object.keys(db.profiles).length>=5000)return J(res,503,{error:'Too many profiles.'}),true;
  const pl=plocked('c'+ip);if(pl)return J(res,429,{error:`Too many new profiles. Try again in ${pl}s.`}),true;pfailed('c'+ip);
  const id='p'+crypto.randomBytes(9).toString('hex');db.profiles[id]={name:n,pw:scryptHash(pw),made:now(),rev:0};pLogin(res,id);audit('profile-create',{id,ip});J(res,200,{id,name:n});return true}
 if(p=='/api/profile/login'&&r.method=='POST'){const id=String(b.id||''),x=db.profiles[id];const k='l'+ip+id,l=plocked(k);if(l)return J(res,429,{error:`Too many wrong passwords. Try again in ${l}s.`}),true;
  if(!x||!pwCheck(String(b.pw||''),x.pw)){pfailed(k);audit('profile-login-fail',{id,ip});return J(res,401,{error:'Wrong password.'}),true}pLogin(res,id);J(res,200,{id,name:x.name});return true}
 if(p=='/api/profile/logout'&&r.method=='POST'){const t=cookies(r).dcp;if(t)delete db.psess[sha(t)];save();setCookie(res,'dcp','',0);J(res,200,{ok:true});return true}
 // delete a profile: needs that profile's own password (works for any profile, so a limited developer key never opens someone else's)
 if(p=='/api/profile/delete'&&r.method=='POST'){const id=String(b.id||''),x=db.profiles[id];const k='d'+ip+id,l=plocked(k);if(l)return J(res,429,{error:`Too many wrong passwords. Try again in ${l}s.`}),true;
  if(!x||!pwCheck(String(b.pw||''),x.pw)){pfailed(k);audit('profile-delete-fail',{id,ip});return J(res,401,{error:'Wrong password.'}),true}
  delete db.profiles[id];for(const t in db.psess)if(db.psess[t].pid===id)delete db.psess[t];for(const t in db.sessions)if(db.sessions[t].pid===id)db.sessions[t].revoked=true;delete db.devices['P'+id];try{fs.unlinkSync(path.join(PDIR,id+'.json'))}catch{}save();audit('profile-delete',{id,ip});
  if(me&&me.id===id)setCookie(res,'dcp','',0);J(res,200,{ok:true});return true}
 /* who may use the secret testing mode: only the permanent developer decides, profile by profile. The browser is only told yes or no. */
 if(p=='/api/profile/tester'){const boss=(x=>!!x&&x.role=='perm')(session(r));if(r.method=='GET'){J(res,200,{tester:!!(me&&me.tester),admin:boss,list:boss?Object.entries(db.profiles).map(([id,x])=>({id,name:x.name,on:!!x.tester})):undefined});return true}
  if(!boss){J(res,403,{error:'Only the developer can do that.'});return true}const x=Object.prototype.hasOwnProperty.call(db.profiles,String(b.id||''))?db.profiles[b.id]:null;if(!x){J(res,404,{error:'Unknown profile.'});return true}if(b.on)x.tester=true;else delete x.tester;save();audit('tester',{id:b.id,on:!!b.on,ip});J(res,200,{ok:true,on:!!x.tester});return true}
 if(!me){J(res,401,{error:'Please unlock your profile first.'});return true}
 const F=path.join(PDIR,me.id+'.json');
 if(p=='/api/profile/rename'&&r.method=='POST'){const n=pname(b.name);if(n.length<2)return J(res,400,{error:'Pick a name with at least 2 letters.'}),true;if(Object.entries(db.profiles).some(([id,x])=>id!==me.id&&x.name.toLowerCase()==n.toLowerCase()))return J(res,409,{error:'That name is taken — pick another one.'}),true;db.profiles[me.id].name=n;save();audit('profile-rename',{id:me.id,ip});J(res,200,{ok:true,name:n});return true}
 if(p=='/api/profile/password'&&r.method=='POST'){const k='w'+ip+me.id,l=plocked(k);if(l)return J(res,429,{error:`Too many wrong passwords. Try again in ${l}s.`}),true;const x=db.profiles[me.id];if(!pwCheck(String(b.old||''),x.pw)){pfailed(k);return J(res,401,{error:'Your current password is wrong.'}),true}
  const pw=String(b.pw||'');if(pw.length<4||pw.length>100)return J(res,400,{error:'The new password needs 4 to 100 characters.'}),true;x.pw=scryptHash(pw);for(const t in db.psess)if(db.psess[t].pid===me.id&&t!==sha(cookies(r).dcp||''))delete db.psess[t];save();audit('profile-password',{id:me.id,ip});J(res,200,{ok:true});return true}
 if(p=='/api/profile/save'&&r.method=='GET'){let d=null;try{d=JSON.parse(fs.readFileSync(F,'utf8'))}catch{}J(res,200,{id:me.id,name:me.name,rev:me.rev||0,data:d});return true}
 if(p=='/api/profile/save'&&r.method=='POST'){const d=b.data;if(!d||typeof d!='object'||Array.isArray(d))return J(res,400,{error:'Bad save.'}),true;const t=JSON.stringify(d);if(t.length>2.5e6)return J(res,413,{error:'Save too large.'}),true;
  const tmp=F+'.tmp';fs.writeFileSync(tmp,t);fs.renameSync(tmp,F);db.profiles[me.id].rev=(db.profiles[me.id].rev||0)+1;db.profiles[me.id].at=now();save();J(res,200,{ok:true,rev:db.profiles[me.id].rev});return true}
 J(res,404,{error:'Not found'});return true}
function device(r,res){const pp=profOf(r);if(pp){const k='P'+pp.id;db.devices[k]=db.devices[k]||{matches:0,freeUsed:false};return db.devices[k]}let d=cookies(r).dcd;if(!d||!/^[A-Za-z0-9_-]{20,}$/.test(d)){d=crypto.randomBytes(24).toString('base64url');setCookie(res,'dcd',d,3650*86400e3)}const k=sha(d);db.devices[k]=db.devices[k]||{matches:0,freeUsed:false};return db.devices[k]}
const J=(res,c,o)=>{res.writeHead(c,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))};
const body=(r,lim)=>new Promise(ok=>{let b='';r.on('data',c=>{b+=c;if(b.length>(lim||4096))r.destroy()});r.on('end',()=>{try{ok(JSON.parse(b||'{}'))}catch{ok({})}})});
const DEV_ROLES=['perm','own15','limited','free'];const view=s=>s?{role:s.role,expiresAt:s.role=='perm'?null:s.expiresAt}:{role:'none',expiresAt:null};
function endDevSession(k,by){const s=db.sessions[k];if(!s||!DEV_ROLES.includes(s.role)||s.revoked)return false;s.revoked=true;if(s.grant&&db.grants[s.grant])db.grants[s.grant].redeemed=false;audit('access-ended',{id:k.slice(0,8),role:s.role,by});return true}
function endAllDev(by){let n=0;for(const k of Object.keys(db.sessions))if(db.sessions[k].expiresAt>now()&&endDevSession(k,by))n++;save();if(CLS)CLS.revokeAll();return n}
function sessKeyOf(r){const id=cookies(r).dcs;return id?sha(id):null}
const hdr=(r,res)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self' 'unsafe-inline' data: blob: https://fonts.googleapis.com https://fonts.gstatic.com");if(ORIGIN&&r.headers.origin==ORIGIN){res.setHeader('Access-Control-Allow-Origin',ORIGIN);res.setHeader('Access-Control-Allow-Credentials','true');res.setHeader('Access-Control-Allow-Headers','Content-Type,X-DC');res.setHeader('Vary','Origin')}};
const sameOrigin=r=>{const o=r.headers.origin;if(!o)return true;const h=r.headers.host;return o=='http://'+h||o=='https://'+h||o==ORIGIN};
const server=http.createServer(async(r,res)=>{hdr(r,res);const u=new URL(r.url,'http://x'),p=u.pathname;
 if(r.method=='OPTIONS'){res.writeHead(204);return res.end()}
 if(p.startsWith('/api/')){
  if(r.method=='POST'&&(r.headers['x-dc']!='1'||!sameOrigin(r)))return J(res,403,{error:'Forbidden'});
  const S=session(r),b=r.method=='POST'?await body(r,p=='/api/profile/save'?3e6:4096):{},ip=ipOf(r);
  const PR=await profileApi(r,res,p,b,ip);if(PR)return;
  if(p=='/api/status'&&r.method=='GET'){device(r,res);return J(res,200,{...view(S),serverNow:now(),remainingMs:S&&S.role!='perm'?Math.max(0,S.expiresAt-now()):null})}
  if(p=='/api/redeem'&&r.method=='POST'){const l=locked(ip);if(l)return J(res,429,{error:`Too many incorrect keys. Try again in ${l}s.`});const key=String(b.key||'').trim().slice(0,200);if(!key)return J(res,400,{error:'Enter a key.'});
   let out=null;if(scryptCheck(key,PERM_HASH)){out={role:'perm',expiresAt:now()+PERM_SESSION_MS,label:'permanent'};audit('perm-login',{ip})}
   else if(scryptCheck(key,OWN_HASH)){out={role:'own15',expiresAt:now()+LIMITED_MS,label:'all powers (15 min)'};audit('own15-login',{ip})}
   else if(scryptCheck(key,REV_HASH)){out={role:'revoke',expiresAt:now()+30*60e3,label:'revocation'};audit('revoke-login',{ip})}
   else{const gh=sha(key),g=db.grants[gh]||db.grants[sha(NORM(key))];if(g&&!g.revoked){if(g.redeemed){failed(ip);audit('grant-reuse-denied',{ip,grant:gh.slice(0,8)});return J(res,403,{error:'This key has already been used.'})}g.redeemed=true;g.redeemedAt=now();out={role:'limited',expiresAt:now()+g.ms,label:g.label||'limited',grant:gh};audit('limited-redeemed',{ip,grant:gh.slice(0,8),ms:g.ms})}}
   if(!out){failed(ip);audit('bad-key',{ip});return J(res,403,{error:'Incorrect key.'})}
   const id=crypto.randomBytes(32).toString('base64url');db.sessions[sha(id)]={role:out.role,createdAt:now(),expiresAt:out.expiresAt,label:out.label,grant:out.grant||null,device:cookies(r).dcd?sha(cookies(r).dcd):null,pid:(profOf(r)||{}).id||null};save();setCookie(res,'dcs',id,out.role=='perm'?PERM_SESSION_MS:out.expiresAt-now()+60e3);
   return J(res,200,{...view(db.sessions[sha(id)]),serverNow:now(),remainingMs:out.role=='perm'?null:out.expiresAt-now()})}
  if(p=='/api/match'&&r.method=='POST'){const d=device(r,res);d.matches=Math.min(1000,d.matches+1);save();return J(res,200,{ok:true})}
  if(p=='/api/free'&&r.method=='POST'){const d=device(r,res);if(d.freeUsed)return J(res,403,{error:'The free reward was already claimed.'});if(d.matches<3)return J(res,403,{error:'Complete three matches first.'});d.freeUsed=true;const id=crypto.randomBytes(32).toString('base64url');db.sessions[sha(id)]={role:'free',createdAt:now(),expiresAt:now()+FREE_MS,label:'free reward',grant:null,device:null,pid:(profOf(r)||{}).id||null};save();setCookie(res,'dcs',id,FREE_MS+60e3);audit('free-claimed',{ip});return J(res,200,{role:'free',expiresAt:now()+FREE_MS,serverNow:now(),remainingMs:FREE_MS})}
  if(p=='/api/logout'&&r.method=='POST'){if(S)delete db.sessions[S.key];save();setCookie(res,'dcs','',0);return J(res,200,{ok:true})}

  /* ---- suggestions box: anyone can submit and vote; only the owner approves, rejects or picks the winner ---- */
  if(p.startsWith('/api/sugg')){const SG=sugg(),owner=S&&(S.role=='perm'||S.role=='own15'),bid=String(b.bid||u.searchParams.get('bid')||'').replace(/[^\w-]/g,'').slice(0,40),iph=sha('sg'+ip).slice(0,16);
   const pub=x=>({id:x.id,title:x.title,desc:x.desc,votes:x.votes,ts:x.ts,status:x.status,mine:!!bid&&x.bid===bid,voted:!!bid&&!!(SG.votes[x.id]||{})[bid]});
   if(p=='/api/sugg'&&r.method=='GET'){const list=SG.list.filter(x=>x.status=='ok'||owner||(bid&&x.bid===bid&&x.status=='pending'));const ev=k=>({votes:Object.keys(SG.ed[k]||{}).filter(x=>x[0]=='b').length,voted:!!bid&&!!(SG.ed[k]||{})['b'+bid]});
    return J(res,200,{list:list.map(pub),winner:SG.winner||null,editions:{basketball:ev('basketball'),football:ev('football')},mod:!!owner})}
   if(p=='/api/sugg/submit'&&r.method=='POST'){const t=String(b.title||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,60),d=String(b.desc||'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,400);
    if(t.length<4)return J(res,400,{error:'Please give your idea a title (at least 4 letters).'});if(d.length<10)return J(res,400,{error:'Please describe your idea (at least 10 letters).'});if(SG_BAD.test(t+' '+d))return J(res,400,{error:'Please keep suggestions friendly.'});
    const n=now(),rk='b'+(bid||iph);SG.rate[rk]=(SG.rate[rk]||[]).filter(x=>n-x<3600e3);SG.rate[iph]=(SG.rate[iph]||[]).filter(x=>n-x<3600e3);if(SG.rate[rk].length>=3)return J(res,429,{error:'You can submit 3 ideas per hour. Try again later.'});if(SG.rate[iph].length>=40)return J(res,429,{error:'Lots of ideas are coming from your network right now. Try again later.'});
    const norm=x=>x.toLowerCase().replace(/[^a-z0-9]/g,'');if(SG.list.some(x=>x.status!='rejected'&&norm(x.title)==norm(t)))return J(res,409,{error:'Someone already suggested that! Vote for it instead.'});
    SG.rate[iph].push(n);if(rk!==iph)SG.rate[rk].push(n);const x={id:crypto.randomBytes(6).toString('hex'),title:t,desc:d,votes:0,ts:n,status:'pending',bid:bid||null,iph};SG.list.push(x);if(SG.list.length>500)SG.list.shift();saveSugg();audit('sugg-new',{id:x.id});return J(res,200,{ok:true,item:pub(x)})}
   if(p=='/api/sugg/vote'&&r.method=='POST'){const vlimit=()=>{const n=now(),k='v'+iph;SG.rate[k]=(SG.rate[k]||[]).filter(x=>n-x<3600e3);if(SG.rate[k].length>=300)return true;SG.rate[k].push(n);return false};if(!bid)return J(res,400,{error:'Missing browser id'});const ed=['basketball','football'].includes(b.edition)?b.edition:null;
    if(ed){const v=SG.ed[ed]=SG.ed[ed]||{};if(v['b'+bid])return J(res,409,{error:'You already voted for this edition.'});if(vlimit())return J(res,429,{error:'Too many votes from your network. Try again later.'});v['b'+bid]=1;saveSugg();return J(res,200,{ok:true,votes:Object.keys(v).length})}
    const x=SG.list.find(q=>q.id===b.id&&q.status=='ok');if(!x)return J(res,404,{error:'That suggestion is not open for voting.'});const v=SG.votes[x.id]=SG.votes[x.id]||{};if(v[bid])return J(res,409,{error:'You already voted for this one.'});if(x.bid===bid)return J(res,400,{error:'You cannot vote for your own idea.'});if(vlimit())return J(res,429,{error:'Too many votes from your network. Try again later.'});v[bid]=1;x.votes++;saveSugg();return J(res,200,{ok:true,votes:x.votes})}
   if(p=='/api/sugg/mod'&&r.method=='POST'){if(!owner){audit('sugg-mod-denied',{ip});return J(res,403,{error:'Only the developer can moderate suggestions.'})}const x=SG.list.find(q=>q.id===b.id);if(!x)return J(res,404,{error:'Not found'});
    if(b.action=='approve')x.status='ok';else if(b.action=='reject')x.status='rejected';else if(b.action=='delete'){SG.list=SG.list.filter(q=>q!==x);if(SG.winner===x.id)SG.winner=null}else if(b.action=='winner'){if(x.status!='ok')return J(res,400,{error:'Approve it first.'});SG.winner=SG.winner===x.id?null:x.id}else return J(res,400,{error:'Unknown action'});saveSugg();audit('sugg-mod',{id:x.id,a:b.action});return J(res,200,{ok:true})}
   return J(res,404,{error:'Not found'})}
  /* ---- admin: permanent developer sessions only; checked server-side on every call ---- */
  if(p.startsWith('/api/admin/')){const owner=S&&(S.role=='perm'||S.role=='own15'),rev=S&&S.role=='revoke';
   if(p=='/api/admin/end-all'&&r.method=='POST'&&(owner||rev)){const n=endAllDev(S.role);return J(res,200,{ok:true,ended:n})}
   if(p=='/api/admin/end-access'&&r.method=='POST'&&(owner||rev)){const k=Object.keys(db.sessions).find(x=>x.startsWith(String(b.id||''))&&String(b.id||'').length>=8);if(!k||!endDevSession(k,S.role))return J(res,404,{error:'No active developer session with that id.'});save();return J(res,200,{ok:true})}
   if(!owner&&!(rev&&p=='/api/admin/sessions')){audit('admin-denied',{ip,path:p});return J(res,403,{error:'Owner authentication required.'})}
   if(p=='/api/admin/sessions'&&r.method=='GET'){const n=now();return J(res,200,{serverNow:n,owner:S.role!='revoke',sessions:Object.entries(db.sessions).filter(([,s])=>DEV_ROLES.includes(s.role)&&s.expiresAt>n&&!s.revoked).map(([k,s])=>({id:k.slice(0,16),role:s.role,label:s.label,createdAt:s.createdAt,expiresAt:s.expiresAt,remainingMs:s.expiresAt-n})),grants:Object.entries(db.grants).filter(([,g])=>!g.redeemed&&!g.revoked).map(([k,g])=>({id:k.slice(0,16),label:g.label,minutes:g.ms/60000,createdAt:g.createdAt}))})}
   if(p=='/api/admin/grant'&&r.method=='POST'){const min=Math.max(1,Math.min(240,+b.minutes||15)),key='DCL-'+crypto.randomBytes(9).toString('base64url');db.grants[sha(key)]={ms:min*60000,label:String(b.label||'limited').slice(0,40),createdAt:now(),redeemed:false};save();audit('grant-created',{minutes:min,label:b.label||''});return J(res,200,{key,minutes:min,note:'Shown once. Single use; the clock starts when it is redeemed.'})}
   const find=id=>Object.keys(db.sessions).find(k=>k.startsWith(String(id||''))&&String(id||'').length>=8),findG=id=>Object.keys(db.grants).find(k=>k.startsWith(String(id||''))&&String(id||'').length>=8);
   if(p=='/api/admin/extend'&&r.method=='POST'){const k=find(b.id),min=+b.minutes;if(!k||!(min>0)||min>240)return J(res,400,{error:'Invalid session or minutes (1-240).'});const s=db.sessions[k];if(s.role=='perm'||s.expiresAt<=now())return J(res,400,{error:'Session is not active.'});s.expiresAt+=min*60000;save();audit('extended',{id:k.slice(0,8),minutes:min});return J(res,200,{ok:true,expiresAt:s.expiresAt})}
   if(p=='/api/admin/revoke'&&r.method=='POST'){const g=findG(b.id);if(!g)return J(res,404,{error:'No such unredeemed grant.'});db.grants[g].revoked=true;save();audit('grant-revoked',{id:g.slice(0,8)});return J(res,200,{ok:true})}
   if(p=='/api/admin/end'&&r.method=='POST'){const k=find(b.id);if(!k||db.sessions[k].role=='perm')return J(res,404,{error:'No such temporary session.'});db.sessions[k].revoked=true;save();audit('session-ended',{id:k.slice(0,8)});return J(res,200,{ok:true})}
   if(p=='/api/admin/log'&&r.method=='GET'){let t='';try{t=fs.readFileSync(LOG,'utf8')}catch{}return J(res,200,{log:t.trim().split('\n').slice(-200).filter(Boolean).map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(Boolean)})}
  }
  return J(res,404,{error:'Not found'})}
 /* static files */
 let f=p=='/'?'/index.html':p;f=path.normalize(f).replace(/^(\.\.[/\\])+/,'');const full=path.join(__dirname,'public',f);if(!full.startsWith(path.join(__dirname,'public')))return J(res,403,{error:'Forbidden'});
 const ext0=path.extname(full).toLowerCase();
 /* videos are streamed in pieces (phones, especially iPhones, need byte-range requests to play video) */
 if(ext0=='.mp4'){return fs.stat(full,(e,st)=>{if(e||!st.isFile()){res.writeHead(404);return res.end('Not found')}const N=st.size,H={'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'public, max-age=86400'};const m=/^bytes=(\d*)-(\d*)$/.exec(String(r.headers.range||''));
  if(m){let a=m[1]===''?Math.max(0,N-(+m[2]||0)):+m[1],z=m[1]===''?N-1:(m[2]===''?N-1:Math.min(N-1,+m[2]));if(!(a<=z&&a<N)){res.writeHead(416,{'Content-Range':'bytes */'+N});return res.end()}res.writeHead(206,Object.assign(H,{'Content-Range':`bytes ${a}-${z}/${N}`,'Content-Length':z-a+1}));if(r.method=='HEAD')return res.end();return fs.createReadStream(full,{start:a,end:z}).pipe(res)}
  res.writeHead(200,Object.assign(H,{'Content-Length':N}));if(r.method=='HEAD')return res.end();fs.createReadStream(full).pipe(res)})}
 fs.readFile(full,(e,d)=>{if(e){res.writeHead(404);return res.end('Not found')}const ext=path.extname(full).toLowerCase(),CT={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.jpeg':'image/jpeg','.txt':'text/plain; charset=utf-8'};const h={'Content-Type':CT[ext]||'application/octet-stream'};if(ext=='.html'||f=='/sw.js'||ext=='.webmanifest')h['Cache-Control']='no-cache';if(f=='/sw.js')h['Service-Worker-Allowed']='/';
  /* squeezed once and remembered: the big world files download about three times faster. unchanged files answer "304, you already have it" */
  const tag='"'+crypto.createHash('sha1').update(d).digest('base64').slice(0,18)+'"';h.ETag=tag;if(f.startsWith('/assets/')||f.startsWith('\\assets'))h['Cache-Control']='public, max-age=600';if(r.headers['if-none-match']===tag){delete h['Content-Type'];res.writeHead(304,h);return res.end()}
  const zip=/^\.(html|js|json|webmanifest|svg|txt|bin|hdr|gltf|glb|css)$/.test(ext)&&d.length>1400&&/\bgzip\b/.test(String(r.headers['accept-encoding']||''));if(!zip){res.writeHead(200,h);return res.end(r.method=='HEAD'?undefined:d)}
  h['Content-Encoding']='gzip';h.Vary='Accept-Encoding';const send=z=>{h['Content-Length']=z.length;res.writeHead(200,h);res.end(r.method=='HEAD'?undefined:z)},c=GZ.get(full);if(c&&c.tag===tag)return send(c.z);zlib.gzip(d,{level:6},(er,z)=>{if(er){delete h['Content-Encoding'];res.writeHead(200,h);return res.end(d)}GZ.set(full,{tag,z});send(z)})})});
/* Class Mode multiplayer (WebSockets on /class, same origin so dev sessions are recognised) */
let CLS=null;try{CLS=require('./class.js').createAPI({page:path.join(__dirname,'public','index.html'),getRole:r=>{const s=session(r);return s?s.role:'none'},sessKey:sessKeyOf,endSession:k=>{const ok=endDevSession(k,'class-revoke');save();return ok},endAll:()=>endAllDev('class-revoke'),log:audit,hostGrace:+process.env.DC_HOST_GRACE_MS||20000,dropAfter:+process.env.DC_DROP_MS||45000})}catch(e){console.error('Class Mode disabled:',e.message)}
let ADVW=null;try{ADVW=require('./advworld.js').createAdvWorld({log:audit,data:DATA})}catch(e){console.error('Adventure online disabled:',e.message)}
server.on('upgrade',(req,sock)=>{if(ADVW&&ADVW.upgrade(req,sock))return;if(!CLS||!CLS.upgrade(req,sock))sock.destroy()});
server.listen(PORT,()=>console.log('Developer Clash server on :'+PORT));
