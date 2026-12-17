// Doku's Plague Doctor moves work in online Class Mode (server knows them, transform-only, curse makes the target cough)
const U=(process.env.CLASS_WS||'ws://127.0.0.1:8080/class');const sleep=ms=>new Promise(r=>setTimeout(r,ms));let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+m)};
function client(){return new Promise(res=>{const ws=new WebSocket(U);const c={ws,msgs:[],st:null,errs:[]};ws.onmessage=e=>{const m=JSON.parse(e.data);c.msgs.push(m);if(m.t=='state')c.st=m;if(m.t=='error')c.errs.push(m.msg);if(m.t=='joined')c.me=m};ws.onopen=()=>res(c);c.send=o=>ws.send(JSON.stringify(o))})}
const A=await client();A.send({t:'host',name:'DokuFan',fighter:{id:'doku'}});await sleep(300);const code=A.me.code;const B=await client();B.send({t:'join',code,name:'Foe',fighter:{id:'kuroga'}});await sleep(500);
A.send({t:'settings',mode:'duel',set:{timer:0,bal:true,ff:false,chal:true,pool:'both'}});await sleep(200);A.send({t:'assign',a:A.me.you,b:B.me.you});await sleep(3600);
const turn=async(c,o)=>{for(let i=0;i<40;i++){const b=A.st.battles[0];if(b&&b.active==c.me.you)break;const other=c===A?B:A;other.send({t:'act',target:c.me.you,kind:'blk'});await sleep(150)}c.send(o);await sleep(300)};
const T=B.me.you;
await turn(A,{t:'act',target:T,kind:'sp',move:7});ok(A.errs.slice(-1)[0]&&/transformed/i.test(A.errs.slice(-1)[0]),"Doctor's Curse refused before transforming: "+A.errs.slice(-1)[0]);
A.send({t:'act',target:T,kind:'xf'});await sleep(300);ok(A.st.players.find(p=>p.id==A.me.you).xf===1,'Doku transforms');
// charge energy
for(let i=0;i<3;i++){await turn(A,{t:'act',target:T,kind:'ch'})}
const hp0=A.st.players.find(p=>p.id==T).hp;await turn(A,{t:'act',target:T,kind:'sp',move:7});const ev=A.msgs.filter(m=>m.t=='event'&&m.ev.a==A.me.you).pop();ok(ev&&ev.ev.notes.some(n=>/CURSE/.test(n)),"The Doctor's Curse lands: "+(ev&&ev.ev.notes.join(',')));ok(A.st.players.find(p=>p.id==T).hp<hp0,'curse did damage '+hp0+' -> '+A.st.players.find(p=>p.id==T).hp);
// the cursed fighter now coughs on its next attacks
let coughed=false;for(let k=0;k<2;k++){await turn(B,{t:'act',target:A.me.you,kind:'atk'});const e=A.msgs.filter(m=>m.t=='event'&&m.ev.a==T).pop();if(e&&e.ev.notes.some(n=>/COUGH/.test(n)))coughed=true}ok(coughed,'cursed target coughs (turn lost or weaker attack)');
for(let i=0;i<3;i++){await turn(A,{t:'act',target:T,kind:'ch'})}await turn(A,{t:'act',target:T,kind:'sp',move:6});const e2=A.msgs.filter(m=>m.t=='event'&&m.ev.a==A.me.you).pop();ok(e2&&e2.ev.notes.some(n=>/STAFF SLAM/.test(n)),'Plague Staff Slam works online');
console.log(fail?'SOME FAILED':'ALL PASSED',pass,'/',pass+fail);for(const c of [A,B])c.ws.close();process.exit(fail?1:0)
