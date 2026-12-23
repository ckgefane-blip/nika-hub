import './console-auth.mjs';
import fs from 'node:fs';import {spawn} from 'node:child_process';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const html=fs.readFileSync('public/index.html','utf8');
ok('page7 reference sections',['Local clients','Detection proposals','Detected apps','Review proposed configuration','Changes to apply','Token scope and limits','Setup steps','All known clients'].every(s=>html.includes(s)));
ok('page7 tabs + diff',['Connection','Scope & budget','Configuration','Repair history','Current (before)','Proposed (after)','Gateway URL','Model alias','API token'].every(s=>html.includes(s)));
ok('JAEL AI #1 logo + token wording',html.includes("Generate / rotate JAEL AI API key")&&html.includes('jael-ai-logo-'));
ok('detected never connected copy',html.includes('Detected is never Connected initially')&&html.includes('Nothing written while'));
ok('get api key any provider',html.includes('Get API key — any provider')&&html.includes('Choose any provider'));
const dir='/tmp/nika-wave37-data',home='/tmp/nika-wave37-home';
fs.rmSync(dir,{recursive:true,force:true});fs.rmSync(home,{recursive:true,force:true});
fs.mkdirSync(home+'/.claude',{recursive:true});
fs.writeFileSync(home+'/.claude/settings.json','{}');
const port=18439,base='http://127.0.0.1:'+port;
const srv=spawn('node',['src/server.js'],{env:{...process.env,NIKA_DATA:dir,NIKA_CLIENT_HOME:home,PORT:String(port),PATH:'/usr/bin:/bin'},stdio:'ignore'});
try{for(let i=0;i<60;i++){try{const r=await fetch(base+'/api/clients/auto');if(r.ok)break}catch(e){}await new Promise(r=>setTimeout(r,250))}
 const d=await fetch(base+'/api/clients/auto').then(r=>r.json());
 ok('15 clients JAEL first',d.clients.length===15&&d.clients[0].id==='jael-ai'&&d.clients[0].name==='JAEL AI');
 ok('JAEL not detected truthful',d.clients[0].status==='not_installed');
 const cc=d.clients.find(c=>c.id==='claude-code');
 ok('Claude Code detected not connected',cc.status==='detected'&&cc.detection_evidence.length>0);
 ok('endpoint + diff facts',d.endpoint===base+'/v1'&&cc.proposed_gateway===base+'/v1'&&'config_drift' in cc&&'backup_exists' in cc&&cc.contract_version==='v1');
 ok('any-provider recommended with official urls',cc.provider_choice==='any'&&cc.recommended_providers.length===5&&cc.recommended_providers.every(p=>p.get_key_url));
 ok('unknown callers array',Array.isArray(d.unknown_callers));
 ok('no connected initially',d.summary.connected===0);
}catch(e){ok('wave37 flow '+e.message,false)}finally{srv.kill('SIGKILL')}
console.log(`wave37: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
