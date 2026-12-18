# Páginas del informe imprimible por corrida

Medido el 15-dic-2026 sobre `contest` (cabeza final candidata, tras R08/H10/H11 y la
fusión de c/t15-rehash): para cada corrida empaquetada en `rastro-app/runs/` se armó el
informe completo (`buildFullReport`), se renderizó el HTML imprimible en inglés
(`standaloneInformeHTML` con `web/views/informe.css`), se imprimió a PDF con Chrome sin
ventana (`--headless=new --print-to-pdf --no-pdf-header-footer`) y se contaron las páginas
con `pdfinfo` (MiKTeX). Nada se escribió dentro de la corrida: los HTML y PDF quedaron en
un directorio temporal.

| Corrida | Páginas | PDF (KB) |
|---|---:|---:|
| bolsillo-a | 20 | 494 |
| bolsillo-a-1.0 | 15 | 414 |
| bolsillo-a-1.1c | 20 | 499 |
| bolsillo-b | 18 | 464 |
| bolsillo-b-1.1c | 16 | 430 |
| plausible-quick | 14 | 403 |
| seams-quick | 15 | 402 |
| tandas-quick | 18 | 449 |

Todas caen en el rango de 13 a 20 páginas. El conteo depende del navegador y de la
impresora de PDF (márgenes y fuentes): sirve como evidencia del orden de magnitud, no
como un número exacto reproducible byte a byte.