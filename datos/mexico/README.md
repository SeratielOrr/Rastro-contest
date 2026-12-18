# datos/mexico

Datos públicos y agregados de México para calibrar a los Mins (item 238). El reporte con la lectura está en `mins/investigacion-mexico/REPORTE-238.md`; las fuentes, en `fuentes.md`.

## Lugares
| Lugar | Definición | Población 2020 | % |
|---|---|---:|---:|
| `cdmx` | entidad 09 completa | 9.2 M | 7.3 |
| `ciudad_grande` | localidades de 100,000 habitantes o más, fuera de la CDMX (130 ciudades) | 52.2 M | 41.4 |
| `ciudad_chica` | localidades de 2,500 a 99,999, fuera de la CDMX | 37.7 M | 29.9 |
| `rural` | localidades de menos de 2,500 | 26.9 M | 21.4 |

Son las mismas cuatro en el Censo (TAMLOC), la ENIGH y la ENDUTIH (tam_loc / TLOC 1, 2 + 3, 4). El INE solo distingue urbana y no urbana.

## Reproducir
```
python datos/mexico/scripts/censo2020_iter.py   # ~40 MB de descarga
python datos/mexico/scripts/enigh2024.py        # ~34 MB
python datos/mexico/scripts/endutih2024.py      # ~9 MB
python datos/mexico/scripts/prep2024.py         # ~47 MB
python datos/mexico/scripts/cuotas_mins.py      # sin red; lee tablas/
```
Requiere Python 3 con pandas y numpy. La caché va en `MX_CACHE` (por defecto `%TEMP%/mx-datos`). Cada script se detiene si no cuadra con la cifra oficial que comprueba (ver `tablas/*_origen.txt`).

## Carpetas
- `tablas/`: una tabla por fuente y variable, con columnas por lugar. Las de la ENIGH y la ENDUTIH traen `n_muestra`: si es menor de 30, la celda no es confiable.
- `cuotas/`: cuántos Mins por lugar, edad, sexo, alcaldía y decil, para 10,000 Mins (tres escenarios).
- `originales/`: PDF oficiales pequeños (sha256 en `fuentes.md`).
- `scripts/`: descarga, limpieza y resumen.
