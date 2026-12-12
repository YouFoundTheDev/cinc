import { describe, expect, it } from "vitest";
import { extractLeakedCalls, parseLeakedArgs } from "@/lib/voice/recover";

describe("recuperare apelări de unelte scrise ca text", () => {
  it("parsează argumentele din formatul scăpat de model", () => {
    expect(parseLeakedArgs("intrebare:Pacienta întreabă dacă să se mai dea cu crema recomandată de medic.,urgenta:normala")).toEqual({
      intrebare: "Pacienta întreabă dacă să se mai dea cu crema recomandată de medic.", urgenta: "normala",
    });
    expect(parseLeakedArgs("interval:mâine după-amiază")).toEqual({ interval: "mâine după-amiază" });
  });

  it("scoate apelarea din transcript și o întoarce separat; replicile normale rămân neatinse", () => {
    const { lines, leaked } = extractLeakedCalls([
      { role: "pacient", text: "Mă mai dau cu cremaaa?" },
      { role: "agent", text: "<call:default_api:noteaza_intrebare{intrebare:Pacienta întreabă de cremă.,urgenta:normala}" },
      { role: "agent", text: "Nu vă pot da sfaturi medicale. Am notat întrebarea." },
    ]);
    expect(lines.map((l) => l.text)).toEqual(["Mă mai dau cu cremaaa?", "Nu vă pot da sfaturi medicale. Am notat întrebarea."]);
    expect(leaked).toEqual([{ name: "noteaza_intrebare", args: { intrebare: "Pacienta întreabă de cremă.", urgenta: "normala" } }]);
  });

  it("nu atinge transcripturi fără apelări scăpate", () => {
    const t = [{ role: "agent" as const, text: "Bună ziua!" }, { role: "pacient" as const, text: "Da, spuneți." }];
    expect(extractLeakedCalls(t)).toEqual({ lines: t, leaked: [] });
  });
});
