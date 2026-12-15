/*
  별이 되는 일기 - 페이지와 앱 사이의 작은 창구 (preload)

  페이지(app/index.html)는 보안을 위해 컴퓨터 파일이나 알림 기능에 직접 손댈 수 없습니다(sandbox).
  그래서 꼭 필요한 일만 이름 붙여 열어 둡니다. 페이지에서는 window.starApp 으로 보입니다.
    getSettings()       잠들기 전 알림, 작업 표시줄에 남기, 컴퓨터 켤 때 켜기, 자동 백업 설정 읽기
    setSettings(바꿀것) 위 설정 바꾸기(앱이 값을 다시 확인하고 저장한 뒤, 저장된 설정을 돌려줌)
    report({lastDay})   마지막으로 일기를 쓴 날 알려 주기(알림을 띄울지 정할 때 씀)
    backup(별병 글)     별병을 문서\별이 되는 일기\자동 별병 폴더에 저장
    openBackupFolder()  그 폴더 열기
    onCommand(함수)     앱이 페이지에 시킬 일 받기(알림이나 작업 표시줄 메뉴의 '일기 쓰기' → 'compose')
    getGfx()            지금 그래픽 카드로 그리는지({ gpu, level, canRetry })
    retryGpu()          그래픽 카드를 다시 켜 보도록 앱을 새로 켜기
    getUpdate()         업데이트 상태 읽기({ state, version, percent, current })
    checkUpdate()       새 버전이 있는지 지금 확인
    downloadUpdate()    새 버전 받기(다 받으면 앱이 닫히고 설치된 뒤 다시 켜짐)
    onUpdate(함수)      업데이트 상태가 바뀔 때마다 받기
*/
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('starApp', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: patch => ipcRenderer.invoke('settings:set', patch),
  report: info => ipcRenderer.send('report', info),
  backup: data => ipcRenderer.invoke('backup', data),
  openBackupFolder: () => ipcRenderer.invoke('backup:open'),
  getGfx: () => ipcRenderer.invoke('gfx:get'),
  retryGpu: () => ipcRenderer.invoke('gfx:retry'),
  getUpdate: () => ipcRenderer.invoke('update:get'),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  onUpdate: fn => {
    ipcRenderer.removeAllListeners('update');
    ipcRenderer.on('update', (e, st) => fn(st && typeof st === 'object' ? st : null));
  },
  onCommand: fn => {
    ipcRenderer.removeAllListeners('command');
    ipcRenderer.on('command', (e, cmd) => fn(String(cmd)));
  }
});
