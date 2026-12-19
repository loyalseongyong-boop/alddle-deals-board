# 🛒 알뜰딜 보드 (alddle-deals-board)

당근 카페 **‘우리동네 알뜰살림’** 멤버를 위한 **생필품 가격 추적 · 최저가 보드**입니다.
빌드 도구 없이 **순수 정적 파일**로만 동작해서 Cloudflare Workers(Pages) · GitHub Pages 어디에나 그대로 올릴 수 있습니다.

- 콘셉트: `goodbuy.im` 처럼 **제품 이미지 + 할인율 배지 + 가격 추적 상태 + 가격 변동 그래프**로 “지금이 최저가인지” 판단하게 해 주는 보드
- 수익 모델: **쿠팡파트너스** · **네이버 쇼핑 커넥트** 링크
- 대상 사용자: 생활비 절약에 관심 있는 30~60대 → 큰 글씨·높은 명암비 유지, 모바일은 2열 카드

---

## 1. 주소

| 화면 | 주소 |
| --- | --- |
| 운영(Cloudflare Workers) | https://alddle-deals-board.loyalseongyong.workers.dev/ |
| 백업(GitHub Pages) | https://loyalseongyong-boop.github.io/alddle-deals-board/ |
| 저장소 | https://github.com/loyalseongyong-boop/alddle-deals-board |

`main` 브랜치에 푸시하면 Cloudflare Workers 가 자동으로 다시 배포하고, GitHub Pages 도 같은 내용을 배포합니다.

---

## 2. 파일 구성

```
index.html          화면 구조 (고지 배너 · 압축형 히어로/검색창 · 카테고리 · 상품 그리드 · 절약 테마 · 최저가 신청 배너 · 상세 모달)
styles.css          디자인 (화이트/블루, 상품 이미지 카드, 가격 그래프 모달, 모바일 2열)
app.js              데이터 로드 · 필터 · 정렬 · 검색 · 상세 모달 · 가격 그래프 · URL 조건 동기화
data/deals.json     ★ 운영자는 이 파일만 고치면 됩니다
wrangler.jsonc      Cloudflare Workers 정적 에셋 설정
.nojekyll           GitHub Pages 에서 Jekyll 처리 건너뛰기
```

---

## 3. 운영 방법 — `data/deals.json` 만 수정

### 3-1. 상품 한 건 추가하기

`deals` 배열에 아래 형식으로 한 덩어리 추가합니다. **쉼표(,) 위치**만 주의하세요.

```json
{
  "id": "d11",
  "name": "상품 이름 그대로 (쿠팡 표기와 같게)",
  "category": "생필품",
  "brand": "브랜드명",
  "originalPrice": 19900,
  "price": 12900,
  "unitPrice": "1개당 1,290원",
  "unitNote": "10개입 · 로켓배송",
  "memo": "한 줄 살림 메모 — 실제로 써 본 요령만 짧게",
  "tags": ["생필품", "대용량", "화장지"],
  "emoji": "🧻",
  "image": "https://.../상품이미지.jpg",
  "priceStatus": "가격추적중",
  "lowestPrice": 11900,
  "avgPrice": 15200,
  "priceHistory": [
    { "date": "2026-12-17", "price": 12900 },
    { "date": "2026-12-24", "price": 11900 }
  ],
  "recommended": 7,
  "badge": "베스트",
  "isExample": false,
  "coupangUrl": "https://link.coupang.com/a/XXXXXXXX"
}
```

| 필드 | 필수 | 설명 |
| --- | --- | --- |
| `id` | ✅ | 상품 고유값. 영문·숫자 (예: `d11`). 중복 금지 |
| `name` | ✅ | 상품명 |
| `category` | ✅ | `생필품` · `주방·세탁` · `겨울대비` · `식품·간식` 중 하나 (새 카테고리는 3-5 참고) |
| `brand` |  | 브랜드/산지 (카드 상단·이미지 플레이스홀더에 표시) |
| `originalPrice` |  | 정가(숫자만, 원 단위). 할인율 계산에 사용. 모르면 `null` |
| `price` | ✅ | 현재 확인가(숫자만). 화면에는 `12,900원`으로 표시 |
| `unitPrice` |  | 단위당 가격 **문구** (예: `1롤당 630원`, `100ml당 328원`) |
| `unitNote` |  | 용량·구성 (예: `30롤 · 3겹`) |
| `memo` |  | 한 줄 살림 메모 (카드·상세 모달에 표시) |
| `couponPrice` / `couponNote` |  | (선택) 계정 조건에 따라 달라지는 쿠폰가. 있으면 카드에 ‘🎟️ 쿠폰 적용 시 O원’, 상세 모달에 안내 문구를 표시합니다 |
| `tags` |  | 테마 매칭용 태그 배열. **테마의 `tag` 값과 같아야** 테마에 잡힙니다 |
| `emoji` |  | 이미지가 없거나 로딩 실패할 때 보여 줄 이모지 |
| `image` |  | (선택) 쿠팡이 제공하는 **상품 이미지 URL**. 있으면 카드·모달에 사진 표시, 없거나 실패하면 이모지 플레이스홀더로 자동 대체 |
| `priceStatus` |  | (선택) `역대 최저가` · `최저가 알림` · `가격추적중` 중 하나. 비우면 `가격추적중`으로 표시 |
| `lowestPrice` |  | (선택) 추적 최저가. 상세 모달에서 “추적 최저가 대비” 비교 |
| `avgPrice` |  | (선택) 평소(평균) 가격. 상세 모달에서 “평소 가격 대비” 비교 |
| `priceHistory` |  | (선택) `[{ "date": "2026-12-17", "price": 12900 }]` 배열. **2건 이상이면 상세 모달에 꺾은선 그래프**가 그려집니다 |
| `recommended` |  | 추천순 정렬 기준 숫자 (클수록 위로) |
| `badge` |  | 카드 상단 강조 라벨 (예: `베스트`, `제철`). 가격과 무관한 큐레이션 표시 |
| `isExample` |  | `true` 면 카드에 `예시` 표시가 붙습니다. 실제 링크를 넣으면 `false` |
| `platform` |  | (선택) 판매 플랫폼. `coupang`(기본값) 또는 `naver`. `naver` 면 카드 버튼이 ‘네이버 바로가기’, 모달 버튼이 ‘네이버에서 구매하기’로 바뀌고 모달에 네이버 대가성 문구가 표시됩니다 |
| `coupangUrl` | ✅(쿠팡) | 쿠팡파트너스 **단축 링크**(`https://link.coupang.com/a/...`). `platform` 이 `coupang` 일 때 사용 |
| `url` | ✅(네이버 등) | 네이버 쇼핑 커넥트 링크 등 범용 상품 링크. 있으면 `coupangUrl` 보다 우선 사용 |
| `partnerNotice` |  | (선택) 상품별 대가성 문구를 직접 지정. 없으면 플랫폼 기본 문구 사용 (네이버: `이 포스팅은 네이버 쇼핑 커넥트 활동의 일환으로, 판매 발생 시 수수료를 제공받습니다.`) |

> 할인율(%)은 `originalPrice`와 `price`로 **자동 계산**됩니다. 직접 적지 않습니다.
> 상품 목록 제목 아래 한 줄 요약(추적 중 상품 수 · 할인 상품 수)도 이 데이터에서 **매번 계산**합니다. 하드코딩 수치 없음.

### 3-2. 가격 추적 기록 쌓기 (최저가 알림의 핵심)

1. 가격을 확인한 날마다 그 상품의 `priceHistory`에 `{ "date": "...", "price": ... }`를 **한 줄 추가**하고 `price`를 현재가로 갱신합니다.
2. 기록이 2건 이상이면 상세 모달에 가격 그래프가, 1건이면 “아직 이력이 1회”라는 정직한 안내가 나옵니다. **없는 과거 가격을 만들어 넣지 마세요.**
3. 최저가를 갱신했다면 `lowestPrice`를 낮추고 `priceStatus`를 `역대 최저가`로 바꿉니다. 특가가 곧 끝난다면 `최저가 알림`을 쓰고, 끝나면 `가격추적중`으로 되돌립니다.
4. `avgPrice`는 최근 기록들의 평균을 직접 계산해 넣습니다.

### 3-3. 테마(큐레이션 묶음) 추가하기

`themes` 배열에 추가합니다. 카페 `💰 절약꿀팁` 글과 1:1로 연결하는 구조입니다.

```json
{
  "id": "winter-condensation",
  "emoji": "❄️",
  "title": "겨울 결로·곰팡이 대비",
  "subtitle": "창문 김서림, 벽 곰팡이 잡는 순서",
  "tag": "결로",
  "linkedPost": "💰 절약꿀팁 · 겨울 결로·동파 대비"
}
```

- `tag`: 이 테마를 누르면 `tags`에 이 값이 들어 있는 상품만 모입니다.
- `linkedPost`: 테마 카드에 함께 보여줄 카페 글 제목(안내용 문구).

### 3-4. 상단 안내 문구 / 기준일 / 인기 검색어 / 제안 링크

`meta` 를 수정합니다.

```json
"meta": {
  "title": "알뜰딜 보드",
  "updatedAt": "2026-12-17",
  "dataStatus": "쿠팡파트너스 실링크 반영 (2026-12-17 기준)",
  "suggestUrl": "https://cafe.daangn.com/yongdon-doeneun/posts/dE3rp1JA",
  "cafeName": "우리동네 알뜰살림",
  "hotKeywords": ["화장지", "세탁", "결로", "수세미", "뽁뽁이", "대용량"],
  "notice": "이 페이지에는 쿠팡파트너스 활동의 … 링크가 포함되어 있습니다."
}
```

| 키 | 설명 |
| --- | --- |
| `updatedAt` | 헤더의 ‘업데이트’ 날짜, 상세 모달 하단의 가격 기준일 |
| `notice` | 히어로 아래 주의 문구 (가격 변동 안내) |
| `suggestUrl` | **최저가 알림·상품 제안 CTA가 가리키는 주소.** 카페 전용 제안 글을 만들면 이 값만 바꾸면 됩니다 (현재: 카페 `💰 절약꿀팁` 제안 글 `dE3rp1JA`) |
| `cafeName` | 카페 이름 (안내 문구용) |
| `hotKeywords` | 검색창을 누르면 아래로 열리는 **추천 검색어** 칩. 실제 상품에 걸리는 단어로 넣어야 결과가 나옵니다 |

### 3-5. 카테고리를 늘리려면 (코드 2곳)

1. `index.html` 의 `#categoryTabs` 안에 버튼 추가
   ```html
   <button type="button" class="tab" data-category="반려동물" aria-pressed="false">반려동물</button>
   ```
2. `app.js` 맨 위 `const CATEGORIES = [...]` 배열에 `"반려동물"` 추가
   → 주소(`?cat=`)로 공유한 링크가 유지되도록 하는 목록입니다.

---

## 4. 최저가 알림 · 당근 카페 연동 흐름 (지금 방식)

사이트는 정적 파일이라 **자체 푸시 알림 서버가 없습니다.** 그래서 지금은 “사이트가 알려 주는 구조”로 운영합니다.

1. 사이트 하단 **‘원하는 생필품, 최저가 추적 신청하세요’** 배너 → `meta.suggestUrl`(당근 카페 `💰 절약꿀팁` 제안 글)로 이동
2. 카페 글·댓글로 들어온 제품을 운영진이 `deals.json`에 등록하고 `priceStatus: "가격추적중"`으로 추적 시작
3. 가격이 추적 최저가를 찍으면 `priceStatus: "역대 최저가"` + `lowestPrice` 갱신 → 보드 카드 배지가 바뀌고, 같은 내용을 카페 `🔥 핫딜정보` 글과 함께 올림
4. 상품 상세 모달의 **`이 상품 최저가 알림/문의 (당근 카페)`** 버튼도 같은 `suggestUrl`로 연결됩니다

> 나중에 사이트 안에서 직접 신청을 받고 싶다면 Cloudflare Workers + KV/D1 로 폼을 붙이면 됩니다(별도 작업).

---

## 5. 로컬에서 확인하기

`fetch` 로 JSON 을 읽기 때문에 **파일을 더블클릭해서 열면 목록이 비어 보입니다**(브라우저 보안 정책). 아래처럼 폴더에서 간단한 서버를 띄워 확인하세요.

```bash
cd work/coupang_deals_site
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080 접속
```

URL 로 공유할 수 있는 조건: `?cat=생필품` · `?theme=winter-condensation` · `?q=화장지` · `?sort=discount` · `?deal=d06` (특정 상품 상세 모달 바로 열기)

---

## 6. 배포

### Cloudflare Workers (현재 운영)

`wrangler.jsonc` 의 `assets.directory: "."` 설정으로 저장소 루트를 그대로 정적 자산으로 서빙합니다.
`main` 에 푸시하면 연결된 Cloudflare Workers 빌드가 자동으로 새 버전을 배포합니다.

### GitHub Pages (백업)

`main` 브랜치 루트를 그대로 배포합니다. 끄거나 바꾸려면:

```bash
gh api -X PUT repos/loyalseongyong-boop/alddle-deals-board/pages \
  -f 'source[branch]=main' -f 'source[path]=/'
```

---

## 7. 쿠팡파트너스 · 네이버 쇼핑 커넥트 운영 체크리스트

- [ ] 상단·하단 **대가성 고지 문구** 유지
      `이 페이지는 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.`
      `이 포스팅은 네이버 쇼핑 커넥트 활동의 일환으로, 판매 발생 시 수수료를 제공받습니다.`
- [ ] 모든 구매 링크에 `rel="sponsored noopener noreferrer"` 유지 (이미 적용됨)
- [ ] 상품명·이미지는 **판매처가 제공하는 소재만** 사용 (직접 촬영·편집 이미지 사용 금지)
- [ ] 가격은 수시로 바뀌므로 **“가격은 각 판매처 페이지 기준”** 문구 유지
- [ ] 링크는 반드시 **쿠팡파트너스 / 네이버 쇼핑 커넥트에서 발급한 링크**로 교체 (`coupangUrl`, 또는 네이버 상품은 `platform: "naver"` + `url`)
- [ ] 실제 링크로 바꾼 상품은 `isExample` 을 `false` 로

---

## 8. 향후 확장

1. **가격 수집 자동화** — 쿠팡파트너스 오픈 API(`goldbox`/`search`)로 `deals.json` 생성 → GitHub Actions 가 하루 1~2회 실행 → 변경 시 커밋 → 자동 재배포. 이때 `priceHistory`에 날짜별 가격이 자동으로 쌓입니다.
2. **최저가 알림 글 자동화** — `priceStatus`가 `역대 최저가`로 바뀐 상품만 골라 당근 카페 글·단톡방 보고를 만드는 스크립트.
3. `id` 는 상품 기준으로 고정해 두면, 카페에 공유한 링크(`?theme=...`, `?deal=...`)가 깨지지 않습니다.

**주의**: 쿠팡파트너스 API 키는 저장소(공개)에 커밋하지 말고 GitHub Actions Secret 으로 넣으세요.

---

## 9. 접근성 · 성능 메모

- 본문 16px 기준, 본문 대비 6:1 이상, 버튼 터치 영역 36~50px
- 키보드 포커스 링(`:focus-visible`), `Esc`·바깥 클릭으로 모달 닫기, `aria-haspopup="dialog"`
- `prefers-reduced-motion` · `prefers-contrast: more` · 인쇄 스타일 대응
- 외부 라이브러리 0개, 이미지 `loading="lazy"` + 실패 시 이모지 플레이스홀더 → 첫 로딩 가볍고 이미지가 깨져도 화면이 무너지지 않음
- 검색·카테고리·테마·정렬·상세 상품이 주소(`?cat=&theme=&q=&sort=&deal=`)에 남아 **카페에 링크로 공유 가능**
