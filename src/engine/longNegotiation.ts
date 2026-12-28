import type { CrisisCard } from "./types.ts";
import tickers from "./content/packs/longNegotiationTickers.json";
import canada from "./content/packs/strongCanadaPack14.json";

const TRADE = tickers as { id: string; headlines: string[] }[];

export function tradeTicker(campaignId: string, turn: number) {
  const row = TRADE.find((t) => t.id === campaignId);
  if (!row?.headlines.length) return "";
  return row.headlines[Math.max(0, Math.min(row.headlines.length - 1, turn - 1))];
}

export function tradeCampaignCrisis(campaignId: string, turn: number): CrisisCard | null {
  const cards = ((canada as { scenarios: { id: string; title: string; brief: string; choices: { label: string; outcome?: string; effects?: Record<string, number> }[] }[] }).scenarios || [])
    .filter((c) => c.id.startsWith("CA-TRADE-"));
  const card = cards.find((c) => c.id === campaignId) || cards[0];
  if (!card) return null;
  const keyTurns = campaignId === "CA-TRADE-005" ? [2, 4, 7, 9, 11, 14] : [2, 5, 9, 13];
  if (!keyTurns.includes(turn) && turn !== 1) {
    return {
      id: `${campaignId}-t${turn}`,
      title: tradeTicker(campaignId, turn) || card.title,
      body: "The negotiation continues. Hold the line, widen the offer, or buy time.",
      source: "campaign",
      choices: [
        { id: "hold", label: "Hold The Line", hint: "Keep current terms." },
        { id: "widen", label: "Widen The Offer", hint: "Trade access for calm." },
        { id: "time", label: "Buy Time", hint: "No treaty today." },
      ],
    };
  }
  return {
    id: card.id,
    title: card.title,
    body: card.brief,
    source: "campaign",
    choices: card.choices.slice(0, 3).map((c, i) => ({
      id: `c${i + 1}`,
      label: c.label,
      hint: c.outcome || "Negotiating position",
      effects: c.effects,
      outcome: c.outcome,
    })),
  };
}

