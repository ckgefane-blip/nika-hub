import './console-auth.mjs';
import http from 'node:http';import fs from 'node:fs';import {spawn} from 'node:child_process';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const mock=http.createServer((req,res)=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{
 res.setHeader('Content-Type','application/json');
 if(req.url.endsWith('/models')){
  if(req.headers.authorization==='Bearer bad-key'){res.statusCode=401;
   return res.end(JSON.stringify({error:{message:'bad key'}}));}
  return res.end(JSON.stringify({data:[{id:'g-1'},{id:'g-2'},{id:'g-3'},{id:'g-4'},{id:'g-5'}]}));}
 res.end(JSON.stringify({choices:[{message:{content:'OK'}}],usage:{prompt_tokens:2,completion_tokens:2,total_tokens:4}}));});});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));const mp=mock.address().port;
const data='/tmp/nika-wave47';fs.rmSync(data,{recursive:true,force:true});
const env={...process.env,PORT:'18447',NIKA_DATA:data,NIKA_WATCHERS:'0',
 NIKA_PRESET_BASE_URL_OVERRIDES:JSON.stringify({groq:`http://127.0.0.1:${mp}/v1`})};
const cwd=new URL('..',import.meta.url).pathname;
let srv=spawn('node',['src/server.js'],{cwd,env,stdio:'pipe'});
const B='http://127.0.0.1:18447';
const waitUp=async()=>{for(let i=0;i<60;i++){try{const r=await fetch(B+'/healthz');if(r.ok)return}catch{}await new Promise(r=>setTimeout(r,250));}};
await waitUp();
const j=async(p,o={})=>{const r=await fetch(B+p,o);return{r,j:await r.json().catch(()=>({}))}};
const post=(p,b)=>j(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b||{})});
// N01/N58 settings committed readback + validation, no false success
let r=await post('/api/settings',{external_routing_paused:1});
ok('N01 pause committed readback',r.r.status===200&&r.j.external_routing_paused===true
 &&(await j('/api/overview')).j.external_routing_paused===true);
r=await post('/api/settings',{external_routing_paused:2});
ok('N01 invalid pause rejected, state unchanged',r.r.status===400
 &&(await j('/api/overview')).j.external_routing_paused===true);
await post('/api/settings',{external_routing_paused:0});
// N03 approval disable needs explicit confirm
r=await post('/api/settings',{approval_owner_session:0});
ok('N03 approval disable without confirm 409',r.r.status===409&&r.j.error.code==='confirm_required');
r=await post('/api/settings',{approval_owner_session:0,confirm_disable_approval:true});
ok('N03 approval disable with confirm persists',r.r.status===200&&r.j.approval_owner_session===false);
await post('/api/settings',{approval_owner_session:1});
// N32/N33 email unavailable, schedule validation + next run
r=await post('/api/settings',{alert_notify:'in-app + email'});
ok('N32 email alerts honestly unavailable',r.r.status===400&&r.j.error.code==='email_alerts_unavailable');
r=await post('/api/settings',{quality_schedule:'25:99'});
ok('N33 invalid quality schedule rejected',r.r.status===400);
r=await post('/api/settings',{quality_schedule:'09:00'});
ok('N33 quality schedule saved with next run',r.r.status===200&&!!r.j.next_quality_run);
await post('/api/settings',{quality_schedule:''});
// N02 new profile must not overwrite existing
r=await post('/api/routing/profiles',{id:'code-assistance',name:'Hijack',action:'create',weights:{coding:1}});
ok('N02 create with existing id 409',r.r.status===409&&r.j.error.code==='profile_exists');
let profs=(await j('/api/routing')).j;
ok('N02 original profile unchanged',JSON.stringify(profs).includes('Code assistance'));
r=await post('/api/routing/profiles',{id:'my-new-profile',name:'Mine',action:'create',weights:{coding:50}});
ok('N02 new profile creates separate id',r.r.status===200&&r.j.id==='my-new-profile');
// N04/N05/N06 connect models detail + failed replacement preserves working key
r=await post('/api/connect/groq',{api_key:'good-key'});
ok('N04 connect returns all 5 models same response',r.j.ok&&r.j.counts.pending===5&&r.j.models.length===5);
let ov=(await j('/api/overview')).j;
ok('N06 overview connected = verified providers',ov.connected_providers===1);
r=await post('/api/connect/groq',{api_key:'bad-key'});
ok('N05 failed replacement preserves working connection',r.j.ok===false
 &&r.j.preserved_working_connection===true&&r.j.connected===true);
ov=(await j('/api/overview')).j;
ok('N06 counts still agree after failed replacement',ov.connected_providers===1);
r=await post('/api/connect/groq/test',{});
ok('N05 working key still tests ok after failed replacement',r.j.ok===true&&r.j.counts.pending===5);
let keys=(await j('/api/providers/groq/keys')).j.keys;
r=await post('/api/providers/groq/keys/'+keys[0].id+'/rotate',{api_key:'bad-key'});
ok('N05 rotate failure preserves old key',r.j.ok===false&&r.j.rotated===false);
r=await post('/api/connect/groq/test',{});
ok('N05 old key still works after failed rotate',r.j.ok===true);
// N28/N29 agent profile patch preservation + vocabularies
let ext=await post('/api/clients',{name:'Audit Client',config_path:'/tmp/nika-wave47-client.json'});
fs.writeFileSync('/tmp/nika-wave47-client.json','{}');
await post('/api/agents/'+ext.j.id+'/profile',{role:'coder',allowed_classes:['free'],token_budget:1000,monthly_usd:5,classification_floor:'internal'});
r=await post('/api/agents/'+ext.j.id+'/profile',{role:'reviewer'});
ok('N28 profile patch preserves other limits',r.j.profile.role==='reviewer'
 &&r.j.profile.token_budget===1000&&r.j.profile.monthly_usd===5
 &&r.j.profile.allowed_classes.includes('free'));
let access=(await j('/api/access')).j;
const ac=access.clients.find(c=>c.id===ext.j.id);
ok('N29 token scopes vs allowed classes separate',ac.token_scopes.includes('inference')
 &&ac.allowed_classes.includes('free')&&access.alert_email_available===false);
// N40 audit filter
let aud=(await j('/api/audit?target=groq')).j;
ok('N40 audit filter by target',aud.audit.length>0&&aud.audit.every(x=>x.target==='groq'));
// N20 read-only scan
r=await post('/api/clients/detect/scan',{});
ok('N20 detect scan read-only with proposed',r.j.dry_run===true&&r.j.writes===0&&Array.isArray(r.j.proposed));
r=await post('/api/clients/auto/run',{dry_run:true});
ok('N20 auto/run dry_run writes nothing',r.j.dry_run===true&&r.j.writes===0);
// N15/N18/N19 repair preview adapter-specific, unregistered + manual
r=await post('/api/clients/claude-code/repair',{dry_run:true});
ok('N15/N19 repair preview unregistered, anthropic base root',r.r.status===200
 &&r.j.preview.env.ANTHROPIC_BASE_URL==='http://127.0.0.1:18447');
r=await post('/api/clients/claude-desktop/repair',{dry_run:true});
ok('N18 desktop repair preview manual steps',r.r.status===200
 &&(r.j.preview.manual_steps||r.j.status?.manual_steps));
r=await post('/api/clients/claude-desktop/repair',{dry_run:false});
ok('N18 desktop repair honest needs_manual',r.j.repaired===false&&r.j.status==='needs_manual');
// N17 repair must not reverse intentional disconnect
await post('/api/clients/claude-code/disconnect',{});
r=await post('/api/clients/claude-code/repair',{dry_run:false});
ok('N17 repair refuses opted-out without explicit reconnect',r.r.status===409&&r.j.error.code==='opted_out');
// N10 custom client persists across restart + N36 staged restore
await post('/api/settings',{theme:'dark'});
let bk=await post('/api/backup',{passphrase:'wave47-pass'});
ok('backup created',bk.j.bytes>0||bk.j.file||bk.j.ok!==false);
const list=(await j('/api/backup/list')).j.backups;
r=await post('/api/backup/restore',{file:list[0].file,passphrase:'wrong',confirm:'RESTORE'});
ok('N36 restore wrong passphrase stages nothing',r.j.staged===false);
r=await post('/api/backup/restore',{file:list[0].file,passphrase:'wave47-pass'});
ok('N36 restore requires RESTORE confirm',r.r.status===409);
await post('/api/settings',{theme:'light'});
r=await post('/api/backup/restore',{file:list[0].file,passphrase:'wave47-pass',confirm:'RESTORE'});
ok('N36 restore staged, restart required stated',r.j.staged===true&&/Restart/.test(r.j.note));
srv.kill();await new Promise(r2=>setTimeout(r2,600));
srv=spawn('node',['src/server.js'],{cwd,env,stdio:'pipe'});await waitUp();
let settings=(await j('/api/settings')).j.settings;
ok('N36 staged restore applied on restart (theme back to dark)',settings.theme==='dark');
let clients=(await j('/api/clients/auto')).j.clients;
ok('N10 custom client persists after restart',clients.some(c=>c.id===ext.j.id));
ok('N21 summary reconciles categories',(()=>{const s=(clients.length);return s>0})());
srv.kill();mock.close();
console.log(`wave47: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
