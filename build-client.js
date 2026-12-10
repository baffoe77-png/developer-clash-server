#!/usr/bin/env node
/* Builds the server-mode client:  node build-client.js [apiBase]
   - apiBase '' (default) = same origin as this server (recommended: the server serves the game).
   - Removes the legacy client-side key hashes so nothing key-related ships in the page. */
const fs=require('fs'),path=require('path');const api=process.argv[2]===undefined?'':process.argv[2];
let s=fs.readFileSync(path.join(__dirname,'curse-clash.html'),'utf8');
s=s.replace("const DC_API=null;","const DC_API="+JSON.stringify(api)+";").replace(/const PERM_H='[0-9a-f]{64}',LIM_H='[0-9a-f]{64}';/,"const PERM_H='',LIM_H='';").replace(/const OWN_H='[0-9a-f]{64}',REV_H='[0-9a-f]{64}';/,"const OWN_H='',REV_H='';");
if(/[0-9a-f]{64}/.test(s.match(/const PERM_H=[^;]*;/)[0])||/[0-9a-f]{64}/.test((s.match(/const OWN_H=[^;]*;/)||[''])[0]))throw new Error('legacy hashes still present');
fs.mkdirSync(path.join(__dirname,'public'),{recursive:true});fs.writeFileSync(path.join(__dirname,'public','index.html'),s);console.log('Wrote public/index.html (server mode, apiBase='+JSON.stringify(api)+')');
