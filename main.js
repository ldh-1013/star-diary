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

  --smoke-test <폴더> 로 실행하면(빌드 확인용) 임시 저장소에서 일기를 하나 써 보고
  화면을 PNG 로 찍은 뒤 결과를 result.json 에 적고 스스로 꺼집니다. 평소 사용에는 쓰이지 않습니다.
*/
const { app, BrowserWindow, Menu } = require('electron');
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

let win = null;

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

  // 외부로 나가는 길을 모두 막습니다.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) e.preventDefault(); });

  // F11: 전체 화면
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });

  if (smokeDir) runSmokeTest(win);
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();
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
  setTimeout(() => finish({ ok: false, reason: 'timeout', errors }), 60000);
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
      finish({ ok: errors.length === 0 && state.saved === 1, state, errors });
    } catch (err) {
      finish({ ok: false, reason: String(err && err.stack || err), errors });
    }
  });
}
