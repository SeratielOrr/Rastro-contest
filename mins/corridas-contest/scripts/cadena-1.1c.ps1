$env:MINS_REGLAS = '1.1c'; $env:MINS_PLANTILLA = 'P1'; $env:MINS_CONTEST_REG = 'mins/corridas-contest/protocolo-contest-1.1c.json'
foreach ($c in 'bolsillo-placebo-1.1c', 'bolsillo-a-1.1c', 'bolsillo-b-1.1c') {
	# Disco compartido: no lanzar con menos de 1.5 GB libres (el 13-dic a las 19:13 el disco se llenó y cortó la corrida).
	$libre = (Get-PSDrive C).Free / 1GB
	if ($libre -lt 1.5) { "$c NO SE LANZA: solo $([math]::Round($libre,2)) GB libres $(Get-Date -Format o)"; exit 7 }
	"$c inicio $(Get-Date -Format o) libre GB $([math]::Round($libre,2))"
	node mins/corridas-contest/scripts/corrida.mjs --corrida $c --red *>> "mins/corridas-contest/logs/$c.out"
	"$c fin $(Get-Date -Format o) exit $LASTEXITCODE"
	if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}