# SP Responsive Preview

Preview any URL, pasted HTML or the built-in demo page at 8 device sizes side by side — free, in your browser, nothing uploaded.

**Live site:** https://spiamahmed69.github.io/sp-responsive-preview/

## What it does

- **3 preview sources:** a built-in responsive demo page (always works), pasted HTML, or any http/https URL.
- **8 device presets:** Small Phone 320×568, iPhone SE 375×667, Samsung Galaxy 360×740, iPhone 14 390×844, iPad 768×1024, iPad Pro 1024×1366, Laptop 1366×768, Desktop HD 1920×1080 — plus custom sizes (200–2560 px wide).
- **Side-by-side comparison:** 1, 2 or 3 device frames at once, each with its own preset, custom size, rotate and zoom (50% / 75% / 100%).
- **Breakpoint ruler:** marks 320, 480, 768, 1024, 1280 and 1920 px, with a marker for the first frame's width and its layout class.
- **Overflow check:** measures whether the demo page or pasted HTML is wider than its frame and names the widest elements.

## Honest limits

This tool shows pages inside resizable frames in your browser. It **cannot** screenshot other websites, **cannot** bypass a site's framing block (X-Frame-Options / CSP — the frame stays empty and the tool says why), and **cannot** measure overflow on a cross-origin URL, because browsers block reading another site's page. Those limits are stated on the site itself.

## Stack

HTML5 + CSS3 + Vanilla JavaScript (ES6+) only. No build step, no external dependencies, no server.

## Pages

- `index.html` — the preview tool
- `features.html` — feature list
- `how-to.html` — step-by-step guide
- `faq.html` — frequently asked questions (FAQPage JSON-LD)
- `developer.html` — about the developer
- `404.html` — not-found page (noindex)

## Developer

Developed by **SP Siam Ahmed** — Full Stack Web Developer, CEO Nlith Agency.
Project by Nlith Agency — https://nlith-agency.netlify.app/

Part of the SP Siam Ahmed Projects collection.
