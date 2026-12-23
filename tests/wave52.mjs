// Wave 52 — any-agent model mapping + Cloudflare discovery (rc35, restored).
import fs from 'fs';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const srv=fs.readFileSync('src/server.js','utf8')+fs.readFileSync('src/gateway.js','utf8');
ok('mapped_to_auto attribution',srv.includes('mapped_to_auto'));
ok('cloudflare models/search',/models\/search|cloudflare/i.test(srv));
console.log(`wave52: ${pass} PASS, ${fail} FAIL`);process.exit(fail?1:0);
