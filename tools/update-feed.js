/*
  빌드 확인용 '가짜 업데이트 서버' (CI 에서만 씀, 앱에는 들어가지 않음)

  dist 폴더의 latest.yml 을 읽어 버전만 9.9.9 로 바꿔서 내주고, 설치 파일(exe)도 그대로 내줍니다.
  앱을 --smoke-test 로 켜면서 STARDIARY_UPDATE_FEED=http://127.0.0.1:<포트>/ 를 주면,
  앱은 'GitHub 대신 여기'에서 새 버전을 찾고, 받아 오고, 내용(sha512)이 맞는지까지 확인합니다.
  설치는 하지 않습니다(확인용이라).

  사용법: node tools/update-feed.js <dist 폴더> <포트>
*/
const http = require('http');
const fs = require('fs');
const path = require('path');

const dist = path.resolve(process.argv[2] || 'dist');
const port = +(process.argv[3] || 18765);
const yml = fs.readFileSync(path.join(dist, 'latest.yml'), 'utf8').replace(/^version: .*$/m, 'version: 9.9.9');

http.createServer((req, res) => {
  const name = decodeURIComponent(req.url.split('?')[0].replace(/^\/+/, ''));
  console.log(new Date().toISOString(), req.method, name, req.headers.range || '');
  if (name === 'latest.yml') { res.writeHead(200, { 'Content-Type': 'text/yaml' }); res.end(yml); return; }
  // dist 바로 아래의 설치 파일과 blockmap 만 내줍니다.
  if (!/^StarDiary-Setup-[\d.]+\.exe(\.blockmap)?$/.test(name)) { res.writeHead(404); res.end(); return; }
  const file = path.join(dist, name);
  if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  const size = fs.statSync(file).size;
  res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': size });
  fs.createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log('update feed on', port, 'from', dist));
