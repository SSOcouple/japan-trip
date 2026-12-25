# 일본 여행 지도

가게 이름을 넣으면 위치, 주소, 종류, 사진이 도시별 지도에 정리되는 페이지입니다. 일행이 함께 볼 수 있고, 비밀번호를 아는 사람은 장소를 추가할 수 있습니다.

`js/config.js`가 비어 있으면 **예시 모드**로 열립니다. 아래 순서대로 등록하면 실제로 쓸 수 있습니다.

> 이 저장소와 페이지는 누구나 볼 수 있습니다. 숙소 주소, 여행 날짜, 예약번호는 넣지 마세요.

## 1. 페이지 열기 (깃허브)

1. 저장소의 **Settings > Pages**로 갑니다.
2. Source는 **Deploy from a branch**, Branch는 **main**과 **/(root)** 를 고르고 **Save**를 누릅니다.
3. 잠시 뒤 https://ssocouple.github.io/japan-trip/ 에서 열립니다.

## 2. 장소를 저장할 구글 시트

1. 구글 시트를 새로 만듭니다(주소창에 `sheets.new`).
2. **확장 프로그램 > Apps Script**를 엽니다.
3. 원래 있던 내용을 지우고 [`server/Code.gs`](server/Code.gs) 내용을 모두 붙여넣습니다.
4. 위쪽의 `여기에-비밀번호`를 일행과 쓸 비밀번호로 바꾸고 저장합니다. 비밀번호는 이 시트 안에만 있고 깃허브에는 올라가지 않습니다.
5. **배포 > 새 배포 > 웹 앱**을 고르고, 실행 계정은 **나**, 액세스 권한은 **모든 사용자**로 둔 뒤 배포합니다.
6. 권한을 묻는 창이 나오면 허용합니다. "확인되지 않은 앱" 안내는 직접 만든 스크립트라서 나오는 것으로, **고급**을 눌러 진행합니다.
7. `https://script.google.com/macros/s/.../exec` 주소를 복사해 둡니다.

스크립트 내용이나 비밀번호를 나중에 바꾸면 **배포 관리 > 수정 > 새 버전**으로 다시 배포해야 반영됩니다.

## 3. 구글 지도 키

1. [Google Cloud 콘솔](https://console.cloud.google.com/)에서 프로젝트를 만들고 결제 카드를 등록합니다.
2. **API 및 서비스 > 라이브러리**에서 **Maps JavaScript API**와 **Places API (New)** 를 사용 설정합니다.
3. **사용자 인증 정보 > 사용자 인증 정보 만들기 > API 키**로 키를 만듭니다.
4. 키를 눌러 두 가지를 제한합니다. 키는 페이지에 공개되므로 꼭 필요합니다.
   - 애플리케이션 제한: **웹사이트**, `https://ssocouple.github.io/*`
   - API 제한: **Maps JavaScript API**, **Places API (New)**

## 4. 요금이 나오지 않게 하루 한도 걸기

각 API의 **할당량** 화면에서 하루(per day) 한도를 낮춥니다. 한 달 내내 다 써도 무료 범위의 3분의 1에서 3분의 2 정도만 쓰도록 여유 있게 잡았습니다.

| API | 항목 | 하루 한도 | 31일 내내 다 쓰면 | 월 무료 |
|---|---|---|---|---|
| Maps JavaScript API | 지도 열기 (Map loads) | 100 | 3,100 | 10,000 |
| Places API (New) | 장소 검색 (SearchText) | 50 | 1,550 | 5,000 |
| Places API (New) | 장소 정보 (GetPlace) | 80 | 2,480 | 5,000 |
| Places API (New) | 사진 (GetPhotoMedia) | 20 | 620 | 1,000 |

한도를 다 쓰면 그날은 사진 대신 아이콘이 나오고, 검색은 다음 날 다시 됩니다. 요금표가 바뀔 수 있으니 [구글 요금표](https://developers.google.com/maps/billing-and-pricing/pricing)를 한 번 확인하세요.

## 5. 두 값 넣기

[`js/config.js`](js/config.js)에 지도 키와 시트 주소를 넣고 저장하면 끝입니다.

## 확인용 명령

```bash
npm test
```

```bash
npm run e2e
```

일본 윤곽선: Natural Earth(퍼블릭 도메인). 예시 모드 지도: Leaflet, © OpenStreetMap 기여자.
