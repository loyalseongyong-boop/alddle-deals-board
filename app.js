/* =========================================================
   알뜰딜 보드 — app.js
   data/deals.json 만 수정하면 사이트에 그대로 반영됩니다.
   (스키마 설명은 README.md 참고)
   ========================================================= */
(function () {
  "use strict";

  const DATA_URL = "data/deals.json";
  const CATEGORIES = ["전체", "생필품", "주방·세탁", "겨울대비", "식품·간식"];
  const SORTS = ["recommended", "discount", "price"];
  const DEFAULT_SUGGEST_URL = "https://cafe.daangn.com/yongdon-doeneun";
  const STATUS_LABELS = ["역대 최저가", "최저가 알림", "가격추적중"];

  /* 판매 플랫폼별 표시 문구 (deal.platform 이 없으면 쿠팡) */
  const PLATFORMS = {
    coupang: {
      label: "쿠팡",
      cardCta: "쿠팡 바로가기",
      modalCta: "쿠팡에서 구매하기 →",
      shopUrl: "https://www.coupang.com/",
      notice: "이 페이지는 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."
    },
    naver: {
      label: "네이버",
      cardCta: "네이버 바로가기",
      modalCta: "네이버에서 구매하기 →",
      shopUrl: "https://shopping.naver.com/",
      notice: "이 포스팅은 네이버 쇼핑 커넥트 활동의 일환으로, 판매 발생 시 수수료를 제공받습니다."
    }
  };

  const state = {
    category: "전체",
    theme: null,
    q: "",
    sort: "recommended",
    dealId: null
  };

  let deals = [];
  let themes = [];
  let meta = {};
  let loaded = false;
  let lastFocus = null;
  let keywordOpen = false;

  const el = {
    updatedAt: document.getElementById("updatedAt"),
    dataNotice: document.getElementById("dataNotice"),
    searchWrap: document.getElementById("searchWrap"),
    keywordPanel: document.getElementById("keywordPanel"),
    keywordRow: document.getElementById("keywordRow"),
    search: document.getElementById("search"),
    searchClear: document.getElementById("searchClear"),
    boardSummary: document.getElementById("boardSummary"),
    categoryTabs: document.getElementById("categoryTabs"),
    themeGrid: document.getElementById("themeGrid"),
    dealGrid: document.getElementById("dealGrid"),
    resultSummary: document.getElementById("resultSummary"),
    sort: document.getElementById("sort"),
    filterStatus: document.getElementById("filterStatus"),
    filterStatusText: document.getElementById("filterStatusText"),
    resetFilters: document.getElementById("resetFilters"),
    emptyState: document.getElementById("emptyState"),
    emptyReset: document.getElementById("emptyReset"),
    errorState: document.getElementById("errorState"),
    retryLoad: document.getElementById("retryLoad"),
    suggestCta: document.getElementById("suggestCta"),
    dealModal: document.getElementById("dealModal"),
    dealModalPanel: document.getElementById("dealModalPanel")
  };

  /* ---------- 유틸 ---------- */

  const wonFmt = new Intl.NumberFormat("ko-KR");

  function won(n) {
    return wonFmt.format(Number(n) || 0) + "원";
  }

  function discountRate(deal) {
    const original = Number(deal.originalPrice) || 0;
    const price = Number(deal.price) || 0;
    if (!original || !price || original <= price) return 0;
    return Math.round((1 - price / original) * 100);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalize(text) {
    return String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  function themeMatches(deal, theme) {
    if (!theme) return true;
    const tags = Array.isArray(deal.tags) ? deal.tags : [];
    return tags.indexOf(theme.tag) !== -1;
  }

  function shortDate(value) {
    const text = String(value || "");
    const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return text;
    return Number(match[2]) + "." + Number(match[3]);
  }

  function suggestUrl() {
    return meta.suggestUrl || DEFAULT_SUGGEST_URL;
  }

  /* 가격 추적 상태: priceStatus 가 있으면 그대로, 없으면 '가격추적중' */
  function priceStatus(deal) {
    const value = String(deal.priceStatus || "").trim();
    return STATUS_LABELS.indexOf(value) !== -1 ? value : "가격추적중";
  }

  /* 판매 플랫폼: platform 이 'naver' 면 네이버, 그 외(또는 없음)는 쿠팡 */
  function platformOf(deal) {
    const value = String(deal && deal.platform || "").toLowerCase();
    return value === "naver" ? "naver" : "coupang";
  }

  function platformInfo(deal) {
    return PLATFORMS[platformOf(deal)];
  }

  /* 상품 링크: 범용 url 우선, 없으면 플랫폼별 기존 필드 */
  function dealUrl(deal) {
    if (!deal) return "";
    if (deal.url) return deal.url;
    if (platformOf(deal) === "naver") return deal.naverUrl || "";
    return deal.coupangUrl || "";
  }

  /* 대가성 문구: 상품에 partnerNotice 가 있으면 우선, 없으면 플랫폼 기본 문구 */
  function partnerNotice(deal) {
    const custom = String(deal && deal.partnerNotice || "").trim();
    return custom || platformInfo(deal).notice;
  }

  /* 모달에 대가성 문구를 따로 보여 줄 상품(네이버 등 쿠팡 외 플랫폼·개별 문구 지정) */
  function needsPartnerNotice(deal) {
    return platformOf(deal) !== "coupang" || !!(deal && String(deal.partnerNotice || "").trim());
  }

  function statusClass(deal) {
    const s = priceStatus(deal);
    if (s === "역대 최저가") return "status-low";
    if (s === "최저가 알림") return "status-alert";
    return "status-track";
  }

  /* 가격 이력 정리 (날짜 오름차순, 유효값만) */
  function pricePoints(deal) {
    const history = Array.isArray(deal.priceHistory) ? deal.priceHistory : [];
    return history
      .map(function (item) {
        return { date: String(item && item.date || ""), price: Number(item && item.price) };
      })
      .filter(function (item) {
        return item.date && isFinite(item.price) && item.price > 0;
      })
      .sort(function (a, b) {
        return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
      });
  }

  /* 이미지 자리 (이미지가 없거나 실패하면 이모지 플레이스홀더) */
  function thumbHtml(deal, altText) {
    const emoji = escapeHtml(deal.emoji || "🛍️");
    const brand = deal.brand ? '<span class="thumb-brand">' + escapeHtml(deal.brand) + "</span>" : "";
    const note = deal.image ? "" : '<span class="thumb-note">이미지 준비 중</span>';
    const img = deal.image
      ? '<img class="thumb-img" src="' + escapeHtml(deal.image) + '" alt="' +
        escapeHtml(altText || "") + '" referrerpolicy="no-referrer" decoding="async" onerror="this.remove()">'
      : "";
    return (
      '<span class="thumb">' +
      '<span class="thumb-fallback" aria-hidden="true"><span class="thumb-emoji">' + emoji + "</span>" +
      brand + note + "</span>" +
      img +
      "</span>"
    );
  }

  /* ---------- URL 동기화 (카페에 링크 공유할 때 조건이 유지됩니다) ---------- */

  function readUrlState() {
    let params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch (err) {
      return;
    }
    const cat = params.get("cat");
    if (cat && CATEGORIES.indexOf(cat) !== -1) state.category = cat;

    const themeId = params.get("theme");
    if (themeId) state.theme = themeId;

    const q = params.get("q");
    if (q) state.q = q;

    const sort = params.get("sort");
    if (sort && SORTS.indexOf(sort) !== -1) state.sort = sort;

    const dealId = params.get("deal");
    if (dealId) state.dealId = dealId;
  }

  function writeUrlState() {
    if (!window.history || !window.history.replaceState) return;
    const params = new URLSearchParams();
    if (state.category !== "전체") params.set("cat", state.category);
    if (state.theme) params.set("theme", state.theme);
    if (state.q) params.set("q", state.q);
    if (state.sort !== "recommended") params.set("sort", state.sort);
    if (state.dealId) params.set("deal", state.dealId);

    const query = params.toString();
    const url = window.location.pathname + (query ? "?" + query : "") + window.location.hash;
    try {
      window.history.replaceState(null, "", url);
    } catch (err) {
      /* file:// 등에서 실패해도 화면 동작에는 영향 없음 */
    }
  }

  /* ---------- 필터 / 정렬 ---------- */

  function visibleDeals() {
    const q = normalize(state.q);
    const theme = themes.filter(function (t) { return t.id === state.theme; })[0] || null;

    const list = deals.filter(function (deal) {
      if (state.category !== "전체" && deal.category !== state.category) return false;
      if (!themeMatches(deal, theme)) return false;
      if (!q) return true;

      const haystack = normalize([
        deal.name,
        deal.brand,
        deal.category,
        deal.memo,
        deal.unitNote,
        (deal.tags || []).join(" ")
      ].join(" "));
      return haystack.indexOf(q) !== -1;
    });

    list.sort(function (a, b) {
      if (state.sort === "discount") {
        const diff = discountRate(b) - discountRate(a);
        if (diff !== 0) return diff;
        return (Number(a.price) || 0) - (Number(b.price) || 0);
      }
      if (state.sort === "price") {
        return (Number(a.price) || 0) - (Number(b.price) || 0);
      }
      const rec = (Number(b.recommended) || 0) - (Number(a.recommended) || 0);
      if (rec !== 0) return rec;
      return discountRate(b) - discountRate(a);
    });

    return list;
  }

  /* ---------- 요약 (모두 실제 데이터에서 계산) ---------- */

  /* 카드마다 반복되던 ‘가격추적중’ 배지를 빼고, 목록 제목 옆 한 줄로 합칩니다. */
  function renderStats() {
    const total = deals.length;
    let discountCount = 0;

    deals.forEach(function (deal) {
      if (discountRate(deal) > 0) discountCount += 1;
    });

    el.boardSummary.textContent = "추적 중 " + total + "종 · 할인 " + discountCount + "종";
  }

  function renderKeywords() {
    const list = Array.isArray(meta.hotKeywords) && meta.hotKeywords.length
      ? meta.hotKeywords
      : ["화장지", "세탁", "결로", "수세미", "뽁뽁이"];

    el.keywordRow.innerHTML = list.map(function (word) {
      return '<button type="button" class="keyword" data-keyword="' + escapeHtml(word) + '">' + escapeHtml(word) + "</button>";
    }).join("");
  }

  /* ---------- 렌더 ---------- */

  function renderTabs() {
    const buttons = el.categoryTabs.querySelectorAll(".tab");
    Array.prototype.forEach.call(buttons, function (btn) {
      const isActive = btn.getAttribute("data-category") === state.category;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
  }

  function renderThemes() {
    if (!themes.length) {
      el.themeGrid.innerHTML = "";
      return;
    }

    el.themeGrid.innerHTML = themes.map(function (theme) {
      const count = deals.filter(function (deal) { return themeMatches(deal, theme); }).length;
      const isActive = state.theme === theme.id;
      return [
        '<button type="button" class="theme-card' + (isActive ? " is-active" : "") + '"',
        ' data-theme-id="' + escapeHtml(theme.id) + '"',
        ' aria-pressed="' + (isActive ? "true" : "false") + '">',
        '<span class="theme-emoji" aria-hidden="true">' + escapeHtml(theme.emoji || "🧺") + "</span>",
        '<span class="theme-body">',
        '<span class="theme-title">' + escapeHtml(theme.title) + "</span>",
        '<span class="theme-sub">' + escapeHtml(theme.subtitle || "") + "</span>",
        '<span class="theme-foot">',
        '<span class="theme-count">' + count + "개 상품</span>",
        theme.linkedPost
          ? '<span class="theme-linked">' + escapeHtml(theme.linkedPost) + "</span>"
          : "",
        "</span></span></button>"
      ].join("");
    }).join("");
  }

  function cardHtml(deal) {
    const rate = discountRate(deal);
    const unitBits = [];
    if (deal.unitPrice) unitBits.push("<strong>" + escapeHtml(deal.unitPrice) + "</strong>");
    if (deal.unitNote) unitBits.push(escapeHtml(deal.unitNote));

    return [
      '<article class="card" data-id="' + escapeHtml(deal.id) + '">',
      '<button type="button" class="card-hit" data-id="' + escapeHtml(deal.id) + '" aria-haspopup="dialog">',
      '<span class="card-thumb">',
      thumbHtml(deal, ""),
      rate > 0 ? '<span class="badge-rate">' + rate + "%</span>" : "",
      priceStatus(deal) !== "가격추적중"
        ? '<span class="badge-status ' + statusClass(deal) + '">' + escapeHtml(priceStatus(deal)) + "</span>"
        : "",
      "</span>",
      '<span class="card-body">',
      '<span class="card-tags">',
      '<span class="chip chip-cat">' + escapeHtml(deal.category || "기타") + "</span>",
      deal.badge ? '<span class="chip chip-best">' + escapeHtml(deal.badge) + "</span>" : "",
      deal.isExample ? '<span class="chip chip-example">예시</span>' : "",
      "</span>",
      deal.brand ? '<span class="card-brand">' + escapeHtml(deal.brand) + "</span>" : "",
      '<span class="card-name">' + escapeHtml(deal.name) + "</span>",
      '<span class="price-row">',
      '<span class="price">' + won(deal.price) + "</span>",
      "</span>",
      deal.originalPrice && Number(deal.originalPrice) > Number(deal.price)
        ? '<span class="price-origin">정가 <del>' + won(deal.originalPrice) + "</del></span>"
        : "",
      unitBits.length ? '<span class="card-unit">' + unitBits.join(" · ") + "</span>" : "",
      deal.couponPrice ? '<span class="card-coupon">🎟️ 쿠폰 적용 시 ' + won(deal.couponPrice) + "</span>" : "",
      "</span>",
      "</button>",
      '<a class="card-cta" href="' + escapeHtml(dealUrl(deal) || platformInfo(deal).shopUrl) +
        '" target="_blank" rel="sponsored noopener noreferrer">',
      '<span>' + escapeHtml(platformInfo(deal).cardCta) + '</span><span class="cta-arrow" aria-hidden="true">→</span>',
      "</a>",
      "</article>"
    ].join("");
  }

  function renderSummary(list) {
    if (!loaded) return;
    const filtered = state.category !== "전체" || !!state.theme || !!state.q;
    if (!filtered && list.length) {
      el.resultSummary.hidden = true;
      el.resultSummary.textContent = "";
      return;
    }
    el.resultSummary.hidden = false;
    if (!list.length) {
      el.resultSummary.textContent = "조건에 맞는 상품이 없습니다.";
      return;
    }
    const theme = themes.filter(function (t) { return t.id === state.theme; })[0];
    const sortLabel = state.sort === "discount" ? "할인율순" : state.sort === "price" ? "낮은 가격순" : "추천순";
    const bits = [];
    bits.push(state.category === "전체" ? "전체" : state.category);
    if (theme) bits.push(theme.title);
    if (state.q) bits.push("‘" + state.q + "’ 검색");
    bits.push("총 " + list.length + "개");
    bits.push(sortLabel);
    el.resultSummary.textContent = bits.join(" · ");
  }

  function renderFilterStatus() {
    const active = state.category !== "전체" || !!state.theme || !!state.q;
    el.filterStatus.hidden = !active;
    if (!active) return;

    const theme = themes.filter(function (t) { return t.id === state.theme; })[0];
    const bits = [];
    if (state.category !== "전체") bits.push("카테고리 <span>" + escapeHtml(state.category) + "</span>");
    if (theme) bits.push("테마 <span>" + escapeHtml(theme.title) + "</span>");
    if (state.q) bits.push("검색어 <span>" + escapeHtml(state.q) + "</span>");
    el.filterStatusText.innerHTML = "지금 고른 조건: " + bits.join(" · ");
  }

  function render() {
    if (!loaded) return;
    const list = visibleDeals();

    renderTabs();
    renderThemes();
    renderSummary(list);
    renderFilterStatus();

    el.dealGrid.innerHTML = list.map(cardHtml).join("");
    el.emptyState.hidden = list.length !== 0;
    el.errorState.hidden = true;
    el.searchClear.hidden = !state.q;
    el.sort.value = state.sort;
  }

  /* ---------- 가격 그래프 ---------- */

  function chartSvg(points) {
    const W = 560;
    const H = 220;
    const padL = 52;
    const padR = 18;
    const padT = 20;
    const padB = 32;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const prices = points.map(function (p) { return p.price; });
    const dataMin = Math.min.apply(null, prices);
    const dataMax = Math.max.apply(null, prices);
    /* 선이 위아래 끝에 붙지 않도록 그리는 범위에만 여백을 주고(세로 12%),
       축 눈금에는 실제 확인 가격을 그대로 적습니다. */
    let min = dataMin;
    let max = dataMax;
    const span = dataMax - dataMin;
    if (span > 0) {
      min -= span * 0.12;
      max += span * 0.12;
    } else {
      const pad = Math.max(Math.round(min * 0.05), 500);
      min -= pad;
      max += pad;
    }

    const xAt = function (i) {
      return points.length === 1 ? padL + innerW / 2 : padL + (innerW * i) / (points.length - 1);
    };
    const yAt = function (v) {
      return padT + innerH * (1 - (v - min) / (max - min));
    };

    const coords = prices.map(function (v, i) { return [xAt(i), yAt(v)]; });
    const linePath = coords
      .map(function (c, i) { return (i ? "L" : "M") + c[0].toFixed(1) + " " + c[1].toFixed(1); })
      .join(" ");
    const last = coords[coords.length - 1];
    const first = coords[0];
    const areaPath = linePath +
      " L" + last[0].toFixed(1) + " " + (padT + innerH).toFixed(1) +
      " L" + first[0].toFixed(1) + " " + (padT + innerH).toFixed(1) + " Z";

    const gid = "chartGrad";
    const ticks = [dataMax, (dataMax + dataMin) / 2, dataMin];
    const tickHtml = ticks.map(function (v) {
      const y = yAt(v);
      return (
        '<line class="chart-grid" x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '"></line>' +
        '<text class="chart-axis" x="' + (padL - 10) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end">' +
        wonFmt.format(Math.round(v)) + "</text>"
      );
    }).join("");

    const dotHtml = coords.map(function (c, i) {
      const isLast = i === coords.length - 1;
      return (
        '<circle class="chart-dot' + (isLast ? " is-last" : "") + '" cx="' + c[0].toFixed(1) +
        '" cy="' + c[1].toFixed(1) + '" r="' + (isLast ? 5 : 3.2) + '"></circle>'
      );
    }).join("");

    const xLabels =
      '<text class="chart-axis" x="' + padL + '" y="' + (H - 8) + '" text-anchor="start">' +
      escapeHtml(shortDate(points[0].date)) + "</text>" +
      '<text class="chart-axis" x="' + (W - padR) + '" y="' + (H - 8) + '" text-anchor="end">' +
      escapeHtml(shortDate(points[points.length - 1].date)) + "</text>";

    const lastLabel =
      '<text class="chart-value" x="' + (last[0] - 6).toFixed(1) + '" y="' + (last[1] - 14).toFixed(1) +
      '" text-anchor="end">' + wonFmt.format(prices[prices.length - 1]) + "원</text>";

    return (
      '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="가격 변동 추이 그래프">' +
      "<defs><linearGradient id=\"" + gid + "\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">" +
      '<stop offset="0%" stop-color="#1b64f2" stop-opacity="0.22"></stop>' +
      '<stop offset="100%" stop-color="#1b64f2" stop-opacity="0"></stop>' +
      "</linearGradient></defs>" +
      tickHtml +
      '<path class="chart-area" d="' + areaPath + '" fill="url(#' + gid + ')"></path>' +
      '<path class="chart-line" d="' + linePath + '"></path>' +
      dotHtml +
      lastLabel +
      xLabels +
      "</svg>"
    );
  }

  function chartBlock(deal) {
    const points = pricePoints(deal);

    if (points.length >= 2) {
      return (
        '<div class="chart-wrap">' + chartSvg(points) + "</div>" +
        '<p class="price-foot">가격 기록 ' + points.length + "회 · " +
        escapeHtml(shortDate(points[0].date)) + " ~ " + escapeHtml(shortDate(points[points.length - 1].date)) +
        " 확인가 기준</p>"
      );
    }

    const one = points[0];
    return (
      '<div class="chart-empty">' +
      '<p class="chart-empty-title">아직 가격 이력이 ' + (one ? "1회" : "0회") + "예요</p>" +
      "<p>그래프는 <strong>2회 이상</strong> 기록이 쌓이면 자동으로 그려집니다. " +
      "없는 과거 가격을 지어내지 않고, 확인한 기록만 보여드려요.</p>" +
      (one
        ? '<p class="chart-empty-point">' + escapeHtml(one.date) + " 확인가 <strong>" + won(one.price) + "</strong></p>"
        : "") +
      "</div>"
    );
  }

  /* ---------- 상품 상세 모달 ---------- */

  function modalHtml(deal) {
    const rate = discountRate(deal);
    const points = pricePoints(deal);
    const price = Number(deal.price) || 0;
    const original = Number(deal.originalPrice) || 0;
    const avg = Number(deal.avgPrice) || 0;
    const lowest = Number(deal.lowestPrice) || 0;
    const rows = [];

    rows.push('<li><span>현재 확인가</span><strong class="row-now">' + won(price) + "</strong></li>");
    if (original > price) {
      rows.push('<li><span>정가(표시가)</span><strong>' + won(original) + "</strong></li>");
      rows.push(
        '<li><span>정가 대비</span><strong class="is-good">' + Math.round((1 - price / original) * 100) + "% 저렴</strong></li>"
      );
    }
    if (avg > 0) {
      const diff = Math.round((1 - price / avg) * 100);
      rows.push(
        '<li><span>평소 가격 대비</span><strong class="' + (diff >= 0 ? "is-good" : "is-bad") + '">' +
        (diff >= 0 ? diff + "% 저렴" : Math.abs(diff) + "% 비쌈") + " (" + won(avg) + ")</strong></li>"
      );
    }
    if (lowest > 0) {
      rows.push(
        '<li><span>추적 최저가 대비</span><strong class="' + (price <= lowest ? "is-good" : "") + '">' +
        (price <= lowest ? "지금이 최저가" : "+" + won(price - lowest)) +
        " (" + won(lowest) + ")</strong></li>"
      );
    }
    if (!avg && !lowest) {
      rows.push(
        '<li><span>평소 가격·추적 최저가</span><strong class="is-muted">기록이 쌓이면 자동 비교</strong></li>'
      );
    }

    const unitBits = [];
    if (deal.unitPrice) unitBits.push("<strong>" + escapeHtml(deal.unitPrice) + "</strong>");
    if (deal.unitNote) unitBits.push(escapeHtml(deal.unitNote));

    return [
      '<div class="modal-head">',
      '<span class="chip chip-cat">' + escapeHtml(deal.category || "기타") + "</span>",
      '<button type="button" class="modal-close" aria-label="상세 닫기">✕</button>',
      "</div>",
      '<div class="modal-scroll">',
      '<div class="modal-thumb">',
      thumbHtml(deal, deal.name),
      rate > 0 ? '<span class="badge-rate">' + rate + "%</span>" : "",
      '<span class="badge-status ' + statusClass(deal) + '">' + escapeHtml(priceStatus(deal)) + "</span>",
      "</div>",
      '<div class="modal-info">',
      deal.brand ? '<p class="modal-brand">' + escapeHtml(deal.brand) + "</p>" : "",
      '<h2 class="modal-title" id="dealModalTitle">' + escapeHtml(deal.name) + "</h2>",
      unitBits.length ? '<p class="modal-unit">' + unitBits.join(" · ") + "</p>" : "",
      '<div class="modal-price">',
      '<span class="modal-now">' + won(deal.price) + "</span>",
      rate > 0 ? '<span class="modal-rate">' + rate + "%</span>" : "",
      original > price ? '<span class="modal-was">정가 <del>' + won(original) + "</del></span>" : "",
      "</div>",
      deal.couponNote ? '<p class="modal-coupon">🎟️ ' + escapeHtml(deal.couponNote) + "</p>" : "",
      deal.memo ? '<p class="modal-memo">💡 ' + escapeHtml(deal.memo) + "</p>" : "",
      '<section class="price-panel" aria-labelledby="pricePanelTitle">',
      '<h3 id="pricePanelTitle">가격 요약</h3>',
      '<ul class="price-rows">' + rows.join("") + "</ul>",
      chartBlock(deal),
      "</section>",
      "</div>",
      "</div>",
      '<div class="modal-actions">',
      '<a class="btn-buy" href="' + escapeHtml(dealUrl(deal) || platformInfo(deal).shopUrl) +
        '" target="_blank" rel="sponsored noopener noreferrer">' + escapeHtml(platformInfo(deal).modalCta) + '</a>',
      '<a class="btn-cafe" href="' + escapeHtml(suggestUrl()) +
        '" target="_blank" rel="noopener noreferrer">이 상품 최저가 알림/문의 (당근 카페)</a>',
      "</div>",
      needsPartnerNotice(deal)
        ? '<p class="modal-partner" role="note">' + escapeHtml(partnerNotice(deal)) + '</p>'
        : "",
      '<p class="modal-note">가격은 ' + escapeHtml(meta.updatedAt || "확인 시점") + " 확인 기준이며, 결제 화면의 금액이 최종입니다. 가격 추적은 확인할 때마다 기록됩니다.</p>"
    ].join("");
  }

  function openDeal(id) {
    const deal = deals.filter(function (d) { return d.id === id; })[0];
    if (!deal) return;

    lastFocus = document.activeElement;
    el.dealModalPanel.innerHTML = modalHtml(deal);
    state.dealId = deal.id;
    writeUrlState();

    if (typeof el.dealModal.showModal === "function") {
      if (!el.dealModal.open) el.dealModal.showModal();
    } else {
      el.dealModal.setAttribute("open", "");
    }
    document.body.classList.add("modal-open");

    const closeBtn = el.dealModalPanel.querySelector(".modal-close");
    if (closeBtn) closeBtn.focus();
  }

  function closeDeal() {
    if (el.dealModal.open && typeof el.dealModal.close === "function") {
      el.dealModal.close();
    } else {
      el.dealModal.removeAttribute("open");
    }
    /* close 이벤트가 없는 환경(구형 브라우저)에서도 화면 상태를 되돌립니다 */
    document.body.classList.remove("modal-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    if (state.dealId) {
      state.dealId = null;
      writeUrlState();
    }
  }

  /* ---------- 추천 키워드 드롭다운 ---------- */

  function openKeywords() {
    if (!el.keywordPanel || !el.keywordRow.children.length) return;
    if (!keywordOpen) {
      keywordOpen = true;
      el.keywordPanel.hidden = false;
      el.search.setAttribute("aria-expanded", "true");
    }
  }

  function closeKeywords() {
    if (!el.keywordPanel) return;
    keywordOpen = false;
    el.keywordPanel.hidden = true;
    el.search.setAttribute("aria-expanded", "false");
  }

  /* ---------- 이벤트 ---------- */

  /* 카테고리와 테마는 함께 걸면 결과가 0개가 되기 쉬워서,
     하나를 고르면 다른 하나는 풀어 줍니다 (시니어 사용자 배려). */
  function setCategory(category) {
    state.category = CATEGORIES.indexOf(category) !== -1 ? category : "전체";
    state.theme = null;
    writeUrlState();
    render();
  }

  function toggleTheme(themeId) {
    const next = state.theme === themeId ? null : themeId;
    state.theme = next;
    if (next) state.category = "전체";
    writeUrlState();
    render();
  }

  function resetFilters(keepQuery) {
    state.category = "전체";
    state.theme = null;
    if (!keepQuery) {
      state.q = "";
      el.search.value = "";
    }
    writeUrlState();
    render();
  }

  function bindEvents() {
    el.categoryTabs.addEventListener("click", function (event) {
      const btn = event.target.closest(".tab");
      if (!btn) return;
      setCategory(btn.getAttribute("data-category"));
    });

    el.themeGrid.addEventListener("click", function (event) {
      const btn = event.target.closest(".theme-card");
      if (!btn) return;
      toggleTheme(btn.getAttribute("data-theme-id"));
    });

    el.keywordRow.addEventListener("click", function (event) {
      const btn = event.target.closest(".keyword");
      if (!btn) return;
      state.q = btn.getAttribute("data-keyword") || "";
      state.theme = null;
      el.search.value = state.q;
      closeKeywords();
      writeUrlState();
      render();
      const list = visibleDeals();
      if (list.length) {
        const target = document.getElementById("dealsTitle");
        if (target && target.scrollIntoView) target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    /* 추천 키워드는 검색창을 누르면 드롭다운으로 열리고, 바깥을 누르면 닫힙니다. */
    el.search.addEventListener("focus", openKeywords);
    el.search.addEventListener("click", openKeywords);

    document.addEventListener("click", function (event) {
      if (!keywordOpen) return;
      if (el.searchWrap && el.searchWrap.contains(event.target)) return;
      closeKeywords();
    });

    let searchTimer = null;
    el.search.addEventListener("input", function () {
      const value = el.search.value;
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(function () {
        state.q = value.trim();
        writeUrlState();
        render();
      }, 140);
    });

    el.search.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        state.q = el.search.value.trim();
        closeKeywords();
        writeUrlState();
        render();
      }
      if (event.key === "Escape") {
        if (keywordOpen) {
          closeKeywords();
          return;
        }
        el.search.value = "";
        resetFilters(false);
        el.search.focus();
      }
    });

    el.searchClear.addEventListener("click", function () {
      el.search.value = "";
      state.q = "";
      writeUrlState();
      render();
      el.search.focus();
      closeKeywords();
    });

    el.sort.addEventListener("change", function () {
      const value = el.sort.value;
      state.sort = SORTS.indexOf(value) !== -1 ? value : "recommended";
      writeUrlState();
      render();
    });

    el.resetFilters.addEventListener("click", function () { resetFilters(false); });
    el.emptyReset.addEventListener("click", function () { resetFilters(false); });
    el.retryLoad.addEventListener("click", function () { load(); });

    /* 카드를 누르면 상세 모달 (쿠팡 바로가기 버튼은 링크로 그대로 동작) */
    el.dealGrid.addEventListener("click", function (event) {
      const hit = event.target.closest(".card-hit");
      if (!hit) return;
      openDeal(hit.getAttribute("data-id"));
    });

    el.dealModalPanel.addEventListener("click", function (event) {
      const closeBtn = event.target.closest(".modal-close");
      if (closeBtn) {
        closeDeal();
        return;
      }
      /* 모달 안에서 카페/쿠팡 링크는 새 탭으로 열리므로 모달은 그대로 둡니다 */
    });

    /* 백드롭(모달 바깥) 클릭 시 닫기 */
    el.dealModal.addEventListener("click", function (event) {
      if (event.target === el.dealModal) closeDeal();
    });

    el.dealModal.addEventListener("close", function () {
      document.body.classList.remove("modal-open");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
      if (state.dealId) {
        state.dealId = null;
        writeUrlState();
      }
    });
  }

  /* ---------- 데이터 로드 ---------- */

  function applyData(data) {
    deals = Array.isArray(data.deals) ? data.deals : [];
    themes = Array.isArray(data.themes) ? data.themes : [];
    meta = data.meta || {};

    if (state.theme && !themes.some(function (t) { return t.id === state.theme; })) {
      state.theme = null;
    }
    if (meta.title) document.title = meta.title + " — 생필품 가격 추적·최저가 보드";

    el.updatedAt.textContent = meta.updatedAt || "—";
    if (meta.notice) {
      el.dataNotice.textContent = meta.notice;
      el.dataNotice.hidden = false;
    }
    if (el.suggestCta) el.suggestCta.href = suggestUrl();

    loaded = true;
    renderKeywords();
    renderStats();
    render();

    if (state.dealId) {
      const target = deals.filter(function (d) { return d.id === state.dealId; })[0];
      if (target) openDeal(target.id);
    }
  }

  function showError() {
    loaded = false;
    el.resultSummary.textContent = "상품 목록을 불러오지 못했습니다.";
    el.dealGrid.innerHTML = "";
    el.emptyState.hidden = true;
    el.filterStatus.hidden = true;
    el.errorState.hidden = false;
    el.updatedAt.textContent = "—";
  }

  function load() {
    el.errorState.hidden = true;
    el.resultSummary.textContent = "상품을 불러오는 중…";

    fetch(DATA_URL + "?v=" + Date.now(), { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        applyData(data);
      })
      .catch(function (error) {
        console.error("[알뜰딜 보드] deals.json 로드 실패:", error);
        showError();
      });
  }

  /* ---------- 시작 ---------- */

  readUrlState();
  if (state.q) el.search.value = state.q;
  bindEvents();
  renderTabs();
  load();
})();
