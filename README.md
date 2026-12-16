# 🛒 알뜰딜 보드 (alddle-deals-board)

당근 카페 **‘우리동네 알뜰살림’** 멤버를 위한 **할인·핫딜 큐레이션 보드**입니다.
빌드 도구 없이 **순수 정적 파일**로만 동작해서 GitHub Pages · Cloudflare Pages 어디에나 그대로 올릴 수 있습니다.

- 대상 사용자: 30~60대 생활비 절약 관심층 (시니어 포함) → **큰 글씨 · 높은 명암비 · 모바일 우선**
- 수익 모델: **쿠팡파트너스** 링크 (지금은 예시 데이터, 링크만 교체하면 바로 운영 가능)

---

## 1. 미리보기

| 화면 | 주소 |
| --- | --- |
| GitHub Pages | https://loyalseongyong-boop.github.io/alddle-deals-board/ |
| 로컬 확인 | `work/coupang_deals_site/index.html` (아래 4번 참고) |

---

## 2. 파일 구성

```
index.html          화면 구조 (고지 배너 · 검색 · 카테고리 · 테마 · 상품 그리드 · 푸터)
styles.css          디자인 (모바일 우선, 큰 글씨, 높은 명암비)
app.js              데이터 로드 · 필터 · 정렬 · 검색 · URL 조건 동기화
data/deals.json     ★ 운영자는 이 파일만 고치면 됩니다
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
  "unitNote": "10개입 · 대용량",
  "memo": "한 줄 살림 메모 — 실제로 써 본 요령만 짧게",
  "tags": ["생필품", "대용량", "화장지"],
  "emoji": "🧻",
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
| `category` | ✅ | `생필품` · `주방·세탁` · `겨울대비` · `식품·간식` 중 하나 (새 카테고리는 아래 3-4 참고) |
| `brand` |  | 브랜드/산지 |
| `originalPrice` |  | 정가(숫자만, 원 단위). 할인율 계산에 사용 |
| `price` | ✅ | 현재가(숫자만). 화면에는 `12,900원`으로 표시 |
| `unitPrice` |  | 단위당 가격 **문구** (예: `1롤당 630원`, `100ml당 328원`) |
| `unitNote` |  | 용량·구성 (예: `30롤 · 3겹`) |
| `memo` |  | 한 줄 살림 메모 (💡 아이콘과 함께 카드에 표시) |
| `tags` |  | 테마 매칭용 태그 배열. **테마의 `tag` 값과 같아야** 테마에 잡힙니다 |
| `emoji` |  | 이미지가 없을 때 카드 상단에 표시할 이모지 |
| `image` |  | (선택) 상품 이미지 URL. 있으면 이모지 대신 표시 |
| `recommended` |  | 추천순 정렬 기준 숫자 (클수록 위로) |
| `badge` |  | 카드 상단 강조 라벨 (예: `베스트`, `제철`) |
| `isExample` |  | `true` 면 카드에 `예시` 표시가 붙습니다. **실제 링크를 넣으면 `false`** |
| `coupangUrl` | ✅ | 쿠팡파트너스 **단축 링크**(`https://link.coupang.com/a/...`) |

> 할인율(%)은 `originalPrice`와 `price`로 **자동 계산**됩니다. 직접 적지 않습니다.

### 3-2. 테마(큐레이션 묶음) 추가하기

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

### 3-3. 상단 안내 문구 / 기준일

`meta` 를 수정합니다.

```json
"meta": {
  "title": "알뜰딜 보드",
  "updatedAt": "2026-12-16",
  "dataStatus": "예시 데이터 — 쿠팡파트너스 링크 입력 전",
  "notice": "지금 보이는 상품·가격은 화면 확인용 예시입니다. ..."
}
```

- `updatedAt`: 헤더의 ‘업데이트’ 날짜
- `notice`: 히어로 아래 주의 문구 (예시 데이터 안내). 실제 운영 시에는 **가격 변동 안내**로 바꾸는 것을 권장합니다.

### 3-4. 카테고리를 늘리려면 (코드 2곳)

1. `index.html` 의 `#categoryTabs` 안에 버튼 추가
   ```html
   <button type="button" class="tab" data-category="반려동물" aria-pressed="false">반려동물</button>
   ```
2. `app.js` 맨 위 `const CATEGORIES = [...]` 배열에 `"반려동물"` 추가
   → 주소(`?cat=`)로 공유한 링크가 유지되도록 하는 목록입니다.

---

## 4. 로컬에서 확인하기

`fetch` 로 JSON 을 읽기 때문에 **파일을 더블클릭해서 열면 목록이 비어 보입니다**(브라우저 보안 정책). 아래처럼 폴더에서 간단한 서버를 띄워 확인하세요.

```bash
cd work/coupang_deals_site
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080 접속
```

---

## 5. Cloudflare Pages 연결 절차 (빌드 없이 배포)

1. Cloudflare 대시보드 → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. 이 저장소(`alddle-deals-board`) 선택
3. 빌드 설정
   - **Framework preset: `None`**
   - **Build command: (비움)**
   - **Build output directory: `/`**
4. **Save and Deploy** → `https://<프로젝트명>.pages.dev` 주소로 바로 열립니다.
5. 카페에는 이 주소(또는 연결한 사용자 도메인)를 공유하세요.

> 이후 `data/deals.json` 만 고쳐서 GitHub 에 올리면 Cloudflare Pages 가 자동으로 다시 배포합니다.

### GitHub Pages (현재 켜져 있음)

`main` 브랜치 루트를 그대로 배포합니다. 끄거나 바꾸려면:

```bash
gh api -X PUT repos/loyalseongyong-boop/alddle-deals-board/pages \
  -f 'source[branch]=main' -f 'source[path]=/'
```

---

## 6. 쿠팡파트너스 운영 체크리스트

- [ ] 상단·하단 **대가성 고지 문구** 유지
      `이 페이지는 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.`
- [ ] 모든 구매 링크에 `rel="sponsored noopener noreferrer"` 유지 (이미 적용됨)
- [ ] 상품명·이미지는 **쿠팡이 제공하는 소재만** 사용 (직접 촬영·편집 이미지 사용 금지)
- [ ] 가격은 수시로 바뀌므로 **“가격은 쿠팡 판매 페이지 기준”** 문구 유지
- [ ] 링크는 반드시 **쿠팡파트너스에서 발급한 단축 링크**로 교체 (`coupangUrl`)
- [ ] 실제 링크로 바꾼 상품은 `isExample` 을 `false` 로

---

## 7. 향후 확장 (쿠팡파트너스 API)

현재는 `data/deals.json` 을 사람이 직접 관리합니다. 자동화할 때는:

1. **수집 스크립트**(예: 파트너스 오픈 API `goldbox`/`search` 엔드포인트)가 아래 형태로 `deals.json` 을 생성하도록 합니다.
   ```json
   { "meta": {...}, "themes": [...], "deals": [...] }
   ```
2. GitHub Actions 로 하루 1~2회 실행 → 변경이 있으면 커밋 → Pages/Cloudflare 자동 재배포.
3. `id` 는 상품 ID 기반으로 고정해 두면, 카페에 공유한 링크(`?theme=...`)가 깨지지 않습니다.

**주의**: 쿠팡파트너스 API 는 파트너스 승인 후 발급되는 Access Key / Secret Key 가 필요하며, 호출 한도와 상품 노출 규정이 있습니다. 키는 절대 이 저장소(공개)에 커밋하지 말고 GitHub Actions Secret 으로 넣으세요.

---

## 8. 접근성 · 성능 메모

- 본문 17px 기준, 데스크톱 17.5px / 본문 대비 6:1 이상, 가격 24px 이상
- 터치 대상 최소 46~58px, 키보드 포커스 링(`:focus-visible`) 적용
- `prefers-reduced-motion` · `prefers-contrast: more` · 인쇄 스타일 대응
- 외부 라이브러리 0개, 이미지 없이 이모지 플레이스홀더 → 첫 로딩이 매우 가볍습니다
- 검색·카테고리·테마·정렬 상태가 주소(`?cat=&theme=&q=&sort=`)에 남아 **카페에 링크로 공유 가능**
