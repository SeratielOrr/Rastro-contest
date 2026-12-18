// P3 red team: readings designed to slip through the T08 claim checker.
// Each "hole" test asserts today's behaviour (verified) and is a finding, not an endorsement:
// the last line of each says what the checker fails to bind.
import { beforeAll, describe, expect, it } from "vitest";
import { checkRun } from "../src/report/room.ts";
import { loadRun, type RunData } from "../src/report/load.ts";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { goodReading, miniId as id, writeMiniRun } from "./report-fixtures.ts";

let run: RunData;
beforeAll(() => {
  const { dir } = writeMiniRun();
  // An extra project file where one quote appears twice, in two different statements.
  writeFileSync(
    join(dir, "project", "doble.txt"),
    ["No compartimos tus datos sin permiso escrito.", "Si compartimos tus datos con socios de marketing."].join("\n") + "\n",
  );
  run = loadRun(dir);
});

const swap = (cid: string, patch: Record<string, unknown>) => {
  const r = goodReading();
  r.claims = r.claims.map((c) => (c.id === cid ? { ...c, ...patch } : c)) as typeof r.claims;
  return r;
};
const claimOf = (reading: unknown, cid: string) => checkRun(run, reading).claims.find((c) => c.id === cid);

describe("P3 red team · checker holes (fixtures stay in the suite)", () => {
  it("F1 · a real Min from the right segment but with a different gap is withheld", () => {
    // id(8) is in SEC02 (farm) but its gap is sin_tiempo, not precio.
    const c = claimOf(swap("C2", { min_ids: [id(1), id(8)] }), "C2");
    expect(c?.status).toBe("withheld");
    expect(c?.reasons.join(" ")).toContain("has gap sin_tiempo, not precio");
  });

  it("F2 · HOLE · a real chain whose say names a different target is verified", () => {
    // 1 -> 2 -> 3 is a real path, all in the farm sector, but the sentence says it reached the shop sector.
    const c = claimOf(
      swap("C4", { say: "The proposal reached the shop sector through this chain." }),
      "C4",
    );
    expect(c?.status).toBe("verified"); // finding: chain checks the ids, never the sentence
  });

  it("F3 · HOLE · a quote that exists twice is verified at the line of the wrong statement", () => {
    // "compartimos tus datos" is verbatim on line 1 (no sharing without permission)
    // and on line 2 (sharing with marketing partners). Cited at line 1, the say is about marketing.
    const c = claimOf(
      swap("C5", {
        quote: { file: "doble.txt", line: 1, text: "compartimos tus datos" },
        say: "The project admits it shares data with marketing partners.",
      }),
      "C5",
    );
    expect(c?.status).toBe("verified"); // finding: substring match cannot tell the two occurrences apart
  });

  it("F4 · HOLE · a compare whose exact direction is the opposite of the measured difference is verified", () => {
    // Craft exact.json so the rounded values say SEC02 > SEC03 by 0.0001, while the rows say the opposite.
    const por = (run.exact as unknown as { por: Record<string, Record<string, Record<string, number>>> }).por;
    // noUncheckedIndexedAccess: an index read is possibly undefined; the guard below is the test's own check.
    const agro = por.sector?.["Agricultura, ganadería, forestal, pesca y caza"];
    const shop = por.sector?.["Comercio al por menor"];
    if (!agro || !shop) throw new Error("fixture sectors changed");
    agro.adopcion = 0.3001;
    shop.adopcion = 0.3;
    const c = claimOf(
      swap("C1", { a: "SEC02", b: "SEC03", direction: "higher", say: "Farm workers are more willing to try it than shop workers." }),
      "C1",
    );
    expect(c?.status).toBe("verified"); // finding: the noise test checks p and the interval, never its sign against direction
    expect((c?.evidence.diff as number) < 0).toBe(true);
  });

  it("F5 · an advice whose because-claims are true but unrelated is withheld", () => {
    // C6 is a true level claim about SEC03; it does not address mas_barato nor cite a gap it covers.
    const c = claimOf(swap("C7", { because: ["C6"] }), "C7");
    expect(c?.status).toBe("withheld");
    expect(c?.reasons.join(" ")).toContain("no claim in because supports");
  });
});
