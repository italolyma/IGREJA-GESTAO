Unicode true
!include "MUI2.nsh"
!define NOME "Painel da Mídia IASD"
!define VER "1.7.0"
!define CHAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\PainelMidiaIASD"
Name "${NOME}"
OutFile "dist\Painel-da-Midia-IASD-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\PainelMidiaIASD"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "build\icon.ico"
!define MUI_UNICON "build\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\PainelMidia.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir o Painel da Mídia agora"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"
VIProductVersion "1.7.0.0"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "ProductName" "${NOME}"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileDescription" "Instalador do ${NOME}"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileVersion" "${VER}"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "CompanyName" "IASD Central de Imperatriz"
Section
  nsExec::Exec 'taskkill /F /IM PainelMidia.exe'
  SetOutPath "$INSTDIR"
  File /r "dist\win-unpacked\*.*"
  File "build\icon.ico"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortcut "$DESKTOP\Painel da Mídia.lnk" "$INSTDIR\PainelMidia.exe" "" "$INSTDIR\icon.ico"
  CreateShortcut "$SMPROGRAMS\Painel da Mídia.lnk" "$INSTDIR\PainelMidia.exe" "" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${CHAVE}" "DisplayName" "${NOME}"
  WriteRegStr HKCU "${CHAVE}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${CHAVE}" "Publisher" "IASD Central de Imperatriz"
  WriteRegStr HKCU "${CHAVE}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${CHAVE}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegDWORD HKCU "${CHAVE}" "NoModify" 1
  WriteRegDWORD HKCU "${CHAVE}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM PainelMidia.exe'
  Delete "$DESKTOP\Painel da Mídia.lnk"
  Delete "$SMPROGRAMS\Painel da Mídia.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${CHAVE}"
SectionEnd
