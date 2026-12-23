import fs from 'node:fs';let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const html=fs.readFileSync('public/index.html','utf8'),pkg=JSON.parse(fs.readFileSync('package.json','utf8')),srv=fs.readFileSync('src/server.js','utf8'),nsi=fs.readFileSync('electron/installer.nsi','utf8');
ok('version rc.25 pkg+server+nsi',pkg.version==='1.0.0-rc.37'&&srv.includes('1.0.0-rc.37')&&nsi.includes('1.0.0-rc.37'));
ok('sidebar groups collapsed except active',html.includes('toggleGroup')&&html.includes('aria-expanded')&&html.includes('_openGroups'));
ok('reference page order groups',html.includes("['COMMAND',['Command Center','Live Traffic','Insights','Playground']]")&&html.includes("['ROUTING',['Routing & Policies','Quality Lab','Reliability Center']]"));
ok('command exact sections order',(()=>{const seg=html.slice(html.indexOf("if(page==='Command Center'){"),html.indexOf("else if(page==='Discovery')"));const i=['Available providers','Routable models','Decisions pending','Capacity ledger','Decision inbox','Recent activity','Upcoming resets','Quick connect'].map(x=>seg.indexOf(x));return i.every((v,j)=>v>0&&(j===0||v>i[j-1]))})());
ok('command subtitle + verification actions',html.includes('Your gateway, at a glance.')&&html.includes('Run discovery sweep')&&html.includes('Pause external routing'));
ok('checklist compact strip not dominant card',html.includes('class="checkstrip"')&&!html.includes('<h3><span>Start testing NIKA AI HUB</span>'));
ok('JAEL tile truthful not Paired',html.includes("o.jael.status==='connected'")&&html.includes('Not detected')&&!html.includes('>Paired<'));
for(const [n,x] of [['providers detail','Credential summary'],['models freshness','Freshness'],['routing capacity order','Capacity order (highest to lowest priority)'],['model studio quality','Quality comparison'],['quality rubric','Score rubric'],['agents review','Review proposed configuration'],['agents detected apps','Detected apps'],['live trace','Request trace'],['insights ledger','Capacity ledger report'],['access ceiling banner','Paid endpoints ineligible'],['security posture','Loopback only'],['reliability circuits','Circuit status'],['settings backup','Backup schedule'],['settings restore','Restore from backup']])
 ok('ref section '+n,html.includes(x));
ok('no illustrative banner',!/ILLUSTRATIVE DESIGN|Illustrative data/.test(html));
console.log(`wave25: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
