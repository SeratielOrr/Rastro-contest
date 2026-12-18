# Reporte 236-F4 · plan B híbrido (GH) · voz v2 · pasos 30/70
**Actualización (voz v2, bucle V1):** con maxLength 150 y la regla de hablar solo del tema decidido, las voces inválidas bajan de 8.8 % a **0.9 %** (2 de 227; meta ≤ 2 %: **pasa**) y N7 sube a **0.996**. Números en `numeros-fase-4-vozv2.json` y `tablas-fase-4-vozv2.md`; archivos con sufijo `-planB-hibrido-vozv2`. `ciegas/entrada.txt` se rehízo con las voces v2 (el juez no se corrió). Las tablas de abajo son de la v1.

**Plan B híbrido:** la puerta de la fase 3 pasó con GH (ciclo 8). Las decisiones de esta fase son de **GH**; los archivos llevan el sufijo `-planB-hibrido`. La versión anterior con GB se conserva como `-provisional-GB`, con sus números en `numeros-fase-4-provisional.json` y `tablas-fase-4-provisional-GB.md`.

| Criterio | GH (vigente) | GB (provisional anterior) | Meta |
|---|---|---|---|
| 1. Voz para todos los que publican | 227 publican; 207 con voz válida | 181; 166 | todos |
| 2. N7 (tema coincide) | **0.912** (207 de 227) | 0.933 | ≥ 0.85: **pasa** |
| 3. Voces inválidas | **8.8 %** (20) | 8.3 % | ≤ 2 %: **no pasa** |
| 4. Las decisiones no cambiaron | sha256 de `decisiones-GH.jsonl` igual antes y después | igual | sí |
| 5. Desacuerdo del panel | **0.024** | 0.012 | guardado |
| 6. `--sin-red` | mismo sha256 de las voces | igual | sí |
| 7. `ciegas/entrada.txt` y clave | con las voces de GH | — | sí |

Variedad (GH): {"textos":207,"distintos":1,"inicios_distintos":0.874,"jaccard_medio":0.03}.
Llamadas de la fase 4 (GH + GB): Savant 75; Snap 466. Topes: 250 y 1,500.

**Por qué hay voces inválidas (igual en GH y GB).** De 15: 4 pasan de 25 palabras (el esquema limita a 180 caracteres, que deja pasar 26 a 28 palabras); 8 críticas «por el precio» que Snap clasificó como «desconfianza» o «no me sirve»; 3 voces a favor que Snap leyó como «tiempo» o «esfuerzo», porque mencionan lo que ganan. Hipótesis: la frontera entre precio y desconfianza es difusa para un Min que dice «no sé si vale lo que cuesta». Mejora: `maxLength` de 150 y que el prompt pida nombrar el tema decidido con sus palabras.

Variedad (como M3): 166 textos, todos distintos; inicios distintos 0.92; Jaccard medio 0.033.

Falta o riesgo:
- **El juez a ciegas no se corrió**, como se pidió: está preparado en `mins/ciegas/entrada.txt` y lo lanza the coordinator. La clave está en `mins/ciegas/clave.json`.
- Todo cuelga de GB. Si la puerta pasa con otra forma, la voz se rehace con esa forma (la caché evita repetir lo que no cambie).

## Fallas y mejoras
- Falla: al recibir la orden de usar G corrí 1 lote de voz sobre G y lo cancelé al llegar la orden del bucle; quedó en `raw/` sin usarse (lo marca la huella con la forma).
- Mejora: el límite de palabras debe ir en el esquema y en la validación con el mismo número.
