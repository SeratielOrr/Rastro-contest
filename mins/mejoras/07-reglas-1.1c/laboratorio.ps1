# P1 · 07 · Reproduce la puerta 1.1c (= 1.1b + mezcla_miedo 0.5) en un laboratorio fuera del repo (no toca el worktree ni los archivos de mins/).
# Uso:  pwsh -File mins/mejoras/07-reglas-1.1c/laboratorio.ps1 [-Red]
#   sin -Red: todo sale de la caché mins/raw (N5, sin red). Con -Red: pide a Snap lo que falte (SubQ 2 y SubQ 3; nunca «SubQ»).
param([switch]$Red, [string]$Lab = "$env:TEMP/opencode/p1/lab-11c")
$ErrorActionPreference = 'Stop'
$W = (Resolve-Path "$PSScriptRoot/../../..").Path
if (Test-Path $Lab) { Get-ChildItem $Lab -Recurse -Attributes ReparsePoint -ErrorAction SilentlyContinue | % { $_.Delete() }; Remove-Item -Recurse -Force $Lab }
robocopy $W $Lab /E /XJ /XD .git node_modules ciudad (Join-Path $W 'mins\raw') /NFL /NDL /NJH /NJS /NP /MT:16 | Out-Null
if (Test-Path "$Lab/mins/raw") { Remove-Item -Recurse -Force "$Lab/mins/raw" }   # nunca una copia: la caché es un enlace
New-Item -ItemType Junction -Path "$Lab/mins/raw" -Target "$W/mins/raw" | Out-Null
New-Item -ItemType Junction -Path "$Lab/rastro-app/node_modules" -Target "$W/rastro-app/node_modules" | Out-Null
# medir-1b necesita mins/corridas de 0.2 (caché sin versionar; ver T01.md). Se toma del worktree de mins-1-0 si falta.
if (-not (Test-Path "$Lab/mins/corridas/bolsillo-10000/fenotipos.jsonl")) { robocopy "$W/../mins-1-0/mins/corridas" "$Lab/mins/corridas" /E /XC /XN /XO /NFL /NDL /NJH /NJS /NP | Out-Null }
cd $Lab
Copy-Item mins/mejoras/07-reglas-1.1c/reglas-1.1c.json mins/reglas-1.1c.json -Force
node -e "import('./mins/mejoras/05-reglas-1.1b/aplicar.mjs').then(m=>{const fs=require('fs');for(const f of Object.keys(m.PARCHES))fs.writeFileSync(f,m.aplicar(f,fs.readFileSync(f,'utf8')))})"
# Control: con reglas 1.1 los parches no cambian nada
$env:MINS_REGLAS='1.1'; node mins/scripts/zona.mjs | Out-Null
"control 1.1 zona.jsonl " + ((Get-FileHash mins/corridas-1.1/bolsillo-10000/zona.jsonl).Hash -eq (Get-FileHash "$W/mins/corridas-1.1/bolsillo-10000/zona.jsonl").Hash)
$env:MINS_REGLAS='1.1c'
node mins/harness.mjs --reglas 1.1c --sin-red | Out-Null
node mins/scripts/zona.mjs | Out-Null; node mins/scripts/trabajo.mjs | Out-Null; node mins/scripts/medir-11.mjs
$env:MINS_PLANTILLA='P1'; $env:MINS_P03='P34'; $env:MINS_JOV='0'; $env:MINS_B='2'; $env:MINS_TOPE='5000'
$a = @(); if ($Red) { $a = @('--red') }
node mins/scripts/fase3-reglas03.mjs @a; if ($Red) { node mins/scripts/fase3-reglas03.mjs }
$env:MINS_MUESTRA='replica'; node mins/scripts/fase3-reglas03.mjs @a; if ($Red) { node mins/scripts/fase3-reglas03.mjs }
Remove-Item Env:MINS_MUESTRA
node mins/scripts/concordancia-a.mjs mins/corridas-1.1c --formas=P34-b2 | Out-Null
node mins/scripts/concordancia-a.mjs mins/corridas-1.1c --replica --formas=P34-b2 | Out-Null
"listo: $Lab/mins/corridas-1.1c"