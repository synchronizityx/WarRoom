import type { ContentPack, PackEvent, TickerBlurb } from "../types.ts";
import externalPack01 from "./externalPack01.json";
import externalPack02 from "./externalPack02.json";
import coldWarPack03 from "./coldWarPack03.json";
import externalPack04 from "./externalPack04.json";
import externalPack05 from "./externalPack05.json";
import externalPack06 from "./externalPack06.json";
import externalPack07 from "./externalPack07.json";
import externalPack08 from "./externalPack08.json";
import externalPack09 from "./externalPack09.json";
import externalPack10 from "./externalPack10.json";
import wildlifePack11 from "./wildlifePack11.json";
import normalPack12 from "./normalPack12.json";
import pipelinePack13 from "./pipelinePack13.json";
import strongCanadaPack14 from "./strongCanadaPack14.json";
import comebackPack15Cards from "./comebackPack15Cards.json";
import southernHarvestCard from "./southernHarvestCard.json";
import patch4aPack from "./patch4aPack.json";
import claudeImpeachmentPack from "./claudeImpeachmentPack.json";
import claudeMidtermsPack from "./claudeMidtermsPack.json";
import copilot4dPack from "./copilot4dPack.json";
import climateFinalePack from "./climateFinalePack.json";
import p5UniversalPack from "./p5UniversalPack.json";
import p5DonroePack from "./p5DonroePack.json";
import p5CounterweightPack from "./p5CounterweightPack.json";
import p5OpenHandPack from "./p5OpenHandPack.json";
import p5PowerShiftPack from "./p5PowerShiftPack.json";
import p5LongMemoryPack from "./p5LongMemoryPack.json";
import p5SunrisePack from "./p5SunrisePack.json";
import tickerBlurbs from "./tickerBlurbs.json";

function asPack(id: string, events: PackEvent[], eras: string[] = ["modern", "openworld"]): ContentPack {
  return { id, version: 1, eras, events };
}

const canada = strongCanadaPack14 as unknown as { scenarios: PackEvent[]; newsBlurbs: Array<TickerBlurb & { headline?: string; blurb?: string }>; fictionalNewsNotice?: string };

export const PACKS: readonly ContentPack[] = [
  asPack("externalPack01", externalPack01 as unknown as PackEvent[]),
  asPack("externalPack02", externalPack02 as unknown as PackEvent[]),
  asPack("coldWarPack03", coldWarPack03 as unknown as PackEvent[], ["coldwar", "modern", "openworld"]),
  asPack("externalPack04", externalPack04 as unknown as PackEvent[]),
  asPack("externalPack05", externalPack05 as unknown as PackEvent[]),
  asPack("externalPack06", externalPack06 as unknown as PackEvent[]),
  asPack("externalPack07", externalPack07 as unknown as PackEvent[]),
  asPack("externalPack08", externalPack08 as unknown as PackEvent[]),
  asPack("externalPack09", externalPack09 as unknown as PackEvent[]),
  asPack("externalPack10", externalPack10 as unknown as PackEvent[]),
  asPack("wildlifePack11", wildlifePack11 as unknown as PackEvent[]),
  asPack("normalPack12", normalPack12 as unknown as PackEvent[]),
  asPack("pipelinePack13", pipelinePack13 as unknown as PackEvent[]),
  asPack("strongCanadaPack14", canada.scenarios, ["modern", "openworld", "ww2", "revwar", "coldwar"]),
  asPack("comebackPack15", comebackPack15Cards as unknown as PackEvent[], ["openworld"]),
  asPack("southernHarvestCard", southernHarvestCard as unknown as PackEvent[], ["openworld"]),
  asPack("patch4aPack", patch4aPack as unknown as PackEvent[], ["modern", "openworld", "coldwar", "ww2", "revwar"]),
  asPack("claudeImpeachmentPack", claudeImpeachmentPack as unknown as PackEvent[], ["modern", "openworld"]),
  asPack("claudeMidtermsPack", claudeMidtermsPack as unknown as PackEvent[], ["modern", "openworld"]),
  asPack("copilot4dPack", copilot4dPack as unknown as PackEvent[], ["modern", "openworld"]),
  asPack("climateFinalePack", climateFinalePack as unknown as PackEvent[], ["modern", "openworld"]),
  asPack("p5UniversalPack", p5UniversalPack as unknown as PackEvent[], ["modern", "openworld", "coldwar", "ww2", "revwar"]),
  asPack("p5DonroePack", p5DonroePack as unknown as PackEvent[], ["modern", "openworld"]),
  asPack("p5CounterweightPack", p5CounterweightPack as unknown as PackEvent[], ["modern", "openworld"]),
  asPack("p5OpenHandPack", p5OpenHandPack as unknown as PackEvent[], ["modern", "openworld"]),
  asPack("p5PowerShiftPack", p5PowerShiftPack as unknown as PackEvent[], ["modern", "openworld"]),
  asPack("p5LongMemoryPack", p5LongMemoryPack as unknown as PackEvent[], ["modern", "openworld", "coldwar", "ww2", "revwar"]),
  asPack("p5SunrisePack", p5SunrisePack as unknown as PackEvent[], ["modern", "openworld"]),
];

export const TICKER_BLURBS: readonly TickerBlurb[] = [
  ...(tickerBlurbs as unknown as TickerBlurb[]),
  ...(canada.newsBlurbs || []).map((row) => ({
    ...row,
    fictional: true,
    text: `${(row as { headline?: string }).headline || row.text || ""} ${(row as { blurb?: string }).blurb || ""}`.trim(),
  })),
];

export const FICTIONAL_NEWS_NOTICE = canada.fictionalNewsNotice || "IN-GAME NEWS";
