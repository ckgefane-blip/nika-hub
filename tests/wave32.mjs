import fs from 'node:fs';import {spawn} from 'node:child_process';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const html=fs.readFileSync('public/index.html','utf8'),pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
ok('version rc27',pkg.version==='1.0.0-rc.37'&&html.includes('NIKA HUB v1.0.0-rc.37'));
ok('bulk UI buttons',html.includes('Add all recommended')&&html.includes('Add all free')&&html.includes('Add selected')&&html.includes('Dismiss selected')&&html.includes('Select recommended'));
ok('bulk UI filters+checkbox+progress',html.includes('All providers')&&html.includes('All modalities')&&html.includes('discToggle')&&html.includes('bulk-progress')&&html.includes('Bulk '));
ok('auth help hidden until failure',html.includes('id="addprov-authhelp" hidden')&&html.includes("ah.hidden=!!r.ok"));
ok('no models undefined template',!html.includes('p.models.approved')&&!html.includes('selP.models.approved')&&html.includes('models_approved'));
const data='/tmp/nika-rc27-wave32';fs.rmSync(data,{recursive:true,force:true});
const child=spawn(process.execPath,['-e',`
process.env.NIKA_DATA=${JSON.stringify(data)};
const {openDb}=require(${JSON.stringify(process.cwd()+'/src/db.js')});
const fs=require('fs');fs.mkdirSync(process.env.NIKA_DATA,{recursive:true});
const db=openDb(process.env.NIKA_DATA+'/nika.db');
const names=['gemini-2.5-pro','gemini-2.5-flash','gemini-2.5-flash-lite','gemini-2.0-flash','gemma-3-27b','text-embedding-004','imagen-4','gemini-2.5-pro-preview'];
for(let i=0;i<75;i++){const n=names[i%names.length]+(i>=names.length?'-v'+i:'');
 db.prepare('INSERT INTO discovery_proposals(id,provider,model_id,display_name,capacity_class,quota,reset_info,expires_at,score,evidence_url,terms_flag,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
 .run('p'+i,'google','google/'+n,n,'free','Unknown','Unknown',null,70,'https://ai.google.dev','review','pending',new Date().toISOString());}
for(let i=0;i<6;i++){const n=['llama-3.3-70b','qwen3-coder','deepseek-r1','llama-3.1-8b-instant','whisper-large','bge-embedding'][i];
 db.prepare('INSERT INTO discovery_proposals(id,provider,model_id,display_name,capacity_class,quota,reset_info,expires_at,score,evidence_url,terms_flag,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
 .run('g'+i,'groq','groq/'+n,n,i<4?'free':'paid','Unknown','Unknown',null,75,'https://groq.com','review','pending',new Date().toISOString());}
db.close();
const s=require(${JSON.stringify(process.cwd()+'/src/server.js')});
s.start(0).then(async info=>{
 const B=info.url;const _html=await (await fetch(B+'/')).text();const _tok=(_html.match(/name="nika-console-token" content="([^"]+)"/)||[])[1];const j=async(p,o={})=>{o.headers={...(o.headers||{}),'X-NIKA-Console-Token':_tok};const r=await fetch(B+p,o);return{st:r.status,d:await r.json()}};
 const props=await j('/api/proposals');
 console.log('PROPS',props.d.summary.pending,props.d.summary.recommended,props.d.summary.free);
 const rec=props.d.proposals.filter(x=>x.recommended);
 console.log('REC',rec.map(x=>x.provider+':'+x.recommended_role+':'+x.display_name).join('|'));
 const bulk=await j('/api/proposals/bulk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'add',mode:'recommended'})});
 console.log('BULKREC',bulk.d.done,bulk.d.failed,bulk.d.remaining);
 const models=await j('/api/models');console.log('MODELS',models.d.models.length);
 const free=await j('/api/proposals/bulk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'add',mode:'free',provider:'google',modality:'chat'})});
 console.log('BULKFREE',free.d.done,free.d.remaining);
 const rest=await j('/api/proposals');
 const dis=await j('/api/proposals/bulk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'dismiss',ids:rest.d.proposals.slice(0,5).map(x=>x.id)})});
 console.log('DISMISS',dis.d.done,dis.d.remaining);
 const bad=await j('/api/proposals/bulk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'nope'})});
 console.log('BAD',bad.st);
 const ko=await j('/api/keys/overview?q=google');
 const g=ko.d.providers.find(x=>x.id==='google');
 console.log('KEYSOV',g.models_approved,g.models_total,typeof g.models_approved);
 process.exit(0)}).catch(e=>{console.log('ERR',e.stack);process.exit(1)})`],{stdio:['ignore','pipe','pipe']});
let out='';child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>out+=d);
const code=await new Promise(r=>child.on('close',r));console.log(out.trim());
ok('server ran',code===0);
ok('81 proposals, recommended small set not 75',/PROPS 81 (\d+) /.test(out)&&+out.match(/PROPS 81 (\d+)/)[1]<=16&&+out.match(/PROPS 81 (\d+)/)[1]>=6);
ok('recommended covers roles/providers',out.includes('google:reasoning')&&out.includes('google:fast')&&out.includes('groq:coding'));
ok('bulk recommended adds all, models in catalog',/BULKREC (\d+) 0 \d+/.test(out)&&/MODELS (\d+)/.test(out)&&out.match(/BULKREC (\d+)/)[1]===out.match(/MODELS (\d+)/)[1]);
ok('bulk free filtered by provider',/BULKFREE [1-9]/.test(out));
ok('bulk dismiss selected ids',out.includes('DISMISS 5'));
ok('invalid bulk action rejected',out.includes('BAD 400'));
ok('keys overview models_approved numeric',/KEYSOV \d+ \d+ number/.test(out));
ok('compact typography law',html.includes('rc.27 compact professional')&&html.includes('body{font-size:13px;line-height:1.45;font-weight:400}')&&html.includes('.ph h1{font-size:25px')&&html.includes('min-height:32px')&&html.includes('padding:14px;border-radius:10px'));
console.log(`wave32: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
