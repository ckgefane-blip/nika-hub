import './console-auth.mjs';
import fs from 'node:fs';import {spawn} from 'node:child_process';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const html=fs.readFileSync('public/index.html','utf8');
ok('page9 reference sections',['Class consumption over time','Limited-time credits burn-down','Capacity ledger report','Pool utilisation heatmap','Cost breakdown','Value at risk (estimate)','Group by Class','days selected','View traces','Drill down'].every(s=>html.includes(s)));
ok('page9 perf + errors + logs',['Latency p50 / p95','Failover','Tokens delivered','Top errors','Logs inspector','Export logs CSV'].every(s=>html.includes(s)));
const dir='/tmp/nika-wave39-data';fs.rmSync(dir,{recursive:true,force:true});
const port=18443,base='http://127.0.0.1:'+port;
const srv=spawn('node',['src/server.js'],{env:{...process.env,NIKA_DATA:dir,PORT:String(port)},stdio:'ignore'});
try{for(let i=0;i<60;i++){try{const r=await fetch(base+'/api/analytics?days=19');if(r.ok)break}catch(e){}await new Promise(r=>setTimeout(r,250))}
 const d=await fetch(base+'/api/analytics?days=19&group=provider').then(r=>r.json());
 ok('analytics stacked+heatmap',d.group_by==='provider'&&Array.isArray(d.stacked.series)&&d.stacked.days.length===19&&d.heatmap.grid.length===7&&d.heatmap.grid[0].length===24);
 ok('analytics burndown+cost+ledger',!!d.burndown&&Array.isArray(d.burndown.points)&&d.cost_breakdown.length===4&&d.ledger_detail.length===8&&d.ledger_detail[7].line==='L8');
 ok('analytics honest empty',d.summary.requests===0&&d.stacked.total===0&&d.burndown.face_tokens===0);
 const csv=await fetch(base+'/api/analytics/export?days=19').then(r=>r.text());
 ok('analytics csv sections',csv.includes('cost,Production')&&csv.includes('ledger,L8'));
}catch(e){ok('wave39 flow '+e.message,false)}finally{srv.kill('SIGKILL')}
console.log(`wave39: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
