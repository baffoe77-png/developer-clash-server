# server-side profile isolation test: python3 tprof_srv.py <devkey>
import requests,sys,json
import os
B=os.environ.get('DCB','http://localhost:8144');H={'X-DC':'1','Content-Type':'application/json'}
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
db=json.load(open(os.environ.get('DCDB','/tmp/d/db.json')));chk('passwords stored hashed',all(p['pw'].startswith('scrypt$') and 'apple' not in p['pw'] for p in db['profiles'].values()))
if key:
    r=a.post(B+'/api/redeem',headers=H,data=json.dumps({'key':key}));chk('A redeems dev key',r.ok and r.json().get('role')=='perm')
    chk('A has dev role',a.get(B+'/api/status').json()['role']=='perm')
    # testers: only the permanent developer decides
    chk('B is no tester',b.get(B+'/api/profile/tester').json()=={'tester':False,'admin':False})
    chk('B cannot make himself a tester',b.post(B+'/api/profile/tester',headers=H,data=json.dumps({'id':idb,'on':True})).status_code==403)
    j=a.get(B+'/api/profile/tester').json();chk('the developer sees the list',j['admin'] and any(p['id']==idb and not p['on'] for p in j['list']) and 'pw' not in json.dumps(j))
    chk('the developer lets B in',a.post(B+'/api/profile/tester',headers=H,data=json.dumps({'id':idb,'on':True})).json().get('on') is True)
    chk('B is a tester now, and nothing else',b.get(B+'/api/profile/tester').json()=={'tester':True,'admin':False} and b.get(B+'/api/status').json()['role']=='none')
    chk('strange ids are refused',a.post(B+'/api/profile/tester',headers=H,data=json.dumps({'id':'__proto__','on':True})).status_code==404)
    a.post(B+'/api/profile/tester',headers=H,data=json.dumps({'id':idb,'on':False}));chk('and can be taken out again',b.get(B+'/api/profile/tester').json()['tester'] is False)
    # same browser switches to Bob: dev must not follow
    a.post(B+'/api/profile/login',headers=H,data=json.dumps({'id':idb,'pw':'banana99'}))
    chk('dev access does not transfer to B',a.get(B+'/api/status').json()['role']=='none')
    chk('B cannot use admin',a.get(B+'/api/admin/sessions').status_code==403)
    a.post(B+'/api/profile/login',headers=H,data=json.dumps({'id':ida,'pw':'apple123'}))
    chk('back on A: dev role again',a.get(B+'/api/status').json()['role']=='perm')

# new: rename, change password, delete (and dev access never opens someone else's profile)
chk('A renames itself',a.post(B+'/api/profile/rename',headers=H,data=json.dumps({'name':'Alicia'})).ok)
chk('rename to taken name refused',a.post(B+'/api/profile/rename',headers=H,data=json.dumps({'name':'bob'})).status_code in (409,400))
chk('stranger cannot rename',requests.post(B+'/api/profile/rename',headers=H,data=json.dumps({'name':'X1'})).status_code==401)
chk('password change needs old password',a.post(B+'/api/profile/password',headers=H,data=json.dumps({'old':'wrong','pw':'pear4567'})).status_code==401)
chk('password change works',a.post(B+'/api/profile/password',headers=H,data=json.dumps({'old':'apple123','pw':'pear4567'})).ok)
chk('old password no longer opens A',requests.Session().post(B+'/api/profile/login',headers=H,data=json.dumps({'id':ida,'pw':'apple123'})).status_code==401)
chk('other session on A signed out after password change',c.get(B+'/api/profile/save').status_code==401)
chk('delete with wrong password refused',requests.post(B+'/api/profile/delete',headers=H,data=json.dumps({'id':idb,'pw':'nope'})).status_code==401)
if key:
    d=requests.Session();d.post(B+'/api/redeem',headers=H,data=json.dumps({'key':key}))
    chk('dev key cannot open B without its password',d.post(B+'/api/profile/login',headers=H,data=json.dumps({'id':idb,'pw':''})).status_code in (400,401))
    chk('dev key cannot read B',d.get(B+'/api/profile/save').status_code==401)
chk('delete B with its password',requests.post(B+'/api/profile/delete',headers=H,data=json.dumps({'id':idb,'pw':'banana99'})).ok)
chk('B gone from list',idb not in json.dumps(requests.get(B+'/api/profile/list').json()))
chk('B session no longer works',b.get(B+'/api/profile/save').status_code==401)
requests.post(B+'/api/profile/delete',headers=H,data=json.dumps({'id':ida,'pw':'pear4567'}))
print(f'{ok}/{n} passed')
