/* SP Responsive Preview — browser app (DOM wiring).
   Depends on js/modules/preview.js (window.SPPreview).
   All preview work happens locally; nothing is uploaded anywhere. */
(function () {
  "use strict";
  var P = window.SPPreview;
  if (!P) return;

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- state ---------- */
  var state = {
    source: "demo",          // "demo" | "paste" | "url"
    url: "",
    pasteHtml: "",
    frameCount: 1,           // 1, 2 or 3
    slots: [
      { preset: "iphone-14", w: 390, h: 844, zoom: 1 },
      { preset: "ipad", w: 768, h: 1024, zoom: 1 },
      { preset: "desktop", w: 1920, h: 1080, zoom: 0.5 }
    ]
  };

  var framesEl = $("frames");
  var rulerMarker = $("rulerMarker");
  var rulerNote = $("rulerNote");
  var noticeEl = $("notice");
  var overflowResults = $("overflowResults");

  function showNotice(text, kind) {
    if (!noticeEl) return;
    noticeEl.textContent = text;
    noticeEl.className = "notice" + (kind === "error" ? " error" : kind === "info" ? " info" : "");
    noticeEl.hidden = false;
  }
  function hideNotice() { if (noticeEl) noticeEl.hidden = true; }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /* ---------- ruler ---------- */
  function renderRuler() {
    var w = state.slots[0].w;
    if (rulerMarker) {
      rulerMarker.style.left = P.rulerPercent(w) + "%";
      var label = rulerMarker.querySelector("span");
      if (label) label.textContent = w + " px";
    }
    if (rulerNote) {
      var c = P.classifyWidth(w);
      rulerNote.textContent = "First frame: " + w + " px — " + (c.valid ? c.category : "unknown") +
        " layout (breakpoint " + (c.breakpoint || "—") + " px" +
        (c.nextBreakpoint ? ", next breakpoint " + c.nextBreakpoint + " px" : ", widest breakpoint") + ").";
    }
  }

  /* ---------- frame rendering ---------- */
  function slotLabel(slot, i) {
    var preset = P.getPreset(slot.preset);
    var name = preset ? preset.name : "Custom size";
    return "Frame " + (i + 1) + " — " + name;
  }

  function renderFrames() {
    framesEl.className = "frames cols-" + state.frameCount;
    framesEl.innerHTML = "";
    for (var i = 0; i < state.frameCount; i++) {
      framesEl.appendChild(buildFrame(i, state.slots[i]));
    }
    loadSourceIntoFrames();
    renderRuler();
  }

  function buildFrame(index, slot) {
    var card = document.createElement("article");
    card.className = "frame-card";
    card.setAttribute("aria-label", slotLabel(slot, index));

    var presetOptions = P.PRESETS.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === slot.preset ? " selected" : "") + ">" +
        escapeHtml(p.name) + " — " + p.w + " × " + p.h + "</option>";
    }).join("");
    presetOptions += '<option value="custom"' + (slot.preset === "custom" ? " selected" : "") + ">Custom size</option>";

    var zoomOptions = P.ZOOM_LEVELS.map(function (z) {
      return '<option value="' + z + '"' + (z === slot.zoom ? " selected" : "") + ">" + Math.round(z * 100) + "%</option>";
    }).join("");

    card.innerHTML =
      '<div class="frame-head">' +
        '<div class="frame-title"><b>' + escapeHtml(slotLabel(slot, index)) + '</b>' +
        '<span class="size" data-size>' + slot.w + " × " + slot.h + " px</span></div>" +
        '<div class="frame-controls">' +
          '<div class="ctl"><label for="preset-' + index + '">Device preset</label>' +
          '<select id="preset-' + index + '" data-preset>' + presetOptions + "</select></div>" +
          '<div class="ctl"><label for="zoom-' + index + '">Zoom</label>' +
          '<select id="zoom-' + index + '" data-zoom>' + zoomOptions + "</select></div>" +
          '<div class="ctl"><label for="width-' + index + '">Width (px, 200–2560)</label>' +
          '<input id="width-' + index + '" data-width type="number" min="200" max="2560" step="1" value="' + slot.w + '"></div>' +
          '<div class="ctl"><label for="height-' + index + '">Height (px, 200–1600)</label>' +
          '<input id="height-' + index + '" data-height type="number" min="200" max="1600" step="1" value="' + slot.h + '"></div>' +
        "</div>" +
        '<div class="frame-actions">' +
          '<button type="button" class="mini-btn" data-apply>Apply custom size</button>' +
          '<button type="button" class="mini-btn" data-rotate>Rotate (swap width / height)</button>' +
          '<button type="button" class="mini-btn accent" data-check>Check overflow</button>' +
        "</div>" +
      "</div>" +
      '<div class="frame-stage"><div class="frame-scaler" data-scaler>' +
        '<div class="frame-bezel"><iframe data-frame title="' + escapeHtml(slotLabel(slot, index)) +
        '" sandbox="allow-scripts allow-same-origin" loading="lazy"></iframe></div>' +
      "</div></div>" +
      '<p class="frame-status" data-status>Loading preview…</p>';

    var iframe = card.querySelector("[data-frame]");
    iframe.style.width = slot.w + "px";
    iframe.style.height = slot.h + "px";
    card.querySelector("[data-scaler]").style.transform = "scale(" + slot.zoom + ")";

    card.querySelector("[data-preset]").addEventListener("change", function (e) {
      var id = e.target.value;
      if (id === "custom") {
        state.slots[index].preset = "custom";
        updateFrameTitle(index);
        return;
      }
      var preset = P.getPreset(id);
      if (!preset) return;
      state.slots[index].preset = id;
      state.slots[index].w = preset.w;
      state.slots[index].h = preset.h;
      renderFrames();
    });

    card.querySelector("[data-zoom]").addEventListener("change", function (e) {
      state.slots[index].zoom = Number(e.target.value) || 1;
      renderFrames();
    });

    card.querySelector("[data-apply]").addEventListener("click", function () {
      var w = card.querySelector("[data-width]").value;
      var h = card.querySelector("[data-height]").value;
      var v = P.validateSize(w, h);
      if (!v.ok) {
        setStatus(index, v.errors.join(" "), "bad");
        return;
      }
      state.slots[index].w = v.w;
      state.slots[index].h = v.h;
      state.slots[index].preset = "custom";
      renderFrames();
    });

    card.querySelector("[data-rotate]").addEventListener("click", function () {
      var s = P.swapSize(state.slots[index]);
      state.slots[index].w = s.w;
      state.slots[index].h = s.h;
      state.slots[index].preset = "custom";
      renderFrames();
    });

    card.querySelector("[data-check]").addEventListener("click", function () {
      checkOverflow(index);
    });

    iframe.addEventListener("load", function () {
      if (state.source === "url") {
        setStatus(index, "Loaded. If this frame looks empty, the site blocks framing (X-Frame-Options / CSP) — the browser will not show it here. Use the demo page or paste HTML instead.", "");
      } else {
        setStatus(index, "Loaded — same-origin preview, overflow check available.", "ok");
      }
    });

    return card;
  }

  function frameCard(index) {
    return framesEl.children[index] || null;
  }

  function setStatus(index, text, kind) {
    var card = frameCard(index);
    if (!card) return;
    var el = card.querySelector("[data-status]");
    el.textContent = text;
    el.className = "frame-status" + (kind ? " " + kind : "");
  }

  function updateFrameTitle(index) {
    var card = frameCard(index);
    if (!card) return;
    var title = card.querySelector(".frame-title b");
    if (title) title.textContent = slotLabel(state.slots[index], index);
  }

  /* ---------- loading content into frames ---------- */
  function loadSourceIntoFrames() {
    var cards = framesEl.children;
    for (var i = 0; i < cards.length; i++) {
      var iframe = cards[i].querySelector("[data-frame]");
      if (!iframe) continue;
      if (state.source === "url" && state.url) {
        iframe.removeAttribute("srcdoc");
        iframe.src = state.url;
      } else if (state.source === "paste") {
        iframe.removeAttribute("src");
        iframe.srcdoc = state.pasteHtml;
      } else {
        iframe.removeAttribute("src");
        iframe.srcdoc = P.DEMO_HTML;
      }
    }
  }

  /* ---------- overflow check ---------- */
  function checkOverflow(index) {
    if (state.source === "url") {
      setStatus(index, "Overflow check is not possible for a cross-origin URL — the browser blocks reading another site's page. Use the demo page or pasted HTML to check overflow.", "bad");
      return;
    }
    var card = frameCard(index);
    if (!card) return;
    var iframe = card.querySelector("[data-frame]");
    var doc = null;
    try { doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document); } catch (e) { doc = null; }
    if (!doc || !doc.documentElement) {
      setStatus(index, "Could not read this frame's document yet — wait for it to finish loading, then try again.", "bad");
      return;
    }
    var de = doc.documentElement;
    var report = P.overflowReport(de.scrollWidth, de.clientWidth);
    var slot = state.slots[index];
    var wide = [];
    try {
      var all = doc.querySelectorAll("body *");
      for (var i = 0; i < all.length && wide.length < 5; i++) {
        var r = all[i].getBoundingClientRect();
        if (r.width > slot.w + 1) {
          wide.push({ tag: all[i].tagName.toLowerCase(), cls: (all[i].className && all[i].className.baseVal !== undefined ? "" : String(all[i].className || "")).split(" ")[0], width: Math.round(r.width) });
        }
      }
    } catch (e) { wide = []; }

    var line;
    if (report.ok && report.overflows) {
      line = "Horizontal overflow: content is " + report.excess + " px wider than the " + slot.w + " px frame.";
      setStatus(index, line + " The widest elements are listed below.", "bad");
    } else if (report.ok) {
      line = "No horizontal overflow at " + slot.w + " px — content fits the frame.";
      setStatus(index, line, "ok");
    } else {
      setStatus(index, report.reason, "bad");
      return;
    }

    var html = '<li><b>' + escapeHtml(slotLabel(slot, index)) + '</b> — ' +
      (report.overflows
        ? '<span class="pill bad">Overflows by ' + report.excess + ' px</span>'
        : '<span class="pill ok">Fits</span>') +
      ' <span style="color:var(--muted)">scrollWidth ' + report.scrollWidth + ' px · frame ' + report.clientWidth + ' px</span></li>';
    if (wide.length) {
      html += '<li>Widest elements: ' + wide.map(function (w) {
        return "<b>&lt;" + escapeHtml(w.tag) + (w.cls ? "." + escapeHtml(w.cls) : "") + "&gt;</b> " + w.width + " px";
      }).join(" · ") + "</li>";
    }
    overflowResults.innerHTML = html;
  }

  function checkAllOverflow() {
    if (state.source === "url") {
      overflowResults.innerHTML = '<li><span class="pill na">Not possible</span> Overflow checking needs same-origin access, so it cannot run on a cross-origin URL. Load the demo page or paste your HTML to check overflow.</li>';
      return;
    }
    overflowResults.innerHTML = "";
    for (var i = 0; i < state.frameCount; i++) checkOverflow(i);
  }

  /* ---------- source tabs ---------- */
  var tabBtns = document.querySelectorAll("[data-tab]");
  var tabPanels = document.querySelectorAll("[data-tabpanel]");
  function selectTab(name) {
    state.source = name;
    tabBtns.forEach(function (btn) {
      btn.setAttribute("aria-selected", btn.getAttribute("data-tab") === name ? "true" : "false");
    });
    tabPanels.forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-tabpanel") !== name;
    });
    hideNotice();
    if (name === "paste") {
      var built = P.buildSrcdoc(state.pasteHtml);
      if (!built.ok) { showNotice("Paste your HTML below, then press “Render pasted HTML”.", "info"); return; }
      loadSourceIntoFrames();
    } else if (name === "url") {
      if (!state.url) { showNotice("Enter a URL above, then press “Load URL”. If the site blocks framing, the frame will stay empty — that is the site's own security rule, not a bug in this tool.", "info"); return; }
      loadSourceIntoFrames();
    } else {
      loadSourceIntoFrames();
    }
  }
  tabBtns.forEach(function (btn) {
    btn.addEventListener("click", function () { selectTab(btn.getAttribute("data-tab")); });
  });

  /* paste */
  var pasteInput = $("pasteInput");
  var renderPasteBtn = $("renderPasteBtn");
  if (renderPasteBtn) {
    renderPasteBtn.addEventListener("click", function () {
      var built = P.buildSrcdoc(pasteInput.value);
      if (!built.ok) { showNotice(built.error, "error"); return; }
      state.pasteHtml = built.srcdoc;
      state.source = "paste";
      selectTab("paste");
      showNotice("Your pasted HTML is now showing in every frame. Overflow checking works on pasted HTML.", "info");
    });
  }
  var loadDemoBtn = $("loadDemoBtn");
  if (loadDemoBtn) {
    loadDemoBtn.addEventListener("click", function () {
      state.source = "demo";
      selectTab("demo");
      showNotice("Demo page loaded in every frame.", "info");
    });
  }

  /* URL */
  var urlInput = $("urlInput");
  var loadUrlBtn = $("loadUrlBtn");
  var openUrlLink = $("openUrlLink");
  if (loadUrlBtn) {
    loadUrlBtn.addEventListener("click", function () {
      var result = P.normaliseUrl(urlInput.value);
      if (!result.ok) { showNotice(result.error, "error"); return; }
      state.url = result.url;
      state.source = "url";
      if (openUrlLink) { openUrlLink.href = result.url; openUrlLink.hidden = false; }
      selectTab("url");
      showNotice("Loading " + result.url + " in every frame. If a frame stays empty, that site blocks framing — open it in a new tab with the link above instead.", "info");
    });
  }
  if (urlInput) {
    urlInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); loadUrlBtn.click(); }
    });
  }

  /* ---------- view mode ---------- */
  document.querySelectorAll("[data-frames]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.frameCount = Number(btn.getAttribute("data-frames"));
      document.querySelectorAll("[data-frames]").forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      renderFrames();
    });
  });

  /* ---------- overflow buttons ---------- */
  var checkAllBtn = $("checkAllBtn");
  if (checkAllBtn) checkAllBtn.addEventListener("click", checkAllOverflow);

  /* ---------- width slider (applies to frame 1) ---------- */
  var widthSlider = $("widthSlider");
  var widthSliderVal = $("widthSliderVal");
  if (widthSlider) {
    widthSlider.addEventListener("input", function () {
      var w = Number(widthSlider.value);
      if (widthSliderVal) widthSliderVal.textContent = w + " px";
      state.slots[0].w = w;
      state.slots[0].preset = "custom";
      renderFrames();
    });
  }

  /* ---------- init ---------- */
  renderFrames();
})();
