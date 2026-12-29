import type { CrisisCard, EraId, MatchState, Nation } from "./types.ts";
import { createNations, fac, makeNation } from "./nations.ts";
import { worldNations } from "./roster.ts";

// TODO(DELUXE-PASS-2): add the Bible's exact 10 WWII, 8 Revolution, and 8 secret 1947 scenario cards.
export interface EraPack {
  id: EraId;
  title: string;
  maxTurns: number;
  battleSkin: string;
  defaultPlayer: string;
  defaultOpponent: string;
  powers: { id: string; name: string; side?: "allies" | "axis" | "patriot" | "crown" }[];
  orderLabels: [string, string][];
  nations: () => Record<string, Nation>;
  crises: CrisisCard[];
  opening: string;
}

const MODERN_ORDERS: [string, string][] = [
  ["oil", "OIL"],
  ["chips", "MICROCHIPS"],
  ["earths", "RARE EARTHS"],
  ["gold", "GOLD"],
  ["gdp", "GDP"],
  ["grain", "GRAIN"],
  ["meat", "MEAT"],
  ["vaccines", "VACCINES"],
  ["cures", "CURES"],
  ["meds", "MEDS"],
  ["ai", "AI"],
  ["army", "ARMY"],
  ["navy", "NAVY"],
  ["air", "AIR FORCE"],
  ["space", "SPACE FORCE"],
  ["tariff", "TARIFF"],
  ["sanction", "SANCTION"],
  ["negotiate", "TALK"],
];

function ww2Nations(): Record<string, Nation> {
  const list = [
    makeNation({
      id: "usa", name: "United States", short: "USA", kind: "power", lon: -98, lat: 39,
      industry: 82, energy: 78, treasury: 70, readiness: 48, naval: 74, intel: 60, legitimacy: 70, troops: 1500, reserves: 400,
      factions: [fac("arsenal", "Arsenal Bloc", 66, "outproduce everyone"), fac("iso", "Home Front", 40, "finish it fast")],
    }),
    makeNation({
      id: "uk", name: "United Kingdom", short: "UK", kind: "power", lon: -2, lat: 54,
      industry: 60, energy: 48, treasury: 50, readiness: 58, naval: 80, intel: 72, legitimacy: 68, troops: 900, reserves: 250,
      factions: [fac("raf", "Air Staff", 60, "hold the sky"), fac("empire", "Imperial Desk", 50, "keep the lanes")],
    }),
    makeNation({
      id: "ussr", name: "Soviet Union", short: "USSR", kind: "power", lon: 60, lat: 56,
      industry: 64, energy: 70, treasury: 46, readiness: 62, naval: 40, intel: 55, legitimacy: 58, food: 48, troops: 2500, reserves: 800,
      factions: [fac("stavka", "Stavka", 64, "trade space for time"), fac("works", "Factory Evac", 52, "move the plants east")],
    }),
    makeNation({
      id: "ger", name: "Nazi Germany", short: "GER", kind: "power", lon: 10, lat: 51,
      industry: 80, energy: 42, treasury: 52, readiness: 84, naval: 50, intel: 58, legitimacy: 38, importDep: 70, troops: 1800, reserves: 350,
      factions: [fac("okw", "High Command", 70, "short war"), fac("synth", "Synthetic Fuel", 48, "oil or bust")],
    }),
    makeNation({
      id: "can", name: "Canada", short: "CAN", kind: "power", lon: -96, lat: 56,
      industry: 58, energy: 62, treasury: 52, readiness: 70, naval: 64, intel: 52, legitimacy: 74, troops: 780, reserves: 180,
      factions: [fac("juno", "1st Canadian Army", 72, "the beach, then the polder"), fac("escort", "RCN Escorts", 66, "keep the Atlantic open")],
    }),
    makeNation({
      id: "jpn", name: "Japan", short: "JPN", kind: "power", lon: 138, lat: 36,
      industry: 62, energy: 36, treasury: 48, readiness: 76, naval: 82, intel: 54, legitimacy: 56, importDep: 78, troops: 1200, reserves: 200,
      factions: [fac("navy", "Combined Fleet", 66, "decisive battle"), fac("army", "Kwantung", 50, "hold the continent")],
    }),
    makeNation({
      id: "ita", name: "Italy", short: "ITA", kind: "power", lon: 12, lat: 42,
      industry: 48, energy: 36, treasury: 40, readiness: 58, naval: 54, intel: 44, legitimacy: 42, troops: 720, reserves: 200,
      factions: [fac("duce", "Fascist Council", 62, "the Mediterranean as an Italian lake"), fac("staff", "Comando Supremo", 48, "hold Africa")],
    }),
    makeNation({
      id: "aus", name: "Australia", short: "AUS", kind: "power", lon: 134, lat: -25,
      industry: 50, energy: 54, treasury: 46, readiness: 64, naval: 52, intel: 48, legitimacy: 70, troops: 420, reserves: 160,
      factions: [fac("kokoda", "Militia & 2nd AIF", 68, "the track, then the islands"), fac("ran", "RAN", 54, "keep the Pacific lanes")],
    }),
    makeNation({
      id: "spain", name: "Spain", short: "ESP", kind: "neutral", lon: -4, lat: 40,
      lean: { usa: 40, uk: 42, ussr: 30, ger: 55, jpn: 35 },
      factions: [fac("fal", "Regime", 58, "stay out, sell tungsten")],
    }),
    makeNation({
      id: "turkey", name: "Turkey", short: "TUR", kind: "neutral", lon: 35, lat: 39,
      lean: { usa: 44, uk: 50, ussr: 36, ger: 48, jpn: 30 },
      factions: [fac("ank", "Ankara", 60, "chrome and caution")],
    }),
    makeNation({
      id: "sweden", name: "Sweden", short: "SWE", kind: "neutral", lon: 16, lat: 62,
      energy: 60, lean: { usa: 46, uk: 52, ussr: 34, ger: 50, jpn: 28 },
      factions: [fac("ore", "Ore Board", 62, "iron for whoever pays")],
    }),
    makeNation({
      id: "swiss", name: "Switzerland", short: "SUI", kind: "neutral", lon: 8, lat: 47,
      treasury: 70, lean: { usa: 48, uk: 50, ussr: 32, ger: 46, jpn: 30 },
      factions: [fac("bank", "Clearing House", 64, "bank the war")],
    }),
    makeNation({
      id: "china", name: "China", short: "CHN", kind: "power", lon: 104, lat: 35,
      readiness: 58, food: 38, industry: 36, treasury: 32, legitimacy: 48, troops: 2200, reserves: 800,
      lean: { usa: 62, uk: 54, ussr: 52, ger: 22, jpn: 8 },
      factions: [fac("front", "United Front", 58, "the war with Japan did not wait for 1939")],
    }),
  ];
  const map: Record<string, Nation> = {};
  for (const n of list) map[n.id] = n;
  map.usa.allies = ["uk", "ussr", "can", "aus", "china"];
  map.uk.allies = ["usa", "ussr", "can", "aus", "china"];
  map.ussr.allies = ["usa", "uk", "china"];
  map.can.allies = ["usa", "uk", "aus"];
  map.aus.allies = ["usa", "uk", "can"];
  map.china.allies = ["usa", "uk", "ussr"];
  map.ger.allies = ["jpn", "ita"];
  map.jpn.allies = ["ger", "ita"];
  map.ita.allies = ["ger", "jpn"];
  return map;
}

function revNations(): Record<string, Nation> {
  const list = [
    makeNation({
      id: "patriots", name: "Continental Patriots", short: "USA", kind: "power", lon: -77, lat: 39,
      treasury: 28, debt: 40, industry: 36, energy: 40, currency: 32, inflation: 48, readiness: 42,
      naval: 28, intel: 46, legitimacy: 62, food: 50, importDep: 60, troops: 48, reserves: 20,
      factions: [fac("cong", "Congress", 58, "hold the army together"), fac("militia", "Militia", 50, "go home after harvest")],
    }),
    makeNation({
      id: "crown", name: "British Crown", short: "GB", kind: "power", lon: -2, lat: 54,
      treasury: 72, debt: 50, industry: 70, energy: 62, currency: 78, readiness: 74, naval: 88,
      intel: 60, legitimacy: 55, food: 64, troops: 120, reserves: 40,
      factions: [fac("admir", "Admiralty", 68, "blockade the coast"), fac("north", "Ministry", 50, "end it cheap")],
    }),
    makeNation({
      id: "france", name: "France", short: "FR", kind: "neutral", lon: 2, lat: 47,
      treasury: 60, naval: 70, lean: { patriots: 58, crown: 30 },
      factions: [fac("court", "Versailles", 55, "humiliate London"), fac("purse", "Treasury", 48, "loans need a win")],
    }),
    makeNation({
      id: "spain", name: "Spain", short: "ESP", kind: "neutral", lon: -4, lat: 40,
      naval: 58, lean: { patriots: 46, crown: 40 },
      factions: [fac("madrid", "Madrid", 52, "Florida and pride")],
    }),
    makeNation({
      id: "native", name: "Native Nations", short: "NAT", kind: "neutral", lon: -85, lat: 36,
      readiness: 50, food: 55, lean: { patriots: 34, crown: 52 },
      factions: [fac("council", "Councils", 56, "the land is the treaty")],
    }),
    makeNation({
      id: "loyal", name: "Loyalist Colonies", short: "LOY", kind: "neutral", lon: -74, lat: 41,
      lean: { patriots: 30, crown: 64 },
      factions: [fac("tory", "Loyalists", 60, "keep the old flag")],
    }),
    makeNation({
      id: "dutch", name: "Dutch Republic", short: "NL", kind: "neutral", lon: 5, lat: 52,
      treasury: 66, trade: 70, lean: { patriots: 50, crown: 44 },
      factions: [fac("trade", "Merchants", 62, "credit for cargo")],
    }),
  ];
  const map: Record<string, Nation> = {};
  for (const n of list) map[n.id] = n;
  return map;
}

const WW2_CRISES: CrisisCard[] = [
  { id: "enigma-leak", title: "THE ENIGMA LEAK", body: "Codebreakers crack the enemy cipher overnight. Spend the secret now, or let them keep talking.", source: "crisis", choices: [
    { id: "ambush", label: "Exploit The Ambush", hint: "+Readiness now. Their cipher may change." },
    { id: "trap", label: "Save It For One Trap", hint: "+Intel held. The payoff arrives later." },
    { id: "fake", label: "Feed Fake Intel", hint: "+Neutral lean. Your story can leak." },
  ]},
  { id: "lend-lease", title: "LEND-LEASE CROSSROADS", body: "Atlantic convoys are bleeding to U-boats. Escort the crates, or keep the hulls for the next fight.", source: "crisis", choices: [
    { id: "escort", label: "Escort Hard With Navy", hint: "+GDP and Allied morale. Hulls leave other seas." },
    { id: "factories", label: "Surge Domestic Factories", hint: "+Army and Air. Convoys stay thin." },
    { id: "bases", label: "Gold-For-Bases Deal", hint: "+Gold. Ally trust drops." },
  ]},
  { id: "barbarossa-winter", title: "OPERATION BARBAROSSA WINTER", body: "Supply lines freeze solid and the map turns white. The capital, the line, or the oil fields.", source: "crisis", choices: [
    { id: "capital", label: "Push All-In For The Capital", hint: "Huge reward. Manpower can collapse." },
    { id: "dig", label: "Dig In And Fortify", hint: "+Defense. The offensive slows." },
    { id: "oil", label: "Redirect Armor South", hint: "Seize oil fields. The capital waits." },
  ]},
  { id: "carrier-gambit", title: "PACIFIC CARRIER GAMBIT", body: "Intel spots the rival fleet near a mid-ocean atoll. Strike for glory, or starve their tanks.", source: "crisis", choices: [
    { id: "strike", label: "Launch Carrier Strike", hint: "Naval clash. Glory if it hits." },
    { id: "tankers", label: "Ambush Their Oil Tankers", hint: "Starve enemy navy. Less glory." },
    { id: "airfields", label: "Fortify Island Airfields", hint: "Hold the ring. The fleet lives." },
  ]},
  { id: "manhattan", title: "THE MANHATTAN / SUPERWEAPON RACE", body: "Physicists warn a war-ending bomb is months away. Finish first, raid their labs, or stop the race.", source: "crisis", choices: [
    { id: "finish", label: "Pour GDP And Gold Into The Bomb", hint: "Finish first. The treasury screams." },
    { id: "raidlabs", label: "Raid Rival Heavy-Water Labs", hint: "Covert hit. Attribution leaks." },
    { id: "peace", label: "Push Early Negotiated Peace", hint: "Stop the race. Someone looks weak." },
  ]},
  { id: "camps-file", title: "THE CAMPS ARE DOCUMENTED", body: "Photographs, transport lists, and survivor testimony leave no honest doubt: the Nazi state is carrying out industrial murder. Acknowledge it in the war room, open the files to the public, or bury them for 'morale.' This is not a cartoon. It is a crime against humanity.", source: "crisis", choices: [
    { id: "expose", label: "Put The Evidence On The Wire", hint: "The world hears. Axis legitimacy collapses. Your source network may burn." },
    { id: "bury", label: "Keep It In The Safe For Now", hint: "Staff stay focused on the front. History will not be kinder." },
    { id: "flip", label: "Trade The File For A Surrender Channel", hint: "Ugly leverage. A faster end, if anyone still answers." },
  ]},
  { id: "katyn-file", title: "THE KATYN FOREST FILE", body: "A mass grave of Polish officers. Two sets of dates. Two ministries already drafting the lie. The Soviet security state has its own ledger of crimes — Katyn among them. You can name it, sit on it to keep the alliance, or feed a third story into the fog.", source: "crisis", choices: [
    { id: "expose", label: "Name The NKVD In The Record", hint: "Truth first. The Eastern alliance strains. Moscow will not forget." },
    { id: "bury", label: "Hold The File For The Alliance", hint: "The front stays supplied. The dead wait in the archive." },
    { id: "flip", label: "Let Both Sides Accuse Each Other", hint: "Fog of war as policy. Nobody looks clean." },
  ]},
  { id: "juno-scheldt", title: "JUNO, ORTONA, THE SCHELDT", body: "Canadian formations are the ones who can open Juno, grind Ortona street by street, and clear the Scheldt so Antwerp actually feeds the Allied armies. Commit them as heavy-hitters, keep them on Atlantic escort, or spend them as someone else's reserve.", source: "crisis", choices: [
    { id: "expose", label: "Commit 1st Canadian Army", hint: "Juno-to-Netherlands path. Casualties and a break in the line." },
    { id: "flip", label: "Hold Them On The Atlantic Run", hint: "Convoys live. The beach waits." },
    { id: "bury", label: "Farm Them Out As Reserves", hint: "Other flags take the headline. Canada still pays the butcher's bill." },
  ]},
  { id: "fall-of-france", title: "THE FALL OF FRANCE", body: "The Maginot line is intact. The army behind it is not. Armor is in the Ardennes, the government is packing, and the Channel is suddenly the last ditch. This is not a cartoon collapse. It is six weeks that remake the war.", source: "crisis", choices: [
    { id: "dunkirk", label: "Evacuate The Pocket", hint: "Save the men. Lose the guns. Britain lives to fight." },
    { id: "counter", label: "Throw The Last Armor In", hint: "A chance to cut the spearhead. A chance to lose the army." },
    { id: "armistice", label: "Seek Terms In The West", hint: "France leaves the fight. The map turns Axis-grey." },
  ]},
  { id: "battle-of-britain", title: "THE BATTLE OF BRITAIN", body: "The Luftwaffe tries to break the RAF so an invasion can be more than a barge fantasy. Radar, pilots, and factories decide if the island stays free. Civilians are under the bombs. Treat it as such.", source: "crisis", choices: [
    { id: "radar", label: "Feed The Radar Chain", hint: "+Intel and air. The cities still burn." },
    { id: "cities", label: "Pull Fighters Over The Cities", hint: "Morale holds. The airfields take the beating." },
    { id: "raid", label: "Hit Their Airfields First", hint: "Offensive defense. Risky if you guess wrong." },
  ]},
  { id: "pearl-harbor", title: "PEARL HARBOR", body: "Carriers are not in port. Battleships are. A surprise strike on a Sunday morning pulls the United States into a war it can no longer sit out. The Pacific is now a graveyard and a factory order at once.", source: "crisis", choices: [
    { id: "rage", label: "Full Pacific Offensive", hint: "Industry and navy surge. Europe waits in line." },
    { id: "europe", label: "Germany First Anyway", hint: "The Atlantic stays the main effort. The Pacific bleeds longer." },
    { id: "intel", label: "Hunt The Carriers", hint: "A Midway-shaped gamble. Glory or a second disaster." },
  ]},
  { id: "stalingrad", title: "STALINGRAD", body: "A city on a river becomes the meat grinder of the Eastern Front. House by house. The German Sixth Army can take the name or lose the army. The Soviet state will spend lives it does not count in public.", source: "crisis", choices: [
    { id: "hold", label: "Not One Step Back", hint: "The city holds. The butcher's bill is historic." },
    { id: "pocket", label: "Close The Pocket", hint: "Encircle them. Winter does the rest if the ring holds." },
    { id: "relief", label: "Break Out West", hint: "Save the army. Lose the symbol." },
  ]},
  { id: "d-day", title: "D-DAY", body: "Five beaches. One weather window. Canadian troops at Juno, Americans at Omaha and Utah, British at Gold and Sword. If the lodgement fails, Europe waits another year under occupation.", source: "crisis", choices: [
    { id: "go", label: "Launch On The Window", hint: "The invasion. Casualties and a continent in play." },
    { id: "delay", label: "Wait For Better Seas", hint: "Safer water. German reinforcements move." },
    { id: "south", label: "Weight The Mediterranean", hint: "Italy first. France waits." },
  ]},
];

const REV_CRISES: CrisisCard[] = [
  { id: "delaware", title: "CROSSING THE DELAWARE", body: "Morale is freezing and the river is ice. Raid tonight, save powder, or steal their coats.", source: "crisis", choices: [
    { id: "raid", label: "Launch The Night River Raid", hint: "Huge morale and army swing if it hits." },
    { id: "powder", label: "Conserve Gunpowder For Spring", hint: "+Supplies. Morale drops." },
    { id: "depots", label: "Raid Supply Depots", hint: "Gold and coats. Less legend." },
  ]},
  { id: "franklin", title: "BEN FRANKLIN IN PARIS", body: "France is watching from a gilded chair. Spain and the Dutch are counting the cost.", source: "crisis", choices: [
    { id: "france", label: "Promise Trade To France", hint: "France leans Allied. Navy and gold follow." },
    { id: "iberia", label: "Play Spain And The Dutch", hint: "Covert gunpowder loans. No parade." },
    { id: "alone", label: "Go Self-Reliant", hint: "+Morale. Zero foreign debt." },
  ]},
  { id: "press-war", title: "THE LOYALIST VS PATRIOT PRESS WAR", body: "Pamphlets and taverns are splitting every colony. Buy the story, buy the peace, or buy the spies.", source: "crisis", choices: [
    { id: "broadside", label: "Fund Independence Broadsides", hint: "Flip fence-sitters. Tension rises." },
    { id: "amnesty", label: "Offer Amnesty And Tax Relief", hint: "+Stability and gold." },
    { id: "spies", label: "Unleash Spy Rings", hint: "Expose traitors. Trust gets thin." },
  ]},
  { id: "arnold", title: "THE BENEDICT ARNOLD BETRAYAL", body: "A top general is passing fort blueprints. Trap him, purge the ranks, or buy the officers back.", source: "crisis", choices: [
    { id: "trap", label: "Feed Fake Plans", hint: "Counter-intel trap. Surprise battle edge." },
    { id: "purge", label: "Sweeping Loyalty Purge", hint: "+Security. Morale drops." },
    { id: "bribe", label: "Bribe Their Officers Back", hint: "Gold leaves. Their staff wobbles." },
  ]},
  { id: "yorktown", title: "YORKTOWN CHOKEPOINT", body: "Rival armies are pinned on a coastal peninsula. Close the trap, break out, or talk.", source: "crisis", choices: [
    { id: "trap", label: "Joint Naval Blockade", hint: "Trap the garrison. War-winning clash." },
    { id: "breakout", label: "Break Out Overland", hint: "Heavy casualties. The siege cracks." },
    { id: "terms", label: "Offer Generous Peace", hint: "Diplomatic exit. Pride pays." },
  ]},
];

function ufoNations(): Record<string, Nation> {
  const list = [
    makeNation({
      id: "usa", name: "United States, 1947", short: "USA", kind: "power", lon: -98, lat: 39,
      industry: 78, energy: 70, treasury: 64, readiness: 62, air: 70, intel: 58, legitimacy: 66, troops: 900, reserves: 200,
      factions: [fac("army", "Army Air Forces", 62, "recover the wreckage"), fac("press", "Hometown Papers", 48, "print the balloon")],
    }),
    makeNation({
      id: "saucers", name: "Zeta Reticuli", short: "GRAY", kind: "power", lon: -105, lat: 34,
      industry: 40, energy: 88, treasury: 50, readiness: 80, air: 92, intel: 86, legitimacy: 30, troops: 12, reserves: 4, space: 95,
      factions: [fac("crew", "Flight Crew", 70, "do not get photographed"), fac("scout", "Scout Craft", 55, "probe the desert")],
    }),
    makeNation({
      id: "roswell", name: "Roswell", short: "ROW", kind: "neutral", lon: -104.5, lat: 33.4,
      food: 58, lean: { usa: 70, saucers: 22 },
      factions: [fac("ranch", "Ranch Hands", 60, "we saw the lights")],
    }),
    makeNation({
      id: "uk", name: "United Kingdom", short: "UK", kind: "power", lon: -2, lat: 54,
      industry: 58, intel: 70, air: 62, legitimacy: 64, troops: 520, reserves: 120,
      lean: { usa: 64, saucers: 28 },
      factions: [fac("raf", "Radar Desk", 58, "keep the sky boring")],
    }),
    makeNation({
      id: "ussr", name: "Soviet Union", short: "USSR", kind: "power", lon: 60, lat: 56,
      industry: 60, intel: 64, air: 58, legitimacy: 52, troops: 1100, reserves: 300,
      lean: { usa: 24, saucers: 40 },
      factions: [fac("kgb", "Closed File", 62, "if it flies, we want it")],
    }),
  ];
  const map: Record<string, Nation> = {};
  for (const n of list) map[n.id] = n;
  map.usa.allies = ["uk"];
  return map;
}

const UFO_CRISES: CrisisCard[] = [
  { id: "weather-balloon", title: "IT WAS A WEATHER BALLOON", body: "The Army has a press release and a very shiny balloon. The balloon has windows. Print the story, bury the wreck, or let the ranchers talk.", source: "crisis", choices: [
    { id: "print", label: "Print The Balloon", hint: "+Cover. The ranchers keep the real photo." },
    { id: "bury", label: "Bury The Wreck", hint: "+Intel. Legitimacy takes a dent." },
    { id: "talk", label: "Let Roswell Talk", hint: "The town leans. The visitors notice." },
  ]},
  { id: "hangar-18", title: "HANGAR 18 NEEDS A STORY", body: "Something is on ice and the night shift wants hazard pay. Open the hangar, move it, or invent a better balloon.", source: "crisis", choices: [
    { id: "open", label: "Open The Hangar", hint: "Truth. Panic. A very loud Tuesday." },
    { id: "move", label: "Move It At Night", hint: "+Readiness. A truck is seen." },
    { id: "balloon", label: "Issue Balloon 2.0", hint: "+Legitimacy with people who want to believe the Army." },
  ]},
  { id: "radar-ghost", title: "RADAR GHOST OVER THE DESERT", body: "The scope shows a blip that does not file a flight plan. Scramble, log it as weather, or invite it to land.", source: "crisis", choices: [
    { id: "scramble", label: "Scramble The Fighters", hint: "Air clash. Someone films it." },
    { id: "weather", label: "Log It As Weather", hint: "Calm. The blip does not care." },
    { id: "invite", label: "Flash The Runway Lights", hint: "Contact. Or a very expensive prank." },
  ]},
  { id: "cow-circle", title: "THE COWS FORMED A CIRCLE", body: "A pasture is now geometry. Farmers want compensation. The visitors want the cows back. This is somehow a national-security issue.", source: "crisis", choices: [
    { id: "pay", label: "Pay The Farmers", hint: "-Treasury. +Roswell lean." },
    { id: "deny", label: "Call It Lightning", hint: "Cheap. Nobody believes you." },
    { id: "study", label: "Study The Circle", hint: "+Compute. The cows remain unimpressed." },
  ]},
  { id: "first-contact", title: "THEY WANT A MEETING", body: "A saucer parks over the capitol like it owns the airspace. Talk, shoot, or offer them a weather balloon as a gift.", source: "crisis", choices: [
    { id: "talk", label: "Send A Diplomat", hint: "Tension down. History up." },
    { id: "shoot", label: "Fire First", hint: "Clash. The sky files a complaint." },
    { id: "gift", label: "Gift The Official Balloon", hint: "Comedy. They may take offense." },
  ]},
];

export const ERAS: Record<EraId, EraPack> = {
  modern: {
    id: "modern",
    title: "WWIII Mode",
    maxTurns: 12,
    battleSkin: "TANKS · JETS · SHIPS",
    defaultPlayer: "usa",
    defaultOpponent: "prc",
    powers: [
      { id: "usa", name: "USA" },
      { id: "prc", name: "China" },
      { id: "rus", name: "Russia" },
      { id: "eu", name: "EU / Western Bloc" },
      { id: "india", name: "India" },
      { id: "jpn", name: "Japan" },
      { id: "isr", name: "Israel" },
    ],
    orderLabels: MODERN_ORDERS,
    nations: () => worldNations(createNations()),
    crises: [],
    opening: "WWIII MODE. PLAYER VS AI. THE MAP IS LISTENING.",
  },
  openworld: {
    id: "openworld",
    title: "Open World",
    maxTurns: 14,
    battleSkin: "TANKS · JETS · SHIPS",
    defaultPlayer: "usa",
    defaultOpponent: "prc",
    powers: [
      { id: "usa", name: "USA" },
      { id: "prc", name: "China" },
      { id: "rus", name: "Russia" },
      { id: "eu", name: "EU / Western Bloc" },
      { id: "india", name: "India" },
      { id: "jpn", name: "Japan" },
      { id: "isr", name: "Israel" },
    ],
    orderLabels: MODERN_ORDERS,
    nations: () => worldNations(createNations()),
    crises: [],
    opening: "OPEN WORLD. START GROUNDED. THE MAP CAN WANDER.",
  },
  ww2: {
    id: "ww2",
    title: "World War 2",
    maxTurns: 12,
    battleSkin: "TANKS · PLANES · SHIPS",
    defaultPlayer: "usa",
    defaultOpponent: "ger",
    powers: [
      { id: "usa", name: "United States", side: "allies" },
      { id: "uk", name: "United Kingdom", side: "allies" },
      { id: "can", name: "Canada", side: "allies" },
      { id: "aus", name: "Australia", side: "allies" },
      { id: "ussr", name: "Soviet Union", side: "allies" },
      { id: "china", name: "China", side: "allies" },
      { id: "ger", name: "Nazi Germany", side: "axis" },
      { id: "ita", name: "Italy", side: "axis" },
      { id: "jpn", name: "Japan", side: "axis" },
    ],
    orderLabels: [
      ["invest", "Industry"],
      ["energy", "Oil"],
      ["aid", "Lend-Lease"],
      ["intel", "Codebreak"],
      ["mobilize", "Mobilize"],
      ["strike", "Offensive"],
      ["blockade", "Blockade"],
      ["airstrike", "Air Raid"],
      ["negotiate", "Parley"],
      ["research", "Wonder Weapons"],
      ["stimulus", "Home Front"],
      ["tariff", "Convoy Priority"],
    ],
    nations: ww2Nations,
    crises: WW2_CRISES,
    opening: "1939. NAZI GERMANY HAS BEGUN A WAR OF CONQUEST. THE CAMPS ARE NOT A RUMOR. THE SOVIET SECURITY STATE HAS ITS OWN GRAVES. THIS IS THE SAME WAR.",
  },
  ufo1947: {
    id: "ufo1947",
    title: "1947",
    maxTurns: 6,
    battleSkin: "SAUCERS · JETS · WEATHER BALLOONS",
    defaultPlayer: "usa",
    defaultOpponent: "saucers",
    powers: [
      { id: "usa", name: "United States, 1947" },
      { id: "ussr", name: "Soviet Union" },
      { id: "uk", name: "United Kingdom" },
      { id: "saucers", name: "Zeta Reticuli" },
    ],
    orderLabels: [
      ["intel", "Radar"],
      ["negotiate", "Cover Story"],
      ["air", "Scramble"],
      ["strike", "Recover Wreck"],
      ["aid", "Pay Ranchers"],
      ["research", "Hangar 18"],
    ],
    nations: ufoNations,
    crises: UFO_CRISES,
    opening: "1947. SOMETHING LANDED IN THE DESERT. THE ARMY BROUGHT A BALLOON. THE BALLOON HAS WINDOWS.",
  },
  revwar: {
    id: "revwar",
    title: "Revolutionary War",
    maxTurns: 10,
    battleSkin: "REDCOATS · MINUTEMEN · FRIGATES",
    defaultPlayer: "patriots",
    defaultOpponent: "crown",
    powers: [
      { id: "patriots", name: "Continental Patriots", side: "patriot" },
      { id: "crown", name: "British Empire", side: "crown" },
    ],
    orderLabels: [
      ["tariff", "Boycott"],
      ["stimulus", "Print Notes"],
      ["aid", "Seek Loan"],
      ["intel", "Spies"],
      ["mobilize", "Call Militia"],
      ["strike", "Field Battle"],
      ["blockade", "Privateers"],
      ["negotiate", "Parley"],
      ["invest", "Foundries"],
      ["energy", "Forage"],
      ["mediate", "French Lobby"],
      ["rates", "Hard Money"],
    ],
    nations: revNations,
    crises: REV_CRISES,
    opening: "1776. THE COAST, THE WINTER, THE ALLIANCE.",
  },
  coldwar: {
    id: "coldwar",
    title: "Cold War",
    maxTurns: 12,
    battleSkin: "BOMBERS · SUBS · PROXY FRONTS",
    defaultPlayer: "usa",
    defaultOpponent: "ussr",
    powers: [
      { id: "usa", name: "United States" },
      { id: "ussr", name: "Soviet Union" },
      { id: "uk", name: "United Kingdom" },
      { id: "prc", name: "People's Republic of China" },
    ],
    orderLabels: MODERN_ORDERS,
    nations: coldWarNations,
    crises: [],
    opening: "COLD WAR. TWO SUPERPOWERS. THE MAP HOLDS ITS BREATH.",
  },
};

function coldWarNations(): Record<string, Nation> {
  const board = worldNations(createNations());
  const rus = board.rus;
  if (rus && !board.ussr) {
    board.ussr = makeNation({
      ...rus,
      id: "ussr",
      name: "Soviet Union",
      short: "USSR",
      kind: "power",
      factions: [fac("politburo", "Politburo", 68, "hold the bloc"), fac("stavka", "General Staff", 60, "match the West")],
    });
  }
  if (board.usa) board.usa.kind = "power";
  if (board.ussr) board.ussr.kind = "power";
  return board;
}

export function normalizeEraId(raw?: string): EraId {
  const tag = String(raw || "").toLowerCase().replace(/_/g, "-");
  if (tag === "wwii" || tag === "ww2") return "ww2";
  if (tag === "wwiii" || tag === "modern") return "modern";
  if (tag === "open" || tag === "openworld") return "openworld";
  if (tag === "cold-war" || tag === "coldwar") return "coldwar";
  if (tag === "1776" || tag === "revwar") return "revwar";
  if (tag === "1947" || tag === "ufo1947") return "ufo1947";
  if (tag === "ww2" || tag === "revwar" || tag === "openworld" || tag === "modern" || tag === "ufo1947" || tag === "coldwar") {
    return tag;
  }
  return "modern";
}

export function eraPack(id?: string): EraPack {
  return ERAS[normalizeEraId(id)] || ERAS.modern;
}

export function oppositePower(era: EraPack, player: string): string {
  const me = era.powers.find((p) => p.id === player);
  if (era.id === "ufo1947") return player === "saucers" ? "usa" : "saucers";
  if (me?.side === "allies") return "ger";
  if (me?.side === "axis") return "usa";
  if (me?.side === "patriot") return "crown";
  if (me?.side === "crown") return "patriots";
  const other = era.powers.find((p) => p.id !== player);
  return other?.id || era.defaultOpponent;
}

export function applyEraOpening(state: MatchState, era: EraPack) {
  state.era = era.id;
  state.maxTurns = era.maxTurns;
  state.headlines = [era.opening];
  if (era.id === "ww2") {
    state.tension = 78;
    state.hostility = 80;
  }
  if (era.id === "revwar") {
    state.tension = 70;
    state.hostility = 74;
  }
  if (era.id === "ufo1947") {
    state.tension = 44;
    state.hostility = 38;
  }
  if (era.id === "coldwar") {
    state.tension = 58;
    state.hostility = 54;
    state.heat = 28;
  }
}
