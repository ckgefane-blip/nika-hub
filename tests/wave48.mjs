import fs from 'node:fs';let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
const html=fs.readFileSync('public/index.html','utf8'),nsi=fs.readFileSync('electron/installer.nsi','utf8');
// Console token: placeholder must never be a JS identifier (replaceAll would
// substitute the random token into code; hyphen => ReferenceError).
ok('console token identifier safe',!html.includes('window.__NIKA_CONSOLE_TOKEN__')
 &&html.includes('window.__nikaConsoleToken')&&html.includes("var tok='__NIKA_CONSOLE_TOKEN__'"));
// N30 ceiling drawer reachable
ok('N30 change ceiling opens drawer',html.includes("window._accDrawer='ceiling'"));
// N55 circuit tiles carry provider
ok('N55 circuit tiles data-provider',(html.match(/p12-circuit" data-provider=/g)||[]).length>=2);
// N56 ranked details expandable
ok('N56 ranked details id + expand',html.includes('id="rx-ranked"')&&html.includes("getElementById('rx-ranked')"));
// N58 residual writes checked
ok('N58 checked residual writes',html.includes("checked(await api('/api/reliability/incidents/'")
 &&html.includes("checked(await api('/api/proposals/'+id+'/add'")&&html.includes('saveSettingUI({health_probe_interval_min:v}'));
// N53 explicit pause preserved
ok('N53 explicit pause preserved',html.includes('_tfLiveExplicit'));
// N54 traffic context rendered + filters
ok('N54 traffic context banner',html.includes('tfCtx')&&html.includes('Clear context'));
// N45 chain editor targeted
ok('N45 chain editor targeted',html.includes('function openChainEditor(id)')&&html.includes('pendingChainId'));
// Installer uninstall registration + safety
ok('installer publisher + uninstall',nsi.includes('!define PUBLISHER "OTSI Ltd"')
 &&nsi.includes('"Publisher" "${PUBLISHER}"')&&nsi.includes('QuietUninstallString')
 &&nsi.includes('.nika-ai-hub-install')&&nsi.includes('WriteUninstaller'));
ok('installer version rc37',nsi.includes('1.0.0-rc.37'));
ok('providers capTxt defined before use',html.indexOf('const capTxt')<html.indexOf('${capTxt(m)}'));
console.log(`wave48: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
