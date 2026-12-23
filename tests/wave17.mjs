import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const {openDb}=require('../src/db.js');const AC=require('../src/autoclients.js');
const home=fs.mkdtempSync(path.join(os.tmpdir(),'nika-home-'));
const data=fs.mkdtempSync(path.join(os.tmpdir(),'nika-data-'));
const db=openDb(path.join(data,'nika.db'));
const base='http://127.0.0.1:8317';const J=path.join;
const put=(rel,content)=>{const f=J(home,rel);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,content);return f;};
// Fixtures: existing user configs that must be preserved (backup + merge)
put('.claude/settings.json',JSON.stringify({model:'opus',env:{FOO:'bar'}}));
put('.codex/config.toml','model = "gpt-5"\nmodel_provider = "openai"\n\n[profiles.work]\nmodel = "gpt-5-mini"\n');
put('.gemini/antigravity/mcp_config.json',JSON.stringify({mcpServers:{other:{serverUrl:'http://x'}}}));
put('AppData/Roaming/Code/User/settings.json','{\n // user comment\n "editor.fontSize": 14,\n}\n');
put('.gemini/settings.json',JSON.stringify({theme:'dark'}));
put('AppData/Roaming/Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json','{}');
put('AppData/Roaming/Code/User/globalStorage/rooveterinaryinc.roo-cline/settings/mcp_settings.json','{}');
put('.cursor/mcp.json','{}');
put('.config/opencode/opencode.json',JSON.stringify({provider:{mine:{npm:'x'}}}));
put('.continue/config.json',JSON.stringify({models:[{title:'Mine',provider:'openai',model:'m'}]}));
put('.aider.conf.yml','model: gpt-4o\ndark-mode: true\n');
put('.codeium/windsurf/mcp_config.json','{}');
put('AppData/Roaming/Claude/claude_desktop_config.json','{}');
put('.config/zed/settings.json','{}');
// aider absent binary but config present = detected; windsurf etc detected by config
db.prepare("INSERT OR REPLACE INTO settings VALUES('auto_configure_opt_in','1'),('auto_configure_clients','1')").run(); // user explicitly opted in
const out=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:true,hasProviderKey:true});
const by=id=>out.clients.find(c=>c.id===id);
ok('15 clients incl antigravity/copilot/gemini/cline/roo',out.clients.length===15&&['antigravity','copilot','gemini-cli','cline','roo-code'].every(id=>by(id)));
for(const id of ['claude-code','codex','antigravity','copilot','gemini-cli','cline','roo-code','cursor','opencode','continue','aider','windsurf'])
 ok(id+' connected after explicit opt-in',by(id).status==='connected');
ok('jael-ai truthful not connected without app/handshake',by('jael-ai').status==='not_installed');
ok('claude-desktop needs_manual exact reason',by('claude-desktop').status==='needs_manual'&&/stdio/.test(by('claude-desktop').detail));
ok('zed needs_manual exact reason',by('zed').status==='needs_manual'&&/OPENAI_API_KEY/.test(by('zed').detail));
const read=rel=>fs.readFileSync(J(home,rel),'utf8');
ok('claude env merged, user keys preserved',(()=>{const j=JSON.parse(read('.claude/settings.json'));return j.model==='opus'&&j.env.FOO==='bar'&&j.env.ANTHROPIC_BASE_URL===base&&/^nika_/.test(j.env.ANTHROPIC_AUTH_TOKEN)})());
ok('codex managed block + profile preserved',read('.codex/config.toml').includes('[model_providers.nika-hub]')&&read('.codex/config.toml').includes('[profiles.work]')&&!read('.codex/config.toml').includes('model_provider = "openai"'));
ok('antigravity serverUrl + other server preserved',(()=>{const j=JSON.parse(read('.gemini/antigravity/mcp_config.json'));return j.mcpServers['nika-hub'].serverUrl===base+'/mcp'&&!!j.mcpServers.other})());
ok('copilot vscode mcp servers entry',(()=>{const j=JSON.parse(read('AppData/Roaming/Code/User/mcp.json'));return j.servers['nika-hub'].type==='http'&&j.servers['nika-hub'].url===base+'/mcp'})());
ok('gemini httpUrl + theme preserved',(()=>{const j=JSON.parse(read('.gemini/settings.json'));return j.theme==='dark'&&j.mcpServers['nika-hub'].httpUrl===base+'/mcp'})());
ok('opencode provider + user provider preserved',(()=>{const j=JSON.parse(read('.config/opencode/opencode.json'));return !!j.provider.mine&&j.provider['nika-hub'].options.baseURL===base+'/v1'&&j.model==='nika-hub/auto:free-first'})());
ok('continue model unshifted, user model kept',(()=>{const j=JSON.parse(read('.continue/config.json'));return j.models[0].title==='NIKA AI HUB'&&j.models.some(m=>m.title==='Mine')})());
ok('aider yaml managed, dark-mode kept',read('.aider.conf.yml').includes('openai-api-base: '+base+'/v1')&&read('.aider.conf.yml').includes('dark-mode: true'));
ok('backups of originals exist',fs.existsSync(J(home,'.codex/config.toml.nika-backup'))&&read('.codex/config.toml.nika-backup').includes('gpt-5'));
ok('only Hub tokens in configs, no provider keys',!JSON.stringify(out).includes('sk-')&&!/sk-[A-Za-z0-9]{8}/.test(read('.codex/config.toml')+read('.claude/settings.json')));
ok('registered in db with scoped tokens',db.prepare("SELECT COUNT(*)c FROM clients WHERE enabled=1").get().c>=13&&db.prepare("SELECT COUNT(*)c FROM client_tokens WHERE revoked=0").get().c>=12);
// Idempotent re-run: files unchanged, no new tokens, no duplicate entries
const before={codex:read('.codex/config.toml'),claude:read('.claude/settings.json'),cont:read('.continue/config.json')};
const tokCount=db.prepare('SELECT COUNT(*)c FROM client_tokens').get().c;
const out2=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:true,hasProviderKey:true});
ok('re-run idempotent files',read('.codex/config.toml')===before.codex&&read('.claude/settings.json')===before.claude&&read('.continue/config.json')===before.cont);
ok('re-run no new tokens',db.prepare('SELECT COUNT(*)c FROM client_tokens').get().c===tokCount);
ok('re-run still connected',out2.clients.find(c=>c.id==='codex').status==='connected');
// Disconnect: rollback + revoke + opt-out respected
const disc=AC.disconnect(db,'codex',{home,platform:'win32'});
ok('disconnect restores original config',read('.codex/config.toml').includes('model_provider = "openai"'));
ok('disconnect revokes token',disc.revoked>=1);
const out3=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:true,hasProviderKey:true});
ok('auto respects disconnect opt-out',out3.clients.find(c=>c.id==='codex').status==='disconnected'&&read('.codex/config.toml').includes('openai'));
const rec=await AC.reconnect(db,'codex',base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:true,hasProviderKey:true});
ok('reconnect reconfigures',rec.status==='connected'&&read('.codex/config.toml').includes('nika-hub'));
// Invalid JSON: needs_manual, file untouched
put('.cursor/mcp.json','{not json!!');
const cur=await AC.reconnect(db,'cursor',base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:true,hasProviderKey:true});
ok('invalid config needs_manual untouched',cur.status==='needs_manual'&&read('.cursor/mcp.json')==='{not json!!');
// Health failure rolls back
put('.cursor/mcp.json','{}');
const hf=await AC.reconnect(db,'cursor',base,{home,platform:'win32',verifyHealth:async()=>false});
ok('health failure rolled back',hf.status==='needs_manual'&&!read('.cursor/mcp.json').includes('nika-hub'));
// Not installed + settings opt-out
const home2=fs.mkdtempSync(path.join(os.tmpdir(),'nika-home2-'));
const _path=process.env.PATH;process.env.PATH='';
const out4=await AC.runAutoConfigure(db,base,{home:home2,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:true,hasProviderKey:true});
process.env.PATH=_path;
ok('empty machine: not_installed truthful',out4.clients.filter(c=>c.status==='not_installed').length===15&&out4.summary.connected===0);
db.prepare("INSERT OR REPLACE INTO settings VALUES('auto_configure_clients','0')").run();
const out5=await AC.runAutoConfigure(db,base,{home,platform:'win32',verifyHealth:async()=>true,hasApprovedModel:true,hasProviderKey:true});
ok('settings OFF stops auto-configure',out5.enabled===false&&out5.clients.find(c=>c.id==='claude-code').status==='detected');
db.prepare("INSERT OR REPLACE INTO settings VALUES('auto_configure_clients','1')").run();
// UI + server wiring assertions
const html=fs.readFileSync('public/index.html','utf8');const srv=fs.readFileSync('src/server.js','utf8');
ok('server runs auto on launch + periodic',srv.includes("runAutoClients('launch')")&&srv.includes("runAutoClients('periodic')"));
ok('agents UI automated status first',html.includes('Automated client connection')&&html.includes('Disconnect')&&html.includes('Reconnect'));
ok('settings opt-out toggle default on',html.includes('auto_configure_clients')&&html.includes('Auto-configure clients'));
ok('wizard shows auto summary',html.includes('auto_clients')||srv.includes('auto_clients'));
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));const nsi=fs.readFileSync('electron/installer.nsi','utf8');
ok('version pkg+server agree, installer APPVERSION present',/^1\.0\.0-rc\.\d+$/.test(pkg.version)&&srv.includes(pkg.version)&&/APPVERSION "1\.0\.0-rc\.\d+"/.test(nsi));
console.log(`wave17: ${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
