# Shell, rooms and language (T06)

The shell is the bar at the top of every Rastro page. It links the six rooms, keeps the selected run (`?run=`) and language (`?lang=`), and marks that every person shown is synthetic.

## Files

| File | What it does |
|---|---|
| `web/shell.js` | Bar, run selector (from `/api/runs`), language switch, the two-lens toggle with its legend, the room loader, and the language engine (`t()`, translation of the legacy screens). One module, so every page loads one script. |
| `web/shell.css` | Bar styles and the shared tokens (`--rastro-*`) used by both lenses. |
| `web/shell.html` | The one page served for `/start`, `/project`, `/data`, `/report` and `/proof`. |
| `web/i18n/en.json` | English dictionary. The key is the Spanish string. |
| `web/views/<name>.js` | One module per room (fixed paths, `PLAN.md` §2.4). `_placeholder.js` is used until it exists. |
| `src/server/routes/pages.ts` | Serves the rooms, the aliases `/story` → today's `/` and `/city` → `/ciudad`, `/i18n/*`, `/views/*`. Exports `{ match, handle }` for T05's loader. |

`/` and `/ciudad` keep serving what they served before. I1 flips `/` to `/start` after G2.

## Rooms and fixed view paths

| Room | Route | View module | Built by |
|---|---|---|---|
| Start | `/start` | `web/views/start.js` | T10 |
| Project | `/project` | `web/views/project.js` | T09 |
| Country data | `/data` | `web/views/country.js` | T07 |
| City | `/story`, `/city` | legacy pages (`index.html`, `city.html`) | — |
| Report | `/report` | `web/views/report.js` | T08 |
| Savant proof | `/proof` | `web/views/proof2.js` | T12 |

## How to add a view

1. Create `web/views/<name>.js` with the fixed name of your room (table above). If `<name>.css` exists next to it, the shell loads it.
2. Export one function:

```js
// web/views/report.js
export function mount(root, ctx) {
	// root: the <main id="sh-main"> element, empty.
	// ctx: { room, run, lang, t, s, params }
	//   run    — the ?run= id or null (use the built-in example when null)
	//   lang   — "en" or "es"
	//   t(es, vars) — translate a Spanish string (see below)
	//   params — URLSearchParams of the page
	root.innerHTML = `<h1>${ctx.t("Informe del sector")}</h1>`;
}
```

3. It can be `async`. When it resolves, the page sets `body[data-ready="1"]` (tests wait for that). If the module is missing, the placeholder says which task builds it. If the module throws, the error is shown.
4. Links you write (`<a href="/city?min=…">`) do not need to carry `run` or `lang`: the shell adds them on click. To build one yourself, use `carry(href)` from `/shell.js`.
5. You can also `import { t, lang, carry, ROOMS } from "/shell.js"` in any module.

New rooms can write their strings directly in English and give the Spanish text through `ctx.lang`. If you write Spanish and wrap it in `t()`, add the English to `en.json`.

## How to add a string

- **In code:** wrap the Spanish text: `t("Ronda {n} de {m}", { n: 2, m: 4 })`. With `lang=es`, `t()` returns its argument with the values filled in, so Spanish screens stay byte-for-byte the same.
- **In `en.json`:** add `"Ronda {n} de {m}": "Round {n} of {m}"`. Placeholders whose name starts with `n` match numbers. Any other placeholder matches text, which is translated in turn.
- **Plurals:** `plural(count, "persona", "personas")` from `/shell.js`, with both forms in `en.json`.
- **Legacy screens** (Nimbo, Campaign, the isometric city, Proof, Notebook) are translated after rendering: a `MutationObserver` translates text nodes and the attributes `aria-label`, `title`, `placeholder`, `alt` through the same dictionary. A string with no entry stays Spanish, and the scan below catches it.
- **Do not translate data:** ad texts, quotes of simulated people, model outputs, proper names. Mark the element with `data-source-text` (or `lang="es"`), or register the values with `registerData(run)` / `registerSource([texts])` from `/shell.js` when you load them. The shell already treats `#headline`, `.quote`, `blockquote` and `[data-ad]` as source text. Add a small note with the class `sh-source-note` ("Source text in Spanish") when it helps.
- **Never** translate text that a model reads (fichas P3/P4, gate prompts, `campaignPrompt`). Those strings do not go through `t()`.

## Language order

`?lang=` in the URL → the server's pin (`RASTRO_LANG`, see below) → the last choice (localStorage `rastro.lang`) → `en`.

## How tests pin the language

- Existing suites import modules in Node, where `t()` always returns Spanish: they do not change.
- Browser tests start the server through `tests/shell-helpers.mjs`:

```js
import { pinLanguage, startServer } from "./shell-helpers.mjs";
pinLanguage("es"); // sets RASTRO_LANG=es; /i18n/config.json reports { pinned: true, lang: "es" }
const { base, close } = await startServer();
```

For a server started as a child process, set `RASTRO_LANG=es` in its environment. `startServer` mounts `routes/pages.ts` in front of the app, as T05's loader will.

- `tests/i18n-en.mjs` loads every room in `en`, walks the DOM and the main flows, and fails on any visible Spanish outside the allow-list (`tests/i18n-allow.json`).
## Running the T06 suites

```sh
node --test tests/shell.mjs      # bar on the seven routes, keyboard, focus, run in the URL, 390 px phone, contrast
node --test tests/i18n-en.mjs    # criterion A2.4: 0 visible Spanish strings in English across 18 flows
```

Both need Chrome (`CHROME_EXE` to override the path) and run as `npm run test:shell`. Each launch gets a free debugging port (`--remote-debugging-port=0`, read back from `DevToolsActivePort`) and a fresh temporary profile, so they never collide with another Chrome. Chrome is closed and its profile removed when the suite ends, on error and on Ctrl-C.

## How the English scan works

- `tests/i18n-flows.mjs` lists the flows (each room, the guided case, the 300 demo, Proof, Notebook, Campaign form, Campaign report with market, lab and compare, the city with tabs, drill-down, tour, search, layers, segments, places and roles, deep links and bad URLs).
- After each step, `tests/i18n-scan.mjs` walks the DOM (text nodes, `aria-label`, `title`, `placeholder`, `alt`, options, open dialogs, the page title and text drawn on canvas) and flags: accented words or ¿ ¡, Spanish function words, and dictionary keys left untranslated.
- Not counted: elements marked as source text, values registered with `registerData` (ad texts, headlines, Min quotes, model readings), and the names in `tests/i18n-allow.json`.
- To add a flow: append `{ name, path, ready, steps }` to `FLOWS`. A step is an expression run in the page.
