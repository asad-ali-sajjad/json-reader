# JSONReader

**Read any JSON file cleanly** — a zero-dependency, 100% client-side interactive JSON document viewer built in a single self-contained HTML file.

🌐 **Live Demo:** [asad-ali-sajjad.me/json-reader](https://asad-ali-sajjad.me/json-reader/)  
⚡ **Instant Showcase:** [asad-ali-sajjad.me/json-reader/?file=sample.json](https://asad-ali-sajjad.me/json-reader/?file=sample.json)

---

## Why JSONReader?

Most online JSON viewers act as cramped syntax debuggers cluttered with ads and endless collapsible brackets. **JSONReader** inspects the actual shape of your JSON data and renders each structure using the cleanest visual component automatically—entirely inside your browser with **zero server uploads**.

## Key Features

- **Adaptive Recursive Rendering Engine**
  - **KPI Stat Cards:** Groups of numeric keys automatically render as tabular-numeral stat cards.
  - **Responsive Tables:** Uniform flat object arrays become scrollable tables (and stack cleanly on narrow mobile viewports).
  - **Filterable Accordion Cards:** Rich, nested object arrays render as expandable cards with auto-detected filter pills (`status`, `category`, `visibility`, `type`, `role`, `mode`, `is_pinned`).
  - **Smart Value Formatting:** Automatically detects and formats clickable URLs, `mailto:` links, hex color swatches (`#3b5bdb`), CLI command blocks with one-click copy, booleans, and `null` badges.
- **Three Friction-Free Input Methods**
  1. **Local File Import & Drag-and-Drop:** Fullscreen dropzone and native file picker using `FileReader` (works 100% offline over `file://`).
  2. **URL & Query Parameter Loading:** Fetch remote JSON or relative paths via `?file=sample.json` for shareable live links.
  3. **Direct Raw Paste:** Paste raw JSON text with instant syntax error diagnostics.
- **Reader Controls & Raw Inspection**
  - Toggle between **Human Readable** labels and **`exact_json_keys`**.
  - Toggle visibility of **Empty / Null** fields.
  - Inspect or copy formatted raw JSON at the document, section, or individual card level (`{ } Raw`).
- **Mobile-First & Accessible**
  - Responsive down to `320px` viewports with a sticky glassmorphic header, scroll-spy pill navigation, and flash-free Light/Dark theme persistence.

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `/` | Open and focus live search across keys, sections, and cards |
| `Esc` | Close active modal, clear search, or close mobile menu |
| `Enter` / `Space` | Expand or collapse a focused item card |

## Quick Start

No build step, bundler, or package installation required:

```bash
git clone [https://github.com/asad-ali-sajjad/json-reader.git](https://github.com/asad-ali-sajjad/json-reader.git)
cd json-reader