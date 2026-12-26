import { describe, expect, it } from "vitest";
import { motifKey } from "../src/client/audio.ts";
import { leaderName, leaderSvg } from "../src/client/leaders.ts";

describe("era leader portraits", () => {
  it("uses December 2026 executives for WWIII and Open World", () => {
    expect(leaderName("usa", "modern")).toBe("Donald Trump");
    expect(leaderName("prc", "modern")).toBe("Xi Jinping");
    expect(leaderName("rus", "openworld")).toBe("Vladimir Putin");
    expect(leaderName("jpn", "modern")).toBe("Sanae Takaichi");
    expect(leaderName("isr", "modern")).toBe("Gadi Eisenkot");
    expect(leaderName("gbr", "modern")).toBe("Andy Burnham");
    expect(leaderName("mex", "modern")).toBe("Claudia Sheinbaum");
    expect(leaderName("eu", "modern")).toBe("Ursula von der Leyen");
    expect(leaderName("can", "modern")).toBe("Mark Carney");
    expect(leaderName("deu", "modern")).toBe("Friedrich Merz");
    expect(leaderName("fra", "modern")).toBe("Emmanuel Macron");
    expect(leaderName("ita", "modern")).toBe("Giorgia Meloni");
    expect(leaderName("india", "modern")).toBe("Narendra Modi");
    expect(leaderName("irn", "modern")).toBe("Mojtaba Khamenei");
    expect(leaderName("sau", "modern")).toBe("Mohammed bin Salman");
    expect(leaderName("tur", "modern")).toBe("Recep Tayyip Erdoğan");
    expect(leaderName("egy", "modern")).toBe("Abdel Fattah el-Sisi");
    expect(leaderName("ukr", "modern")).toBe("Volodymyr Zelenskyy");
    expect(leaderName("kor", "modern")).toBe("Lee Jae Myung");
    expect(leaderName("prk", "modern")).toBe("Kim Jong Un");
    expect(leaderName("bra", "modern")).toBe("Luiz Inácio Lula da Silva");
    expect(leaderName("arg", "modern")).toBe("Javier Milei");
    expect(leaderName("idn", "modern")).toBe("Prabowo Subianto");
    expect(leaderName("zaf", "modern")).toBe("Cyril Ramaphosa");
    expect(leaderName("aus", "modern")).toBe("Anthony Albanese");
  });

  it("names the secret 1947 faction GRAYS from Zeta Reticuli", () => {
    expect(leaderName("saucers", "ufo1947")).toBe("GRAYS");
    expect(leaderSvg("saucers", "ufo1947", 36)).toContain("GRAYS");
    expect(leaderSvg("saucers", "ufo1947", 36)).toContain("#7dffb3");
  });

  it("uses real WWII and 1776 leaders", () => {
    expect(leaderName("usa", "ww2")).toBe("Franklin D. Roosevelt");
    expect(leaderName("uk", "ww2")).toBe("Winston Churchill");
    expect(leaderName("can", "ww2")).toBe("William Lyon Mackenzie King");
    expect(leaderName("ussr", "ww2")).toBe("Joseph Stalin");
    expect(leaderName("ger", "ww2")).toBe("Adolf Hitler");
    expect(leaderName("ita", "ww2")).toBe("Benito Mussolini");
    expect(leaderName("jpn", "ww2")).toBe("Hirohito");
    expect(leaderName("china", "ww2")).toBe("Chiang Kai-shek");
    expect(leaderName("france", "ww2")).toBe("Charles de Gaulle");
    expect(leaderName("aus", "ww2")).toBe("John Curtin");
    expect(leaderName("patriots", "revwar")).toBe("George Washington");
    expect(leaderName("crown", "revwar")).toBe("George III");
    expect(leaderName("france", "revwar")).toBe("Louis XVI");
    expect(leaderName("spain", "revwar")).toBe("Charles III");
    expect(leaderName("dutch", "revwar")).toBe("William V");
    expect(leaderName("rus", "revwar")).toBe("Catherine the Great");
    expect(leaderName("chn", "revwar")).toBe("Qianlong Emperor");
    expect(leaderName("tur", "revwar")).toBe("Abdul Hamid I");
  });

  it("uses 1947 Earth leaders against the GRAYS", () => {
    expect(leaderName("usa", "ufo1947")).toBe("Harry S. Truman");
    expect(leaderName("ussr", "ufo1947")).toBe("Joseph Stalin");
    expect(leaderName("uk", "ufo1947")).toBe("Clement Attlee");
    expect(leaderName("can", "ufo1947")).toBe("William Lyon Mackenzie King");
    expect(leaderName("chn", "ufo1947")).toBe("Chiang Kai-shek");
  });

  it("plays period-correct anthem motifs for each mode", () => {
    expect(motifKey("usa", "modern")).toBe("ssb");
    expect(motifKey("can", "modern")).toBe("ocanada");
    expect(motifKey("can", "ww2")).toBe("maple");
    expect(motifKey("usa", "revwar")).toBe("");
    expect(motifKey("patriots", "revwar")).toBe("yankee");
    expect(motifKey("france", "revwar")).toBe("henri");
    expect(motifKey("crown", "revwar")).toBe("britannia");
    expect(motifKey("ussr", "ww2")).toBe("soviet");
    expect(motifKey("ger", "ww2")).toBe("axisbrass");
    expect(motifKey("ita", "ww2")).toBe("axisbrass");
    expect(motifKey("ussr", "ufo1947")).toBe("soviet");
    expect(motifKey("saucers", "ufo1947")).toBe("grays");
    expect(motifKey("china", "ww2")).toBe("roc");
    expect(motifKey("prc", "modern")).toBe("volunteers");
  });

  it("renders inline SVG with the leader name", () => {
    const svg = leaderSvg("usa", "modern", 36);
    expect(svg).toContain("<svg");
    expect(svg).toContain("Donald Trump");
    expect(svg).not.toContain("http");
  });
});
