import { startServer } from "../../../rastro-app/tests/shell-helpers.mjs";
const s = await startServer();
for (const id of ["bolsillo-b","bolsillo-b","bolsillo-a","bolsillo-a-1.0"]) { const t=Date.now(); const r=await fetch(`${s.base}/api/report/${id}`); await r.text(); console.log(id, r.status, Date.now()-t, "ms"); }
await s.close(); process.exit(0);