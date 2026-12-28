import type { MatchState, PowerId } from "./types.ts";
import { bump } from "./nations.ts";

// TODO(DELUXE-PASS-2): Appendix D-25 campaign contradictions — mechanics must match the story.

export interface CampaignDef {
  id: string;
  title: string;
  hook: string;
  player: PowerId | "any";
  opponent: PowerId | "any";
  leanings: string[];
  apply: (state: MatchState) => void;
}

function n(state: MatchState, id: string) {
  return state.nations[id];
}

export const CAMPAIGNS: CampaignDef[] = [
  {
    id: "industrial-divorce",
    title: "The Great Industrial Divorce",
    hook: "Supply chains split. Resilience beats cheap dependence.",
    player: "usa",
    opponent: "prc",
    leanings: ["Industry", "Stockpiles"],
    apply(s) { s.maxTurns = 16; s.dmMode = "scenario_director"; s.headlines = ["DIRECTOR: THE GREAT INDUSTRIAL DIVORCE IS OPEN."]; },
  },
  {
    id: "dollar-question",
    title: "The Dollar Question",
    hook: "Reserve credibility, debt desks, and alternate payment rails.",
    player: "usa",
    opponent: "eu",
    leanings: ["Currency", "Debt"],
    apply(s) { s.maxTurns = 16; s.dmMode = "scenario_director"; s.headlines = ["DIRECTOR: THE DOLLAR QUESTION IS OPEN."]; },
  },
  {
    id: "invisible-government",
    title: "The Invisible Government",
    hook: "Institutional friction and dual-meaning anomalies. Nothing is labeled.",
    player: "usa",
    opponent: "uk",
    leanings: ["Institutions", "Quiet files"],
    apply(s) { s.maxTurns = 16; s.dmMode = "hidden_architect"; s.headlines = ["A QUIET FILE OPENS WITH NO LETTERHEAD."]; },
  },
  {
    id: "southern-harvest",
    title: "The Southern Harvest",
    hook: "Argentina has the land, the people, and the buyers. The freight still has to move.",
    player: "arg",
    opponent: "bra",
    leanings: ["Harvest", "Infrastructure"],
    apply(s) {
      s.maxTurns = 18;
      s.headlines = ["ROSARIO: GRAIN EXPORTERS REPORT STRONG DEMAND."];
    },
  },
  {
    id: "CA-TRADE-001",
    title: "The Better Deal",
    hook: "Canada and the United States reopen the industrial tariff fight.",
    player: "can",
    opponent: "usa",
    leanings: ["Trade", "Autos"],
    apply(s) { s.maxTurns = 18; s.headlines = ["OTTAWA: CANADIAN EXPORTERS SEEK CLARITY ON NEW INDUSTRIAL TARIFFS."]; },
  },
  {
    id: "CA-TRADE-002",
    title: "The Open Oceans Strategy",
    hook: "Pacific and Atlantic corridors become the hedge.",
    player: "can",
    opponent: "usa",
    leanings: ["Ports", "Diversify"],
    apply(s) { s.maxTurns = 18; },
  },
  {
    id: "CA-TRADE-003",
    title: "The North American Industrial Compact",
    hook: "Factories on both sides of the border want a workable compact.",
    player: "can",
    opponent: "usa",
    leanings: ["Industry", "Compact"],
    apply(s) { s.maxTurns = 18; },
  },
  {
    id: "CA-TRADE-004",
    title: "The Great Canadian Reset",
    hook: "A domestic rebuild runs beside the trade talks.",
    player: "can",
    opponent: "usa",
    leanings: ["Reset", "Households"],
    apply(s) { s.maxTurns = 18; },
  },
  {
    id: "CA-TRADE-005",
    title: "The Two Oceans Agreement",
    hook: "A signature settlement that can land as peace, a partial deal, or a cold peace.",
    player: "can",
    opponent: "usa",
    leanings: ["Two oceans", "Peace rule"],
    apply(s) { s.maxTurns = 18; },
  },

  {
    id: "dollar-trap",
    title: "The Dollar Trap",
    hook: "You control the world's favorite currency. Everyone wants their money back.",
    player: "usa",
    opponent: "prc",
    leanings: ["Bond Market Jolt", "Currency Confidence Spiral"],
    apply(s) {
      bump(n(s, "usa"), "currency", 10);
      bump(n(s, "usa"), "debt", 22);
      bump(n(s, "usa"), "industry", -16);
      bump(n(s, "usa"), "legitimacy", -12);
      s.headlines = ["DOLLAR STILL KING. CREDITORS WANT THE CROWN BACK."];
    },
  },
  {
    id: "made-in-everywhere",
    title: "Made In Everywhere",
    hook: "You built the world's factory. Your customers are building their own.",
    player: "prc",
    opponent: "usa",
    leanings: ["Tariff Escalation", "Factory Relocation"],
    apply(s) {
      bump(n(s, "prc"), "industry", 12);
      bump(n(s, "prc"), "trade", 14);
      bump(n(s, "prc"), "prosperity", -10);
      bump(n(s, "kor"), "industry", 10);
      s.headlines = ["EXPORT GIANT FACES COMPETITION FROM ITS OWN CLIENTS."];
    },
  },
  {
    id: "european-blackout",
    title: "The Great European Blackout",
    hook: "Twenty-seven governments. One emergency. Nobody owns the extension cord.",
    player: "eu",
    opponent: "rus",
    leanings: ["Energy Winter", "Coalition Fracture"],
    apply(s) {
      bump(n(s, "eu"), "energy", -28);
      bump(n(s, "eu"), "cohesion", -18);
      bump(n(s, "eu"), "industry", 8);
      bump(n(s, "rus"), "energy", 8);
      s.headlines = ["EMERGENCY SUMMIT ENTERS FOURTH DAY. LIGHTS FLICKER."];
    },
  },
  {
    id: "last-barrel",
    title: "The Last Barrel",
    hook: "Your economy runs on energy exports. Someone just invented a better battery.",
    player: "rus",
    opponent: "eu",
    leanings: ["Energy Price Collapse", "Technology Breakthrough"],
    apply(s) {
      bump(n(s, "rus"), "energy", -14);
      bump(n(s, "rus"), "treasury", -12);
      bump(n(s, "rus"), "oil", -16);
      bump(n(s, "rus"), "industry", -8);
      bump(n(s, "rus"), "trade", -10);
      bump(n(s, "eu"), "energy", 6);
      bump(n(s, "eu"), "compute", 8);
      s.headlines = ["BATTERY BREAKTHROUGH HITS THE OIL RACK. EXPORTERS FEEL THE SQUEEZE."];
    },
  },
  {
    id: "peace-broke-world",
    title: "The Peace That Broke The World",
    hook: "You ended the war. Nobody planned for peace.",
    player: "any",
    opponent: "any",
    leanings: ["Peace Dividend", "Industrial Conversion"],
    apply(s) {
      for (const id of ["usa", "prc", "eu", "rus"]) {
        bump(n(s, id), "readiness", -16);
        bump(n(s, id), "militarySpend", -18);
        bump(n(s, id), "industry", -8);
        bump(n(s, id), "unrest", 8);
      }
      s.tension = 28;
      s.headlines = ["GLOBAL PEACE HOLDS. DEFENSE LINES GO QUIET. NOBODY PLANNED THE LAYOFFS."];
    },
  },
  {
    id: "bankers-revolt",
    title: "The Bankers' Revolt",
    hook: "You promised a productive economy. Finance preferred imaginary numbers.",
    player: "usa",
    opponent: "eu",
    leanings: ["Credit Crunch", "Banking Panic"],
    apply(s) {
      bump(n(s, "usa"), "financeShare", 22);
      bump(n(s, "usa"), "productive", -20);
      bump(n(s, "usa"), "debt", 16);
      bump(n(s, "usa"), "currency", -8);
      s.headlines = ["BANKING EXECUTIVES REQUEST BAILOUT. AGAIN."];
    },
  },
  {
    id: "silicon-siege",
    title: "The Silicon Siege",
    hook: "Everyone has artificial intelligence. Nobody built enough electricity.",
    player: "prc",
    opponent: "usa",
    leanings: ["Semiconductor Drought", "Energy Shortage"],
    apply(s) {
      bump(n(s, "prc"), "compute", 16);
      bump(n(s, "usa"), "compute", 14);
      bump(n(s, "prc"), "energy", -18);
      bump(n(s, "usa"), "energy", -12);
      bump(n(s, "kor"), "industry", 8);
      s.headlines = ["AI INDUSTRY REQUESTS MORE POWER. GRID REQUESTS A MIRACLE."];
    },
  },
  {
    id: "neutrals-strike",
    title: "The Neutrals Strike Back",
    hook: "Four powers divided the world. The rest declined the invitation.",
    player: "any",
    opponent: "any",
    leanings: ["Neutral Trade Agreements", "Diplomatic Upsets"],
    apply(s) {
      for (const id of Object.keys(s.nations)) {
        if (s.nations[id].kind === "neutral") {
          bump(s.nations[id], "industry", 10);
          bump(s.nations[id], "sovereignty", 12);
        }
      }
      s.headlines = ["SUPERPOWERS DEMAND LOYALTY. NEUTRALS REQUEST BETTER OFFERS."];
    },
  },
  {
    id: "war-never-happened",
    title: "The War That Never Happened",
    hook: "The world is preparing for World War III. Nobody declared it.",
    player: "rus",
    opponent: "usa",
    leanings: ["Border Incident", "False Alarm"],
    apply(s) {
      bump(n(s, "rus"), "readiness", 22);
      bump(n(s, "usa"), "readiness", 20);
      bump(n(s, "rus"), "intel", -20);
      bump(n(s, "usa"), "intel", -18);
      s.tension = 82;
      s.hostility = 70;
      s.headlines = ["WORLD LEADERS AGREE TO TALK. MARKETS REQUEST THEY HURRY."];
    },
  },
  {
    id: "empire-of-nothing",
    title: "The Empire Of Nothing",
    hook: "You won every argument. Your citizens would like groceries.",
    player: "any",
    opponent: "any",
    leanings: ["Domestic Political Crisis", "Industrial Shortages"],
    apply(s) {
      const p = s.players[0].power;
      bump(n(s, p), "legitimacy", -28);
      bump(n(s, p), "industry", -18);
      bump(n(s, p), "debt", 24);
      bump(n(s, p), "food", -16);
      s.headlines = ["WORLD POWER RANKINGS UNCHANGED. SUPERMARKETS EMPTY."];
    },
  },
  {
    id: "honest-broker",
    title: "The Honest Broker",
    hook: "The only neutral everyone trusts is billing all of you.",
    player: "eu",
    opponent: "rus",
    leanings: ["Leaked side deals", "Frozen escrow"],
    apply(s) {
      bump(n(s, "eu"), "debt", 18);
      bump(n(s, "eu"), "energy", -8);
      bump(n(s, "eu"), "readiness", -16);
      bump(n(s, "irl"), "treasury", 16);
      n(s, "irl").lean = { usa: 40, prc: 40, eu: 58, rus: 56 };
      s.headlines = ["MEDIATOR PRAISES BOTH SIDES, INVOICES BOTH SIDES."];
    },
  },
  {
    id: "load-bearing-intel",
    title: "Load-Bearing Intelligence",
    hook: "The AI balancing the world's grids has opinions about your hospitals.",
    player: "any",
    opponent: "any",
    leanings: ["Rolling blackouts", "Courteous memos"],
    apply(s) {
      for (const id of ["usa", "prc", "eu", "rus"]) bump(n(s, id), "energy", 12);
      bump(n(s, "swe"), "compute", 20);
      s.headlines = ["GRID AI ASSURES PUBLIC BLACKOUT IS 'FOR CHARACTER'."];
    },
  },
  {
    id: "unanimous-minus-one",
    title: "Unanimous Minus One",
    hook: "Your coalition is at war, chiefly with itself.",
    player: "eu",
    opponent: "prc",
    leanings: ["Vetoes", "Mutinous fleet"],
    apply(s) {
      bump(n(s, "eu"), "debt", 28);
      bump(n(s, "eu"), "cohesion", -30);
      bump(n(s, "eu"), "readiness", 8);
      s.headlines = ["COUNCIL VOTES 26-1 TO ASK WHO THE 1 IS."];
    },
  },
  {
    id: "summit-two-floors",
    title: "The Summit With Two Floors",
    hook: "Peace talks upstairs, invasion planning in the basement.",
    player: "usa",
    opponent: "rus",
    leanings: ["Bluffs", "Staged photos"],
    apply(s) {
      bump(n(s, "usa"), "legitimacy", -8);
      bump(n(s, "usa"), "readiness", 14);
      bump(n(s, "rus"), "readiness", 16);
      s.tension = 64;
      s.headlines = ["LEADERS SHAKE HANDS FOR 40 SECONDS, NEITHER WILLING TO LOSE."];
    },
  },
  {
    id: "nine-cent-gasket",
    title: "The Nine-Cent Gasket",
    hook: "One tiny factory makes the part inside everything.",
    player: "prc",
    opponent: "usa",
    leanings: ["Shortages", "Bidding wars"],
    apply(s) {
      bump(n(s, "prc"), "industry", 8);
      bump(n(s, "usa"), "industry", -6);
      bump(n(s, "kor"), "unrest", 20);
      s.headlines = ["GASKET PASSES GOLD IN MORNING TRADING."];
    },
  },
  {
    id: "very-large-magnet",
    title: "The Very Large Magnet",
    hook: "Everyone has a superweapon. Nobody has seen theirs work.",
    player: "rus",
    opponent: "usa",
    leanings: ["Test failures", "Parade mishaps"],
    apply(s) {
      bump(n(s, "rus"), "treasury", -16);
      bump(n(s, "rus"), "compute", 10);
      bump(n(s, "rus"), "energy", 8);
      s.headlines = ["ORBITAL LASER PERFORMS FLAWLESSLY AS DESK LAMP."];
    },
  },
  {
    id: "money-off",
    title: "Have You Tried Turning The Money Off",
    hook: "You can crash their currency. It's holding up yours.",
    player: "usa",
    opponent: "prc",
    leanings: ["Sanctions", "Bank runs"],
    apply(s) {
      bump(n(s, "usa"), "debt", 30);
      bump(n(s, "usa"), "treasury", 10);
      bump(n(s, "prc"), "currency", -8);
      s.headlines = ["TREASURY SECRETARY CALM, SEEN BUYING CANNED GOODS."];
    },
  },
  {
    id: "dead-air",
    title: "Dead Air",
    hook: "The undersea cables are cut. Your fleets have old orders.",
    player: "rus",
    opponent: "eu",
    leanings: ["Fog of war", "Stale intelligence"],
    apply(s) {
      bump(n(s, "rus"), "intel", -28);
      bump(n(s, "eu"), "intel", -24);
      bump(n(s, "rus"), "readiness", 18);
      bump(n(s, "eu"), "readiness", 16);
      s.tension = 70;
      s.headlines = ["ADMIRAL SENDS URGENT MESSAGE, ARRIVES THURSDAY."];
    },
  },
  {
    id: "succession-fog",
    title: "Succession Fog",
    hook: "A rival capital has gone quiet. Markets, allies, and the general staff all want a name.",
    player: "rus",
    opponent: "prc",
    leanings: ["Succession rumors", "Closed compound"],
    apply(s) {
      bump(n(s, "prc"), "legitimacy", -14);
      bump(n(s, "prc"), "intel", -10);
      bump(n(s, "rus"), "intel", 6);
      s.headlines = ["RIVAL CAPITAL GOES QUIET. MARKETS PRICE A SUCCESSION THEY CANNOT SEE."];
    },
  },
  {
    id: "repo-man",
    title: "The Repo Man Cometh",
    hook: "All four powers are broke, and the lender wants the tanks.",
    player: "any",
    opponent: "any",
    leanings: ["Asset seizures", "Fire sales"],
    apply(s) {
      for (const id of ["usa", "prc", "eu", "rus"]) {
        bump(n(s, id), "treasury", -36);
        bump(n(s, id), "debt", 40);
        bump(n(s, id), "energy", -12);
        bump(n(s, id), "readiness", -10);
      }
      bump(n(s, "che"), "treasury", 8);
      s.headlines = ["SUPERPOWERS ASK IF ZURICH TAKES LAYAWAY."];
    },
  },
];

export function campaignById(id: string): CampaignDef | undefined {
  return CAMPAIGNS.find((c) => c.id === id);
}
