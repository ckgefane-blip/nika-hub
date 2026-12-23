import './console-auth.mjs';
import fs from 'node:fs';import {spawn} from 'node:child_process';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const html=fs.readFileSync('public/index.html','utf8');
ok('page8 reference sections',['Requests per minute','Request class mix','Live requests','Provider health','Request trace','Eligibility &amp; veto','Ordered attempts','Lease settlement','Request content','Next step:'].every(s=>html.includes(s)));
ok('page8 filters + pause/resume + columns',['All clients','All classes','All statuses','All classifications','Pause live','Resume live','Clear filters','Columns'].every(s=>html.includes(s)));
ok('page8 trace tabs',['Overview','Routing','Attempts','Raw','Queue switches','Live queue now'].every(s=>html.includes(s)));
const dir='/tmp/nika-wave38-data';fs.rmSync(dir,{recursive:true,force:true});
const port=18440,base='http://127.0.0.1:'+port;
const srv=spawn('node',['src/server.js'],{env:{...process.env,NIKA_DATA:dir,PORT:String(port)},stdio:'ignore'});
try{for(let i=0;i<60;i++){try{const r=await fetch(base+'/api/traffic');if(r.ok)break}catch(e){}await new Promise(r=>setTimeout(r,250))}
 const d=await fetch(base+'/api/traffic').then(r=>r.json());
 ok('traffic payload shape',Array.isArray(d.requests)&&Array.isArray(d.providers)&&Array.isArray(d.health)&&'external_paused' in d);
 const missing=await fetch(base+'/api/traffic/nope');
 ok('trace 404 honest',missing.status===404);
}catch(e){ok('wave38 flow '+e.message,false)}finally{srv.kill('SIGKILL')}
console.log(`wave38: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
