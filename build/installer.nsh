; Ойын қосулы тұрса, орнату не жою алдында жабуды сұрайды.
; PowerShell-сіз жұмыс істейді: кейбір компьютерлерде ол шектелген.
!macro customCheckAppRunning
  !insertmacro albastyFind
  ${if} $R0 == 0
    MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "$(appRunning)" /SD IDOK IDOK +2
    Quit
    DetailPrint "$(appClosing)"
    nsExec::Exec `"$SYSDIR\taskkill.exe" /F /T /IM "${APP_EXECUTABLE_FILENAME}"`
    Pop $R0
    Sleep 1200
  ${endIf}
!macroend

!macro albastyFind
  nsExec::Exec `"$SYSDIR\cmd.exe" /C tasklist /FI "IMAGENAME eq ${APP_EXECUTABLE_FILENAME}" /NH | "$SYSDIR\find.exe" /I "${APP_EXECUTABLE_FILENAME}"`
  Pop $R0
!macroend
