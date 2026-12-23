import fs from 'node:fs';import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const html=fs.readFileSync('public/index.html','utf8'),pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
ok('version rc37',pkg.version==='1.0.0-rc.37'&&html.includes('NIKA HUB v1.0.0-rc.37'));
// Agents list: status below full name, no squeeze truncation/overlap
ok('agents client grid status below name',
 html.includes('.shell main .p7-client{display:grid;grid-template-columns:34px minmax(0,1fr)')
 &&html.includes('.shell main .p7-client .p7-status{grid-column:2')
 &&html.includes('.shell main .p7-client b{white-space:normal;overflow:visible')
 &&html.includes('.shell main .p7-client .meta{display:block;white-space:normal'));
ok('agents left column widened + stacks',
 html.includes('grid-template-columns:minmax(320px,360px) minmax(0,1fr) minmax(300px,340px)')
 &&html.includes('@container(max-width:940px)'));
// Truthful status labels in UI
ok('detected is installed-not-connected in UI',
 html.includes("auto.clients.filter(c=>c.installed&&c.status!=='connected')")
 &&html.includes("['Detected','Disconnected · original restored','amber']")
 &&html.includes('installed of ${sum.total??auto.clients.length} known'));
// Backend: Awore state — Claude Code/Codex backup exists, original restored;
// Claude Desktop present but opted out. None may read Drifted/0 detected.
const home='/tmp/nika-rc33-home';fs.rmSync(home,{recursive:true,force:true});
const mk=(p,c='x')=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,c)};
mk(path.join(home,'.claude/settings.json'),'{"env":{}}');
mk(path.join(home,'.claude/settings.json.nika-backup'),'{"env":{}}');
mk(path.join(home,'.codex/config.toml'),'model="gpt-5"\n');
mk(path.join(home,'.codex/config.toml.nika-backup'),'model="gpt-5"\n');
mk(path.join(home,'AppData/Local/AnthropicClaude/app-1.2.3/Claude.exe'));
const AC=require('../src/autoclients.js');
const {openDb}=require('../src/db.js');
const db=openDb(':memory:');
const env={PATH:'',NIKA_DISABLE_REGISTRY:'1'};
const opts={home,platform:'win32',env,hasApprovedModel:true,hasProviderKey:true,base:'http://127.0.0.1:8317',handshakes:{}};
let list=AC.statusList(db,opts);
const get=id=>list.find(c=>c.id===id);
ok('Claude Code installed, restored backup is not drift',
 get('claude-code').installed&&get('claude-code').config_drift===false&&get('claude-code').status==='detected');
ok('Codex installed, restored backup is not drift',
 get('codex').installed&&get('codex').config_drift===false&&get('codex').status==='detected');
ok('Claude Desktop Squirrel app-* detected',get('claude-desktop').installed);
// opt Desktop out (restore-all state) -> Detected/disconnected, connect action
db.prepare("INSERT OR REPLACE INTO settings VALUES('auto_clients_state',?)")
 .run(JSON.stringify({results:{'claude-desktop':{id:'claude-desktop',status:'disconnected',opted_out:true}}}));
list=AC.statusList(db,opts);
ok('Desktop opted-out = disconnected + connect action, still installed',
 get('claude-desktop').installed&&get('claude-desktop').status==='disconnected'
 &&get('claude-desktop').next_action==='connect'&&get('claude-desktop').config_drift===false);
ok('installed count truthful (not 0)',
 list.filter(c=>c.installed).length>=3);
// stale Hub endpoint+token = real drift -> needs repair
mk(path.join(home,'.claude/settings.json'),
 JSON.stringify({env:{ANTHROPIC_BASE_URL:'http://127.0.0.1:9999',ANTHROPIC_AUTH_TOKEN:'nika_1234567890abcdefghij'}}));
db.prepare("INSERT OR REPLACE INTO settings VALUES('auto_clients_state',?)")
 .run(JSON.stringify({results:{'claude-code':{id:'claude-code',status:'detected'}}}));
list=AC.statusList(db,opts);
ok('stale Hub config = drift, needs repair',
 get('claude-code').config_drift===true&&get('claude-code').status==='needs_manual'
 &&get('claude-code').next_action==='repair');
// repair/connect flow: reconnect rewrites backup-first and connects
mk(path.join(home,'.claude/settings.json'),'{"env":{}}');
const r=await AC.reconnect(db,'claude-code','http://127.0.0.1:8317',opts);
ok('reconnect Claude Code connects',r.status==='connected'
 &&fs.readFileSync(path.join(home,'.claude/settings.json'),'utf8').includes('127.0.0.1:8317'));
list=AC.statusList(db,opts);
ok('connected verified in statusList',get('claude-code').status==='connected'&&get('claude-code').config_drift===false);

ok('add local client form drawer visible fields',
 html.includes('function openAddClient(origin,prefill)')&&html.includes('ac-name')&&html.includes('ac-config')
 &&html.includes('ac-endpoint')&&html.includes('ac-model')&&html.includes('Save client & issue token')
 &&html.includes('onclick="openAddClient()"'));
ok('custom client appears in statusList detected by config path',(()=>{
 const cfg=path.join(home,'.myapp/config.json');mk(cfg,'{}');
 db.prepare("INSERT INTO clients(id,name,kind,enabled,budget_usd,profile,config_path,created_at) VALUES('myapp','My App','custom',1,0,'auto:free-first',?,?)")
  .run(cfg,new Date().toISOString());
 const c=AC.statusList(db,opts).find(x=>x.id==='myapp');
 return c&&c.installed&&c.status==='detected'&&c.name==='My App'})());
db.close();

// Claude Desktop manual flow + repair feedback (rc.33)
const srv=fs.readFileSync('src/server.js','utf8');
ok('desktop manual steps structured',(()=>{const d=list.find(c=>c.id==='claude-desktop');
 return d.manual_steps&&d.manual_steps.values.model_id==='claude-hub-auto'
  &&d.manual_steps.steps.join(' ').includes('Configure Third-Party Inference')
  &&d.manual_steps.steps.join(' ').includes('Enable Developer Mode')})());
ok('manual panel + friendly toast, no raw needs_manual toast',
 html.includes('manualPanel')&&html.includes('Manual step needed — instructions shown')
 &&!html.includes("toast(id+': '+r.status)"));
ok('repair gives feedback and rerenders',
 html.includes("agentReceipt('Repair dry-run — nothing written'")&&html.includes("r.repaired?'Repair applied — Connected'"));
ok('claude-hub-auto alias routes as free-first',
 srv.includes("aliasModel=m=>m==='claude-hub-auto'?'auto:free-first':m")
 &&srv.includes('NIKA Hub Auto (Claude Desktop alias)'));
ok('client classification default internal on Apply, PII still raises',
 srv.includes("classification_default:'internal'")
 &&srv.includes('classificationFor(client'));
console.log(`wave45: ${pass} pass, ${fail} fail`);
if(fail)process.exit(1);
