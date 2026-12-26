import type { CrisisCard, MatchState } from "./types.ts";
import { nextRng } from "./rng.ts";

/** Occasional Washington policy cards. Grounded trade-offs, no side cast as the villain.
 *  TODO(DELUXE-PASS-2): match the Bible's exact 8 US policy events and 12 multipolar crises. */
export const US_POLICY_DECK: CrisisCard[] = [
  {
    id: "us-tariffs",
    title: "Reciprocal Tariff Round",
    body: "Washington posts a new tariff schedule and asks partners to match it or bargain it down. Factories that compete with imports see a chance. Importers, farmers, and allied capitals start counting the cost. Pursue the round, narrow it to a few sectors, or hold the current rates and keep the talks open.",
    source: "crisis",
    choices: [
      { id: "pursue", label: "Pursue The Full Round", hint: "Home industry gains. Prices rise. Partners push back." },
      { id: "narrow", label: "Narrow It To Key Sectors", hint: "Smaller factory lift. Trade stays mostly intact." },
      { id: "hold", label: "Hold Rates And Keep Talking", hint: "Allies stay closer. The factory push waits." },
    ],
  },
  {
    id: "us-nato",
    title: "Alliance Spending Ultimatum",
    body: "Washington tells NATO capitals to raise defense spending on a short clock. Some allies can move money this year. Others say the timeline breaks their budgets. Press the deadline, phase the target, or keep the current pledge and spend the political capital elsewhere.",
    source: "crisis",
    choices: [
      { id: "press", label: "Press The Deadline", hint: "Readiness rises. Allied goodwill takes a hit." },
      { id: "phase", label: "Phase The Target Over Years", hint: "Slower buildup. The alliance stays workable." },
      { id: "keep", label: "Keep The Current Pledge", hint: "Trust holds. The burden stays uneven." },
    ],
  },
  {
    id: "us-arctic",
    title: "Arctic Resource Bid",
    body: "Washington opens a bid for Arctic minerals, ports, and radar sites, with Greenland at the center of the map. The resources and the northern approaches are real. Copenhagen and Nuuk want a say in any deal. Bid hard, offer a joint venture, or leave the current basing talks as they are.",
    source: "crisis",
    choices: [
      { id: "bid", label: "Bid For Access And Minerals", hint: "Energy and rare earths rise. Nordic partners cool." },
      { id: "joint", label: "Offer A Joint Venture", hint: "Shared gain. Slower control. Fewer bruised allies." },
      { id: "leave", label: "Leave The Current Talks", hint: "Allied trust holds. The northern race continues." },
    ],
  },
  {
    id: "us-panama",
    title: "Canal Transit Leverage",
    body: "Washington wants firmer terms on Panama Canal transit, fees, and who runs the ports at each end. Faster, cheaper passage helps fleets and cargo. Panama treats the canal as a sovereign asset. Seek tighter terms, buy a commercial package, or keep the current transit rules.",
    source: "crisis",
    choices: [
      { id: "terms", label: "Seek Tighter Transit Terms", hint: "Trade and navy access improve. Panama pushes back." },
      { id: "package", label: "Buy A Commercial Package", hint: "Pay for smoother passage. Less sovereignty fight." },
      { id: "keep", label: "Keep Current Transit Rules", hint: "Panama stays steady. The canal bill stays as is." },
    ],
  },
  {
    id: "us-energy",
    title: "Domestic Energy Expansion",
    body: "Washington opens more leases, pipelines, and export terminals to lift oil and gas output. Cheaper fuel helps factories and fleets. Partners who sell energy, and towns near the new sites, want a share of the upside and a say on the pace. Expand fast, expand with local deals, or keep the current output.",
    source: "crisis",
    choices: [
      { id: "expand", label: "Expand Output Fast", hint: "Energy and industry rise. Some partners lose sales." },
      { id: "local", label: "Expand With Local Deals", hint: "Slower barrels. Towns and buyers stay in the room." },
      { id: "keep", label: "Keep Current Output", hint: "Less disruption. Fuel stays tighter." },
    ],
  },
];

const US_POLICY_IDS = new Set(US_POLICY_DECK.map((c) => c.id));

export function isUsPolicy(id: string) {
  return US_POLICY_IDS.has(id);
}

export function maybeUsPolicy(state: MatchState): CrisisCard | null {
  if (state.era !== "modern" && state.era !== "openworld") return null;
  if (!state.nations.usa) return null;
  if (state.turn < 3) return null;
  const fired = state.rareFired.filter((id) => isUsPolicy(id));
  if (fired.length >= 2) return null;
  if (state.lastRareTurn >= 0 && state.turn - state.lastRareTurn < 3 && fired.length) return null;
  if (state.crisis && isUsPolicy(state.crisis.id)) return null;
  if (nextRng(state) > 0.18) return null;
  const open = US_POLICY_DECK.filter((c) => !state.rareFired.includes(c.id));
  if (!open.length) return null;
  return open[Math.floor(nextRng(state) * open.length)];
}
