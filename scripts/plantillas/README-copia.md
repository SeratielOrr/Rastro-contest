## About this copy

This is a clean copy of a private working repository, made from internal snapshot `{{SOURCE_COMMIT}}`, without the original history: the copy's own git history starts at its first commit. [`scripts/exportar-limpio.mjs`](scripts/exportar-limpio.mjs) is the script that made it: it removes caches, credentials, personal paths and heavy files, and reports what it found. All simulated people, messages and notes are synthetic. Data under `datos/` are aggregated public statistics; see [`THIRD_PARTY.md`](THIRD_PARTY.md).

## The data archive

The heavy data is not in git. It ships as one asset of the `data-v1` release, `rastro-mins-archive.tar.gz`: the model response cache (`mins/raw`), the runs of rules versions 0.2 to 1.0 and other large saved files. The app and the replay of the example run work without it; the full test suite and some Mins checks need it. To restore it, download the asset from the repository's Releases page, put it in `release/` and run, from the repository root:

```sh
node scripts/fetch-archive.mjs
```

It checks `release/SHA256SUMS.txt` and unpacks the archive over this tree.

## Mins checks and PowerShell

The Mins checks that need no network, in bash / sh (rules version 0.9 shown):

```sh
node mins/scripts/revisar-reglas.mjs
MINS_REGLAS=0.9 node mins/scripts/revisar-reglas.mjs
MINS_REGLAS=0.9 node mins/scripts/medir-07.mjs
node mins/harness.mjs --sin-red --reglas 0.9
```

In PowerShell, `MINS_REGLAS=0.9 cmd` is not valid syntax:

```powershell
node mins/scripts/revisar-reglas.mjs
$env:MINS_REGLAS = "0.9"; node mins/scripts/revisar-reglas.mjs
$env:MINS_REGLAS = "0.9"; node mins/scripts/medir-07.mjs
Remove-Item Env:MINS_REGLAS
node mins/harness.mjs --sin-red --reglas 0.9
```

The harness compares the chosen rules against the 0.2 base run. That base run is generated, not versioned: if it is missing, the harness prints `requiere-datos` and skips only the 0.2 comparison. To have it, run once (a few minutes):

```sh
node mins/harness.mjs --sin-red --reglas 0.2
```
