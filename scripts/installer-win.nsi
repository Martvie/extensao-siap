!include "MUI2.nsh"

Name "SIAP - Sincronizador de Frequência (__VERSION__)"
OutFile "siap-frequencia-win.exe"
InstallDir "$LOCALAPPDATA\SIAP-Frequencia"
RequestExecutionLevel user

!define EXT_ID "__EXT_ID__"
!define EXT_VERSION "__VERSION__"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "PortugueseBR"

Section "Instalar Extensão"
  SetOutPath "$INSTDIR"
  File "siap-frequencia.crx"

  ; Registra para Google Chrome (usuário atual, sem exigir admin)
  WriteRegStr HKCU "Software\Google\Chrome\Extensions\${EXT_ID}" "path" "$INSTDIR\siap-frequencia.crx"
  WriteRegStr HKCU "Software\Google\Chrome\Extensions\${EXT_ID}" "version" "${EXT_VERSION}"

  ; Registra para Microsoft Edge (usuário atual)
  WriteRegStr HKCU "Software\Microsoft\Edge\Extensions\${EXT_ID}" "path" "$INSTDIR\siap-frequencia.crx"
  WriteRegStr HKCU "Software\Microsoft\Edge\Extensions\${EXT_ID}" "version" "${EXT_VERSION}"

  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SIAPFrequencia" "DisplayName" "SIAP - Sincronizador de Frequência"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SIAPFrequencia" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
SectionEnd

Section "Uninstall"
  DeleteRegKey HKCU "Software\Google\Chrome\Extensions\${EXT_ID}"
  DeleteRegKey HKCU "Software\Microsoft\Edge\Extensions\${EXT_ID}"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SIAPFrequencia"
  Delete "$INSTDIR\siap-frequencia.crx"
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR"
SectionEnd