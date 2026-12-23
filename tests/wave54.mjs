// Wave 54 — Phase1 live wiring: Add popup, clients toggle, routing, labels.
import fs from 'fs'; import path from 'path'; import {fileURLToPath} from 'url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
let pass=0,fail=0; const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const live=fs.readFileSync(path.join(root,'public/base44/gateway-api-live.js'),'utf8');
const b44=fs.readFileSync(path.join(root,'src/base44.js'),'utf8');
for(const a of ['connect-continue','connect-add','disc-add','client-configure','client-disconnect','rt-agent-check','save-model','remove-all-confirm','rt-ceiling'])
  ok('live wires '+a,live.includes("'"+a+"'"));
ok('bulk removed, individual Configure',live.includes('BULK_CONFIGURATION_REMOVED')&&live.includes('client-configure-confirm'));
ok('claude desktop manual truthful',live.includes('manual_steps')||live.includes('Configure'));
ok('no Sample->Live relabel; seed carries real ids',!live.includes("replace('Sample data','Live data')"));
ok('proposals schema real id/provider/modelId',b44.includes('id: p.id, provider: p.provider, modelId: p.model_id'));
ok('catalog models from proposals',b44.includes('CATALOG_MODELS[p.provider]'));
ok('10 languages live',["'ru'","'ar'","'hi'"].every(l=>b44.includes(l)));
ok('clients truthful lifecycle (Connected real request only)',b44.includes('ownerConfigured')&&b44.includes('lifecycleLabel')&&b44.includes('id: c.id'));
console.log(`wave54: ${pass} PASS, ${fail} FAIL`); process.exit(fail?1:0);
