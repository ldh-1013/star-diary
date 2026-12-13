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

  --smoke-test <폴더> 로 실행하면(빌드 확인용) 임시 저장소에서 일기를 하나 써 보고,
  별병에 담아 저장하고, 별 12개가 든 별병을 열어 풀어놓은 뒤 화면을 PNG 로 찍고
  결과를 result.json 에 적고 스스로 꺼집니다. 평소 사용에는 쓰이지 않습니다.
*/
const { app, BrowserWindow, Menu, session } = require('electron');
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
  log('drawing will be lighter from now on: level', level, '(' + why + ')');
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

log('start', 'v' + app.getVersion(), 'electron ' + process.versions.electron, 'args:', JSON.stringify(process.argv.slice(1).map(a => /\.stars$/i.test(a) ? '<jar file>' : a)));

// 한 번에 하나만 실행. 이미 켜져 있으면 그 창을 앞으로 가져오게 하고 이쪽은 바로 끝냅니다.
const gotLock = smokeDir || app.requestSingleInstanceLock();
if (!gotLock) { log('another instance is running -> quit'); app.quit(); }

let win = null, pageReady = false, pendingJar = null;

if (!smokeDir && gotLock) {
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
      if (m[2] !== 'start' && lv > savedLevel()) saveLevel(lv, 'page measured ' + m[2]);
    });
  }
  win.loadFile(path.join(__dirname, 'app', 'index.html'), renderLevel ? { query: { lite: String(renderLevel) } } : undefined);
  // 혹시 ready-to-show 가 오지 않아도 창은 3초 뒤에 반드시 보이게 합니다.
  const showT = setTimeout(() => { if (win && !win.isDestroyed() && !win.isVisible()) { log('ready-to-show late -> show anyway'); win.show(); } }, 3000);
  win.once('ready-to-show', () => {
    clearTimeout(showT); log('ready-to-show'); win.show();
    // 빌드 확인용: '응답 없음' 상황을 일부러 만들어 도우미가 고치는지 봅니다(가속이 켜져 있을 때만).
    if ((process.env.STARDIARY_TEST_FREEZE === '1' && !gpuOff) || (process.env.STARDIARY_TEST_FREEZE === 'always' && renderLevel < 2)) { log('test: freezing for 40s'); const t = Date.now() + 40000; while (Date.now() < t) {} }
  });
  watchHealth(win);
  win.webContents.once('did-finish-load', () => {
    pageReady = true; log('page loaded');
    if (pendingJar) { const p = pendingJar; pendingJar = null; setTimeout(() => openJarFile(p), 1200); }
  });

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
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  openJarFile(jarArg(argv));
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  try { log('gpu status', JSON.stringify(app.getGPUFeatureStatus())); } catch (e) {}
  // '별 담기'로 파일을 내려받을 때: 저장 창을 '문서' 폴더에서 .stars 형식으로 엽니다.
  session.defaultSession.on('will-download', (e, item) => {
    if (smokeDir) { item.setSavePath(path.join(smokeDir, 'packed.stars')); return; }
    item.setSaveDialogOptions({
      title: '별병 저장하기',
      defaultPath: path.join(app.getPath('documents'), item.getFilename()),
      buttonLabel: '저장',
      filters: [{ name: '별병', extensions: ['stars'] }]
    });
  });
  createWindow();
  if (!smokeDir) openJarFile(jarArg(process.argv));
});
app.on('window-all-closed', () => app.quit());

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
    if (w.isDestroyed() || !w.isVisible() || w.isMinimized()) return;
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
  setTimeout(() => finish({ ok: false, reason: 'timeout', errors }), 100000);
  wc.once('did-finish-load', async () => {
    try {
      await wait(3000); await shot('1-sky.png');
      await wc.executeJavaScript(`document.querySelector('#writeBtn').click()`);
      await wait(1500); await shot('2-compose.png');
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
      finish({ ok: errors.length === 0 && state.saved === 1 && jarOk, state, packed: packed && { kind: packed.kind, count: packed.count }, preview, after, errors });
    } catch (err) {
      finish({ ok: false, reason: String(err && err.stack || err), errors });
    }
  });
}
