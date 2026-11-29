# JSONReader

**Read any JSON file cleanly** — a zero-dependency, 100% client-side interactive JSON document viewer built with modular Vanilla HTML5, CSS3, and JavaScript.

[![License: MIT](https://img.shields.io/badge/License-MIT-3b5bdb.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-047857.svg)](#architecture--privacy)
[![Client-Side Only](https://img.shields.io/badge/Privacy-100%25%20Client--Side-5b45c4.svg)](#architecture--privacy)

🌐 **Live App:** [asad-ali-sajjad.me/json-reader](https://asad-ali-sajjad.me/json-reader/)  
⚡ **Instant Showcase:** [asad-ali-sajjad.me/json-reader/?file=sample.json](https://asad-ali-sajjad.me/json-reader/?file=sample.json)

---

## Why JSONReader?

Most online JSON viewers act as cramped syntax debuggers cluttered with ads, trackers, and endless collapsible brackets. **JSONReader** inspects the actual shape of your JSON schema and automatically renders each data structure using the cleanest visual component—entirely inside your browser with **zero server uploads**.

---

## Key Features

- **Adaptive Recursive Rendering Engine**
  - **Hero & Metadata Extraction:** Automatically promotes root `title`, `name`, `display_name`, `bio`, `schema_version`, and `last_synced` fields into a clean document header.
  - **KPI Stat Cards:** Objects containing 2 or more numeric values automatically render as scannable, tabular-numeral metric cards.
  - **Responsive Auto-Stacking Tables:** Uniform flat object arrays render as scrollable tables that stack into mobile-friendly rows on viewports narrower than `640px`.
  - **Filterable Accordion Cards:** Rich, nested object arrays become expandable cards with auto-generated category filter pills (`status`, `category`, `visibility`, `type`, `role`, `mode`, `is_pinned`).
  - **Semantic Value Formatting:** Detects and formats clickable URLs, `mailto:` links, inline hex color swatches (`#3b5bdb`), copyable CLI command blocks, booleans, and `null` badges.
- **Four Ways to Load Data**
  1. **Local File Import & Global Drag-and-Drop:** Drop any `.json` file anywhere on the window or use the file picker via the HTML5 `FileReader` API (works 100% offline over `file://`).
  2. **URL & Query Parameter Loading:** Fetch remote CORS-enabled APIs or relative files via `?file=sample.json` / `?url=...` for shareable links.
  3. **Direct Raw JSON Paste:** Paste raw JSON directly into the modal with instant `JSON.parse()` syntax error feedback.
  4. **Built-in Sample & Session Restore:** Test immediately with an embedded showcase dataset or restore your previous cached file (`< 2.5 MB`) in one click.
- **Reader Controls & Raw Inspection**
  - Switch between **Human Readable** labels (`First Name`) and **`exact_json_keys`** (`first_name`).
  - Show or hide **Empty / Null** values across the entire document.
  - Expand or collapse all nested accordion cards at once.
  - Inspect or copy formatted raw JSON at the document, section, or individual card level (`{ } Raw`).
- **Mobile-First, Accessible & PWA-Ready**
  - Responsive down to `320px` viewports with a sticky glassmorphic navbar, scroll-spy section pills, print stylesheet, and flash-free Light/Dark theme persistence.

---

## Project Structure

```text
json-reader/
├── index.html            # Semantic HTML5 shell, SEO/OG metadata, modals & early theme script
├── styles.css            # CSS custom properties, responsive grids, glassmorphism & themes
├── app.js                # Recursive JSON parser, adaptive renderer, search & file loaders
├── sample.json           # Built-in showcase dataset powering ?file=sample.json
├── manifest.json         # Web App Manifest for standalone PWA installation
├── project-context.json  # Structured project metadata & architectural schema
├── robots.txt            # Search engine crawler directives
├── sitemap.xml           # XML sitemap for search indexing
├── LICENSE               # MIT License
└── README.md             # Project documentation
```

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `/` | Open and focus the live search bar across all sections, keys, and cards |
| `Esc` | Close active modal, clear search filter, or close the mobile menu |
| `Enter` / `Space` | Expand or collapse a focused item card |

---

## Quick Start

No build step, bundler, or `npm install` required:

```bash
git clone [https://github.com/asad-ali-sajjad/json-reader.git](https://github.com/asad-ali-sajjad/json-reader.git)
cd json-reader
```

- **Offline Mode:** Open `index.html` directly in any browser to use drag-and-drop, file import, and raw paste without a local server.
- **Local Server Mode (for `?file=` URL loading):** Serve the folder with any static server:
  ```bash
  npx serve .
  # or
  python -m http.server 8080
  ```

---

## Architecture & Privacy

- **Zero Runtime Dependencies:** Built strictly with standard browser APIs (`FileReader`, `Fetch`, `URLSearchParams`, `IntersectionObserver`, `Clipboard`, `localStorage`).
- **100% Client-Side Privacy:** Your JSON files never leave your device. No analytics, cookies, or external API calls are made unless you explicitly load a remote URL.

---

## License

Released under the [MIT License](LICENSE) © 2026 [Asad Ali Sajjad](https://asad-ali-sajjad.me).