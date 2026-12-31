(function () {
  "use strict";

  const ELEMENTS = window.ELEMENTS_DATA || [];
  const META = window.TABLE_META || {};
  const BY_Z = new Map(ELEMENTS.map((el) => [el.z, el]));
  const FAMILY_BY_Z = new Map();
  (META.familyLegend || []).forEach((fam) => {
    (fam.elements || []).forEach((z) => FAMILY_BY_Z.set(z, fam.id));
  });

  function getFamilyId(el) {
    return FAMILY_BY_Z.get(el.z) || "transition";
  }

  function getFamilyLabel(id) {
    const found = (META.familyLegend || []).find((f) => f.id === id);
    return found ? found.label : "";
  }

  const AUFBAU_SEQUENCE = [
    ["1s", 1], ["2s", 1], ["2p", 3],
    ["3s", 1], ["3p", 3],
    ["4s", 1], ["3d", 5], ["4p", 3],
    ["5s", 1], ["4d", 5], ["5p", 3],
    ["6s", 1], ["4f", 7], ["5d", 5], ["6p", 3],
    ["7s", 1], ["5f", 7], ["6d", 5], ["7p", 3]
  ];

  const SHELL_LETTERS = ["K", "L", "M", "N", "O", "P", "Q"];
  const CAS_GROUPS = [
    "IA", "IIA", "IIIB", "IVB", "VB", "VIB", "VIIB",
    "VIIIB", "VIIIB", "VIIIB", "IB", "IIB",
    "IIIA", "IVA", "VA", "VIA", "VIIA", "VIIIA"
  ];

  const TEMP_PRESETS = [6000, 5000, 4000, 3000, 2000, 1000, 0, -273];
  const YEAR_KNOTS = [
    [2026, 0],
    [2000, 8],
    [1950, 22],
    [1900, 36],
    [1850, 50],
    [1800, 64],
    [1700, 78],
    [1600, 85],
    [1000, 90],
    [0, 95],
    [-6000, 100]
  ];
  const YEAR_PRESETS = [
    { year: 2026, label: "2026 г." },
    { year: 2000, label: "2000 г." },
    { year: 1950, label: "1950 г." },
    { year: 1900, label: "1900 г." },
    { year: 1850, label: "1850 г." },
    { year: 1800, label: "1800 г." },
    { year: 1700, label: "1700 г." },
    { year: 1000, label: "1000 г." },
    { year: -6000, label: "до н.э." }
  ];

  function tempToPct(t) {
    return ((6000 - t) / (6000 - (-273))) * 100;
  }

  function yearToPct(year) {
    const y = Math.max(-6000, Math.min(2026, year));
    for (let i = 0; i < YEAR_KNOTS.length - 1; i++) {
      const [y0, p0] = YEAR_KNOTS[i];
      const [y1, p1] = YEAR_KNOTS[i + 1];
      if (y <= y0 && y >= y1) {
        const t = (y0 - y) / (y0 - y1);
        return p0 + t * (p1 - p0);
      }
    }
    return 100;
  }

  function pctToYear(pct) {
    const p = Math.max(0, Math.min(100, pct));
    for (let i = 0; i < YEAR_KNOTS.length - 1; i++) {
      const [y0, p0] = YEAR_KNOTS[i];
      const [y1, p1] = YEAR_KNOTS[i + 1];
      if (p >= p0 && p <= p1) {
        const t = (p - p0) / (p1 - p0);
        return Math.round(y0 - t * (y0 - y1));
      }
    }
    return -6000;
  }

  function readThemePref() {
    try {
      const saved = localStorage.getItem("aufstieg-theme");
      if (saved === "dark" || saved === "light" || saved === "system") return saved;
    } catch (e) {
      // игнорируем при ограничениях file://
    }
    return "dark";
  }

  function readNamePrefs() {
    try {
      const raw = localStorage.getItem("aufstieg-names");
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          showEn: parsed.showEn !== undefined ? Boolean(parsed.showEn) : true,
          showLat: Boolean(parsed.showLat)
        };
      }
    } catch (e) {
      // ignore
    }
    return { showEn: true, showLat: false };
  }

  const initialNames = readNamePrefs();

  const state = {
    themePreference: readThemePref(), // 'dark' | 'light' | 'system'
    showEn: initialNames.showEn,
    showLat: initialNames.showLat,
    sidebarOpen: false,
    activeSection: "menu", // menu | list | classification | extra-classification | temperature-states | open-date
    colorMode: "block",    // block | state | discovery
    blockFilter: null,     // null | 's' | 'p' | 'd' | 'f'
    familyFilter: null,    // null | one of 10 family IDs
    stateLegendFilter: null, // null | 'solid' | 'liquid' | 'gas' | 'unknown'
    groupMode: "1-18",     // '1-18' | 'I-VIII'
    searchQuery: "",
    selectedClassifications: new Set(["all"]),
    selectedExtraClassification: null,
    openAccordions: new Set(["metals", "geochemistry"]),
    temperatureC: 20,
    discoveryYear: 1850,
    tempUnit: "C",         // 'C' | 'F' | 'K'
    showHints: true,
    hoveredZ: null,
    modalZ: null,
    modalConfigExpanded: false,
    detailZ: null,
    charge: 0,
    fullFormula: false,
    orbitalHelpLevel: "beginner", // beginner | pro
    mendeleevOpen: false,
    mendeleevTab: "bio",    // bio | facts | achievements
    animPlaying: false,
    animType: null,        // null | 'temp' | 'year'
    animMode: "events",
    animSpeed: 1,
    animFrame: null,
    animTimerId: null,
    animSpotlightZ: null,
    animLastText: ""
  };

  // DOM ссылки
  const dom = {
    appShell: document.getElementById("appShell"),
    sidebar: document.getElementById("sidebar"),
    simulationButtons: document.querySelectorAll("[data-simulation]"),
    sidebarToggleBtn: document.getElementById("sidebarToggleBtn"),
    sidebarCloseBtn: document.getElementById("sidebarCloseBtn"),
    sidebarBackBtn: document.getElementById("sidebarBackBtn"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    sidebarTitle: document.getElementById("sidebarTitle"),
    sidebarBody: document.getElementById("sidebarBody"),
    sidebarGearBtn: document.getElementById("sidebarGearBtn"),
    floatingGearBtn: document.getElementById("floatingGearBtn"),
    settingsPopover: document.getElementById("settingsPopover"),
    settingHintsToggle: document.getElementById("settingHintsToggle"),
    settingShowEnToggle: document.getElementById("settingShowEnToggle"),
    settingShowLatToggle: document.getElementById("settingShowLatToggle"),
    randomElementBtn: document.getElementById("randomElementBtn"),
    legendBar: document.getElementById("legendBar"),
    periodicGrid: document.getElementById("periodicGrid"),
    metalActivitySection: document.getElementById("metalActivitySection"),
    solubilitySection: document.getElementById("solubilitySection"),
    enPotentialsSection: document.getElementById("enPotentialsSection"),
    openMendeleevBtn: document.getElementById("openMendeleevBtn"),
    elementModalOverlay: document.getElementById("elementModalOverlay"),
    elementModal: document.getElementById("elementModal"),
    elementDetailOverlay: document.getElementById("elementDetailOverlay"),
    mendeleevModalOverlay: document.getElementById("mendeleevModalOverlay"),
    mendeleevModal: document.getElementById("mendeleevModal"),
    tooltipPopover: document.getElementById("tooltipPopover")
  };

  function resolveTheme(pref) {
    if (pref === "system") {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return pref === "light" ? "light" : "dark";
  }

  function applyTheme(pref) {
    state.themePreference = pref;
    document.documentElement.dataset.theme = resolveTheme(pref);
    try {
      localStorage.setItem("aufstieg-theme", pref);
    } catch (e) {
      // ignore
    }
    document.querySelectorAll("[data-theme-pref]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.themePref === pref);
    });
  }

  function saveNamePrefs() {
    try {
      localStorage.setItem("aufstieg-names", JSON.stringify({ showEn: state.showEn, showLat: state.showLat }));
    } catch (e) {
      // ignore
    }
  }

  function syncNameControls() {
    const ruOnly = !state.showEn && !state.showLat;
    document.querySelectorAll('[data-name-mode="ru-only"]').forEach((btn) => {
      btn.classList.toggle("active", ruOnly);
    });
    document.querySelectorAll('[data-name-toggle="en"]').forEach((btn) => {
      btn.classList.toggle("active", state.showEn);
    });
    document.querySelectorAll('[data-name-toggle="lat"]').forEach((btn) => {
      btn.classList.toggle("active", state.showLat);
    });
    if (dom.settingShowEnToggle) dom.settingShowEnToggle.checked = state.showEn;
    if (dom.settingShowLatToggle) dom.settingShowLatToggle.checked = state.showLat;
  }

  // ==================== УТИЛИТЫ ====================
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatTemp(celsius, unit) {
    if (celsius === null || celsius === undefined) return "нет данных";
    if (unit === "F") {
      return ((celsius * 9) / 5 + 32).toFixed(2).replace(/\.00$/, "") + " °F";
    }
    if (unit === "K") {
      return (celsius + 273.15).toFixed(2).replace(/\.00$/, "") + " K";
    }
    return Number(celsius).toFixed(2).replace(/\.00$/, "") + " °C";
  }

  function getElementStateAtTemp(el, tempC) {
    if (el.mp === null || el.mp === undefined) return "unknown";
    if (el.bp === null || el.bp === undefined) {
      return tempC < el.mp ? "solid" : "unknown";
    }
    if (el.sublimes || el.bp <= el.mp) {
      return tempC < el.bp ? "solid" : "gas";
    }
    if (tempC < el.mp) return "solid";
    if (tempC < el.bp) return "liquid";
    return "gas";
  }

  function buildDiscoveryEvents() {
    const byYear = new Map();
    ELEMENTS.forEach((el) => {
      if (!byYear.has(el.discoveryYear)) byYear.set(el.discoveryYear, []);
      byYear.get(el.discoveryYear).push(el);
    });
    return Array.from(byYear.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([year, list]) => ({
        year,
        elements: list.sort((a, b) => a.z - b.z)
      }));
  }

  function buildTempEvents() {
    const candidates = new Set();
    ELEMENTS.forEach((el) => {
      if (el.mp !== null && el.mp !== undefined) {
        candidates.add(Math.max(-272, Math.min(6000, Math.ceil(el.mp))));
      }
      if (el.bp !== null && el.bp !== undefined) {
        candidates.add(Math.max(-272, Math.min(6000, Math.ceil(el.bp))));
      }
    });
    const sorted = Array.from(candidates).sort((a, b) => a - b);
    const events = [];
    sorted.forEach((t) => {
      const changes = [];
      ELEMENTS.forEach((el) => {
        const from = getElementStateAtTemp(el, t - 1);
        const to = getElementStateAtTemp(el, t);
        if (from !== to) {
          changes.push({ el, from, to });
        }
      });
      if (changes.length > 0) {
        events.push({ temp: t, changes });
      }
    });
    return events;
  }

  const DISCOVERY_EVENTS = buildDiscoveryEvents();
  const TEMP_EVENTS = buildTempEvents();

  function getExtraItemById(id) {
    if (!id) return null;
    for (const grp of META.extraClassifications || []) {
      const found = grp.items.find((it) => it.id === id);
      if (found) return found;
    }
    return null;
  }

  // The host owns the learning progress and the list of available chains.
  let catalog = null;
  let previousRequest = 0;
  let previewOpened = false;
  let hostTheme;
  const chains = new Map();

  function chainFor(z) {
    return chains.get(catalog?.elements[z]);
  }

  function chainButton(z, variant = "default") {
    const chain = chainFor(z);
    if (!chain) return "";
    const marks = [chain.favorite && "★", chain.done && "✓"].filter(Boolean).join(" ");
    const markSpan = marks ? `<span class="catalog-chain-marks">${marks}</span>` : "";
    const label = variant === "hero" ? "Перейти к цепочке" : "Открыть схему";
    const cls = variant === "hero" ? "details-btn catalog-chain catalog-chain-hero" : "details-btn catalog-chain";
    return `<button type="button" class="${cls}" data-chain-z="${z}"><span>${label} · ${Number(chain.count)}X</span>${markSpan}<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg></button>`;
  }

  function catalogMatch(el) {
    if (!catalog) return true;
    const chain = chainFor(el.z);
    if (catalog.grouped) return !!chain?.matches;
    if (!catalog.query || chain?.matches) return true;
    const q = catalog.query.toLowerCase();
    return String(el.z) === q || [el.symbol, el.ruName, el.enName, el.latName]
      .some(name => name?.toLowerCase().includes(q));
  }

  if (parent !== window) {
    window.addEventListener("message", event => {
      if (event.source !== parent || event.origin !== location.origin ||
          event.data?.type !== "aufstieg:catalog") return;
      catalog = event.data;
      if (catalog.dark !== hostTheme) {
        hostTheme = catalog.dark;
        applyTheme(hostTheme ? "dark" : "light");
      }
      chains.clear();
      catalog.chains.forEach(chain => chains.set(chain.id, chain));
      syncChainProgress();
      updateCellsVisualState();
      renderBook();
      if (state.modalZ !== null) renderElementModal();
      if (state.detailZ !== null) renderElementDetail();
      if (!previewOpened && BY_Z.has(catalog.previewZ)) {
        previewOpened = true;
        openElementModal(catalog.previewZ);
      } else if (catalog.request && catalog.random && previousRequest !== catalog.request) {
        const match = ELEMENTS.find(el => chainFor(el.z)?.id === catalog.random);
        if (match) {
          closeElementDetail();
          openElementModal(match.z);
        }
      }
      previousRequest = catalog.request;
    });
    document.addEventListener("click", event => {
      const button = event.target.closest("[data-chain-z]");
      if (button) parent.postMessage({ type: "aufstieg:chain", z: Number(button.dataset.chainZ) }, location.origin);
    });
  }


  function matchesFilters(el) {
    if (!catalogMatch(el)) return false;
    if (state.blockFilter && el.block !== state.blockFilter) {
      return false;
    }
    if (state.familyFilter && getFamilyId(el) !== state.familyFilter) {
      return false;
    }
    if (state.colorMode === "state" && state.stateLegendFilter) {
      if (getElementStateAtTemp(el, state.temperatureC) !== state.stateLegendFilter) {
        return false;
      }
    }
    if (state.colorMode === "discovery") {
      if (el.discoveryYear > state.discoveryYear) {
        return false;
      }
    }
    if (!state.selectedClassifications.has("all")) {
      const hit = el.categories.some((cat) => state.selectedClassifications.has(cat));
      if (!hit) return false;
    }
    if (state.selectedExtraClassification) {
      const extra = getExtraItemById(state.selectedExtraClassification);
      if (extra && !extra.elements.includes(el.z)) return false;
    }
    return true;
  }

  function getCellColorClass(el) {
    if (state.colorMode === "state") {
      return "state-" + getElementStateAtTemp(el, state.temperatureC);
    }
    if (state.colorMode === "discovery") {
      return el.discoveryYear <= state.discoveryYear ? "filter-opened" : "fam-" + getFamilyId(el);
    }
    return "fam-" + getFamilyId(el);
  }

  function dotSizeForRadius(radius) {
    if (!radius) return 7;
    const clamped = Math.max(0.31, Math.min(3.48, radius));
    const px = 6 + ((clamped - 0.31) / (3.48 - 0.31)) * 10;
    return Math.round(px);
  }

  function formatOxNum(n) {
    return n > 0 ? `+${n}` : `${n}`;
  }

  function renderHintBtn() {
    return "";
  }

  // ==================== ОТРИСОВКА ЛЕГЕНДЫ ====================
  function renderLegend() {
    if (state.colorMode === "state") {
      dom.legendBar.hidden = false;
      const counts = { solid: 0, liquid: 0, gas: 0, unknown: 0 };
      ELEMENTS.forEach((e) => { counts[getElementStateAtTemp(e, state.temperatureC)]++; });
      const items = [
        { id: "solid", label: "Твердое", cls: "state-solid" },
        { id: "liquid", label: "Жидкое", cls: "state-liquid" },
        { id: "gas", label: "Газообразное", cls: "state-gas" },
        { id: "unknown", label: "Нет данных", cls: "state-unknown" }
      ];
      dom.legendBar.innerHTML = items
        .map((it) => {
          const active = state.stateLegendFilter === it.id;
          const dimmed = state.stateLegendFilter && !active;
          return `
            <button type="button" class="legend-pill ${active ? "active" : ""} ${dimmed ? "dimmed" : ""}" data-state-filter="${it.id}">
              <span class="legend-dot ${it.cls}"></span>
              <span>${it.label} (${counts[it.id]})</span>
            </button>
          `;
        })
        .join("");
      return;
    }

    if (state.colorMode === "discovery") {
      dom.legendBar.hidden = false;
      const openedCount = ELEMENTS.filter((e) => e.discoveryYear <= state.discoveryYear).length;
      const unopenedCount = ELEMENTS.length - openedCount;
      const yearLabel = formatYearShort(state.discoveryYear);
      dom.legendBar.innerHTML = `
        <span class="legend-pill active">
          <span class="legend-dot" style="background: var(--opened-border)"></span>
          <span>Открыто к ${escapeHtml(yearLabel)} (${openedCount})</span>
        </span>
        <span class="legend-pill dimmed">
          <span class="legend-dot" style="background: var(--text-muted)"></span>
          <span>Ещё не открыты (${unopenedCount})</span>
        </span>
      `;
      return;
    }

    if (state.familyFilter) {
      dom.legendBar.hidden = false;
      const label = getFamilyLabel(state.familyFilter);
      dom.legendBar.innerHTML = `
        <button type="button" class="legend-pill active" data-family-clear="1">
          <span class="legend-dot" style="background: var(--fam-${state.familyFilter}-swatch)"></span>
          <span>Семейство: ${escapeHtml(label)} · Сбросить ×</span>
        </button>
      `;
      return;
    }

    dom.legendBar.hidden = true;
    dom.legendBar.innerHTML = "";
  }

  // ==================== ОТРИСОВКА ТАБЛИЦЫ ====================
  function renderCalloutContent() {
    const extra = getExtraItemById(state.selectedExtraClassification);
    if (extra && !state.hoveredZ) {
      return `
        <div class="extra-info-card">
          <div class="extra-info-head">
            <h3 class="extra-info-title">${escapeHtml(extra.label)}</h3>
            <span class="extra-info-count">${extra.elements.length} эл.</span>
          </div>
          <p class="extra-info-desc">${escapeHtml(extra.description)}</p>
          <button type="button" class="extra-info-clear" data-action="clear-extra">Сбросить фильтр</button>
        </div>
      `;
    }

    const el = BY_Z.get(state.hoveredZ || state.animSpotlightZ || 85);
    const active = matchesFilters(el);
    const colorCls = getCellColorClass(el);
    const progress = chainProgress(el.z);

    const legendItemsHtml = (META.familyLegend || []).map((fam) => {
      const isAct = state.familyFilter === fam.id;
      const isDim = state.familyFilter && !isAct;
      return `
        <button type="button" class="poster-family-item ${isAct ? "active" : ""} ${isDim ? "dimmed" : ""}" data-family-filter="${fam.id}">
          <span class="poster-family-swatch" style="background:var(--fam-${fam.id}-swatch)"></span>
          <span>${escapeHtml(fam.label)}</span>
        </button>
      `;
    }).join("");

    return `
      <div class="poster-center-panel">
        <div class="callout-diagram ${active ? "" : "callout-muted"}">
          <div class="callout-labels-left">
            <div class="callout-label-row"><span>Символ</span><span class="callout-line" style="width: 30px"></span></div>
            <div class="callout-label-row"><span>Относительная<br>атомная<br>масса</span><span class="callout-line" style="width: 18px"></span></div>
            <div class="callout-label-row"><span>Название<br>на русском</span><span class="callout-line" style="width: 24px"></span></div>
            ${state.showEn ? `<div class="callout-label-row"><span>на английском</span><span class="callout-line" style="width: 24px"></span></div>` : ""}
            ${state.showLat ? `<div class="callout-label-row"><span>на латинском</span><span class="callout-line" style="width: 24px"></span></div>` : ""}
          </div>

          <div class="callout-tile ${colorCls}">
            <div class="ct-main">
              <div>
                <div class="ct-symbol">${escapeHtml(el.symbol)}</div>
                <div class="ct-mass">${escapeHtml(el.mass)}</div>
              </div>
              <div>
                <div class="ct-ru">${escapeHtml(el.ruName)}</div>
                ${state.showEn ? `<div class="ct-en">${escapeHtml(el.enName)}</div>` : ""}
                ${state.showLat ? `<div class="ct-lat">${escapeHtml(el.latName)}</div>` : ""}
              </div>
            </div>
            <div class="ct-extra">
              <div class="ct-z">${el.z}</div>
              <div class="ct-progress">${progress.icon}</div>
              <div class="ct-dot ${el.radioactive ? "radioactive" : ""}"></div>
            </div>
          </div>

          <div class="callout-labels-right">
            <div class="callout-label-row"><span class="callout-line" style="width: 28px"></span><span>Номер</span></div>
            <div class="callout-label-row"><span class="callout-line" style="width: 20px"></span><span>${progress.label}</span></div>
            <div class="callout-label-row"><span class="callout-line" style="width: 22px"></span><span>Атомный<br>радиус</span></div>
            <div class="callout-label-row" style="visibility:${el.radioactive ? "visible" : "hidden"}"><span class="callout-line" style="width: 22px"></span><span>Радиоактивен</span></div>
          </div>
        </div>

        <div class="poster-legend-divider" aria-hidden="true"></div>

        <div class="poster-family-legend" aria-label="Семейства химических элементов">
          ${legendItemsHtml}
        </div>
      </div>
    `;
  }

  function renderGrid() {
    renderBook();
    const nameLines = 1 + (state.showEn ? 1 : 0) + (state.showLat ? 1 : 0);
    dom.periodicGrid.className = "periodic-grid names-" + nameLines;
    const parts = [];

    // Переключатель 1-18 / I-VIII
    const toggleText = state.groupMode === "1-18" ? "I–VIII" : "1–18";
    parts.push(
      `<button type="button" class="group-toggle-btn" id="groupModeBtn" title="Переключить нумерацию групп">${toggleText}</button>`
    );

    // Ступенчатые заголовки 18 групп прямо над началом столбцов
    for (let g = 1; g <= 18; g++) {
      const label = state.groupMode === "1-18" ? String(g) : CAS_GROUPS[g - 1];
      let headerRow = 1;
      if (g === 2 || (g >= 13 && g <= 17)) headerRow = 2;
      else if (g >= 3 && g <= 12) headerRow = 4;
      parts.push(`<div class="group-header-stepped" style="grid-column:${g + 1};grid-row:${headerRow}">${label}</div>`);
    }

    // Номера 7 периодов
    for (let p = 1; p <= 7; p++) {
      parts.push(`<div class="period-label" style="grid-row:${p + 1}">${p}</div>`);
    }

    // Верхний центральный блок (At + легенда 10 семейств)
    parts.push(`<div class="callout-slot" id="calloutSlot">${renderCalloutContent()}</div>`);

    // Направляющая пунктирная линия для лантаноидов и актиноидов
    parts.push(`<div class="f-connector-guide" aria-hidden="true"></div>`);

    // Все 118 элементов
    for (const el of ELEMENTS) {
      let col, row;
      if (el.group !== null) {
        col = el.group + 1;
        row = el.period + 1;
      } else {
        col = 5 + el.fIndex;
        row = el.period === 6 ? 10 : 11;
      }

      const active = matchesFilters(el);
      const colorCls = getCellColorClass(el);
      const classes = [
        "element-cell",
        colorCls,
        active ? "" : "filter-disabled"
      ].filter(Boolean).join(" ");

      const dotSize = dotSizeForRadius(el.radius);

      parts.push(`
        <button type="button" class="${classes}" data-z="${el.z}" style="grid-column:${col};grid-row:${row}" aria-label="${escapeHtml(el.ruName)}, номер ${el.z}">
          <div class="cell-main">
            <div>
              <div class="cell-symbol">${escapeHtml(el.symbol)}</div>
              <div class="cell-mass">${escapeHtml(el.mass)}</div>
            </div>
            <div class="cell-names">
              <div class="cell-ru">${escapeHtml(el.ruName)}</div>
              ${state.showEn ? `<div class="cell-en">${escapeHtml(el.enName)}</div>` : ""}
              ${state.showLat ? `<div class="cell-lat">${escapeHtml(el.latName)}</div>` : ""}
            </div>
          </div>
          <div class="cell-extra">
            <div class="cell-z">${el.z}</div>
            <div class="cell-progress" aria-hidden="true"></div>
            <div class="cell-radius-dot ${el.radioactive ? "radioactive" : ""}" style="--dot-size:${dotSize}px"></div>
          </div>
        </button>
      `);
    }

    dom.periodicGrid.innerHTML = parts.join("");
    syncChainProgress();
  }

  const SUBSCRIPT_DIGITS = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

  function toSubscript(num) {
    return String(num).split("").map((d) => SUBSCRIPT_DIGITS[Number(d)] || d).join("");
  }

  function gcd(a, b) {
    return b === 0 ? a : gcd(b, a % b);
  }

  function buildCompoundFormula(cat, an) {
    if (cat.base === "H" && an.base === "OH") return "H₂O";
    if (cat.base === "NH₄" && an.base === "OH") return "NH₃·H₂O";
    if (cat.base === "H" && an.base.startsWith("H")) {
      const hydrogenCount = an.base.startsWith("H₂") ? 2 : 1;
      return "H" + toSubscript(hydrogenCount + an.charge) + an.base.slice(hydrogenCount);
    }
    if (cat.base === "H" && an.organic) return "CH₃COOH";
    if (an.organic) {
      if (cat.charge === 1) return an.base + cat.base;
      return `(${an.base})${toSubscript(cat.charge)}${cat.base}`;
    }
    const g = gcd(cat.charge, an.charge);
    const cSub = an.charge / g;
    const aSub = cat.charge / g;
    const cPart = cSub > 1 ? (cat.poly ? `(${cat.base})${toSubscript(cSub)}` : `${cat.base}${toSubscript(cSub)}`) : cat.base;
    const aPart = aSub > 1 ? (an.poly ? `(${an.base})${toSubscript(aSub)}` : `${an.base}${toSubscript(aSub)}`) : an.base;
    return cPart + aPart;
  }

  function solubilityStatusText(val) {
    if (val === "Р*") return "растворимо, но не выделяется из водного раствора (Р*)";
    if (val === "Р") return "растворимо (Р)";
    if (val === "М") return "малорастворимо (М)";
    if (val === "Н") return "нерастворимо (Н)";
    if (val === "–") return "не выделяется из водного раствора или не существует (–)";
    if (val === "?") return "нет достоверных данных (?)";
    return "—";
  }

  function solubilityCellClass(val) {
    if (val === "Р" || val === "Р*") return "sol-r";
    if (val === "М") return "sol-m";
    if (val === "Н") return "sol-h";
    if (val === "–") return "sol-dash";
    if (val === "?") return "sol-q";
    return "sol-empty";
  }

  function potentialText(value, digits = 4) {
    const number = Math.abs(value).toFixed(digits).replace(/(\.\d{2})0+$/, "$1").replace(/(\.\d{3})0$/, "$1");
    return (value < 0 ? "−" : value > 0 ? "+" : "") + number.replace(".", ",");
  }

  // Reduction half-reactions at 25 °C. Hydrogen, antimony and mercury use special pairs.
  const metalSeries = META.metalActivityRow.map(item => {
    const { z, n, volts } = item;
    const { symbol, ruName } = BY_Z.get(z);
    const ox = z === 1 ? "2H⁺" : z === 80 ? "Hg₂²⁺" : z === 51 ? "SbO⁺ + 2H⁺"
      : symbol + ["", "", "²", "³", "⁴"][n] + "⁺";
    const red = z === 1 ? "H₂" : z === 80 ? "2Hg" : z === 51 ? "Sb + H₂O" : symbol;
    const electrons = (n === 1 ? "" : n) + "e⁻";
    return { ...item, symbol: z === 1 ? "H₂" : symbol, ruName, ox, red, electrons,
      e0: potentialText(volts, 2).replace(/^\+/, ""), reduction: `${ox} + ${electrons} → ${red}` };
  }).sort((a, b) => a.volts - b.volts);
  const electrolysisPairs = metalSeries.filter(item => item.zone);

  function activityCell(item, expanded) {
    const { z, symbol, ruName, reduction, volts } = item;
    const title = `${ruName} · ${reduction} · E° = ${potentialText(volts)} В`;
    const group = volts < 0 ? "negative" : volts > 0 ? "positive" : "reference";
    const label = expanded
      ? `<strong>${symbol}</strong><span>${ruName}</span><b>${potentialText(volts)}</b>`
      : z === 1 ? "(H₂)" : symbol;
    return `<button type="button" class="${expanded ? "ms-cell" : "metal-act-btn"} ${z === 1 ? "is-hydrogen" : ""}"
      data-act-z="${z}" data-polarity="${group}" title="${title}" aria-label="${title}. Открыть карточку">${label}</button>`;
  }

  function metalPicker(id, label, initial) {
    const items = [...metalSeries].sort((a,b) => a.ruName.localeCompare(b.ruName, "ru"));
    return `<div class="ms-half">
      <label for="${id}">${label}</label>
      <select id="${id}">${items.map(item => `<option value="${item.z}" ${item.z === initial ? "selected" : ""}>${item.ruName} (${item.symbol})</option>`).join("")}</select>
      <div class="ms-reaction"></div>
    </div>`;
  }

  // Sum the two half-reactions at the least common electron count.
  function metalEquation(left, right) {
    const count = left.n * right.n / gcd(left.n, right.n);
    const balance = new Map();
    function add(parts, factor) {
      for (const term of parts.split(" + ")) {
        const [, coefficient, species] = term.match(/^(\d*)(.+)$/);
        balance.set(species, (balance.get(species) || 0) + factor * Number(coefficient || 1));
      }
    }
    add(left.red, -count / left.n);
    add(right.ox, -count / right.n);
    add(left.ox, count / left.n);
    add(right.red, count / right.n);
    const side = sign => [...balance].filter(([, n]) => n * sign > 0)
      .map(([species, n]) => (Math.abs(n) === 1 ? "" : Math.abs(n)) + species).join(" + ");
    return `<span>Сумма полуреакций · ${count}e⁻</span><strong>${side(-1)} → ${side(1)}</strong>`;
  }

  function updateMetalComparison() {
    const section = dom.metalActivitySection;
    const [left, right] = Array.from(section.querySelectorAll("select"), select =>
      metalSeries.find(item => item.z === Number(select.value)));
    const [oxidation, reduction] = section.querySelectorAll(".ms-reaction");
    oxidation.textContent = `${left.red} → ${left.ox} + ${left.electrons}`;
    reduction.textContent = right.reduction;
    // Keep four decimal places from the source when taking the difference.
    const delta = Math.round((right.volts - left.volts) * 10000) / 10000;
    const message = delta > 0 ? "При стандартных условиях выгодна прямая реакция."
      : delta < 0 ? "При стандартных условиях выгодна обратная реакция."
      : left.z === right.z ? "Выберите разные пары для сравнения." : "Потенциалы совпадают в пределах точности таблицы.";
    const equation = section.querySelector(".ms-equation");
    equation.hidden = left.z === right.z;
    equation.innerHTML = equation.hidden ? "" : metalEquation(left, right);
    const output = section.querySelector(".ms-result");
    output.dataset.sign = Math.sign(delta);
    output.innerHTML = `<span>Стандартная ЭДС</span><strong>${potentialText(delta)} В</strong>
      <span>${potentialText(right.volts)} − (${potentialText(left.volts)})</span><span>${message}</span>`;
    section.querySelectorAll(".ms-cell").forEach(cell => {
      const z = Number(cell.dataset.actZ);
      cell.classList.toggle("ms-picked", z === left.z || z === right.z);
    });
  }

  function renderMetalActivity() {
    const section = dom.metalActivitySection;
    if (!section) return;
    section.innerHTML = `
      <div class="ms-head">
        <h3 class="metal-activity-title">Ряд активности металлов / Электрохимический ряд напряжений</h3>
        <button type="button" class="ms-toggle" aria-expanded="false" aria-controls="msExpanded">
          <span>Расширить · ${metalSeries.length} элемент</span>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
      </div>
      <div class="ms-short">
        <div class="ms-track">
          <div class="metal-activity-row">${metalSeries.filter(item => item.compact).map(item => activityCell(item, false)).join("")}</div>
          <div class="metal-activity-arrow" aria-hidden="true"></div>
        </div>
        <div class="metal-activity-caption">активность металлов уменьшается</div>
      </div>
      <div id="msExpanded" hidden>
        <div class="ms-compare">
          ${metalPicker("msAnode", "Окисление · анод", 30)}
          <button type="button" class="ms-swap" title="Поменять пары местами" aria-label="Поменять пары местами">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h17l-4-4M21 16H4l4 4"/></svg>
          </button>
          ${metalPicker("msCathode", "Восстановление · катод", 29)}
          <div class="ms-result" role="status" aria-atomic="true"></div>
          <div class="ms-equation"></div>
        </div>
        <div class="ms-scale">
          <strong>Стандартный потенциал восстановления E°,&nbsp;В</strong>
          <span>25 °C · относительно водородного электрода</span>
        </div>
        <p class="ms-read">Читайте слева направо, строка за строкой. Чем ниже E°, тем сильнее восстановитель в выбранной паре. Нажмите на элемент, чтобы открыть его карточку.</p>
        <div class="ms-grid">${metalSeries.map(item => activityCell(item, true)).join("")}</div>
        <details class="ms-help"><summary>Почему водород в ряду и когда сравнение работает?</summary>
          <p>Потенциал пары 2H⁺/H₂ принят за ноль. Выберите водород на катоде, а металл на аноде. Положительная ЭДС указывает, что в стандартных условиях металл может восстанавливать ионы H⁺ до H₂.</p>
          <p>ЭДС равна разности потенциалов восстановления катода и анода. При уравнивании электронов потенциалы на коэффициенты не умножают. У каждой полуреакции здесь свои минимальные коэффициенты.</p>
          <p>Для каждого элемента выбрана одна пара. Уравнение показывает формальную сумму полуреакций. У других ионов того же металла E° может отличаться. Концентрации, кислотность, оксидная плёнка и побочные реакции влияют на наблюдаемый результат. ЭДС не показывает скорость реакции.</p>
          <p>Табличные значения приведены по справочнику <a href="https://diverdi.colostate.edu/all_courses/CRC%20reference%20data/electrochemical%20series.pdf" target="_blank" rel="noopener noreferrer">CRC Handbook of Chemistry and Physics, Electrochemical Series</a>. Часть значений для редких элементов оценочная.</p>
        </details>
        <button type="button" class="ms-close">Свернуть ряд ↑</button>
      </div>
    `;
    const toggle = section.querySelector(".ms-toggle");
    const expanded = section.querySelector("#msExpanded");
    function setOpen(open) {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.querySelector("span").textContent = open ? "Свернуть" : `Расширить · ${metalSeries.length} элемент`;
      expanded.hidden = !open;
      section.querySelector(".ms-short").hidden = open;
      if (open) updateMetalComparison();
    }
    toggle.addEventListener("click", () => setOpen(expanded.hidden));
    section.querySelector(".ms-close").addEventListener("click", () => {
      setOpen(false);
      toggle.focus({preventScroll: true});
      section.scrollIntoView({block: "center", inline: "nearest"});
    });
    section.querySelector(".ms-swap").addEventListener("click", () => {
      const [a, b] = section.querySelectorAll("select");
      [a.value, b.value] = [b.value, a.value];
      updateMetalComparison();
    });
    section.addEventListener("change", updateMetalComparison);
  }

  function renderSolubilityTable() {
    if (!dom.solubilitySection) return;
    const tbl = META.solubilityTable;
    if (!tbl) return;

    const headerCols = tbl.cations.map((cat, cIdx) =>
      `<th class="solubility-cation-th" data-sol-col="${cIdx}" data-cat-z="${cat.z}" title="Открыть элемент (${escapeHtml(cat.label)})">${escapeHtml(cat.label)}</th>`
    ).join("");

    const bodyRows = tbl.anions.map((an, rIdx) => {
      const cells = an.values.map((val, cIdx) => {
        const cls = solubilityCellClass(val);
        return `<td class="sol-cell ${cls}" data-sol-row="${rIdx}" data-sol-col="${cIdx}">${escapeHtml(val)}</td>`;
      }).join("");
      return `
        <tr data-sol-tr="${rIdx}">
          <th class="solubility-anion-th" data-sol-row="${rIdx}">${escapeHtml(an.label)}</th>
          ${cells}
        </tr>
      `;
    }).join("");

    dom.solubilitySection.innerHTML = `
      <div class="solubility-header">
        <h3 class="solubility-title">Растворимость кислот, солей и оснований в воде</h3>
        <div class="solubility-readout" id="solubilityReadout">Наведите на ячейку, чтобы увидеть формулу</div>
      </div>
      <div class="solubility-table-wrap">
        <table class="solubility-table">
          <thead>
            <tr>
              <th class="solubility-corner" aria-label="Ионы"></th>
              ${headerCols}
            </tr>
          </thead>
          <tbody>
            ${bodyRows}
          </tbody>
        </table>
      </div>
      <div class="solubility-legend-footer">
        <span>На 100 г воды при 20 °C</span>
        <span class="sol-leg-item"><span class="sol-leg-badge sol-r">Р</span> растворимо (> 1 г)</span>
        <span class="sol-leg-item"><span class="sol-leg-badge sol-m">М</span> малорастворимо (0,1–1 г)</span>
        <span class="sol-leg-item"><span class="sol-leg-badge sol-h">Н</span> нерастворимо (&lt; 0,1 г)</span>
        <span class="sol-leg-item"><span class="sol-leg-badge sol-dash">–</span> не выделяется из водного раствора или не существует</span>
        <span class="sol-leg-item"><span class="sol-leg-badge sol-r">Р*</span> растворимо, но не выделяется из водного раствора</span>
      </div>
    `;
  }

  function interpolateHue(stops, t) {
    const scaled = Math.max(0, Math.min(1, t)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(scaled));
    const local = scaled - i;
    return Math.round(stops[i] + (stops[i + 1] - stops[i]) * local) % 360;
  }

  function renderEnAndPotentials() {
    if (!dom.enPotentialsSection) return;
    const enRow = Array.isArray(META.electronegativityRow) ? META.electronegativityRow : [];
    const potRow = electrolysisPairs;

    // Плавный спектр слева направо: голубой -> синий -> фиолетовый -> коралл -> желто-зеленый -> зеленый
    const enHueStops = [194, 218, 250, 315, 366, 405, 442, 494];
    const enCellsHtml = enRow
      .map((item, idx) => {
        const el = BY_Z.get(item.z);
        const hue = interpolateHue(enHueStops, idx / Math.max(1, enRow.length - 1));
        const nameRu = el ? (el.ruName || el.nameRu || item.symbol) : item.symbol;
        return `
          <button
            type="button"
            class="en-col-btn"
            style="--en-hue: ${hue}"
            data-en-idx="${idx}"
            data-z="${item.z}"
            title="${escapeHtml(nameRu)} (${escapeHtml(item.symbol)}): электроотрицательность по Полингу χ = ${escapeHtml(item.en)}"
            aria-label="${escapeHtml(nameRu)}, электроотрицательность ${escapeHtml(item.en)}"
          >
            <span class="en-cell-sym">${escapeHtml(item.symbol)}</span>
            <span class="en-cell-val">${escapeHtml(item.en)}</span>
          </button>
        `;
      })
      .join("");

    // Спектр потенциалов: Li..Al (синий), Mn..Pb (фиолетово-пурпурный), H2 (выделен), Cu..Au (золотисто-коралловый)
    const oxRowHtml = [];
    const e0RowHtml = [];
    const redRowHtml = [];

    potRow.forEach((item, idx) => {
      const el = BY_Z.get(item.z);
      const nameRu = el ? (el.ruName || el.nameRu || item.red) : item.red;
      let hue = 210;
      if (item.zone === "no-water") {
        hue = interpolateHue([194, 224], idx / 10);
      } else if (item.zone === "both") {
        hue = interpolateHue([235, 304], (idx - 11) / 8);
      } else if (item.zone === "metal-only") {
        hue = interpolateHue([44, 18], (idx - 21) / 4);
      }
      const isH2 = item.zone === "hydrogen" ? " is-hydrogen" : "";
      const colGrid = `grid-column: ${idx + 3};`;
      const styleAttr = item.zone === "hydrogen" ? colGrid : `${colGrid} --pot-hue: ${hue};`;
      const commonAttrs = `data-ep-idx="${idx}" data-ep-zone="${escapeHtml(item.zone)}" data-z="${item.z}" title="${escapeHtml(nameRu)}: ${escapeHtml(item.ox)} / ${escapeHtml(item.red)}, E°₂₉₈ = ${escapeHtml(item.e0)} В"`;

      oxRowHtml.push(
        `<button type="button" class="pot-pair-cell pot-ox-cell${isH2}" style="${styleAttr}" ${commonAttrs} aria-label="${escapeHtml(item.ox)}, E° ${escapeHtml(item.e0)} В">${escapeHtml(item.ox)}</button>`
      );
      e0RowHtml.push(
        `<button type="button" class="pot-pair-cell pot-e0-cell${isH2}" style="${styleAttr}" ${commonAttrs} aria-label="Потенциал ${escapeHtml(item.e0)} В для ${escapeHtml(item.ox)}/${escapeHtml(item.red)}">${escapeHtml(item.e0)}</button>`
      );
      redRowHtml.push(
        `<button type="button" class="pot-pair-cell pot-red-cell${isH2}" style="${styleAttr}" ${commonAttrs} aria-label="${escapeHtml(item.red)}">${escapeHtml(item.red)}</button>`
      );
    });

    dom.enPotentialsSection.innerHTML = `
      <div class="en-series-block">
        <div class="ref-card-header">
          <div>
            <div class="ref-card-title">Ряд электроотрицательности химических элементов по Полингу</div>
            <div class="ref-card-subtitle">Нажмите на элемент, чтобы открыть его карточку · от Cs (0,79) к F (3,98)</div>
          </div>
          <div class="en-readout-pill" id="enReadout" aria-live="polite">Наведите на элемент шкалы Полинга</div>
        </div>
        <div class="en-grid-scroll">
          <div class="en-grid" role="group" aria-label="Шкала электроотрицательности по Полингу">
            ${enCellsHtml}
          </div>
        </div>
      </div>

      <div class="potentials-block">
        <div class="ref-card-header">
          <div>
            <div class="ref-card-title">Электрохимический ряд напряжений металлов</div>
            <div class="ref-card-subtitle">Стандартные электродные потенциалы E°₂₉₈, В и процессы на катоде при электролизе водных растворов</div>
          </div>
        </div>
        <div class="pot-scroll-wrap">
          <div class="pot-stage">
            <div class="pot-table-shell">
              <div class="pot-corner-spacer pot-corner-tl" aria-hidden="true"></div>
              <div class="pot-arrow-strip pot-arrow-top">
                <span>усиление окислительных свойств</span>
                <span class="pot-arrow-line pot-arrow-line--right" aria-hidden="true"></span>
              </div>
              <div class="pot-corner-spacer pot-corner-tr" aria-hidden="true"></div>

              <div class="pot-vertical-label">ЭЛЕКТРОД</div>
              <div class="pot-row-head pot-row-head--ox">ОКИСЛЕННАЯ ФОРМА</div>
              <div class="pot-row-head pot-row-head--e0">E°<sub>298</sub>, В</div>
              <div class="pot-row-head pot-row-head--red">ВОССТАНОВЛЕННАЯ ФОРМА</div>

              ${oxRowHtml.join("")}
              ${e0RowHtml.join("")}
              ${redRowHtml.join("")}

              <div class="pot-reaction-panel" title="Электродная полуреакция восстановления: Ox + ne⁻ → Red">
                <svg class="pot-reaction-svg" viewBox="0 0 24 78" aria-hidden="true">
                  <defs>
                    <linearGradient id="potReactGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="var(--ox-red)" />
                      <stop offset="100%" stop-color="var(--ox-blue)" />
                    </linearGradient>
                  </defs>
                  <path d="M 4 8 C 18 8, 18 70, 6 70" fill="none" stroke="url(#potReactGrad)" stroke-width="2" stroke-linecap="round" />
                  <polygon points="8,66 2,70 8,74" fill="var(--ox-blue)" />
                </svg>
                <span class="pot-reaction-ne">+ne⁻</span>
                <span class="pot-reaction-text">ЭЛЕКТРОДНАЯ<br/>РЕАКЦИЯ</span>
              </div>

              <div class="pot-corner-spacer pot-corner-bl" aria-hidden="true"></div>
              <div class="pot-arrow-strip pot-arrow-bottom">
                <span class="pot-arrow-line pot-arrow-line--left" aria-hidden="true"></span>
                <span>усиление восстановительных свойств</span>
              </div>
              <div class="pot-corner-spacer pot-corner-br" aria-hidden="true"></div>
            </div>

            <div class="pot-electrolysis-row">
              <div class="pot-zone-card pot-zone-card--no-water" tabindex="0" data-ep-zone-card="no-water">
                <div class="pot-zone-bracket">
                  <span class="pot-zone-brace" aria-hidden="true"></span>
                  <span class="pot-zone-badge">Li — Al</span>
                  <span class="pot-zone-brace" aria-hidden="true"></span>
                </div>
                <div class="pot-zone-title">металлы из водных растворов не восстанавливаются</div>
                <div class="pot-zone-eq">2H₂O + 2e⁻ = H₂ + 2OH⁻ <span class="pot-zone-note">(среда нейтральная или щелочная)</span></div>
                <div class="pot-zone-eq">2H⁺ + 2e⁻ = H₂ <span class="pot-zone-note">(среда кислая)</span></div>
              </div>

              <div class="pot-zone-card pot-zone-card--both" tabindex="0" data-ep-zone-card="both">
                <div class="pot-zone-bracket">
                  <span class="pot-zone-brace" aria-hidden="true"></span>
                  <span class="pot-zone-badge">Mn — Pb</span>
                  <span class="pot-zone-brace" aria-hidden="true"></span>
                </div>
                <div class="pot-zone-eq">Meⁿ⁺ + ne⁻ = Me⁰ <span class="pot-zone-note">(водный раствор, кристаллический)</span></div>
                <div class="pot-zone-eq">2H₂O + 2e⁻ = H₂ + 2OH⁻ <span class="pot-zone-note">(параллельно на катоде)</span></div>
              </div>

              <div class="pot-zone-card pot-zone-card--metal-only" tabindex="0" data-ep-zone-card="metal-only">
                <div class="pot-zone-bracket">
                  <span class="pot-zone-brace" aria-hidden="true"></span>
                  <span class="pot-zone-badge">Cu — Au</span>
                  <span class="pot-zone-brace" aria-hidden="true"></span>
                </div>
                <div class="pot-zone-eq">Meⁿ⁺ + ne⁻ = Me⁰ <span class="pot-zone-note">(водный раствор, кристаллический)</span></div>
                <div class="pot-zone-note">восстанавливается только катион металла</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function updateCalloutOnly() {
    const slot = document.getElementById("calloutSlot");
    if (slot) slot.innerHTML = renderCalloutContent();
  }

  let cellPopClearTimer = null;

  function updateCellsVisualState(changedZSet) {
    const cells = dom.periodicGrid.querySelectorAll(".element-cell");
    if (cellPopClearTimer) {
      clearTimeout(cellPopClearTimer);
      cellPopClearTimer = null;
    }
    cells.forEach((cell) => {
      const z = Number(cell.dataset.z);
      const el = BY_Z.get(z);
      if (!el) return;
      const active = matchesFilters(el);
      const colorCls = getCellColorClass(el);
      const popped = changedZSet && changedZSet.has(z);
      cell.className = [
        "element-cell",
        colorCls,
        active ? "" : "filter-disabled"
      ].filter(Boolean).join(" ");
      if (popped) {
        void cell.offsetWidth;
        cell.classList.add("cell-anim-pop");
      }
    });
    if (changedZSet && changedZSet.size > 0) {
      cellPopClearTimer = setTimeout(() => {
        dom.periodicGrid.querySelectorAll(".element-cell.cell-anim-pop").forEach((c) => {
          c.classList.remove("cell-anim-pop");
        });
        cellPopClearTimer = null;
      }, 640);
    }
    renderLegend();
    updateCalloutOnly();
  }

  // Энциклопедия использует те же данные и карточки, что и таблица.
  const book = document.getElementById("elementBook");
  const bookToggle = document.getElementById("bookToggle");
  const bookSearch = document.getElementById("bookSearch");
  const bookClass = document.getElementById("bookClass");
  const bookOx = document.getElementById("bookOx");
  const bookStability = document.getElementById("bookStability");
  const bookSort = document.getElementById("bookSort");
  const bookReverse = document.getElementById("bookReverse");
  const bookRows = document.getElementById("bookRows");
  const bookFields = {
    z: ["Атомный номер"],
    ruName: ["Название"],
    mass: ["Атомная масса", "а. е. м."],
    discoveryYear: ["Год открытия"],
    en: ["Электроотрицательность"],
    radius: ["Атомный радиус", "Å"],
    density: ["Плотность", "г/см³"],
    mp: ["Температура плавления", "°C"],
    bp: ["Температура кипения", "°C"],
    period: ["Период"],
    group: ["Группа"]
  };
  let descending = false;
  let bookOrder = [];

  function adjacentElement(z, delta) {
    const index = book.hidden ? -1 : bookOrder.indexOf(z);
    if (index >= 0) return bookOrder[(index + delta + bookOrder.length) % bookOrder.length];
    return ((z - 1 + delta + ELEMENTS.length) % ELEMENTS.length) + 1;
  }

  function setBookOpen(open) {
    if (open && state.sidebarOpen) closeSidebar();
    book.hidden = !open;
    dom.appShell.classList.toggle("reading", open);
    bookToggle.setAttribute("aria-pressed", String(open));
    if (open) renderBook();
  }

  function metricValue(el, key) {
    if (el[key] == null || (key === "bp" && el.sublimes)) return null;
    if (key === "ruName") return el.ruName;
    // Массы из таблицы могут быть записаны как «1,008» или «[209]».
    const value = Number(String(el[key]).replace(",", ".").replace(/[\[\]]/g, ""));
    return Number.isFinite(value) ? value : null;
  }

  function renderBook() {
    if (book.hidden) return;
    const q = bookSearch.value.trim().toLowerCase().replaceAll("ё", "е");
    const id = bookClass.value;
    const extra = getExtraItemById(id);
    const selectedOx = bookOx.value === "" ? null : Number(bookOx.value);
    const stability = bookStability.value;
    const filterOx = selectedOx !== null || !!stability;
    const matchesOx = (el, n) => (selectedOx === null || selectedOx === n) &&
      (!stability || oxidationKind(el, n) === stability);
    const key = bookSort.value;
    const [label, unit] = bookFields[key];
    const rows = ELEMENTS.filter(el => {
      if (!catalogMatch(el)) return false;
      if (id && !(extra ? extra.elements.includes(el.z) : getFamilyId(el) === id)) return false;
      if (filterOx && !el.oxidationStates.some(n => matchesOx(el, n))) return false;
      return !q || String(el.z) === q || [el.ruName, el.symbol, el.enName, el.latName]
        .some(name => name.toLowerCase().replaceAll("ё", "е").includes(q));
    }).map(el => ({ el, value: metricValue(el, key) }));
    rows.sort((a, b) => {
      if (a.value == null || b.value == null) return Number(a.value == null) - Number(b.value == null) || a.el.z - b.el.z;
      const diff = key === "ruName" ? a.value.localeCompare(b.value, "ru") : a.value - b.value;
      return (descending ? -diff : diff) || a.el.z - b.el.z;
    });
    bookOrder = rows.map(row => row.el.z);
    const arrow = descending ? "↓" : "↑";
    bookReverse.textContent = arrow;
    bookReverse.title = descending ? "По возрастанию" : "По убыванию";
    bookReverse.setAttribute("aria-label", bookReverse.title);
    document.getElementById("bookCount").textContent = `Элементов: ${rows.length} из ${ELEMENTS.length}`;
    document.getElementById("bookMetric").textContent = (key === "ruName" ? "Атомный номер" : label + (unit ? ", " + unit : "")) + (key === "ruName" ? "" : " " + arrow);
    bookRows.innerHTML = rows.map(({el, value}) => {
      const names = [state.showEn && el.enName, state.showLat && el.latName].filter(Boolean);
      let displayed = value == null ? "—" : String(el[key]).replace(".", ",");
      if (key === "discoveryYear") displayed = el.discoveryYear < 0 ? "Древность" : el.discoveryYearText;
      if (key === "ruName") displayed = String(el.z);
      return `<button type="button" class="book-line book-row" data-book-z="${el.z}">
        <span class="book-id">
          <span class="book-symbol fam-${getFamilyId(el)}">${escapeHtml(el.symbol)}</span>
          <span>${escapeHtml(el.ruName)}<small>${escapeHtml(names.join(" · "))}</small></span>
        </span>
        <span class="book-family">${escapeHtml(getFamilyLabel(getFamilyId(el)))}</span>
        <span class="book-ox">${el.oxidationStates.map(n => oxidationBadge(el, n, filterOx && matchesOx(el, n) ? "ox-list ox-match" : "ox-list")).join("")}</span>
        <span class="book-value">${escapeHtml(displayed)} <span aria-hidden="true">›</span></span>
      </button>`;
    }).join("") || '<p class="book-empty">Ничего не найдено. Измените запрос или сбросьте фильтры.</p>';
  }

  function initBook() {
    document.getElementById("bookOxLegend").innerHTML = oxidationLegend();
    const groups = [{ groupTitle: "Семейства", items: META.familyLegend }, ...META.extraClassifications];
    for (const group of groups) {
      const options = document.createElement("optgroup");
      options.label = group.groupTitle;
      group.items.forEach(item => options.append(new Option(item.label, item.id)));
      bookClass.append(options);
    }
    const oxidation = new Set(ELEMENTS.flatMap(el => el.oxidationStates));
    [...oxidation].sort((a,b) => a-b).forEach(n => bookOx.add(new Option(formatOxNum(n), String(n))));
    const markers = { stable: "🟢", conditional: "🟡", rare: "🔴" };
    for (const kind of ["stable", "conditional", "rare", "observed", "unrated", "elemental"]) {
      const prefix = markers[kind] ? markers[kind] + " " : "";
      bookStability.add(new Option(prefix + oxLabels[kind], kind));
    }
    Object.entries(bookFields).forEach(([key, [label]]) => bookSort.add(new Option(label, key)));
    bookToggle.addEventListener("click", () => setBookOpen(book.hidden));
    bookSearch.addEventListener("input", renderBook);
    [bookClass, bookOx, bookStability, bookSort].forEach(select => select.addEventListener("change", renderBook));
    bookReverse.addEventListener("click", () => {
      descending = !descending;
      renderBook();
    });
    document.getElementById("bookReset").addEventListener("click", () => {
      bookSearch.value = bookClass.value = bookOx.value = bookStability.value = "";
      bookSort.value = "z";
      descending = false;
      renderBook();
    });
    bookRows.addEventListener("click", e => {
      const row = e.target.closest("[data-book-z]");
      if (row) openElementModal(Number(row.dataset.bookZ));
    });
  }

  // ==================== БОКОВАЯ ПАНЕЛЬ (МЕНЮ) ====================
  function openSidebarSection(section) {
    if (!book.hidden) setBookOpen(false);
    if (section !== state.activeSection) stopSliderAnimation({ clearText: true });
    state.sidebarOpen = true;
    state.activeSection = section;
    if (section === "temperature-states") {
      state.colorMode = "state";
      state.stateLegendFilter = null;
    } else if (section === "open-date") {
      state.colorMode = "discovery";
    } else if (section === "classification" || section === "extra-classification") {
      state.colorMode = "block";
    }
    dom.appShell.classList.add("sidebar-open");
    renderSidebar();
    updateCellsVisualState();
  }

  function closeSidebar() {
    stopSliderAnimation({ clearText: true });
    state.sidebarOpen = false;
    state.activeSection = "menu";
    dom.appShell.classList.remove("sidebar-open");
    resetAllFilters();
  }

  function resetAllFilters() {
    stopSliderAnimation({ clearText: true });
    state.colorMode = "block";
    state.blockFilter = null;
    state.familyFilter = null;
    state.stateLegendFilter = null;
    state.selectedClassifications = new Set(["all"]);
    state.selectedExtraClassification = null;
    state.searchQuery = "";
    renderSidebar();
    updateCellsVisualState();
  }

  function renderSidebar() {
    const sec = state.activeSection;
    const simulating = state.sidebarOpen && (sec === "open-date" || sec === "temperature-states");
    dom.appShell.classList.toggle("simulating", simulating);
    dom.simulationButtons.forEach(btn => {
      btn.setAttribute("aria-pressed", String(simulating && btn.dataset.simulation === sec));
    });
    dom.sidebarBackBtn.hidden = simulating || sec === "menu";

    const titles = {
      menu: "Меню",
      list: "Список элементов",
      classification: "Классификация",
      "extra-classification": "Доп. классификации",
      "temperature-states": "Агрегатные состояния",
      "open-date": "Год открытия"
    };
    dom.sidebarTitle.textContent = titles[sec] || "Меню";

    if (sec === "menu") {
      const hasAnyFilter =
        state.colorMode !== "block" ||
        state.blockFilter !== null ||
        !state.selectedClassifications.has("all") ||
        state.selectedExtraClassification !== null;

      dom.sidebarBody.innerHTML = `
        <div class="menu-list">
          <button type="button" class="menu-item-btn" data-nav="list">
            <span class="menu-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
            </span>
            <span>Список элементов</span>
            <span class="menu-arrow">›</span>
          </button>
          <button type="button" class="menu-item-btn" data-nav="classification">
            <span class="menu-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
            </span>
            <span>Классификация</span>
            <span class="menu-arrow">›</span>
          </button>
          <button type="button" class="menu-item-btn" data-nav="extra-classification">
            <span class="menu-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
            </span>
            <span>Доп. классификации</span>
            <span class="menu-arrow">›</span>
          </button>
          <button type="button" class="menu-item-btn" data-nav="temperature-states">
            <span class="menu-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>
            </span>
            <span>Агрегатные состояния</span>
            <span class="menu-arrow">›</span>
          </button>
          <button type="button" class="menu-item-btn" data-nav="open-date">
            <span class="menu-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </span>
            <span>Год открытия</span>
            <span class="menu-arrow">›</span>
          </button>
        </div>
        ${hasAnyFilter ? `<button type="button" class="menu-reset-btn" data-action="reset-all">Сбросить все фильтры</button>` : ""}
      `;
      return;
    }

    if (sec === "list") {
      dom.sidebarBody.innerHTML = `
        <div class="search-box-wrap">
          <span class="search-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </span>
          <input type="text" class="search-input" id="elementSearchInput" placeholder="Поиск (символ, название, №)" value="${escapeHtml(state.searchQuery)}" autocomplete="off" />
          ${state.searchQuery ? `<button type="button" class="search-clear-btn" id="searchClearBtn" aria-label="Очистить">×</button>` : ""}
        </div>
        <div class="elements-list" id="sidebarElementsList"></div>
      `;
      renderSidebarElementsList();
      return;
    }

    if (sec === "classification") {
      const matched = ELEMENTS.filter((e) => matchesFilters(e)).length;
      dom.sidebarBody.innerHTML = `
        <div class="filter-count-pill">
          <span>Выбрано элементов: <strong>${matched}</strong> из 118</span>
          ${!state.selectedClassifications.has("all") ? `<button type="button" class="filter-reset-inline" data-action="reset-class">Сброс</button>` : ""}
        </div>
        <div class="checkbox-list">
          ${(META.classifications || []).map((c) => {
            const checked = state.selectedClassifications.has(c.id);
            return `
              <label class="checkbox-row">
                <input type="checkbox" data-class-id="${c.id}" ${checked ? "checked" : ""} />
                ${c.color ? `<span class="checkbox-swatch" style="background:${c.color}"></span>` : ""}
                <span>${escapeHtml(c.label)}</span>
              </label>
            `;
          }).join("")}
        </div>
      `;
      return;
    }

    if (sec === "extra-classification") {
      dom.sidebarBody.innerHTML = `
        ${state.selectedExtraClassification ? `<button type="button" class="menu-reset-btn" style="margin-top:0;margin-bottom:10px" data-action="clear-extra">Сбросить выбранную группу</button>` : ""}
        <div class="accordion-list">
          ${(META.extraClassifications || []).map((grp) => {
            const isOpen = state.openAccordions.has(grp.groupId);
            return `
              <div class="accordion-group ${isOpen ? "open" : ""}" data-group-id="${grp.groupId}">
                <button type="button" class="accordion-trigger" data-toggle-accordion="${grp.groupId}">
                  <span>${escapeHtml(grp.groupTitle)}</span>
                  <svg class="accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
                </button>
                <div class="accordion-panel">
                  ${grp.items.map((item) => {
                    const active = state.selectedExtraClassification === item.id;
                    return `
                      <label class="radio-row ${active ? "active" : ""}">
                        <input type="radio" name="extraClassRadio" data-extra-id="${item.id}" ${active ? "checked" : ""} />
                        <span>${escapeHtml(item.label)}</span>
                      </label>
                    `;
                  }).join("")}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
      return;
    }

    if (sec === "temperature-states") {
      const pct = tempToPct(state.temperatureC);
      const counts = { solid: 0, liquid: 0, gas: 0, unknown: 0 };
      ELEMENTS.forEach((e) => { counts[getElementStateAtTemp(e, state.temperatureC)]++; });
      const isPlayingHere = state.animPlaying && state.animType === "temp";
      const trackAnimCls = isPlayingHere ? (state.animSpeed > 1 ? " is-animating is-animating-fast" : " is-animating") : "";
      dom.sidebarBody.innerHTML = `
        <div class="range-panel">
          <div class="stepper-row">
            <button type="button" class="stepper-btn" data-temp-step="-50" aria-label="Уменьшить температуру">−</button>
            <input type="number" class="stepper-input" id="tempNumericInput" min="-273" max="6000" value="${state.temperatureC}" aria-label="Температура в градусах Цельсия" />
            <button type="button" class="stepper-btn" data-temp-step="50" aria-label="Увеличить температуру">+</button>
          </div>
          <div class="quick-preset-row">
            <button type="button" class="quick-preset-btn ${state.temperatureC === 20 ? "active" : ""}" data-temp-preset="20">20° (комн.)</button>
            <button type="button" class="quick-preset-btn ${state.temperatureC === 100 ? "active" : ""}" data-temp-preset="100">100°</button>
            <button type="button" class="quick-preset-btn ${state.temperatureC === 1000 ? "active" : ""}" data-temp-preset="1000">1000°</button>
          </div>

          ${animationControls("temp")}
          <div class="horizontal-scale temp-scale">
            <input class="simulation-range" type="range" id="tempRange" min="-273" max="6000" value="${state.temperatureC}" aria-label="Температура, °C" />
            <div class="scale-labels" aria-hidden="true"><span>−273 °C</span><span>2864 °C</span><span>6000 °C</span></div>
          </div>
          <div class="vslider-wrapper">
            <div class="vslider-track temp-gradient${trackAnimCls}" id="tempSliderTrack" data-slider="temp">
              <div class="vslider-thumb" id="tempSliderThumb" style="top:${pct.toFixed(2)}%"></div>
            </div>
            <div class="vslider-ticks">
              ${TEMP_PRESETS.map((t) => `
                <button type="button" class="vslider-tick-btn ${state.temperatureC === t ? "active" : ""}" data-temp-preset="${t}" style="top:${tempToPct(t).toFixed(2)}%">${t}°</button>
              `).join("")}
            </div>
          </div>

          <div class="range-summary-pill">
            Тв.: <strong>${counts.solid}</strong> · Ж.: <strong>${counts.liquid}</strong> · Г.: <strong>${counts.gas}</strong>
          </div>
        </div>
      `;
      return;
    }

    if (sec === "open-date") {
      const pct = yearToPct(state.discoveryYear);
      const opened = ELEMENTS.filter((e) => e.discoveryYear <= state.discoveryYear).length;
      const isPlayingHere = state.animPlaying && state.animType === "year";
      const trackAnimCls = isPlayingHere ? (state.animSpeed > 1 ? " is-animating is-animating-fast" : " is-animating") : "";
      dom.sidebarBody.innerHTML = `
        <div class="range-panel">
          <div class="stepper-row">
            <button type="button" class="stepper-btn" data-year-dir="-1" aria-label="Уменьшить год">−</button>
            <input type="number" class="stepper-input" id="yearNumericInput" min="-6000" max="2026" value="${state.discoveryYear}" aria-label="Год открытия" />
            <button type="button" class="stepper-btn" data-year-dir="1" aria-label="Увеличить год">+</button>
          </div>

          ${animationControls("year")}
          <div class="horizontal-scale year-scale">
            <input class="simulation-range" type="range" id="yearRange" min="0" max="100" step="0.01" value="${100 - pct}" aria-label="Год открытия" aria-valuetext="${state.discoveryYear}" />
            <div class="scale-labels" aria-hidden="true"><span>6000 до н. э.</span><span>1850</span><span>2026</span></div>
          </div>
          <div class="vslider-wrapper">
            <div class="vslider-track year-gradient${trackAnimCls}" id="yearSliderTrack" data-slider="year">
              <div class="vslider-thumb" id="yearSliderThumb" style="top:${pct.toFixed(2)}%"></div>
            </div>
            <div class="vslider-ticks">
              ${YEAR_PRESETS.map((y) => `
                <button type="button" class="vslider-tick-btn ${state.discoveryYear === y.year ? "active" : ""}" data-year-preset="${y.year}" style="top:${yearToPct(y.year).toFixed(2)}%">${y.label}</button>
              `).join("")}
            </div>
          </div>

          <div class="range-summary-pill">
            Открыто элементов: <strong>${opened}</strong> из 118
          </div>
        </div>
      `;
    }
  }

  function renderSidebarElementsList() {
    const container = document.getElementById("sidebarElementsList");
    if (!container) return;
    const q = state.searchQuery.trim().toLowerCase();
    const list = ELEMENTS.filter((el) => {
      if (!q) return true;
      return (
        el.ruName.toLowerCase().includes(q) ||
        el.enName.toLowerCase().includes(q) ||
        el.symbol.toLowerCase().includes(q) ||
        String(el.z) === q
      );
    });

    if (list.length === 0) {
      container.innerHTML = `<div style="padding:16px;text-align:center;color:#94a3b8;font-size:13px">Ничего не найдено</div>`;
      return;
    }

    container.innerHTML = list
      .map(
        (el) => `
        <button type="button" class="elements-list-item" data-open-modal-z="${el.z}">
          <span class="elements-list-badge fam-${getFamilyId(el)}">${escapeHtml(el.symbol)}</span>
          <span class="elements-list-num">${el.z}</span>
          <span class="elements-list-name">${escapeHtml(el.ruName)}</span>
        </button>
      `
      )
      .join("");
  }

  // ==================== БЫСТРЫЙ ПРОСМОТР (МОДАЛЬНОЕ ОКНО) ====================
  const oxLabels = {
    stable: "Устойчивые",
    observed: "Наблюдаемые",
    conditional: "Менее устойчивые",
    rare: "Экзотические",
    unrated: "Мало данных",
    elemental: "Простое вещество"
  };

  function oxidationKind(el, n) {
    if (el.stableOxidation.includes(n)) return el.z >= 104 ? "observed" : "stable";
    if (el.lessStableOxidation.includes(n)) return "conditional";
    if (el.rareOxidation.includes(n)) return "rare";
    if (n === 0) return "elemental";
    return "unrated";
  }

  function oxidationBadge(el, n, cls = "ox-pill", selection = null) {
    const kind = oxidationKind(el, n);
    const value = formatOxNum(n);
    const note = n === 0 && kind !== "elemental" ? " (в соединениях)" : kind === "unrated" && el.z >= 109 ? " (прогноз)" : "";
    const hint = value + " · " + oxLabels[kind] + note;
    if (cls === "ox-pill") {
      const label = n ? hint : "0 · Нейтральный атом";
      const pressed = selection === null ? "" : `aria-pressed="${n === selection}"`;
      return `<button type="button" class="${cls} ox-mark ox-${kind}" data-charge="${n}" ${pressed}
        title="Показать конфигурацию · ${label}" aria-label="${label}">${value}</button>`;
    }
    return `<span class="${cls} ox-mark ox-${kind}" title="${hint}" aria-label="${hint}">${value}</span>`;
  }

  function chainProgress(z) {
    const chain = chainFor(z);
    if (!chain) return { label: "Нет цепочки", icon: "" };
    const label = chain.done ? "Решено" : "Не решено";
    const icon = chain.done
      ? '<svg class="chain-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.2 6.7 11 12 5.3" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : '<span class="chain-pending"></span>';
    return { label, icon };
  }

  function syncChainProgress() {
    for (const cell of dom.periodicGrid.querySelectorAll(".element-cell")) {
      const el = BY_Z.get(Number(cell.dataset.z));
      const mark = cell.querySelector(".cell-progress");
      const { label, icon } = chainProgress(el.z);
      if (mark.title === label) continue;
      mark.title = label;
      mark.innerHTML = icon;
      cell.setAttribute("aria-label", el.ruName + ", номер " + el.z + ", " + label);
    }
  }

  function oxidationLegend(el, selector = false) {
    const kinds = el ? el.oxidationStates.map(n => oxidationKind(el, n)) : Object.keys(oxLabels);
    const items = Object.entries(oxLabels).filter(([key]) => kinds.includes(key))
      .map(([key,label]) => `<span><i class="ox-mark ox-${key}"></i>${label}</span>`).join("");
    const limited = el && el.z >= 109 ? "Для соединений приведены прогнозы. Устойчивость не установлена."
      : el && el.z >= 104 ? "Данных мало для сравнения устойчивости. Указаны наблюдавшиеся состояния."
      : "Устойчивость зависит от соединения и среды.";
    const zero = selector ? " Выберите 0 для нейтрального атома." : kinds.includes("elemental") && el ? "" : " Цвет нуля относится к соединениям. В простом веществе степень окисления всегда 0.";
    return `<div class="ox-key">${items}</div><div class="ox-context">${limited}${zero}</div>`;
  }

  function buildOxidationPillsHtml(el) {
    return el.oxidationStates.map(n => oxidationBadge(el, n)).join("");
  }

  function openElementModal(z) {
    if (parent !== window && BY_Z.has(z)) {
      parent.postMessage({ type: "aufstieg:element", z, name: BY_Z.get(z).ruName }, location.origin);
    }
    state.modalZ = z;
    state.modalConfigExpanded = false;
    renderElementModal();
    dom.elementModalOverlay.hidden = false;
    dom.elementModal.scrollTop = 0;
  }

  function closeElementModal() {
    state.modalZ = null;
    dom.elementModalOverlay.hidden = true;
    hideTooltip();
  }

  function renderElementModal() {
    const el = BY_Z.get(state.modalZ);
    if (!el) return;

    const groupDisplay = el.group !== null ? `${el.group} / ${el.casGroup}` : `— / ${el.casGroup}`;
    const radiusDisplay = el.radius !== null ? `${el.radius} Å` : "нет данных";

    dom.elementModal.innerHTML = `
      <div class="em-header">
        <div class="em-identity">
          <div class="em-badge fam-${getFamilyId(el)}">
            <div class="em-badge-sym">${escapeHtml(el.symbol)}</div>
            <div class="em-badge-z">${el.z}</div>
          </div>
          <div class="em-titles">
            <h3 id="modalElementName">
              <span>${escapeHtml(el.ruName)}</span>
              ${renderHintBtn("ruName")}
            </h3>
            <div class="em-subtitle-line">
              <span><strong>${escapeHtml(el.enName)}</strong> (англ.)</span>
              ${renderHintBtn("enName")}
            </div>
            <div class="em-subtitle-line">
              <span><strong>${escapeHtml(el.latName)}</strong> (лат.)</span>
              ${renderHintBtn("latName")}
            </div>
          </div>
        </div>

        <div class="em-actions">
          <button type="button" class="details-btn" id="modalDetailsBtn">Подробнее</button>
          <button type="button" class="icon-circle-btn" id="modalPrevBtn" title="Предыдущий элемент" aria-label="Предыдущий элемент">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <button type="button" class="icon-circle-btn" id="modalNextBtn" title="Следующий элемент" aria-label="Следующий элемент">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
          <button type="button" class="icon-circle-btn" id="modalCloseBtn" title="Закрыть" aria-label="Закрыть">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </div>

      <div class="em-content">
        <div class="em-summary">
          ${chainFor(el.z) ? `<div class="em-chain-cta">${chainButton(el.z, "hero")}</div>` : ""}
          <span class="block-pill fam-${getFamilyId(el)}">${el.block}-элемент · ${escapeHtml(getFamilyLabel(getFamilyId(el)))}</span>
          <section class="ox-section">
            <div class="prop-section-title">Степени окисления ${renderHintBtn("oxidation")}</div>
            <div class="ox-pills-row">${buildOxidationPillsHtml(el)}</div>
            ${oxidationLegend(el)}
          </section>
          <section>
            <div class="prop-section-title">Описание</div>
            <p class="em-origin"><strong>Происхождение названия.</strong> ${escapeHtml(el.etymology)}</p>
            <p class="em-discovery">Открытие · ${escapeHtml(el.discoveryYearText)} · ${escapeHtml(el.discoverer)}</p>
          </section>
        </div>
        <aside class="em-properties">
          <div class="em-subheader">
            <div class="prop-section-title">Основные свойства</div>
            <div class="unit-switcher" role="group" aria-label="Единицы температуры">
              <button type="button" class="unit-btn ${state.tempUnit === "C" ? "active" : ""}" data-temp-unit="C">°C</button>
              <button type="button" class="unit-btn ${state.tempUnit === "F" ? "active" : ""}" data-temp-unit="F">°F</button>
              <button type="button" class="unit-btn ${state.tempUnit === "K" ? "active" : ""}" data-temp-unit="K">K</button>
            </div>
          </div>
          <div class="em-property-list">
            <div class="prop-row"><span class="prop-label">Атомный номер ${renderHintBtn("number")}</span><span class="prop-value">${el.z}</span></div>
            <div class="prop-row"><span class="prop-label">Атомная масса ${renderHintBtn("mass")}</span><span class="prop-value">${escapeHtml(el.mass)}</span></div>
            <div class="prop-row"><span class="prop-label">Период ${renderHintBtn("period")}</span><span class="prop-value">${el.period}</span></div>
            <div class="prop-row"><span class="prop-label">Группа ${renderHintBtn("group")}</span><span class="prop-value">${escapeHtml(groupDisplay)}</span></div>
            <div class="prop-row"><span class="prop-label">Атомный радиус ${renderHintBtn("radius")}</span><span class="prop-value">${escapeHtml(radiusDisplay)}</span></div>
            <div class="prop-row"><span class="prop-label">Плотность ${renderHintBtn("density")}</span><span class="prop-value">${el.density ? escapeHtml(el.density) + " г/см³" : "нет данных"}</span></div>
            <div class="prop-row"><span class="prop-label">Электроотрицательность ${renderHintBtn("en")}</span><span class="prop-value">${el.en !== null ? String(el.en).replace(".", ",") : "—"}</span></div>
            <div class="prop-row"><span class="prop-label">Температура плавления ${renderHintBtn("mp")}</span><span class="prop-value">${escapeHtml(formatTemp(el.mp, state.tempUnit))}</span></div>
            <div class="prop-row"><span class="prop-label">${el.sublimes ? "Температура возгонки" : "Температура кипения"} ${renderHintBtn("bp")}</span><span class="prop-value">${escapeHtml(formatTemp(el.bp, state.tempUnit))}</span></div>
            <div class="prop-row">
              <span class="prop-label">Электронная конфигурация ${renderHintBtn("config")}</span>
              <button type="button" class="config-expand-btn" id="modalConfigToggleBtn" title="Нажмите для полной записи">${escapeHtml(el.shortConfig)}</button>
            </div>
          </div>

          ${state.modalConfigExpanded ? `
            <div class="config-expanded-box">
              <span>Полная конфигурация: <strong>${escapeHtml(el.fullConfig)}</strong></span>
              <span style="color:var(--text-muted)">Оболочки: ${el.shells.join(" · ")}</span>
            </div>
          ` : ""}
        </aside>
      </div>
    `;
  }

  // ==================== ПОЛНОЭКРАННАЯ СТРАНИЦА ЭЛЕМЕНТА ====================
  function openElementDetail(z, charge = 0, jump = false) {
    closeElementModal();
    state.detailZ = z;
    state.charge = charge;
    state.fullFormula = false;
    renderElementDetail();
    dom.elementDetailOverlay.hidden = false;
    dom.elementDetailOverlay.scrollTop = 0;
    if (jump) goToDetailSection("ec-section");
  }

  function goToDetailSection(name) {
    const panel = dom.elementDetailOverlay;
    const target = panel.querySelector("." + name);
    const content = panel.querySelector(".detail-content");
    const scroller = getComputedStyle(content).overflowY === "auto" ? content : panel;
    scroller.scrollBy(0, target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 14);
    const focus = name === "ec-section" ? target.querySelector('[data-charge][aria-pressed="true"]') : target;
    if (focus === target) focus.tabIndex = -1;
    focus.focus({ preventScroll: true });
  }

  function closeElementDetail() {
    state.detailZ = null;
    dom.elementDetailOverlay.hidden = true;
    hideTooltip();
  }

  function renderBohrSvg(el) {
    const size = 290;
    const cx = size / 2;
    const cy = size / 2;
    const nShells = el.shells.length;
    const maxR = 128;
    const minR = 36;
    const step = nShells > 1 ? (maxR - minR) / (nShells - 1) : 0;

    const palette = ["#38bdf8", "#4ade80", "#818cf8", "#fbbf24", "#f87171", "#c084fc", "#f472b6"];
    let rings = "";
    let dots = "";

    el.shells.forEach((count, idx) => {
      const r = minR + idx * step;
      const color = palette[idx % palette.length];
      rings += `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke="var(--bohr-ring-stroke)" stroke-width="1.4" stroke-dasharray="4 3"/>`;
      for (let i = 0; i < count; i++) {
        const angle = (2 * Math.PI * i) / count - Math.PI / 2;
        const ex = cx + r * Math.cos(angle);
        const ey = cy + r * Math.sin(angle);
        dots += `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="4" fill="${color}" stroke="var(--bg-surface)" stroke-width="1"/>`;
      }
    });

    return `
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="Оболочки ${escapeHtml(el.ruName)}, электронов ${el.electrons}">
        ${rings}
        <circle cx="${cx}" cy="${cy}" r="22" fill="var(--bohr-nucleus-fill)" stroke="var(--bohr-nucleus-stroke)" stroke-width="1.5"/>
        <text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="var(--bohr-nucleus-text)" font-size="13" font-weight="700">+${el.z}</text>
        ${dots}
      </svg>
    `;
  }

  // Координаты учебной схемы. Расстояния по вертикали условны.
  const ENERGY_ROWS = {
    "1s": 505, "2s": 460, "2p": 415, "3s": 393, "3p": 370,
    "4s": 337, "3d": 318, "4p": 297, "5s": 274, "4d": 255,
    "5p": 231, "6s": 209, "4f": 188, "5d": 154, "6p": 134,
    "7s": 109, "5f": 87, "6d": 51, "7p": 23
  };

  function formatSubshell([name, count]) {
    return name + String(count).replace(/\d/g, digit => "⁰¹²³⁴⁵⁶⁷⁸⁹"[digit]);
  }

  function configurationFor(el, charge) {
    if (!charge) return { ...el, electrons: el.z, charge: 0, changes: [] };

    const actual = new Map(el.subshells);
    const ref = META.ionOccupancies[el.symbol]?.[charge];
    if (ref) {
      // Ground-state rearrangements (e.g. V⁺, Ni⁺) cannot be inferred from Z alone.
      for (const [name, count] of Object.entries(ref)) actual.set(name, count);
    } else if (charge > 0) {
      // Formal approximation for missing data. Remove outer ns before (n−1)d.
      let left = charge;
      for (const [name, count] of [...el.subshells].reverse()) {
        const take = Math.min(left, count);
        actual.set(name, count - take);
        left -= take;
        if (!left) break;
      }
    } else {
      let left = -charge;
      for (const [name, size] of AUFBAU_SEQUENCE) {
        const count = actual.get(name) || 0;
        const add = Math.min(left, 2 * size - count);
        actual.set(name, count + add);
        left -= add;
        if (!left) break;
      }
    }

    const neutral = new Map(el.subshells);
    const changes = [];
    for (const [name] of AUFBAU_SEQUENCE) {
      const before = neutral.get(name) || 0;
      const after = actual.get(name) || 0;
      if (before !== after) changes.push({ name, before, after });
    }
    const subshells = [...actual].filter(([, count]) => count)
      .sort(([a], [b]) => Number(a[0]) - Number(b[0]) || "spdf".indexOf(a[1]) - "spdf".indexOf(b[1]));
    const shells = [];
    for (const [name, count] of subshells) {
      const i = Number(name[0]) - 1;
      shells[i] = (shells[i] || 0) + count;
    }
    const fullConfig = subshells.map(formatSubshell).join(" ") || "Нет электронов";
    const core = [86, 54, 36, 18, 10, 2].map(z => BY_Z.get(z))
      .find(atom => atom.subshells.every(([name, count]) => actual.get(name) === count));
    const coreLevels = new Map(core?.subshells);
    const shortConfig = core ? [`[${core.symbol}]`, ...subshells.filter(([name]) => !coreLevels.has(name))
      .map(formatSubshell)].join(" ") : fullConfig;
    return { ...el, subshells, shells, fullConfig, shortConfig, electrons: el.z - charge,
      charge, changes, formal: !ref && el.z !== 1 };
  }

  function configurationSelector(el) {
    return `<section class="ec-section" aria-label="Электронная конфигурация">
      <h2 class="detail-page-title">Электронная конфигурация</h2>
      <div class="ec-choice">
        <h3>Степень окисления</h3>
        <div class="ox-pills-row" role="group" aria-label="Степень окисления">
          ${el.oxidationStates.map(n => oxidationBadge(el, n, "ox-pill", state.charge)).join("")}
        </div>
      </div>
      ${oxidationLegend(el, true)}
      <div class="ec-result">${renderConfiguration(el)}</div>
      <details class="ec-guide"><summary>Как читать диаграмму и правила заполнения</summary>
        ${renderOrbitalGuide()}
      </details>
    </section>`;
  }

  function renderComparison(atom, ion) {
    if (!ion.charge) return "";
    const delta = ion.changes.map(({ name, before, after }) =>
      `<span>${formatSubshell([name, before])} → ${formatSubshell([name, after])}</span>`).join("");
    return `<div class="ec-comparison">
      <div>Атом ${atom.symbol} · ${atom.z} e⁻ <b>${escapeHtml(state.fullFormula ? atom.fullConfig : atom.shortConfig)}</b></div>
      <div class="ec-delta">Изменения ${delta}</div>
    </div>`;
  }

  function orbitalLevels(el) {
    const actual = new Map(el.subshells);
    let remaining = el.electrons;
    return AUFBAU_SEQUENCE.map(([name, size]) => {
      const expected = Math.min(remaining, 2 * size);
      remaining -= expected;
      const count = actual.get(name) || 0;
      const pairs = Math.max(0, count - size);
      return { name, size, count, expected, pairs, singles: count - 2 * pairs, changed: el.changes.some(c => c.name === name) };
    });
  }

  function orbitalCells({ size, count, pairs }) {
    const arrow = '<path d="M0 20V5 M-3.5 9L0 5 3.5 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
    return Array.from({ length: size }, (_, i) => {
      const type = i < pairs ? "pair" : i < count ? "single" : "vacant";
      return `<g transform="translate(${i * 25} 0)" class="ec-${type}">
        <rect width="25" height="25" stroke="currentColor" stroke-width="1.5"/>
        ${type === "vacant" ? "" : `<g transform="translate(${type === "pair" ? 7.5 : 12.5} 0)">${arrow}</g>`}
        ${type === "pair" ? `<g transform="translate(17.5 25) scale(1 -1)">${arrow}</g>` : ""}
      </g>`;
    }).join("");
  }

  function energyDiagram(levels, selected) {
    return `<svg class="ec-chart" viewBox="0 0 540 550" role="group" aria-label="Энергетическая диаграмма. Выберите подуровень">
      <path d="M13 535V18" stroke="currentColor" stroke-width="2.4"/>
      <path d="M13 7L6 23H20Z" fill="currentColor"/>
      <text x="27" y="34" fill="currentColor" font-family="serif" font-size="24" font-style="italic">E</text>
      ${levels.map(level => {
        const { name, size, count } = level;
        const x = {s: 35, p: 100, d: 209, f: 348}[name[1]];
        const w = size * 25;
        const side = size <= 3;
        return `<g role="button" class="ec-level${level.changed ? " ec-changed" : ""}" tabindex="0" data-orbital="${name}"
          aria-pressed="${name === selected.name}" aria-label="${name}, электронов ${count} из ${size * 2}"
          transform="translate(${x} ${ENERGY_ROWS[name]})">
          <rect x="-7" y="-8" width="${w + (side ? 39 : 14)}" height="${side ? 41 : 58}" fill="transparent"/>
          <rect class="ec-halo" x="-4" y="-4" width="${w+8}" height="33" rx="5"/>
          ${orbitalCells(level)}
          <text x="${side ? w + 19 : w / 2}" y="${side ? 19 : 47}" text-anchor="middle">${name}</text>
        </g>`;
      }).join("")}
    </svg>`;
  }

  function orbitalInspector(level) {
    const {name, count, size, pairs, singles} = level;
    const l = (size - 1) / 2;
    const reason = count === 0 ? "В этой конфигурации подуровень свободен."
      : count === size * 2 ? "Подуровень заполнен. В каждой ячейке по два электрона с противоположными спинами."
      : pairs ? "Все орбитали заняты. Дополнительные электроны образуют пары с уже имеющимися."
      : count === size ? "Подуровень заполнен наполовину. На каждой орбитали по одному электрону."
      : "По правилу Хунда электроны сначала занимают разные орбитали с параллельными спинами.";
    return `<div class="ec-inspector-head"><strong>${name}<sup>${count}</sup></strong>
        <span>n = ${name[0]} &nbsp; ℓ = ${l}</span></div>
      <svg class="ec-zoom" aria-hidden="true" viewBox="-1 -1 ${size * 25 + 2} 27" width="${size * 34 + 2}">${orbitalCells(level)}</svg>
      <dl class="ec-values">
        <div><dt>Электронов</dt><dd>${count} из ${size * 2}</dd></div>
        <div><dt>Пар</dt><dd>${pairs}</dd></div>
        <div><dt>Неспаренных</dt><dd>${singles}</dd></div>
      </dl>
      <p>${reason}</p>`;
  }

  function renderConfiguration(atom) {
    const el = configurationFor(atom, state.charge);
    const levels = orbitalLevels(el);
    const selected = levels.filter(level => level.changed).pop() || levels.filter(level => level.count).pop() || levels[0];
    const label = !el.charge ? "Нейтральный атом" : el.formal ? "Формальная модель" : "Свободный ион";
    const sign = el.charge < 0 ? "−" : "+";
    const symbol = el.symbol + (el.charge ? `<sup>${Math.abs(el.charge) === 1 ? "" : Math.abs(el.charge)}${sign}</sup>` : "");
    const singles = levels.reduce((sum, level) => sum + level.singles, 0);
    const exceptions = el.charge ? [] : levels.filter(level => level.count !== level.expected);
    const changed = key => exceptions.map(level => `${level.name}<sup>${level[key]}</sup>`).join(" ");
    return `<div class="ec-view">
      <header class="ec-heading">
        <div class="ec-species" aria-live="polite">
          <strong>${symbol}</strong><span>${label} · ${el.electrons} e⁻</span>
        </div>
        <dl class="ec-totals"><div><dt>Протонов</dt><dd>${el.z}</dd></div>
          <div><dt>Неспаренных</dt><dd>${singles}</dd></div></dl>
      </header>
      <div class="ec-formula">
        <div class="level-radio-group" role="group" aria-label="Запись конфигурации">
          <button type="button" class="level-radio-btn ${!state.fullFormula ? "active" : ""}" data-formula="short" aria-pressed="${!state.fullFormula}">Краткая</button>
          <button type="button" class="level-radio-btn ${state.fullFormula ? "active" : ""}" data-formula="full" aria-pressed="${state.fullFormula}">Полная</button>
        </div>
        <strong aria-live="polite">${escapeHtml(state.fullFormula ? el.fullConfig : el.shortConfig)}</strong>
      </div>
      ${renderComparison(atom, el)}
      ${el.z >= 104 ? '<p class="detail-note">Для этого элемента приведена расчётная конфигурация.</p>' : ""}
      <div class="ec-layout">
        <section class="ec-plot">
          <h3>Энергетическая диаграмма</h3>
          <div class="ec-legend"><span><b class="ec-pair">↑↓</b> Пара</span>
            <span><b class="ec-single">↑</b> Один электрон</span><span><b class="ec-vacant"></b> Свободно</span>${el.charge ? '<span class="ec-key-change">Изменилось</span>' : ""}</div>
          ${energyDiagram(levels, selected)}
          <p>Нажмите на подуровень, чтобы разобрать его заполнение. Ось E задаёт условный порядок, расстояния между подуровнями не в масштабе.</p>
          ${el.charge ? `<p class="detail-note">Степень окисления в соединении не определяет реальный заряд и число неспаренных электронов у атома.</p>` : ""}
        </section>
        <aside class="ec-info">
          <section class="ec-inspector" aria-live="polite" aria-atomic="true">${orbitalInspector(selected)}</section>
          <section class="ec-shells">
            <h3>Электроны по оболочкам</h3>
            <div class="ec-model">${renderBohrSvg(el)}
              <dl>${el.shells.map((cnt,i) => `<div><dt>${SHELL_LETTERS[i]}</dt><dd>${cnt}</dd></div>`).join("")}</dl>
            </div>
          </section>
        </aside>
      </div>
      ${exceptions.length ? `<div class="ec-exception"><strong>Исключение из правила Клечковского</strong>
        <p>По порядку заполнения получилось бы <b>${changed("expected")}</b>. В основном состоянии атома ${el.symbol} эти подуровни заполнены иначе — <b>${changed("count")}</b>. Энергии близких подуровней зависят от взаимодействия электронов, поэтому одного правила для предсказания недостаточно.</p></div>` : ""}
    </div>`;
  }

  function renderOrbitalShapesSvg() {
    // По одному схематичному примеру для каждого значения ℓ.
    return `<div class="orbital-shapes-grid">${["s","p","d","f"].map((type,l) => {
      const petals = Array.from({length: 2*l}, (_, i) =>
        `<ellipse cx="35" cy="20" rx="${13-2*l}" ry="15" transform="rotate(${i * 180/l + (l === 2 ? 45 : 0)} 35 35)" class="ec-${i%2 ? "single" : "pair"}"/>`);
      return `<div class="orbital-shape-card">
        <svg width="66" height="66" viewBox="0 0 70 70" aria-hidden="true" stroke="currentColor" stroke-width="1.5">
          ${l ? petals.join("") : '<circle class="ec-pair" cx="35" cy="35" r="23"/>'}
        </svg>
        <div><strong>${type} · ℓ = ${l}</strong><br/>Орбиталей — ${2*l+1}<br/>До ${4*l+2} e⁻</div>
      </div>`;
    }).join("")}</div>`;
  }

  function renderOrbitalGuide() {
    const helpData = META.orbitalHelp[state.orbitalHelpLevel];
    return `
        <div class="orbital-help-card">
          <div class="orbital-help-head">
            <h4 class="orbital-help-title">${escapeHtml(helpData.title)}</h4>
            <div class="level-radio-group" role="group" aria-label="Уровень подсказки">
              <button type="button" class="level-radio-btn ${state.orbitalHelpLevel === "beginner" ? "active" : ""}" data-help-level="beginner" aria-pressed="${state.orbitalHelpLevel === "beginner"}">Начинающий</button>
              <button type="button" class="level-radio-btn ${state.orbitalHelpLevel === "pro" ? "active" : ""}" data-help-level="pro" aria-pressed="${state.orbitalHelpLevel === "pro"}">Профи</button>
            </div>
          </div>
          ${helpData.blocks.map((b) => `
            <div class="orbital-help-block">
              <strong>${escapeHtml(b.heading)}</strong>
              <p>${escapeHtml(b.text)}</p>
            </div>
          `).join("")}
          ${state.orbitalHelpLevel === "pro" ? renderOrbitalShapesSvg() : ""}
        </div>
    `;
  }

  function renderElementDetail() {
    const el = BY_Z.get(state.detailZ);
    if (!el) return;

    const prevZ = el.z > 1 ? el.z - 1 : 118;
    const nextZ = el.z < 118 ? el.z + 1 : 1;
    const prevEl = BY_Z.get(prevZ);
    const nextEl = BY_Z.get(nextZ);

    const groupDisplay = el.group !== null ? `${el.group} / ${el.casGroup}` : `— / ${el.casGroup}`;
    const bodyHtml = `
        <div class="detail-top-bar">
          <div>
            <h2 class="detail-page-title">${escapeHtml(el.ruName)} (${escapeHtml(el.symbol)})</h2>
            <span class="block-pill fam-${getFamilyId(el)}" style="margin-top:8px">${el.block}-элемент · ${escapeHtml(getFamilyLabel(getFamilyId(el)))}</span>
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <div class="unit-switcher">
              <button type="button" class="unit-btn ${state.tempUnit === "C" ? "active" : ""}" data-temp-unit="C">°C</button>
              <button type="button" class="unit-btn ${state.tempUnit === "F" ? "active" : ""}" data-temp-unit="F">°F</button>
              <button type="button" class="unit-btn ${state.tempUnit === "K" ? "active" : ""}" data-temp-unit="K">K</button>
            </div>
          </div>
        </div>

        <p class="detail-lead">${escapeHtml(el.summary)}</p>

        <div class="detail-facts">
          <section class="detail-section">
            <h3>Свойства атома</h3>
            <div class="prop-row"><span class="prop-label">Порядковый номер ${renderHintBtn("number")}</span><span class="prop-value">${el.z}</span></div>
            <div class="prop-row"><span class="prop-label">Название (русское) ${renderHintBtn("ruName")}</span><span class="prop-value">${escapeHtml(el.ruName)}</span></div>
            <div class="prop-row"><span class="prop-label">Название (английское) ${renderHintBtn("enName")}</span><span class="prop-value">${escapeHtml(el.enName)}</span></div>
            <div class="prop-row"><span class="prop-label">Название (латинское) ${renderHintBtn("latName")}</span><span class="prop-value">${escapeHtml(el.latName)}</span></div>
            <div class="prop-row"><span class="prop-label">Символ</span><span class="prop-value">${escapeHtml(el.symbol)}</span></div>
            <div class="prop-row"><span class="prop-label">Атомная масса ${renderHintBtn("mass")}</span><span class="prop-value">${escapeHtml(el.mass)}</span></div>
            <div class="prop-row"><span class="prop-label">Период ${renderHintBtn("period")}</span><span class="prop-value">${el.period}</span></div>
            <div class="prop-row"><span class="prop-label">Группа ${renderHintBtn("group")}</span><span class="prop-value">${escapeHtml(groupDisplay)}</span></div>
            <div class="prop-row"><span class="prop-label">Блок</span><span class="prop-value">${el.block}-элемент</span></div>
            <div class="prop-row"><span class="prop-label">Тип элемента</span><span class="prop-value">${escapeHtml(el.typeLabel)}</span></div>
          </section>
          <section class="detail-section">
            <h3>Физические свойства</h3>
            <div class="prop-row"><span class="prop-label">Атомный радиус ${renderHintBtn("radius")}</span><span class="prop-value">${el.radius !== null ? el.radius + " Å" : "нет данных"}</span></div>
            <div class="prop-row"><span class="prop-label">Энергия ионизации ${renderHintBtn("ie")}</span><span class="prop-value">${el.ie !== null ? String(el.ie).replace(".", ",") + " эВ" : "нет данных"}</span></div>
            <div class="prop-row"><span class="prop-label">Электроотрицательность по Полингу ${renderHintBtn("en")}</span><span class="prop-value">${el.en !== null ? String(el.en).replace(".", ",") : "нет данных"}</span></div>
            <div class="prop-row"><span class="prop-label">Плотность ${renderHintBtn("density")}</span><span class="prop-value">${el.density ? escapeHtml(el.density) + " г/см³" : "нет данных"}</span></div>
            <div class="prop-row"><span class="prop-label">Содержание в земной коре ${renderHintBtn("crust")}</span><span class="prop-value">${escapeHtml(el.crust || "—")}</span></div>
            <div class="prop-row"><span class="prop-label">Радиоактивность</span><span class="prop-value">${el.radioactive ? "Радиоактивен" : "Стабильный"}</span></div>
            <div class="prop-row"><span class="prop-label">Температура плавления ${renderHintBtn("mp")}</span><span class="prop-value">${escapeHtml(formatTemp(el.mp, state.tempUnit))}</span></div>
            <div class="prop-row"><span class="prop-label">${el.sublimes ? "Температура возгонки" : "Температура кипения"} ${renderHintBtn("bp")}</span><span class="prop-value">${escapeHtml(formatTemp(el.bp, state.tempUnit))}</span></div>
          </section>
        </div>

        <section class="detail-section">
          <h3>История открытия</h3>
          <div class="detail-discovery">
            <div class="prop-row"><span class="prop-label">Год открытия ${renderHintBtn("discoveryYear")}</span><span class="prop-value">${escapeHtml(el.discoveryYearText)}</span></div>
            <div class="prop-row"><span class="prop-label">Первооткрыватель ${renderHintBtn("discoverer")}</span><span class="prop-value">${escapeHtml(el.discoverer)}</span></div>
          </div>
          <p class="detail-lead"><strong>Происхождение названия.</strong> ${escapeHtml(el.etymology)}</p>
        </section>

        <section class="detail-section">
          <h3>Химические свойства</h3>
          <p class="detail-lead">${escapeHtml(el.chemicalNotes)}</p>
          ${el.stableOxidation.length ? `<p class="detail-note">Характерные степени окисления в соединениях: <strong>${el.stableOxidation.map(formatOxNum).join(", ")}</strong>.</p>` : ""}
        </section>

        ${configurationSelector(el)}

        <section class="detail-section detail-uses">
          <h3>Применение</h3>
          <p class="detail-lead">${escapeHtml(el.applications)}</p>
        </section>

        <section class="detail-section">
          <h3>Основные изотопы</h3>
          <table class="isotopes-table">
            <thead>
              <tr>
                <th>Нуклид</th>
                <th>Распространённость</th>
                <th>Период полураспада</th>
                <th>Статус</th>
                <th>Тип распада</th>
              </tr>
            </thead>
            <tbody>
              ${el.isotopes.map((iso) => `
                <tr>
                  <td><strong><sup>${iso.mass}</sup>${escapeHtml(el.symbol)}</strong></td>
                  <td data-label="Распространённость">${escapeHtml(iso.abundance)}</td>
                  <td data-label="Период полураспада">${escapeHtml(iso.halfLife)}</td>
                  <td data-label="Статус"><span class="iso-badge ${iso.stable ? "stable" : "unstable"}">${iso.stable ? "Стабильный" : "Радиоактивный"}</span></td>
                  <td data-label="Тип распада">${escapeHtml(iso.decay)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </section>
      `;

    dom.elementDetailOverlay.innerHTML = `
      <aside class="detail-sidebar">
        <button type="button" class="detail-back-bar" id="detailBackToTableBtn">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="15 18 9 12 15 6"/></svg>
          <span>К таблице элементов</span>
        </button>

        <div class="detail-element-card">
          <div class="detail-mini-badge fam-${getFamilyId(el)}">
            <strong>${escapeHtml(el.symbol)}</strong>
            <span>${el.z}</span>
          </div>
          <div style="min-width:0">
            <div class="detail-el-name">${escapeHtml(el.ruName)}</div>
            <div class="detail-el-sub">${escapeHtml(el.enName)} · ${escapeHtml(el.mass)}</div>
          </div>
        </div>

        ${chainButton(el.z)}
        <nav class="detail-jumps" aria-label="На этой странице">
          <button type="button" data-jump="detail-top-bar">Свойства</button>
          <button type="button" data-jump="ec-section">Электронная конфигурация</button>
          <button type="button" data-jump="detail-uses">Применение и изотопы</button>
        </nav>

        <div class="detail-nav-footer">
          <button type="button" class="detail-prev-next" data-detail-goto="${prevZ}" title="${escapeHtml(prevEl.ruName)}">
            <span>‹</span>
            <span class="mini-tile fam-${getFamilyId(prevEl)}"><span>${escapeHtml(prevEl.symbol)}</span><small>${prevEl.z}</small></span>
          </button>
          <button type="button" class="detail-prev-next" data-detail-goto="${nextZ}" title="${escapeHtml(nextEl.ruName)}">
            <span class="mini-tile fam-${getFamilyId(nextEl)}"><span>${escapeHtml(nextEl.symbol)}</span><small>${nextEl.z}</small></span>
            <span>›</span>
          </button>
        </div>
      </aside>

      <div class="detail-content">
        <div class="detail-content-inner">
          ${bodyHtml}
        </div>
      </div>
    `;
  }

  // ==================== МОДАЛЬНЫЕ ОКНА МЕНДЕЛЕЕВА И ВЕРСИИ ====================
  function openMendeleevModal() {
    state.mendeleevOpen = true;
    renderMendeleevModal();
    dom.mendeleevModalOverlay.hidden = false;
  }

  function closeMendeleevModal() {
    state.mendeleevOpen = false;
    dom.mendeleevModalOverlay.hidden = true;
  }

  function renderMendeleevModal() {
    const m = META.mendeleev;
    let tabBody = "";
    if (state.mendeleevTab === "bio") {
      tabBody = m.biography.map((p) => `<p class="mendeleev-bio-p">${escapeHtml(p)}</p>`).join("");
    } else if (state.mendeleevTab === "facts") {
      tabBody = `<div class="facts-grid">${m.facts.map((f) => `<div class="fact-card"><h4>${escapeHtml(f.title)}</h4><p>${escapeHtml(f.text)}</p></div>`).join("")}</div>`;
    } else {
      tabBody = m.achievements.map((a) => `
        <div class="achievement-item">
          <div class="achievement-year">${escapeHtml(a.year)}</div>
          <div>
            <strong class="achievement-title">${escapeHtml(a.title)}</strong>
            <p class="achievement-text">${escapeHtml(a.text)}</p>
          </div>
        </div>
      `).join("");
    }

    dom.mendeleevModal.innerHTML = `
      <div class="mendeleev-hero">
        <div class="mendeleev-portrait" aria-hidden="true">ДИМ</div>
        <div style="flex:1">
          <h3 id="mendeleevModalTitle" style="margin:0 0 4px;font-size:20px">${escapeHtml(m.title)}</h3>
          <div class="mendeleev-sub">${escapeHtml(m.subtitle)}</div>
        </div>
        <button type="button" class="icon-circle-btn" id="mendeleevCloseBtn" aria-label="Закрыть">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>

      <div class="modal-tabs">
        <button type="button" class="modal-tab-btn ${state.mendeleevTab === "bio" ? "active" : ""}" data-mendeleev-tab="bio">Биография</button>
        <button type="button" class="modal-tab-btn ${state.mendeleevTab === "facts" ? "active" : ""}" data-mendeleev-tab="facts">Интересные факты</button>
        <button type="button" class="modal-tab-btn ${state.mendeleevTab === "achievements" ? "active" : ""}" data-mendeleev-tab="achievements">Достижения</button>
      </div>

      <div>${tabBody}</div>
    `;
  }

  // ==================== ПОДСКАЗКИ "?" ====================
  function showTooltip(targetBtn) {
    const key = targetBtn.dataset.tooltipKey;
    const text = META.tooltips && META.tooltips[key];
    if (!text) return;
    dom.tooltipPopover.textContent = text;
    dom.tooltipPopover.hidden = false;

    const rect = targetBtn.getBoundingClientRect();
    const popRect = dom.tooltipPopover.getBoundingClientRect();
    let left = rect.left + rect.width / 2 - popRect.width / 2;
    let top = rect.top - popRect.height - 8;

    if (left < 12) left = 12;
    if (left + popRect.width > window.innerWidth - 12) {
      left = window.innerWidth - popRect.width - 12;
    }
    if (top < 12) {
      top = rect.bottom + 8;
    }

    dom.tooltipPopover.style.left = `${left}px`;
    dom.tooltipPopover.style.top = `${top}px`;
  }

  function hideTooltip() {
    dom.tooltipPopover.hidden = true;
  }

  // ==================== ОБРАБОТЧИКИ ВЕРТИКАЛЬНЫХ СЛАЙДЕРОВ ====================
  let activeDrag = null;
  let stepGlideTimer = null;

  function formatStateShort(s) {
    if (s === "solid") return "тв.";
    if (s === "liquid") return "ж.";
    if (s === "gas") return "газ";
    return "?";
  }

  function formatYearShort(y) {
    return y < 0 ? `${-y} г. до н. э.` : `${y} г.`;
  }

  const SCALE_DURATION_MS = 60000;

  function animationHint(type) {
    if (state.animMode === "time") return "Вся шкала за " + (SCALE_DURATION_MS / 1000 / state.animSpeed) + " с";
    return type === "year" ? "По датам открытия" : "По изменениям состояния";
  }

  function animationControls(type) {
    const playing = state.animPlaying && state.animType === type;
    const timed = state.animMode === "time";
    const text = escapeHtml(state.animLastText || animationHint(type));
    return `
          <div class="anim-modes" role="group" aria-label="Режим анимации">
            <button type="button" data-anim-mode="events" aria-pressed="${!timed}">По элементам</button>
            <button type="button" data-anim-mode="time" aria-pressed="${timed}">По времени</button>
          </div>
          <div class="anim-controls-row">
            <button type="button" class="anim-play-btn ${playing ? "is-playing" : ""}" id="animPlayBtn" data-anim-toggle="${type}">
              <span class="anim-play-icon">${playing ? "❚❚" : "▶"}</span>
              <span>${playing ? "Пауза" : "Анимация"}</span>
            </button>
            <button type="button" class="anim-icon-btn" data-anim-step="${type}" title="Следующее событие" ${timed ? "hidden" : ""}>+1</button>
            <button type="button" class="anim-speed-btn ${state.animSpeed > 1 ? "is-fast" : ""}" id="animSpeedBtn" data-anim-speed title="Скорость анимации · 1×, 2×, 4×">${state.animSpeed}×</button>
            <button type="button" class="anim-icon-btn" data-anim-restart="${type}" title="Запустить с начала шкалы" aria-label="Запустить с начала шкалы">↺</button>
          </div>
          <div class="anim-event-badge ${state.animLastText ? "is-active" : ""}" id="animEventBadge" aria-live="polite" title="${text}">${text}</div>`;
  }

  function syncAnimControlsUI() {
    const playBtn = document.getElementById("animPlayBtn");
    const speedBtn = document.getElementById("animSpeedBtn");
    const badge = document.getElementById("animEventBadge");
    const tempTrack = document.getElementById("tempSliderTrack");
    const yearTrack = document.getElementById("yearSliderTrack");

    if (playBtn) {
      const btnType = playBtn.dataset.animToggle;
      const isPlayingHere = state.animPlaying && state.animType === btnType;
      playBtn.classList.toggle("is-playing", isPlayingHere);
      const iconEl = playBtn.querySelector(".anim-play-icon");
      const textEl = playBtn.querySelector("span:last-child");
      if (iconEl) iconEl.textContent = isPlayingHere ? "❚❚" : "▶";
      if (textEl) textEl.textContent = isPlayingHere ? "Пауза" : "Анимация";
    }

    if (speedBtn) {
      speedBtn.textContent = `${state.animSpeed}×`;
      speedBtn.classList.toggle("is-fast", state.animSpeed > 1);
    }

    if (badge) {
      const txt = state.animLastText || animationHint(playBtn.dataset.animToggle);
      badge.textContent = txt;
      badge.title = txt;
      badge.classList.toggle("is-active", Boolean(state.animLastText));
    }

    dom.sidebarBody.classList.toggle("time-playing", state.animPlaying && state.animMode === "time");
    if (tempTrack) {
      const on = state.animPlaying && state.animType === "temp";
      tempTrack.classList.toggle("is-animating", on);
      tempTrack.classList.toggle("is-animating-fast", on && state.animSpeed > 1);
    }
    if (yearTrack) {
      const on = state.animPlaying && state.animType === "year";
      yearTrack.classList.toggle("is-animating", on);
      yearTrack.classList.toggle("is-animating-fast", on && state.animSpeed > 1);
    }
  }

  function cancelPlayback() {
    if (state.animFrame !== null) {
      cancelAnimationFrame(state.animFrame);
      state.animFrame = null;
    }
    if (state.animTimerId) {
      clearTimeout(state.animTimerId);
      state.animTimerId = null;
    }
    if (stepGlideTimer) {
      clearTimeout(stepGlideTimer);
      stepGlideTimer = null;
    }
  }

  function stopSliderAnimation(opts = {}) {
    cancelPlayback();
    const hadAnimState = state.animPlaying || state.animType !== null || state.animSpotlightZ !== null || (opts.clearText && state.animLastText);
    state.animPlaying = false;
    state.animType = null;
    state.animSpotlightZ = null;
    if (opts.clearText) state.animLastText = "";
    if (hadAnimState) {
      syncAnimControlsUI();
      updateCalloutOnly();
    }
  }

  function stepSliderOnce(type, opts = {}) {
    if (type === "year") {
      const next = DISCOVERY_EVENTS.find((ev) => ev.year > state.discoveryYear);
      if (!next) {
        if (opts.wrapIfAtEnd) {
          state.animSpotlightZ = null;
          state.animLastText = "Старт: до н.э. (0 эл.)";
          setDiscoveryYear(-6000, { fromAnim: true });
          return true;
        }
        return false;
      }
      const first = next.elements[0];
      if (next.elements.length === 1) {
        state.animLastText = `${formatYearShort(next.year)} · +${first.symbol} (${first.ruName})`;
      } else {
        const syms = next.elements.slice(0, 4).map((e) => e.symbol).join(", ");
        const tail = next.elements.length > 4 ? ` (+${next.elements.length - 4})` : "";
        state.animLastText = `${formatYearShort(next.year)} · +${syms}${tail}`;
      }
      state.animSpotlightZ = first.z;
      setDiscoveryYear(next.year, {
        fromAnim: true,
        changedZSet: new Set(next.elements.map((e) => e.z))
      });
      return true;
    }

    if (type === "temp") {
      const next = TEMP_EVENTS.find((ev) => ev.temp > state.temperatureC);
      if (!next) {
        if (opts.wrapIfAtEnd) {
          state.animSpotlightZ = null;
          state.animLastText = "Старт: −273 °C (твёрдые)";
          setTemperature(-273, { fromAnim: true });
          return true;
        }
        return false;
      }
      const firstChange = next.changes[0];
      const extra = next.changes.length > 1 ? ` (+${next.changes.length - 1})` : "";
      state.animLastText = `${next.temp} °C · ${firstChange.el.symbol}: ${formatStateShort(firstChange.from)} → ${formatStateShort(firstChange.to)}${extra}`;
      state.animSpotlightZ = firstChange.el.z;
      setTemperature(next.temp, {
        fromAnim: true,
        changedZSet: new Set(next.changes.map((c) => c.el.z))
      });
      return true;
    }
    return false;
  }

  // Move at constant speed along the existing scale, including its non-linear year intervals.
  function playByTime(type) {
    const year = type === "year";
    const range = document.getElementById(type + "Range");
    const thumb = document.getElementById(type + "SliderThumb");
    let pct = year ? 100 - range.valueAsNumber : tempToPct(state.temperatureC);
    let previous = performance.now();
    let lastUpdate = 0;
    function frame(now) {
      pct = Math.max(0, pct - Math.max(0, now - previous) * state.animSpeed * 100 / SCALE_DURATION_MS);
      previous = now;
      const temperature = 6000 - pct / 100 * (6000 + 273);
      // Keep motion smooth without recalculating all 118 cells on every frame.
      if (now - lastUpdate >= 50 || pct === 0) {
        const value = year ? pctToYear(pct) : Math.round(temperature);
        if (value !== (year ? state.discoveryYear : state.temperatureC)) {
          (year ? setDiscoveryYear : setTemperature)(value, { fromAnim: true, timed: true });
        }
        lastUpdate = now;
      }
      thumb.style.top = pct + "%";
      range.value = year ? 100 - pct : temperature;
      if (pct === 0) {
        state.animLastText = "Шкала пройдена";
        stopSliderAnimation();
      } else {
        state.animFrame = requestAnimationFrame(frame);
      }
    }
    state.animFrame = requestAnimationFrame(frame);
  }

  function startSliderAnimation(type, opts = {}) {
    cancelPlayback();
    state.animPlaying = true;
    state.animType = type;

    const timed = state.animMode === "time";
    const lastYear = timed ? 2026 : DISCOVERY_EVENTS.length ? DISCOVERY_EVENTS[DISCOVERY_EVENTS.length - 1].year : 2010;
    const lastTemp = timed ? 6000 : TEMP_EVENTS.length ? TEMP_EVENTS[TEMP_EVENTS.length - 1].temp : 5930;

    if (type === "year" && (opts.fromStart || state.discoveryYear >= lastYear)) {
      state.animSpotlightZ = null;
      state.animLastText = "Старт: до н.э. (0 эл.)";
      setDiscoveryYear(-6000, { fromAnim: true });
    } else if (type === "temp" && (opts.fromStart || state.temperatureC >= lastTemp)) {
      state.animSpotlightZ = null;
      state.animLastText = "Старт: −273 °C (твёрдые)";
      setTemperature(-273, { fromAnim: true });
    }

    if (timed) {
      state.animLastText = "";
      state.animSpotlightZ = null;
      syncAnimControlsUI();
      playByTime(type);
      return;
    }
    syncAnimControlsUI();

    const scheduleTick = () => {
      if (!state.animPlaying || state.animType !== type) return;
      const delay = (type === "year" ? 520 : 420) / state.animSpeed;
      state.animTimerId = setTimeout(() => {
        if (!state.animPlaying || state.animType !== type) return;
        const moved = stepSliderOnce(type);
        if (!moved) {
          state.animLastText = "Готово · достигнут верх шкалы";
          stopSliderAnimation();
          return;
        }
        scheduleTick();
      }, delay);
    };

    scheduleTick();
  }

  function applySliderClientY(type, clientY, trackEl) {
    const rect = trackEl.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    if (type === "temp") {
      const val = Math.round(6000 - ratio * (6000 - (-273)));
      setTemperature(val);
    } else if (type === "year") {
      setDiscoveryYear(pctToYear(ratio * 100));
    }
  }

  function setTemperature(val, opts = {}) {
    if (!opts.fromAnim && (state.animPlaying || state.animSpotlightZ !== null || state.animLastText)) {
      stopSliderAnimation({ clearText: true });
    }
    const clamped = Math.max(-273, Math.min(6000, Math.round(Number(val) || 0)));
    state.temperatureC = clamped;
    const range = document.getElementById("tempRange");
    if (range) range.value = clamped;
    const input = document.getElementById("tempNumericInput");
    const thumb = document.getElementById("tempSliderThumb");
    if (input && document.activeElement !== input) input.value = clamped;
    if (thumb) {
      thumb.style.top = tempToPct(clamped).toFixed(2) + "%";
    }
    const summary = dom.sidebarBody.querySelector(".range-summary-pill");
    if (summary) {
      const counts = { solid: 0, liquid: 0, gas: 0 };
      ELEMENTS.forEach((e) => {
        const s = getElementStateAtTemp(e, clamped);
        if (counts[s] !== undefined) counts[s]++;
      });
      summary.innerHTML = `Тв.: <strong>${counts.solid}</strong> · Ж.: <strong>${counts.liquid}</strong> · Г.: <strong>${counts.gas}</strong>`;
    }
    dom.sidebarBody.querySelectorAll("[data-temp-preset]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.tempPreset) === clamped);
    });
    updateCellsVisualState(opts.changedZSet);
    if (opts.fromAnim && !opts.timed) syncAnimControlsUI();
  }

  function setDiscoveryYear(val, opts = {}) {
    if (!opts.fromAnim && (state.animPlaying || state.animSpotlightZ !== null || state.animLastText)) {
      stopSliderAnimation({ clearText: true });
    }
    const clamped = Math.max(-6000, Math.min(2026, Math.round(Number(val) || 0)));
    state.discoveryYear = clamped;
    const range = document.getElementById("yearRange");
    if (range) {
      if (!opts.fromRange) range.value = 100 - yearToPct(clamped);
      range.setAttribute("aria-valuetext", String(clamped));
    }
    const input = document.getElementById("yearNumericInput");
    const thumb = document.getElementById("yearSliderThumb");
    if (input && document.activeElement !== input) input.value = clamped;
    if (thumb) {
      thumb.style.top = yearToPct(clamped).toFixed(2) + "%";
    }
    const summary = dom.sidebarBody.querySelector(".range-summary-pill");
    if (summary) {
      const opened = ELEMENTS.filter((e) => e.discoveryYear <= clamped).length;
      summary.innerHTML = `Открыто элементов: <strong>${opened}</strong> из 118`;
    }
    dom.sidebarBody.querySelectorAll("[data-year-preset]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.yearPreset) === clamped);
    });
    updateCellsVisualState(opts.changedZSet);
    if (opts.fromAnim && !opts.timed) syncAnimControlsUI();
  }

  // ==================== ПРИВЯЗКА СОБЫТИЙ ====================
  function bindEvents() {
    initBook();
    // Открытие/закрытие сайдбара
    dom.simulationButtons.forEach(btn => {
      btn.addEventListener("click", () => {
        if (state.sidebarOpen && state.activeSection === btn.dataset.simulation) closeSidebar();
        else openSidebarSection(btn.dataset.simulation);
      });
    });
    if (dom.sidebarToggleBtn) {
      dom.sidebarToggleBtn.addEventListener("click", () => {
        if (state.sidebarOpen) closeSidebar();
        else openSidebarSection(state.activeSection);
      });
    }
    dom.sidebarCloseBtn.addEventListener("click", closeSidebar);
    dom.sidebarBackdrop.addEventListener("click", closeSidebar);
    dom.sidebarBackBtn.addEventListener("click", () => {
      stopSliderAnimation({ clearText: true });
      state.activeSection = "menu";
      renderSidebar();
    });

    // События внутри сайдбара
    dom.sidebarBody.addEventListener("click", (e) => {
      const navBtn = e.target.closest("[data-nav]");
      if (navBtn) {
        openSidebarSection(navBtn.dataset.nav);
        return;
      }
      const listBtn = e.target.closest("[data-open-modal-z]");
      if (listBtn) {
        openElementModal(Number(listBtn.dataset.openModalZ));
        return;
      }
      if (e.target.id === "searchClearBtn") {
        state.searchQuery = "";
        renderSidebar();
        return;
      }
      const accBtn = e.target.closest("[data-toggle-accordion]");
      if (accBtn) {
        const gid = accBtn.dataset.toggleAccordion;
        if (state.openAccordions.has(gid)) state.openAccordions.delete(gid);
        else state.openAccordions.add(gid);
        accBtn.closest(".accordion-group").classList.toggle("open");
        return;
      }
      const tempStepBtn = e.target.closest("[data-temp-step]");
      if (tempStepBtn) {
        setTemperature(state.temperatureC + Number(tempStepBtn.dataset.tempStep));
        return;
      }
      const tempPresetBtn = e.target.closest("[data-temp-preset]");
      if (tempPresetBtn) {
        setTemperature(Number(tempPresetBtn.dataset.tempPreset));
        return;
      }
      const yearDirBtn = e.target.closest("[data-year-dir]");
      if (yearDirBtn) {
        const dir = Number(yearDirBtn.dataset.yearDir);
        const cur = state.discoveryYear;
        const step = (cur > 1600 || (cur === 1600 && dir > 0)) ? 10 : (cur > 0 || (cur === 0 && dir > 0)) ? 100 : 500;
        setDiscoveryYear(cur + dir * step);
        return;
      }
      const yearPresetBtn = e.target.closest("[data-year-preset]");
      if (yearPresetBtn) {
        setDiscoveryYear(Number(yearPresetBtn.dataset.yearPreset));
        return;
      }
      const modeButton = e.target.closest("[data-anim-mode]");
      if (modeButton) {
        const mode = modeButton.dataset.animMode;
        if (state.animMode === mode) return;
        const running = state.animType;
        stopSliderAnimation({ clearText: true });
        state.animMode = mode;
        dom.sidebarBody.querySelectorAll("[data-anim-mode]").forEach(btn => {
          btn.setAttribute("aria-pressed", String(btn.dataset.animMode === mode));
        });
        dom.sidebarBody.querySelector("[data-anim-step]").hidden = mode === "time";
        syncAnimControlsUI();
        if (running) startSliderAnimation(running);
        return;
      }
      const animToggleBtn = e.target.closest("[data-anim-toggle]");
      if (animToggleBtn) {
        const type = animToggleBtn.dataset.animToggle;
        if (state.animPlaying && state.animType === type) stopSliderAnimation();
        else startSliderAnimation(type);
        return;
      }
      const animStepBtn = e.target.closest("[data-anim-step]");
      if (animStepBtn) {
        const type = animStepBtn.dataset.animStep;
        if (state.animPlaying) stopSliderAnimation();
        const trackEl = document.getElementById(type === "temp" ? "tempSliderTrack" : "yearSliderTrack");
        if (trackEl) {
          trackEl.classList.add("is-animating");
          if (stepGlideTimer) clearTimeout(stepGlideTimer);
          stepGlideTimer = setTimeout(() => {
            if (!state.animPlaying) trackEl.classList.remove("is-animating");
            stepGlideTimer = null;
          }, 420);
        }
        stepSliderOnce(type, { wrapIfAtEnd: true });
        syncAnimControlsUI();
        return;
      }
      const animSpeedBtn = e.target.closest("[data-anim-speed]");
      if (animSpeedBtn) {
        state.animSpeed = state.animSpeed === 4 ? 1 : state.animSpeed * 2;
        syncAnimControlsUI();
        return;
      }
      const animRestartBtn = e.target.closest("[data-anim-restart]");
      if (animRestartBtn) {
        startSliderAnimation(animRestartBtn.dataset.animRestart, { fromStart: true });
        return;
      }
      const actionBtn = e.target.closest("[data-action]");
      if (actionBtn) {
        const act = actionBtn.dataset.action;
        if (act === "reset-all") resetAllFilters();
        else if (act === "reset-class") {
          state.selectedClassifications = new Set(["all"]);
          renderSidebar();
          updateCellsVisualState();
        } else if (act === "clear-extra") {
          state.selectedExtraClassification = null;
          renderSidebar();
          updateCellsVisualState();
        }
      }
    });

    dom.sidebarBody.addEventListener("input", (e) => {
      if (e.target.id === "elementSearchInput") {
        state.searchQuery = e.target.value;
        renderSidebarElementsList();
        const wrap = e.target.closest(".search-box-wrap");
        const existing = wrap.querySelector("#searchClearBtn");
        if (state.searchQuery && !existing) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "search-clear-btn";
          btn.id = "searchClearBtn";
          btn.setAttribute("aria-label", "Очистить");
          btn.textContent = "×";
          wrap.appendChild(btn);
        } else if (!state.searchQuery && existing) {
          existing.remove();
        }
      } else if (e.target.id === "tempRange") {
        setTemperature(e.target.valueAsNumber);
      } else if (e.target.id === "yearRange") {
        setDiscoveryYear(pctToYear(100 - e.target.valueAsNumber), { fromRange: true });
      } else if (e.target.id === "tempNumericInput") {
        const val = Number(e.target.value);
        if (!Number.isNaN(val)) setTemperature(val);
      } else if (e.target.id === "yearNumericInput") {
        const val = Number(e.target.value);
        if (!Number.isNaN(val)) setDiscoveryYear(val);
      }
    });

    dom.sidebarBody.addEventListener("change", (e) => {
      if (e.target.matches("[data-class-id]")) {
        const cid = e.target.dataset.classId;
        if (cid === "all") {
          state.selectedClassifications = new Set(["all"]);
        } else {
          state.selectedClassifications.delete("all");
          if (e.target.checked) state.selectedClassifications.add(cid);
          else state.selectedClassifications.delete(cid);
          if (state.selectedClassifications.size === 0) {
            state.selectedClassifications.add("all");
          }
        }
        renderSidebar();
        updateCellsVisualState();
      } else if (e.target.matches("[data-extra-id]")) {
        state.selectedExtraClassification = e.target.dataset.extraId;
        state.colorMode = "block";
        renderSidebar();
        updateCellsVisualState();
      }
    });

    // Вертикальные слайдеры (мышь и тач)
    dom.sidebarBody.addEventListener("pointerdown", (e) => {
      const track = e.target.closest("[data-slider]");
      if (!track) return;
      e.preventDefault();
      activeDrag = { type: track.dataset.slider, track };
      track.setPointerCapture(e.pointerId);
      applySliderClientY(activeDrag.type, e.clientY, track);
    });
    window.addEventListener("pointermove", (e) => {
      if (!activeDrag) return;
      applySliderClientY(activeDrag.type, e.clientY, activeDrag.track);
    });
    window.addEventListener("pointerup", () => {
      activeDrag = null;
    });

    // Случайный элемент
    if (dom.randomElementBtn) {
      dom.randomElementBtn.addEventListener("click", () => {
        const randZ = Math.floor(Math.random() * ELEMENTS.length) + 1;
        openElementModal(randZ);
      });
    }

    // Переключатели темы (Тёмная / Светлая / Системная) и названий элементов
    document.addEventListener("click", (e) => {
      const themeBtn = e.target.closest("[data-theme-pref]");
      if (themeBtn) {
        applyTheme(themeBtn.dataset.themePref);
        return;
      }
      const nameModeBtn = e.target.closest('[data-name-mode="ru-only"]');
      if (nameModeBtn) {
        state.showEn = false;
        state.showLat = false;
        saveNamePrefs();
        syncNameControls();
        renderGrid();
        return;
      }
      const nameToggleBtn = e.target.closest("[data-name-toggle]");
      if (nameToggleBtn) {
        const which = nameToggleBtn.dataset.nameToggle;
        if (which === "en") state.showEn = !state.showEn;
        else if (which === "lat") state.showLat = !state.showLat;
        saveNamePrefs();
        syncNameControls();
        renderGrid();
      }
    });
    if (dom.settingShowEnToggle) {
      dom.settingShowEnToggle.addEventListener("change", () => {
        state.showEn = dom.settingShowEnToggle.checked;
        saveNamePrefs();
        syncNameControls();
        renderGrid();
      });
    }
    if (dom.settingShowLatToggle) {
      dom.settingShowLatToggle.addEventListener("change", () => {
        state.showLat = dom.settingShowLatToggle.checked;
        saveNamePrefs();
        syncNameControls();
        renderGrid();
      });
    }
    if (window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const onOsThemeChange = () => {
        if (state.themePreference === "system") applyTheme("system");
      };
      if (mq.addEventListener) mq.addEventListener("change", onOsThemeChange);
      else if (mq.addListener) mq.addListener(onOsThemeChange);
    }

    // Легенда над таблицей
    dom.legendBar.addEventListener("click", (e) => {
      const blockBtn = e.target.closest("[data-block-filter]");
      if (blockBtn) {
        const b = blockBtn.dataset.blockFilter;
        if (b === "all") {
          state.blockFilter = null;
        } else {
          state.blockFilter = state.blockFilter === b ? null : b;
        }
        updateCellsVisualState();
        return;
      }
      const stateBtn = e.target.closest("[data-state-filter]");
      if (stateBtn) {
        const s = stateBtn.dataset.stateFilter;
        state.stateLegendFilter = state.stateLegendFilter === s ? null : s;
        updateCellsVisualState();
        return;
      }
      if (e.target.closest("[data-family-clear]")) {
        state.familyFilter = null;
        updateCellsVisualState();
      }
    });

    // Сетка таблицы: клики, наведение, переключение групп, фильтр 10 семейств
    dom.periodicGrid.addEventListener("click", (e) => {
      if (e.target.closest("#groupModeBtn")) {
        state.groupMode = state.groupMode === "1-18" ? "I-VIII" : "1-18";
        renderGrid();
        return;
      }
      const famBtn = e.target.closest("[data-family-filter]");
      if (famBtn) {
        const fid = famBtn.dataset.familyFilter;
        state.familyFilter = state.familyFilter === fid ? null : fid;
        updateCellsVisualState();
        return;
      }
      if (e.target.closest('[data-action="clear-extra"]')) {
        state.selectedExtraClassification = null;
        if (state.sidebarOpen && state.activeSection === "extra-classification") renderSidebar();
        updateCellsVisualState();
        return;
      }
      const cell = e.target.closest(".element-cell");
      if (cell) {
        openElementModal(Number(cell.dataset.z));
      }
    });

    dom.periodicGrid.addEventListener("mouseover", (e) => {
      const cell = e.target.closest(".element-cell");
      if (cell) {
        const z = Number(cell.dataset.z);
        if (state.hoveredZ !== z) {
          state.hoveredZ = z;
          updateCalloutOnly();
        }
      }
    });

    dom.periodicGrid.addEventListener("mouseleave", () => {
      if (state.hoveredZ !== null) {
        state.hoveredZ = null;
        updateCalloutOnly();
      }
    });

    // Ряд активности металлов: наведение подсвечивает элемент в таблице, клик открывает карточку
    if (dom.metalActivitySection) {
      dom.metalActivitySection.addEventListener("mouseover", (e) => {
        const btn = e.target.closest("[data-act-z]");
        if (!btn) return;
        dom.periodicGrid.querySelectorAll(".activity-linked").forEach((el) => el.classList.remove("activity-linked"));
        const cell = dom.periodicGrid.querySelector(`.element-cell[data-z="${btn.dataset.actZ}"]`);
        if (cell) cell.classList.add("activity-linked");
      });
      dom.metalActivitySection.addEventListener("mouseleave", () => {
        dom.periodicGrid.querySelectorAll(".activity-linked").forEach((el) => el.classList.remove("activity-linked"));
      });
      dom.metalActivitySection.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-act-z]");
        if (btn) openElementModal(Number(btn.dataset.actZ));
      });
    }

    // Таблица растворимости: перекрёстная подсветка и формула при наведении
    if (dom.solubilitySection) {
      const clearSolHighlight = () => {
        dom.solubilitySection.querySelectorAll(".sol-hl-row, .sol-hl-col, .sol-hl-active").forEach((el) => {
          el.classList.remove("sol-hl-row", "sol-hl-col", "sol-hl-active");
        });
        const readout = document.getElementById("solubilityReadout");
        if (readout) readout.textContent = "Наведите на ячейку, чтобы увидеть формулу";
      };

      dom.solubilitySection.addEventListener("mouseover", (e) => {
        const td = e.target.closest("td.sol-cell");
        if (!td) return;
        const r = Number(td.dataset.solRow);
        const c = Number(td.dataset.solCol);
        clearSolHighlight();
        td.classList.add("sol-hl-active");
        dom.solubilitySection.querySelectorAll(`[data-sol-row="${r}"]`).forEach((el) => el.classList.add("sol-hl-row"));
        dom.solubilitySection.querySelectorAll(`[data-sol-col="${c}"]`).forEach((el) => el.classList.add("sol-hl-col"));

        const tbl = META.solubilityTable;
        const cat = tbl.cations[c];
        const an = tbl.anions[r];
        const val = an.values[c];
        const readout = document.getElementById("solubilityReadout");
        if (readout && cat && an) {
          const formula = buildCompoundFormula(cat, an);
          readout.innerHTML = `<strong>${escapeHtml(formula)}</strong> — ${escapeHtml(solubilityStatusText(val))}`;
        }
      });

      dom.solubilitySection.addEventListener("mouseleave", clearSolHighlight);

      dom.solubilitySection.addEventListener("click", (e) => {
        const th = e.target.closest(".solubility-cation-th[data-cat-z]");
        if (th) openElementModal(Number(th.dataset.catZ));
      });
    }

    if (dom.enPotentialsSection) {
      let hoveredGridZ = null;

      const setGridRefHover = (z) => {
        if (hoveredGridZ !== null) {
          const prev = dom.periodicGrid && dom.periodicGrid.querySelector(`.element-cell[data-z="${hoveredGridZ}"]`);
          if (prev) prev.classList.remove("is-ref-hover");
          hoveredGridZ = null;
        }
        if (z !== null && dom.periodicGrid) {
          const next = dom.periodicGrid.querySelector(`.element-cell[data-z="${z}"]`);
          if (next) {
            next.classList.add("is-ref-hover");
            hoveredGridZ = z;
          }
        }
      };

      const clearEnHighlight = () => {
        dom.enPotentialsSection.querySelectorAll(".en-col-btn.is-active").forEach((el) => el.classList.remove("is-active"));
        const readout = document.getElementById("enReadout");
        if (readout) {
          readout.textContent = "Наведите на элемент шкалы Полинга";
          readout.classList.remove("is-active");
        }
      };

      const clearPotHighlight = () => {
        dom.enPotentialsSection.querySelectorAll(".pot-pair-cell.is-active, .pot-zone-card.is-active").forEach((el) => el.classList.remove("is-active"));
      };

      const activateEnBtn = (btn) => {
        clearEnHighlight();
        clearPotHighlight();
        btn.classList.add("is-active");
        const z = Number(btn.dataset.z);
        const idx = Number(btn.dataset.enIdx);
        const item = META.electronegativityRow && META.electronegativityRow[idx];
        const el = BY_Z.get(z);
        const readout = document.getElementById("enReadout");
        if (readout && item) {
          readout.textContent = `${item.symbol} (${el ? (el.ruName || el.nameRu || item.symbol) : item.symbol}) · χ = ${item.en}`;
          readout.classList.add("is-active");
        }
        setGridRefHover(z);
      };

      const activatePotIdx = (idx) => {
        clearEnHighlight();
        clearPotHighlight();
        dom.enPotentialsSection.querySelectorAll(`.pot-pair-cell[data-ep-idx="${idx}"]`).forEach((c) => c.classList.add("is-active"));
        const item = electrolysisPairs[idx];
        if (item) {
          const card = dom.enPotentialsSection.querySelector(`.pot-zone-card[data-ep-zone-card="${item.zone}"]`);
          if (card) card.classList.add("is-active");
          setGridRefHover(item.z);
        }
      };

      const activatePotZone = (zone) => {
        clearEnHighlight();
        clearPotHighlight();
        setGridRefHover(null);
        dom.enPotentialsSection.querySelectorAll(`.pot-pair-cell[data-ep-zone="${zone}"]`).forEach((c) => c.classList.add("is-active"));
        const card = dom.enPotentialsSection.querySelector(`.pot-zone-card[data-ep-zone-card="${zone}"]`);
        if (card) card.classList.add("is-active");
      };

      dom.enPotentialsSection.addEventListener("pointerover", (e) => {
        const enBtn = e.target.closest(".en-col-btn");
        if (enBtn) {
          activateEnBtn(enBtn);
          return;
        }
        const potCell = e.target.closest(".pot-pair-cell[data-ep-idx]");
        if (potCell) {
          activatePotIdx(Number(potCell.dataset.epIdx));
          return;
        }
        const zoneCard = e.target.closest(".pot-zone-card[data-ep-zone-card]");
        if (zoneCard) {
          activatePotZone(zoneCard.dataset.epZoneCard);
        }
      });

      dom.enPotentialsSection.addEventListener("focusin", (e) => {
        const enBtn = e.target.closest(".en-col-btn");
        if (enBtn) {
          activateEnBtn(enBtn);
          return;
        }
        const potCell = e.target.closest(".pot-pair-cell[data-ep-idx]");
        if (potCell) {
          activatePotIdx(Number(potCell.dataset.epIdx));
          return;
        }
        const zoneCard = e.target.closest(".pot-zone-card[data-ep-zone-card]");
        if (zoneCard) {
          activatePotZone(zoneCard.dataset.epZoneCard);
        }
      });

      dom.enPotentialsSection.addEventListener("pointerleave", () => {
        clearEnHighlight();
        clearPotHighlight();
        setGridRefHover(null);
      });

      dom.enPotentialsSection.addEventListener("focusout", (e) => {
        if (!e.relatedTarget || !dom.enPotentialsSection.contains(e.relatedTarget)) {
          clearEnHighlight();
          clearPotHighlight();
          setGridRefHover(null);
        }
      });

      dom.enPotentialsSection.addEventListener("click", (e) => {
        const btn = e.target.closest(".en-col-btn[data-z], .pot-pair-cell[data-z]");
        if (btn) openElementModal(Number(btn.dataset.z));
      });
    }

    // Настройки
    const toggleSettings = () => {
      dom.settingsPopover.hidden = !dom.settingsPopover.hidden;
    };
    dom.floatingGearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleSettings();
    });
    dom.sidebarGearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleSettings();
    });
    if (dom.settingHintsToggle) {
      dom.settingHintsToggle.addEventListener("change", () => {
        state.showHints = dom.settingHintsToggle.checked;
        if (!state.showHints) hideTooltip();
        if (state.modalZ) renderElementModal();
        if (state.detailZ) renderElementDetail();
      });
    }

    const printFiles = document.getElementById("printFiles");
    document.getElementById("openPrintFiles").addEventListener("click", () => printFiles.showModal());
    printFiles.addEventListener("click", (event) => {
      if (event.target !== printFiles) return;
      const rect = printFiles.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) printFiles.close();
    });
    printFiles.addEventListener("keydown", (event) => event.stopPropagation());

    const printTableBtn = document.getElementById("printTableBtn");
    let themeBeforePrint = null;
    window.addEventListener("beforeprint", () => {
      themeBeforePrint = document.documentElement.dataset.theme;
      document.documentElement.dataset.theme = "light";
    });
    window.addEventListener("afterprint", () => {
      if (themeBeforePrint) {
        document.documentElement.dataset.theme = themeBeforePrint;
        themeBeforePrint = null;
      }
    });
    if (printTableBtn) {
      printTableBtn.addEventListener("click", () => {
        closeElementModal();
        closeElementDetail();
        hideTooltip();
        window.print();
      });
    }

    document.addEventListener("click", (e) => {
      if (!dom.settingsPopover.hidden && !e.target.closest(".floating-settings-wrap") && !e.target.closest("#sidebarGearBtn")) {
        dom.settingsPopover.hidden = true;
      }
    });

    // Модальное окно быстрого просмотра элемента
    dom.elementModalOverlay.addEventListener("click", (e) => {
      if (e.target === dom.elementModalOverlay || e.target.closest("#modalCloseBtn")) {
        closeElementModal();
        return;
      }
      if (e.target.closest("#modalPrevBtn")) {
        const prev = adjacentElement(state.modalZ, -1);
        openElementModal(prev);
        return;
      }
      if (e.target.closest("#modalNextBtn")) {
        const next = adjacentElement(state.modalZ, 1);
        openElementModal(next);
        return;
      }
      const chargeBtn = e.target.closest("[data-charge]");
      if (chargeBtn) {
        openElementDetail(state.modalZ, Number(chargeBtn.dataset.charge), true);
        return;
      }
      if (e.target.closest("#modalDetailsBtn")) {
        openElementDetail(state.modalZ);
        return;
      }
      if (e.target.closest("#modalConfigToggleBtn")) {
        state.modalConfigExpanded = !state.modalConfigExpanded;
        renderElementModal();
        return;
      }
      const unitBtn = e.target.closest("[data-temp-unit]");
      if (unitBtn) {
        state.tempUnit = unitBtn.dataset.tempUnit;
        renderElementModal();
      }
    });

    // Полноэкранная страница элемента
    dom.elementDetailOverlay.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-orbital]")) {
        e.preventDefault();
        e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }
    });
    dom.elementDetailOverlay.addEventListener("click", (e) => {
      if (e.target.closest("#detailBackToTableBtn")) {
        closeElementDetail();
        return;
      }
      const jump = e.target.closest("[data-jump]");
      if (jump) {
        goToDetailSection(jump.dataset.jump);
        return;
      }
      const panel = dom.elementDetailOverlay;
      const chargeBtn = e.target.closest("[data-charge]");
      if (chargeBtn) {
        state.charge = Number(chargeBtn.dataset.charge);
        panel.querySelectorAll("[data-charge]").forEach(btn => btn.setAttribute("aria-pressed", String(btn === chargeBtn)));
        panel.querySelector(".ec-result").innerHTML = renderConfiguration(BY_Z.get(state.detailZ));
        return;
      }
      const gotoBtn = e.target.closest("[data-detail-goto]");
      if (gotoBtn) {
        openElementDetail(Number(gotoBtn.dataset.detailGoto));
        return;
      }
      const unitBtn = e.target.closest("[data-temp-unit]");
      if (unitBtn) {
        state.tempUnit = unitBtn.dataset.tempUnit;
        renderElementDetail();
        return;
      }
      const orbital = e.target.closest("[data-orbital]");
      if (orbital) {
        const ion = configurationFor(BY_Z.get(state.detailZ), state.charge);
        const level = orbitalLevels(ion).find(item => item.name === orbital.dataset.orbital);
        panel.querySelectorAll("[data-orbital]").forEach(btn => btn.setAttribute("aria-pressed", String(btn === orbital)));
        const inspector = panel.querySelector(".ec-inspector");
        inspector.innerHTML = orbitalInspector(level);
        if (window.innerWidth <= 780) {
          const bottom = inspector.getBoundingClientRect().bottom;
          if (bottom > window.innerHeight) panel.scrollBy(0, bottom - window.innerHeight + 10);
        }
        return;
      }
      const formula = e.target.closest("[data-formula]");
      if (formula) {
        state.fullFormula = formula.dataset.formula === "full";
        const atom = BY_Z.get(state.detailZ);
        const ion = configurationFor(atom, state.charge);
        panel.querySelector(".ec-formula strong").textContent = state.fullFormula ? ion.fullConfig : ion.shortConfig;
        const comparison = panel.querySelector(".ec-comparison b");
        if (comparison) comparison.textContent = state.fullFormula ? atom.fullConfig : atom.shortConfig;
        panel.querySelectorAll("[data-formula]").forEach(btn => {
          btn.classList.toggle("active", btn === formula);
          btn.setAttribute("aria-pressed", String(btn === formula));
        });
        return;
      }
      const levelBtn = e.target.closest("[data-help-level]");
      if (levelBtn) {
        state.orbitalHelpLevel = levelBtn.dataset.helpLevel;
        panel.querySelector(".orbital-help-card").outerHTML = renderOrbitalGuide();
        panel.querySelector('[data-help-level].active').focus({preventScroll: true});
      }
    });

    // Модальное окно Менделеева
    if (dom.openMendeleevBtn) {
      dom.openMendeleevBtn.addEventListener("click", openMendeleevModal);
    }
    dom.mendeleevModalOverlay.addEventListener("click", (e) => {
      if (e.target === dom.mendeleevModalOverlay || e.target.closest("#mendeleevCloseBtn")) {
        closeMendeleevModal();
        return;
      }
      const tabBtn = e.target.closest("[data-mendeleev-tab]");
      if (tabBtn) {
        state.mendeleevTab = tabBtn.dataset.mendeleevTab;
        renderMendeleevModal();
      }
    });

    // Подсказки "?" (наведение и фокус)
    document.addEventListener("mouseover", (e) => {
      const btn = e.target.closest(".hint-btn");
      if (btn) showTooltip(btn);
    });
    document.addEventListener("mouseout", (e) => {
      if (e.target.closest(".hint-btn")) hideTooltip();
    });
    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".hint-btn");
      if (btn) {
        e.stopPropagation();
        showTooltip(btn);
      } else if (!dom.tooltipPopover.hidden) {
        hideTooltip();
      }
    });

    // Клавиатурная навигация
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!dom.tooltipPopover.hidden) {
          hideTooltip();
        } else if (!dom.settingsPopover.hidden) {
          dom.settingsPopover.hidden = true;
        } else if (state.mendeleevOpen) {
          closeMendeleevModal();
        } else if (state.modalZ !== null) {
          closeElementModal();
        } else if (state.detailZ !== null) {
          closeElementDetail();
        } else if (state.sidebarOpen) {
          closeSidebar();
        } else if (!book.hidden) {
          setBookOpen(false);
        } else if (parent !== window) {
          parent.postMessage({ type: "aufstieg:collapse" }, location.origin);
        }
        return;
      }

      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const delta = e.key === "ArrowRight" ? 1 : -1;
        if (state.modalZ !== null) {
          const next = adjacentElement(state.modalZ, delta);
          openElementModal(next);
        } else if (state.detailZ !== null) {
          const next = adjacentElement(state.detailZ, delta);
          openElementDetail(next);
        }
      }
    });
  }

  // ==================== ИНИЦИАЛИЗАЦИЯ ====================
  function init() {
    applyTheme(state.themePreference);
    syncNameControls();
    renderLegend();
    renderGrid();
    renderMetalActivity();
    renderSolubilityTable();
    renderEnAndPotentials();
    renderSidebar();
    bindEvents();
  }

  init();
})();
