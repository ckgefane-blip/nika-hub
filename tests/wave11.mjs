import fs from 'fs';
let pass=0,fail=0; const ok=(n,c)=>{c?pass++:fail++;console.log(c?'PASS':'FAIL',n);};
const cwd=new URL('..',import.meta.url).pathname;
const nsi=fs.readFileSync(cwd+'electron/installer.nsi','utf8');
const pkg=JSON.parse(fs.readFileSync(cwd+'package.json','utf8'));

// Upgrade lock: installer closes running Hub before extracting
ok('close function defined',nsi.includes('!macro CloseRunningHub')&&nsi.includes('Function ${UN}CloseRunningHub'));
ok('installer + uninstaller variants',nsi.includes('!insertmacro CloseRunningHub ""')&&nsi.includes('!insertmacro CloseRunningHub "un."'));
ok('called in .onInit',/Function \.onInit[\s\S]{0,80}Call CloseRunningHub/.test(nsi));
ok('called in un.onInit',/Function un\.onInit\s+Call un\.CloseRunningHub/.test(nsi));
ok('called again at Install section start',/Section "Install"\s+(?:;[^\n]*\n\s*)*Call CloseRunningHub/.test(nsi));
ok('called in Uninstall section',/Section "Uninstall"\s+Call un\.CloseRunningHub/.test(nsi));
ok('graceful taskkill first (no /F)',nsi.includes('taskkill.exe" /IM "${EXENAME}" /T'));
ok('force taskkill only as fallback',nsi.indexOf('/IM "${EXENAME}" /T')<nsi.indexOf('/F /IM "${EXENAME}" /T'));
ok('only Hub image targeted',[...nsi.matchAll(/taskkill\.exe" (?:\/F )?\/IM "([^"]+)"/g)].every(m=>m[1]==='${EXENAME}'));
ok('EXENAME is Hub exe',nsi.includes('!define EXENAME "NIKA AI HUB.exe"'));
ok('running check via tasklist+find',nsi.includes('tasklist /FI "IMAGENAME eq ${EXENAME}"'));
ok('wait loop until process gone',nsi.includes('${LoopWhile} $1 < 30')&&nsi.includes('Sleep 1000'));
ok('data preserved note, no appdata delete',nsi.includes('Your data is preserved')&&!nsi.includes('RMDir /r "$APPDATA"')&&!nsi.includes('Delete "$APPDATA'));

// Installer invariants (rc.2/rc.3 lessons)
ok('MUI_ICON before MUI2 include',nsi.indexOf('!define MUI_ICON')<nsi.indexOf('!include "MUI2.nsh"'));
ok('per-user install dir',nsi.includes('InstallDir "$LOCALAPPDATA\\Programs\\NIKA AI HUB"'));
ok('no admin required',nsi.includes('RequestExecutionLevel user'));
ok('version pkg rc + installer APPVERSION present',/^1\.0\.0-rc\.\d+$/.test(pkg.version)&&/APPVERSION "1\.0\.0-rc\.\d+"/.test(nsi));
ok('DisplayIcon + shortcut icons',nsi.includes('"DisplayIcon" "$INSTDIR\\${EXENAME}"')&&nsi.includes('CreateShortcut "$DESKTOP\\NIKA AI HUB.lnk" "$INSTDIR\\${EXENAME}" "" "$INSTDIR\\${EXENAME}"'));
ok('finish run option',nsi.includes('MUI_FINISHPAGE_RUN "$INSTDIR\\${EXENAME}"'));

console.log(`\nwave11: ${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
