# Proposals index (I1)

Rules: `TASKS/00-README-launch-order.md` §5 and I1 brief duty 6. **Standing go from Alan (13-dic):** value-adding proposals may be applied by I1 without asking, under the conditions in STATUS.md. **apply now** = meets every "apply" condition and the owner is free · **queue** = changes a rule, threshold, contract, model-facing text, public claim, or needs paid calls → the coordinator/Alan · **after** = feature after G3 or out of the design. I1 never approves the queue list itself.

| Id | Task | Title | Kind | Cost | Decision |
|---|---|---|---|---|---|
| T01-1 | T01 | `MINS_CORRIDAS_DIR` so the 0.5 checks can run in parallel | edits `mins/scripts/comun.mjs`, `harness.mjs` | 30 min | **after** · verify-all is about 5 min serial, so no need; touches existing `mins/` (owner: mins-1-0). |
| T04-1 | T04 | Replace the park sprites | assets (T06) | 2 h | **dropped** by D4 (Alan made them; licence granted). |
| T05-1 (1) | T05 | `bundle:*` scripts, `bundle-web` in test:web | package.json (I1) | 4 lines | **applied** `7b045351`. |
| T05-1 (2) | T05 | gzip `decisions.jsonl` | layout of the bundle contract | 1 h | **queue** (D7 size policy; changes the published layout). |
| T07-1 | T07 | Links into `/data` from Start, Report, Campaign | other owners' files | 10 min each | **apply now**, assigned: T10 (Start), T08 (Report footer), T06 (Campaign string). |
| T07-2 | T07 | Source metadata upstream (1.x sources in `fuentes.md`, WID licence, cp1252 origins) | `datos/` docs | 30 min | **apply now** for docs only, owner of `datos/` (with T04 finding); no figure changes. |
| T02-1 | T02 | Fifth LC-2 condition: agent with a lookup tool | new pre-registered task, calls | 2–3 h, ≤ 200 short calls | **queue** (protocol change after freeze). |
| T02-2 | T02 | Align RUNS.md R7 with the frozen protocol | plan text | minutes | **queue** (the coordinator owns RUNS.md). |
| T19-1 | T19 | Placebo ad for R8 | model-facing text | calls | **queue** (model-facing text). |
| P1-1 | P1 | Exact copula CDF for the zone draw → rules 1.1b (built and gated, both samples pass) | rule change | 1.1b gate done (2,976 Snap calls); Bolsillo 10k ≈ 30,000 calls | **approved by Alan** (13-dic «Sí, adoptar 1.1b») → applied `750f0b39`. |
| P1-2 | P1 | Education by place × age | rule + calibration | part of 1.1b | **approved** with P1-1 → applied `750f0b39`. |
| P1-3 | P1 | 26 of 39 source hashes match only as CRLF | gate files vs check | — | **applied, option B** `1d87f034`: `scripts/contest/source-hashes.mjs` in verify-all; no gate file changed. Option A (rewrite `fuentes_sha256`) would change the sha256 of gate files → not taken. |
| P1-4 | P1 | 30k/100k for small segments; pharmacy wording | run decision | — | **after** (scale run is D5's); wording "farmacias atendidas", not "farmacéuticos" → T16 claims ledger. |
| P1-5 | P1 | Financial inclusion layer (ENIF) | rule + ficha line | re-gate | **after**; the "not modelled" sentence → T16 (public text, Alan approves). |
| P1-6 | P1 | Fear habits: ENVIPE gives φ 0.33 → `mezcla_miedo` 0.5 (rules 1.1c, gate passed both samples) | rule change | gate done | **approved by Alan** («sí adopta la 1.1c») → applied `b28a03a5`. Contest rules = 1.1c. |
| P1-3 (update D) | P1 | T07 trace: 269/271 values match; 2 hand-typed literals in `medir-10.mjs` line 20 (ENIGH position 77.0/13.8/8.9 vs 77.2/13.9/8.9 from the tables); 4 definitions need an on-screen note | data provenance | 30 min | **routed**: the on-screen "how computed" notes → T07 (apply now, its files). The `medir-10.mjs` literal is an existing `mins/` file inside the gate's measures → **queue** (changing it moves a recorded medir-10 output); T07 shows the note instead. |
| T02-3 | T02 | Concurrency loss (48 × 429) → lc2-v2 registered before calls, fresh held-out data, ≤ 2 concurrent per account, reported next to v1.1 | new protocol version, calls | calls | **approved by the coordinator** (option B); v1.1 stays published. |
