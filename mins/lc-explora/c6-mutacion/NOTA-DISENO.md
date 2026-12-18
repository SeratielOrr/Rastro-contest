# C6 · Nimbo-style message mutation in the Mins' ledger — design note (not a run)

**Status:** design note only, as the P4 brief says. Exploration; no model calls; nothing here is a result. Tags: [F] read in the repo · [I] inferred · [P] proposed · [A] assumed.

## What exists today
- [F] `mins/scripts/difusion-10.mjs`: round 0 = the Min sees the ad with the attention probability of the formula; rounds 1–5 = a contact who reacted passes it on. What travels is **the ad itself, unchanged**. `difusion.jsonl` stores per Min only `vio_anuncio, oyo_de, ronda, capa, criticas_recibidas, contactos`. There is no text per hop.
- [F] The Nimbo evidence (`rastro-app/evidence/known`, `docs/auditoria/nimbo.md` row 7 "¿Dónde cambió la promesa?") is a separate, hand-built 1,105-post thread in which the promise is retold and drifts. It is the strongest saved long-context example, but it is not produced by the Mins.
- [I] So the Mins' ledger cannot carry "where did the promise change": with no retold text, there is nothing to find.

## Smallest honest version [P]
1. **One retelling per hop, by Snap, from a closed catalogue.** When Min *b* hears from *a*, *b* gets a short retold message chosen by Snap from a fixed list of variants of the ad's claims (e.g. "7-day trial" → "free week" → "free" → "no card needed" → "they don't charge"), conditioned on *a*'s retelling and *b*'s profile. A closed catalogue keeps it gradable and avoids free text drifting into invented claims.
2. **Store it.** Add `dicho` (variant id) and `dicho_de` (parent's variant) to each delivery row of `difusion.jsonl` (new file or new column; schema change → owner of the Mins diffusion and T05's bundle contract must agree).
3. **Key by script.** Every edge where `dicho != dicho_de` is a mutation; the first mutation on each path from an ad viewer is "where the promise changed". A script computes this exactly from the ledger.
4. **What the reader adds.** A script finds the edges. The full read is only useful if the question is open: "which claims are people repeating that the ad never made, who started them, and which segments believe them" across 10,000 rows + the ad text + the catalogue. That is the K3-like "find what nobody asked about" ground where T02's K3 passed.
5. **Rule check.** The retelling is a new Snap call per delivery (about the number of network deliveries in a run; bolsillo-a has deliveries at rounds 1–5) [A: same order as the 30,000 Snap calls per run]. It must pass the gate like any new rule (a rules version 1.2, full gate first, per STATUS "Rules changes still need a full gate first").

## Why not now
- It is a rules change (new Snap step, new ledger column) after G1: it needs the gate, the bundle contract, and the free window. It cannot be honest in the time left before G3.
- Without it, C3 (A/B) and C7 (position) here measure what the existing ledger can support.

## Test plan if picked up later [P]
Unit test: a 6-Min chain with one planted change of variant → the key lists exactly that edge. Integration: a 1,000-Min run with the catalogue; a long read asked "what claims are repeated that the ad never made" graded against the script's mutation list, with S/R/M as in LC-2.
