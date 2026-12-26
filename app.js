(() => {
  "use strict";

  const DATA = window.AAC_DATA;
  const DB = window.AAC_DB;
  const LANG = DATA.language || "en-US";

  // State
  let settings = { ...DATA.defaultSettings };
  let homeCardIds = [...DATA.homeCardIds];
  let mergedCards = [];        // starter cards with overrides + custom cards
  let cardOverrides = new Map(); // id -> stored DB record
  let mediaCache = new Map();    // key -> { dataUrl?, blob?, objectUrl?, mimeType }

  let currentCategory = "home";
  let currentPage = 0;
  let sentence = [];
  let audioUnlocked = false;
  let lastTapMap = new Map();
  let parentMode = false;
  let activeAudio = null;
  let speakChainToken = 0;

  let pinBuffer = "";
  let holdRAF = null;
  let holdStart = 0;
  let voices = [];

  // Editor state
  let editingCard = null;      // null = adding new
  let editorPhotoDataUrl = null;
  let editorPhotoRemoved = false;
  let editorAudioBlob = null;
  let editorAudioMime = "";
  let editorAudioUrl = null;
  let editorAudioRemoved = false;
  let mediaRecorder = null;
  let recStream = null;
  let recChunks = [];
  let recTimerId = null;
  let recStartedAt = 0;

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

  // Parent bar & lock
  const parentLockBtn = document.getElementById("parentLockBtn");
  const parentLockIcon = document.getElementById("parentLockIcon");
  const parentBar = document.getElementById("parentBar");
  const addCardBtn = document.getElementById("addCardBtn");
  const openSettingsBtn = document.getElementById("openSettingsBtn");
  const exitParentBtn = document.getElementById("exitParentBtn");

  // PIN modal
  const pinModal = document.getElementById("pinModal");
  const pinCloseBtn = document.getElementById("pinCloseBtn");
  const pinDots = document.querySelectorAll("#pinDots .pin-dot");
  const pinError = document.getElementById("pinError");
  const pinPad = document.getElementById("pinPad");
  const holdUnlockBtn = document.getElementById("holdUnlockBtn");
  const holdFill = document.getElementById("holdFill");
  const holdLabel = document.getElementById("holdLabel");

  // Settings modal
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
  const storageStatus = document.getElementById("storageStatus");
  const offlineStatus = document.getElementById("offlineStatus");

  // Editor modal
  const cardEditorModal = document.getElementById("cardEditorModal");
  const editorTitle = document.getElementById("editorTitle");
  const editorCloseBtn = document.getElementById("editorCloseBtn");
  const editLabel = document.getElementById("editLabel");
  const editSpeak = document.getElementById("editSpeak");
  const editCategory = document.getElementById("editCategory");
  const editEmoji = document.getElementById("editEmoji");
  const editPinned = document.getElementById("editPinned");
  const photoPreviewEmoji = document.getElementById("photoPreviewEmoji");
  const photoPreviewImg = document.getElementById("photoPreviewImg");
  const cameraInput = document.getElementById("cameraInput");
  const libraryInput = document.getElementById("libraryInput");
  const removePhotoBtn = document.getElementById("removePhotoBtn");
  const audioStatusText = document.getElementById("audioStatusText");
  const recordBtn = document.getElementById("recordBtn");
  const stopRecBtn = document.getElementById("stopRecBtn");
  const recTimer = document.getElementById("recTimer");
  const playRecBtn = document.getElementById("playRecBtn");
  const removeAudioBtn = document.getElementById("removeAudioBtn");
  const recError = document.getElementById("recError");
  const editorError = document.getElementById("editorError");
  const deleteCardBtn = document.getElementById("deleteCardBtn");
  const resetCardBtn = document.getElementById("resetCardBtn");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const saveCardBtn = document.getElementById("saveCardBtn");

  // Helpers
  function textOf(obj) {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    return obj[LANG] || obj["en-US"] || Object.values(obj)[0] || "";
  }

  function getCardById(id) {
    return mergedCards.find(c => c.id === id) || null;
  }

  function isStarterId(id) {
    return DATA.cards.some(c => c.id === id);
  }

  function getCardsPerPage() {
    if (settings.gridSize === "2x2") return 4;
    if (settings.gridSize === "3x3") return 9;
    return 6;
  }

  function getImageSrc(card) {
    if (!card || !card.imageBlobKey) return null;
    const item = mediaCache.get(card.imageBlobKey);
    return item ? (item.dataUrl || item.objectUrl || null) : null;
  }

  function getAudioUrl(card) {
    if (!card || !card.audioBlobKey) return null;
    const item = mediaCache.get(card.audioBlobKey);
    if (!item) return null;
    if (!item.objectUrl && item.blob) {
      item.objectUrl = URL.createObjectURL(item.blob);
    }
    return item.objectUrl || item.dataUrl || null;
  }

  // Merge starter cards + DB overrides + custom cards (fixed motor-planning positions)
  function rebuildMergedCards() {
    const base = DATA.cards.map(c => {
      const ov = cardOverrides.get(c.id);
      if (!ov) return { ...c, isCustom: false, isModified: false };
      return {
        ...c,
        ...ov,
        slot: c.slot, // Preserve starter card position!
        isCustom: false,
        isModified: true
      };
    });

    const custom = [];
    cardOverrides.forEach(rec => {
      if (rec.isCustom) {
        custom.push({ ...rec, isCustom: true, isModified: false });
      }
    });
    custom.sort((a, b) => (a.slot ?? 999) - (b.slot ?? 999));

    mergedCards = [...base, ...custom];
  }

  async function preloadCardMedia() {
    const keys = new Set();
    mergedCards.forEach(c => {
      if (c.imageBlobKey) keys.add(c.imageBlobKey);
      if (c.audioBlobKey) keys.add(c.audioBlobKey);
    });
    for (const key of keys) {
      if (!mediaCache.has(key)) {
        const rec = await DB.getMedia(key);
        if (rec) {
          if (rec.kind === "audio" && rec.blob && !rec.objectUrl) {
            rec.objectUrl = URL.createObjectURL(rec.blob);
          }
          if (rec.kind === "image" && rec.blob && !rec.dataUrl && !rec.objectUrl) {
            rec.objectUrl = URL.createObjectURL(rec.blob);
          }
          mediaCache.set(key, rec);
        }
      }
    }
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

  // Voice Selection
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

  function stopAllAudio() {
    speakChainToken++;
    if (activeAudio) {
      try { activeAudio.pause(); activeAudio.currentTime = 0; } catch {}
      activeAudio = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    document.querySelectorAll(".is-speaking").forEach(el => el.classList.remove("is-speaking"));
  }

  function playAudioUrl(url, cardEl) {
    return new Promise(resolve => {
      const audio = new Audio(url);
      activeAudio = audio;
      if (cardEl) cardEl.classList.add("is-speaking");
      const done = () => {
        if (cardEl) cardEl.classList.remove("is-speaking");
        if (activeAudio === audio) activeAudio = null;
        resolve();
      };
      audio.onended = done;
      audio.onerror = done;
      audio.play().catch(done);
    });
  }

  function speakTtsAsync(text, cardEl) {
    return new Promise(resolve => {
      if (!text || !("speechSynthesis" in window)) {
        resolve();
        return;
      }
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

      if (cardEl) cardEl.classList.add("is-speaking");
      const done = () => {
        if (cardEl) cardEl.classList.remove("is-speaking");
        resolve();
      };
      utter.onend = done;
      utter.onerror = done;
      window.speechSynthesis.speak(utter);
    });
  }

  // Priority: parent's recorded voice clip first, falling back to speechSynthesis
  async function speakCard(card, cardEl) {
    unlockAudioOnce();
    stopAllAudio();
    const audioUrl = getAudioUrl(card);
    if (audioUrl) {
      await playAudioUrl(audioUrl, cardEl);
      return;
    }
    const immediatePhrase = textOf(card.singleText || card.label);
    await speakTtsAsync(immediatePhrase, cardEl);
  }

  async function speakSentence(items) {
    if (!items.length) return;
    unlockAudioOnce();
    stopAllAudio();
    const token = speakChainToken;

    const hasCustomClip = items.some(item => !!getAudioUrl(item));
    if (!hasCustomClip) {
      await speakTtsAsync(buildSmartSentence(items), speakBtn);
      return;
    }

    // Chain recorded voice clips + TTS seamlessly in order
    speakBtn.classList.add("is-speaking");
    for (const item of items) {
      if (token !== speakChainToken) break;
      const url = getAudioUrl(item);
      if (url) {
        await playAudioUrl(url, null);
      } else {
        await speakTtsAsync(textOf(item.singleText || item.label), null);
      }
    }
    if (token === speakChainToken) {
      speakBtn.classList.remove("is-speaking");
    }
  }

  // Repeat-Tap Guard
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
      if (g === "phrase") {
        phrase = `${textOf(first.label)} ${word.replace(/\.$/, "")}`;
      } else if (key === "want" || key === "dont_want") {
        const prefix = key === "want" ? "I want" : "I don't want";
        if (g === "count") phrase = `${prefix} ${second.article || "a"} ${word}`;
        else if (g === "verb") phrase = `${prefix} to ${word}`;
        else phrase = `${prefix} ${word}`;
      } else if (key === "need") {
        if (g === "count") phrase = `I need ${second.article || "a"} ${word}`;
        else if (g === "verb") phrase = `I need to ${word}`;
        else if (g === "adj") phrase = `I am ${word}`;
        else phrase = `I need ${word}`;
      } else if (key === "am") {
        if (g === "verb") phrase = `I am going to ${word}`;
        else phrase = `I am ${word}`;
      }

      if (rest.length) phrase += " and " + rest.join(" ");
      return phrase.trim().replace(/\.+$/, "") + ".";
    }

    const raw = items.map(x => textOf(x.speakText || x.label).replace(/\.$/, "")).join(" ");
    return raw.charAt(0).toUpperCase() + raw.slice(1) + ".";
  }

  // Rendering
  function renderSentenceStrip() {
    stripChips.innerHTML = "";
    stripPlaceholder.hidden = sentence.length > 0;

    sentence.forEach(item => {
      const chip = document.createElement("span");
      chip.className = "strip-chip";
      const imgSrc = getImageSrc(item);
      if (imgSrc) {
        const img = document.createElement("img");
        img.className = "chip-img";
        img.src = imgSrc;
        img.alt = "";
        chip.appendChild(img);
      } else {
        const em = document.createElement("span");
        em.className = "chip-emoji";
        em.textContent = item.emoji || "💬";
        em.setAttribute("aria-hidden", "true");
        chip.appendChild(em);
      }
      const lbl = document.createElement("span");
      lbl.textContent = textOf(item.label);
      chip.appendChild(lbl);
      stripChips.appendChild(chip);
    });

    if (sentence.length >= 2) {
      smartPreviewText.textContent = buildSmartSentence(sentence);
      smartPreview.hidden = false;
    } else {
      smartPreview.hidden = true;
    }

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
      btn.addEventListener("click", () => {
        if (parentMode) return;
        handleCardTap(st, btn);
      });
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
      return homeCardIds.map(getCardById).filter(Boolean);
    }
    return mergedCards
      .filter(c => c.categoryId === currentCategory)
      .sort((a, b) => (a.slot ?? 999) - (b.slot ?? 999));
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
      btn.className = `aac-card cat-${card.categoryId}` + (parentMode ? " is-edit-mode" : "");
      btn.setAttribute("role", "gridcell");

      if (getAudioUrl(card)) {
        const mic = document.createElement("span");
        mic.className = "aac-audio-badge";
        mic.textContent = "🎙";
        mic.title = "Custom parent voice recording";
        btn.appendChild(mic);
      }

      if (parentMode) {
        const editBadge = document.createElement("span");
        editBadge.className = "aac-edit-badge";
        editBadge.textContent = "✎";
        editBadge.setAttribute("aria-hidden", "true");
        btn.appendChild(editBadge);
      }

      const imgSrc = getImageSrc(card);
      if (imgSrc) {
        const img = document.createElement("img");
        img.className = "aac-photo";
        img.src = imgSrc;
        img.alt = textOf(card.label);
        btn.appendChild(img);
      } else {
        const em = document.createElement("span");
        em.className = "aac-emoji";
        em.textContent = card.emoji || "💬";
        em.setAttribute("aria-hidden", "true");
        btn.appendChild(em);
      }

      const lbl = document.createElement("span");
      lbl.className = "aac-label";
      lbl.textContent = textOf(card.label);
      btn.appendChild(lbl);

      btn.addEventListener("click", () => {
        if (parentMode) {
          openCardEditor(card);
        } else {
          handleCardTap(card, btn);
        }
      });
      cardGrid.appendChild(btn);
    }
  }

  function handleCardTap(card, btnEl) {
    if (isGuarded(card.id)) return;
    btnEl.classList.add("is-pressed");
    setTimeout(() => btnEl.classList.remove("is-pressed"), 120);

    speakCard(card, btnEl);

    if (sentence.length >= 6) sentence = [];
    sentence.push(card);
    renderSentenceStrip();
  }

  // Strip buttons
  speakBtn.addEventListener("click", () => {
    if (isGuarded("btn_speak")) return;
    speakSentence(sentence);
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
    stopAllAudio();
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

  // Parent Mode Toggle
  function enterParentMode() {
    parentMode = true;
    pinModal.hidden = true;
    cancelHold();
    parentBar.hidden = false;
    parentLockBtn.classList.add("is-unlocked");
    parentLockIcon.textContent = "🔓";
    renderBoard();
  }

  function exitParentMode() {
    parentMode = false;
    parentBar.hidden = true;
    settingsModal.hidden = true;
    cardEditorModal.hidden = true;
    stopRecording();
    parentLockBtn.classList.remove("is-unlocked");
    parentLockIcon.textContent = "🔒";
    renderBoard();
  }

  parentLockBtn.addEventListener("click", () => {
    if (parentMode) {
      exitParentMode();
    } else {
      openPinModal();
    }
  });

  exitParentBtn.addEventListener("click", exitParentMode);
  openSettingsBtn.addEventListener("click", () => {
    syncSettingsUI();
    settingsModal.hidden = false;
  });
  addCardBtn.addEventListener("click", () => openCardEditor(null));

  // PIN / Hold Modal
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
    pinDots.forEach((dot, idx) => dot.classList.toggle("filled", idx < pinBuffer.length));
  }

  pinCloseBtn.addEventListener("click", closePinModal);
  settingsCloseBtn.addEventListener("click", () => { settingsModal.hidden = true; });

  pinPad.addEventListener("click", e => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const d = btn.dataset.digit;
    pinError.hidden = true;
    if (d === "clear") pinBuffer = "";
    else if (d === "back") pinBuffer = pinBuffer.slice(0, -1);
    else if (pinBuffer.length < 4) pinBuffer += d;
    updatePinDots();

    if (pinBuffer.length === 4) {
      if (pinBuffer === (settings.pinCode || "1234")) {
        enterParentMode();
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
      if (pct >= 100) enterParentMode();
      else holdRAF = requestAnimationFrame(tick);
    }
    holdRAF = requestAnimationFrame(tick);
  }

  function cancelHold() {
    if (holdRAF) cancelAnimationFrame(holdRAF);
    holdRAF = null;
    holdFill.style.width = "0%";
    holdLabel.textContent = "Hold 3s to Unlock";
  }

  holdUnlockBtn.addEventListener("pointerdown", startHold);
  holdUnlockBtn.addEventListener("pointerup", cancelHold);
  holdUnlockBtn.addEventListener("pointerleave", cancelHold);
  holdUnlockBtn.addEventListener("pointercancel", cancelHold);

  // Settings Controls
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

  async function saveSettings() {
    await DB.putSetting("preferences", settings);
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
    unlockAudioOnce();
    stopAllAudio();
    speakTtsAsync("I want a banana.", testVoiceBtn);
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

  // Photo Resize & Compression (max 512px, JPEG quality 0.82)
  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image file."));
        img.onload = () => {
          const maxDim = 512;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
          resolve(dataUrl);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function handlePhotoSelected(file) {
    if (!file) return;
    editorError.hidden = true;
    try {
      const dataUrl = await compressImageFile(file);
      editorPhotoDataUrl = dataUrl;
      editorPhotoRemoved = false;
      updatePhotoPreviewUI();
    } catch (err) {
      editorError.textContent = err.message || "Could not process photo.";
      editorError.hidden = false;
    }
  }

  function updatePhotoPreviewUI() {
    if (editorPhotoDataUrl) {
      photoPreviewImg.src = editorPhotoDataUrl;
      photoPreviewImg.hidden = false;
      photoPreviewEmoji.hidden = true;
      removePhotoBtn.hidden = false;
    } else {
      photoPreviewImg.hidden = true;
      photoPreviewImg.removeAttribute("src");
      photoPreviewEmoji.textContent = editEmoji.value.trim() || "🖼️";
      photoPreviewEmoji.hidden = false;
      removePhotoBtn.hidden = true;
    }
  }

  cameraInput.addEventListener("change", e => {
    handlePhotoSelected(e.target.files[0]);
    e.target.value = "";
  });

  libraryInput.addEventListener("change", e => {
    handlePhotoSelected(e.target.files[0]);
    e.target.value = "";
  });

  removePhotoBtn.addEventListener("click", () => {
    editorPhotoDataUrl = null;
    editorPhotoRemoved = true;
    updatePhotoPreviewUI();
  });

  editEmoji.addEventListener("input", () => {
    if (!editorPhotoDataUrl) updatePhotoPreviewUI();
  });

  // Voice Recording (iPadOS Safari MIME fallback)
  function pickSupportedAudioMime() {
    if (typeof MediaRecorder === "undefined") return null;
    const candidates = [
      "audio/mp4",
      "audio/webm;codecs=opus",
      "audio/webm"
    ];
    for (const mime of candidates) {
      if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    }
    return "";
  }

  function formatDuration(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function updateAudioUI() {
    if (editorAudioUrl) {
      audioStatusText.textContent = "Custom parent voice recording ready (plays before TTS).";
      playRecBtn.hidden = false;
      removeAudioBtn.hidden = false;
    } else {
      audioStatusText.textContent = "No recording yet — falls back to Apple TTS voice.";
      playRecBtn.hidden = true;
      removeAudioBtn.hidden = true;
    }
  }

  function stopRecording() {
    if (recTimerId) {
      clearInterval(recTimerId);
      recTimerId = null;
    }
    if (mediaRecorder && mediaRecorder.state === "recording") {
      try { mediaRecorder.stop(); } catch {}
    }
    if (recStream) {
      recStream.getTracks().forEach(t => t.stop());
      recStream = null;
    }
    recordBtn.hidden = false;
    stopRecBtn.hidden = true;
  }

  recordBtn.addEventListener("click", async () => {
    recError.hidden = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      recError.textContent = "Microphone unavailable. Use HTTPS on iPad Safari or localhost on Windows.";
      recError.hidden = false;
      return;
    }
    try {
      recStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickSupportedAudioMime();
      if (mime === null) {
        throw new Error("Audio recording is not supported in this browser.");
      }
      recChunks = [];
      mediaRecorder = mime ? new MediaRecorder(recStream, { mimeType: mime }) : new MediaRecorder(recStream);
      editorAudioMime = mediaRecorder.mimeType || mime || "audio/mp4";

      mediaRecorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) recChunks.push(e.data);
      };
      mediaRecorder.onstop = () => {
        if (recChunks.length) {
          editorAudioBlob = new Blob(recChunks, { type: editorAudioMime });
          if (editorAudioUrl && editorAudioUrl.startsWith("blob:")) {
            URL.revokeObjectURL(editorAudioUrl);
          }
          editorAudioUrl = URL.createObjectURL(editorAudioBlob);
          editorAudioRemoved = false;
          updateAudioUI();
        }
      };

      mediaRecorder.start();
      recStartedAt = Date.now();
      recTimer.textContent = "0:00";
      recTimerId = setInterval(() => {
        recTimer.textContent = formatDuration((Date.now() - recStartedAt) / 1000);
      }, 250);

      recordBtn.hidden = true;
      stopRecBtn.hidden = false;
    } catch (err) {
      stopRecording();
      recError.textContent = err.message || "Microphone permission denied.";
      recError.hidden = false;
    }
  });

  stopRecBtn.addEventListener("click", stopRecording);

  playRecBtn.addEventListener("click", () => {
    if (!editorAudioUrl) return;
    stopAllAudio();
    playAudioUrl(editorAudioUrl, playRecBtn);
  });

  removeAudioBtn.addEventListener("click", () => {
    editorAudioBlob = null;
    editorAudioMime = "";
    editorAudioUrl = null;
    editorAudioRemoved = true;
    updateAudioUI();
  });

  // Add / Edit Card Modal
  function populateCategoryDropdown() {
    editCategory.innerHTML = "";
    DATA.categories
      .filter(c => c.id !== "home")
      .sort((a, b) => a.order - b.order)
      .forEach(cat => {
        const opt = document.createElement("option");
        opt.value = cat.id;
        opt.textContent = `${cat.emoji} ${textOf(cat.label)}`;
        editCategory.appendChild(opt);
      });
  }

  function openCardEditor(card) {
    stopRecording();
    populateCategoryDropdown();
    editingCard = card;
    editorError.hidden = true;
    recError.hidden = true;

    editorPhotoDataUrl = card ? getImageSrc(card) : null;
    editorPhotoRemoved = false;
    editorAudioBlob = null;
    editorAudioMime = "";
    editorAudioUrl = card ? getAudioUrl(card) : null;
    editorAudioRemoved = false;

    if (card) {
      editorTitle.textContent = card.isCustom ? "Edit Custom Card" : "Customize Card";
      editLabel.value = textOf(card.label);
      editSpeak.value = textOf(card.singleText || card.speakText);
      editCategory.value = card.categoryId;
      editCategory.disabled = !card.isCustom; // Keep starter cards in fixed category
      editEmoji.value = card.emoji || "💬";
      editPinned.checked = homeCardIds.includes(card.id);
      deleteCardBtn.hidden = !card.isCustom;
      resetCardBtn.hidden = card.isCustom || !card.isModified;
    } else {
      editorTitle.textContent = "Add New Card";
      editLabel.value = "";
      editSpeak.value = "";
      editCategory.value = currentCategory === "home" ? "food" : currentCategory;
      editCategory.disabled = false;
      editEmoji.value = "⭐";
      editPinned.checked = currentCategory === "home";
      deleteCardBtn.hidden = true;
      resetCardBtn.hidden = true;
    }

    updatePhotoPreviewUI();
    updateAudioUI();
    cardEditorModal.hidden = false;
  }

  function closeCardEditor() {
    stopRecording();
    cardEditorModal.hidden = true;
  }

  editorCloseBtn.addEventListener("click", closeCardEditor);
  cancelEditBtn.addEventListener("click", closeCardEditor);

  saveCardBtn.addEventListener("click", async () => {
    const label = editLabel.value.trim();
    if (!label) {
      editorError.textContent = "Please enter a card label.";
      editorError.hidden = false;
      return;
    }

    const speakPhrase = editSpeak.value.trim() || label;
    const catId = editCategory.value;
    const emoji = editEmoji.value.trim() || "💬";
    const id = editingCard ? editingCard.id : `custom_${Date.now()}`;
    const isCustom = editingCard ? editingCard.isCustom : true;

    // Preserve fixed slot for existing cards; append new custom cards at end
    let slot;
    if (editingCard) {
      slot = editingCard.slot;
    } else {
      const catCards = mergedCards.filter(c => c.categoryId === catId);
      const maxSlot = catCards.reduce((m, c) => Math.max(m, c.slot ?? -1), -1);
      slot = maxSlot + 1;
    }

    // Handle photo media
    let imageBlobKey = editingCard ? (editingCard.imageBlobKey || null) : null;
    if (editorPhotoRemoved && imageBlobKey) {
      await DB.deleteMedia(imageBlobKey);
      mediaCache.delete(imageBlobKey);
      imageBlobKey = null;
    }
    if (editorPhotoDataUrl && (!editingCard || editorPhotoDataUrl !== getImageSrc(editingCard))) {
      imageBlobKey = `img_${id}`;
      const imgRec = { key: imageBlobKey, kind: "image", dataUrl: editorPhotoDataUrl, updatedAt: Date.now() };
      await DB.putMedia(imgRec);
      mediaCache.set(imageBlobKey, imgRec);
    }

    // Handle voice recording media
    let audioBlobKey = editingCard ? (editingCard.audioBlobKey || null) : null;
    if (editorAudioRemoved && audioBlobKey) {
      await DB.deleteMedia(audioBlobKey);
      mediaCache.delete(audioBlobKey);
      audioBlobKey = null;
    }
    if (editorAudioBlob) {
      audioBlobKey = `aud_${id}`;
      const objectUrl = URL.createObjectURL(editorAudioBlob);
      const audRec = { key: audioBlobKey, kind: "audio", blob: editorAudioBlob, mimeType: editorAudioMime, objectUrl, updatedAt: Date.now() };
      await DB.putMedia({ key: audioBlobKey, kind: "audio", blob: editorAudioBlob, mimeType: editorAudioMime, updatedAt: Date.now() });
      mediaCache.set(audioBlobKey, audRec);
    }

    const record = {
      id,
      categoryId: catId,
      slot,
      emoji,
      label: { [LANG]: label },
      speakText: { [LANG]: speakPhrase },
      singleText: { [LANG]: speakPhrase },
      grammar: editingCard ? (editingCard.grammar || "phrase") : "phrase",
      isCustom,
      imageBlobKey,
      audioBlobKey,
      updatedAt: Date.now()
    };

    cardOverrides.set(id, record);
    await DB.putCardRecord(record);

    // Pin / Unpin Home Favorites
    const pinnedIdx = homeCardIds.indexOf(id);
    if (editPinned.checked && pinnedIdx === -1) {
      homeCardIds.push(id);
    } else if (!editPinned.checked && pinnedIdx !== -1) {
      homeCardIds.splice(pinnedIdx, 1);
    }
    await DB.putSetting("homeCardIds", homeCardIds);

    rebuildMergedCards();
    renderBoard();
    renderSentenceStrip();
    closeCardEditor();
  });

  deleteCardBtn.addEventListener("click", async () => {
    if (!editingCard || !editingCard.isCustom) return;
    if (!confirm(`Delete "${textOf(editingCard.label)}"?`)) return;

    if (editingCard.imageBlobKey) {
      await DB.deleteMedia(editingCard.imageBlobKey);
      mediaCache.delete(editingCard.imageBlobKey);
    }
    if (editingCard.audioBlobKey) {
      await DB.deleteMedia(editingCard.audioBlobKey);
      mediaCache.delete(editingCard.audioBlobKey);
    }
    cardOverrides.delete(editingCard.id);
    await DB.deleteCardRecord(editingCard.id);

    homeCardIds = homeCardIds.filter(id => id !== editingCard.id);
    await DB.putSetting("homeCardIds", homeCardIds);

    sentence = sentence.filter(s => s.id !== editingCard.id);
    rebuildMergedCards();
    renderBoard();
    renderSentenceStrip();
    closeCardEditor();
  });

  resetCardBtn.addEventListener("click", async () => {
    if (!editingCard || editingCard.isCustom) return;
    if (editingCard.imageBlobKey) {
      await DB.deleteMedia(editingCard.imageBlobKey);
      mediaCache.delete(editingCard.imageBlobKey);
    }
    if (editingCard.audioBlobKey) {
      await DB.deleteMedia(editingCard.audioBlobKey);
      mediaCache.delete(editingCard.audioBlobKey);
    }
    cardOverrides.delete(editingCard.id);
    await DB.deleteCardRecord(editingCard.id);

    rebuildMergedCards();
    renderBoard();
    renderSentenceStrip();
    closeCardEditor();
  });

  // Service Worker registration
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").then(() => {
        if (offlineStatus) offlineStatus.textContent = "Offline Ready (SW v3)";
      }).catch(() => {
        if (offlineStatus) offlineStatus.textContent = "Preview Mode (serve via HTTPS for SW)";
      });
    });
  }

  // Boot
  async function boot() {
    const dbInfo = await DB.init();
    storageStatus.textContent = dbInfo.backend === "indexeddb"
      ? (dbInfo.persisted ? "Storage: IndexedDB (Persisted)" : "Storage: IndexedDB")
      : "Storage: Memory Fallback";

    const savedPrefs = await DB.getSetting("preferences", null);
    if (savedPrefs) settings = { ...DATA.defaultSettings, ...savedPrefs };

    const savedPins = await DB.getSetting("homeCardIds", null);
    if (Array.isArray(savedPins)) homeCardIds = savedPins;

    const records = await DB.getAllCardRecords();
    records.forEach(r => cardOverrides.set(r.id, r));

    rebuildMergedCards();
    await preloadCardMedia();

    if ("speechSynthesis" in window) {
      populateVoices();
      window.speechSynthesis.onvoiceschanged = populateVoices;
    }

    renderStarters();
    renderCategoryNav();
    renderBoard();
    renderSentenceStrip();
  }

  boot();
})();
