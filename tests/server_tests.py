import requests,subprocess,os,re,time,json,shutil
D=__import__('os').path.dirname(__import__('os').path.dirname(__import__('os').path.abspath(__file__)));B='http://127.0.0.1:8098';H={'X-DC':'1'}
out=subprocess.check_output(['node',D+'/server.js','init'],text=True)
K=re.search(r'DC-[A-Za-z0-9_-]+',out).group(0);HASH=re.search(r'DC_PERM_HASH=(\S+)',out).group(1)
shutil.rmtree('/tmp/dcdata2',ignore_errors=True)
env=dict(os.environ,DC_PERM_HASH=HASH,DC_DATA_DIR='/tmp/dcdata2',PORT='8098')
srv=subprocess.Popen(['node',D+'/server.js'],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
def S():
    s=requests.Session();s.headers.update(H);return s
res=[]
def ok(n,c):res.append(c);print(('PASS ' if c else 'FAIL ')+n)
try:
    perm=S();r=perm.post(B+'/api/redeem',json={'key':K});ok('permanent key logs in (role perm)',r.json().get('role')=='perm')
    ok('session cookie is HttpOnly + SameSite=Strict',all(x in r.headers['Set-Cookie'] for x in ['HttpOnly','SameSite=Strict']))
    ok('status shows perm',perm.get(B+'/api/status').json()['role']=='perm')
    g=perm.post(B+'/api/admin/grant',json={'minutes':15,'label':'tester'}).json();LK=g['key'];ok('admin can create limited key',LK.startswith('DCL-'))
    lim=S();r=lim.post(B+'/api/redeem',json={'key':LK}).json();ok('limited key redeems: role limited, ~15 min',r['role']=='limited' and 890000<r['remainingMs']<=900000)
    rem1=lim.get(B+'/api/status').json()['remainingMs'];time.sleep(2);rem2=lim.get(B+'/api/status').json()['remainingMs'];ok('countdown continues on server (%d -> %d)'%(rem1,rem2),rem2<rem1)
    other=S();r=other.post(B+'/api/redeem',json={'key':LK});ok('same limited key cannot be redeemed again (reset attempt)',r.status_code==403)
    ok('re-entering the key did NOT reset original session',lim.get(B+'/api/status').json()['remainingMs']<rem2)
    ok('limited user denied admin sessions',lim.get(B+'/api/admin/sessions').status_code==403)
    ok('limited user cannot create grants',lim.post(B+'/api/admin/grant',json={'minutes':5}).status_code==403)
    ok('limited user cannot extend',lim.post(B+'/api/admin/extend',json={'id':'x'*10,'minutes':5}).status_code==403)
    sl=perm.get(B+'/api/admin/sessions').json();ok('admin lists the limited session',any(s['role']=='limited' for s in sl['sessions']))
    sid=[s for s in sl['sessions'] if s['role']=='limited'][0]['id']
    r=perm.post(B+'/api/admin/extend',json={'id':sid,'minutes':10});ok('admin extends by 10 min',r.status_code==200)
    ok('limited session now ~25 min',lim.get(B+'/api/status').json()['remainingMs']>1400000)
    r=perm.post(B+'/api/admin/end',json={'id':sid});ok('admin ends session',r.status_code==200)
    ok('ended session is no longer authorized',lim.get(B+'/api/status').json()['role']=='none')
    g2=perm.post(B+'/api/admin/grant',json={'minutes':15}).json();gl=perm.get(B+'/api/admin/sessions').json()['grants'];ok('unredeemed grant listed',len(gl)==1)
    perm.post(B+'/api/admin/revoke',json={'id':gl[0]['id']});r=S().post(B+'/api/redeem',json={'key':g2['key']});ok('revoked grant cannot be redeemed',r.status_code==403)
    # free reward
    d=S();ok('free reward refused before 3 matches',d.post(B+'/api/free',json={}).status_code==403)
    for i in range(3):d.post(B+'/api/match',json={})
    r=d.post(B+'/api/free',json={}).json();ok('free reward granted after 3 matches: 60s',r.get('role')=='free' and 55000<r['remainingMs']<=60000)
    ok('free reward is one-time per device',d.post(B+'/api/free',json={}).status_code==403)
    ok('free user denied admin',d.get(B+'/api/admin/sessions').status_code==403)
    # audit
    log=perm.get(B+'/api/admin/log').json()['log'];ev={x['ev'] for x in log};ok('audit log records grants/extend/end/revoke: %s'%sorted(ev),{'grant-created','extended','session-ended','grant-revoked','limited-redeemed','free-claimed'}<=ev)
    # keys not stored in plaintext
    db=open('/tmp/dcdata2/db.json').read();ok('plaintext keys not in database file',K not in db and LK not in db)
    # expiry enforced server-side: tamper db expiry
    # ---- suggestions box ----
    u1=S();u2=S()
    r=u1.post(B+'/api/sugg/submit',json={'title':'Volcano arena','desc':'A lava stage that erupts every few turns.','bid':'bidA'});ok('suggestion submitted (pending)',r.status_code==200 and r.json()['item']['status']=='pending')
    sid=r.json()['item']['id']
    ok('pending idea hidden from others',all(x['id']!=sid for x in u2.get(B+'/api/sugg?bid=bidB').json()['list']))
    ok('duplicate title refused',u2.post(B+'/api/sugg/submit',json={'title':'volcano  ARENA!','desc':'same idea again here','bid':'bidB'}).status_code==409)
    ok('rude suggestion refused',u2.post(B+'/api/sugg/submit',json={'title':'shit idea','desc':'this is a bad one ok','bid':'bidB'}).status_code==400)
    ok('non-developer cannot approve',u2.post(B+'/api/sugg/mod',json={'id':sid,'action':'approve'}).status_code==403)
    ok('developer approves',perm.post(B+'/api/sugg/mod',json={'id':sid,'action':'approve'}).status_code==200)
    r=u2.post(B+'/api/sugg/vote',json={'id':sid,'bid':'bidB'});r2=u2.post(B+'/api/sugg/vote',json={'id':sid,'bid':'bidB'});r3=u2.post(B+'/api/sugg/vote',json={'id':sid,'bid':'bidC'})
    ok('vote counted once per browser, classmates on same network can vote (%s %s %s)'%(r.status_code,r2.status_code,r3.status_code),r.status_code==200 and r2.status_code==409 and r3.status_code==200)
    e1=u1.post(B+'/api/sugg/vote',json={'edition':'basketball','bid':'bidA'}).status_code;e2=u1.post(B+'/api/sugg/vote',json={'edition':'basketball','bid':'bidA'}).status_code
    ok('edition vote once',e1==200 and e2==409)
    perm.post(B+'/api/sugg/mod',json={'id':sid,'action':'winner'});g=u2.get(B+'/api/sugg?bid=bidB').json()
    ok('winner announced + votes visible',g['winner']==sid and g['list'][0]['votes']==2 and g['editions']['basketball']['votes']==1)
    sp=S();codes=[sp.post(B+'/api/sugg/submit',json={'title':'Idea number %d'%i,'desc':'some description text','bid':'bidS'}).status_code for i in range(4)]
    ok('spam limit 3 per hour: %s'%codes,codes==[200,200,200,429])
    perm.post(B+'/api/logout',json={});ok('logout clears permanent session',perm.get(B+'/api/status').json()['role']=='none')
    # rate limit last
    r=S();c=[r.post(B+'/api/redeem',json={'key':'bad%d'%i}).status_code for i in range(6)];ok('rate limit after 5 wrong keys: %s'%c,c[-1]==429)
finally:
    srv.terminate()
print('ALL PASSED' if all(res) else 'SOME FAILED',sum(res),'/',len(res))
