/* =========================================================
   알뜰딜 보드 — app.js
   data/deals.json 만 수정하면 사이트에 그대로 반영됩니다.
   (스키마 설명은 README.md 참고)
   ========================================================= */
(function () {
  "use strict";

  const DATA_URL = "data/deals.json";
  const CATEGORIES = ["전체", "생필품", "주방·세탁", "겨울대비", "식품·간식"];

  const state = {
    category: "전체",
    theme: null,
    q: "",
    sort: "recommended"
  };

  let deals = [];
  let themes = [];
  let meta = {};
  let loaded = false;

  const el = {
    updatedAt: document.getElementById("updatedAt"),
    dataNotice: document.getElementById("dataNotice"),
    search: document.getElementById("search"),
    searchClear: document.getElementById("searchClear"),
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
    retryLoad: document.getElementById("retryLoad")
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
    if (sort === "discount" || sort === "recommended") state.sort = sort;
  }

  function writeUrlState() {
    if (!window.history || !window.history.replaceState) return;
    const params = new URLSearchParams();
    if (state.category !== "전체") params.set("cat", state.category);
    if (state.theme) params.set("theme", state.theme);
    if (state.q) params.set("q", state.q);
    if (state.sort !== "recommended") params.set("sort", state.sort);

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
      const rec = (Number(b.recommended) || 0) - (Number(a.recommended) || 0);
      if (rec !== 0) return rec;
      return discountRate(b) - discountRate(a);
    });

    return list;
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
    const tags = [];

    tags.push('<span class="chip chip-cat">' + escapeHtml(deal.category || "기타") + "</span>");
    if (deal.badge) {
      tags.push('<span class="chip chip-best">' + escapeHtml(deal.badge) + "</span>");
    }
    if (deal.isExample) {
      tags.push('<span class="chip chip-example">예시</span>');
    }

    const thumb = deal.image
      ? '<img src="' + escapeHtml(deal.image) + '" alt="" loading="lazy" decoding="async">'
      : escapeHtml(deal.emoji || "🛍️");

    const unitBits = [];
    if (deal.unitPrice) unitBits.push('<strong>' + escapeHtml(deal.unitPrice) + "</strong>");
    if (deal.unitNote) unitBits.push(escapeHtml(deal.unitNote));

    const href = deal.coupangUrl || "https://www.coupang.com/";

    return [
      '<article class="card" data-id="' + escapeHtml(deal.id) + '">',
      '<div class="card-thumb" aria-hidden="true">' + thumb + "</div>",
      '<div class="card-body">',
      '<div class="card-tags">' + tags.join("") + "</div>",
      '<h3 class="card-name">' + escapeHtml(deal.name) + "</h3>",
      unitBits.length
        ? '<p class="card-unit">' + unitBits.join(" · ") + "</p>"
        : "",
      '<div class="price-row">',
      rate > 0 ? '<span class="discount-rate">' + rate + "%</span>" : "",
      '<span class="price">' + won(deal.price) + "</span>",
      "</div>",
      deal.originalPrice && Number(deal.originalPrice) > Number(deal.price)
        ? '<p class="price-origin">정가 <del>' + won(deal.originalPrice) + "</del></p>"
        : "",
      deal.memo ? '<p class="card-memo">💡 ' + escapeHtml(deal.memo) + "</p>" : "",
      '<a class="card-cta" href="' + escapeHtml(href) + '" target="_blank" rel="sponsored noopener noreferrer">',
      "쿠팡에서 확인하기",
      "</a>",
      "</div></article>"
    ].join("");
  }

  function renderSummary(list) {
    if (!list.length) {
      el.resultSummary.textContent = "조건에 맞는 상품이 없습니다.";
      return;
    }
    const theme = themes.filter(function (t) { return t.id === state.theme; })[0];
    const bits = [];
    bits.push(state.category === "전체" ? "전체" : state.category);
    if (theme) bits.push(theme.title);
    if (state.q) bits.push("‘" + state.q + "’ 검색");
    bits.push("총 " + list.length + "개 · " + (state.sort === "discount" ? "할인율순" : "추천순"));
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
        writeUrlState();
        render();
      }
      if (event.key === "Escape") {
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
    });

    el.sort.addEventListener("change", function () {
      state.sort = el.sort.value === "discount" ? "discount" : "recommended";
      writeUrlState();
      render();
    });

    el.resetFilters.addEventListener("click", function () { resetFilters(false); });
    el.emptyReset.addEventListener("click", function () { resetFilters(false); });
    el.retryLoad.addEventListener("click", function () { load(); });
  }

  /* ---------- 데이터 로드 ---------- */

  function applyData(data) {
    deals = Array.isArray(data.deals) ? data.deals : [];
    themes = Array.isArray(data.themes) ? data.themes : [];
    meta = data.meta || {};

    if (state.theme && !themes.some(function (t) { return t.id === state.theme; })) {
      state.theme = null;
    }
    if (meta.title) document.title = meta.title + " — 할인·핫딜 큐레이션";

    el.updatedAt.textContent = meta.updatedAt || "—";
    if (meta.notice) {
      el.dataNotice.textContent = meta.notice;
      el.dataNotice.hidden = false;
    }

    loaded = true;
    render();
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
