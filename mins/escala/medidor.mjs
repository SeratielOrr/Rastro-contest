// Se carga con «node --import mins/escala/medidor.mjs <script>». Al salir escribe la memoria pico del proceso según el sistema
// (process.resourceUsage().maxRSS, en kB; en Windows es PeakWorkingSetSize, el mismo contador que PeakWorkingSet64 de PowerShell).
// No se muestrea en intervalos: los scripts son síncronos y el bucle de eventos no correría el muestreo.
import { writeFileSync } from "node:fs";
const salida = process.env.ESCALA_MEDIDOR;
if (salida) process.on("exit", () => { const r = process.resourceUsage(), m = process.memoryUsage(); writeFileSync(salida, JSON.stringify({ maxRSS_kB: r.maxRSS, heapUsed: m.heapUsed, rss: m.rss, userCPU_us: r.userCPUTime, systemCPU_us: r.systemCPUTime })); });