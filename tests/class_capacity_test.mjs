const U=(process.env.CLASS_WS||'ws://127.0.0.1:8080/class');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function client(){return new Promise(res=>{const ws=new WebSocket(U);const c={ws,msgs:[],st:null,errs:[]};ws.onmessage=e=>{const m=JSON.parse(e.data);c.msgs.push(m);if(m.t=='state')c.st=m;if(m.t=='error')c.errs.push(m.msg);if(m.t=='joined')c.me=m};ws.onopen=()=>res(c);c.send=o=>ws.send(JSON.stringify(o))})}
const host=await client();host.send({t:'host',name:'Host',fighter:{id:'samuel'}});await sleep(300);const code=host.me.code;
const cs=[];for(let i=0;i<29;i++){const c=await client();c.send({t:'join',code,name:'P'+i,fighter:i%5==0?{custom:{name:'Bloom<script>',el:'flowers',moves:[{st:'beam',n:'Petal<b>Beam'},{st:'barrage',n:'X'}],ult:{st:'storm',n:'Spring'}}}:{id:['kuroga','vexa','taro','nyx'][i%4]}});cs.push(c)}
await sleep(1500);console.log('players after 30 joins:',host.st.players.length);
const extra=await client();extra.send({t:'join',code,name:'P30',fighter:{id:'taro'}});await sleep(400);console.log('31st player rejected:',extra.errs[0]);
const cust=host.st.players.find(p=>p.name=='P0');console.log('custom fighter sanitized:',JSON.stringify(cust.fighter.custom.name),cust.fighter.custom.moves.map(m=>m.n).join('|'),'dn=',cust.dn);
const rogue=await client();rogue.send({t:'join',code,name:'Rogue'});await sleep(200);
// non-host tries host action
cs[1].send({t:'start'});await sleep(200);console.log('non-host start blocked:',cs[1].errs.slice(-1)[0]);
host.send({t:'settings',mode:'turn',set:{timer:15,bal:true,ff:false,chal:true,pool:'both'}});await sleep(200);host.send({t:'start'});await sleep(500);
const b=host.st.battles[0];console.log('turn battle members:',b.members.length,'| active:',host.st.players.find(p=>p.id==b.active).name);
const all=[host,...cs];const act=all.find(c=>c.me&&c.me.you==b.active),non=all.find(c=>c.me&&c.me.you!=b.active&&b.members.includes(c.me.you));
non.send({t:'act',target:b.active,kind:'atk',dmg:999999});await sleep(200);console.log('acting out of turn blocked:',non.errs.slice(-1)[0]);
const tgt=b.members.find(x=>x!=b.active);const before=host.st.players.find(p=>p.id==tgt).hp;
act.send({t:'act',target:tgt,kind:'atk',dmg:999999,hp:0});await sleep(300);const after=host.st.players.find(p=>p.id==tgt).hp;console.log('forged damage ignored: target hp',before,'->',after,'(server-calculated)');
// samuel dev move without key
host.send({t:'settings',mode:'duel',set:{timer:0,bal:true,ff:false,chal:true,pool:'both'}});host.send({t:'end'});await sleep(300);
host.send({t:'assign',a:host.me.you,b:cs[0].me.you});await sleep(300);const db=host.st.battles[0];const first=all.find(c=>c.me.you==db.active);
if(first===host){host.send({t:'act',target:cs[0].me.you,kind:'sp',move:4});await sleep(300);console.log('Samuel Red Ball without dev key blocked:',host.errs.slice(-1)[0])}else{console.log('(host not first; checking validate on server instead)')}
// timer skip in duel? set timer 15 handled earlier; test turn timer skip quickly
host.send({t:'end'});host.send({t:'settings',mode:'turn',set:{timer:15,bal:true,ff:false,chal:true,pool:'both'}});host.send({t:'start'});await sleep(500);const a0=host.st.battles[0].active;await sleep(16000);console.log('turn timer skipped inactive player:',a0!==host.st.battles[0].active,host.msgs.some(m=>m.t=='event'&&m.ev.kind=='skip'));
for(const c of [...all,extra,rogue])c.ws.close();process.exit(0)
