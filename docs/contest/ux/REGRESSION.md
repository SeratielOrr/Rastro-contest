# Regression table · 142-row audit on `contest` (P2)

Rows of `docs/AUDITORIA-dashboards.md` §3, tested by the suites of its §2. Re-run on contest `47a97dc9` in this worktree. A row counts as passing only when its suite ran.

| Rows | Suite | Result | Rows status |
|---|---|---|---|
| Nimbo 1–50 | `tests/auditoria-nimbo.mjs`, `test:web`, vitest (via `node scripts/contest/verify-all.mjs --sin-mins`) | 25/25 · 71/71 · 435/435 | 50 / 50 |
| Campaña 1–35 | `tests/auditoria-campana.mjs`, `campaign:check` | 26/26 · exit 0 | 35 / 35 |
| Bolsillo 1–56 (browser) | `docs/auditoria/pruebas-ciudad/navegador.test.mjs`, `RASTRO_LANG=es`, own ports, `SHOTS_DIR` outside the repo | **93 of 93** | 56 / 56 |
| Bolsillo (no browser) | `api`, `nucleo`, `guia`, `documentacion` `.test.mjs` | 59 of 63; the 4 failures are all M-06 (datos/ docs, informative since G0, STATUS note 5) | — (M-06 is not one of the 142) |
| Bolsillo 57 "presentes" | — | does not exist (C18) | 0 / 1 |
| **Total** | | | **141 of 142** |

`verify-all --sin-mins` was green on every gating row; its only red was "git status clean", caused by my own untracked `docs/contest/ux/` during the run.

## Harness note for I1
[F] Since T06 made English the default, `navegador.test.mjs` **fails 53 of 93** unless the server is pinned to Spanish (its assertions are Spanish strings, e.g. "Día 14 de 14 (27 dic) · Nivel Ciudad"). It also uses fixed ports 4402/9444 and profile `chrome-ciudad`, shared by every worker: with another run alive all 93 were cancelled ("fetch failed"). Without `SHOTS_DIR` it rewrites tracked screenshots in `docs/auditoria/`. Command that gave 93/93 (the arranque profile was renamed in a temp copy):

```powershell
$env:RASTRO_LANG='es'; $env:CIUDAD_DIR=(Get-Location).Path; $env:CIUDAD_URL='http://127.0.0.1:4463'; $env:CDP_PORT='9463'; $env:SHOTS_DIR="$env:TEMP\aud-shots"
node --test docs/auditoria/pruebas-ciudad/navegador.test.mjs
```