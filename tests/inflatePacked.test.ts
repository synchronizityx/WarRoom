import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { inflatePacked } from "../src/engine/content/inflatePacked.ts";
import p5SunrisePack from "../src/engine/content/packs/p5SunrisePack.json";

describe("packed card inflate", () => {
  it("round-trips gzip base64 card JSON", () => {
    const packed = gzipSync(Buffer.from(JSON.stringify(p5SunrisePack)), { level: 9 }).toString("base64");
    const restored = inflatePacked<Array<{ id: string }>>(packed);
    expect(restored).toHaveLength(100);
    expect(restored[0].id).toBe("CLD_SR_001");
  });
});
