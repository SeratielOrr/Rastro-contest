import { mesaRun, verifyMesa } from "./contracts/verify.ts";
console.log(
	JSON.stringify({ mode: "fixture", case: mesaRun, ...verifyMesa() }, null, 2),
);
