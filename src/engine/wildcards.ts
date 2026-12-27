import { bump } from "./nations.ts";
import { emit, factor } from "./log.ts";
import { clamp, nextRng } from "./rng.ts";
import type { MatchState, Nation, NationId, WildcardOffer } from "./types.ts";

export type { WildcardOffer };

type Angle = "maga" | "liberal" | "globalist" | "corporate" | "historic" | "dark" | "grim" | "fun" | "tech" | "green";

interface Card extends WildcardOffer {
  angle: Angle;
  passNow: (s: MatchState) => void;
  passLater: (s: MatchState) => void;
  rejectFx: (s: MatchState, split: boolean) => void;
  passLine: string;
  rejectLine: string;
  regretLine: string;
}

function allPowers(s: MatchState): Nation[] {
  return s.players.map((p) => s.nations[p.power]).filter(Boolean);
}
function neutrals(s: MatchState): Nation[] {
  return Object.values(s.nations).filter((n) => n.kind === "neutral");
}
function hit(ns: Nation[], field: keyof Nation, d: number) {
  for (const n of ns) bump(n, field as any, d);
}
function leanShift(s: MatchState, d: number) {
  for (const n of neutrals(s)) {
    for (const p of s.players) n.lean[p.power] = clamp((n.lean[p.power] || 40) + d);
  }
}

export const WILDCARDS: Card[] = [
  {
    id: "sunless",
    title: "THE TWO-WEEK SUNLESS EXPERIMENT",
    body: "A scientific coalition wants orbital shades for fourteen days to test civilization's energy resilience. Crops, grids, and every weather app would notice.",
    angle: "tech",
    passLine: "THE SHADES DEPLOY. NOON LOOKS LIKE DUSK. LABS CHEER. FIELDS DO NOT.",
    rejectLine: "SCIENTISTS CELEBRATE THE DEBATE. SOLAR LOBBYISTS REQUEST SOMEBODY EXPLAIN THE EXPERIMENT.",
    regretLine: "SUNLESS FALLOUT: GRAIN BINS ECHO. AI LABS PUBLISH A PAPER NOBODY CAN EAT.",
    passNow: (s) => { hit(allPowers(s), "compute", 10); hit(allPowers(s), "ai", 8); hit(allPowers(s), "energy", -12); hit(allPowers(s), "grain", -14); hit(allPowers(s), "food", -10); hit(allPowers(s), "unrest", 12); s.globalTrade = clamp(s.globalTrade - 6); },
    passLater: (s) => { hit(allPowers(s), "compute", 6); hit(allPowers(s), "food", -6); hit(allPowers(s), "unrest", 6); },
    rejectFx: (s, split) => { hit(allPowers(s), "legitimacy", split ? -3 : 2); if (split) s.tension = clamp(s.tension + 4); },
  },
  {
    id: "one-currency",
    title: "ABOLISH ALL NATIONAL CURRENCIES",
    body: "Replace every national currency with one experimental global settlement unit. Banks call it efficiency. Treasuries call it a coup.",
    angle: "globalist",
    passLine: "ONE UNIT TO SETTLE THEM ALL. BORDERS STILL EXIST. MONEY DOES NOT.",
    rejectLine: "CENTRAL BANKS EXHALE. THE PROPOSAL IS FILED UNDER NEVER AGAIN.",
    regretLine: "SETTLEMENT UNIT HOLDS — UNTIL SOMEBODY ASKS WHO PRINTS IT.",
    passNow: (s) => { hit(allPowers(s), "trade", 10); hit(allPowers(s), "currency", -16); hit(allPowers(s), "gold", -8); hit(allPowers(s), "sovereignty", -12); s.globalTrade = clamp(s.globalTrade + 8); leanShift(s, -4); },
    passLater: (s) => { hit(allPowers(s), "inflation", 8); hit(allPowers(s), "unrest", 7); hit(allPowers(s), "trade", 4); },
    rejectFx: (s, split) => { hit(allPowers(s), "currency", split ? -3 : 3); if (split) s.hostility = clamp(s.hostility + 5); },
  },
  {
    id: "four-day",
    title: "THE GLOBAL FOUR-DAY WORKWEEK",
    body: "Mandate a shorter workweek across participating nations — unless you are at war. Unions already printed the shirts.",
    angle: "liberal",
    passLine: "FRIDAY IS CANCELLED. MORALE SOARS. FACTORY FLOORS LOOK CONFUSED.",
    rejectLine: "BOSSES KEEP THE FIFTH DAY. WORKERS KEEP THE GRUDGE.",
    regretLine: "FOUR-DAY WEEK: HOSPITALS AND SHIPYARDS FILE FOR A FIFTH DAY EXCEPTION.",
    passNow: (s) => { hit(allPowers(s), "legitimacy", 8); hit(allPowers(s), "unrest", -10); hit(allPowers(s), "gdp", -8); hit(allPowers(s), "industry", -4); },
    passLater: (s) => { hit(allPowers(s), "prosperity", 6); hit(allPowers(s), "industry", s.tension > 60 ? -4 : 3); },
    rejectFx: (s, split) => { hit(allPowers(s), "unrest", split ? 4 : 2); },
  },
  {
    id: "free-power",
    title: "FREE ENERGY FOR EVERYONE",
    body: "Household electricity is free for one year. The public loves it. The grid has not been consulted.",
    angle: "liberal",
    passLine: "THE METERS STOP. THE KETTLES DO NOT. TREASURIES REACH FOR A BIGGER FUSE.",
    rejectLine: "UTILITIES SURVIVE. VOTERS FILE THE SLOGAN FOR NEXT CYCLE.",
    regretLine: "FREE ELECTRICITY PROGRAM TRIGGERS RECORD INDUSTRIAL DEMAND!",
    passNow: (s) => { hit(allPowers(s), "prosperity", 12); hit(allPowers(s), "legitimacy", 8); hit(allPowers(s), "treasury", -14); hit(allPowers(s), "energy", -10); hit(allPowers(s), "debt", 10); },
    passLater: (s) => { hit(allPowers(s), "energy", -12); hit(allPowers(s), "industry", 6); hit(allPowers(s), "unrest", 6); },
    rejectFx: (s, split) => { hit(allPowers(s), "legitimacy", split ? -4 : -1); },
  },
  {
    id: "ai-pause",
    title: "THE WORLDWIDE AI MORATORIUM",
    body: "Pause frontier AI development for twelve months. Safety teams cheer. Labs in basements do not take minutes.",
    angle: "liberal",
    passLine: "THE BIG MODELS STOP — ON PAPER. COMPUTE MARKETS LOOK FOR A BACK DOOR.",
    rejectLine: "LABS KEEP TRAINING. ETHICISTS KEEP WRITING LETTERS.",
    regretLine: "AI PAUSE: ONE CAPITAL COMPLIED. ANOTHER DID NOT. THE GAP IS NOW A WEAPON.",
    passNow: (s) => { hit(allPowers(s), "ai", -10); hit(allPowers(s), "compute", -6); hit(allPowers(s), "legitimacy", 6); hit(allPowers(s), "intel", 4); },
    passLater: (s) => { hit(allPowers(s), "ai", -4); hit(allPowers(s), "industry", -3); hit(allPowers(s), "unrest", 3); },
    rejectFx: (s, split) => { if (split) { hit(allPowers(s), "ai", 2); s.tension = clamp(s.tension + 5); } },
  },
  {
    id: "open-borders-30",
    title: "OPEN EVERY BORDER FOR 30 DAYS",
    body: "Temporarily remove ordinary entry restrictions worldwide. Airports already sold the tickets.",
    angle: "globalist",
    passLine: "THE GATES OPEN. HOTELS FILL. HOUSING MINISTERS REACH FOR A CALCULATOR.",
    rejectLine: "BORDERS STAY. TRAVEL LOBBIES SEND A VERY POLITE COMPLAINT.",
    regretLine: "THIRTY OPEN DAYS: LABOR MOVES. SHELTERS OVERFLOW. SOMEBODY HAS TO COUNT.",
    passNow: (s) => { hit(allPowers(s), "trade", 8); hit(allPowers(s), "prosperity", 4); hit(allPowers(s), "unrest", 8); hit(allPowers(s), "food", -6); hit(allPowers(s), "cohesion", -8); leanShift(s, 4); },
    passLater: (s) => { hit(allPowers(s), "industry", 4); hit(allPowers(s), "unrest", 6); hit(allPowers(s), "sovereignty", -4); },
    rejectFx: (s, split) => { hit(allPowers(s), "cohesion", split ? -3 : 2); },
  },
  {
    id: "ban-gold",
    title: "BAN ALL PRIVATE GOLD OWNERSHIP",
    body: "Privately held gold must be exchanged for government bonds. Vaults have opinions. So do grandmothers.",
    angle: "grim",
    passLine: "THE GOLD MOVES TO THE STATE. CONFIDENCE MOVES TO THE EXITS.",
    rejectLine: "VAULTS STAY PRIVATE. BOND SALESMEN LOOK DISAPPOINTED.",
    regretLine: "GOLD BAN: BLACK MARKETS INVENT A NEW KARAT OVERNIGHT.",
    passNow: (s) => { hit(allPowers(s), "gold", 12); hit(allPowers(s), "treasury", 8); hit(allPowers(s), "currency", -10); hit(allPowers(s), "legitimacy", -8); hit(allPowers(s), "unrest", 10); },
    passLater: (s) => { hit(allPowers(s), "financeShare", -6); hit(allPowers(s), "unrest", 5); },
    rejectFx: (s, split) => { hit(allPowers(s), "gold", split ? 2 : 0); hit(allPowers(s), "legitimacy", split ? -2 : 1); },
  },
  {
    id: "meat-holiday",
    title: "THE GLOBAL MEAT HOLIDAY",
    body: "Suspend commercial meat sales for one month. Ranchers are already in the lobby. Vegetarians brought snacks.",
    angle: "green",
    passLine: "THE WORLD'S GOVERNMENTS PREPARE FOR THIRTY DAYS WITHOUT COMMERCIAL MEAT. FARMERS ARE NOT AMUSED.",
    rejectLine: "LIVESTOCK MARKETS RECOVER. AGRICULTURAL MINISTERS DEMAND AN EXPLANATION.",
    regretLine: "MEAT HOLIDAY: SUBSTITUTE AISLES SELL OUT. SOMEBODY MEETS A BLACK-MARKET BRISKET.",
    passNow: (s) => { hit(allPowers(s), "meat", -16); hit(allPowers(s), "unrest", 8); hit(allPowers(s), "legitimacy", 3); hit(allPowers(s), "food", -4); },
    passLater: (s) => { hit(allPowers(s), "grain", 4); hit(allPowers(s), "unrest", 4); hit(allPowers(s), "prosperity", -3); },
    rejectFx: (s, split) => { hit(allPowers(s), "meat", 2); if (split) hit(allPowers(s), "legitimacy", -2); },
  },
  {
    id: "mil-pause",
    title: "THE GREAT MILITARY PAUSE",
    body: "All participating nations suspend military exercises for six months. Satellites will be asked to squint.",
    angle: "historic",
    passLine: "THE RANGES GO QUIET. ACCOUNTANTS SMILE. GENERALS COUNT THE DAYS.",
    rejectLine: "EXERCISES CONTINUE. PEACE GROUPS SEND A PRESS RELEASE AND A SIGH.",
    regretLine: "MILITARY PAUSE: ONE SIDE DRILLED ANYWAY. THE OTHER FILED A COMPLAINT.",
    passNow: (s) => { s.tension = clamp(s.tension - 12); hit(allPowers(s), "readiness", -10); hit(allPowers(s), "treasury", 6); hit(allPowers(s), "militarySpend", -8); },
    passLater: (s) => { hit(allPowers(s), "readiness", -6); s.tension = clamp(s.tension + (s.hostility > 50 ? 8 : -2)); },
    rejectFx: (s, split) => { if (split) s.tension = clamp(s.tension + 6); else s.tension = clamp(s.tension + 2); },
  },
  {
    id: "debt-jubilee",
    title: "THE INTERNATIONAL DEBT JUBILEE",
    body: "Cancel a portion of participating sovereign debt. Debtors weep with joy. Creditors weep with math.",
    angle: "globalist",
    passLine: "THE LEDGERS FORGIVE. THE BOND MARKET DOES NOT FORGET.",
    rejectLine: "DEBT STANDS. FINANCE MINISTERS KEEP THEIR ULCERS.",
    regretLine: "JUBILEE HANGOVER: CHEAP RELIEF, EXPENSIVE NEXT LOAN.",
    passNow: (s) => { hit(allPowers(s), "debt", -18); hit(allPowers(s), "treasury", 8); hit(allPowers(s), "currency", -8); hit(allPowers(s), "financeShare", -6); s.globalTrade = clamp(s.globalTrade - 5); },
    passLater: (s) => { hit(allPowers(s), "currency", -6); hit(allPowers(s), "inflation", 6); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "currency", -4); },
  },
  {
    id: "moon-auction",
    title: "AUCTION EXCLUSIVE RIGHTS TO THE MOON'S DARK SIDE",
    body: "Sell the far side to the highest consortium. NASA wants a lawyer. The moon was not invited.",
    angle: "corporate",
    passLine: "THE GAVEL FALLS. GOLD LANDS. ORBITAL LAWYERS MULTIPLY.",
    rejectLine: "THE MOON STAYS UNLISTED. SPACE LOBBIES SEND A BROCHURE.",
    regretLine: "DARK-SIDE LEASE: A RIVAL PARKS A TELESCOPE IN YOUR EXCLUSIVE DARKNESS.",
    passNow: (s) => { hit(allPowers(s), "gold", 14); hit(allPowers(s), "gdp", 8); hit(allPowers(s), "space", 4); s.tension = clamp(s.tension + 10); hit(allPowers(s), "legitimacy", -3); },
    passLater: (s) => { hit(allPowers(s), "space", 4); s.tension = clamp(s.tension + 6); hit(allPowers(s), "intel", -3); },
    rejectFx: (s, split) => { if (split) s.tension = clamp(s.tension + 4); },
  },
  {
    id: "compute-credits",
    title: "REPLACE NATIONAL CURRENCY WITH SOVEREIGN COMPUTE CREDITS",
    body: "Money becomes processing time. Chip fabs become central banks. Grandparents request a pamphlet.",
    angle: "tech",
    passLine: "WALLETS SHOW FLOPS. GOLD LOOKS AT THE CAMERA.",
    rejectLine: "BANKS KEEP THE OLD NUMBERS. CHIP LOBBIES KEEP THE DREAM.",
    regretLine: "COMPUTE CREDITS: A POWER OUTAGE JUST BECAME A BANK RUN.",
    passNow: (s) => { hit(allPowers(s), "ai", 12); hit(allPowers(s), "chips", 12); hit(allPowers(s), "compute", 10); hit(allPowers(s), "gold", -10); hit(allPowers(s), "currency", -12); hit(allPowers(s), "financeShare", -8); },
    passLater: (s) => { hit(allPowers(s), "energy", -8); hit(allPowers(s), "unrest", 6); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "currency", -3); },
  },
  {
    id: "drone-border",
    title: "OUTSOURCE BORDER PATROL TO AUTONOMOUS DRONE SWARMS",
    body: "The fence gets a firmware update. Allies ask who holds the kill switch. The swarm does not take questions.",
    angle: "maga",
    passLine: "THE SWARMS TAKE THE LINE. PAYROLL SHRINKS. INCIDENT REPORTS DO NOT.",
    rejectLine: "HUMANS KEEP THE BORDER. DRONE VENDORS KEEP THE DECK.",
    regretLine: "DRONE BORDER: A FRIENDLY CONVOY IS FLAGGED. AN ALLIANCE MEETING RUNS LONG.",
    passNow: (s) => { hit(allPowers(s), "readiness", 6); hit(allPowers(s), "treasury", 6); hit(allPowers(s), "troops", -40); hit(allPowers(s), "intel", 4); leanShift(s, -6); s.tension = clamp(s.tension + 6); },
    passLater: (s) => { hit(allPowers(s), "unrest", 5); s.hostility = clamp(s.hostility + 6); },
    rejectFx: (s, split) => { if (split) leanShift(s, -2); },
  },
  {
    id: "corp-navy",
    title: "LEGALIZE CORPORATE PRIVATE NAVIES TO GUARD TRADE LANES",
    body: "Mega-corps want hulls with logos. Admirals want a chain of command that is not a quarterly call.",
    angle: "corporate",
    passLine: "LOGO HULLS SAIL. OIL MOVES. SOMEBODY ELSE OWNS THE ESCORT.",
    rejectLine: "THE NAVY KEEPS THE LANES. BOARDS KEEP THE PITCH DECK.",
    regretLine: "PRIVATE NAVIES: A CONSORTIUM INVOICES YOU FOR YOUR OWN STRAIT.",
    passNow: (s) => { hit(allPowers(s), "oil", 10); hit(allPowers(s), "trade", 12); hit(allPowers(s), "naval", -8); hit(allPowers(s), "sovereignty", -8); s.globalTrade = clamp(s.globalTrade + 6); },
    passLater: (s) => { hit(allPowers(s), "naval", -6); hit(allPowers(s), "treasury", -4); hit(allPowers(s), "unrest", 3); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "trade", -2); },
  },
  {
    id: "war-workweek",
    title: "MANDATORY 4-DAY WORKWEEK — UNLESS WE'RE AT WAR",
    body: "Peace means Friday off. Tension means Friday's back. HR requests a tension API.",
    angle: "fun",
    passLine: "PEACETIME FRIDAYS ARE HOLY. THE GENERAL STAFF BOOKMARKS THE EXCEPTION.",
    rejectLine: "FIVE DAYS STAND. THE SLOGAN GOES ON A STICKER.",
    regretLine: "WAR CLAUSE: TENSION TICKED UP. FRIDAY GOT DRAFTED.",
    passNow: (s) => { hit(allPowers(s), "unrest", -8); hit(allPowers(s), "legitimacy", 6); hit(allPowers(s), "gdp", s.tension > 55 ? 2 : -6); },
    passLater: (s) => { if (s.tension > 60) hit(allPowers(s), "gdp", 4); else hit(allPowers(s), "prosperity", 5); },
    rejectFx: (s) => { hit(allPowers(s), "unrest", 2); },
  },
  {
    id: "debt-audit-72",
    title: "DECLARE A 72-HOUR GLOBAL DEBT AUDIT AND FREEZE",
    body: "Every ledger pauses while somebody counts. Markets hate a timeout. Treasuries love a flashlight.",
    angle: "maga",
    passLine: "THE CLOCK STARTS. CREDIT STOPS. SOMEBODY'S LEVERAGE JUST BECAME PUBLIC.",
    rejectLine: "LEDGERS KEEP SPINNING. AUDITORS KEEP THE FANTASY.",
    regretLine: "DEBT FREEZE: ALLIES HALT CREDIT LINES. THE FLASHLIGHT FOUND EVERYONE.",
    passNow: (s) => { hit(allPowers(s), "treasury", 8); hit(allPowers(s), "debt", -4); hit(allPowers(s), "currency", -10); s.globalTrade = clamp(s.globalTrade - 8); leanShift(s, -5); },
    passLater: (s) => { hit(allPowers(s), "currency", -4); hit(allPowers(s), "trade", -4); },
    rejectFx: (s, split) => { if (split) s.globalTrade = clamp(s.globalTrade - 3); },
  },
  {
    id: "megatunnel",
    title: "BUILD A 500-MILE UNDERSEA MEGATUNNEL TO A NEUTRAL NEIGHBOR",
    body: "A concrete miracle. Also a sabotage piñata. Engineers brought champagne and a very long drill.",
    angle: "fun",
    passLine: "THE DRILL STARTS. GOLD LEAVES. TRADE DREAMS IN REBAR.",
    rejectLine: "THE STRAIT STAYS A STRAIT. CONTRACTORS SEND A MOOD BOARD.",
    regretLine: "MEGATUNNEL: A SABOTEUR JUST LEARNED THE SCHEDULE.",
    passNow: (s) => { hit(allPowers(s), "gold", -12); hit(allPowers(s), "treasury", -10); hit(allPowers(s), "trade", 4); hit(allPowers(s), "rareEarths", 4); },
    passLater: (s) => { hit(allPowers(s), "trade", 12); hit(allPowers(s), "rareEarths", 8); hit(allPowers(s), "readiness", -3); },
    rejectFx: (s, split) => { if (split) leanShift(s, -2); },
  },
  {
    id: "chip-citizenship",
    title: "OFFER INSTANT CITIZENSHIP TO ANY FOREIGN MICROCHIP ENGINEER",
    body: "Talent gets a passport at the airport. Sending capitals get a grudge. HR gets a stamp.",
    angle: "tech",
    passLine: "THE ENGINEERS LAND. THE FABS HUM. SOMEBODY'S MINISTRY OF EXIT IS FURIOUS.",
    rejectLine: "PASSPORTS STAY SLOW. LABS KEEP POACHING THE OLD WAY.",
    regretLine: "CHIP CITIZENSHIP: SANCTIONS DRAFTS APPEAR. THE TALENT ALREADY UNPACKED.",
    passNow: (s) => { hit(allPowers(s), "chips", 14); hit(allPowers(s), "ai", 10); hit(allPowers(s), "compute", 8); leanShift(s, -8); s.hostility = clamp(s.hostility + 6); },
    passLater: (s) => { hit(allPowers(s), "sanctionsHeat", 6); hit(allPowers(s), "industry", 4); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "chips", 2); },
  },
  {
    id: "ban-algo",
    title: "BAN ALL FOREIGN SOCIAL MEDIA ALGORITHMS OVERNIGHT",
    body: "The feed goes local. Covert shops lose a megaphone. Teenagers lose a religion.",
    angle: "maga",
    passLine: "THE APPS GO DARK. PROPAGANDA COUGHS. THE STREET FINDS A NEW RUMOR.",
    rejectLine: "THE FEED STAYS GLOBAL. COUNTER-INTEL KEEPS SCROLLING.",
    regretLine: "ALGO BAN: DIPLOMATS ARE MAD. THE DOMESTIC FEED GOT WEIRDER.",
    passNow: (s) => { hit(allPowers(s), "intel", 8); hit(allPowers(s), "sovereignty", 8); hit(allPowers(s), "unrest", 8); hit(allPowers(s), "legitimacy", -4); leanShift(s, -6); },
    passLater: (s) => { hit(allPowers(s), "unrest", 4); hit(allPowers(s), "cohesion", -3); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "legitimacy", -3); },
  },
  {
    id: "lease-port",
    title: "LEASE YOUR LARGEST DEEP-WATER PORT TO A MYSTERIOUS CONSORTIUM",
    body: "Gold now. Questions later. The navy notices the new badges before the press does.",
    angle: "dark",
    passLine: "THE WIRE HITS. THE CRANES KEEP MOVING. THE BADGES ARE NOT YOURS.",
    rejectLine: "THE PORT STAYS SOVEREIGN. THE CONSORTIUM STAYS A RUMOR.",
    regretLine: "PORT LEASE: A SHADOW NETWORK NOW HAS A BERTH AND AN OPINION.",
    passNow: (s) => { hit(allPowers(s), "gold", 16); hit(allPowers(s), "treasury", 10); hit(allPowers(s), "naval", -8); hit(allPowers(s), "readiness", -6); hit(allPowers(s), "sovereignty", -10); },
    passLater: (s) => { hit(allPowers(s), "intel", -6); hit(allPowers(s), "naval", -4); for (const n of allPowers(s)) if (!n.hidden.includes("COMPROMISED")) n.hidden.push("COMPROMISED"); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "gold", 2); },
  },
  {
    id: "cloud-seed",
    title: "LAUNCH PROJECT CLOUD-SEED TO STEAL RAIN FROM NEIGHBORING BASINS",
    body: "Your grain gets the weather. Their reservoirs get a lawyer. The clouds were not asked.",
    angle: "grim",
    passLine: "RAIN FOLLOWS THE PLANES. DROUGHT FOLLOWS THE BORDER.",
    rejectLine: "CLOUDS KEEP THEIR SCHEDULE. FARM LOBBIES KEEP THE PETITION.",
    regretLine: "CLOUD-SEED: A NEIGHBOR SHUTS A CANAL AND A HOTLINE ON THE SAME DAY.",
    passNow: (s) => { hit(allPowers(s), "grain", 12); hit(allPowers(s), "meat", 6); hit(allPowers(s), "food", 6); s.tension = clamp(s.tension + 10); leanShift(s, -8); },
    passLater: (s) => { s.tension = clamp(s.tension + 8); hit(allPowers(s), "trade", -6); hit(allPowers(s), "unrest", 4); },
    rejectFx: (s, split) => { if (split) s.tension = clamp(s.tension + 3); },
  },
  {
    id: "airliner-lift",
    title: "CONVERT 30% OF COMMERCIAL AIRLINERS INTO EMERGENCY MILITARY TRANSPORTS",
    body: "Holiday routes become lift. Travel headlines become doctrine. Frequent flyers become infantry-adjacent.",
    angle: "historic",
    passLine: "THE LIVERY CHANGES. AIRLIFT SURGES. TOURISM FILES A COMPLAINT.",
    rejectLine: "THE AISLES STAY CIVILIAN. MOBILITY STAYS A BRIEFING SLIDE.",
    regretLine: "AIRLINER LIFT: GDP TAKES THE WINDOW SEAT. THE FRONT GETS THE CARGO HOLD.",
    passNow: (s) => { hit(allPowers(s), "air", 12); hit(allPowers(s), "readiness", 8); hit(allPowers(s), "gdp", -8); hit(allPowers(s), "trade", -6); },
    passLater: (s) => { hit(allPowers(s), "air", 4); hit(allPowers(s), "prosperity", -4); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "readiness", 2); },
  },
  {
    id: "dump-files",
    title: "RELEASE 40 YEARS OF CLASSIFIED INTELLIGENCE FILES TO THE PUBLIC",
    body: "Sunlight as a weapon. Your spies live in the same archive as theirs. Historians bring a wheelbarrow.",
    angle: "liberal",
    passLine: "THE FILES DROP. RIVAL NETWORKS FLINCH. YOUR ASSETS UPDATE THEIR NAMES.",
    rejectLine: "THE SAFE STAYS SHUT. BOTH SERVICES KEEP THEIR MYTHS.",
    regretLine: "FILE DUMP: THE STREET KNOWS TOO MUCH. SO DOES THE OTHER SIDE.",
    passNow: (s) => { hit(allPowers(s), "legitimacy", 8); hit(allPowers(s), "intel", -12); s.hostility = clamp(s.hostility - 4); hit(allPowers(s), "unrest", 5); },
    passLater: (s) => { hit(allPowers(s), "intel", -6); hit(allPowers(s), "legitimacy", 3); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "legitimacy", -2); },
  },
  {
    id: "nationalize-ai",
    title: "NATIONALIZE EVERY DOMESTIC AI DATA CENTER OVERNIGHT",
    body: "The racks become a ministry. Capital looks at plane tickets. Cyber command looks at a key.",
    angle: "grim",
    passLine: "THE STATE OWNS THE MODELS. THE MONEY OWNS A SUITCASE.",
    rejectLine: "THE RACKS STAY PRIVATE. THE BRIEFING STAYS HYPOTHETICAL.",
    regretLine: "AI NATIONALIZATION: CYBER EDGE UP. GDP FILES A FORWARDING ADDRESS.",
    passNow: (s) => { hit(allPowers(s), "ai", 14); hit(allPowers(s), "compute", 10); hit(allPowers(s), "gdp", -12); hit(allPowers(s), "treasury", -6); hit(allPowers(s), "financeShare", -8); },
    passLater: (s) => { hit(allPowers(s), "gdp", -6); hit(allPowers(s), "unrest", 5); hit(allPowers(s), "intel", 6); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "ai", 2); },
  },
  {
    id: "secret-bullion",
    title: "MINT A SECRET STRATEGIC RESERVE OF PHYSICAL GOLD BULLION",
    body: "A quiet vault against a loud world. Procurement waits. The forklift does not issue a press release.",
    angle: "maga",
    passLine: "THE BARS MOVE IN THE NIGHT. THE BUDGET LOOKS THINNER IN THE DAY.",
    rejectLine: "THE VAULT STAYS A SLIDE. SPENDERS KEEP THE FLOOR.",
    regretLine: "BULLION RESERVE: SANCTIONS BOUNCE. THE ARMY WAITS ON A PURCHASE ORDER.",
    passNow: (s) => { hit(allPowers(s), "gold", 14); hit(allPowers(s), "currency", 6); hit(allPowers(s), "militarySpend", -8); hit(allPowers(s), "readiness", -4); },
    passLater: (s) => { hit(allPowers(s), "sanctionsHeat", -6); hit(allPowers(s), "readiness", -3); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "gold", 2); },
  },
  {
    id: "open-cure",
    title: "SPONSOR A GLOBAL OPEN-SOURCE CURE INITIATIVE",
    body: "Vaccines and meds as a public good. Pharma GDP files a dissent. Clinics open a window.",
    angle: "liberal",
    passLine: "THE FORMULAS GO PUBLIC. TRUST JUMPS. SHAREHOLDERS SCHEDULE A WAKE.",
    rejectLine: "PATENTS STAND. THE CLINICS KEEP WAITING ON A LICENSE.",
    regretLine: "OPEN CURE: ALLIES CLAP. DOMESTIC PHARMA PAYROLL SHRINKS.",
    passNow: (s) => { hit(allPowers(s), "vaccines", 12); hit(allPowers(s), "meds", 12); hit(allPowers(s), "cures", 10); hit(allPowers(s), "legitimacy", 8); hit(allPowers(s), "gdp", -8); leanShift(s, 8); s.tension = clamp(s.tension - 6); },
    passLater: (s) => { hit(allPowers(s), "prosperity", 4); hit(allPowers(s), "gdp", -4); },
    rejectFx: (s, split) => { if (split) leanShift(s, 2); },
  },
  {
    id: "solar-mirror",
    title: "CONSTRUCT AN ORBITAL SOLAR MIRROR OVER YOUR CAPITAL",
    body: "Unlimited local power and a sky that looks like a boast. Rivals see a weapon. Tourists see a postcard.",
    angle: "tech",
    passLine: "THE MIRROR UNFOLDS. THE CAPITAL GLOWS. EVERY RADAR IN RANGE FILES A MEMO.",
    rejectLine: "THE SKY STAYS UNDECORATED. THE GRID KEEPS ITS OLD ARGUMENTS.",
    regretLine: "ORBITAL MIRROR: PRESTIGE UP. SOMEBODY'S SPACE FORCE WANTS A SHOT.",
    passNow: (s) => { hit(allPowers(s), "energy", 12); hit(allPowers(s), "legitimacy", 6); hit(allPowers(s), "space", 8); s.tension = clamp(s.tension + 10); },
    passLater: (s) => { s.tension = clamp(s.tension + 6); hit(allPowers(s), "space", 4); hit(allPowers(s), "energy", 4); },
    rejectFx: (s, split) => { if (split) s.tension = clamp(s.tension + 3); },
  },
  {
    id: "defector-amnesty",
    title: "OFFER AMNESTY AND SANCTUARY TO DEFECTORS FROM RIVAL REGIMES",
    body: "Their staff becomes your briefing. Their border becomes your waiting room. Their leader becomes poetic about betrayal.",
    angle: "dark",
    passLine: "THE DEFECTORS TALK. THE RIVAL FUMES. THE SHELTERS FILL.",
    rejectLine: "THE DOOR STAYS SHUT. THE FILES STAY OVER THERE.",
    regretLine: "AMNESTY: FREE INTEL. FURIOUS RETALIATION. A HOUSING MATH PROBLEM.",
    passNow: (s) => { hit(allPowers(s), "intel", 10); for (const p of s.players) { const foe = s.players.find((x) => x.power !== p.power); if (foe) bump(s.nations[foe.power], "unrest", 8); } hit(allPowers(s), "food", -5); hit(allPowers(s), "unrest", 6); s.hostility = clamp(s.hostility + 8); },
    passLater: (s) => { hit(allPowers(s), "intel", 4); hit(allPowers(s), "unrest", 4); s.tension = clamp(s.tension + 5); },
    rejectFx: (s, split) => { if (split) s.hostility = clamp(s.hostility + 3); },
  },
  {
    id: "rogue-pact",
    title: "SIGN A SECRET NON-AGGRESSION PACT WITH A ROGUE MICRO-STATE",
    body: "Black-market rare earths and oil at a discount. If World News ever prints it, your allies will want a new seating chart.",
    angle: "dark",
    passLine: "THE PACT IS SIGNED IN A ROOM WITH NO WINDOWS. THE DISCOUNT IS REAL. SO IS THE LEAK RISK.",
    rejectLine: "NO PACT. NO DISCOUNT. NO HEADLINE WAITING TO RUIN DINNER.",
    regretLine: "MICRO-STATE PACT LEAKS. ALLIES ASK IF THE MAP WAS A SUGGESTION.",
    passNow: (s) => { hit(allPowers(s), "oil", 10); hit(allPowers(s), "rareEarths", 10); hit(allPowers(s), "treasury", 4); for (const n of allPowers(s)) if (!n.hidden.includes("COMPROMISED")) n.hidden.push("COMPROMISED"); },
    passLater: (s) => { leanShift(s, -10); hit(allPowers(s), "legitimacy", -6); s.tension = clamp(s.tension + 8); },
    rejectFx: (s, split) => { if (split) leanShift(s, -2); },
  },
  {
    id: "wall-plus",
    title: "BUILD THE WALL, THEN CHARGE THE WORLD TO ADMIRE IT",
    body: "A border as architecture, souvenir, and tariff. Supporters brought flags. Architects brought invoices.",
    angle: "maga",
    passLine: "THE WALL GOES UP. TOURISM AND TARIFFS SHARE A RIBBON-CUTTING.",
    rejectLine: "NO WALL. THE SPEECH STAYS A SPEECH. THE INVOICE STAYS A DRAFT.",
    regretLine: "THE WALL: SOVEREIGNTY UP. TRADE DOWN. POSTCARDS OUTNUMBER CROSSINGS.",
    passNow: (s) => { hit(allPowers(s), "sovereignty", 10); hit(allPowers(s), "treasury", 4); hit(allPowers(s), "trade", -8); hit(allPowers(s), "legitimacy", 4); leanShift(s, -4); },
    passLater: (s) => { hit(allPowers(s), "cohesion", 4); hit(allPowers(s), "trade", -4); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "cohesion", -3); },
  },
  {
    id: "tariff-everything",
    title: "TARIFF EVERY IMPORT THAT ISN'T A FLAG PIN",
    body: "Industrial policy as a lifestyle. Shoppers discover patriotism has a price tag.",
    angle: "maga",
    passLine: "THE TARIFF WALL IS A WALL. FACTORIES CHEER. SHELVES DO MATH.",
    rejectLine: "FREE-ISH TRADE SURVIVES. THE PIN LOBBY LOOKS RELIEVED.",
    regretLine: "UNIVERSAL TARIFF: INDUSTRY HUMS. INFLATION BRINGS A DRUM.",
    passNow: (s) => { hit(allPowers(s), "industry", 10); hit(allPowers(s), "inflation", 8); hit(allPowers(s), "trade", -10); s.globalTrade = clamp(s.globalTrade - 6); },
    passLater: (s) => { hit(allPowers(s), "unrest", 5); hit(allPowers(s), "industry", 3); },
    rejectFx: (s, split) => { if (split) s.globalTrade = clamp(s.globalTrade - 2); },
  },
  {
    id: "pardon-energy",
    title: "PARDON EVERY DOMESTIC ENERGY EXECUTIVE AND DRILL UNTIL THE MAP BLUSHES",
    body: "Permits become a mood. Climate desks become a museum. The barrel gets a parade.",
    angle: "maga",
    passLine: "THE RIGS WAKE. THE TREASURY SMILES. THE AIR GETS AN OPINION.",
    rejectLine: "THE PERMITS STAY PERMITS. THE PARADE STAYS A FLYER.",
    regretLine: "DRILL PARADE: OIL UP. ALLIES ASK ABOUT THE ATMOSPHERE, THEN ABOUT PRICE.",
    passNow: (s) => { hit(allPowers(s), "oil", 14); hit(allPowers(s), "energy", 10); hit(allPowers(s), "treasury", 6); hit(allPowers(s), "legitimacy", -4); leanShift(s, -3); },
    passLater: (s) => { hit(allPowers(s), "unrest", 4); hit(allPowers(s), "oil", 4); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "energy", -2); },
  },
  {
    id: "school-lunch-nato",
    title: "MAKE UNIVERSAL SCHOOL LUNCHES A TREATY OBLIGATION",
    body: "Alliances now include vegetables. Generals request a seating chart next to the cafeteria lady.",
    angle: "liberal",
    passLine: "THE TRAYS ARE STRATEGIC. KIDS EAT. BUDGETS NOTICE.",
    rejectLine: "LUNCH STAYS LOCAL. THE TREATY STAYS ABOUT TANKS.",
    regretLine: "TREATY LUNCH: LEGITIMACY UP. SOMEBODY'S DEFENSE COMMITTEE WANTS A SIDE SALAD.",
    passNow: (s) => { hit(allPowers(s), "food", 8); hit(allPowers(s), "legitimacy", 8); hit(allPowers(s), "treasury", -8); hit(allPowers(s), "unrest", -6); },
    passLater: (s) => { hit(allPowers(s), "prosperity", 4); hit(allPowers(s), "militarySpend", -3); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "unrest", 2); },
  },
  {
    id: "reparations-fund",
    title: "CREATE A GLOBAL CLIMATE REPARATIONS FUND PAID IN RARE EARTHS",
    body: "History, weather, and magnets walk into a ledger. Mining towns request a translator.",
    angle: "liberal",
    passLine: "THE FUND FILLS WITH ROCKS THAT THINK. SOME CAPITALS FEEL SEEN. SOME FEEL BILLED.",
    rejectLine: "NO FUND. THE WEATHER KEEPS ITS OWN BOOKS.",
    regretLine: "RARE-EARTH REPARATIONS: MORAL HIGH GROUND, THINNER MAGNET STOCKPILE.",
    passNow: (s) => { hit(allPowers(s), "rareEarths", -10); hit(allPowers(s), "legitimacy", 8); hit(allPowers(s), "treasury", -6); leanShift(s, 6); },
    passLater: (s) => { hit(allPowers(s), "chips", -4); hit(allPowers(s), "air", -2); },
    rejectFx: (s, split) => { if (split) leanShift(s, -3); },
  },
  {
    id: "who-prime",
    title: "GIVE THE WORLD HEALTH BODY A SECURITY COUNCIL SEAT AND A NAVY LIAISON",
    body: "Vaccines with a flag officer. Sovereignty lawyers faint in alphabetical order.",
    angle: "globalist",
    passLine: "THE CLINIC GETS A GAVEL. THE FLEET GETS A PAMPHLET.",
    rejectLine: "HEALTH STAYS HEALTH. THE COUNCIL STAYS ARMED AND ARGUMENTATIVE.",
    regretLine: "HEALTH SEAT: MEDS MOVE FASTER. ADMIRALS LEARN THE WORD OUTBREAK.",
    passNow: (s) => { hit(allPowers(s), "meds", 8); hit(allPowers(s), "vaccines", 8); hit(allPowers(s), "sovereignty", -8); hit(allPowers(s), "naval", -2); },
    passLater: (s) => { hit(allPowers(s), "legitimacy", 4); hit(allPowers(s), "cohesion", -3); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "sovereignty", 2); },
  },
  {
    id: "carbon-passport",
    title: "ISSUE PERSONAL CARBON PASSPORTS AND SCAN THEM AT EVERY AIRPORT",
    body: "Your holiday is a budget line. Business class requests an exemption, then a lawyer, then a private jet.",
    angle: "green",
    passLine: "THE SCANNERS HUM. FLIGHTS SHRINK. DIPLOMATS DISCOVER TRAINS.",
    rejectLine: "PASSPORTS STAY ABOUT BORDERS, NOT PARTS PER MILLION.",
    regretLine: "CARBON PASSPORTS: EMISSIONS DIP. TRADE FOLLOWED THE DIPLOMATS ONTO THE TRAIN.",
    passNow: (s) => { hit(allPowers(s), "trade", -6); hit(allPowers(s), "oil", -6); hit(allPowers(s), "legitimacy", 4); hit(allPowers(s), "unrest", 6); },
    passLater: (s) => { hit(allPowers(s), "energy", 3); hit(allPowers(s), "gdp", -4); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "unrest", 3); },
  },
  {
    id: "imf-mayor",
    title: "LET A GLOBAL BANK APPOINT EMERGENCY MAYORS IN DEBTOR CAPITALS",
    body: "Technocracy with a motorcade. Voters ask who they elected. The bank sends a spreadsheet.",
    angle: "globalist",
    passLine: "THE MAYORS ARRIVE WITH BRIEFCASES. THE CROWDS ARRIVE WITH SIGNS.",
    rejectLine: "ELECTED HALLS STAND. THE BANK KEEPS ITS MEMOS.",
    regretLine: "APPOINTED MAYORS: CREDIT STABILIZES. BALLOTS FEEL DECORATIVE.",
    passNow: (s) => { hit(allPowers(s), "currency", 8); hit(allPowers(s), "debt", -6); hit(allPowers(s), "legitimacy", -10); hit(allPowers(s), "sovereignty", -10); hit(allPowers(s), "unrest", 10); },
    passLater: (s) => { hit(allPowers(s), "unrest", 6); hit(allPowers(s), "reform", 4); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "legitimacy", 2); },
  },
  {
    id: "logo-embassy",
    title: "SELL EMBASSY NAMING RIGHTS TO THE HIGHEST BRAND",
    body: "Diplomacy, now with a beverage partner. Protocol officers request a new hat that fits a logo.",
    angle: "corporate",
    passLine: "THE PLAQUE IS A BILLBOARD. THE TREASURY IS LIQUID. THE AMBASSADOR IS SPONSORED.",
    rejectLine: "EMBASSIES KEEP THEIR NAMES. BRANDS KEEP THE SUPER BOWL.",
    regretLine: "NAMING RIGHTS: CASH NOW. A HOST COUNTRY BANS YOUR SODA AND YOUR DIPLOMATS.",
    passNow: (s) => { hit(allPowers(s), "treasury", 10); hit(allPowers(s), "gdp", 4); hit(allPowers(s), "legitimacy", -6); leanShift(s, -3); },
    passLater: (s) => { hit(allPowers(s), "legitimacy", -3); hit(allPowers(s), "trade", 3); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "legitimacy", -2); },
  },
  {
    id: "war-as-a-service",
    title: "SUBSCRIBE TO WAR-AS-A-SERVICE FROM A PRIVATE HOLDING COMPANY",
    body: "Readiness billed monthly. Cancel anytime, except you can't. The app has a skull icon and excellent uptime.",
    angle: "corporate",
    passLine: "THE INVOICE IS IN THE CLOUD. THE BRIGADE IS TOO.",
    rejectLine: "THE ARMY STAYS A MINISTRY. THE STARTUP STAYS A PITCH.",
    regretLine: "WAAAS: READINESS ON TAP. THE HOLDING COMPANY NOW VOTES ON TARGETS.",
    passNow: (s) => { hit(allPowers(s), "readiness", 10); hit(allPowers(s), "treasury", -10); hit(allPowers(s), "sovereignty", -8); hit(allPowers(s), "militarySpend", 6); },
    passLater: (s) => { hit(allPowers(s), "readiness", 4); hit(allPowers(s), "legitimacy", -5); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "readiness", 2); },
  },
  {
    id: "patent-oceans",
    title: "LET CONGLOMERATES PATENT ENTIRE OCEAN CURRENTS",
    body: "The gulf stream as intellectual property. Fishermen request prior art. The tide does not sign NDAs.",
    angle: "corporate",
    passLine: "THE CURRENT IS LICENSED. SHIPPING PAYS A TOLL TO WATER.",
    rejectLine: "THE OCEAN STAYS A COMMONS. LAWYERS STAY HUNGRY.",
    regretLine: "PATENTED CURRENTS: TRADE ROUTES NOW HAVE A SUBSCRIPTION FEE.",
    passNow: (s) => { hit(allPowers(s), "treasury", 8); hit(allPowers(s), "trade", -8); hit(allPowers(s), "naval", -4); hit(allPowers(s), "unrest", 6); },
    passLater: (s) => { s.globalTrade = clamp(s.globalTrade - 5); hit(allPowers(s), "food", -4); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "trade", -2); },
  },
  {
    id: "congress-of-vienna-2",
    title: "RECONVENE THE CONGRESS OF VIENNA AND REDRAW NOTHING ON PURPOSE",
    body: "A year of balls, maps, and frozen borders. Historians weep with joy. Revolutionaries weep with boredom.",
    angle: "historic",
    passLine: "THE DANCING STARTS. THE MAP FREEZES. SOMEBODY POURS THE PUNCH.",
    rejectLine: "NO CONGRESS. THE 19TH CENTURY STAYS IN THE BOOK.",
    regretLine: "VIENNA II: TENSION DIPS. REFORM ALSO DIPS. THE PUNCH WAS EXCELLENT.",
    passNow: (s) => { s.tension = clamp(s.tension - 10); hit(allPowers(s), "reform", -6); hit(allPowers(s), "legitimacy", 4); hit(allPowers(s), "treasury", -4); },
    passLater: (s) => { hit(allPowers(s), "unrest", 5); s.tension = clamp(s.tension - 2); },
    rejectFx: (s, split) => { if (split) s.tension = clamp(s.tension + 2); },
  },
  {
    id: "salt-iii-memes",
    title: "A NEW ARMS TREATY THAT LIMITS MEMES PER WARHEAD",
    body: "Strategic stability, but make it content. Targeting teams request a social intern.",
    angle: "fun",
    passLine: "THE CAP IS SIGNED. PROPAGANDA GETS A QUOTA. THE SILOS FEEL SEEN.",
    rejectLine: "MEMES REMAIN UNCAPPED. SO DO THE WARHEADS.",
    regretLine: "MEME CAP: TENSION DIPS UNTIL SOMEBODY POSTS IN REPLY.",
    passNow: (s) => { s.tension = clamp(s.tension - 6); hit(allPowers(s), "intel", -3); hit(allPowers(s), "legitimacy", 3); },
    passLater: (s) => { hit(allPowers(s), "unrest", -3); s.tension = clamp(s.tension + 2); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "legitimacy", -2); },
  },
  {
    id: "neutral-switzerland-tax",
    title: "CHARGE EVERY WAR A NEUTRALITY SURCHARGE PAYABLE IN ZURICH",
    body: "Peace as a service fee. Belligerents hate it. The cantons already printed the invoice.",
    angle: "historic",
    passLine: "THE SURCHARGE CLEARS. WARS GET MORE EXPENSIVE. SOMEBODY'S UNCLE IN FINANCE SMILES.",
    rejectLine: "NEUTRALITY STAYS FREE. THE INVOICE STAYS A JOKE IN A DINING ROOM.",
    regretLine: "NEUTRALITY TAX: HOSTILITY HAS A PRICE. SO DOES EVERY FUTURE DEAL.",
    passNow: (s) => { s.hostility = clamp(s.hostility - 6); hit(allPowers(s), "treasury", -6); if (s.nations.che) bump(s.nations.che, "treasury", 12); },
    passLater: (s) => { hit(allPowers(s), "trade", -3); s.tension = clamp(s.tension - 3); },
    rejectFx: (s, split) => { if (split) leanShift(s, -1); },
  },
  {
    id: "ghost-census",
    title: "COUNT THE DEAD IN EVERY LEDGER BEFORE THE LIVING GET A VOTE",
    body: "A grim audit of history as electoral law. Statisticians request hazard pay. Parties request a delay.",
    angle: "grim",
    passLine: "THE CENSUS INCLUDES THE GRAVES. LEGITIMACY GETS HEAVIER. CAMPAIGNS GET QUIETER.",
    rejectLine: "THE LIVING KEEP THE ROLLS. THE DEAD KEEP THE SILENCE.",
    regretLine: "GHOST CENSUS: MORAL WEIGHT UP. COALITIONS CRACK UNDER THE ARITHMETIC.",
    passNow: (s) => { hit(allPowers(s), "legitimacy", 6); hit(allPowers(s), "cohesion", -8); hit(allPowers(s), "unrest", 6); hit(allPowers(s), "reform", 4); },
    passLater: (s) => { hit(allPowers(s), "unrest", 4); hit(allPowers(s), "legitimacy", 2); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "cohesion", -2); },
  },
  {
    id: "famine-futures",
    title: "OPEN A FUTURES MARKET ON OTHER PEOPLE'S HARVESTS",
    body: "Hunger as a ticker. Grain elevators become casinos. Priests and farmers share a look.",
    angle: "grim",
    passLine: "THE PITS OPEN. SOMEBODY GETS RICH ON RAIN THAT DID NOT FALL SOMEWHERE ELSE.",
    rejectLine: "HARVESTS STAY FOOD. THE TICKER STAYS AWAY FROM THE SILO.",
    regretLine: "FAMINE FUTURES: TREASURIES UP. A NEUTRAL RIOTS OVER A CONTRACT.",
    passNow: (s) => { hit(allPowers(s), "treasury", 8); hit(allPowers(s), "grain", -6); hit(allPowers(s), "food", -6); hit(allPowers(s), "legitimacy", -8); leanShift(s, -6); },
    passLater: (s) => { hit(allPowers(s), "unrest", 8); hit(allPowers(s), "food", -4); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "legitimacy", -3); },
  },
  {
    id: "loyalty-scores",
    title: "ISSUE A PUBLIC LOYALTY SCORE AND TIE IT TO PLANE TICKETS",
    body: "Travel as obedience. Dissidents discover the joy of walking. Tourism boards request a meeting with Big Brother.",
    angle: "dark",
    passLine: "THE SCORES GO LIVE. THE AIRPORTS GET QUIETER. THE FILES GET LONGER.",
    rejectLine: "NO SCORE. THE GATE STAYS ABOUT PASSPORTS, NOT POINTS.",
    regretLine: "LOYALTY SCORES: ORDER UP. TALENT AND TOURISTS BOOK SOMEWHERE ELSE.",
    passNow: (s) => { hit(allPowers(s), "cohesion", 8); hit(allPowers(s), "unrest", -4); hit(allPowers(s), "legitimacy", -8); hit(allPowers(s), "trade", -6); hit(allPowers(s), "intel", 6); },
    passLater: (s) => { hit(allPowers(s), "gdp", -5); hit(allPowers(s), "unrest", 6); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "cohesion", -2); },
  },
  {
    id: "karaoke-un",
    title: "MANDATORY KARAOKE BEFORE ANY TREATY SIGNATURE",
    body: "No ink without a duet. Diplomats claim this is either peace or a new kind of war. The band is union.",
    angle: "fun",
    passLine: "THE MICROPHONES ARE HOT. THE TREATIES ARE ON KEY. MOSTLY.",
    rejectLine: "SIGNATURES STAY SOBER. THE PLAYLIST STAYS IN THE BAR.",
    regretLine: "TREATY KARAOKE: TENSION DIPS UNTIL SOMEBODY PICKS MY WAY.",
    passNow: (s) => { s.tension = clamp(s.tension - 8); hit(allPowers(s), "legitimacy", 4); hit(allPowers(s), "cohesion", 3); },
    passLater: (s) => { s.tension = clamp(s.tension - 2); hit(allPowers(s), "unrest", -2); },
    rejectFx: (s, split) => { if (split) s.tension = clamp(s.tension + 2); },
  },
  {
    id: "pigeon-af",
    title: "STAND UP A NATIONAL PIGEON AIR FORCE",
    body: "Cheap, deniable, extremely judgmental. Radar operators request hazard pay for the droppings.",
    angle: "fun",
    passLine: "THE LOFTS ARE OPERATIONAL. INTEL ARRIVES WITH A COO.",
    rejectLine: "THE BIRDS STAY CIVILIAN. THE BUDGET STAYS WITH THE JETS.",
    regretLine: "PIGEON AIR FORCE: A RIVAL JAMS THE LOFT. THE DROPINGS WERE FREE.",
    passNow: (s) => { hit(allPowers(s), "intel", 6); hit(allPowers(s), "treasury", 3); hit(allPowers(s), "air", -2); hit(allPowers(s), "readiness", -2); },
    passLater: (s) => { hit(allPowers(s), "intel", 3); hit(allPowers(s), "legitimacy", 2); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "intel", 1); },
  },
  {
    id: "gravity-pm",
    title: "PAUSE GRAVITY IN THE CAPITAL FOR ONE AFTERNOON",
    body: "A physics demo for visiting ministers. Furniture, markets, and several diplomats would briefly become policy.",
    angle: "fun",
    passLine: "THE CAPITAL FLOATS. MARKETS DO NOT. HAZARD PAY GOES HORIZONTAL.",
    rejectLine: "GRAVITY KEEPS THE JOB. THE DEMO STAYS A SLIDE DECK.",
    regretLine: "GRAVITY PAUSE: THE CLIP GOES VIRAL. THE BOND MARKET DOES NOT LAUGH.",
    passNow: (s) => { hit(allPowers(s), "compute", 8); hit(allPowers(s), "unrest", 8); hit(allPowers(s), "currency", -8); hit(allPowers(s), "legitimacy", 3); },
    passLater: (s) => { hit(allPowers(s), "unrest", 3); hit(allPowers(s), "compute", 3); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "currency", -2); },
  },
  {
    id: "glitter-jet",
    title: "SEED THE JET STREAM WITH GLITTER FOR MORALE",
    body: "A glittering sky is supposed to lift spirits. It will also lift lawsuits, turbines, and every satellite's blood pressure.",
    angle: "fun",
    passLine: "THE SKY SPARKLES. THE TURBINES SUE. CHILDREN TAKE PICTURES.",
    rejectLine: "THE JET STREAM STAYS MATTE. THE PARADE STAYS ON THE GROUND.",
    regretLine: "GLITTER STREAM: MORALE CLIP WINS. A SATELLITE FILES A FORMAL COMPLAINT.",
    passNow: (s) => { hit(allPowers(s), "unrest", -4); hit(allPowers(s), "energy", -6); hit(allPowers(s), "space", -4); s.tension = clamp(s.tension + 4); },
    passLater: (s) => { hit(allPowers(s), "legitimacy", -3); hit(allPowers(s), "energy", -3); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "legitimacy", -2); },
  },
  {
    id: "codes-chat",
    title: "PUT THE NUCLEAR CODES IN A GROUP CHAT FOR TRANSPARENCY",
    body: "Someone used the word accountability. The chat would include read receipts.",
    angle: "dark",
    passLine: "THE THREAD IS LIVE. SO ARE THE READ RECEIPTS. EVERY CAPITAL BUYS NEW CURTAINS.",
    rejectLine: "THE CODES STAY IN THE BRIEFCASE. TRANSPARENCY STAYS A SPEECH.",
    regretLine: "CODES CHAT: SOMEBODY SCREENSHOTTED. THE TENSION DID NOT NEED HELP.",
    passNow: (s) => { s.tension = clamp(s.tension + 16); hit(allPowers(s), "readiness", 4); hit(allPowers(s), "unrest", 12); hit(allPowers(s), "legitimacy", -10); },
    passLater: (s) => { s.tension = clamp(s.tension + 8); hit(allPowers(s), "intel", -8); },
    rejectFx: (s, split) => { if (split) s.tension = clamp(s.tension + 6); },
  },
  {
    id: "weekend-tz",
    title: "OUTSOURCE THE WEEKEND TO A CHEAPER TIME ZONE",
    body: "Saturday happens somewhere else, then gets imported Monday. Churches, leagues, and labor file a joint brief.",
    angle: "corporate",
    passLine: "THE WEEKEND IS OFFSHORED. PRODUCTIVITY SLIDES LOOK GREAT. CALENDARS DO NOT.",
    rejectLine: "SATURDAY STAYS LOCAL. THE CONSULTANTS KEEP THE DECK.",
    regretLine: "IMPORTED WEEKEND: OUTPUT UP. THE STREET WANTS ITS SATURDAY BACK.",
    passNow: (s) => { hit(allPowers(s), "industry", 8); hit(allPowers(s), "gdp", 6); hit(allPowers(s), "unrest", 10); hit(allPowers(s), "cohesion", -6); },
    passLater: (s) => { hit(allPowers(s), "unrest", 6); hit(allPowers(s), "legitimacy", -4); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "unrest", 3); },
  },
  {
    id: "map-eye-tax",
    title: "TAX ANYONE WHO MAKES EYE CONTACT WITH A MAP",
    body: "A revenue idea from a very tired ministry. Generals, teachers, and this war room would all owe back taxes.",
    angle: "fun",
    passLine: "THE GAZE IS TAXABLE. TREASURY TICKS UP. EVERY BRIEFING ROOM INSTALLS BLINDS.",
    rejectLine: "MAPS REMAIN FREE TO BEHOLD. THE MINISTRY REMAINS TIRED.",
    regretLine: "MAP TAX: REVENUE UP. STRATEGISTS LEARN TO BRIEF WITH THEIR EYES CLOSED.",
    passNow: (s) => { hit(allPowers(s), "treasury", 8); hit(allPowers(s), "intel", -4); hit(allPowers(s), "unrest", 5); hit(allPowers(s), "readiness", -3); },
    passLater: (s) => { hit(allPowers(s), "intel", -2); hit(allPowers(s), "treasury", 2); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "treasury", 1); },
  },
  {
    id: "citizen-weather",
    title: "OFFER CITIZENSHIP TO A NAMED WEATHER SYSTEM",
    body: "A hurricane with a passport. Legal scholars have already begun to cry, professionally.",
    angle: "fun",
    passLine: "THE STORM IS NATURALIZED. INSURERS REQUEST A DEPORTATION HEARING.",
    rejectLine: "WEATHER STAYS STATELESS. THE PASSPORT OFFICE KEEPS ITS DIGNITY.",
    regretLine: "STORM CITIZEN: A RIVAL CLAIMS THE SAME CLOUD. THE UN SCHEDULES A PANEL.",
    passNow: (s) => { hit(allPowers(s), "legitimacy", -4); hit(allPowers(s), "unrest", 3); s.tension = clamp(s.tension + 4); },
    passLater: (s) => { hit(allPowers(s), "food", -3); hit(allPowers(s), "legitimacy", 2); },
    rejectFx: (s, split) => { if (split) s.tension = clamp(s.tension + 2); },
  },
  {
    id: "desert-navy",
    title: "FLOOD THE DESERT TO GROW A NAVY",
    body: "If the map is wrong, change the map. Water, neighbors, and every aquifer in range would like a word.",
    angle: "grim",
    passLine: "THE DESERT GETS A SHORELINE. THE NAVY GETS A PHOTO. THE AQUIFER GETS A LAWYER.",
    rejectLine: "SAND STAYS SAND. THE FLEET STAYS IN ACTUAL WATER.",
    regretLine: "DESERT NAVY: HULLS FLOAT. A NEIGHBOR'S WELLS DO NOT.",
    passNow: (s) => { hit(allPowers(s), "naval", 10); hit(allPowers(s), "food", -8); hit(allPowers(s), "energy", -6); hit(allPowers(s), "water" as any, -8); leanShift(s, -5); },
    passLater: (s) => { hit(allPowers(s), "naval", 4); hit(allPowers(s), "food", -4); s.tension = clamp(s.tension + 5); },
    rejectFx: (s, split) => { if (split) leanShift(s, -2); },
  },
  {
    id: "church-chips",
    title: "DECLARE DATA CENTERS CATHEDRALS AND EXEMPT THEM FROM TAX",
    body: "Compute as a faith. Congregations of cooling fans. The treasury loses a tithe.",
    angle: "tech",
    passLine: "THE RACKS ARE HOLY. THE TAX BASE IS NOT. AI GETS A STEEPLE.",
    rejectLine: "SERVERS STAY COMMERCIAL. THE COLLECTION PLATE STAYS IN CHURCH.",
    regretLine: "DATA CATHEDRALS: COMPUTE SOARS. TOWNS ASK WHY THE SCHOOL PAID AND THE CLUSTER DID NOT.",
    passNow: (s) => { hit(allPowers(s), "compute", 10); hit(allPowers(s), "ai", 8); hit(allPowers(s), "treasury", -8); hit(allPowers(s), "energy", -6); },
    passLater: (s) => { hit(allPowers(s), "unrest", 5); hit(allPowers(s), "compute", 4); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "treasury", 2); },
  },
  {
    id: "draft-influencers",
    title: "DRAFT INFLUENCERS INTO THE INFORMATION CORPS",
    body: "The feed becomes a uniform. Engagement is now a readiness metric. Somebody's ring light is classified.",
    angle: "maga",
    passLine: "THE CREATORS SALUTE. THE NARRATIVE TIGHTENS. THE COMMENTS SECTION ENLISTS.",
    rejectLine: "THE FEED STAYS CIVILIAN. THE CORPS STAYS A MEME.",
    regretLine: "INFLUENCER DRAFT: MESSAGE DISCIPLINE UP. A RIVAL POACHES YOUR BEST COLONEL OF LIKES.",
    passNow: (s) => { hit(allPowers(s), "legitimacy", 6); hit(allPowers(s), "intel", 4); hit(allPowers(s), "unrest", 4); hit(allPowers(s), "cohesion", 4); },
    passLater: (s) => { hit(allPowers(s), "legitimacy", -3); hit(allPowers(s), "unrest", 3); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "cohesion", -2); },
  },
  {
    id: "ubi-ammo",
    title: "UNIVERSAL BASIC INCOME PAID IN AMMUNITION CREDITS",
    body: "A welfare state with a firing range. Economists and priests share a headache. The range is packed.",
    angle: "dark",
    passLine: "THE CREDITS CLEAR. THE RANGES HUM. SOMEBODY ASKED ABOUT BREAD.",
    rejectLine: "WELFARE STAYS CASH. THE RANGE STAYS A HOBBY.",
    regretLine: "AMMO UBI: READINESS UP. GROCERY LINES LEARN A NEW KIND OF INFLATION.",
    passNow: (s) => { hit(allPowers(s), "readiness", 8); hit(allPowers(s), "unrest", 6); hit(allPowers(s), "food", -4); hit(allPowers(s), "prosperity", 3); hit(allPowers(s), "militarySpend", 6); },
    passLater: (s) => { hit(allPowers(s), "unrest", 6); s.tension = clamp(s.tension + 4); },
    rejectFx: (s, split) => { if (split) hit(allPowers(s), "unrest", 3); },
  },
];

function puertoYes(s: MatchState) {
  const usa = s.nations.usa;
  const pri = s.nations.pri;
  if (pri) {
    pri.allies = Array.from(new Set([...(pri.allies || []), "usa"]));
    pri.lean.usa = 88;
    bump(pri, "gdp", 8);
    bump(pri, "legitimacy", 7);
    bump(pri, "industry", 6);
    bump(pri, "meds", 7);
    bump(pri, "unrest", -8);
    bump(pri, "prosperity", 6);
  }
  if (usa) {
    usa.allies = Array.from(new Set([...(usa.allies || []), "pri"]));
    bump(usa, "gdp", 8);
    bump(usa, "legitimacy", 7);
    bump(usa, "industry", 6);
    bump(usa, "meds", 7);
    bump(usa, "unrest", -8);
    bump(usa, "prosperity", 6);
  }
  hit(allPowers(s), "trade", 4);
  s.globalTrade = clamp(s.globalTrade + 4);
}

function puertoNo(s: MatchState, split: boolean) {
  hit(allPowers(s), "sovereignty", 3);
  if (s.nations.pri) bump(s.nations.pri, "unrest", split ? 4 : 2);
  if (split) s.tension = clamp(s.tension + 3);
}

export const SHOWDOWN_SPECIALS: Card[] = [
  {
    id: "pr-51",
    title: "PUERTO RICO 51ST STATEHOOD",
    body: "San Juan votes yes. Congress has the bill, clinics have staff, and island factories already ship to the mainland. Seat the new state, or keep the commonwealth and the slower path.",
    angle: "historic",
    passLine: "THE 51ST STATE IS SEATED. CLINICS, FACTORIES, AND BOTH LEDGERS GET A CLEAN LIFT.",
    rejectLine: "THE COMMONWEALTH HOLDS. THE ISLAND KEEPS ITS LANE. THE FAST UNION WAITS.",
    regretLine: "STATEHOOD AFTERGLOW: CONTRACTS CATCH UP. A FEW OFFICES STILL ARGUE THE FLAG COUNT.",
    passNow: puertoYes,
    passLater: (s) => { hit(allPowers(s), "prosperity", 3); if (s.nations.pri) bump(s.nations.pri, "gdp", 3); },
    rejectFx: puertoNo,
  },
  {
    id: "us-wild-tariff",
    title: "RECIPROCAL TARIFF ROUND",
    body: "Washington posts a matching tariff schedule. Factories that compete with imports see a chance. Importers, farmers, and allied capitals start counting the cost.",
    angle: "corporate",
    passLine: "THE TARIFF WALL GOES UP. HOME LINES HUM. SHELF PRICES DO THE MATH.",
    rejectLine: "RATES HOLD. TALKS STAY OPEN. THE FACTORY PUSH WAITS.",
    regretLine: "TARIFF ROUND: INDUSTRY UP. PARTNERS INVOICE THE FRICTION.",
    passNow: (s) => { if (s.nations.usa) { bump(s.nations.usa, "industry", 8); bump(s.nations.usa, "inflation", 6); bump(s.nations.usa, "trade", -6); } s.globalTrade = clamp(s.globalTrade - 4); },
    passLater: (s) => { if (s.nations.usa) bump(s.nations.usa, "unrest", 4); },
    rejectFx: (s, split) => { if (s.nations.usa) bump(s.nations.usa, "trade", split ? -2 : 2); },
  },
  {
    id: "us-wild-nato",
    title: "ALLIANCE SPENDING CLOCK",
    body: "Washington asks NATO capitals to raise defense spending on a short clock. Some can move money this year. Others say the timeline breaks their budgets.",
    angle: "historic",
    passLine: "THE CLOCK STARTS. READINESS RISES. A FEW ALLIED CABINETS GO QUIET.",
    rejectLine: "THE OLD PLEDGE STANDS. TRUST HOLDS. THE BURDEN STAYS UNEVEN.",
    regretLine: "SPENDING CLOCK: MORE STEEL. LESS PATIENCE IN THE SMALLER CAPITALS.",
    passNow: (s) => { hit(allPowers(s), "readiness", 6); hit(allPowers(s), "militarySpend", 5); leanShift(s, -3); },
    passLater: (s) => { s.tension = clamp(s.tension + 3); },
    rejectFx: (s) => { leanShift(s, 2); },
  },
  {
    id: "us-wild-arctic",
    title: "ARCTIC MINERALS AND RADAR",
    body: "Washington opens a bid for Arctic minerals, ports, and radar, with Greenland on the map. The resources are real. Copenhagen and Nuuk want a say.",
    angle: "tech",
    passLine: "THE NORTHERN BID LANDS. ORE AND RADAR MOVE. NORDIC PARTNERS ASK WHO SIGNED.",
    rejectLine: "THE CURRENT TALKS STAND. THE RACE CONTINUES WITHOUT A NEW FLAG.",
    regretLine: "ARCTIC BID: RARE EARTHS UP. A COLD ALLY SENDS A COLDER NOTE.",
    passNow: (s) => { if (s.nations.usa) { bump(s.nations.usa, "rareEarths", 8); bump(s.nations.usa, "energy", 5); } leanShift(s, -4); },
    passLater: (s) => { if (s.nations.usa) bump(s.nations.usa, "space", 3); },
    rejectFx: (s) => { leanShift(s, 2); },
  },
  {
    id: "us-wild-canal",
    title: "CANAL TRANSIT TERMS",
    body: "Washington wants firmer terms on Panama Canal transit, fees, and who runs the ports. Faster passage helps fleets and cargo. Panama treats the canal as a sovereign asset.",
    angle: "corporate",
    passLine: "THE CANAL TERMS TIGHTEN. HULLS MOVE FASTER. PANAMA SENDS A LAWYER.",
    rejectLine: "CURRENT TRANSIT RULES STAND. THE BILL STAYS AS IS.",
    regretLine: "CANAL TERMS: TRADE UP. A SOVEREIGN PARTNER KEEPS THE RECEIPT.",
    passNow: (s) => { if (s.nations.usa) { bump(s.nations.usa, "trade", 7); bump(s.nations.usa, "naval", 4); } if (s.nations.pan) bump(s.nations.pan, "sovereignty", -5); },
    passLater: (s) => { s.globalTrade = clamp(s.globalTrade + 3); },
    rejectFx: (s) => { if (s.nations.usa) bump(s.nations.usa, "trade", 1); },
  },
  {
    id: "us-wild-energy",
    title: "DOMESTIC ENERGY EXPANSION",
    body: "Washington opens more leases, pipelines, and export terminals. Cheaper fuel helps factories and fleets. Towns near the new sites want a share of the upside.",
    angle: "maga",
    passLine: "THE LEASES OPEN. BARRELS MOVE. THE AIR AND THE ALLIES BOTH FILE NOTES.",
    rejectLine: "OUTPUT HOLDS. FUEL STAYS TIGHTER. THE PERMITS STAY PERMITS.",
    regretLine: "ENERGY EXPANSION: OIL UP. A PARTNER WHO SELLS FUEL LOSES A CUSTOMER.",
    passNow: (s) => { if (s.nations.usa) { bump(s.nations.usa, "oil", 10); bump(s.nations.usa, "energy", 8); bump(s.nations.usa, "industry", 4); } },
    passLater: (s) => { if (s.nations.usa) bump(s.nations.usa, "unrest", 3); },
    rejectFx: (s, split) => { if (split && s.nations.usa) bump(s.nations.usa, "energy", -2); },
  },
  {
    id: "us-wild-chips",
    title: "ADVANCED CHIP TOOL CONTROLS",
    body: "Washington tightens licenses on the machines that print advanced chips. Allies who share the stack stay closer. Fabs that need the tools wait, or shop elsewhere.",
    angle: "tech",
    passLine: "THE TOOL LICENSES NARROW. THE STACK HOLDS. A RIVAL FAB STARTS A LONGER CLOCK.",
    rejectLine: "TOOLS KEEP MOVING. THE BOTTLENECK STAYS COMMERCIAL.",
    regretLine: "CHIP CONTROLS: SECURITY UP. A FACTORY TOWN FEELS THE LAG.",
    passNow: (s) => { if (s.nations.usa) { bump(s.nations.usa, "chips", 6); bump(s.nations.usa, "intel", 4); } if (s.nations.prc) bump(s.nations.prc, "chips", -6); s.globalTrade = clamp(s.globalTrade - 3); },
    passLater: (s) => { hit(allPowers(s), "industry", -2); },
    rejectFx: (s, split) => { if (split) s.globalTrade = clamp(s.globalTrade - 2); },
  },
];

const US_SHOWDOWN_IDS = new Set(SHOWDOWN_SPECIALS.filter((c) => c.id.startsWith("us-wild-")).map((c) => c.id));

/** Existing 58-card deck stays. TODO(DELUXE-PASS-2): replace with Bible cards 1-80 word for word. Do not delete this deck until that pass. */
export function canSpawnWildcard(state: MatchState) {
  if (state.era === "ww2" || state.era === "revwar" || state.era === "ufo1947") return false;
  if (state.era !== "modern" && state.era !== "openworld") return false;
  if (state.wildcard) return false;
  if (state.turn < 3) return false;
  if (state.phase !== "orders") return false;
  const last = state.lastWildcardTurn ?? -99;
  if (state.turn - last < 5) return false;
  return true;
}

export function pickWildcard(state: MatchState): WildcardOffer | null {
  if (!canSpawnWildcard(state)) return null;
  const chance = state.shark ? 0.22 : 0.08;
  if (nextRng(state) > chance) return null;
  const used = new Set(state.wildcardFired || []);
  const pr = SHOWDOWN_SPECIALS.find((w) => w.id === "pr-51");
  if (pr && !used.has(pr.id) && state.nations.pri && nextRng(state) < 0.34) {
    return { id: pr.id, title: pr.title, body: pr.body };
  }
  const usFired = state.usWildcardFired || 0;
  const lastUs = state.lastUsWildcardTurn ?? -99;
  if (usFired < 2 && state.turn - lastUs >= 6 && nextRng(state) < 0.16) {
    const usPool = SHOWDOWN_SPECIALS.filter((w) => US_SHOWDOWN_IDS.has(w.id) && !used.has(w.id));
    if (usPool.length) {
      const card = usPool[Math.floor(nextRng(state) * usPool.length)];
      return { id: card.id, title: card.title, body: card.body };
    }
  }
  const pool = WILDCARDS.filter((w) => !used.has(w.id));
  if (!pool.length) return null;
  const card = pool[Math.floor(nextRng(state) * pool.length)];
  return { id: card.id, title: card.title, body: card.body };
}

export function cardById(id: string) {
  return WILDCARDS.find((w) => w.id === id) || SHOWDOWN_SPECIALS.find((w) => w.id === id);
}

export function forceWildcard(state: MatchState, id = "pr-51") {
  const card = cardById(id) || SHOWDOWN_SPECIALS[0];
  if (!card) return false;
  state.wildcard = { id: card.id, title: card.title, body: card.body };
  state.wildcardVotes = {};
  state.wildcardTurn = state.turn;
  return true;
}

export function wildcardWaiting(state: MatchState, playerId?: string) {
  if (!state.wildcard || !playerId) return false;
  return !!state.wildcardVotes?.[playerId] && !state.players.every((p) => state.wildcardVotes?.[p.id]);
}

export function publicWildcard(state: MatchState) {
  if (!state.wildcard) return null;
  return { id: state.wildcard.id, title: state.wildcard.title, body: state.wildcard.body };
}

export function myWildcardVote(state: MatchState, playerId?: string) {
  if (!playerId || !state.wildcardVotes) return null;
  return state.wildcardVotes[playerId] || null;
}

export function submitWildcardVote(state: MatchState, playerId: string, vote: "yes" | "no"): { ok: boolean; error?: string; resolved?: boolean; duplicate?: boolean } {
  if (state.era === "ww2" || state.era === "revwar" || state.era === "ufo1947") return { ok: false, error: "This era has no wildcard policies." };
  if (!state.players.some((p) => p.id === playerId)) return { ok: false, error: "Unknown player" };
  if (!state.wildcard) {
    if (state.lastWildcardReveal) return { ok: true, resolved: true, duplicate: true };
    return { ok: false, error: "No wildcard on the table." };
  }
  if (!state.wildcardVotes) state.wildcardVotes = {};
  if (state.wildcardVotes[playerId]) {
    if (state.wildcardVotes[playerId] === vote) return { ok: true, resolved: false, duplicate: true };
    return { ok: false, error: "Already voted" };
  }
  state.wildcardVotes[playerId] = vote;
  const ai = state.players.find((p) => p.isAi);
  if (ai && !state.wildcardVotes[ai.id]) {
    const leanYes = state.wildcard.id === "pr-51" ? nextRng(state) > 0.28 : nextRng(state) > 0.55;
    state.wildcardVotes[ai.id] = leanYes ? "yes" : "no";
  }
  if (state.players.every((p) => !!state.wildcardVotes?.[p.id])) {
    resolveWildcard(state);
    return { ok: true, resolved: true };
  }
  return { ok: true, resolved: false };
}

export function maybeTimeoutWildcard(state: MatchState) {
  if (!state.wildcard || !state.wildcardVotes) return;
  const age = state.turn - (state.wildcardTurn || state.turn);
  if (age < 2) return;
  for (const p of state.players) {
    if (!state.wildcardVotes[p.id]) state.wildcardVotes[p.id] = "no";
  }
  resolveWildcard(state);
}

export function resolveWildcard(state: MatchState) {
  const offer = state.wildcard;
  if (!offer) return;
  const card = cardById(offer.id);
  const votes = state.players.map((p) => ({
    power: p.power,
    vote: (state.wildcardVotes?.[p.id] || "no") as "yes" | "no",
    short: state.nations[p.power]?.short || p.power.toUpperCase(),
  }));
  const a = votes[0];
  const b = votes[1] || votes[0];
  const passed = votes.length >= 2 ? votes.every((v) => v.vote === "yes") : a.vote === "yes";
  const split = a.vote !== b.vote;
  const flag = (short: string, vote: string) => `${short}: ${vote === "yes" ? "✅ YES" : "❌ NO"}`;
  const reveal = `🚨 WORLD NEWS: WILDCARD RESULTS — ${offer.title}`;
  const who = `${flag(a.short, a.vote)}   ${flag(b.short, b.vote)}`;
  const result = passed ? "POLICY PASSED" : "POLICY REJECTED";
  const flavor = passed ? card?.passLine || "THE WORLD NOW HAS TO LIVE WITH IT." : card?.rejectLine || "THE PROPOSAL DIES IN COMMITTEE.";
  state.headlines = [reveal, who, `${result} — ${flavor}`].slice(0, 3);
  state.bulletin = [reveal, who, `${result} — ${flavor}`, ...state.bulletin].slice(0, 8);
  emit(state, {
    kind: "wildcard",
    title: reveal,
    body: `${who}. ${result}. ${flavor}`,
    nationIds: votes.map((v) => v.power),
    causes: [offer.id],
    factors: [factor("wildcard", passed ? 10 : split ? 4 : 0, "direct")],
    visibility: "public",
    deltas: [],
  });
  if (passed && card) {
    card.passNow(state);
    state.delayed.push({
      turn: state.turn + 2,
      eventId: `wild-${offer.id}`,
      apply: "wildcard",
      nationId: state.players[0].power,
      field: "unrest",
      delta: 0,
      title: card.regretLine,
      body: card.regretLine,
    });
  } else if (card) {
    card.rejectFx(state, split);
    if (split) {
      sTension(state, 4);
      for (const v of votes) {
        const n = state.nations[v.power];
        if (n) bump(n, "legitimacy", v.vote === "yes" ? -2 : 1);
      }
    }
  }
  if (!state.wildcardFired) state.wildcardFired = [];
  state.wildcardFired.push(offer.id);
  state.lastWildcardTurn = state.turn;
  if (US_SHOWDOWN_IDS.has(offer.id)) {
    state.usWildcardFired = (state.usWildcardFired || 0) + 1;
    state.lastUsWildcardTurn = state.turn;
  }
  state.lastWildcardReveal = { title: offer.title, who, result, flavor, passed };
  state.wildcard = null;
  state.wildcardVotes = {};
}

function sTension(state: MatchState, d: number) {
  state.tension = clamp(state.tension + d);
}

export function tickWildcard(state: MatchState, fx: MatchState["delayed"][number]) {
  const id = fx.eventId.replace(/^wild-/, "");
  const card = cardById(id);
  if (!card) return;
  card.passLater(state);
  state.headlines = [fx.title, ...(state.headlines || [])].slice(0, 3);
  emit(state, {
    kind: "wildcard",
    title: fx.title,
    body: "The regret report arrives. You both voted for this.",
    nationIds: state.players.map((p) => p.power),
    causes: [fx.eventId],
    factors: [factor("regret", 6, "delayed")],
    visibility: "public",
    deltas: [],
  });
}

export function spawnWildcardAfterTurn(state: MatchState) {
  const offer = pickWildcard(state);
  if (!offer) return;
  state.wildcard = offer;
  state.wildcardVotes = {};
  state.wildcardTurn = state.turn;
}
