# T18 · Laboratorio de 1.1mx fuera del repo (no toca el worktree ni los archivos existentes de mins/).
# Uso:  pwsh -File mins/propuestas-mx/roles-1.1mx/laboratorio.ps1 [-Base 1.1|1.1c] [-Red] [-Lab <carpeta>] [-SoloCapa] [-DiezMil]
#   sin -Red: todo sale de la caché mins/raw (sin red). Con -Red: pide a Snap lo que falte (SubQ 2 y SubQ 3; nunca «SubQ»).
#   -DiezMil: además, bolsillo-a con 10,000 Mins (diez-mil, difusión, informe por sector) y la comparación con 1.1 (protocolo → corrida_10000).
#   -SoloCapa: construye la capa (controles neutral y 1.1mx) y mide los roles, sin la puerta.
param([switch]$Red, [switch]$SoloCapa, [switch]$DiezMil, [ValidateSet('1.1','1.1c')][string]$Base = '1.1', [string]$Lab = "$env:TEMP/opencode/t18/lab")
$V = @{ '1.1' = '1.1mx'; '1.1c' = '1.1c-mx' }[$Base]   # variante: 1.1mx (sobre 1.1) o 1.1c-mx (sobre 1.1c, reglas del concurso)
$ErrorActionPreference = 'Stop'
$W = (Resolve-Path "$PSScriptRoot/../../..").Path
$A = "mins/propuestas-mx/roles-1.1mx"
if (Test-Path $Lab) { Get-ChildItem $Lab -Recurse -Attributes ReparsePoint -ErrorAction SilentlyContinue | % { $_.Delete() }; Remove-Item -Recurse -Force $Lab }
robocopy $W $Lab /E /XJ /XD .git node_modules ciudad (Join-Path $W 'mins\raw') /NFL /NDL /NJH /NJS /NP /MT:16 | Out-Null
if (Test-Path "$Lab/mins/raw") { Remove-Item -Recurse -Force "$Lab/mins/raw" }   # la caché es un enlace, nunca una copia
New-Item -ItemType Junction -Path "$Lab/mins/raw" -Target "$W/mins/raw" | Out-Null
New-Item -ItemType Junction -Path "$Lab/rastro-app/node_modules" -Target "$W/rastro-app/node_modules" | Out-Null
# medir-1b necesita mins/corridas de 0.2 (caché sin versionar; ver docs/contest/reports/T01.md). Se toma del worktree de mins-1-0 si falta.
if (-not (Test-Path "$Lab/mins/corridas/bolsillo-10000/fenotipos.jsonl")) { robocopy "$W/../mins-1-0/mins/corridas" "$Lab/mins/corridas" /E /XC /XN /XO /NFL /NDL /NJH /NJS /NP | Out-Null }
Set-Location $Lab
Remove-Item Env:MINS_ROLES, Env:MINS_MUESTRA, Env:MINS_PLANTILLA, Env:MINS_P03, Env:MINS_JOV, Env:MINS_B, Env:MINS_TOPE -ErrorAction SilentlyContinue
node "$A/construir.mjs" | Out-Null
Copy-Item "$A/reglas-$V.json" "mins/reglas-$V.json" -Force
node -e "import('./$A/aplicar.mjs').then(m=>{const fs=require('fs');for(const f of Object.keys(m.PARCHES))fs.writeFileSync(f,m.aplicar(f,fs.readFileSync(f,'utf8')))})"
# Control 1: reglas base con los scripts parcheados = corridas de la base del repo (mismos sha256).
Move-Item "mins/corridas-$Base" "mins/corridas-$Base-ref"
$env:MINS_REGLAS = $Base
node mins/harness.mjs --reglas $Base --sin-red | Out-Null
node mins/scripts/zona.mjs | Out-Null; node mins/scripts/trabajo.mjs | Out-Null
node "$W/$A/comparar-control.mjs" "mins/corridas-$Base-ref" "mins/corridas-$Base" "control-$Base"
# Control 2: reglas $V con MINS_ROLES=neutral = corridas de la base (archivos de datos; los manifiestos solo cambian en reglas y sha256_reglas).
$env:MINS_REGLAS = $V; $env:MINS_ROLES = 'neutral'
node mins/harness.mjs --reglas $V --sin-red | Out-Null
node mins/scripts/zona.mjs | Out-Null
Move-Item "mins/corridas-$V" "mins/corridas-$V-neutral"
node "$W/$A/comparar-control.mjs" "mins/corridas-$Base-ref" "mins/corridas-$V-neutral" control-neutral
Remove-Item Env:MINS_ROLES
# Variante (modo mx, el de las reglas).
$env:MINS_REGLAS = $V
node mins/harness.mjs --reglas $V --sin-red   # medir_10 falla su prueba «igual a 0.9»: esperado, 1.1mx cambia hogares y fenotipo
node mins/scripts/zona.mjs | Out-Null; node mins/scripts/trabajo.mjs | Out-Null
node mins/scripts/medir-11.mjs | Select-Object -Last 3
node "$W/$A/medir-roles.mjs" $Lab $Base
if ($SoloCapa) { "capa lista: $Lab/mins/corridas-$V"; exit 0 }
$env:MINS_PLANTILLA='P1'; $env:MINS_P03='P34'; $env:MINS_JOV='0'; $env:MINS_B='2'; $env:MINS_TOPE='5000'
$a = @(); if ($Red) { $a = @('--red') }
node mins/scripts/fase3-reglas03.mjs @a; if ($Red) { node mins/scripts/fase3-reglas03.mjs }
$env:MINS_MUESTRA='replica'; node mins/scripts/fase3-reglas03.mjs @a; if ($Red) { node mins/scripts/fase3-reglas03.mjs }
Remove-Item Env:MINS_MUESTRA
node mins/scripts/concordancia-a.mjs "mins/corridas-$V" --formas=P34-b2 | Out-Null
node mins/scripts/concordancia-a.mjs "mins/corridas-$V" --replica --formas=P34-b2 | Out-Null
node "$W/$A/puerta.mjs" $Lab $Base
if ($DiezMil) { Remove-Item Env:MINS_P03, Env:MINS_JOV, Env:MINS_B -ErrorAction SilentlyContinue; $env:MINS_TOPE='31000'
	$vs = @($V); if ($Base -ne '1.1') { $vs = @($Base, $V) }   # 1.1c no tiene corrida de 10,000 en el repo: se corre también la base
	foreach ($v in $vs) { $env:MINS_REGLAS = $v
		node mins/scripts/diez-mil.mjs --mensaje m2_anuncioA @a; if ($Red) { node mins/scripts/diez-mil.mjs --mensaje m2_anuncioA }
		node mins/scripts/difusion-10.mjs --mensaje m2_anuncioA | Out-Null; node mins/scripts/informe-sector-10.mjs --mensaje m2_anuncioA | Out-Null }
	node "$W/$A/comparar-sector.mjs" $Lab $Base | Out-Null; if ($Base -eq '1.1') { node "$W/$A/sensibilidad-cuida.mjs" $Lab | Out-Null } }
"listo: $Lab/mins/corridas-$V"
