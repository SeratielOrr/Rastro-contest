# Concurso (T19) · Reconstruye los cinco bundles que entrega T19 con sus opciones originales y los verifica.
# Uso desde rastro-app: pwsh -File ../mins/corridas-contest/scripts/bundles-todos.ps1
$fallo = 0
function Build($id, $src, $msg, $exact, $readings, $title, $created, $reg, $extra) {
	if ($reg) { $env:MINS_CONTEST_REG = $reg } else { Remove-Item Env:MINS_CONTEST_REG -ErrorAction SilentlyContinue }
	$a = @('scripts/bundle.mjs', 'build', $src, '--id', $id, '--message', $msg)
	if ($exact) { $a += @('--exact', $exact) }
	if ($readings) { $a += @('--readings', $readings) }
	if ($title) { $a += @('--title', $title) }
	if ($created) { $a += @('--created', $created) }
	if ($extra) { $a += $extra }
	node @a | Out-Null
	if ($LASTEXITCODE -ne 0) { "build $id FALLO"; $script:fallo = 1 }
	node scripts/bundle.mjs verify $id; if ($LASTEXITCODE -ne 0) { $script:fallo = 1 }
}
# T05: bolsillo-a-1.0 (mismo comando que su reporte; created y title salen del git log y de la campaña)
Build 'bolsillo-a-1.0' '../mins/corridas-1.0' 'm2_anuncioA' $null $null $null $null $null
foreach ($c in 'bolsillo-a', 'bolsillo-b', 'bolsillo-a-1.1c', 'bolsillo-b-1.1c') {
	$v = if ($c -like '*-1.1c') { '1.1c' } else { '1.1' }
	$reg = if ($v -eq '1.1c') { 'mins/corridas-contest/protocolo-contest-1.1c.json' } else { $null }
	if ($reg) { $env:MINS_CONTEST_REG = $reg } else { Remove-Item Env:MINS_CONTEST_REG -ErrorAction SilentlyContinue }
	Remove-Item -Recurse -Force "../mins/corridas-contest/fuente-$c" -ErrorAction SilentlyContinue
	node ../mins/corridas-contest/scripts/bundle-fuente.mjs $c | Out-Null
	$m = if ($c -like 'bolsillo-a*') { 'm2_anuncioA' } else { 'c_anuncioB' }; $l = if ($c -like 'bolsillo-a*') { 'A' } else { 'B' }
	$cr = git -C .. log -1 --format=%cI -- "mins/corridas-contest/$c/decisiones.jsonl"
	# bolsillo-a-1.1c lleva la lectura R5 y el paquete de la ingesta (T09) con la verificación: /report da 36 de 36 desde los archivos.
	$extra = if ($c -eq 'bolsillo-a-1.1c') { @('--project', '../mins/corridas-contest/r5-paquete/project', '--proposal', '../mins/corridas-contest/r5-paquete/proposal.json', '--check', '../mins/corridas-contest/r5/sector-check.json') } else { @() }
	Build $c "../mins/corridas-contest/fuente-$c/corridas-$v" $m "../mins/corridas-contest/$c/exacto.json" $(if ($c -eq 'bolsillo-a-1.1c') { '../mins/corridas-contest/r5/lecturas' } else { 'none' }) "Bolsillo · ad $l · 10,000 Mins · rules $v (contest)" $cr $reg $extra
}
exit $fallo