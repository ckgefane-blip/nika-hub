import fs from 'node:fs';import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const legacy='NIKA '+'Studio',legacyId='nika-'+'studio';
const html=fs.readFileSync('public/index.html','utf8'),pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
ok('version rc30',pkg.version==='1.0.0-rc.37'&&html.includes('NIKA HUB v1.0.0-rc.37'));
// Zero legacy name user-facing: UI, server, clients, installer, docs, i18n
const files=['public/index.html','src/server.js','src/autoclients.js','src/db.js','src/catalog.js',
 'electron/main.js','electron/installer.nsi','package.json','README.md','INSTALL.md',
 'docs/USER-GUIDE.md','docs/VET-ONCE.md','docs/i18n-keys.json'];
for(const f of files)ok('no legacy name in '+f,!fs.readFileSync(f,'utf8').includes(legacy));
ok('JAEL AI client wording',html.includes('Generate / rotate JAEL AI API key')
 &&html.includes('This is the JAEL AI API key')&&html.includes('paste it into JAEL AI'));
ok('JAEL J-mark logo light+dark, no placeholder',html.includes('/jael-ai-logo-')&&fs.existsSync('public/jael-ai-logo-light.png')&&fs.existsSync('public/jael-ai-logo-dark.png')&&!fs.existsSync('public/studio-icon.png'));
ok('installer brand JAEL AI',fs.readFileSync('electron/installer.nsi','utf8').includes('private gateway for JAEL AI'));
ok('i18n tags JAEL AI',(html.match(/JAEL AI/g)||[]).length>=20);
// Client def #1 native JAEL AI, detection paths JAEL
const AC=require('../src/autoclients.js');
const defs=AC.clientDefs('/tmp/nika-rc30-home','win32',{PATH:'',NIKA_DISABLE_REGISTRY:'1'});
ok('client #1 is JAEL AI native',defs[0].id==='jael-ai'&&defs[0].name==='JAEL AI'&&defs[0].kind==='native');
ok('JAEL detect paths',defs[0].detect.join(' ').includes('JAEL AI.exe'));
// DB migration: legacy row + token/history move to jael-ai, name updated
const {openDb}=require('../src/db.js');
const f='/tmp/nika-rc30-migrate.db';fs.rmSync(f,{force:true});
let db=openDb(f);
db.prepare("UPDATE clients SET id=?,name=? WHERE id='jael-ai'").run(legacyId,legacy);
db.prepare('INSERT INTO client_tokens(id,client_id,token_hash,scopes,revoked,created_at) VALUES(?,?,?,?,?,?)').run('t1',legacyId,'hash1','inference,models',0,new Date().toISOString());
db.prepare('INSERT INTO requests(id,client_id,status,created_at) VALUES(?,?,?,?)').run('r1',legacyId,'ok',new Date().toISOString());
db.close();db=openDb(f);
const jael=db.prepare("SELECT * FROM clients WHERE id='jael-ai'").get();
ok('migration: JAEL AI row, legacy gone',!!jael&&jael.name==='JAEL AI'
 &&!db.prepare('SELECT id FROM clients WHERE id=?').get(legacyId));
ok('migration: token+history preserved under jael-ai',
 db.prepare("SELECT client_id FROM client_tokens WHERE id='t1'").get().client_id==='jael-ai'
 &&db.prepare("SELECT client_id FROM requests WHERE id='r1'").get().client_id==='jael-ai');
db.close();
console.log(`wave35: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
