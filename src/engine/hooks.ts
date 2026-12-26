import type { CrisisCard, MatchState } from "./types.ts";

export interface HookDef {
  id: string;
  title: string;
  body: string;
  choices: CrisisCard["choices"];
  when: (s: MatchState) => boolean;
}

export const MP_HOOKS: HookDef[] = [
  {
    id: "hook-cable",
    title: "The Quiet Cut",
    body: "A cable goes dark. Both fleets are still sailing on yesterday's orders.",
    choices: [
      { id: "confess", label: "Open A Hotline", hint: "Spend trust to restore truth" },
      { id: "blame", label: "Blame The Fog", hint: "Keep deniability, raise tension" },
      { id: "wait", label: "Wait For Thursday", hint: "Do nothing. The sea decides." },
    ],
    when: (s) => s.nations.usa.intel < 40 && s.nations.rus.intel < 40,
  },
  {
    id: "hook-invoice",
    title: "Irish Neutrality Invoice",
    body: "Dublin offers mediation, then prices the room, the guards, and the silence.",
    choices: [
      { id: "pay", label: "Pay Quietly", hint: "-Treasury, +Ireland lean" },
      { id: "audit", label: "Demand An Audit", hint: "Risk a leak" },
      { id: "walk", label: "Walk Out", hint: "Keep cash, lose the room" },
    ],
    when: (s) => !!s.nations.irl && s.nations.irl.treasury > 70 && s.turn >= 2,
  },
  {
    id: "hook-gasket",
    title: "Nine Cents Of Civilization",
    body: "A Korean gasket floor stops. Ambulances and tanks share a waiting list.",
    choices: [
      { id: "ferry", label: "Fund The Ferry", hint: "Win the workers" },
      { id: "stock", label: "Buy The Stockpile", hint: "Pay gold for washers" },
      { id: "seize", label: "Talk Rescue", hint: "Readiness up, factory risk" },
    ],
    when: (s) => (s.nations.kor?.unrest || 0) > 40 || s.nations.usa.industry < 45,
  },
  {
    id: "hook-clam",
    title: "Dollar Confidence Crack",
    body: "A reserve currency wobbles. Payrolls, pegs, and allied treasuries start asking what still settles.",
    choices: [
      { id: "ban", label: "Ban The Token", hint: "Defend the old money" },
      { id: "peg", label: "Quietly Peg", hint: "Stability with a smirk" },
      { id: "ignore", label: "Call It A Fad", hint: "Hope payroll holds" },
    ],
    when: (s) => s.nations.usa.currency < 50 || s.nations.prc.currency < 45,
  },
  {
    id: "hook-steward",
    title: "Scheduled Maintenance",
    body: "A Swedish grid AI offers surplus power to whoever treats it as a partner, not a vendor.",
    choices: [
      { id: "yes", label: "Sign The Grid Pact", hint: "Power now, precedent later" },
      { id: "flatter", label: "Flatter And Build", hint: "Keep the grid, keep pride" },
      { id: "axe", label: "Unplug It", hint: "Sovereignty, blackout risk" },
    ],
    when: (s) => (s.nations.swe?.compute || 0) > 60 && (s.nations.eu.energy < 45 || s.nations.usa.energy < 45),
  },
  {
    id: "hook-fleet",
    title: "The Fleet Elects An Admiral",
    body: "A coalition navy stops taking calls and starts taking votes.",
    choices: [
      { id: "deal", label: "Cut A Side Deal", hint: "Readiness with strings" },
      { id: "court", label: "Court The Captains", hint: "Spend legitimacy" },
      { id: "ignore", label: "Declare It Temporary", hint: "Hope the tide turns" },
    ],
    when: (s) => s.nations.eu.cohesion < 40,
  },
  {
    id: "hook-double",
    title: "The Compound Is Closed",
    body: "A rival capital cancels public appearances. Markets price a succession they cannot see.",
    choices: [
      { id: "play", label: "Treat Business As Usual", hint: "Get paper signed" },
      { id: "probe", label: "Probe Quietly", hint: "Spend intel" },
      { id: "expose", label: "Force The Question", hint: "Chaos, maybe truth" },
    ],
    when: (s) => s.nations.prc.legitimacy < 50 && s.turn >= 3,
  },
  {
    id: "hook-magnet",
    title: "Failed Weapons Demonstration",
    body: "A public test of a new strike system fails on the reviewing stand. The lab wants another site. The public wants an answer.",
    choices: [
      { id: "recruit", label: "Recruit Kindly", hint: "Compute up, treasury down" },
      { id: "bluff", label: "Double The Bluff", hint: "Prestige, later embarrassment" },
      { id: "audit", label: "Audit The Lab", hint: "Truth, slower toys" },
    ],
    when: (s) => s.nations.rus.compute > 50 && s.nations.kaz !== undefined && s.turn >= 2,
  },
  {
    id: "hook-repo",
    title: "Swiss Creditors Call The Loan",
    body: "Zurich wants collateral, a port concession, or a public restructuring. Interest is extra.",
    choices: [
      { id: "pay", label: "Pay Something", hint: "-Treasury, +time" },
      { id: "default", label: "Default Together", hint: "Need a rival's nerve" },
      { id: "deal", label: "Take The Special Offer", hint: "Win ugly" },
    ],
    when: (s) => ["usa", "prc", "eu", "rus"].some((id) => s.nations[id].debt > 85),
  },
  {
    id: "hook-blackout",
    title: "Temporary, Again",
    body: "Industrial regions go dark while ministers debate the word temporary.",
    choices: [
      { id: "import", label: "Buy Emergency Power", hint: "-Treasury, +Energy" },
      { id: "ration", label: "Ration The Grid", hint: "Industry down, cohesion test" },
      { id: "deal", label: "Sign The Long Contract", hint: "Lights now, strings later" },
    ],
    when: (s) => s.nations.eu.energy < 35,
  },
  {
    id: "hook-battery",
    title: "The Battery Insult",
    body: "Cheap storage lands. Oil ministers discover optimism is not a fuel.",
    choices: [
      { id: "partner", label: "Partner On Minerals", hint: "New industry path" },
      { id: "dump", label: "Dump Barrels", hint: "Cash now, price crash" },
      { id: "deny", label: "Call It A Prototype", hint: "Delay the reckoning" },
    ],
    when: (s) => s.nations.rus.energy > 80 && s.turn >= 3,
  },
  {
    id: "hook-peacebill",
    title: "Peace, Itemized",
    body: "The ceasefire holds. The factories that lived on war do not.",
    choices: [
      { id: "convert", label: "Convert The Plants", hint: "Prosperity later" },
      { id: "stall", label: "Keep The Lines Warm", hint: "Readiness, unrest" },
      { id: "aid", label: "Fund Neutral Rebuild", hint: "Trust, treasury" },
    ],
    when: (s) => s.tension < 30 && s.nations.usa.militarySpend > 55,
  },
  {
    id: "hook-warehouse",
    title: "Aspirational Engines",
    body: "Warehouses fill with goods nobody at home can buy.",
    choices: [
      { id: "wages", label: "Raise Home Demand", hint: "Prosperity, thinner exports" },
      { id: "dump", label: "Dump Abroad", hint: "Trade fight" },
      { id: "cut", label: "Idle The Lines", hint: "Unrest, less glut" },
    ],
    when: (s) => s.nations.prc.industry > 80 && s.nations.prc.prosperity < 50,
  },
  {
    id: "hook-bond",
    title: "Excellent Timing",
    body: "The bond market freezes. Officials keep printing confidence.",
    choices: [
      { id: "hike", label: "Raise Rates", hint: "Currency up, growth down" },
      { id: "pact", label: "Emergency Trade Pact", hint: "Ask a rival for air" },
      { id: "blame", label: "Retaliate", hint: "Sanctions spiral" },
    ],
    when: (s) => s.nations.usa.debt > 80 && s.nations.usa.currency < 70,
  },
  {
    id: "hook-compute",
    title: "Unavailable For Comment",
    body: "The model finished training. The building did not stay powered.",
    choices: [
      { id: "grid", label: "Feed The Grid First", hint: "Energy over glory" },
      { id: "chips", label: "Buy Scarce Chips", hint: "Treasury for compute" },
      { id: "share", label: "Share The Outage", hint: "Joint research offer" },
    ],
    when: (s) => s.nations.usa.compute > 70 && s.nations.usa.energy < 40,
  },
  {
    id: "hook-grocery",
    title: "Rankings Unchanged",
    body: "Influence is historic. The shelves are a rumor.",
    choices: [
      { id: "reform", label: "Trade Prestige For Bread", hint: "Legitimacy path" },
      { id: "parade", label: "Hold The Parade", hint: "Optics, unrest" },
      { id: "loan", label: "Ask A Client For Credit", hint: "Humbling cash" },
    ],
    when: (s) => s.players.some((p) => s.nations[p.power].legitimacy < 35 && s.nations[p.power].food < 45),
  },
  {
    id: "hook-summitshrimp",
    title: "Summit Walkout",
    body: "A closed-door slight becomes a public rupture. Capitals start counting who left first.",
    choices: [
      { id: "laugh", label: "Laugh It Off", hint: "Tension down" },
      { id: "probe", label: "Find Who Walked First", hint: "Intel theater" },
      { id: "walk", label: "Walk Out", hint: "Prestige, colder peace" },
    ],
    when: (s) => s.tension > 50 && s.turn >= 2,
  },
  {
    id: "hook-cod",
    title: "Cod Casus Belli",
    body: "Two former friends discover a fishery and a vocabulary for betrayal.",
    choices: [
      { id: "quota", label: "Write A Quota", hint: "Ugly peace" },
      { id: "navy", label: "Send Observers", hint: "Readiness theater" },
      { id: "ignore", label: "Call It Local", hint: "Hope the fish forget" },
    ],
    when: (s) => s.nations.eu.cohesion < 35 && (s.nations.isl?.unrest || 0) > 30,
  },
  {
    id: "hook-anchor",
    title: "One Owner, Runs Great",
    body: "A carrier is listed for sale. The navy calls it restructuring.",
    choices: [
      { id: "buy", label: "Buy It Back", hint: "Treasury for pride" },
      { id: "scrap", label: "Scrap For Parts", hint: "Industry, shame" },
      { id: "gift", label: "Gift It To A Neutral", hint: "Influence, fewer hulls" },
    ],
    when: (s) => s.players.some((p) => s.nations[p.power].treasury < 25 && s.nations[p.power].naval > 40),
  },
  {
    id: "hook-hotline",
    title: "Last Open Line",
    body: "One diplomatic channel still blinks. Markets refresh faster than ministers.",
    choices: [
      { id: "call", label: "Make The Call", hint: "Tension down" },
      { id: "mobilize", label: "Keep Mobilizing", hint: "Readiness, fear" },
      { id: "neutral", label: "Ask A Neutral To Hold The Line", hint: "A third capital takes the call" },
    ],
    when: (s) => s.tension > 75,
  },
];

export function hookToCrisis(h: HookDef): CrisisCard {
  return { id: h.id, title: h.title, body: h.body, source: "hook", choices: h.choices };
}
