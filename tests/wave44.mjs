import fs from 'node:fs';
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const html=fs.readFileSync('public/index.html','utf8');
const auto=fs.readFileSync('src/autoclients.js','utf8');
const main=fs.readFileSync('electron/main.js','utf8');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
// rc.32: health is glowing TEXT colour, no dot reliance
ok('health text glow green/yellow/red',
 html.includes('.h-green{color:var(--h-green);font-weight:600;text-shadow:')
 &&html.includes('.h-yellow{color:var(--h-yellow);font-weight:600;text-shadow:')
 &&html.includes('.h-red{color:var(--h-red);font-weight:600;text-shadow:'));
ok('health dot removed',html.includes('.hdot{display:none!important}')
 &&!html.includes('<span class="hdot'));
ok('healthBadge text only',html.includes('class="h-${esc(st||\'unknown\')} hname"'));
// rc.32: credential key box can never squeeze into vertical text
ok('credential row wraps, keybox min width',
 html.includes('.p2-cred{display:flex;flex-wrap:wrap')
 &&html.includes('.p2-keybox{flex:1 1 200px;min-width:min(200px,100%)}')
 &&html.includes('.p2-keybox code{white-space:nowrap'));
// rc.32: models table columns
ok('models provider nowrap, columns rebalanced',
 html.includes('.mtable td:nth-child(3){white-space:nowrap')
 &&html.includes('.mtable th:nth-child(3){width:10%}')
 &&html.includes('.mtable td:nth-child(9){white-space:nowrap}')
 &&html.includes('class="ref-grid mgrid"'));
ok('filters wrap at narrow widths',html.includes('.mfilters{flex-wrap:wrap}'));
// rc.32: no Python, no visible console spawn at startup
const srcAll=['src/server.js','src/autoclients.js','src/discovery.js','src/hero.js','src/phase567.js','electron/main.js']
 .map(f=>fs.readFileSync(f,'utf8')).join('\n');
ok('no python spawn anywhere',!/(?:spawn|execFile|exec)\s*\(\s*['\"][^'\"]*python/i.test(srcAll));
ok('only hidden reg.exe, cached 4 queries',
 auto.includes('windowsHide:true')&&auto.includes('_registryCache')
 &&auto.includes('registryTexts()')
 &&(auto.match(/execFileSync\(/g)||[]).length===1);
ok('electron spawns nothing',!/child_process|spawn\(|execFile/.test(main));
ok('version rc32',pkg.version==='1.0.0-rc.37'&&html.includes('NIKA HUB v1.0.0-rc.37'));
ok('kpi clickable hover focus keyboard',
 html.includes('.kpi-click:hover')&&html.includes('.kpi-click:focus-visible')
 &&html.includes("el.setAttribute('tabindex','0')")&&html.includes("el.setAttribute('role','button')")
 &&html.includes("e.key==='Enter'||e.key===' '")&&html.includes('enhanceKpis()'));
ok('kpi actions navigate and filter',
 html.includes("kpiModelsHealth('green')")&&html.includes("kpiModelsHealth('yellow')")
 &&html.includes("kpiModelsHealth('red')")&&html.includes('window._mhealth')
 &&html.includes('Clear health filter'));
ok('kpi inner controls keep own clicks',
 html.includes("e.target.closest('button,a,input,select,textarea,label,summary,details')"));
const nsi=fs.readFileSync('electron/installer.nsi','utf8');
const mainSrc=fs.readFileSync('electron/main.js','utf8');
ok('publisher OTSI Ltd NSIS + Installed apps',
 nsi.includes('!define PUBLISHER "OTSI Ltd"')&&nsi.includes('"Publisher" "${PUBLISHER}"')
 &&nsi.includes('VIAddVersionKey "CompanyName" "${PUBLISHER}"')
 &&nsi.includes('VIAddVersionKey "ProductName" "${APPNAME}"'));
ok('publisher OTSI Ltd app footer/settings/about',
 html.includes('Publisher: OTSI Ltd')&&html.includes('Publisher <b>OTSI Ltd</b>')
 &&mainSrc.includes('setAboutPanelOptions')&&mainSrc.includes('OTSI Ltd')
 &&pkg.author.name==='OTSI Ltd');
console.log(`wave44: ${pass} pass, ${fail} fail`);
if(fail)process.exit(1);
