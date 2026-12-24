// Adventure online exploring test: node tests/adv_online_test.mjs  (server on ADV_WS or ws://localhost:8080/adv)
const URL_=process.env.ADV_WS||'ws://localhost:8080/adv';let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+m)};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function client(name,planet,party){return new Promise(res=>{const w=new WebSocket(URL_);const c={w,msgs:[],id:null};w.onmessage=e=>{const m=JSON.parse(e.data);c.msgs.push(m);if(m.t==='welcome')c.id=m.id};w.onopen=()=>{w.send(JSON.stringify({t:'hello',name,planet,party,hero:{skin:'#e8c4a0',top:'#3a5fd0',hair:'spiky',power:'fire',body:1,ht:1,evil:'<script>'},x:5,y:0,z:5}));setTimeout(()=>res(c),300)}})}
const A=await client('Alice','earth','');const B=await client('Bob<b>','earth','');const C=await client('Cleo','cryon','');const D=await client('Dan','earth','ABC123');
await sleep(300);
ok(A.id&&B.id&&C.id,'all clients welcomed');
ok(A.msgs.some(m=>m.t==='join'&&m.name==='Bobb'),'Alice sees Bob join (name cleaned: '+(A.msgs.find(m=>m.t==='join')||{}).name+')');
ok(!A.msgs.some(m=>m.t==='join'&&m.name==='Cleo'),'Alice does not see a player on another planet');
ok(!A.msgs.some(m=>m.t==='join'&&m.name==='Dan'),'private party is separate from public');
const bj=A.msgs.find(m=>m.t==='join');ok(bj&&!('evil' in bj.hero),'hero fields sanitised');
B.w.send(JSON.stringify({t:'pos',x:12.5,y:3,z:-7,ry:1,fly:1,sp:1}));await sleep(300);
ok(A.msgs.some(m=>m.t==='pos'&&m.id===B.id&&m.x===12.5&&m.fly===1),'position relayed');
B.w.send(JSON.stringify({t:'pos',x:99999,y:5,z:0}));await sleep(250);ok(A.msgs.filter(m=>m.t==='pos'&&m.id===B.id).pop().x===400,'out-of-range position clamped');
B.w.send(JSON.stringify({t:'pos',x:1,y:0,z:1,ry:0,sp:1,hv:'friesian',hk:'cryon',cr:1}));await sleep(250);{const m=A.msgs.filter(m=>m.t==='pos'&&m.id===B.id).pop();ok(m.hv==='friesian'&&m.hk==='cryon'&&m.cr===1,'horse, saddle and crow relayed')}
B.w.send(JSON.stringify({t:'pos',x:1,y:0,z:1,hv:'<img src=x>',hk:{a:1}}));await sleep(250);{const m=A.msgs.filter(m=>m.t==='pos'&&m.id===B.id).pop();ok(m.hv===''&&m.hk==='','bad horse names are dropped')}
B.w.send(JSON.stringify({t:'emote',e:3}));await sleep(250);ok(A.msgs.some(m=>m.t==='emote'&&m.id===B.id&&m.e===3),'emote relayed');
for(let i=0;i<60;i++)B.w.send(JSON.stringify({t:'pos',x:i,y:0,z:0}));await sleep(400);const cnt=A.msgs.filter(m=>m.t==='pos'&&m.id===B.id).length;ok(cnt<=26,'flood rate-limited ('+cnt+' relayed)');
C.w.send(JSON.stringify({t:'planet',planet:'earth'}));await sleep(300);ok(A.msgs.some(m=>m.t==='join'&&m.id===C.id),'planet change joins the new planet');
ok(C.msgs.some(m=>m.t==='welcome'&&m.planet==='earth'&&m.players.length>=2),'newcomer gets the list of players');
B.w.close();await sleep(400);ok(A.msgs.some(m=>m.t==='leave'&&m.id===B.id),'leave broadcast on disconnect');
const many=[];for(let i=0;i<42;i++)many.push(await client('P'+i,'umbra',''));await sleep(400);ok(many.slice(40).every(c=>c.id)&&many.filter(c=>c.msgs[0]&&c.msgs[0].players&&c.msgs[0].players.length>=39).length>=1,'full public shard splits (42 players on one planet all connected)');
for(const c of [A,C,D,...many])c.w.close();await sleep(200);
console.log(fail?`FAILED ${fail}`:`ALL PASSED ${pass} / ${pass}`);process.exit(fail?1:0);
