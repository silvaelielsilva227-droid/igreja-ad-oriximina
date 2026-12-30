; Cria a pasta da igreja junto com a instalação (e um atalho na área de trabalho).
; Ao desinstalar, só o atalho sai: os arquivos da igreja ficam guardados.
!macro customInstall
  SetShellVarContext current
  CreateDirectory "$DOCUMENTS\AD Oriximiná"
  CreateDirectory "$DOCUMENTS\AD Oriximiná\Membros"
  CreateDirectory "$DOCUMENTS\AD Oriximiná\História da igreja"
  CreateDirectory "$DOCUMENTS\AD Oriximiná\Patrimônio"
  CreateDirectory "$DOCUMENTS\AD Oriximiná\Financeiro"
  CreateDirectory "$DOCUMENTS\AD Oriximiná\Cultos"
  CreateDirectory "$DOCUMENTS\AD Oriximiná\Eventos"
  CreateDirectory "$DOCUMENTS\AD Oriximiná\Backup"
  CreateShortCut "$DESKTOP\Pasta AD Oriximiná.lnk" "$DOCUMENTS\AD Oriximiná"
  ${if} $installMode == "all"
    SetShellVarContext all
  ${endif}
!macroend
!macro customUnInstall
  SetShellVarContext current
  Delete "$DESKTOP\Pasta AD Oriximiná.lnk"
!macroend
