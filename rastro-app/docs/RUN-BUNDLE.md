# Run bundle

One folder per run, `rastro-app/runs/<run-id>/`, so every room reads the same run. Contract: `spec/v1/contratos/run-bundle.schema.json` (`format: "run-bundle-1"`). Field dictionary with display labels: `src/bundle/dictionary.json`.

A bundled run replays without a key and without network. The routes only read files; they never simulate or call a model.

## Folder layout

```
runs/<id>/
  bundle.json            manifest: id, title, created, rules (+sha256), country pack (+sha256), seed, roles mode, size,
                         message(s), mode, source, files (path, bytes, sha256), health checks, reads, protocol commits
  decisions.jsonl        one row per Min, sorted by min_id (keys: see the dictionary below)
  diffusion.jsonl        one delivery per reached Min: {round, from, to, layer}; round 0 = saw the ad, from = null
  exact.json             exact aggregates by script (byte copy of the Mins exacto.json; Spanish keys as written)
  index/segments.json    row positions per segment: dims.<dim>.<value> and the 40 fixed segments S01–S40 of exact.json
  population.json        counts of the Mins (place, position, sector, household, colony, stratum, quintile) and the layer checks
  proposal.json          proposal card, message, quotes, objection catalogue
  readings/*.json        model reads (byte copies) and their comparison
  receipts/*.json        one receipt per read: model, status, request and response sha256, token usage, source
```

`bundle.json` is not listed in its own `files`. Every other file is, and `verify` fails on unlisted files.

## Commands

```sh
node scripts/bundle.mjs build ../mins/corridas-1.0 --id bolsillo-a-1.0   # [--message m2_anuncioA] [--exact <file>] [--readings <dir>|none] [--receipts <fp,fp>] [--title] [--mode] [--created]
node scripts/bundle.mjs verify bolsillo-a-1.0                             # recomputes every sha256, checks the schema; exit 1 on any problem
node scripts/bundle.mjs diff bolsillo-a-1.0 bolsillo-b                    # rules, pack, seed, roles, size, mode, message, proposal, health, protocol and files that changed
```

`build` is deterministic: `created` is the commit time of the Mins decisions, not the build time, and all lists are sorted. Building twice gives the same sha256 for every file (criterion A2.3, tested in `tests/bundle.test.ts`). `RASTRO_RUNS_DIR` points both the script and the server to another runs folder.

## Field dictionary

Rows keep the values the pipeline wrote (Spanish codes and names). Keys are English. Show values with `labels.<map>[value].en` or `.es` from `src/bundle/dictionary.json`.

### decisions.jsonl

| key | source (Mins run) | type | labels |
|---|---|---|---|
| min_id | `decisiones.jsonl` min_id | string | |
| reaction, p_reaction | reaction, p_reaction | string, map | reaction |
| intent | intent | 0–1 (formula + 2 × Snap, then the money lock) | |
| intent_snap, intent_formula | intent_snap, intent_formula | 0–1 | |
| can_afford | le_alcanza | boolean | |
| gap, p_gap | hueco, p_hueco | string, map | gap |
| change, p_change | cambio, p_cambio | string, map | change |
| trusts | cree | string | trusts |
| recommend | recomienda | 0–1 | |
| stratum, household_type, minors, age | estrato, tipo_hogar, menores, edad | int, string, int, int | household_type |
| available_mxn, income_mxn | disponibleMXN, ingresoMXN | number | |
| age_weight | `peso-edad.json` | number (Census pyramid weight used by every exact average) | |
| income_quintile | computed as in `informe-sector-10.mjs` | Q1–Q5 | |
| place, state, position | `trabajo.jsonl` lugar, estado_nombre, posicion | string | place, position |
| sector, division, occupation, occupation_code | sector_nombre, division_nombre, oficio_nombre, oficio | string or null (null = not in paid work) | sector, division, occupation |
| colony, stopped_buying_online | colonia, habitos.dejo_comprar_en_linea | string, boolean | colony |
| saw_ad, heard_from, round, layer | `difusion.jsonl` vio_anuncio, oyo_de, ronda, capa | boolean, string/null, int/null, string/null | layer |
| critiques_received, contacts | criticas_recibidas, contactos | int | |
| zone, rare_case, trusts_prosecutor, internet | `zona.jsonl` (rules 1.1+ only) | optional | zone |

### diffusion.jsonl

| key | source | type |
|---|---|---|
| round | ronda | int, 0 = saw the ad |
| from | oyo_de | min_id or null |
| to | min_id | min_id |
| layer | capa | string or null (labels: layer) |

### Segments

`index/segments.json` has `dims` (sector, division, position, income_quintile, place, household, colony, online, state, gap, change, reaction, and zone in 1.1) with the same value names as `exact.json`, and `segments` S01–S40 (the fixed list of `informe-sector-10.mjs`). `build` fails if a fixed segment's row count differs from `exact.json`.

## Routes

All `GET`. Errors are `{ "error": "<English sentence>" }` with 404 (unknown run, Min, reading or route) or 400 (bad parameter). Response shapes are `$defs` in the schema.

| route | returns | example |
|---|---|---|
| `/api/runs` | `runList` | `{"runs":[{"id":"bolsillo-a-1.0","size":10000,"rules":"1.0",...}]}` |
| `/api/runs/:id` | `bundle.json` | `/api/runs/bolsillo-a-1.0` |
| `/api/runs/:id/exact` | `exact.json`, `ETag` = its sha256 | `/api/runs/bolsillo-a-1.0/exact` |
| `/api/runs/:id/decisions?segment=&min=&limit=` | `decisionsPage`: 100 rows by default, at most 1000; `min` is the cursor (rows after that min_id); `next` is the cursor for the next page or null | `/api/runs/bolsillo-a-1.0/decisions?segment=S01&limit=20`, `?segment=place:rural&min=MIN-0419-00950` |
| `/api/runs/:id/min/:minId` | `minCard`: the row, its fixed segments, the delivery it received and the ones it sent | `/api/runs/bolsillo-a-1.0/min/MIN-0419-00026` |
| `/api/runs/:id/readings/:name` | one reading file | `/api/runs/bolsillo-a-1.0/readings/salida-L` |
| `/api/runs/:id/receipts` | `receiptList` | `/api/runs/bolsillo-a-1.0/receipts` |

## Add a route (T07–T13)

`src/server/http.ts` mounts every module in `src/server/routes/` that exports `match` and `handle`. Files starting with `_` are helpers and are not mounted. You do not edit `http.ts`.

```ts
// src/server/routes/report.ts
import { type RouteContext, sendJSON } from "./_loader.ts";

export function match(path: string, method: string) {
	return method === "GET" && path.startsWith("/api/report/");
}

export function handle({ res, path, query }: RouteContext) {
	if (!/^\/api\/report\/[\w.-]+$/.test(path)) return sendJSON(res, { error: "Unknown route" }, 404);
	sendJSON(res, { run: path.slice(12), lang: query.get("lang") ?? "en" });
}
```

Routes are tried in file-name order after the POST routes and before the existing GET routes and static files, so pick a path prefix nobody else uses. The server already sets the security headers and rejects non-local origins before a route runs.

## Bundles in the repo

| id | from | rules | Mins | message |
|---|---|---|---|---|
| `bolsillo-a-1.0` | `mins/corridas-1.0`, `mins/1.0/informe-sector/m2_anuncioA` | 1.0 | 10,000 | `m2_anuncioA` |

The 1.0 receipts come from `comparacion-largo-corto.json` (status and tokens): the raw Savant responses for those reads are not in `mins/raw`, so model, request and response hashes are null. New runs that go through `mins/scripts/red.mjs` can pass their fingerprints with `--receipts`.