/* SP Responsive Preview — pure logic (no DOM).
   Safe to require() in Node for testing: every function is deterministic
   and works on plain values. The browser app (js/app.js) calls these. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.SPPreview = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var GSC_TOKEN = "HESccmGz8hg_dftwj8ynqnFY2fNZpJ9VfKGwo3sAfIE";

  /* Common responsive breakpoints (px). */
  var BREAKPOINTS = [320, 480, 768, 1024, 1280, 1920];

  /* Device presets shown in the tool. Width/height are CSS pixels. */
  var PRESETS = [
    { id: "small-phone", name: "Small Phone", w: 320, h: 568, category: "Mobile" },
    { id: "iphone-se", name: "iPhone SE", w: 375, h: 667, category: "Mobile" },
    { id: "galaxy", name: "Samsung Galaxy", w: 360, h: 740, category: "Mobile" },
    { id: "iphone-14", name: "iPhone 14", w: 390, h: 844, category: "Mobile" },
    { id: "ipad", name: "iPad", w: 768, h: 1024, category: "Tablet" },
    { id: "ipad-pro", name: "iPad Pro", w: 1024, h: 1366, category: "Tablet" },
    { id: "laptop", name: "Laptop", w: 1366, h: 768, category: "Desktop" },
    { id: "desktop", name: "Desktop HD", w: 1920, h: 1080, category: "Desktop" }
  ];

  var ZOOM_LEVELS = [0.5, 0.75, 1];

  function getPreset(id) {
    for (var i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return PRESETS[i];
    }
    return null;
  }

  /* Classify a viewport width into a device class and the nearest breakpoint. */
  function classifyWidth(width) {
    var w = Number(width);
    if (!isFinite(w) || w <= 0) return { valid: false, category: null, breakpoint: null };
    var category = w <= 480 ? "Mobile" : w <= 1024 ? "Tablet" : "Desktop";
    var breakpoint = BREAKPOINTS[0];
    for (var i = 0; i < BREAKPOINTS.length; i++) {
      if (w >= BREAKPOINTS[i]) breakpoint = BREAKPOINTS[i];
    }
    var next = null;
    for (var j = 0; j < BREAKPOINTS.length; j++) {
      if (BREAKPOINTS[j] > w) { next = BREAKPOINTS[j]; break; }
    }
    return { valid: true, category: category, breakpoint: breakpoint, nextBreakpoint: next };
  }

  /* Validate a custom width/height pair. Limits keep frames usable. */
  function validateSize(width, height) {
    var errors = [];
    var w = Number(width);
    var h = Number(height);
    if (width === "" || width === null || width === undefined || !isFinite(w) || Math.floor(w) !== w) {
      errors.push("Width must be a whole number.");
    } else if (w < 200 || w > 2560) {
      errors.push("Width must be between 200 and 2560 px.");
    }
    if (height === "" || height === null || height === undefined || !isFinite(h) || Math.floor(h) !== h) {
      errors.push("Height must be a whole number.");
    } else if (h < 200 || h > 1600) {
      errors.push("Height must be between 200 and 1600 px.");
    }
    return { ok: errors.length === 0, errors: errors, w: w, h: h };
  }

  /* Rotate a frame: swap width and height. */
  function swapSize(size) {
    return { w: size.h, h: size.w };
  }

  /* Horizontal-overflow maths: does the content need more width than the frame? */
  function overflowReport(scrollWidth, clientWidth) {
    var sw = Number(scrollWidth);
    var cw = Number(clientWidth);
    if (!isFinite(sw) || !isFinite(cw) || cw <= 0) {
      return { ok: false, overflows: false, excess: 0, reason: "Measurements were not available." };
    }
    var excess = sw - cw;
    return { ok: true, overflows: excess > 0, excess: excess > 0 ? excess : 0, scrollWidth: sw, clientWidth: cw };
  }

  /* Ruler marker position for a width on a 0..1920 scale, clamped to 0..100%. */
  function rulerPercent(width) {
    var w = Number(width);
    if (!isFinite(w)) return 0;
    if (w < 0) w = 0;
    if (w > 1920) w = 1920;
    return Math.round((w / 1920) * 1000) / 10;
  }

  /* Normalise a user-entered URL: add https:// when no scheme is present. */
  function normaliseUrl(raw) {
    var u = String(raw || "").trim();
    if (!u) return { ok: false, url: "", error: "Enter a URL first." };
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(u)) u = "https://" + u;
    try {
      var parsed = new URL(u);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return { ok: false, url: "", error: "Only http:// and https:// URLs can be previewed." };
      }
      return { ok: true, url: parsed.href, error: "" };
    } catch (e) {
      return { ok: false, url: "", error: "That does not look like a valid URL." };
    }
  }

  /* Frame sizing: the bezel adds 20px (10px border each side) around the iframe. */
  function bezelSize(width, height) {
    return { w: Number(width) + 20, h: Number(height) + 20 };
  }

  /* A srcdoc string is used as-is; this helper only guards empty input. */
  function buildSrcdoc(html) {
    var code = String(html || "");
    if (!code.trim()) return { ok: false, srcdoc: "", error: "Paste some HTML first." };
    return { ok: true, srcdoc: code, error: "" };
  }

  /* The built-in demo page: a small responsive page with a nav, hero,
     three cards and a footer, plus media queries. Labelled "Demo" in the UI. */
  var DEMO_HTML = [
    "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"UTF-8\">",
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">",
    "<title>Demo Page — SP Responsive Preview</title>",
    "<style>",
    "*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;color:#1f2937;line-height:1.5}",
    "header{background:#0f766e;color:#fff;padding:14px 20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px}",
    "header b{font-size:18px}nav a{color:#fff;margin-left:14px;text-decoration:none;font-size:14px}",
    ".hero{background:#e0f2f1;padding:36px 20px;text-align:center}",
    ".hero h1{margin:0 0 8px;font-size:32px}.hero p{margin:0;color:#374151}",
    ".cards{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;padding:20px;max-width:900px;margin:0 auto}",
    ".card{border:1px solid #d1d5db;border-radius:10px;padding:16px}",
    ".card .thumb{height:90px;border-radius:8px;background:linear-gradient(135deg,#e4572e,#f59e0b);margin-bottom:10px}",
    ".card h2{font-size:17px;margin:0 0 6px}.card p{margin:0;font-size:14px;color:#4b5563}",
    "footer{background:#132a24;color:#cfe0d8;text-align:center;padding:16px;font-size:13px}",
    "@media (max-width:768px){.cards{grid-template-columns:repeat(2,1fr)}.hero h1{font-size:26px}}",
    "@media (max-width:480px){.cards{grid-template-columns:1fr}nav a{margin-left:8px}.hero h1{font-size:22px}}",
    "</style></head><body>",
    "<header><b>Demo Shop</b><nav><a href=\"#\">Home</a><a href=\"#\">Products</a><a href=\"#\">About</a><a href=\"#\">Contact</a></nav></header>",
    "<section class=\"hero\"><h1>Welcome to the demo page</h1><p>This is a sample responsive page built into SP Responsive Preview. Resize the frame to see the layout change.</p></section>",
    "<section class=\"cards\">",
    "<article class=\"card\"><div class=\"thumb\"></div><h2>Product one</h2><p>A short description of the first demo product.</p></article>",
    "<article class=\"card\"><div class=\"thumb\"></div><h2>Product two</h2><p>A short description of the second demo product.</p></article>",
    "<article class=\"card\"><div class=\"thumb\"></div><h2>Product three</h2><p>A short description of the third demo product.</p></article>",
    "</section>",
    "<footer>Demo page — part of SP Responsive Preview. Not a real shop.</footer>",
    "</body></html>"
  ].join("\n");

  return {
    GSC_TOKEN: GSC_TOKEN,
    BREAKPOINTS: BREAKPOINTS,
    PRESETS: PRESETS,
    ZOOM_LEVELS: ZOOM_LEVELS,
    getPreset: getPreset,
    classifyWidth: classifyWidth,
    validateSize: validateSize,
    swapSize: swapSize,
    overflowReport: overflowReport,
    rulerPercent: rulerPercent,
    normaliseUrl: normaliseUrl,
    bezelSize: bezelSize,
    buildSrcdoc: buildSrcdoc,
    DEMO_HTML: DEMO_HTML
  };
});
