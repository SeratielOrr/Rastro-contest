# Concurso (T19) · Arma y verifica los bundles 1.1c dos veces (fuente nueva cada vez) y compara el sha256 de cada archivo.
# Uso desde rastro-app: pwsh -File ../mins/corridas-contest/scripts/bundles-1.1c.ps1
$env:MINS_CONTEST_REG = 'mins/corridas-contest/protocolo-contest-1.1c.json'
$fallo = 0
foreach ($c in 'bolsillo-a-1.1c', 'bolsillo-b-1.1c') {
	$m = if ($c -like 'bolsillo-a*') { 'm2_anuncioA' } else { 'c_anuncioB' }; $l = if ($c -like 'bolsillo-a*') { 'A' } else { 'B' }
	$cr = git -C .. log -1 --format=%cI -- mins/corridas-contest/$c/decisiones.jsonl
	$h = @()
	foreach ($i in 1, 2) {
		Remove-Item -Recurse -Force "runs/$c", "../mins/corridas-contest/fuente-$c" -ErrorAction SilentlyContinue
		node ../mins/corridas-contest/scripts/bundle-fuente.mjs $c | Out-Null
		$rd = if ($c -eq 'bolsillo-a-1.1c') { '../mins/corridas-contest/r5/lecturas' } else { 'none' }
		$extra = if ($c -eq 'bolsillo-a-1.1c') { @('--project', '../mins/corridas-contest/r5-paquete/project', '--proposal', '../mins/corridas-contest/r5-paquete/proposal.json', '--check', '../mins/corridas-contest/r5/sector-check.json') } else { @() }
		node scripts/bundle.mjs build "../mins/corridas-contest/fuente-$c/corridas-1.1c" --id $c --message $m --exact "../mins/corridas-contest/$c/exacto.json" --readings $rd --created $cr --title "Bolsillo · ad $l · 10,000 Mins · rules 1.1c (contest)" @extra | Out-Null
		if ($LASTEXITCODE -ne 0) { $fallo = 1 }
		node scripts/bundle.mjs verify $c; if ($LASTEXITCODE -ne 0) { $fallo = 1 }
		$h += ((Get-ChildItem "runs/$c" -Recurse -File | Sort-Object FullName | ForEach-Object { "$($_.Name) $((Get-FileHash $_.FullName).Hash)" }) -join ';')
	}
	"$c dos construcciones iguales=$($h[0] -eq $h[1]) bundle.json $((Get-FileHash runs/$c/bundle.json).Hash.Substring(0,16))"
	if ($h[0] -ne $h[1]) { $fallo = 1 }
}
exit $fallo
