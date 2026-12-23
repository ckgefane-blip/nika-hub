; NIKA AI HUB — NSIS installer script
; Per-user install ($LOCALAPPDATA\Programs\NIKA AI HUB), no admin needed.
; Build AFTER electron-builder produces dist\win-unpacked (logo already
; embedded in the App exe BEFORE packaging). MUI_ICON must be defined
; BEFORE the MUI2 include or NSIS silently uses its default globe icon.
; NEVER modify the Setup exe after makensis compiles it — any post-edit
; breaks the NSIS integrity CRC and Windows refuses the installer.
; Paths are overridable: makensis -DUNPACKED=... -DOUTFILE=... -DICON=...

Unicode True
!ifndef ICON
  !define ICON "icon.ico"
!endif
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!include "MUI2.nsh"
!include "LogicLib.nsh"

!define APPNAME "NIKA AI HUB"
!define APPVERSION "1.0.0-rc.54"
!define /date INSTALLDATE "%Y%m%d"
; EstimatedSize KB = unpacked payload (measured du -sk win-unpacked); update per release. Standard for all OTSI installers incl. Studio.
!define ESTIMATEDSIZE_KB 369920
!define PUBLISHER "OTSI Ltd"
!define EXENAME "NIKA AI HUB.exe"
!ifndef UNPACKED
  !define UNPACKED "..\dist\win-unpacked"
!endif
!ifndef OUTFILE
  !define OUTFILE "..\release\NIKA-AI-HUB-Setup-${APPVERSION}.exe"
!endif

Name "${APPNAME}"
OutFile "${OUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\NIKA AI HUB"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "${APPNAME} ${APPVERSION} - ${PUBLISHER} - $(BrandSub)"
; Setup exe metadata (Properties > Details): owner/publisher OTSI Ltd.
VIProductVersion "1.0.0.54"
VIFileVersion "1.0.0.54"
VIAddVersionKey "CompanyName" "${PUBLISHER}"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "${APPNAME} Setup - private gateway for Jael"
VIAddVersionKey "LegalCopyright" "Copyright (C) ${PUBLISHER}"
VIAddVersionKey "OriginalFilename" "NIKA-AI-HUB-Setup-${APPVERSION}.exe"
VIAddVersionKey "ProductVersion" "${APPVERSION}"
VIAddVersionKey "FileVersion" "${APPVERSION}"

!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXENAME}"
!define MUI_FINISHPAGE_RUN_TEXT "$(StartNow)"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH
; --- 10 installer languages (same set as App) ---
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "SpanishInternational"
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "Arabic"
!insertmacro MUI_LANGUAGE "SimpChinese"
!insertmacro MUI_LANGUAGE "Hindi"
!insertmacro MUI_LANGUAGEEX "${__FILEDIR__}/lang" "Yoruba" ; fixed custom Yoruba (upstream .nsh has unquoted string)
; Custom strings per language (welcome/finish/closing/branding)
LangString BrandSub ${LANG_ENGLISH} "private gateway for Jael"
LangString BrandSub ${LANG_RUSSIAN} "частный шлюз для Jael"
LangString BrandSub ${LANG_SPANISHINTERNATIONAL} "pasarela privada para Jael"
LangString BrandSub ${LANG_FRENCH} "passerelle privée pour Jael"
LangString BrandSub ${LANG_GERMAN} "privates Gateway für Jael"
LangString BrandSub ${LANG_PORTUGUESEBR} "gateway privado para o Jael"
LangString BrandSub ${LANG_ARABIC} "بوابة خاصة لـ Jael"
LangString BrandSub ${LANG_SIMPCHINESE} "Jael 私有网关"
LangString BrandSub ${LANG_HINDI} "Jael के लिए निजी गेटवे"
LangString BrandSub ${LANG_YORUBA} "ẹnu-ọ̀nà aládàáni fún Jael"
LangString StartNow ${LANG_ENGLISH} "Start NIKA AI HUB now"
LangString StartNow ${LANG_RUSSIAN} "Запустить NIKA AI HUB сейчас"
LangString StartNow ${LANG_SPANISHINTERNATIONAL} "Iniciar NIKA AI HUB ahora"
LangString StartNow ${LANG_FRENCH} "Démarrer NIKA AI HUB maintenant"
LangString StartNow ${LANG_GERMAN} "NIKA AI HUB jetzt starten"
LangString StartNow ${LANG_PORTUGUESEBR} "Iniciar o NIKA AI HUB agora"
LangString StartNow ${LANG_ARABIC} "تشغيل NIKA AI HUB الآن"
LangString StartNow ${LANG_SIMPCHINESE} "立即启动 NIKA AI HUB"
LangString StartNow ${LANG_HINDI} "NIKA AI HUB अभी शुरू करें"
LangString StartNow ${LANG_YORUBA} "Bẹ̀rẹ̀ NIKA AI HUB nísinsìnyí"
LangString ClosingHub ${LANG_ENGLISH} "Closing running NIKA AI HUB before installing..."
LangString ClosingHub ${LANG_RUSSIAN} "Закрытие работающего NIKA AI HUB перед установкой..."
LangString ClosingHub ${LANG_SPANISHINTERNATIONAL} "Cerrando NIKA AI HUB en ejecución antes de instalar..."
LangString ClosingHub ${LANG_FRENCH} "Fermeture de NIKA AI HUB en cours avant l'installation..."
LangString ClosingHub ${LANG_GERMAN} "Laufendes NIKA AI HUB wird vor der Installation geschlossen..."
LangString ClosingHub ${LANG_PORTUGUESEBR} "Fechando o NIKA AI HUB em execução antes de instalar..."
LangString ClosingHub ${LANG_ARABIC} "إغلاق NIKA AI HUB قيد التشغيل قبل التثبيت..."
LangString ClosingHub ${LANG_SIMPCHINESE} "安装前正在关闭运行中的 NIKA AI HUB..."
LangString ClosingHub ${LANG_HINDI} "इंस्टॉल करने से पहले चल रहा NIKA AI HUB बंद किया जा रहा है..."
LangString ClosingHub ${LANG_YORUBA} "Ń pa NIKA AI HUB tó ń ṣiṣẹ́ dé ṣáájú fífi sípò..."
LangString DataKept ${LANG_ENGLISH} "NIKA AI HUB closed. Your data is preserved."
LangString DataKept ${LANG_RUSSIAN} "NIKA AI HUB закрыт. Ваши данные сохранены."
LangString DataKept ${LANG_SPANISHINTERNATIONAL} "NIKA AI HUB cerrado. Sus datos se conservan."
LangString DataKept ${LANG_FRENCH} "NIKA AI HUB fermé. Vos données sont préservées."
LangString DataKept ${LANG_GERMAN} "NIKA AI HUB geschlossen. Ihre Daten bleiben erhalten."
LangString DataKept ${LANG_PORTUGUESEBR} "NIKA AI HUB fechado. Seus dados foram preservados."
LangString DataKept ${LANG_ARABIC} "تم إغلاق NIKA AI HUB. تم الحفاظ على بياناتك."
LangString DataKept ${LANG_SIMPCHINESE} "NIKA AI HUB 已关闭。您的数据已保留。"
LangString DataKept ${LANG_HINDI} "NIKA AI HUB बंद हो गया। आपका डेटा सुरक्षित है।"
LangString DataKept ${LANG_YORUBA} "NIKA AI HUB ti pa dé. A pa dátà rẹ mọ́."

; ---------------------------------------------------------------------------
; Upgrade lock fix (rc.7): the App closes to the system tray, so it is
; usually still running when a new Setup starts, and Windows then refuses
; to overwrite the locked exe ("Error opening file for writing").
; Close ONLY the Hub image before extracting: graceful taskkill first
; (WM_CLOSE), wait, then force if the tray app is still alive, wait until
; the process is really gone. Owner data lives in the per-user app-data
; folder (outside $INSTDIR) and is never touched here.
; ---------------------------------------------------------------------------
!macro CloseRunningHub UN
Function ${UN}CloseRunningHub
  Push $0
  Push $1
  Push $2
  ; rc.47: nsExec runs console tools (cmd/tasklist/taskkill) HIDDEN.
  ; Plain ExecWait flashes a visible console window per call, and this
  ; function polls in a loop and runs twice per install, so owners saw
  ; many PowerShell/console windows during reinstall/update. nsExec
  ; captures output with no window at all. $0 = exit code, $2 = output.
  ; Is the Hub running at all? (tray instance included: same image name)
  nsExec::ExecToStack '"$SYSDIR\cmd.exe" /c tasklist /FI "IMAGENAME eq ${EXENAME}" /NH | find /I "${EXENAME}" >nul'
  Pop $0
  Pop $2
  ${If} $0 == 0
    DetailPrint "$(ClosingHub)"
    ; 1) Graceful close request (no /F). NEVER /T: in-app update launches
    ;    Setup from the Hub, so /T (kill process tree) kills Setup itself
    ;    before it installs. /IM alone kills every Hub process (same image);
    ;    Setup has a different image name and survives.
    nsExec::ExecToStack '"$SYSDIR\taskkill.exe" /IM "${EXENAME}"'
    Pop $0
    Pop $2
    Sleep 2000
    ; 2) Still alive (close-to-tray intercepts WM_CLOSE)? Force it,
    ;    repeatedly, until the image is really gone (max ~30 s) so the
    ;    exe/port locks are released before extraction and relaunch.
    StrCpy $1 0
    ${Do}
      nsExec::ExecToStack '"$SYSDIR\cmd.exe" /c tasklist /FI "IMAGENAME eq ${EXENAME}" /NH | find /I "${EXENAME}" >nul'
      Pop $0
      Pop $2
      ${If} $0 != 0
        ${ExitDo}
      ${EndIf}
      nsExec::ExecToStack '"$SYSDIR\taskkill.exe" /F /IM "${EXENAME}"'
      Pop $0
      Pop $2
      Sleep 1000
      IntOp $1 $1 + 1
    ${LoopWhile} $1 < 30
    DetailPrint "$(DataKept)"
  ${EndIf}
  Pop $2
  Pop $1
  Pop $0
FunctionEnd
!macroend
!insertmacro CloseRunningHub ""
!insertmacro CloseRunningHub "un."

Function .onInit
  !insertmacro MUI_LANGDLL_DISPLAY
  Call CloseRunningHub
FunctionEnd

Function un.onInit
  Call un.CloseRunningHub
FunctionEnd

Section "Install"
  ; Belt and braces: user may have relaunched the Hub from the tray
  ; while sitting on the Welcome/Directory pages.
  Call CloseRunningHub
  SetOutPath "$INSTDIR"
  File /r "${UNPACKED}/*.*"

  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "DisplayVersion" "${APPVERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "Comments" "${APPNAME} by ${PUBLISHER} - private gateway for Jael"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "DisplayIcon" "$INSTDIR\${EXENAME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "URLInfoAbout" "https://otsi.cc"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "EstimatedSize" ${ESTIMATEDSIZE_KB}
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "InstallDate" "${INSTALLDATE}"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB" "NoRepair" 1
  FileOpen $4 "$INSTDIR\.nika-ai-hub-install" w
  FileWrite $4 "${APPNAME} ${APPVERSION} by ${PUBLISHER}"
  FileClose $4
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  ; Chosen installer language -> App first launch adopts it.
  StrCpy $2 "en"
  ${If} $LANGUAGE == 1049
    StrCpy $2 "ru"
  ${ElseIf} $LANGUAGE == 3082
    StrCpy $2 "es"
  ${ElseIf} $LANGUAGE == 1036
    StrCpy $2 "fr"
  ${ElseIf} $LANGUAGE == 1031
    StrCpy $2 "de"
  ${ElseIf} $LANGUAGE == 1046
    StrCpy $2 "pt"
  ${ElseIf} $LANGUAGE == 1025
    StrCpy $2 "ar"
  ${ElseIf} $LANGUAGE == 2052
    StrCpy $2 "zh"
  ${ElseIf} $LANGUAGE == 1081
    StrCpy $2 "hi"
  ${ElseIf} $LANGUAGE == 1130
    StrCpy $2 "yo"
  ${EndIf}
  FileOpen $3 "$INSTDIR\installer-language.txt" w
  FileWrite $3 $2
  FileClose $3
  WriteRegStr HKCU "Software\NIKA AI HUB" "InstallerLanguage" $2
  WriteRegDWORD HKCU "Software\NIKA AI HUB" "InstallerLanguageId" $LANGUAGE

  CreateShortcut "$DESKTOP\NIKA AI HUB.lnk" "$INSTDIR\${EXENAME}" "" "$INSTDIR\${EXENAME}"
  CreateDirectory "$SMPROGRAMS\NIKA AI HUB"
  CreateShortcut "$SMPROGRAMS\NIKA AI HUB\NIKA AI HUB.lnk" "$INSTDIR\${EXENAME}" "" "$INSTDIR\${EXENAME}"
  CreateShortcut "$SMPROGRAMS\NIKA AI HUB\Uninstall.lnk" "$INSTDIR\Uninstall.exe" "" "$INSTDIR\${EXENAME}"
  ; In-app update runs Setup silently (/S), which skips the finish page
  ; and its "Start now" checkbox — so a silent install must relaunch the
  ; Hub itself, or the App closes for the update and never reopens.
  ; Data lives outside $INSTDIR and is preserved across the upgrade.
  ${If} ${Silent}
    DetailPrint "Reopening NIKA AI HUB..."
    Exec '"$INSTDIR\${EXENAME}"'
  ${EndIf}
SectionEnd

Section "Uninstall"
  Call un.CloseRunningHub
  ; Safety: never RMDir /r a folder that is not a NIKA AI HUB install
  ; (e.g. user pointed Setup at an existing unrelated folder).
  IfFileExists "$INSTDIR\.nika-ai-hub-install" un_marker_ok 0
    MessageBox MB_OK|MB_ICONSTOP "This folder is not a NIKA AI HUB installation (marker missing). Uninstall stopped; nothing was deleted."
    Abort
  un_marker_ok:
  ; App files only. Owner data (database, vault, Jael token) lives in
  ; the per-user app-data folder and is deliberately NOT deleted here.
  RMDir /r "$INSTDIR"
  Delete "$DESKTOP\NIKA AI HUB.lnk"
  RMDir /r "$SMPROGRAMS\NIKA AI HUB"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\NIKA AI HUB"
SectionEnd
