# 김해공유냉장고 웹앱

김해공유냉장고네트워크 소개용 공개 웹앱입니다. 누구나 주소만 열면 지점 안내·나눔 품목·기부 현황·오늘의 나눔 쪽지를 볼 수 있고,
비밀번호를 아는 운영진만 관리자 모드에서 공지·지점·쪽지를 고칠 수 있습니다. 고친 내용은 구글 시트에 저장되어 모든 방문자에게 똑같이 보입니다.

- 공개 주소: https://kimkongne.github.io/ (저장소: https://github.com/kimkongne/kimkongne.github.io)
- 이전 주소(그대로 유지): https://tkboy0903.github.io/gimhae-shared-fridge/
- 저장소(구글 시트): [김해공유냉장고_웹앱_데이터](https://docs.google.com/spreadsheets/d/1NrNJT3kclb-nuorrG1ivr4xiS0eFQNJXO_Nk6iFw1gQ/edit)
- 백엔드(Apps Script 웹앱): `김해공유냉장고 웹앱 API` — https://script.google.com/home/projects/1txkFyZynQn9E1OtmWV2dExaZ8v0hlktNCoRaD7GHQZhJXiDjHr8dNp1A/edit

## 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 전체(공개 페이지 + 관리자 모드). GitHub Pages가 이 파일을 그대로 서비스합니다. |
| `logo.png` | 공식 가로형 로고 |
| `apps-script/Code.gs` | 구글 시트를 읽고 쓰는 Apps Script 웹앱 API |
| `apps-script/appsscript.json` | 웹앱 배포 설정(실행: 나 / 액세스: 모든 사용자) |

## 시트 탭

- `config` — `key` / `value` : `notice`(공지 한 줄), `pin_hash`(관리자 비밀번호 해시). 비어 있으면 첫 관리자 진입 때 새 비밀번호를 정합니다.
- `places` — `id` / `bub` / `name` / `addr` / `who` / `town` / `order` : 지점 5곳(율하1·장유·삼문·화목·구산2)
- `notes` — `id` / `place` / `text` / `created_at` : 오늘의 나눔 쪽지(최근 60개 유지)

## 관리자 모드

1. 맨 위 로고를 1초 안에 다섯 번 톡톡 칩니다.
2. 처음이면 쓸 비밀번호(4자리 이상 숫자)를 두 번 입력해 정합니다.
3. 관리자 막대에서 공지 저장, 지점 추가·수정·삭제, 쪽지 붙이기·지우기, 비밀번호 변경을 합니다.
4. '나가기'를 누르면 다시 읽기 전용 화면이 됩니다.

> 화면 안 잠금 방식입니다. 페이지 소스를 보는 사람이 관리자 화면을 흉내 낼 수는 있지만, 실제 저장은 서버(Apps Script)가 비밀번호를 확인한 뒤에만 하므로 남의 내용을 바꿀 수는 없습니다.

## 준비 상태

- 시트, Apps Script 웹앱, GitHub Pages까지 모두 연결되어 있어 관리자 수정이 모든 방문자에게 그대로 보입니다.
- 웹앱 API 주소: `https://script.google.com/macros/s/AKfycbwPXC7PWWDBYYBJBqPcfvmJM0ZuK15y-JcrDJ6_eCwSHH2SMJg77_u3ddUo0gUjt981/exec`
- `apps-script/Code.gs`를 고쳤을 때는 Apps Script 편집기에서 저장한 뒤 **배포 → 배포 관리 → 수정(연필) → 버전 '새 버전' → 배포**를 눌러야 실제 주소에 반영됩니다.
- `index.html`의 `APPS_SCRIPT_URL` 값이 비어 있으면 기본 지점 데이터와 그 브라우저의 저장소만 사용합니다(방문자마다 내용이 따로 놀게 됨).

### 처음부터 다시 배포해야 할 때

1. [Apps Script](https://script.google.com) → 새 프로젝트 → 이름을 `김해공유냉장고 웹앱 API`로
2. `apps-script/Code.gs` 내용을 붙여 넣고 저장
3. 배포 → 새 배포 → 유형 `웹앱` / 실행 대상 `나` / 액세스 권한 `모든 사용자`
4. 나오는 `https://script.google.com/macros/s/.../exec` 주소를 `index.html`의 `APPS_SCRIPT_URL` 값에 넣고 이 저장소에 다시 올리기

## 문의

김해공유냉장고네트워크 · 참여·후원 신청서 https://docs.google.com/forms/d/e/1FAIpQLScATsNlX_Lr-NjrtRQY-YZv4GHkzJ650A9ohmjqSRCODxgQ5w/viewform
