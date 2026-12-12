# 별이 되는 일기

<img src="build/icon-512.png" width="128" alt="별이 되는 일기 아이콘">

일기를 한 편 쓰면 밤하늘에 별이 하나 뜨고, 일기가 쌓일수록 별들이 모여 은하수가 되는 데스크톱 일기장입니다.

## 받기

[Releases](../../releases) 에서 `StarDiary-Setup-x.y.z.exe` 를 받아 실행하면 설치됩니다(관리자 권한 필요 없음, 내 계정에만 설치).
설치 후에는 바탕화면·시작 메뉴의 **별이 되는 일기** 로 켭니다. 지우기는 Windows 설정 → 앱.
처음 실행할 때 Windows SmartScreen 안내가 뜨면 **추가 정보 → 실행** 을 누르세요(코드 서명이 없어서 나오는 안내).

## 기능

- 일기 하나 = 별 하나. 일기가 쌓일수록 은하수가 짙어짐
- 기분 여섯 가지(별 색), 오늘의 질문, 사진 한 장 붙이기
- 지난 일기 검색과 수정, 1년 전 오늘의 별
- 돌아보기: 한 달 기분 색 띠, 달력, 기분 막대, 이번 주 별자리 이름 짓기
- 실제 오늘의 달 모양, 밤바람·빗소리·파도·모닥불 배경 소리(Web Audio 로 합성), 하늘 확대
- 별 옮기기: 일기·사진·별자리 이름을 별병(.stars 파일)에 담고, 다른 기기에서 열면 없던 별만 병에서 날아올라 하늘에 더해짐. 별병 파일을 두 번 눌러도 열림
- 저장 위치: `%APPDATA%\별이 되는 일기` (인터넷 없이 동작, 앱을 지우거나 업데이트해도 남음)

## 구조

| 파일 | 하는 일 |
|---|---|
| `app/index.html` | 일기장 화면 전체(HTML·CSS·JS 한 파일). 밤하늘은 `<canvas>` 에 매 프레임 그림 |
| `app/fonts/` | Pretendard, Gowun Batang 글꼴(SIL OFL 1.1) |
| `main.js` | Electron 창을 만들고 페이지를 띄움. 보안 설정, 한 번만 실행, F11 전체 화면, 별병 파일 열기·저장 창 |
| `build/icon-source.png` | 앱 아이콘 원본 그림. `tools/prepare_icon.py` 가 둥근 모서리로 잘라 `icon.png`·`icon.ico` 를 만듦 |
| `.github/workflows/build.yml` | 윈도우에서 설치 파일 빌드 → 켜서 일기 쓰기·별 옮기기 해 보고 화면 캡처 → 설치해서 바로가기·별병 연결 확인 → 새 버전이면 릴리스에 업로드 |

## 직접 빌드하기

```bash
npm ci
npm start          # 개발용으로 바로 켜기
npm run dist       # dist/StarDiary-Setup-<버전>.exe 생성 (Windows 권장)
```

새 버전을 내려면 `package.json` 의 version 을 올려 main 에 push 하면 GitHub Actions 가 exe 를 만들고 `v1.0.1` 같은 새 릴리스에 붙입니다.
