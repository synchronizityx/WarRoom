import type { CrisisCard, MatchState, Nation, PowerId } from "./types.ts";

// TODO(DELUXE-PASS-2): add Appendix C vanilla and controversial banger scenarios word for word.

export interface ScenarioDef {
  id: string;
  tone: "vanilla" | "controversial";
  title: string;
  body: string;
  headlines: [string, string];
  best: string;
  disaster: string;
  choices: CrisisCard["choices"];
  eligible: (state: MatchState, power: PowerId) => boolean;
}

function me(state: MatchState, power: PowerId): Nation {
  return state.nations[power];
}

function oilPrice(n: Nation) {
  return Math.max(0, Math.min(100, 100 - n.oil));
}
function energyDemand(n: Nation) {
  return Math.max(0, Math.min(100, 100 - n.energy + n.industry * 0.25));
}
function shipping(n: Nation) {
  return Math.max(0, Math.min(100, (n.trade + n.naval) / 2));
}
function healthCrisis(state: MatchState) {
  const powers = state.players.map((p) => state.nations[p.power]).filter(Boolean);
  const avgMeds = powers.reduce((a, n) => a + (n.meds + n.vaccines) / 2, 0) / Math.max(1, powers.length);
  return Math.max(0, Math.min(100, 100 - avgMeds + state.tension * 0.15));
}
function rareEarthDemand(n: Nation) {
  return Math.max(0, Math.min(100, 100 - n.rareEarths + n.industry * 0.2));
}
function financeStress(n: Nation) {
  return Math.max(0, Math.min(100, n.inflation * 0.6 + (100 - n.currency) * 0.5 + n.debt * 0.2));
}

export const SCENARIOS: ScenarioDef[] = [
  {
    id: "meat-panic",
    tone: "vanilla",
    title: "THE GREAT MEAT PANIC",
    body: "The herds are sick and dinner has a waiting list. Feed the country, or watch the shelves empty.",
    headlines: ["GLOBAL MEAT SHORTAGE HITS CITIES. GOVERNMENTS OPEN EMERGENCY HERDS.", "EMERGENCY FOOD DEAL SAVES MILLIONS OF DINNERS."],
    best: "A new global food network emerges.",
    disaster: "Meat shortages spread into grain markets. Food prices explode.",
    choices: [
      { id: "imports", label: "Emergency Imports", hint: "Restore meat, drain currency reserves. Rival can sell you dinner or bid against you." },
      { id: "recover", label: "Fund Agricultural Recovery", hint: "Expensive now. Stronger herds later." },
      { id: "alts", label: "Develop Alternatives", hint: "New food tech. Shoppers may revolt." },
    ],
    eligible: (s, p) => me(s, p).food < 45 && me(s, p).meat < 35,
  },
  {
    id: "oil-mirage",
    tone: "vanilla",
    title: "THE OIL THAT WASN'T THERE",
    body: "A neutral nation announces the largest oil discovery in history. Independent surveys say the seismic map mixed a reservoir with a lake.",
    headlines: ["OIL GIANT ANNOUNCES HISTORIC DISCOVERY!", "GEOLOGISTS CORRECT THE SURVEY. MARKETS REPRICE THE BARREL."],
    best: "A genuine energy discovery transforms the region.",
    disaster: "The deposit is commercially useless. Investors demand to know who approved the map.",
    choices: [
      { id: "invest", label: "Invest Immediately", hint: "Huge upside if the lake is oil. Brutal if it is a lake." },
      { id: "verify", label: "Demand Verification", hint: "Less risk, rival may grab the rights first." },
      { id: "alts", label: "Fund Alternatives", hint: "Energy independence, slower payoff." },
    ],
    eligible: (s, p) => oilPrice(me(s, p)) > 75 && energyDemand(me(s, p)) > 70,
  },
  {
    id: "traffic-jam",
    tone: "vanilla",
    title: "THE WORLD'S MOST EXPENSIVE TRAFFIC JAM",
    body: "A shipping corridor closes. Half the world discovers how much it depends on one narrow stretch of water.",
    headlines: ["GLOBAL SHIPPING CRISIS ENTERS THIRD WEEK!", "NEW TRADE ROUTE OPENS. SHIPPING EXECUTIVES DISCOVER GEOGRAPHY."],
    best: "New trade routes reduce global dependence.",
    disaster: "Medical supplies, grain, and industrial inputs begin running short.",
    choices: [
      { id: "routes", label: "Fund Emergency Routes", hint: "Trade returns. Transport costs bite." },
      { id: "access", label: "Negotiate Corridor Access", hint: "Cheaper passage. Diplomatic concessions." },
      { id: "domestic", label: "Build Domestic Supply", hint: "Resilience later. Empty shelves now." },
    ],
    eligible: (s, p) => me(s, p).importDep > 65 && shipping(me(s, p)) < 40,
  },
  {
    id: "billion-cure",
    tone: "vanilla",
    title: "THE BILLION-DOLLAR CURE",
    body: "A neutral biotechnology company announces a revolutionary treatment. Four superpowers want manufacturing rights.",
    headlines: ["MEDICAL BREAKTHROUGH SENDS MARKETS SOARING!", "CURE APPROVED. LAWYERS STILL REVIEWING DISTRIBUTION RIGHTS."],
    best: "Global health improves while biotechnology industries expand.",
    disaster: "Patent disputes delay production as the health crisis worsens.",
    choices: [
      { id: "buy", label: "Buy Manufacturing Rights", hint: "Secure supply. Enormous expense. Rival may lock an exclusive." },
      { id: "share", label: "Fund Shared Production", hint: "Broader access. Less monopoly profit." },
      { id: "compete", label: "Back Competing Research", hint: "Independence later. Results not guaranteed." },
    ],
    eligible: (s, p) => (me(s, p).cures > 70 || me(s, p).compute > 70) && healthCrisis(s) > 50,
  },
  {
    id: "moon-business",
    tone: "vanilla",
    title: "THE MOON IS OPEN FOR BUSINESS",
    body: "A private space consortium announces commercially viable lunar mining. Nobody agrees who owns the rocks.",
    headlines: ["LUNAR RESOURCE BOOM BEGINS!", "MOON MINING COMPANY FILES BANKRUPTCY. ASSETS REMAIN ON MOON."],
    best: "Space industry becomes a new economic frontier.",
    disaster: "The lunar economy collapses before its first profitable shipment.",
    choices: [
      { id: "finance", label: "Finance Exploration", hint: "Strategic rocks, huge expense. Rival can race you." },
      { id: "treaty", label: "Negotiate Space Treaty", hint: "Stability and shared ore. Less exclusive upside." },
      { id: "earth", label: "Prioritize Earth Mining", hint: "Reliable near-term rare earths. Limited moon upside." },
    ],
    eligible: (s, p) => me(s, p).space > 80 && rareEarthDemand(me(s, p)) > 70,
  },
  {
    id: "debt-forgiveness",
    tone: "controversial",
    title: "THE GREAT DEBT FORGIVENESS",
    body: "Two major economies announce that a vast pile of sovereign obligations has been restructured. Nobody agrees where the liabilities went. Reform, engineering, stabilization, and speculation all fit the same headline.",
    headlines: ["HISTORIC DEBT RESET SHOCKS GLOBAL MARKETS!", "TRILLIONS ERASED. ACCOUNTANTS REQUEST CLARIFICATION."],
    best: "A new financing system supports sustained growth.",
    disaster: "The debt returns through unexpected obligations.",
    choices: [
      { id: "embrace", label: "Embrace Restructuring", hint: "Fiscal breathing room. Credibility risk. Later books may diverge." },
      { id: "audit", label: "Demand Independent Audits", hint: "Transparency. Markets hate the wait." },
      { id: "contracts", label: "Protect Existing Contracts", hint: "Investor confidence. The old burden stays." },
    ],
    eligible: (s, p) => me(s, p).debt > 85 && financeStress(me(s, p)) > 70,
  },
  {
    id: "world-authority",
    tone: "controversial",
    title: "THE WORLD GOVERNMENT PROPOSAL",
    body: "A coalition proposes a powerful international authority for trade, security, and emerging technology. Cooperation, sovereignty, accountability, and capture are all plausible readings.",
    headlines: ["WORLD LEADERS ANNOUNCE HISTORIC GOVERNANCE ACCORD!", "GLOBAL AUTHORITY HOLDS FIRST MEETING. MEMBERS DISAGREE ON AUTHORITY."],
    best: "International cooperation improves without eliminating meaningful self-government.",
    disaster: "Fragmentation or concentrated authority creates a legitimacy crisis.",
    choices: [
      { id: "join", label: "Join The Authority", hint: "Collective leverage. Less autonomy. Rival can build a counter-club." },
      { id: "reject", label: "Reject Centralization", hint: "Keep sovereignty. Lose the new institution's favors." },
      { id: "limited", label: "Propose Limited Cooperation", hint: "Stay independent. Coordination stays slow." },
    ],
    eligible: (s) => s.tension > 75 && s.globalTrade > 60,
  },
  {
    id: "ai-control",
    tone: "controversial",
    title: "THE AI CONTROL CRISIS",
    body: "A leading AI developer requests emergency international oversight of frontier systems. Safety, industrial rivalry, sovereignty, and regulatory capture all have a case.",
    headlines: ["GLOBAL AI SAFETY AGREEMENT REACHED!", "AI INDUSTRY DEMANDS REGULATION. SMALLER COMPETITORS REQUEST INVITATION."],
    best: "Innovation continues alongside credible safeguards.",
    disaster: "Rules entrench incumbents, or weak safeguards allow a serious failure.",
    choices: [
      { id: "oversee", label: "Mandate Oversight", hint: "Safeguards and compliance costs. Smaller labs may stall." },
      { id: "open", label: "Protect Open Development", hint: "Faster innovation. More uncertainty. Rival may write the standards." },
      { id: "verify", label: "Create Independent Verification", hint: "Shared standards. Implementation delays." },
    ],
    eligible: (s, p) => me(s, p).ai > 85 && (me(s, p).unrest > 65 || me(s, p).legitimacy < 40),
  },
  {
    id: "alliance-ultimatum",
    tone: "controversial",
    title: "THE ALLIANCE ULTIMATUM",
    body: "A military alliance demands greater contributions. Several governments threaten to leave. Burden-sharing, deterrence, militarization, and sovereignty all show up in the same meeting.",
    headlines: ["HISTORIC DEFENSE REFORMS STRENGTHEN ALLIANCE!", "ALLIES DEMAND PROTECTION. TREASURY DEMANDS PAYMENT."],
    best: "A sustainable security agreement emerges.",
    disaster: "Rival military blocs expand while diplomatic trust collapses.",
    choices: [
      { id: "rearm", label: "Demand Rearmament", hint: "Stronger partners. Escalation and budget pain." },
      { id: "guarantee", label: "Maintain Guarantees", hint: "Alliance holds. Your treasury carries more of the load." },
      { id: "renego", label: "Renegotiate Commitments", hint: "Flexible deal. Deterrence gets fuzzy. Rival can court the unhappy members." },
    ],
    eligible: (s, p) => me(s, p).readiness < 45 && me(s, p).militarySpend > 75,
  },
  {
    id: "economic-divorce",
    tone: "controversial",
    title: "THE GREAT ECONOMIC DIVORCE",
    body: "The largest economies start dismantling decades of financial and industrial interdependence. Sovereignty, rebuilding, globalization, and dependence all have invoices attached.",
    headlines: ["NEW ECONOMIC ORDER EMERGES FROM GLOBAL TRADE RESET!", "WORLD ECONOMY DIVORCES. BOTH SIDES DEMAND CUSTODY OF MICROCHIPS."],
    best: "A resilient new international economic arrangement emerges.",
    disaster: "Supply chains fracture faster than replacement industries can develop.",
    choices: [
      { id: "rebuild", label: "Rebuild Domestic Industry", hint: "Resilience. High transition costs. Neutrals sell the missing parts." },
      { id: "trade", label: "Defend Global Trade", hint: "Efficiency. Dependencies remain. Rival can tax the lanes." },
      { id: "partners", label: "Construct Trusted Partnerships", hint: "Diversify. Diplomacy gets crowded. Neutrals become kingmakers." },
    ],
    eligible: (s, p) => s.hostility > 80 && me(s, p).importDep > 65,
  },
];

export function scenarioById(id: string) {
  return SCENARIOS.find((s) => s.id === id);
}

export function toScenarioCrisis(def: ScenarioDef): CrisisCard {
  return { id: def.id, title: def.title, body: def.body, source: "rare", choices: def.choices };
}

export function scenarioEligible(state: MatchState, power: PowerId, id?: string) {
  const list = id ? SCENARIOS.filter((s) => s.id === id) : SCENARIOS;
  return list.some((s) => s.eligible(state, power));
}
