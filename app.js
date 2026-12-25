(() => {
  "use strict";

  const DATA = window.AAC_DATA;
  const LANG = DATA.language || "en-US";
  const STORAGE_KEY = "aac_phase1_settings_v1";

  // State
  let settings = loadSettings();
  let currentCategory = "home";
  let currentPage = 0;
  let sentence = [];
  let audioUnlocked = false;
  let lastTapMap = new Map();
  let pinBuffer = "";
  let holdTimer = null;
  let holdStart = 0;
  let holdRAF = null;
  let voices = [];

  // Elements
  const stripPlaceholder = document.getElementById("stripPlaceholder");
  const stripChips = document.getElementById("stripChips");
  const smartPreview = document.getElementById("smartPreview");
  const smartPreviewText = document.getElementById("smartPreviewText");
  const speakBtn = document.getElementById("speakBtn");
  const backspaceBtn = document.getElementById("backspaceBtn");
  const clearBtn = document.getElementById("clearBtn");
  const startersRow = document.getElementById("startersRow");
  const backHomeBtn = document.getElementById("backHomeBtn");
  const categoryTitle = document.getElementById("categoryTitle");
  const pageControls = document.getElementById("pageControls");
  const prevPageBtn = document.getElementById("prevPageBtn");
  const nextPageBtn = document.getElementById("nextPageBtn");
  const pageIndicator = document.getElementById("pageIndicator");
  const cardGrid = document.getElementById("cardGrid");
  const categoryNav = document.getElementById("categoryNav");

  // Modals
  const parentLockBtn = document.getElementById("parentLockBtn");
  const pinModal = document.getElementById("pinModal");
  const pinCloseBtn = document.getElementById("pinCloseBtn");
  const pinDots = document.querySelectorAll("#pinDots .pin-dot");
  const pinError = document.getElementById("pinError");
  const pinPad = document.getElementById("pinPad");
  const holdUnlockBtn = document.getElementById("holdUnlockBtn");
  const holdFill = document.getElementById("holdFill");
  const holdLabel = document.getElementById("holdLabel");

  const settingsModal = document.getElementById("settingsModal");
  const settingsCloseBtn = document.getElementById("settingsCloseBtn");
  const gridSizeToggle = document.getElementById("gridSizeToggle");
  const voiceSelect = document.getElementById("voiceSelect");
  const testVoiceBtn = document.getElementById("testVoiceBtn");
  const rateSlider = document.getElementById("rateSlider");
  const rateValue = document.getElementById("rateValue");
  const guardSlider = document.getElementById("guardSlider");
  const guardValue = document.getElementById("guardValue");
  const metaProfile = document.getElementById("metaProfile");
  const metaLang = document.getElementById("metaLang");
  const offlineStatus = document.getElementById("offlineStatus");

  // Settings persistence
  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      return { ...DATA.defaultSettings, ...(saved || {}) };
    } catch {
      return { ...DATA.defaultSettings };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors in preview
    }
  }

  // Helpers
  function textOf(obj) {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    return obj[LANG] || obj["en-US"] || Object.values(obj)[0] || "";
  }

  function getCardById(id) {
    return DATA.cards.find(c => c.id === id) || null;
  }

  function getCardsPerPage() {
    if (settings.gridSize === "2x2") return 4;
    if (settings.gridSize === "3x3") return 9;
    return 6;
  }

  // iPadOS Safari First-Tap Audio Unlock
  function unlockAudioOnce() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        const ctx = new AC();
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
      }
      if ("speechSynthesis" in window) {
        const primer = new SpeechSynthesisUtterance("");
        primer.volume = 0;
        window.speechSynthesis.speak(primer);
      }
    } catch {
      // Fail gracefully
    }
  }

  // Voice Selection (prefer warm/neutral English Apple voices)
  function populateVoices() {
    if (!("speechSynthesis" in window)) {
      voiceSelect.innerHTML = '<option value="">System voice unavailable</option>';
      return;
    }
    const all = window.speechSynthesis.getVoices() || [];
    const english = all.filter(v => /^en/i.test(v.lang));
    voices = english.length ? english : all;

    const preferredOrder = [
      "Samantha", "Ava", "Zoe", "Allison", "Karen", "Moira", "Daniel", "Nicky",
      "Google US English", "Microsoft Aria", "Microsoft Jenny"
    ];

    voices.sort((a, b) => {
      const ia = preferredOrder.findIndex(p => a.name.includes(p));
      const ib = preferredOrder.findIndex(p => b.name.includes(p));
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.name.localeCompare(b.name);
    });

    voiceSelect.innerHTML = "";
    const autoOpt = document.createElement("option");
    autoOpt.value = "";
    autoOpt.textContent = voices.length ? `Auto (${voices[0].name})` : "Auto (Default)";
    voiceSelect.appendChild(autoOpt);

    voices.forEach(v => {
      const opt = document.createElement("option");
      opt.value = v.name;
      opt.textContent = `${v.name} (${v.lang})`;
      if (v.name === settings.ttsVoiceName) opt.selected = true;
      voiceSelect.appendChild(opt);
    });
  }

  function speakText(text, cardEl) {
    unlockAudioOnce();
    if (!text || !("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = LANG;
    utter.rate = Number(settings.ttsRate) || 0.9;
    utter.pitch = 1.0;

    if (settings.ttsVoiceName) {
      const chosen = voices.find(v => v.name === settings.ttsVoiceName);
      if (chosen) utter.voice = chosen;
    } else if (voices.length) {
      utter.voice = voices[0];
    }

    if (cardEl) {
      document.querySelectorAll(".is-speaking").forEach(el => el.classList.remove("is-speaking"));
      cardEl.classList.add("is-speaking");
      utter.onend = () => cardEl.classList.remove("is-speaking");
      utter.onerror = () => cardEl.classList.remove("is-speaking");
    }

    window.speechSynthesis.speak(utter);
  }

  // Gentle Repeat-Tap Guard
  function isGuarded(id) {
    const guardMs = Number(settings.tapGuardMs) || 0;
    if (guardMs <= 0) return false;
    const now = performance.now();
    const last = lastTapMap.get(id) || 0;
    if (now - last < guardMs) return true;
    lastTapMap.set(id, now);
    return false;
  }

  // Smart English Grammar Helper
  function buildSmartSentence(items) {
    if (!items.length) return "";
    if (items.length === 1) {
      const single = items[0];
      return textOf(single.singleText || single.label);
    }

    const first = items[0];
    const second = items[1];
    const rest = items.slice(2).map(x => textOf(x.speakText || x.label));

    if (first.kind === "starter") {
      const key = first.starterKey;
      const word = textOf(second.speakText || second.label);
      const g = second.grammar;

      let phrase = "";
      if (key === "want" || key === "dont_want") {
        const prefix = key === "want" ? "I want" : "I don't want";
        if (g === "count") {
          phrase = `${prefix} ${second.article || "a"} ${word}`;
        } else if (g === "verb") {
          phrase = `${prefix} to ${word}`;
        } else if (g === "the_noun") {
          phrase = `${prefix} ${word}`;
        } else {
          phrase = `${prefix} ${word}`;
        }
      } else if (key === "need") {
        if (g === "count") {
          phrase = `I need ${second.article || "a"} ${word}`;
        } else if (g === "verb") {
          phrase = `I need to ${word}`;
        } else if (g === "the_noun") {
          phrase = `I need ${word}`;
        } else if (g === "adj") {
          phrase = `I am ${word}`;
        } else {
          phrase = `I need ${word}`;
        }
      } else if (key === "am") {
        if (g === "adj") {
          phrase = `I am ${word}`;
        } else if (g === "verb") {
          phrase = `I am going to ${word}`;
        } else {
          phrase = `I am ${word}`;
        }
      }

      if (rest.length) {
        phrase += " and " + rest.join(" ");
      }
      return phrase.trim() + ".";
    }

    // Fallback: join words cleanly
    const raw = items.map(x => textOf(x.speakText || x.label)).join(" ");
    return raw.charAt(0).toUpperCase() + raw.slice(1) + ".";
  }

  // Rendering
  function renderSentenceStrip() {
    stripChips.innerHTML = "";
    stripPlaceholder.hidden = sentence.length > 0;

    sentence.forEach(item => {
      const chip = document.createElement("span");
      chip.className = "strip-chip";
      chip.innerHTML = `<span class="chip-emoji" aria-hidden="true">${item.emoji}</span><span>${textOf(item.label)}</span>`;
      stripChips.appendChild(chip);
    });

    if (sentence.length >= 2) {
      smartPreviewText.textContent = buildSmartSentence(sentence);
      smartPreview.hidden = false;
    } else {
      smartPreview.hidden = true;
    }

    // Auto-scroll strip to newest chip
    const strip = document.getElementById("sentenceStrip");
    strip.scrollLeft = strip.scrollWidth;
  }

  function renderStarters() {
    startersRow.innerHTML = "";
    DATA.starters.forEach(st => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "starter-card";
      btn.innerHTML = `<span class="s-emoji" aria-hidden="true">${st.emoji}</span><span>${textOf(st.label)}</span>`;
      btn.addEventListener("click", () => handleCardTap(st, btn));
      startersRow.appendChild(btn);
    });
  }

  function renderCategoryNav() {
    categoryNav.innerHTML = "";
    DATA.categories
      .slice()
      .sort((a, b) => a.order - b.order)
      .forEach(cat => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cat-tab" + (cat.id === currentCategory ? " active" : "");
        btn.innerHTML = `<span class="tab-emoji" aria-hidden="true">${cat.emoji}</span><span>${textOf(cat.label)}</span>`;
        btn.addEventListener("click", () => {
          if (isGuarded("nav_" + cat.id)) return;
          currentCategory = cat.id;
          currentPage = 0;
          renderBoard();
          renderCategoryNav();
        });
        categoryNav.appendChild(btn);
      });
  }

  function getActiveCards() {
    if (currentCategory === "home") {
      return DATA.homeCardIds.map(getCardById).filter(Boolean);
    }
    return DATA.cards
      .filter(c => c.categoryId === currentCategory)
      .sort((a, b) => a.slot - b.slot);
  }

  function renderBoard() {
    const cat = DATA.categories.find(c => c.id === currentCategory);
    categoryTitle.textContent = currentCategory === "home" ? "Home / Favorites" : textOf(cat.label);
    backHomeBtn.hidden = currentCategory === "home";

    cardGrid.className = `card-grid grid-${settings.gridSize}`;
    cardGrid.innerHTML = "";

    const allCards = getActiveCards();
    const perPage = getCardsPerPage();
    const totalPages = Math.max(1, Math.ceil(allCards.length / perPage));
    if (currentPage >= totalPages) currentPage = totalPages - 1;

    pageControls.hidden = totalPages <= 1;
    pageIndicator.textContent = `${currentPage + 1} / ${totalPages}`;
    prevPageBtn.disabled = currentPage === 0;
    nextPageBtn.disabled = currentPage >= totalPages - 1;

    const slice = allCards.slice(currentPage * perPage, (currentPage + 1) * perPage);
    for (let i = 0; i < perPage; i++) {
      const card = slice[i];
      if (!card) {
        const empty = document.createElement("div");
        empty.className = "aac-slot-empty";
        empty.setAttribute("aria-hidden", "true");
        cardGrid.appendChild(empty);
        continue;
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `aac-card cat-${card.categoryId}`;
      btn.setAttribute("role", "gridcell");
      btn.innerHTML = `<span class="aac-emoji" aria-hidden="true">${card.emoji}</span><span class="aac-label">${textOf(card.label)}</span>`;
      btn.addEventListener("click", () => handleCardTap(card, btn));
      cardGrid.appendChild(btn);
    }
  }

  // Core Tap Handler: immediate speech + smart sentence building
  function handleCardTap(card, btnEl) {
    if (isGuarded(card.id)) return;

    btnEl.classList.add("is-pressed");
    setTimeout(() => btnEl.classList.remove("is-pressed"), 120);

    // Speak immediately on single tap
    const immediatePhrase = textOf(card.singleText || card.label);
    speakText(immediatePhrase, btnEl);

    // Append to sentence strip (cap at 6 items to keep strip clean)
    if (sentence.length >= 6) {
      sentence = [];
    }
    sentence.push(card);
    renderSentenceStrip();
  }

  // Strip Buttons
  speakBtn.addEventListener("click", () => {
    if (isGuarded("btn_speak")) return;
    const text = sentence.length ? buildSmartSentence(sentence) : "";
    if (text) speakText(text, speakBtn);
  });

  backspaceBtn.addEventListener("click", () => {
    if (isGuarded("btn_back")) return;
    sentence.pop();
    renderSentenceStrip();
  });

  clearBtn.addEventListener("click", () => {
    if (isGuarded("btn_clear")) return;
    sentence = [];
    renderSentenceStrip();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  });

  backHomeBtn.addEventListener("click", () => {
    currentCategory = "home";
    currentPage = 0;
    renderBoard();
    renderCategoryNav();
  });

  prevPageBtn.addEventListener("click", () => {
    if (currentPage > 0) {
      currentPage--;
      renderBoard();
    }
  });

  nextPageBtn.addEventListener("click", () => {
    const total = Math.ceil(getActiveCards().length / getCardsPerPage());
    if (currentPage < total - 1) {
      currentPage++;
      renderBoard();
    }
  });

  // Parent Lock (PIN or 3s Hold)
  function openPinModal() {
    pinBuffer = "";
    updatePinDots();
    pinError.hidden = true;
    pinModal.hidden = false;
  }

  function closePinModal() {
    pinModal.hidden = true;
    cancelHold();
  }

  function updatePinDots() {
    pinDots.forEach((dot, idx) => {
      dot.classList.toggle("filled", idx < pinBuffer.length);
    });
  }

  function openSettings() {
    pinModal.hidden = true;
    cancelHold();
    syncSettingsUI();
    settingsModal.hidden = false;
  }

  parentLockBtn.addEventListener("click", openPinModal);
  pinCloseBtn.addEventListener("click", closePinModal);
  settingsCloseBtn.addEventListener("click", () => {
    settingsModal.hidden = true;
  });

  pinPad.addEventListener("click", e => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const d = btn.dataset.digit;
    pinError.hidden = true;
    if (d === "clear") {
      pinBuffer = "";
    } else if (d === "back") {
      pinBuffer = pinBuffer.slice(0, -1);
    } else if (pinBuffer.length < 4) {
      pinBuffer += d;
    }
    updatePinDots();

    if (pinBuffer.length === 4) {
      if (pinBuffer === (settings.pinCode || "1234")) {
        openSettings();
      } else {
        pinError.hidden = false;
        pinBuffer = "";
        setTimeout(updatePinDots, 180);
      }
    }
  });

  function startHold(e) {
    e.preventDefault();
    cancelHold();
    holdStart = performance.now();
    holdLabel.textContent = "Keep holding…";

    function tick(now) {
      const pct = Math.min(100, ((now - holdStart) / 3000) * 100);
      holdFill.style.width = pct + "%";
      if (pct >= 100) {
        openSettings();
      } else {
        holdRAF = requestAnimationFrame(tick);
      }
    }
    holdRAF = requestAnimationFrame(tick);
  }

  function cancelHold() {
    if (holdTimer) clearTimeout(holdTimer);
    if (holdRAF) cancelAnimationFrame(holdRAF);
    holdTimer = null;
    holdRAF = null;
    holdFill.style.width = "0%";
    holdLabel.textContent = "Hold 3s to Unlock";
  }

  holdUnlockBtn.addEventListener("pointerdown", startHold);
  holdUnlockBtn.addEventListener("pointerup", cancelHold);
  holdUnlockBtn.addEventListener("pointerleave", cancelHold);
  holdUnlockBtn.addEventListener("pointercancel", cancelHold);

  // Settings Drawer Controls
  function syncSettingsUI() {
    gridSizeToggle.querySelectorAll("button").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.grid === settings.gridSize);
    });
    rateSlider.value = settings.ttsRate;
    rateValue.textContent = Number(settings.ttsRate).toFixed(2) + "×";
    guardSlider.value = (settings.tapGuardMs / 1000).toFixed(1);
    guardValue.textContent = (settings.tapGuardMs / 1000).toFixed(1) + "s";
    metaProfile.textContent = DATA.profileId;
    metaLang.textContent = LANG;
    populateVoices();
  }

  gridSizeToggle.addEventListener("click", e => {
    const btn = e.target.closest("button");
    if (!btn) return;
    settings.gridSize = btn.dataset.grid;
    currentPage = 0;
    saveSettings();
    syncSettingsUI();
    renderBoard();
  });

  voiceSelect.addEventListener("change", () => {
    settings.ttsVoiceName = voiceSelect.value;
    saveSettings();
  });

  testVoiceBtn.addEventListener("click", () => {
    speakText("I want a banana.", testVoiceBtn);
  });

  rateSlider.addEventListener("input", () => {
    settings.ttsRate = Number(rateSlider.value);
    rateValue.textContent = settings.ttsRate.toFixed(2) + "×";
    saveSettings();
  });

  guardSlider.addEventListener("input", () => {
    settings.tapGuardMs = Math.round(Number(guardSlider.value) * 1000);
    guardValue.textContent = (settings.tapGuardMs / 1000).toFixed(1) + "s";
    saveSettings();
  });

  // Register Service Worker for offline PWA support
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").then(() => {
        if (offlineStatus) offlineStatus.textContent = "Offline Ready (SW Active)";
      }).catch(() => {
        if (offlineStatus) offlineStatus.textContent = "Preview Mode (serve via HTTPS for SW)";
      });
    });
  }

  if ("speechSynthesis" in window) {
    populateVoices();
    window.speechSynthesis.onvoiceschanged = populateVoices;
  }

  // Initial render
  renderStarters();
  renderCategoryNav();
  renderBoard();
  renderSentenceStrip();
})();
