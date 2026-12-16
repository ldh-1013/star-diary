/*
  별이 되는 일기 - 데스크톱 앱의 시작점 (Electron 메인 프로세스)

  하는 일
  1. 창 하나를 만들고 app/index.html(밤하늘 일기장)을 띄웁니다.
     페이지는 웹 버전과 같은 코드이고, 글꼴도 app/fonts 안에 들어 있어 인터넷 없이 열립니다.
  2. 일기는 페이지의 localStorage 에 저장됩니다.
     Electron 은 이 저장소를 %APPDATA%\별이 되는 일기 폴더에 보관하므로
     exe 를 다른 폴더로 옮겨도, 껐다 켜도 일기가 그대로 남습니다.
  3. 보안: 페이지는 Node 기능에 접근할 수 없고(sandbox), 외부 주소로 이동하거나 새 창을 열 수 없습니다.
  4. 한 번에 하나만 켜집니다. 이미 켜져 있으면 그 창을 앞으로 가져옵니다.
  5. F11 로 전체 화면을 켜고 끕니다.
  6. 별병(.stars): 설치하면 .stars 파일이 이 앱과 연결됩니다. 별병 파일을 두 번 누르면
     앱이 켜지거나(이미 켜져 있으면 그 창이) 파일을 읽어 페이지의 window.__openJar 로 넘깁니다.
     페이지에서 '별 담기'를 누르면 저장 창이 '문서' 폴더에서 열립니다.

  7. 기록과 자가 복구(1.1.1): 켜질 때마다 무슨 일이 있었는지 %APPDATA%\별이 되는 일기\logs\main.log 에
     짧게 남깁니다(일기 내용은 적지 않음).
     어떤 컴퓨터는 그래픽카드 드라이버와 크로미움의 '하드웨어 가속'이 맞지 않아, 창이 하얗게 뜬 채
     '응답 없음'으로 멈춥니다. 그래서 켜질 때 그래픽 가속을 쓰다가 문제가 보이면
     (창이 15초 넘게 응답 없음 / 화면이 하얗게 비어 있음 / 그리는 프로세스가 죽음 / 지난번 실행이 끝까지 못 켜짐)
     그 컴퓨터에서는 가속을 끄고 스스로 다시 켭니다. 이 결정은 gpu-off.json 파일에 남아 다음부터 계속 적용됩니다.
     직접 끄고 싶으면 %APPDATA%\별이 되는 일기 폴더에 disable-gpu 라는 빈 파일을 만들면 됩니다.

  8. 잠들기 전 알림, 작업 표시줄에 남기, 컴퓨터 켤 때 켜기, 자동 별병 백업(1.2.0)
     설정은 %APPDATA%\별이 되는 일기\settings.json 에 둡니다. 페이지의 설정 창에서 직접 켜고 끕니다.
     - 잠들기 전 알림: 정한 시각이 지났는데 그날 일기가 없으면 Windows 알림을 하루 한 번 띄웁니다.
       앱이 켜져 있어야 하므로, 창을 닫아도 알림을 받으려면 '창을 닫아도 알림 받기'를 켭니다.
     - 창을 닫아도 알림 받기(tray): 창을 닫으면 끄지 않고 작업 표시줄 오른쪽 아이콘으로 숨깁니다.
     - 컴퓨터 켤 때 같이 켜기(login): 로그인할 때 창 없이 조용히(--hidden) 켜집니다. 켜면 tray 도 함께 켜집니다.
     - 자동 별병 백업: 페이지가 일주일에 한 번 별병을 만들어 넘기면 문서\별이 되는 일기\자동 별병 폴더에
       '별병-날짜.stars' 로 저장하고, 가장 최근 8개만 남깁니다.

  9. 버튼 하나로 업데이트, 부드러운 화면(1.2.1)
     - 업데이트: GitHub 릴리스(ldh-1013/star-diary)에 올라온 latest.yml 을 보고 새 버전이 있는지 확인합니다.
       켜진 뒤 20초, 그 뒤로는 6시간마다 조용히 확인하고, 페이지의 설정 창에서 직접 확인할 수도 있습니다.
       '업데이트'를 누르면 새 설치 파일을 받아(받는 동안 몇 %인지 페이지에 알려 줌) 내용이 맞는지 확인한 뒤,
       앱을 닫고 화면 없이 설치하고 다시 켭니다. 일기는 %APPDATA% 에 있어 그대로 남습니다.
       저장소가 공개(public)여야 설치된 앱이 로그인 없이 새 버전을 찾을 수 있습니다.
     - 그래픽 카드 다시 써 보기: 예전 버전에서 멈춘 적이 있어 그래픽 가속을 꺼 둔 컴퓨터도,
       새 버전이 처음 켜질 때 한 번은 다시 가속을 켜 봅니다(그 사이 원인이 고쳐졌을 수 있어서).
       또 멈추면 지금처럼 안전장치가 다시 끕니다. 설정 창의 '그래픽 카드로 다시 그리기'로 직접 해 볼 수도 있습니다.
       직접 만든 disable-gpu 파일이 있으면 다시 켜 보지 않습니다.

  --smoke-test <폴더> 로 실행하면(빌드 확인용) 임시 저장소에서 일기를 하나 써 보고,
  별병에 담아 저장하고, 별 12개가 든 별병을 열어 풀어놓은 뒤 화면을 PNG 로 찍고
  결과를 result.json 에 적고 스스로 꺼집니다. 평소 사용에는 쓰이지 않습니다.
*/
const { app, BrowserWindow, Menu, session, ipcMain, Tray, Notification, nativeImage, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const smokeIdx = process.argv.indexOf('--smoke-test');
const smokeDir = smokeIdx > -1 ? path.resolve(process.argv[smokeIdx + 1] || 'smoke') : null;
if (smokeDir) {
  fs.mkdirSync(smokeDir, { recursive: true });
  app.setPath('userData', path.join(smokeDir, 'data')); // 확인용 일기는 실제 일기와 섞이지 않게 따로 저장
}


/* ── 기록(log) ──────────────────────────────────────────
   문제가 생겼을 때 원인을 알 수 있도록 '언제 무엇이 일어났는지'만 한 줄씩 적습니다.
   파일이 너무 커지지 않게 뒤쪽 400줄만 남깁니다. 기록이 실패해도 앱은 그대로 동작합니다. */
let logFile = null;
function log(...parts) {
  try {
    if (!logFile) {
      const dir = path.join(app.getPath('userData'), 'logs');
      fs.mkdirSync(dir, { recursive: true });
      logFile = path.join(dir, 'main.log');
      if (fs.existsSync(logFile)) {
        const lines = fs.readFileSync(logFile, 'utf8').split('\n');
        if (lines.length > 400) fs.writeFileSync(logFile, lines.slice(-300).join('\n'));
      }
    }
    fs.appendFileSync(logFile, new Date().toISOString() + ' [' + process.pid + '] ' + parts.join(' ') + '\n');
  } catch (e) {}
}


/* ── 그래픽 가속(GPU) 안전장치 ─────────────────────────────
   파일 두 개를 씁니다(둘 다 %APPDATA%\별이 되는 일기 안).
   - gpu-off.json   : 이 컴퓨터에서는 가속을 끈다는 표시. 한 번 생기면 계속 가속 없이 켭니다.
   - last-launch.json : 이번 실행이 '끝까지 잘 켜졌는지(healthy)', '정상적으로 꺼졌는지(clean)'.
     지난 실행이 가속을 켠 채로 잘 켜지지도, 정상적으로 꺼지지도 못했다면
     (= 응답 없음으로 멈춰서 사용자가 강제로 닫았다는 뜻) 이번에는 가속을 끕니다. */
const dataPath = name => path.join(app.getPath('userData'), name);
function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; } }
function writeJson(p, o) { try { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o)); } catch (e) {} }
let gpuOff = false, healthy = false, launch = null, watchdog = null;
/* 그리기 부담 단계(0 보통, 1 가볍게, 2 아주 가볍게). 페이지 주소 뒤에 ?lite=단계 로 알려 줍니다.
   render-mode.json 에 저장한 단계는 다음 실행에도 이어집니다(한 번 멈춘 컴퓨터는 계속 가볍게).
   그래픽 카드를 못 쓰고 CPU로만 그리는 컴퓨터는 저장된 값과 상관없이 최소 1단계로 시작합니다. */
let renderLevel = 0;
const savedLevel = () => { const o = readJson(dataPath('render-mode.json')); return o && Number.isInteger(o.level) ? Math.max(0, Math.min(2, o.level)) : 0; };
function saveLevel(level, why) {
  level = Math.max(0, Math.min(2, level));
  writeJson(dataPath('render-mode.json'), { level, why, at: new Date().toISOString(), version: app.getVersion() });
  log('drawing level from now on:', level, '(' + why + ')');
  return level;
}
function turnGpuOff(why) {
  writeJson(dataPath('gpu-off.json'), { why, at: new Date().toISOString(), version: app.getVersion() });
  log('hardware acceleration will be off from now on:', why);
}
function markLaunch(patch) { if (!launch || smokeDir) return; Object.assign(launch, patch); writeJson(dataPath('last-launch.json'), launch); }
// 가속을 켠 상태에서 문제가 생기면: 가속을 끄고 앱을 새로 켭니다(같은 실행 안에서는 끌 수 없어서).
// 가속이 이미 꺼져 있거나 원래 CPU로만 그리는데도 문제가 나면: 그리기를 한 단계 가볍게 하고 앱을 새로 켭니다.
function restartLighter(why) {
  if (renderLevel >= 2 || smokeDir) return false;
  log('problem while drawing:', why, '-> restart with lighter drawing');
  saveLevel(renderLevel + 1, why);
  markLaunch({ clean: true });
  if (watchdog) { try { watchdog.send('stop'); } catch (e) {} }
  app.relaunch({ args: process.argv.slice(1) });
  app.exit(0);
  return true;
}
function restartWithoutGpu(why) {
  if (gpuOff || smokeDir) return false;
  log('problem with hardware acceleration:', why, '-> restart without it');
  turnGpuOff(why);
  markLaunch({ clean: true });
  if (watchdog) { try { watchdog.send('stop'); } catch (e) {} }
  app.relaunch({ args: process.argv.slice(1) });
  app.exit(0);
  return true;
}

/* ── 설정(settings.json) ────────────────────────────────────
   페이지에서 온 값은 그대로 믿지 않고 모양을 다시 맞춰 저장합니다. */
function normSettings(o) {
  o = o && typeof o === 'object' ? o : {};
  const r = o.remind && typeof o.remind === 'object' ? o.remind : {}, b = o.backup && typeof o.backup === 'object' ? o.backup : {};
  const s = {
    remind: { on: r.on === true, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time) ? r.time : '22:30' },
    tray: o.tray === true,
    login: o.login === true,
    backup: { on: b.on !== false, last: Number.isFinite(b.last) && b.last > 0 ? b.last : 0 }
  };
  if (s.login) s.tray = true; // 창 없이 켜지므로, 작업 표시줄 아이콘이 있어야 창을 열 수 있음
  return s;
}
let settings = normSettings(readJson(dataPath('settings.json')));
const saveSettings = () => writeJson(dataPath('settings.json'), settings);
const pad2 = n => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
// 로그인할 때 켜지면서 창은 띄우지 않기(작업 표시줄 아이콘이 있을 때만)
const startHidden = !smokeDir && process.argv.includes('--hidden') && settings.tray;
let quitting = false;
app.on('before-quit', () => { quitting = true; });
if (process.platform === 'win32') app.setAppUserModelId('com.ldh1013.stardiary'); // Windows 알림에 앱 이름과 아이콘이 나오게

log('start', 'v' + app.getVersion(), 'electron ' + process.versions.electron, 'args:', JSON.stringify(process.argv.slice(1).map(a => /\.stars$/i.test(a) ? '<jar file>' : a)));

// 한 번에 하나만 실행. 이미 켜져 있으면 그 창을 앞으로 가져오게 하고 이쪽은 바로 끝냅니다.
const gotLock = smokeDir || app.requestSingleInstanceLock();
if (!gotLock) { log('another instance is running -> quit'); app.quit(); }

let win = null, pageReady = false, pendingJar = null;

if (!smokeDir && gotLock) {
  // 새 버전이 처음 켜질 때: 예전 버전이 남긴 '가속 끄기'와 '가볍게 그리기' 기록을 지우고 한 번 더 그래픽 카드로 해 봅니다.
  // (기록 안의 version 이 지금 버전과 다를 때만. version 이 없는 기록이나 직접 만든 disable-gpu 파일은 그대로 둡니다.)
  const manualOff = process.env.STARDIARY_DISABLE_GPU === '1' || fs.existsSync(dataPath('disable-gpu')) || fs.existsSync(dataPath('disable-gpu.txt'));
  for (const name of ['gpu-off.json', 'render-mode.json']) {
    const o = readJson(dataPath(name));
    if (!manualOff && o && typeof o.version === 'string' && o.version !== app.getVersion()) {
      try { fs.unlinkSync(dataPath(name)); log('new version: try the graphics card again (' + name + ' was from v' + o.version + ')'); } catch (e) {}
    }
  }
  const why = process.env.STARDIARY_DISABLE_GPU === '1' ? 'env switch'
    : (fs.existsSync(dataPath('disable-gpu')) || fs.existsSync(dataPath('disable-gpu.txt'))) ? 'disable-gpu file'
    : fs.existsSync(dataPath('gpu-off.json')) ? 'earlier problem: ' + ((readJson(dataPath('gpu-off.json')) || {}).why || '?')
    : null;
  if (why) gpuOff = true;
  renderLevel = savedLevel();
  const last = readJson(dataPath('last-launch.json'));
  if (last && !last.healthy && !last.clean) {
    // 지난번에 잘 켜지지도, 정상적으로 꺼지지도 못함 = 멈춰서 강제로 닫혔다는 뜻
    if (last.gpu && !gpuOff) { turnGpuOff('last launch froze before it finished starting'); gpuOff = true; }
    if (renderLevel < 2 && (last.level || 0) >= renderLevel) renderLevel = saveLevel((last.level || 0) + 1, 'last launch froze before it finished starting');
  }
  if (gpuOff) { app.disableHardwareAcceleration(); log('hardware acceleration: off (' + (why || 'last launch froze') + ')'); }
  else log('hardware acceleration: on');
  launch = { pid: process.pid, at: new Date().toISOString(), version: app.getVersion(), gpu: !gpuOff, level: renderLevel, healthy: false, clean: false };
  markLaunch({});
  app.on('will-quit', () => markLaunch({ clean: true }));
  // 감시 도우미는 더 내려갈 단계가 남아 있는 동안 띄웁니다(가속 끄기 또는 그리기를 더 가볍게).
  if (!gpuOff || renderLevel < 2) startWatchdog();
}


// 실행 인자 중에서 존재하는 .stars 파일 경로를 찾습니다(파일을 두 번 눌러 켜면 인자로 들어옴).
function jarArg(argv) {
  for (const a of argv.slice(1)) {
    if (typeof a === 'string' && /\.stars$/i.test(a)) { try { if (fs.statSync(a).isFile()) return a; } catch (e) {} }
  }
  return null;
}
// 별병 파일을 읽어 페이지에 넘깁니다. 페이지가 아직 준비 전이면 준비된 뒤에 넘깁니다.
function openJarFile(p) {
  if (!p) return;
  if (!win || !pageReady) { pendingJar = p; return; }
  try {
    if (fs.statSync(p).size > 80 * 1024 * 1024) return;   // 너무 큰 파일은 열지 않음
    const text = fs.readFileSync(p, 'utf8');
    // JSON.stringify 로 감싸서 파일 내용이 코드로 실행되지 않고 '글자'로만 전달되게 합니다.
    win.webContents.executeJavaScript('window.__openJar && window.__openJar(' + JSON.stringify(text) + ')').catch(() => {});
  } catch (e) {}
}

function createWindow() {
  win = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 380,
    minHeight: 600,
    title: '별이 되는 일기',
    backgroundColor: '#05061a', // 페이지가 그려지기 전에도 밤하늘 색이라 하얀 번쩍임이 없음
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'), // window.starApp (설정·알림·백업 창구)
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false, // 한글 일기에 빨간 밑줄이 생기지 않도록
      // 오래 최소화한 뒤 소리 장치를 새로 만들 때, 클릭을 기다리지 않고 바로 소리가 나도록 합니다.
      autoplayPolicy: 'no-user-gesture-required'
    }
  });

  // CPU로만 그리는 컴퓨터(그래픽 카드 가속이 꺼졌거나 Windows가 막음)는 최소 1단계로 시작합니다.
  if (!smokeDir) {
    try {
      const st = app.getGPUFeatureStatus() || {};
      const soft = /^disabled/.test(String(st.gpu_compositing || '')) || /^disabled/.test(String(st['2d_canvas'] || ''));
      if (soft && renderLevel < 1) { renderLevel = 1; log('drawing in software (no graphics card) -> lighter drawing level 1'); }
    } catch (e) {}
    markLaunch({ level: renderLevel });
    log('drawing level', renderLevel);
    if (watchdog) { try { watchdog.send('level:' + renderLevel); } catch (e) {} }
    // 페이지가 스스로 단계를 낮추면 그 기록을 여기 로그에 남기고, 다음 실행에도 이어지게 저장합니다.
    win.webContents.on('console-message', (e, level, message) => {
      const msg = String(e && e.message !== undefined ? e.message : message);
      const m = /^\[stardiary\] quality level (\d) \((.*)\)$/.exec(msg);
      if (!m) return;
      log('page: quality level', m[1], m[2]);
      const lv = +m[1];
      // 느려서 낮춘 단계(slow frames)는 다음 실행에도 이어지게 저장하고,
      // 충분히 빨라서 다시 올린 단계(fast frames)도 저장해서, 다음에는 처음부터 부드럽게 시작합니다.
      if (m[2] !== 'start' && (lv > savedLevel() || /^fast frames/.test(m[2]))) {
        renderLevel = saveLevel(lv, 'page measured ' + m[2]);
        if (watchdog) { try { watchdog.send('level:' + renderLevel); } catch (err) {} }
      }
    });
  }
  win.loadFile(path.join(__dirname, 'app', 'index.html'), renderLevel ? { query: { lite: String(renderLevel) } } : undefined);
  // 혹시 ready-to-show 가 오지 않아도 창은 3초 뒤에 반드시 보이게 합니다.
  // (컴퓨터 켤 때 조용히 켜진 경우는 창을 띄우지 않고 작업 표시줄 아이콘만 둡니다.)
  const showT = setTimeout(() => { if (!startHidden && win && !win.isDestroyed() && !win.isVisible()) { log('ready-to-show late -> show anyway'); win.show(); } }, 3000);
  win.once('ready-to-show', () => {
    clearTimeout(showT); log('ready-to-show' + (startHidden ? ' (hidden start)' : '')); if (!startHidden) win.show();
    // 빌드 확인용: '응답 없음' 상황을 일부러 만들어 도우미가 고치는지 봅니다(가속이 켜져 있을 때만).
    if ((process.env.STARDIARY_TEST_FREEZE === '1' && !gpuOff) || (process.env.STARDIARY_TEST_FREEZE === 'always' && renderLevel < 2)) { log('test: freezing for 40s'); const t = Date.now() + 40000; while (Date.now() < t) {} }
  });
  watchHealth(win);
  win.webContents.once('did-finish-load', () => {
    pageReady = true; log('page loaded');
    if (pendingJar) { const p = pendingJar; pendingJar = null; setTimeout(() => openJarFile(p), 1200); }
    if (pendingCmd) { const c = pendingCmd; pendingCmd = null; setTimeout(() => sendCmd(c), 1500); }
  });
  // 창 닫기: '창을 닫아도 알림 받기'가 켜져 있으면 끄지 않고 숨깁니다. 처음 한 번은 어디 있는지 알려 줍니다.
  win.on('close', e => {
    if (!settings.tray || quitting || smokeDir || !tray) return;
    e.preventDefault(); win.hide();
    if (!fs.existsSync(dataPath('tray-tip.json'))) {
      writeJson(dataPath('tray-tip.json'), { at: new Date().toISOString() });
      try { tray.displayBalloon({ title: '별이 되는 일기', content: '창을 닫아도 여기 작업 표시줄 오른쪽에 켜져 있어요. 끄려면 아이콘을 오른쪽 클릭해서 끝내기를 눌러요.', iconType: 'none' }); } catch (err) {}
    }
  });
  // Windows를 끄거나 로그아웃할 때는 숨기지 말고 그대로 꺼지게 합니다.
  win.on('query-session-end', () => { quitting = true; });
  win.on('session-end', () => { quitting = true; });

  // 외부로 나가는 길을 모두 막습니다.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) e.preventDefault(); });

  // F11: 전체 화면
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });

  if (smokeDir) runSmokeTest(win);
}

// 이미 켜져 있을 때 또 실행하면(바로가기나 별병 파일을 두 번 누름) 기존 창을 앞으로 가져오고 별병을 엽니다.
app.on('second-instance', (e, argv) => {
  log('second-instance');
  if (!argv.includes('--hidden')) showWin();
  openJarFile(jarArg(argv));
});

/* ── 창 보이기, 페이지에 일 시키기 ── */
let tray = null, pendingCmd = null;
function showWin() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  if (!win.isVisible()) win.show();
  win.focus();
}
function sendCmd(cmd) {
  if (!win || win.isDestroyed()) return;
  if (!pageReady) { pendingCmd = cmd; return; }
  win.webContents.send('command', cmd);
}

/* ── 작업 표시줄 오른쪽 아이콘(tray) ── */
function applyTray() {
  if (smokeDir) return;
  if (settings.tray && !tray) {
    try {
      const scale = (require('electron').screen.getPrimaryDisplay().scaleFactor || 1);
      const img = nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: Math.round(16 * scale), height: Math.round(16 * scale), quality: 'best' });
      tray = new Tray(img);
      tray.setToolTip('별이 되는 일기');
      tray.setContextMenu(Menu.buildFromTemplate([
        { label: '열기', click: showWin },
        { label: '일기 쓰기', click: () => { showWin(); sendCmd('compose'); } },
        { type: 'separator' },
        { label: '끝내기', click: () => { quitting = true; app.quit(); } }
      ]));
      tray.on('click', showWin);
      log('tray on');
    } catch (err) { log('tray failed', String(err && err.message || err)); tray = null; }
  } else if (!settings.tray && tray) { tray.destroy(); tray = null; log('tray off'); }
}
// 컴퓨터 켤 때 같이 켜기. 레지스트리 Run 항목 이름은 StarDiary(제거할 때 installer.nsh 가 지움).
function applyLogin() {
  if (smokeDir || !app.isPackaged) return;
  try { app.setLoginItemSettings({ openAtLogin: settings.login, path: process.execPath, args: ['--hidden'], name: 'StarDiary' }); log('open at login', settings.login); }
  catch (err) { log('login item failed', String(err && err.message || err)); }
}

/* ── 잠들기 전 알림 ──
   30초마다 확인: 알림이 켜져 있고, 정한 시각이 지났고, 오늘 일기가 없고(페이지가 알려 준 마지막 날),
   오늘 아직 알리지 않았으면 Windows 알림. 창을 보고 있는 중이면 페이지가 화면 안에서 알려 주므로 넘어갑니다. */
let lastDay = null;
function checkRemind() {
  if (smokeDir || !settings.remind.on || lastDay === null) return;
  const now = new Date(), today = dayKey(now), [hh, mm] = settings.remind.time.split(':').map(Number);
  if (now.getHours() * 60 + now.getMinutes() < hh * 60 + mm || lastDay === today) return;
  if ((readJson(dataPath('remind-day.json')) || {}).day === today) return;
  if (win && !win.isDestroyed() && win.isVisible() && !win.isMinimized() && win.isFocused()) return;
  if (!Notification.isSupported()) return;
  writeJson(dataPath('remind-day.json'), { day: today });
  try {
    const n = new Notification({ title: '별이 되는 일기', body: '오늘 별 하나 띄울까요?', icon: path.join(__dirname, 'build', 'icon.png') });
    n.on('click', () => { showWin(); sendCmd('compose'); });
    n.show(); log('reminder shown');
  } catch (err) { log('reminder failed', String(err && err.message || err)); }
}

/* ── 페이지와 주고받기(preload.js 의 starApp) ──
   우리 페이지(file://)에서 온 요청만 받습니다. */
const fromPage = e => { try { return String((e.senderFrame && e.senderFrame.url) || '').startsWith('file://'); } catch (err) { return false; } };
const backupDir = () => smokeDir ? path.join(smokeDir, 'backups') : path.join(app.getPath('documents'), '별이 되는 일기', '자동 별병');
ipcMain.handle('settings:get', e => fromPage(e) ? settings : null);
ipcMain.handle('settings:set', (e, patch) => {
  if (!fromPage(e) || !patch || typeof patch !== 'object') return settings;
  const before = settings;
  settings = normSettings({
    // 시각이 'HH:MM' 모양이 아니면 원래 시각을 그대로 둡니다.
    remind: Object.assign({}, before.remind, patch.remind && typeof patch.remind === 'object'
      ? { on: 'on' in patch.remind ? patch.remind.on : before.remind.on, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(patch.remind.time) ? patch.remind.time : before.remind.time } : {}),
    tray: 'tray' in patch ? patch.tray : before.tray,
    login: 'login' in patch ? patch.login : before.login,
    backup: Object.assign({}, before.backup, patch.backup && typeof patch.backup === 'object' ? { on: patch.backup.on } : {}, { last: before.backup.last })
  });
  if (before.remind.time !== settings.remind.time || (!before.remind.on && settings.remind.on)) { try { fs.unlinkSync(dataPath('remind-day.json')); } catch (err) {} }
  saveSettings(); applyTray();
  if (before.login !== settings.login) applyLogin();
  log('settings', JSON.stringify({ remind: settings.remind, tray: settings.tray, login: settings.login, backup: settings.backup.on }));
  return settings;
});
ipcMain.on('report', (e, info) => {
  if (!fromPage(e) || !info || typeof info.lastDay !== 'string' || !/^(\d{4}-\d{2}-\d{2})?$/.test(info.lastDay)) return;
  lastDay = info.lastDay;
});
ipcMain.handle('backup', (e, data) => {
  if (!fromPage(e) || typeof data !== 'string' || data.length > 300 * 1024 * 1024) return { ok: false };
  try { const o = JSON.parse(data); if (!o || o.kind !== 'star-diary/jar') return { ok: false }; } catch (err) { return { ok: false }; }
  try {
    const dir = backupDir(), name = '별병-' + dayKey() + '.stars', tmp = path.join(dir, name + '.tmp');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(tmp, data); fs.renameSync(tmp, path.join(dir, name)); // 다 쓴 다음에 이름을 바꿔서, 쓰다 끊겨도 반쪽 파일이 남지 않게
    // 가장 최근 8개만 남깁니다(이 폴더의 '별병-날짜.stars' 모양 파일만 건드림).
    const files = fs.readdirSync(dir).filter(f => /^별병-\d{4}-\d{2}-\d{2}\.stars$/.test(f)).sort();
    for (const f of files.slice(0, -8)) { try { fs.unlinkSync(path.join(dir, f)); } catch (err) {} }
    settings.backup.last = Date.now(); saveSettings();
    log('backup saved (' + Math.round(data.length / 1024) + ' KB, keeping ' + Math.min(8, files.length) + ')');
    return { ok: true, last: settings.backup.last };
  } catch (err) { log('backup failed', String(err && err.message || err)); return { ok: false }; }
});
ipcMain.handle('backup:open', async e => {
  if (!fromPage(e)) return false;
  try { const d = backupDir(); fs.mkdirSync(d, { recursive: true }); return !(await shell.openPath(d)); } catch (err) { return false; }
});

/* ── 화면(그래픽 카드) 상태를 페이지에 알려 주고, 다시 켜 보기 ── */
ipcMain.handle('gfx:get', e => fromPage(e) ? { gpu: !gpuOff, level: renderLevel, canRetry: gpuOff && !smokeDir && !(process.env.STARDIARY_DISABLE_GPU === '1' || fs.existsSync(dataPath('disable-gpu')) || fs.existsSync(dataPath('disable-gpu.txt'))) } : null);
ipcMain.handle('gfx:retry', e => {
  if (!fromPage(e) || !gpuOff || smokeDir) return false;
  log('user asked: try the graphics card again');
  for (const name of ['gpu-off.json', 'render-mode.json']) { try { fs.unlinkSync(dataPath(name)); } catch (err) {} }
  markLaunch({ clean: true });
  if (watchdog) { try { watchdog.send('stop'); } catch (err) {} }
  quitting = true;
  app.relaunch({ args: process.argv.slice(1).filter(a => a !== '--hidden') });
  app.exit(0);
  return true;
});

/* ── 업데이트(electron-updater) ─────────────────────────────
   상태를 하나로 모아 두고 바뀔 때마다 페이지에 보냅니다:
     idle(아직 확인 안 함) → checking → latest(최신) 또는 available(새 버전 있음)
     → (사용자가 누르면) downloading(percent) → ready(다 받음) → 앱을 닫고 설치한 뒤 다시 켬
     문제가 생기면 error. 다시 누르면 처음부터 다시 확인합니다.
   새 버전을 알아서 받지는 않습니다(autoDownload=false). 사용자가 버튼을 눌렀을 때만 받습니다. */
let updater = null, upd = { state: 'idle', version: '', percent: 0, current: app.getVersion() }, updByUser = false;
function setUpd(patch) {
  upd = Object.assign({}, upd, patch, { current: app.getVersion() });
  if (win && !win.isDestroyed() && pageReady) { try { win.webContents.send('update', Object.assign({ byUser: updByUser }, upd)); } catch (e) {} }
}
function getUpdater() {
  if (updater) return updater;
  if (!app.isPackaged) return null; // 개발 중(npm start)에는 설치 파일이 없으니 업데이트하지 않음
  try {
    updater = require('electron-updater').autoUpdater;
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = false;
    updater.allowDowngrade = false;
    updater.logger = { info: m => log('updater:', String(m).slice(0, 300)), warn: m => log('updater warn:', String(m).slice(0, 300)), error: m => log('updater error:', String(m).slice(0, 300)), debug: () => {} };
    if (smokeDir && process.env.STARDIARY_UPDATE_FEED) updater.setFeedURL({ provider: 'generic', url: process.env.STARDIARY_UPDATE_FEED });
    updater.on('checking-for-update', () => setUpd({ state: 'checking' }));
    updater.on('update-available', info => setUpd({ state: 'available', version: String(info && info.version || ''), percent: 0 }));
    updater.on('update-not-available', () => setUpd({ state: 'latest', version: '' }));
    updater.on('download-progress', p => setUpd({ state: 'downloading', percent: Math.max(0, Math.min(100, Math.floor(p && p.percent || 0))) }));
    updater.on('update-downloaded', info => {
      setUpd({ state: 'ready', version: String(info && info.version || upd.version), percent: 100 });
      log('update downloaded:', upd.version);
      if (smokeDir) return; // 빌드 확인에서는 받기까지만 보고 설치하지 않음
      // 페이지가 '다시 켜는 중'을 잠깐 보여 준 뒤, 앱을 닫고 화면 없이 설치하고 다시 켭니다.
      setTimeout(() => {
        quitting = true; markLaunch({ clean: true });
        if (watchdog) { try { watchdog.send('stop'); } catch (e) {} }
        try { updater.quitAndInstall(true, true); } catch (e) { log('install failed', String(e && e.message || e)); setUpd({ state: 'error' }); }
      }, 1500);
    });
    updater.on('error', err => { log('update error', String(err && err.message || err).slice(0, 300)); setUpd({ state: 'error' }); });
    return updater;
  } catch (e) { log('updater could not start', String(e && e.message || e)); return null; }
}
function checkUpdate(byUser) {
  const u = getUpdater();
  if (!u) { if (byUser) setUpd({ state: 'error' }); return; }
  if (upd.state === 'checking' || upd.state === 'downloading' || upd.state === 'ready') return;
  updByUser = !!byUser;
  u.checkForUpdates().catch(err => { log('update check failed', String(err && err.message || err).slice(0, 300)); setUpd({ state: 'error' }); });
}
ipcMain.handle('update:get', e => fromPage(e) ? upd : null);
ipcMain.handle('update:check', e => { if (fromPage(e)) checkUpdate(true); return true; });
ipcMain.handle('update:download', e => {
  if (!fromPage(e) || upd.state !== 'available' || !updater) return false;
  updByUser = true;
  setUpd({ state: 'downloading', percent: 0 });
  updater.downloadUpdate().catch(err => { log('update download failed', String(err && err.message || err).slice(0, 300)); setUpd({ state: 'error' }); });
  return true;
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  try { log('gpu status', JSON.stringify(app.getGPUFeatureStatus())); } catch (e) {}
  // 페이지에서 파일을 내려받을 때 저장 창을 엽니다. 종류마다 알맞은 폴더와 형식으로.
  //   별병(.stars) → 문서, 그림(.png) → 사진, 영상(.mp4/.webm) → 동영상
  const KINDS = {
    '.stars': { title: '별병 저장하기', name: '별병', dir: 'documents' },
    '.png': { title: '그림 저장하기', name: '그림', dir: 'pictures' },
    '.mp4': { title: '영상 저장하기', name: '영상', dir: 'videos' },
    '.webm': { title: '영상 저장하기', name: '영상', dir: 'videos' }
  };
  session.defaultSession.on('will-download', (e, item) => {
    const ext = path.extname(item.getFilename()).toLowerCase(), k = KINDS[ext];
    if (smokeDir) { item.setSavePath(path.join(smokeDir, ext === '.stars' ? 'packed.stars' : 'saved' + ext)); return; }
    let dir; try { dir = app.getPath(k ? k.dir : 'downloads'); } catch (err) { dir = app.getPath('documents'); }
    item.setSaveDialogOptions({
      title: k ? k.title : '저장하기',
      defaultPath: path.join(dir, item.getFilename()),
      buttonLabel: '저장',
      filters: k ? [{ name: k.name, extensions: [ext.slice(1)] }] : []
    });
  });
  applyTray();
  if (settings.login) applyLogin(); // 앱을 새 버전으로 바꿔 깔아도 시작 항목이 새 exe 를 가리키게
  setInterval(checkRemind, 30000);
  createWindow();
  if (!smokeDir) openJarFile(jarArg(process.argv));
  // 켜진 뒤 20초에 한 번, 그 뒤로는 6시간마다 새 버전이 있는지 조용히 확인합니다.
  if (!smokeDir) { setTimeout(() => checkUpdate(false), 20000); setInterval(() => checkUpdate(false), 6 * 3600 * 1000); }
});
// 창이 모두 닫히면 끕니다. (작업 표시줄 아이콘이 켜져 있으면 창은 닫히지 않고 숨기만 하므로 여기 오지 않음)
app.on('window-all-closed', () => { if (!tray || quitting || smokeDir) app.quit(); });

/* ── 자가 복구 ──────────────────────────────────────────
   창이 '끝까지 잘 켜졌는지' 확인하고, 아니면 고칩니다.
   잘 켜짐(healthy) = 페이지를 다 불러왔고, 5초 뒤 창 가운데를 찍어 보니 어둡고(밤하늘),
   페이지가 질문에 바로 대답함. 이걸 확인하면 last-launch.json 에 적고 감시를 멈춥니다.
   문제가 보이면: 가속이 켜져 있고 아직 잘 켜지기 전이면 → 가속을 끄고 새로 켬.
                  그 밖에는 → 페이지를 다시 불러옴(한 실행에 최대 2번). */
function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout ' + ms + 'ms')), ms))]);
}
function watchHealth(w) {
  const wc = w.webContents;
  let tries = 0, hangT = null;
  const recover = why => {
    log('problem:', why);
    if (w.isDestroyed()) return;
    if (!healthy && (restartWithoutGpu(why) || restartLighter(why))) return;
    if (tries >= 2) return;
    tries++; log('reload try', tries);
    setTimeout(() => { if (!w.isDestroyed()) wc.reloadIgnoringCache(); }, 300);
  };
  // 20초가 지나도 페이지를 못 불러오면 문제로 봅니다.
  const loadT = setTimeout(() => { if (!pageReady) recover('page did not load in 20s'); }, 20000);
  wc.on('render-process-gone', (e, d) => recover('renderer gone ' + (d && d.reason)));
  wc.on('did-fail-load', (e, code, desc, url, isMain) => { if (isMain) recover('load failed ' + code + ' ' + desc); });
  w.on('unresponsive', () => {
    log('unresponsive');
    clearTimeout(hangT);
    hangT = setTimeout(() => {
      if (w.isDestroyed()) return;
      if (!healthy && (restartWithoutGpu('page unresponsive for 8s') || restartLighter('page unresponsive for 8s'))) return;
      log('still unresponsive -> restart renderer'); try { wc.forcefullyCrashRenderer(); } catch (e) {} recover('hang');
    }, 8000);
  });
  w.on('responsive', () => { clearTimeout(hangT); log('responsive again'); });
  app.on('child-process-gone', (e, d) => {
    log('child process gone:', d && d.type, d && d.reason, d && d.exitCode);
    if (d && d.type === 'GPU' && d.reason !== 'clean-exit' && !healthy) restartWithoutGpu('graphics process ' + d.reason);
  });
  // 화면 밝기 + 대답 검사: 페이지가 뜨고 5초 뒤.
  wc.on('did-finish-load', () => { clearTimeout(loadT); setTimeout(async () => {
    if (w.isDestroyed()) return;
    // 창 없이 조용히 켜진 경우: 화면은 찍을 수 없으니 '페이지가 바로 대답하는지'로만 확인합니다.
    if (startHidden && !w.isVisible()) {
      try {
        await withTimeout(wc.executeJavaScript('document.readyState'), 5000);
        if (!healthy) { healthy = true; log('healthy (hidden start)'); markLaunch({ healthy: true }); if (watchdog) { try { watchdog.send('stop'); } catch (e) {} watchdog = null; } }
      } catch (e) { log('hidden start check failed', String(e && e.message || e)); }
      return;
    }
    if (!w.isVisible() || w.isMinimized()) return;
    try {
      const [cw, ch] = w.getContentSize();
      const img = await withTimeout(wc.capturePage({ x: Math.round(cw * .2), y: Math.round(ch * .25), width: Math.round(cw * .6), height: Math.round(ch * .5) }), 8000);
      if (img.isEmpty()) return recover('screen capture empty');
      const bmp = img.resize({ width: 32 }).toBitmap(); // BGRA 바이트
      let sum = 0; for (let i = 0; i < bmp.length; i += 4) sum += (bmp[i] + bmp[i + 1] + bmp[i + 2]) / 3;
      const bright = Math.round(sum / Math.max(1, bmp.length / 4));
      log('screen brightness', bright);
      if (bright > 200 || process.env.STARDIARY_TEST_BLANK === '1') return recover('blank white screen');
      await withTimeout(wc.executeJavaScript('document.readyState'), 5000);
      if (!healthy) {
        healthy = true; log('healthy');
        markLaunch({ healthy: true });
        if (watchdog) { try { watchdog.send('stop'); } catch (e) {} watchdog = null; }
      }
    } catch (e) { recover('check failed: ' + String(e && e.message || e)); }
  }, 5000); });
}

/* ── 감시 도우미(watchdog) ─────────────────────────────────
   창 전체가 '응답 없음'이 되면 이 메인 프로세스의 코드도 멈춰서 스스로는 아무것도 못 합니다.
   그래서 켜질 때 아주 작은 도우미 프로세스를 하나 따로 띄웁니다(같은 exe 를 Node 모드로 실행).
   도우미는 1초마다 '살아 있어?'(ping)를 보내고, 메인은 바로 '응'(pong)으로 답합니다.
   15초 동안 답이 없으면 도우미가 gpu-off.json 을 남기고 멈춘 앱을 끈 뒤, 앱을 새로 켭니다.
   앱이 잘 켜졌다는 확인(healthy)을 받거나 2분이 지나거나 앱이 정상적으로 꺼지면 도우미도 끝납니다.
   컴퓨터가 잠자기에 들어갔다 깬 경우(도우미 자신의 시계도 멈춰 있던 경우)는 멈춤으로 보지 않습니다. */
function watchdogMain() {
  const fs = require('fs'), cp = require('child_process');
  const cfg = JSON.parse(process.env.STARDIARY_WD);
  const log = m => { try { fs.appendFileSync(cfg.logFile, new Date().toISOString() + ' [watchdog ' + process.pid + '] ' + m + '\n'); } catch (e) {} };
  let lastPong = Date.now(), lastTick = Date.now(), fired = false;
  log('started for ' + cfg.pid);
  process.on('message', m => { if (m === 'pong') lastPong = Date.now(); if (typeof m === 'string' && m.startsWith('level:')) cfg.level = +m.slice(6) || 0; if (m === 'stop') { log('stop: app is fine'); process.exit(0); } });
  process.on('disconnect', () => { if (!fired) process.exit(0); }); // 멈춘 앱을 끄면 연결이 끊기는데, 그때는 새로 켜는 일을 마저 함
  setTimeout(() => { if (!fired) { log('stop: 2 minutes passed'); process.exit(0); } }, 120000);
  setInterval(() => {
    if (fired) return;
    const now = Date.now();
    if (now - lastTick > 5000) lastPong = now; // 잠자기에서 깨어남
    lastTick = now;
    try { process.send('ping'); } catch (e) { process.exit(0); }
    if (!fired && now - lastPong > 15000) {
      fired = true;
      const next = Math.min(2, cfg.level + 1);
      log('app not responding for 15s -> turn off hardware acceleration, lighter drawing (level ' + next + ') and restart');
      const at = new Date().toISOString();
      if (!cfg.gpuOff) { try { fs.writeFileSync(cfg.gpuFile, JSON.stringify({ why: 'window not responding (watchdog)', at, version: cfg.version })); } catch (e) {} }
      try { fs.writeFileSync(cfg.levelFile, JSON.stringify({ level: next, why: 'window not responding (watchdog)', at, version: cfg.version })); } catch (e) {}
      // 메인만 끕니다(/T 로 '딸린 프로세스까지' 끄면 도우미 자신도 같이 꺼짐). 화면·그래픽 프로세스는 메인이 꺼지면 따라 꺼집니다.
      try { cp.execFileSync('taskkill', ['/PID', String(cfg.pid), '/F'], { windowsHide: true, stdio: 'ignore' }); } catch (e) { try { process.kill(cfg.pid); } catch (e2) {} }
      setTimeout(() => {
        log('old app closed, starting again');
        const env = Object.assign({}, process.env); delete env.ELECTRON_RUN_AS_NODE; delete env.STARDIARY_WD;
        try { cp.spawn(cfg.exe, cfg.args, { detached: true, stdio: 'ignore', env }).unref(); log('restarted app'); } catch (e) { log('restart failed ' + e.message); }
        process.exit(0);
      }, 1500);
    }
  }, 1000);
}
function startWatchdog() {
  try {
    const { spawn } = require('child_process');
    const cfg = { pid: process.pid, exe: process.execPath, args: process.argv.slice(1), gpuFile: dataPath('gpu-off.json'), levelFile: dataPath('render-mode.json'), level: renderLevel, gpuOff, logFile, version: app.getVersion() };
    watchdog = spawn(process.execPath, ['-e', '(' + watchdogMain.toString() + ')()'], {
      env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1', STARDIARY_WD: JSON.stringify(cfg) }),
      detached: true, windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc']
    });
    watchdog.on('message', m => { if (m === 'ping') { try { watchdog.send('pong'); } catch (e) {} } });
    watchdog.on('exit', () => { watchdog = null; });
    watchdog.on('error', e => log('watchdog error', e.message));
    watchdog.unref();
  } catch (e) { log('watchdog could not start', String(e && e.message || e)); }
}

/* ── 빌드 확인용 자동 점검 ─────────────────────────────── */
function runSmokeTest(w) {
  const errors = [];
  const wc = w.webContents;
  wc.on('console-message', (e, level, message) => {
    const lv = e && e.level !== undefined ? e.level : level;
    const msg = e && e.message !== undefined ? e.message : message;
    if (lv === 'error' || lv === 3) errors.push(String(msg));
  });
  wc.on('render-process-gone', (e, d) => errors.push('renderer gone: ' + (d && d.reason)));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async name => { const img = await wc.capturePage(); fs.writeFileSync(path.join(smokeDir, name), img.toPNG()); };
  const finish = (result) => { fs.writeFileSync(path.join(smokeDir, 'result.json'), JSON.stringify(result, null, 2)); app.exit(result.ok ? 0 : 1); };
  setTimeout(() => finish({ ok: false, reason: 'timeout', errors }), 200000);
  wc.once('did-finish-load', async () => {
    try {
      await wait(3000); await shot('1-sky.png');
      // 1.2.1: 하늘 일부를 찍어 '얼마나 또렷한지'(옆 픽셀끼리 밝기 차이의 평균)와 모서리 밝기를 잽니다.
      const measure = async () => {
        const [cw, ch] = w.getContentSize();
        const img = await wc.capturePage({ x: Math.round(cw * .1), y: Math.round(ch * .12), width: Math.round(cw * .8), height: Math.round(ch * .2) });
        const { width: iw, height: ih } = img.getSize(), b = img.toBitmap();
        const L = (x, y) => { const i = (y * iw + x) * 4; return (b[i] + b[i + 1] + b[i + 2]) / 3; };
        let sharp = 0, n = 0;
        for (let y = 0; y < ih - 1; y += 2) for (let x = 0; x < iw - 1; x += 2) { sharp += Math.abs(L(x, y) - L(x + 1, y)) + Math.abs(L(x, y) - L(x, y + 1)); n++; }
        const patch = async (x, y) => { const p = (await wc.capturePage({ x, y, width: 24, height: 24 })).toBitmap(); let t = 0; for (let i = 0; i < p.length; i += 4) t += (p[i] + p[i + 1] + p[i + 2]) / 3; return t / (p.length / 4); };
        return { sharp: +(sharp / Math.max(1, n)).toFixed(3), corner: Math.round(await patch(cw - 24, Math.round(ch * .4))), inside: Math.round(await patch(cw - 84, Math.round(ch * .4))) };
      };
      const before = await measure();
      await wc.executeJavaScript(`document.querySelector('#writeBtn').click()`);
      await wait(1500); await shot('2-compose.png');
      // 1.2.1: 일기 쓰기 화면에서 하늘 전체를 CSS로 줄이지 않는지(줄이면 모서리에 검은 테두리가 보였음).
      //        멀리 있는 하늘은 화면을 꽉 채운 채 그대로 두고, 캔버스 안에서 가까운 별만 살짝 물러납니다.
      const recede = await wc.executeJavaScript(`(() => { const c = document.querySelector('#sky'); const r = c.getBoundingClientRect();
        return { transform: getComputedStyle(c).transform, left: Math.round(r.left), top: Math.round(r.top), right: Math.round(innerWidth - r.right), bottom: Math.round(innerHeight - r.bottom) }; })()`);
      recede.blur = await wc.executeJavaScript(`getComputedStyle(document.querySelector('#scrim')).backdropFilter`);
      recede.before = before; recede.after = await measure();
      // 뒤 하늘이 또렷함이 줄었는지(흐려졌는지), 오른쪽 가장자리가 바로 안쪽보다 눈에 띄게 어둡지 않은지
      recede.blurred = recede.after.sharp < before.sharp * .75;
      recede.cornerOk = recede.after.corner >= recede.after.inside - 12;
      const recedeOk = recede.transform === 'none' && !recede.left && !recede.top && !recede.right && !recede.bottom && /blur/.test(recede.blur) && recede.blurred && recede.cornerOk;
      // 1.2.3: 손글씨로 쓰기 - 긴 글을 넣어도 보이는 글자(거울)와 실제 입력 칸이 같은 자리에서 줄이 바뀌는지
      //        (두 겹의 전체 높이가 같으면 줄 수가 같다는 뜻), 손글씨 글꼴이 실제로 불렸는지 확인합니다.
      const hand = await wc.executeJavaScript(`(async () => {
        const t = document.querySelector('#cText'), m = document.querySelector('#cInk');
        t.value = '오늘은 하루 종일 비가 왔다. 우산을 깜빡해서 편의점 앞에서 한참 서 있었는데, 모르는 할머니가 같이 쓰자고 하셨다. Thank you so much! 별 것 아닌 일인데 마음이 따뜻해졌다.\\n\\n내일은 꼭 우산 챙기기 ☂ 1234567890 ABCDEFG abcdefg — 끝.'.repeat(3);
        t.dispatchEvent(new Event('input'));
        // 새 글자 움직임은 바로 다음에 셉니다. Windows 에서 '애니메이션 효과'를 끈 컴퓨터(빌드 서버 포함)는 움직임 없이 바로 보입니다.
        const spans = m.querySelectorAll('.n').length, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        await document.fonts.ready; await new Promise(r => setTimeout(r, 300));
        const r = { on: document.body.classList.contains('hand'), font: document.fonts.check('25px "Nanum Pen Script"'), spans, reduce,
          taH: t.scrollHeight, inkH: m.scrollHeight, taColor: getComputedStyle(t).color, inkFont: getComputedStyle(m).fontFamily };
        t.scrollTop = 99999; t.dispatchEvent(new Event('scroll')); await new Promise(r => setTimeout(r, 100));
        r.scrollSync = Math.abs(t.scrollTop - m.scrollTop) <= 1;
        return r;
      })()`);
      await shot('2b-hand.png');
      const handOk = hand.on && hand.font && (hand.reduce ? hand.spans === 0 : hand.spans > 50) && Math.abs(hand.taH - hand.inkH) <= 2 && hand.scrollSync && /0\)$|transparent/.test(hand.taColor);
      await wc.executeJavaScript(`(() => {
        const t = document.querySelector('#cText');
        t.value = '빌드 확인용 일기예요. 별이 잘 뜨는지 보는 중.';
        t.dispatchEvent(new Event('input'));
        document.querySelector('#cSave').click();
      })()`);
      await wait(5000); await shot('3-star.png');
      const state = await wc.executeJavaScript(`({
        stat: document.querySelector('#stat').textContent,
        saved: JSON.parse(localStorage.getItem('starDiary.entries.v1') || '[]').length,
        fonts: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight)
      })`);
      await wc.executeJavaScript(`document.querySelector('#reviewBtn').click()`);
      await wait(1500); await shot('4-review.png');

      // 별 옮기기: 담기
      await wc.executeJavaScript(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
      await wait(700);
      await wc.executeJavaScript(`document.querySelector('#listBtn').click()`);
      await wait(900);
      await wc.executeJavaScript(`document.querySelector('#jarBtn').click()`);
      await wait(1500); await shot('5-jar.png');
      await wc.executeJavaScript(`document.querySelector('#packBtn').click()`);
      await wait(3500);
      const packedFile = path.join(smokeDir, 'packed.stars');
      const packed = fs.existsSync(packedFile) ? JSON.parse(fs.readFileSync(packedFile, 'utf8')) : null;

      // 별 옮기기: 다른 곳에서 온 별병(별 12개)을 파일 경로로 열기 = 파일을 두 번 눌렀을 때와 같은 길
      const moods = ['calm', 'joy', 'flutter', 'proud', 'blue', 'tired'];
      const day = 86400000, now = Date.now();
      const jar = { kind: 'star-diary/jar', v: 1, at: now, entries: Array.from({ length: 12 }, (_, i) => ({
        id: 'esmoke' + i.toString(36) + 'x', text: '다른 컴퓨터에서 온 일기 ' + (i + 1), mood: moods[i % 6], ts: now - (12 - i) * day })), weeks: {}, photos: {} };
      const jarFile = path.join(smokeDir, 'import-test.stars');
      fs.writeFileSync(jarFile, JSON.stringify(jar));
      await wc.executeJavaScript(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
      await wait(700);
      openJarFile(jarFile);
      await wait(2000); await shot('6-preview.png');
      const preview = await wc.executeJavaScript(`document.querySelector('#jCount').textContent + ' / ' + document.querySelector('#jMeta').textContent`);
      await wc.executeJavaScript(`document.querySelector('#jGo').click()`);
      await wait(1900); await shot('7-release.png');
      await wait(5500); await shot('8-after.png');
      const after = await wc.executeJavaScript(`({
        stat: document.querySelector('#stat').textContent,
        saved: JSON.parse(localStorage.getItem('starDiary.entries.v1') || '[]').length
      })`);
      const jarOk = !!packed && packed.count === 1 && after.saved === 13;

      // 1.2.0: 앱 창구(starApp) - 설정 저장, 자동 별병 백업
      const bridge = await wc.executeJavaScript(`(async () => {
        if (!window.starApp) return { ok: false };
        const s = await starApp.setSettings({ remind: { on: true, time: '21:15' } });
        const g = await starApp.getSettings();
        const bad = await starApp.setSettings({ remind: { time: '99:99' }, login: 'yes' }); // 이상한 값은 걸러져야 함
        return { ok: true, set: s.remind, get: g.remind, bad: { time: bad.remind.time, login: bad.login } };
      })()`);
      await wc.executeJavaScript(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
      await wait(600);
      await wc.executeJavaScript(`document.querySelector('#setBtn').click()`);
      await wait(900); await shot('9-settings.png');
      await wc.executeJavaScript(`document.querySelector('#bkNow').click()`);
      await wait(3000);
      const bdir = path.join(smokeDir, 'backups');
      const backups = fs.existsSync(bdir) ? fs.readdirSync(bdir).filter(f => f.endsWith('.stars')) : [];
      const backupOk = backups.length === 1 && JSON.parse(fs.readFileSync(path.join(bdir, backups[0]), 'utf8')).count === 13;
      const bridgeOk = bridge.ok && bridge.set.on === true && bridge.get.time === '21:15' && bridge.bad.time === '21:15' && bridge.bad.login === false;
      await wc.executeJavaScript(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
      await wait(700);

      // 1.2.0: 바탕화면 그림, 올해의 은하수 영상
      await wc.executeJavaScript(`document.querySelector('#wallBtn').click()`, true);
      await wait(4000);
      const pngFile = path.join(smokeDir, 'saved.png');
      const wallSize = fs.existsSync(pngFile) ? fs.statSync(pngFile).size : 0;
      await wc.executeJavaScript(`document.querySelector('#reviewBtn').click()`);
      await wait(1200);
      await wc.executeJavaScript(`document.querySelector('#filmBtn').click()`, true);
      await wait(6000); await shot('10-film.png');
      let film = null;
      for (let i = 0; i < 40 && !film; i++) {
        await wait(1000);
        film = await wc.executeJavaScript(`(() => { const a = document.querySelector('#fAct'); return a && !a.hidden ? { msg: document.querySelector('#fMsg').textContent, canSave: !document.querySelector('#fSave').hidden } : null; })()`);
      }
      let videoSize = 0;
      if (film && film.canSave) {
        await wc.executeJavaScript(`document.querySelector('#fSave').click()`, true);
        await wait(4000);
        for (const ext of ['.mp4', '.webm']) { const f = path.join(smokeDir, 'saved' + ext); if (fs.existsSync(f)) videoSize = fs.statSync(f).size; }
      }
      await shot('11-film-done.png');
      const keepOk = wallSize > 50000 && !!film && film.canSave && videoSize > 20000;

      // 1.2.1: 설정 창의 '화면'과 '업데이트'
      //   STARDIARY_UPDATE_FEED 가 있으면(CI) 가짜 업데이트 서버(tools/update-feed.js)에서
      //   새 버전 9.9.9 를 찾고 → 버튼을 눌러 받고 → 내용 확인까지 끝나는지 봅니다. 설치는 하지 않습니다.
      await wc.executeJavaScript(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
      await wait(700);
      await wc.executeJavaScript(`document.querySelector('#setBtn').click()`);
      await wait(900);
      const gfx = await wc.executeJavaScript(`starApp.getGfx()`);
      const setPage = await wc.executeJavaScript(`({ more: !document.querySelector('#appMore').hidden, gfx: document.querySelector('#gfxSub').textContent, upd: document.querySelector('#updSub').textContent, btn: document.querySelector('#updBtn').textContent })`);
      const updateYml = fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'));
      let update = { skipped: true };
      if (process.env.STARDIARY_UPDATE_FEED) {
        const btn = () => wc.executeJavaScript(`({ text: document.querySelector('#updBtn').textContent, sub: document.querySelector('#updSub').textContent, dot: document.querySelector('#setDot').classList.contains('on') })`);
        await wc.executeJavaScript(`document.querySelector('#updBtn').click()`, true);
        let found = null;
        for (let i = 0; i < 40 && !found; i++) { await wait(500); const b = await btn(); if (/9\.9\.9/.test(b.text)) found = b; }
        await shot('12-update-found.png');
        let ready = null, sawPercent = false;
        if (found) {
          await wc.executeJavaScript(`document.querySelector('#updBtn').click()`, true);
          for (let i = 0; i < 240 && !ready; i++) {
            await wait(500);
            const b = await btn();
            if (/받는 중 \d+%/.test(b.text)) sawPercent = true;
            if (upd.state === 'ready') ready = b;
            if (upd.state === 'error') break;
          }
          await shot('13-update-ready.png');
        }
        update = { found, ready, sawPercent, state: upd.state, version: upd.version };
      }
      const updateOk = updateYml && setPage.more && /1\.2\.1|\d+\.\d+\.\d+/.test(setPage.upd) && gfx && gfx.gpu === true &&
        (update.skipped || (!!update.found && !!update.ready && update.version === '9.9.9'));
      finish({ ok: errors.length === 0 && state.saved === 1 && jarOk && bridgeOk && backupOk && keepOk && recedeOk && updateOk && handOk, state, packed: packed && { kind: packed.kind, count: packed.count }, preview, after,
        bridge, backups, wallSize, film, videoSize, recede, hand, gfx, setPage, updateYml, update, errors });
    } catch (err) {
      finish({ ok: false, reason: String(err && err.stack || err), errors });
    }
  });
}
