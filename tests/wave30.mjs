import fs from 'node:fs';import http from 'node:http';import {spawn} from 'node:child_process';
let pass=0,fail=0;const ok=(n,c)=>{if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n)}};
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const pkg=JSON.parse(read('package.json')),srv=read('src/server.js'),main=read('electron/main.js'),nsi=read('electron/installer.nsi'),html=read('public/index.html');
ok('version rc25 pkg+server+nsi+visible',pkg.version==='1.0.0-rc.37'&&srv.includes('1.0.0-rc.37')&&nsi.includes('1.0.0-rc.37')&&html.includes('NIKA HUB v1.0.0-rc.37'));
ok('single instance focuses existing',main.includes('requestSingleInstanceLock')&&main.includes("second-instance',()=>{openConsole();}"));
ok('shell follows dynamic URL + friendly fallback dialog',main.includes('let URL=')&&main.includes('info.fallback')&&main.includes('already in use')&&main.includes('could not start'));
ok('no unhandled listen crash path',srv.includes('listenResilient')&&srv.includes('hub-endpoint.json')&&!srv.includes("server.listen(port,'127.0.0.1'"));
ok('installer force-closes tray Hub repeatedly',nsi.includes('taskkill.exe" /F /IM')&&nsi.includes('$1 < 30')&&nsi.includes('Call CloseRunningHub'));
// --- live port-occupied scenarios ---
const {listenResilient,probeHub}=await import('../src/port.js').then(m=>m.default||m).catch(()=>null)||{};
const portlib=(await import('node:module')).createRequire(import.meta.url)('../src/port.js');
async function occupy(handler){const s=http.createServer(handler);await new Promise(r=>s.listen(0,'127.0.0.1',r));return s;}
// 1) old Hub holds preferred port
const old=await occupy((req,res)=>{res.writeHead(200,{'Content-Type':'application/json'});
 res.end(JSON.stringify({app:'NIKA AI HUB',version:'1.0.0-rc.24',port:old.address().port}));});
const pref=old.address().port;
const probe=await portlib.probeHub(pref);
ok('probe identifies old Hub + version',probe.isHub&&probe.version==='1.0.0-rc.24');
const s1=http.createServer((q,r)=>r.end('new'));
const info1=await portlib.listenResilient(s1,pref);
ok('occupied by old Hub -> fallback free port, no crash',info1.fallback&&info1.port!==pref&&info1.existingHub.isHub);
ok('fallback server actually serves',await (await fetch(`http://127.0.0.1:${info1.port}/`)).text()==='new');
s1.close();old.close();
// 2) other program holds preferred port
const other=await occupy((q,r)=>r.end('other'));
const s2=http.createServer((q,r)=>r.end('new2'));
const info2=await portlib.listenResilient(s2,other.address().port);
ok('occupied by other program -> fallback, existingHub not Hub',info2.fallback&&!info2.existingHub.isHub);
s2.close();other.close();
// 3) full server start with preferred occupied: publishes endpoint
const blocker=await occupy((q,r)=>{res404(r)});function res404(r){r.writeHead(404);r.end();}
const bp=blocker.address().port,data='/tmp/nika-rc25-wave30';
fs.rmSync(data,{recursive:true,force:true});
const child=spawn(process.execPath,['-e',
 `process.env.NIKA_DATA=${JSON.stringify(data)};const s=require(${JSON.stringify(new URL('../src/server.js',import.meta.url).pathname)});`+
 `s.start(${bp}).then(async i=>{console.log('INFO',JSON.stringify(i));`+
 `const h=await (await fetch(i.url+'/healthz')).json();console.log('HEALTH',JSON.stringify(h));process.exit(0)}).catch(e=>{console.log('ERR',e.message);process.exit(1)})`],
 {stdio:['ignore','pipe','pipe']});
let out='';child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>out+=d);
const code=await new Promise(r=>child.on('close',r));
ok('full Hub start survives occupied preferred port',code===0&&out.includes('"fallback":true'));
const ep=JSON.parse(fs.readFileSync(data+'/hub-endpoint.json','utf8'));
ok('endpoint published dynamic port + fallback flag',ep.port!==bp&&ep.fallback===true&&ep.preferred_port===bp&&ep.url.endsWith(':'+ep.port));
ok('healthz reports rc25 + real port',out.includes('"version":"1.0.0-rc.37"'));
blocker.close();
console.log(`wave30 ${pass} PASS ${fail} FAIL`);process.exit(fail?1:0);
