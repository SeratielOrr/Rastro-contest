// Mins (item 242, agregado de Alan: escala) · Prueba corta sin red ni modelo: arma el mundo y su red (makeWorld) a escala 1 (10,000)
// o 10 (100,000) y mide tiempo, memoria pico, aristas y bytes de las filas. No escribe nada en corridas. Uso: node mins/scripts/escala-prueba.mjs 10
import { generarMundo, fila } from "./mundo.mjs";
const esc = Number(process.argv[2] ?? 1), t0 = performance.now();
const w = generarMundo({ escala: esc, conRed: true });
const t1 = performance.now();
const filas = w.gente.map(fila);
let bytes = 0; for (const f of filas) bytes += Buffer.byteLength(JSON.stringify(f)) + 1;
const t2 = performance.now(), mem = process.memoryUsage();
console.log(JSON.stringify({ escala: esc, mins: filas.length, aristas: w.edges?.length ?? null, seg_mundo: +((t1 - t0) / 1000).toFixed(1), seg_filas: +((t2 - t1) / 1000).toFixed(1), mb_filas_mundo: +(bytes / 2 ** 20).toFixed(1), rss_mb: Math.round(mem.rss / 2 ** 20), heap_mb: Math.round(mem.heapUsed / 2 ** 20) }));