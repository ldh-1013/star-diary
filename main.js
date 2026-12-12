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

// 한 번에 하나만 실행
if (!smokeDir && !app.requestSingleInstanceLock()) { app.quit(); }

let win = null, pageReady = false, pendingJar = null;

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
      spellcheck: false // 한글 일기에 빨간 밑줄이 생기지 않도록
    }
  });

  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.once('did-finish-load', () => {
    pageReady = true;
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
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  openJarFile(jarArg(argv));
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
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
