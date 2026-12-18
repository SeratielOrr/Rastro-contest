# LC-2 log

One line per network step (written by correr.mjs) plus notes. Times UTC.

- 2026-12-13T21:33:37.440Z · piloto · controles: {"hechos":1,"llamadas":1,"malos":0,"sin_hacer":0}
- 2026-12-13T21:36:55.502Z · piloto · tareas: {"hechos":8,"llamadas":8,"malos":3,"sin_hacer":0}
- 2026-12-13T21:38:19.454Z · piloto · M-mapas: {"hechos":1,"llamadas":1,"malos":1,"sin_hacer":0}
- 2026-12-13T21:38:27.616Z · piloto · M-final: {"hechos":1,"llamadas":1,"malos":0,"sin_hacer":0}
- 2026-12-13T21:52:18.959Z · piloto · tareas: {"hechos":1,"llamadas":2,"malos":1,"sin_hacer":0}

## Pilot notes (R6-pilot, m2_anuncioA, rules 1.0; format only, not a result)

- 11 planned calls + 1 re-try of K1-L = 12 of 12. Accounts SubQ 3 / SubQ 2.
- K0-L: 1,690,580 input tokens, finish stop, 0 differences (one repeat; not a result).
- K1-L at 30 cells: max_tokens 16,000 then 32,000, both spent on reasoning, no answer. Compact encoding (620,612 tokens) answered but with no members. K1 cut to 15 cells; not re-tested (cap).
- K1-R, K1-R+ (8,000) and the M map (4,000) also stopped on reasoning; limits raised to 16,000 and 8,000.
- K2: L exact on 12 of 12 targets; R 0 exact, 12 real suffixes. K3 (3 seams): L 3 of 3, R 2 of 3, precision 1 for both. Pilot numbers are debugging only.
- Row order: hash order kept (see protocol piloto_decisiones).

## Orders

- 2026-12-13 ([internal message], Alan via coordinator): no spend cap and no permission needed for Savant/Snap on SubQ 2 and SubQ 3 after the promotion; SubQ stays forbidden; tokens and cost keep being logged. Effect on LC-2: call counts are still capped by the frozen protocol (R6 600 short, R6+R7 92 long) so the pre-registered design does not change; the estimated confirm load (about 25 long, about 515 short) fits. If a cap is reached, the stop is logged and the cap is raised by a dated entry in this log, never by editing the frozen protocol. The shared client experimento/scripts/api.mjs still refuses calls after experimento/config.json 'limite' (2026-12-14T01:59-06:00), and correr.mjs passes the same limit.
- 2026-12-13 correction (P3 B3b): the line above about raising a cap by a log entry is withdrawn. Caps live only in the protocol; a cap may be raised only to finish never-attempted calls, never to re-try an answer (protocol llamada.tope).
- 2026-12-13T23:06:26.243Z · confirmar · controles: {"hechos":10,"llamadas":17,"malos":5,"sin_hacer":0}
- 2026-12-13T23:18:44.914Z · confirmar · tareas: {"hechos":60,"llamadas":79,"malos":8,"sin_hacer":0}
- 2026-12-13T23:55:59.437Z · confirmar · M-mapas: {"hechos":320,"llamadas":388,"malos":130,"sin_hacer":0}
- 2026-12-13T23:59:05.393Z · confirmar · M-final: {"hechos":15,"llamadas":35,"malos":8,"sin_hacer":0}
- 2026-12-14T00:21:34.874Z · confirmar-v2 · controles: {"hechos":10,"llamadas":10,"malos":1,"sin_hacer":0}
- 2026-12-14T00:46:15.962Z · confirmar-v2 · tareas: 3 con 429, espera 30 s (ronda 1)
- 2026-12-14T00:51:54.723Z · confirmar-v2 · tareas: {"hechos":63,"llamadas":84,"malos":3,"sin_hacer":0,"rondas_429":1}
- 2026-12-14T00:51:55.722Z · confirmar-v2 · ALTO M-mapas: tope cortas 600: usadas 425, pide 320
- 2026-12-14T00:52:34.191Z · confirmar-v2 · Counter fix, not a cap raise: llamadas.json kept one 'R6+R7' counter for lc2-v1.1 and lc2-v2, so v2 stopped at 'cortas 425 + 320 > 600' although v2 itself had used 25 long and 45 short. Caps are per run in each protocol; the v1.1 usage (25 long, 380 short) moves to 'R6+R7 lc2-v1.1' and 'R6+R7' now counts v2 only. No frozen file changed; caps unchanged.
- 2026-12-14T01:16:38.518Z · confirmar-v2 · The disk filled up at about 18:55 CST (ENOSPC, other processes on the machine) and the run stopped during the K1-M maps. One raw file, 3d5e221d9917ea18f8d814c111b6f90a24b14b02d65ec55211ef32c3afc97a9e.json, was left at 0 bytes: the model answer was lost while writing, so nothing was ever recorded for that call. It is moved to mins/raw/_fallidas/ as '.enospc-vacio.json' and the call counts as never attempted (no recorded answer). All other 125 v2 raw files parse. The run is resumed with the same command; no frozen file changed.
- 2026-12-14T02:17:55.797Z · confirmar-v2 · M-mapas: 92 con 429, espera 30 s (ronda 1)
- 2026-12-14T02:34:46.855Z · confirmar-v2 · M-mapas: 27 con 429, espera 60 s (ronda 2)
- 2026-12-14T02:39:54.793Z · confirmar-v2 · M-mapas: 10 con 429, espera 120 s (ronda 3)
- 2026-12-14T02:46:49.692Z · confirmar-v2 · M-mapas: 5 con 429, espera 240 s (ronda 4)
- 2026-12-14T02:53:31.651Z · confirmar-v2 · M-mapas: 1 con 429, espera 300 s (ronda 5)
- 2026-12-14T02:58:36.512Z · confirmar-v2 · M-mapas: 1 con 429, espera 300 s (ronda 6)
- 2026-12-14T03:03:59.228Z · confirmar-v2 · M-mapas: {"hechos":419,"llamadas":760,"malos":90,"sin_hacer":0,"rondas_429":6}
- 2026-12-14T03:07:27.674Z · confirmar-v2 · M-final: 9 con 429, espera 30 s (ronda 1)
- 2026-12-14T03:09:10.119Z · confirmar-v2 · M-final: 5 con 429, espera 60 s (ronda 2)
- 2026-12-14T03:11:06.678Z · confirmar-v2 · M-final: 2 con 429, espera 120 s (ronda 3)
- 2026-12-14T03:13:11.359Z · confirmar-v2 · M-final: 2 con 429, espera 240 s (ronda 4)
- 2026-12-14T03:20:05.727Z · confirmar-v2 · M-final: {"hechos":33,"llamadas":77,"malos":0,"sin_hacer":0,"rondas_429":4}
