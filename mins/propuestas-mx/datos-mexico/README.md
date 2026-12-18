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
python datos/mexico/scripts/genero2024.py       # reusa la caché de la ENIGH
python datos/mexico/scripts/margen2024.py       # reusa la caché de la ENIGH
python datos/mexico/scripts/mezclas_dashboard.py  # sin red; ficha por lugar del dashboard
python datos/mexico/scripts/parametros_mins.py  # sin red; junta las tablas para los Mins
```
Requiere Python 3 con pandas y numpy. La caché va en `MX_CACHE` (por defecto `%TEMP%/mx-datos`). Cada script se detiene si no cuadra con la cifra oficial que comprueba (ver `tablas/*_origen.txt`).

## Carpetas
- `tablas/`: una tabla por fuente y variable, con columnas por lugar. Casi todas las de la ENIGH y la ENDUTIH traen `n_muestra`: si es menor de 30, la celda no es confiable. Cinco no lo traen: `enigh2024_alcanza_precio_por_lugar.csv`, `enigh2024_bienes_por_decil_nacional.csv`, `enigh2024_ocupacion_por_tramo_mins.csv`, `enigh2024_pobreza_ingreso_aprox_por_lugar.csv` y `enigh2024_vivienda_bienes_por_lugar.csv`. Para esas, el tamaño de muestra por lugar es el de hogares de `enigh2024_ingreso_hogar_por_lugar.csv` (`n_muestra_hogares`).
- `cuotas/`: cuántos Mins por lugar, edad, sexo, alcaldía y decil, para 10,000 Mins (tres escenarios). Sale de `scripts/cuotas_mins.py`, sin red y solo con `tablas/`.
- `dashboard/`: la ficha de cada lugar (`indicadores_por_lugar.json`) y las mezclas de ejemplo (`mezclas_ejemplo.csv`). Sale de `scripts/mezclas_dashboard.py`, sin red y solo con `tablas/`. La app usa una copia idéntica en `rastro-app/web/mx-indicadores-lugar.json`. La ficha de una mezcla es el promedio de los lugares ponderado por adultos: es una aproximación y no coincide exactamente con la cifra nacional de cada tabla.
- `originales/`: PDF oficiales pequeños (sha256 en `fuentes.md`).
- `scripts/`: descarga, limpieza y resumen.
