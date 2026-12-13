; '별이 되는 일기' 설치 프로그램에 덧붙이는 NSIS 스크립트.
; electron-builder가 자기 템플릿(installer.nsi)보다 먼저 이 파일을 읽고,
; 아래 이름의 매크로(customInstallMode, customWelcomePage)가 있으면 템플릿 안의 정해진 자리에 끼워 넣습니다.
;
; 하는 일
;   1. 설치를 시작하면 이 컴퓨터에 남아 있는 '예전 별이 되는 일기'를 찾습니다.
;        - 설치 프로그램으로 깔았던 버전 (Windows 설정 > 앱 목록에 등록된 것)
;        - 설치하다 남은 폴더 (앱 목록에는 없는데 폴더만 남은 것)
;        - 설치 없이 쓰던 exe 하나짜리 버전 (1.0.x, 다운로드·바탕 화면의 StarDiary-<버전>.exe)
;   2. 찾은 게 있으면 첫 화면에서 고르게 합니다.
;        - 최신 버전으로 업데이트 (구버전을 지우고 새로 설치)
;        - 구버전만 지우기 (새 버전은 설치하지 않음)
;        - 구버전은 그대로 두고 새 버전만 설치 (앱 목록에 등록된 설치본이 없을 때만)
;      찾은 게 없으면 이 화면은 건너뜁니다. 조용히 설치(/S)할 때도 화면 없이 '업데이트'로 진행합니다.
;   3. 일기와 별(%APPDATA%\별이 되는 일기)은 어떤 걸 골라도 지우지 않습니다.
;
; 이 파일은 설치 프로그램과 제거 프로그램을 만들 때 둘 다 읽힙니다. 화면·함수는 설치 프로그램 쪽
; 매크로(customWelcomePage) 안에만 두어서 제거 프로그램에는 들어가지 않게 했습니다.
; (electron-builder는 NSIS 경고도 오류로 다루므로, 쓰지 않는 함수·변수가 생기면 빌드가 멈춥니다.)

!include LogicLib.nsh
!include FileFunc.nsh

; '모든 사용자용 / 나만 쓸 설치'를 고르는 화면을 건너뛰고 항상 '나만'(관리자 권한 없이) 설치합니다.
; 설치 폴더 기본값은 %LOCALAPPDATA%\Programs\StarDiary 이고, 앱 목록(HKCU)에 등록됩니다.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!macro customWelcomePage
  Var sdDialog
  Var sdRadioUpdate
  Var sdRadioRemove
  Var sdRadioKeep
  Var sdChoice          ; update | remove | keep
  Var sdHasInstall      ; "1" = 앱 목록에 등록된 설치본이 있음
  Var sdInstVer         ; 그 설치본의 버전
  Var sdInstDir         ; 그 설치본의 폴더
  Var sdUninst          ; 그 설치본의 제거 명령
  Var sdLeftoverDir     ; 앱 목록엔 없는데 남아 있는 설치 폴더
  Var sdDownloads       ; 다운로드 폴더
  Var sdPortableCount   ; 찾은 exe 하나짜리 버전 개수
  Var sdPortableList    ; 화면에 보여 줄 목록
  Var sdDeleteMode      ; sdScanDir: "1"이면 세지 않고 지움
  Var sdFailCount       ; 지우지 못한 개수

  Page custom sdChoosePageCreate sdChoosePageLeave

  ; ---------------------------------------------------------------------------
  ; 폴더 하나에서 StarDiary-<버전>.exe 를 찾습니다(하위 폴더는 보지 않음).
  ; 스택으로 폴더를 받습니다. $sdDeleteMode 가 "1"이면 세는 대신 지웁니다.
  ; 설치 프로그램(StarDiary-Setup-<버전>.exe)은 건너뜁니다.
  ; ---------------------------------------------------------------------------
  Function sdScanDir
    Exch $R9
    Push $R8
    Push $R7
    Push $R6
    ${If} $R9 != ""
      ClearErrors
      FindFirst $R8 $R7 "$R9\StarDiary-*.exe"
      ${DoWhile} $R7 != ""
        StrCpy $R6 $R7 15
        ${If} $R6 != "StarDiary-Setup"
          ${If} $sdDeleteMode == "1"
            ClearErrors
            Delete "$R9\$R7"
            ${If} ${Errors}
              IntOp $sdFailCount $sdFailCount + 1
            ${EndIf}
          ${Else}
            IntOp $sdPortableCount $sdPortableCount + 1
            ${If} $sdPortableCount <= 4
              StrCpy $sdPortableList "$sdPortableList$\r$\n      $R9\$R7"
            ${ElseIf} $sdPortableCount == 5
              StrCpy $sdPortableList "$sdPortableList$\r$\n      …"
            ${EndIf}
          ${EndIf}
        ${EndIf}
        FindNext $R8 $R7
      ${Loop}
      FindClose $R8
    ${EndIf}
    Pop $R6
    Pop $R7
    Pop $R8
    Pop $R9
  FunctionEnd

  ; ---------------------------------------------------------------------------
  ; 예전 별이 되는 일기 찾기
  ; ---------------------------------------------------------------------------
  Function sdDetect
    StrCpy $sdHasInstall "0"
    StrCpy $sdLeftoverDir ""
    StrCpy $sdPortableCount 0
    StrCpy $sdPortableList ""
    StrCpy $sdDeleteMode "0"
    StrCpy $sdFailCount 0

    ; 1) 앱 목록에 등록된 설치본(electron-builder가 쓰는 레지스트리 키)
    ReadRegStr $sdUninst HKCU "${UNINSTALL_REGISTRY_KEY}" UninstallString
    ReadRegStr $sdInstVer HKCU "${UNINSTALL_REGISTRY_KEY}" DisplayVersion
    ReadRegStr $sdInstDir HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${If} $sdUninst != ""
      StrCpy $sdHasInstall "1"
    ${ElseIf} ${FileExists} "$LOCALAPPDATA\Programs\${APP_FILENAME}\${APP_EXECUTABLE_FILENAME}"
      ; 2) 등록은 없는데 기본 설치 폴더에 앱이 남아 있음
      StrCpy $sdLeftoverDir "$LOCALAPPDATA\Programs\${APP_FILENAME}"
    ${EndIf}

    ; 3) 설치 없이 쓰던 exe. 다운로드 폴더는 사용자가 옮겼을 수 있어서 Windows에 물어봅니다.
    System::Call 'shell32::SHGetKnownFolderPath(g "{374DE290-123F-4565-9164-39C4925E467B}", i 0, p 0, *p .r1) i .r0'
    ${If} $0 == 0
      System::Call '*$1(&w${NSIS_MAX_STRLEN} .s)'
      Pop $sdDownloads
      System::Call 'ole32::CoTaskMemFree(p r1)'
    ${Else}
      StrCpy $sdDownloads "$PROFILE\Downloads"
    ${EndIf}
    Push $sdDownloads
    Call sdScanDir
    ${If} $DESKTOP != $sdDownloads
      Push $DESKTOP
      Call sdScanDir
    ${EndIf}
  FunctionEnd

  ; ---------------------------------------------------------------------------
  ; 켜져 있는 별이 되는 일기를 닫습니다. 켜져 있으면 파일이 잠겨 지울 수 없고,
  ; 옛 버전이 '하나만 실행' 잠금을 쥐고 있어 새 버전을 켜도 옛 창만 앞으로 나옵니다.
  ; ---------------------------------------------------------------------------
  Function sdCloseRunningApp
    nsExec::Exec `"$SYSDIR\cmd.exe" /C tasklist /FI "IMAGENAME eq ${APP_EXECUTABLE_FILENAME}" /FO CSV /NH | "$SYSDIR\findstr.exe" /I /C:"${APP_EXECUTABLE_FILENAME}"`
    Pop $0
    ${If} $0 == 0
      MessageBox MB_OKCANCEL|MB_ICONINFORMATION "별이 되는 일기가 켜져 있어요.$\r$\n확인을 누르면 앱을 닫고 계속해요. 쓰던 글은 저장돼 있어요." IDOK sdCloseNow
      Quit
      sdCloseNow:
      ; 먼저 정상 종료를 요청하고, 그래도 남아 있으면 강제로 닫습니다.
      nsExec::Exec `"$SYSDIR\cmd.exe" /C taskkill /IM "${APP_EXECUTABLE_FILENAME}"`
      Pop $0
      Sleep 1500
      nsExec::Exec `"$SYSDIR\cmd.exe" /C taskkill /F /IM "${APP_EXECUTABLE_FILENAME}"`
      Pop $0
      ; exe 하나짜리 버전은 앱이 닫힌 뒤 임시 폴더를 정리하고 끝납니다. 그 시간을 줍니다.
      Sleep 2000
    ${EndIf}
  FunctionEnd

  ; ---------------------------------------------------------------------------
  ; 앱 목록에 등록된 설치본을 조용히(/S) 지웁니다. 일기(앱 데이터)는 남깁니다(/KEEP_APP_DATA).
  ; electron-builder가 업데이트 때 옛 버전을 지우는 방법과 같습니다: 제거 프로그램을 임시 폴더에
  ; 복사해 '_?=설치 폴더'로 실행하면 끝날 때까지 기다릴 수 있습니다.
  ; ---------------------------------------------------------------------------
  Function sdUninstallRegistered
    InitPluginsDir
    Push $sdUninst
    Call GetInQuotes
    Pop $0
    ${If} $0 == ""
      StrCpy $0 $sdUninst
    ${EndIf}
    ${If} $sdInstDir == ""
      ${GetParent} $0 $sdInstDir
    ${EndIf}
    ClearErrors
    CopyFiles /SILENT "$0" "$PLUGINSDIR\old-uninstaller.exe"
    ExecWait '"$PLUGINSDIR\old-uninstaller.exe" /S /KEEP_APP_DATA /currentuser _?=$sdInstDir' $1
    ${If} ${Errors}
    ${OrIf} $1 != 0
      IntOp $sdFailCount $sdFailCount + 1
    ${Else}
      ; '_?=' 방식으로 실행하면 제거 프로그램 파일 자신과 빈 폴더가 남습니다.
      Delete "$0"
      RMDir "$sdInstDir"
    ${EndIf}
  FunctionEnd

  ; ---------------------------------------------------------------------------
  ; 첫 화면: 무엇을 찾았는지 보여 주고 고르게 합니다. 아무것도 없으면 화면을 건너뜁니다.
  ; ---------------------------------------------------------------------------
  Function sdChoosePageCreate
    Call sdDetect
    StrCpy $sdChoice "update"
    ${If} $sdHasInstall != "1"
    ${AndIf} $sdLeftoverDir == ""
    ${AndIf} $sdPortableCount == 0
      Abort
    ${EndIf}

    !insertmacro MUI_HEADER_TEXT "이미 있는 별이 되는 일기를 찾았어요" "어떻게 할지 골라 주세요."

    nsDialogs::Create 1018
    Pop $sdDialog
    ${If} $sdDialog == error
      Abort
    ${EndIf}

    StrCpy $0 ""
    ${If} $sdHasInstall == "1"
      StrCpy $0 "설치되어 있는 버전: $sdInstVer$\r$\n"
    ${EndIf}
    ${If} $sdLeftoverDir != ""
      StrCpy $0 "$0설치하다 남은 폴더: $sdLeftoverDir$\r$\n"
    ${EndIf}
    ${If} $sdPortableCount > 0
      StrCpy $0 "$0설치 없이 쓰던 exe 파일 $sdPortableCount개:$sdPortableList$\r$\n"
    ${EndIf}
    ${NSD_CreateLabel} 0 0 100% 58u "$0"
    Pop $1

    ${NSD_CreateRadioButton} 0 62u 100% 12u "최신 버전(${VERSION})으로 업데이트 (구버전을 지우고 새로 설치)"
    Pop $sdRadioUpdate
    ${NSD_CreateRadioButton} 0 76u 100% 12u "구버전만 지우기 (새 버전은 설치하지 않음)"
    Pop $sdRadioRemove
    StrCpy $sdRadioKeep ""
    ${If} $sdHasInstall != "1"
      ${NSD_CreateRadioButton} 0 90u 100% 12u "구버전은 그대로 두고 새 버전만 설치"
      Pop $sdRadioKeep
    ${EndIf}
    ${NSD_Check} $sdRadioUpdate

    ${NSD_CreateLabel} 0 108u 100% 30u "일기와 별은 어떤 걸 골라도 그대로 남아요.$\r$\n설치한 뒤에는 Windows 설정의 앱 목록에 '별이 되는 일기'로 보이고, 거기서 지울 수 있어요."
    Pop $1

    nsDialogs::Show
  FunctionEnd

  Function sdChoosePageLeave
    ${NSD_GetState} $sdRadioRemove $0
    ${If} $0 == ${BST_CHECKED}
      StrCpy $sdChoice "remove"
    ${ElseIf} $sdRadioKeep != ""
      ${NSD_GetState} $sdRadioKeep $0
      ${If} $0 == ${BST_CHECKED}
        StrCpy $sdChoice "keep"
      ${EndIf}
    ${EndIf}

    Call sdCloseRunningApp

    ${If} $sdChoice != "keep"
      ; exe 하나짜리 버전과 남은 폴더를 지웁니다. (등록된 설치본은 '업데이트'면 electron-builder가
      ; 설치 직전에 지우고, '지우기만'이면 아래에서 지웁니다.)
      StrCpy $sdDeleteMode "1"
      StrCpy $sdFailCount 0
      Push $sdDownloads
      Call sdScanDir
      ${If} $DESKTOP != $sdDownloads
        Push $DESKTOP
        Call sdScanDir
      ${EndIf}
      ${If} $sdLeftoverDir != ""
        RMDir /r $sdLeftoverDir
        Delete "$DESKTOP\${PRODUCT_NAME}.lnk"
        Delete "$SMPROGRAMS\${PRODUCT_NAME}.lnk"
      ${EndIf}
    ${EndIf}

    ${If} $sdChoice == "remove"
      ${If} $sdHasInstall == "1"
        Call sdUninstallRegistered
      ${EndIf}
      ${If} $sdFailCount > 0
        MessageBox MB_OK|MB_ICONEXCLAMATION "구버전을 지웠지만 $sdFailCount개는 지우지 못했어요.$\r$\n다른 프로그램이 쓰고 있을 수 있어요. 컴퓨터를 다시 켠 뒤 한 번 더 실행해 주세요."
      ${Else}
        MessageBox MB_OK|MB_ICONINFORMATION "구버전을 지웠어요.$\r$\n일기와 별은 그대로 남아 있어서, 다시 설치하면 이어서 쓸 수 있어요."
      ${EndIf}
      Quit
    ${EndIf}

    ${If} $sdFailCount > 0
      MessageBox MB_OK|MB_ICONEXCLAMATION "구버전 exe $sdFailCount개는 지우지 못했어요. 설치는 계속할게요."
    ${EndIf}
  FunctionEnd
!macroend

; ── 제거할 때: '컴퓨터 켤 때 같이 켜기'로 등록한 시작 항목도 같이 지웁니다 ──
; (새 버전으로 덮어 까는 중에는 지우지 않아요. 켜 둔 설정이 그대로 이어지게)
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "StarDiary"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "StarDiary"
  ${endIf}
!macroend
