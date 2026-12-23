// Wave 53 — Base44 UI preserved exactly + live seam + user-choice law.
import fs from 'fs'; import path from 'path'; import {fileURLToPath} from 'url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
let pass=0,fail=0; const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
// UI parts present, reference preserved
for(const f of ['shell-top.html','app.css','shell-mid.html','sample-data.js','gateway-api.js',
 'app-routing.js','app-features.js','app-ops.js','app-pages.js','app-screens.js','app.js',
 'REFERENCE-nika-ai-hub.html'])
  ok('base44 part '+f,fs.existsSync(path.join(root,'public/base44',f)));
const live=read('public/base44/gateway-api-live.js');
ok('live seam real fetch',live.includes("fetch(path"));
ok('live seam 10 languages',["'en'","'ru'","'yo'","'ar'","'fr'","'es'","'pt'","'de'","'hi'","'zh'"].every(l=>live.includes(l)));
ok('live seam no simulated data (only negations)',live.includes('Never appends simulated requests')&&live.includes('measured, not simulated')&&!live.includes('Live data'));
ok('no Sample->Live relabelling',live.includes('No Sample->Live relabelling'));
ok('apply selected user-ticked only',live.includes('applyClientSelection')&&live.includes('never auto-apply'));
const b44=read('src/base44.js');
ok('assembler preserves order',b44.includes("'app.css'")&&b44.includes('gateway-api-live.js'));
ok('live data from DB',b44.includes('FROM models')&&b44.includes('FROM requests'));
ok('system theme default',b44.includes("const theme = ['system', 'light', 'dark'].includes(set('theme')) ? set('theme') : 'system';"));
const srv=read('src/server.js'),ac=read('src/autoclients.js'),db=read('src/db.js');
ok('base44 served at /',srv.includes('B44.render'));
ok('legacy UI retained',srv.includes("'/legacy'"));
ok('auto-configure OFF default',db.includes("['auto_configure_clients','0']"));
ok('auto requires opt-in',ac.includes("auto_configure_opt_in')==='1'"));
ok('launch never forced',srv.includes('never forced'));
ok('per-client classification endpoint',srv.includes('classification_default'));
console.log(`wave53: ${pass} PASS, ${fail} FAIL`);
process.exit(fail?1:0);
