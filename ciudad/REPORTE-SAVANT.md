# Reporte de Savant · Ciudad de 10,000 Mins (C01–C17)

Rama `ciudad-mins`. Solo C01–C17; no se tocó nada de C18–C30. La app no hace ninguna llamada a proveedores de modelos (cero inferencia), no se tocó `opencode auth` ni la cuenta SubQ, y no se publicó ni desplegó nada.

## Cómo abrir la ciudad

```powershell
cd rastro-app
npm ci --ignore-scripts
npm start
```

Luego abrir **http://127.0.0.1:4179/ciudad**. El botón «Recorrido hb17» lleva directo al caso de referencia. También se puede abrir un corte exacto, por ejemplo:
`http://127.0.0.1:4179/ciudad?caso=bolsillo&arm=B&dia=2&hilo=hb17&min=p03975` (Olga Soto 10 el día 2).

## Datos generados por script (regla de Alan)

Todos los datos de la ciudad salen de un script determinista con la semilla fija de la campaña (419). Ninguno está escrito a mano.

| Comando (dentro de `rastro-app`) | Qué hace |
|---|---|
| `npm run city:build` | Regenera los seis casos (mesa de 6, 90, 300, 1,000, 10,000 y 10,000 en México con lugares y roles) en `rastro-app/.city/<caso>/`: domicilios, índice por barrio, manzana y edificio para cada día, bandejas de cada Min, índice de difusión por hilo, rutas y recorrido de hb17. Guarda las huellas en `ciudad/datos/manifiesto.json`. |
| `npm run city:verify` | Genera dos veces, comprueba que ambas corridas son idénticas y coinciden con el manifiesto, y que la línea base del motor (C02) no cambió. |

La prueba `tests/city/build.test.ts` hace la misma comparación dentro de `npx vitest run`.

## Estado de las tareas

| Tarea | Estado | Nota |
|---|---|---|
| C01 Decisiones de Alan | **Parcial** | Valores provisionales en `ciudad/DECISIONES-PARA-ALAN.md`. Falta la revisión con Alan y la prueba de «se entiende en cinco segundos» con personas reales. |
| C02 Línea base | Hecha | `scripts/city-baseline.mjs` y `ciudad/referencia/linea-base.json`. Bolsillo A `bddcf165…`, B `adf06787…`. |
| C03 Contrato de la historia | Hecha | `src/city/history.ts`. |
| C04 Domicilio reproducible | Hecha | `src/city/address.ts`; el navegador usa la misma fórmula (probado en las 10,000 plazas). |
| C05 Bandejas | Hecha | `src/city/inbox.ts`. |
| C06 Ficha y recorrido | Hecha | `ciudad/C06-ficha-y-recorrido.md`: Joel, Alba y Olga en hb17. |
| C07 API local sin inferencia | Hecha | Solo `127.0.0.1`; ninguna operación llama a modelos. |
| C08 Índice y lecturas | Hecha | `src/city/store.ts`, `src/city/api.ts`; cortes por día y por salto. |
| C09 Conjunto isométrico original | Hecha | `web/city-draw.js`, todo con primitivas propias de Canvas 2D, sin imágenes externas. |
| C10 Ciudad de 10,000 | Hecha | 10 barrios × 10 manzanas × 10 edificios × 10 viviendas. |
| C11 Cámara, niveles y recorte | Hecha | Bandas de 14/36/72 px con histéresis del 12 %; recorte exacto por caja. |
| C12–C15 Paneles, búsqueda, reproducción y A/B | Hechas | Paneles Lugar, Min, Hilo, Ruta y Mercado; búsqueda por código o nombre; Volver; día y salto; comparación A/B. Revisadas con pruebas automáticas y capturas, no con usuarios. |
| C16 Enlace desde el informe de mercado | Hecha | «Ver en la ciudad» conserva variante, día y segmento. |
| C17 Validación | **Parcial** | Automatizada en las cinco escalas y medida en navegador sin interfaz (escritorio y móvil). Faltan teléfono real y tiempos de cuadro reales (ver abajo). |

## Pruebas y resultados reales (12 de diciembre de 2026, ~21:15)

| Prueba | Resultado |
|---|---|
| `npm run check` (tsc + biome) | Sin errores, 79 archivos |
| `npx vitest run` | 24 archivos, **299 de 299** |
| `npm run test:web` | **51 de 51** (incluye `city-web.mjs` y `city-a11y.mjs`) |
| `npm run city:verify` | Dos corridas idénticas y manifiesto coincide en los 5 casos; línea base idéntica |

Lo que cubre la validación (`tests/city/validate.test.ts`, 32 pruebas): cada ID resuelve a una vivienda única; la ciudad no altera los eventos del registro; las sumas por barrio, manzana y edificio coinciden con el motor en cada día y variante; todas las entregas sociales caen en alguna ruta; al retroceder desaparecen los eventos futuros; A/B conserva Min y día. Las 10,000 bandejas se consultan en menos de 2 s. Hay 36 (A) y 21 (B) entregas entre segmentos distintos.

Comprobaciones de referencia: hb17 (B) tiene 5 publicaciones y 12 entregas; el día 2 muestra 2 publicaciones y 3 entregas (Joel p00290, Alba p02081, Olga p03975). Bolsillo B: 6,583 alcanzados, 5,598 en silencio, 607 autores, 1,103 entregas sociales.

### Medición en navegador (Edge sin interfaz, `?medir`)

| Caso | Escritorio: edificios dibujados / recortados · figuras / puntos | Móvil: edificios / recortados · figuras / puntos |
|---|---|---|
| Mesa (6) | 1 / 0 · 6 / 0 | 1 / 0 · 6 / 0 |
| 90 | 9 / 0 · 90 / 0 | 9 / 0 · 50 / 40 |
| 300 | 30 / 0 · 178 / 120 | 21 / 9 · 58 / 140 |
| 1,000 | 66 / 34 · 170 / 490 | 46 / 54 · 54 / 302 |
| 10,000 | 153 / 847 · 177 / 1,180 | 71 / 929 · 54 / 443 |

- En ningún caso se dibujó un edificio completamente fuera de la ventana.
- Los topes de figuras se respetan: 180 en escritorio y 60 en móvil.
- Memoria JS: 7.8 MB en escritorio y 13 MB en móvil, tras recorrer los cinco casos.
- Primera vista: unos 20 ms por caso.
- **Advertencia honesta:** el navegador sin interfaz usa tiempo virtual, así que los tiempos por cuadro salieron en 0 ms y **no son una medición real**. El «móvil» es una ventana de 390×844 en escritorio, no un teléfono.

### Accesibilidad (`tests/city-a11y.mjs`)

Teclado (flechas, +, −, 0, Enter, Escape), movimiento reducido, texto al 200 % (tamaños en rem, controles que se acomodan) y etiquetas accesibles. Es una revisión estática del código y del CSS, no una prueba con lector de pantalla.

### Capturas

`ciudad/capturas/`: `01-ciudad.png` (10,000), `02-hb17-dia2-olga.png`, `03-hilo-hb17-dia2.png`, `04-mesa.png`.

## Tiempo y tokens

Trabajo hecho el 12 de diciembre de 2026, aproximadamente de la tarde a las 21:20, con varias pausas por reinicios del servidor. No tengo el conteo de tokens.
