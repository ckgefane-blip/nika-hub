import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const html=fs.readFileSync('public/index.html','utf8'),pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
ok('version rc29',pkg.version==='1.0.0-rc.37'&&html.includes('NIKA HUB v1.0.0-rc.37'));
// --- Windows detection: fake win32 home, Claude Desktop only as installed app ---
const home='/tmp/nika-rc29-home';fs.rmSync(home,{recursive:true,force:true});
const mk=p=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,'x')};
mk(path.join(home,'AppData/Local/AnthropicClaude/Claude.exe'));
mk(path.join(home,'AppData/Local/Programs/Antigravity/Antigravity.exe'));
mk(path.join(home,'AppData/Roaming/Microsoft/Windows/Start Menu/Programs/Codex.lnk'));
mk(path.join(home,'.vscode/extensions/github.copilot-1.0.0/package.json'));
mk(path.join(home,'AppData/Roaming/npm/gemini.cmd'));
const AC=require('../src/autoclients.js');
const env={PATH:'',NIKA_DISABLE_REGISTRY:'1'};
const defs=AC.clientDefs(home,'win32',env);
const det=id=>AC.detect(defs.find(d=>d.id===id),{platform:'win32',env});
ok('Claude Desktop detected via LocalAppData app',det('claude-desktop').installed&&det('claude-desktop').evidence.join().includes('AnthropicClaude'));
ok('Antigravity detected via Programs',det('antigravity').installed);
ok('Codex detected via Start Menu shortcut',det('codex').installed);
ok('Copilot detected via VS Code extension glob',det('copilot').installed);
ok('Gemini CLI detected via npm shim',det('gemini-cli').installed);
ok('searched evidence listed',det('claude-desktop').searched.some(x=>x.includes('registry'))&&det('claude-desktop').searched.length>5);
ok('Studio not installed when absent',!det('jael-ai').installed);
// --- Studio truthful status ---
const {openDb}=require('../src/db.js');
const db=openDb(':memory:');
const opts={home,platform:'win32',env,hasApprovedModel:true,hasProviderKey:true,base:'http://127.0.0.1:8317',handshakes:{}};
let st=AC.statusList(db,opts).find(c=>c.id==='jael-ai');
ok('Studio NOT connected by model-ready alone',st.status==='not_installed');
mk(path.join(home,'AppData/Local/Programs/JAEL AI/JAEL AI.exe'));
st=AC.statusList(db,opts).find(c=>c.id==='jael-ai');
ok('Studio installed no handshake = Detected',st.status==='detected'&&st.next_action==='handshake');
st=AC.statusList(db,{...opts,handshakes:{'jael-ai':{last_seen:'2026-12-21T00:00:00Z',token_valid:true}}}).find(c=>c.id==='jael-ai');
ok('Studio Connected only after handshake+valid token',st.status==='connected');
st=AC.statusList(db,{...opts,handshakes:{'jael-ai':{last_seen:'2026-12-21T00:00:00Z',token_valid:false}}}).find(c=>c.id==='jael-ai');
ok('Studio revoked token not Connected',st.status!=='connected');
db.close();
// --- Logo integrity: every shipped logo decodes as image header, fallback UI present ---
const bad=[];
for(const d of ['public/provider-logos','public/client-logos'])
 for(const f of fs.readdirSync(d)){const b=fs.readFileSync(path.join(d,f));
  const sig=b.subarray(0,4).toString('hex');
  if(!/^(89504e47|ffd8ffe0|ffd8ffe1|00000100|47494638|52494646)/.test(sig))bad.push(d+'/'+f);}
ok('all shipped logos valid image files',bad.length===0);
ok('logo monogram fallback UI',html.includes('NO_LOGO')&&html.includes('naturalWidth')&&html.includes('monogram(name)'));
// --- Reset endpoint + handshake integration ---
const data='/tmp/nika-rc29-wave34';fs.rmSync(data,{recursive:true,force:true});
const child=spawn(process.execPath,['-e',`
process.env.NIKA_DATA=${JSON.stringify(data)};
const fs=require('fs');fs.mkdirSync(process.env.NIKA_DATA,{recursive:true});
const {openDb}=require(${JSON.stringify(process.cwd()+'/src/db.js')});
const db=openDb(process.env.NIKA_DATA+'/nika.db');
const now=new Date().toISOString();
db.prepare("INSERT INTO providers VALUES('mockp','Mock','http://127.0.0.1:9/v1','test',1,1,?)").run(now);
db.prepare("INSERT INTO provider_keys(id,provider_id,label,secret_enc,capacity_class,enabled,created_at) VALUES('k1','mockp','main','enc','free',1,?)").run(now);
db.prepare("INSERT INTO models(id,provider_id,upstream_id,display_name,capacity_class,capabilities,approved,enabled,source,created_at) VALUES('mockp/m1','mockp','m1','M1','free','{}',1,1,'test',?)").run(now);
db.prepare("INSERT INTO discovery_proposals(id,provider,model_id,display_name,status,created_at) VALUES('p1','mockp','m2','M2','pending',?)").run(now);
db.close();
const s=require(${JSON.stringify(process.cwd()+'/src/server.js')});
s.start(0).then(async info=>{const B=info.url;
 const _html=await (await fetch(B+'/')).text();const _tok=(_html.match(/name="nika-console-token" content="([^"]+)"/)||[])[1];const _rawFetch=globalThis.fetch.bind(globalThis);globalThis.fetch=(u,o={})=>{if(String(u).includes('/api/'))o={...o,headers:{...(o.headers||{}),'X-NIKA-Console-Token':_tok}};return _rawFetch(u,o)};
 
 const post=async(u,b,h={})=>{const r=await fetch(B+u,{method:'POST',headers:{'Content-Type':'application/json',...h},body:JSON.stringify(b)});return{st:r.status,d:await r.json()}};
 let auto=await (await fetch(B+'/api/clients/auto')).json();
 console.log('STUDIO_BEFORE',auto.clients.find(c=>c.id==='jael-ai').status);
 const bad=await post('/api/models/reset',{confirm:'yes'});
 console.log('BAD_CONFIRM',bad.st,bad.d.error.code);
 const r1=await post('/api/models/reset',{confirm:'REMOVE ALL MODELS'});
 console.log('RESET_KEEP',r1.st,r1.d.removed.models,r1.d.removed.proposals,r1.d.provider_keys_kept,r1.d.models_now);
 let models=await (await fetch(B+'/api/models')).json();
 console.log('MODELS_AFTER',models.models.length);
 // re-add one model+key remains, then reset removing keys
 const token=fs.readFileSync(process.env.NIKA_DATA+'/jael-ai-token.txt','utf8');
 const hs=await post('/nika/v1/client/handshake',{},{Authorization:'Bearer '+token});
 console.log('HANDSHAKE',hs.st,hs.d.client_id,!!hs.d.last_seen);
 auto=await (await fetch(B+'/api/clients/auto')).json();
 console.log('STUDIO_AFTER',auto.clients.find(c=>c.id==='jael-ai').status);
 const r2=await post('/api/models/reset',{confirm:'REMOVE ALL MODELS',remove_provider_keys:true});
 console.log('RESET_KEYS',r2.st,r2.d.provider_keys_removed,r2.d.removed.provider_keys);
 const ov=await (await fetch(B+'/api/overview')).json();
 console.log('KEYS_AFTER',ov.provider_keys,ov.models);
 process.exit(0)}).catch(e=>{console.log('ERR',e.stack);process.exit(1)})`],{stdio:['ignore','pipe','pipe']});
let out='';child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>out+=d);
const code=await new Promise(r=>child.on('close',r));console.log(out.trim());
ok('server ran',code===0);
ok('Studio not connected before handshake (live)',out.includes('STUDIO_BEFORE not_installed')||out.includes('STUDIO_BEFORE detected'));
ok('reset requires typed confirm',out.includes('BAD_CONFIRM 400 confirm_required'));
ok('reset removes models+proposals keeps keys',out.includes('RESET_KEEP 200 1 1 true 0')&&out.includes('MODELS_AFTER 0'));
ok('handshake endpoint records Studio',out.includes('HANDSHAKE 200 jael-ai true')&&out.includes('STUDIO_AFTER connected'));
ok('reset optional remove keys',out.includes('RESET_KEYS 200 true 1')&&out.includes('KEYS_AFTER 0 0'));
ok('danger zone UI settings+models',html.includes('Danger zone · Retry model setup')&&html.includes('openResetModels()')&&html.includes('Also remove all provider API keys'));
ok('agents evidence UI',html.includes('Detection evidence:')&&html.includes('Where Hub searched'));
console.log(`wave34: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
