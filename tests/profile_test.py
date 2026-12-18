# server-side profile isolation test: python3 tprof_srv.py <devkey>
import requests,sys,json
B='http://localhost:8144';H={'X-DC':'1','Content-Type':'application/json'}
key=sys.argv[1] if len(sys.argv)>1 else ''
ok=0;n=0
def chk(name,c):
    global ok,n;n+=1;ok+=bool(c);print(('PASS' if c else 'FAIL'),name)
a=requests.Session();b=requests.Session();c=requests.Session()
r=a.post(B+'/api/profile/create',headers=H,data=json.dumps({'name':'Alice','pw':'apple123'}));chk('create A',r.ok);ida=r.json()['id']
r=b.post(B+'/api/profile/create',headers=H,data=json.dumps({'name':'Bob','pw':'banana99'}));chk('create B',r.ok);idb=r.json()['id']
chk('duplicate name refused',b.post(B+'/api/profile/create',headers=H,data=json.dumps({'name':'alice','pw':'zzzz1'})).status_code==409)
chk('A saves',a.post(B+'/api/profile/save',headers=H,data=json.dumps({'data':{'dc':{'coins':111}}})).ok)
chk('B saves',b.post(B+'/api/profile/save',headers=H,data=json.dumps({'data':{'dc':{'coins':222}}})).ok)
chk('A reads own',a.get(B+'/api/profile/save').json()['data']['dc']['coins']==111)
chk('B reads own (not A)',b.get(B+'/api/profile/save').json()['data']['dc']['coins']==222)
chk('stranger cannot read',c.get(B+'/api/profile/save').status_code==401)
chk('stranger cannot write',c.post(B+'/api/profile/save',headers=H,data=json.dumps({'data':{'dc':{}}})).status_code==401)
chk('wrong password refused',c.post(B+'/api/profile/login',headers=H,data=json.dumps({'id':ida,'pw':'nope'})).status_code==401)
chk('right password works',c.post(B+'/api/profile/login',headers=H,data=json.dumps({'id':ida,'pw':'apple123'})).ok)
chk('then reads A only',c.get(B+'/api/profile/save').json()['data']['dc']['coins']==111)
lst=requests.get(B+'/api/profile/list').json()
chk('list has no password hashes','pw' not in json.dumps(lst) and 'scrypt' not in json.dumps(lst))
db=json.load(open('/tmp/d/db.json'));chk('passwords stored hashed',all(p['pw'].startswith('scrypt$') and 'apple' not in p['pw'] for p in db['profiles'].values()))
if key:
    r=a.post(B+'/api/redeem',headers=H,data=json.dumps({'key':key}));chk('A redeems dev key',r.ok and r.json().get('role')=='perm')
    chk('A has dev role',a.get(B+'/api/status').json()['role']=='perm')
    # same browser switches to Bob: dev must not follow
    a.post(B+'/api/profile/login',headers=H,data=json.dumps({'id':idb,'pw':'banana99'}))
    chk('dev access does not transfer to B',a.get(B+'/api/status').json()['role']=='none')
    chk('B cannot use admin',a.get(B+'/api/admin/sessions').status_code==403)
    a.post(B+'/api/profile/login',headers=H,data=json.dumps({'id':ida,'pw':'apple123'}))
    chk('back on A: dev role again',a.get(B+'/api/status').json()['role']=='perm')
print(f'{ok}/{n} passed')
