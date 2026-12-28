/** Stylized SVG leader portraits. Names follow the real executive for the selected era.
 *  TODO(DELUXE-PASS-2): redraw all 49 Bible portrait specs. Keep these working faces until that pass. */

export interface LeaderInfo {
  name: string;
  title: string;
  gender: "m" | "f";
  skin: string;
  hair: string;
  cut: "crop" | "sweep" | "bald" | "bun" | "long" | "powder" | "turban" | "hijab" | "keffiyeh" | "cap" | "military";
  beard: "none" | "stubble" | "full" | "mustache" | "goatee";
  glasses: boolean;
  wear: "suit" | "uniform" | "robe" | "cleric" | "dress";
  age: "young" | "mid" | "old";
}

type Row = [string, string, LeaderInfo["gender"], string, string, LeaderInfo["cut"], LeaderInfo["beard"], 0 | 1, LeaderInfo["wear"], LeaderInfo["age"]];

function L(row: Row): LeaderInfo {
  return { name: row[0], title: row[1], gender: row[2], skin: row[3], hair: row[4], cut: row[5], beard: row[6], glasses: !!row[7], wear: row[8], age: row[9] };
}

const SKIN = {
  light: "#f1c7a4", tan: "#e0ac7a", olive: "#c68642", brown: "#8d5524", deep: "#5c3317", east: "#f0c9a0", south: "#c68642", mena: "#d2a06a",
};

/** Modern / Open World executives as of December 2026. */
const MODERN: Record<string, Row> = {
  usa: ["Donald Trump", "President", "m", SKIN.tan, "#e8c56b", "sweep", "none", 0, "suit", "old"],
  prc: ["Xi Jinping", "President", "m", SKIN.east, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  rus: ["Vladimir Putin", "President", "m", SKIN.light, "#c8c2b4", "crop", "none", 0, "suit", "old"],
  eu: ["Ursula von der Leyen", "Commission President", "f", SKIN.light, "#d8c07a", "bun", "none", 0, "suit", "old"],
  india: ["Narendra Modi", "Prime Minister", "m", SKIN.south, "#f2f2f2", "crop", "full", 0, "suit", "old"],
  jpn: ["Sanae Takaichi", "Prime Minister", "f", SKIN.east, "#1c1c1c", "bun", "none", 0, "suit", "mid"],
  isr: ["Gadi Eisenkot", "Prime Minister", "m", SKIN.olive, "#8a8a8a", "crop", "none", 0, "uniform", "old"],
  can: ["Mark Carney", "Prime Minister", "m", SKIN.light, "#6b5a48", "crop", "none", 0, "suit", "mid"],
  aus: ["Anthony Albanese", "Prime Minister", "m", SKIN.light, "#d9d3c7", "crop", "none", 1, "suit", "old"],
  gbr: ["Andy Burnham", "Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  fra: ["Emmanuel Macron", "President", "m", SKIN.light, "#3b2a22", "crop", "none", 0, "suit", "mid"],
  deu: ["Friedrich Merz", "Chancellor", "m", SKIN.light, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  mex: ["Claudia Sheinbaum", "President", "f", SKIN.olive, "#2a1c14", "long", "none", 0, "suit", "mid"],
  bra: ["Luiz Inácio Lula da Silva", "President", "m", SKIN.tan, "#d8d2c6", "crop", "full", 0, "suit", "old"],
  arg: ["Javier Milei", "President", "m", SKIN.light, "#2a2118", "long", "stubble", 0, "suit", "mid"],
  zaf: ["Cyril Ramaphosa", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  nga: ["Bola Tinubu", "President", "m", SKIN.deep, "#1a1a1a", "cap", "none", 0, "robe", "old"],
  irn: ["Mojtaba Khamenei", "Supreme Leader", "m", SKIN.mena, "#1a1a1a", "turban", "full", 1, "cleric", "mid"],
  sau: ["Mohammed bin Salman", "Crown Prince", "m", SKIN.mena, "#1a1a1a", "keffiyeh", "full", 0, "robe", "mid"],
  egy: ["Abdel Fattah el-Sisi", "President", "m", SKIN.mena, "#1a1a1a", "military", "none", 0, "uniform", "old"],
  tur: ["Recep Tayyip Erdoğan", "President", "m", SKIN.olive, "#3a2a22", "crop", "mustache", 0, "suit", "old"],
  ukr: ["Volodymyr Zelenskyy", "President", "m", SKIN.light, "#3a2a22", "crop", "stubble", 0, "suit", "mid"],
  pol: ["Donald Tusk", "Prime Minister", "m", SKIN.light, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  ita: ["Giorgia Meloni", "Prime Minister", "f", SKIN.olive, "#c9a15a", "long", "none", 0, "suit", "mid"],
  esp: ["Pedro Sánchez", "Caretaker Prime Minister", "m", SKIN.olive, "#2a2118", "crop", "none", 0, "suit", "mid"],
  kor: ["Lee Jae Myung", "President", "m", SKIN.east, "#1a1a1a", "crop", "none", 1, "suit", "mid"],
  prk: ["Kim Jong Un", "Supreme Leader", "m", SKIN.east, "#1a1a1a", "crop", "none", 0, "uniform", "mid"],
  twn: ["Lai Ching-te", "President", "m", SKIN.east, "#1a1a1a", "crop", "none", 1, "suit", "mid"],
  pak: ["Shehbaz Sharif", "Prime Minister", "m", SKIN.south, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  bgd: ["Tarique Rahman", "Prime Minister", "m", SKIN.south, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  idn: ["Prabowo Subianto", "President", "m", SKIN.tan, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  vnm: ["Tô Lâm", "General Secretary", "m", SKIN.east, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  tha: ["Anutin Charnvirakul", "Prime Minister", "m", SKIN.tan, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  phl: ["Bongbong Marcos", "President", "m", SKIN.tan, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  mys: ["Anwar Ibrahim", "Prime Minister", "m", SKIN.tan, "#d8d2c6", "crop", "none", 1, "suit", "old"],
  sgp: ["Lawrence Wong", "Prime Minister", "m", SKIN.east, "#1a1a1a", "crop", "none", 1, "suit", "mid"],
  irq: ["Ali al-Zaidi", "Prime Minister", "m", SKIN.mena, "#1a1a1a", "crop", "stubble", 0, "suit", "mid"],
  syr: ["Ahmed al-Sharaa", "President", "m", SKIN.mena, "#1a1a1a", "crop", "full", 0, "suit", "mid"],
  lbn: ["Nawaf Salam", "Prime Minister", "m", SKIN.mena, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  jor: ["Abdullah II", "King", "m", SKIN.mena, "#1a1a1a", "crop", "stubble", 0, "uniform", "mid"],
  are: ["Mohamed bin Zayed Al Nahyan", "President", "m", SKIN.mena, "#1a1a1a", "keffiyeh", "full", 0, "robe", "mid"],
  qat: ["Tamim bin Hamad Al Thani", "Emir", "m", SKIN.mena, "#1a1a1a", "keffiyeh", "full", 0, "robe", "mid"],
  kwt: ["Mishal Al-Ahmad Al-Jaber Al-Sabah", "Emir", "m", SKIN.mena, "#d8d2c6", "keffiyeh", "full", 0, "robe", "old"],
  omn: ["Haitham bin Tariq", "Sultan", "m", SKIN.mena, "#1a1a1a", "turban", "full", 0, "robe", "mid"],
  yem: ["Rashad al-Alimi", "Presidential Council", "m", SKIN.mena, "#1a1a1a", "crop", "stubble", 0, "suit", "old"],
  pse: ["Mahmoud Abbas", "President", "m", SKIN.mena, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  afg: ["Hibatullah Akhundzada", "Supreme Leader", "m", SKIN.mena, "#1a1a1a", "turban", "full", 0, "cleric", "old"],
  kaz: ["Kassym-Jomart Tokayev", "President", "m", SKIN.east, "#3a2a22", "crop", "none", 0, "suit", "old"],
  uzb: ["Shavkat Mirziyoyev", "President", "m", SKIN.east, "#3a2a22", "crop", "none", 0, "suit", "old"],
  nld: ["Rob Jetten", "Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "young"],
  bel: ["Bart De Wever", "Caretaker Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 1, "suit", "mid"],
  che: ["Guy Parmelin", "Federal President", "m", SKIN.light, "#d8d2c6", "crop", "none", 1, "suit", "old"],
  aut: ["Christian Stocker", "Chancellor", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  swe: ["Ulf Kristersson", "Prime Minister", "m", SKIN.light, "#6b5a48", "crop", "none", 0, "suit", "mid"],
  nor: ["Jonas Gahr Støre", "Prime Minister", "m", SKIN.light, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  dnk: ["Mette Frederiksen", "Prime Minister", "f", SKIN.light, "#c9a15a", "long", "none", 0, "suit", "mid"],
  fin: ["Petteri Orpo", "Prime Minister", "m", SKIN.light, "#6b5a48", "crop", "none", 0, "suit", "mid"],
  irl: ["Micheál Martin", "Taoiseach", "m", SKIN.light, "#6b5a48", "crop", "none", 0, "suit", "old"],
  prt: ["Luís Montenegro", "Prime Minister", "m", SKIN.olive, "#2a2118", "crop", "none", 0, "suit", "mid"],
  grc: ["Kyriakos Mitsotakis", "Prime Minister", "m", SKIN.olive, "#2a2118", "crop", "none", 0, "suit", "mid"],
  hun: ["Péter Magyar", "Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  cze: ["Andrej Babiš", "Prime Minister", "m", SKIN.light, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  svk: ["Robert Fico", "Prime Minister", "m", SKIN.light, "#6b5a48", "crop", "none", 0, "suit", "old"],
  rou: ["Nicușor Dan", "President", "m", SKIN.light, "#3a2a22", "crop", "none", 1, "suit", "mid"],
  bgr: ["Rumen Radev", "Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  srb: ["Đuro Macut", "Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  hrv: ["Andrej Plenković", "Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  bih: ["Borjana Krišto", "Chairwoman", "f", SKIN.light, "#3a2a22", "long", "none", 0, "suit", "mid"],
  svn: ["Janez Janša", "Prime Minister", "m", SKIN.light, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  est: ["Kristen Michal", "Prime Minister", "m", SKIN.light, "#c9a15a", "crop", "none", 0, "suit", "mid"],
  lva: ["Andris Kulbergs", "Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  ltu: ["Gitanas Nausėda", "President", "m", SKIN.light, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  blr: ["Alexander Lukashenko", "President", "m", SKIN.light, "#d8d2c6", "crop", "mustache", 0, "suit", "old"],
  mda: ["Maia Sandu", "President", "f", SKIN.light, "#3a2a22", "long", "none", 0, "suit", "mid"],
  geo: ["Irakli Kobakhidze", "Prime Minister", "m", SKIN.olive, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  arm: ["Nikol Pashinyan", "Prime Minister", "m", SKIN.olive, "#d8d2c6", "crop", "full", 0, "suit", "mid"],
  aze: ["Ilham Aliyev", "President", "m", SKIN.olive, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  nzl: ["Christopher Luxon", "Caretaker Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  chl: ["José Antonio Kast", "President", "m", SKIN.olive, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  col: ["Abelardo de la Espriella", "President", "m", SKIN.olive, "#2a2118", "crop", "none", 0, "suit", "mid"],
  per: ["Keiko Fujimori", "President", "f", SKIN.tan, "#1a1a1a", "long", "none", 0, "suit", "mid"],
  ven: ["Delcy Rodríguez", "Acting President", "f", SKIN.olive, "#2a1c14", "long", "none", 0, "suit", "mid"],
  ecu: ["Daniel Noboa", "President", "m", SKIN.olive, "#2a2118", "crop", "none", 0, "suit", "young"],
  bol: ["Rodrigo Paz", "President", "m", SKIN.tan, "#2a2118", "crop", "none", 0, "suit", "mid"],
  pry: ["Pedro Alliana", "President", "m", SKIN.olive, "#2a2118", "crop", "none", 0, "suit", "mid"],
  ury: ["Yamandú Orsi", "President", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  cub: ["Miguel Díaz-Canel", "President", "m", SKIN.olive, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  hti: ["Alix Didier Fils-Aimé", "Acting Prime Minister", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  dom: ["Luis Abinader", "President", "m", SKIN.tan, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  jam: ["Andrew Holness", "Prime Minister", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  cri: ["Laura Fernández", "President", "f", SKIN.olive, "#2a1c14", "long", "none", 0, "suit", "mid"],
  pan: ["José Raúl Mulino", "President", "m", SKIN.olive, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  gtm: ["Bernardo Arévalo", "President", "m", SKIN.tan, "#d8d2c6", "crop", "none", 1, "suit", "old"],
  hnd: ["Nasry Asfura", "President", "m", SKIN.tan, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  slv: ["Nayib Bukele", "President", "m", SKIN.olive, "#1a1a1a", "crop", "stubble", 0, "suit", "mid"],
  nic: ["Daniel Ortega", "Co-President", "m", SKIN.tan, "#d8d2c6", "crop", "mustache", 0, "suit", "old"],
  blz: ["Johnny Briceño", "Prime Minister", "m", SKIN.tan, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  guy: ["Irfaan Ali", "President", "m", SKIN.south, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  sur: ["Jennifer Geerlings-Simons", "President", "f", SKIN.brown, "#1a1a1a", "long", "none", 0, "suit", "old"],
  mar: ["Mohammed VI", "King", "m", SKIN.mena, "#1a1a1a", "crop", "stubble", 0, "suit", "mid"],
  dza: ["Abdelmadjid Tebboune", "President", "m", SKIN.mena, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  tun: ["Kais Saied", "President", "m", SKIN.mena, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  lby: ["Abdul Hamid Dbeibeh", "Prime Minister", "m", SKIN.mena, "#1a1a1a", "crop", "stubble", 0, "suit", "mid"],
  sdn: ["Abdel Fattah al-Burhan", "Council President", "m", SKIN.deep, "#1a1a1a", "military", "none", 0, "uniform", "old"],
  ssd: ["Salva Kiir", "President", "m", SKIN.deep, "#1a1a1a", "cap", "none", 0, "suit", "old"],
  eth: ["Abiy Ahmed", "Prime Minister", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  eri: ["Isaias Afwerki", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  dji: ["Ismaïl Omar Guelleh", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  som: ["Hassan Sheikh Mohamud", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  ken: ["William Ruto", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  uga: ["Yoweri Museveni", "President", "m", SKIN.deep, "#1a1a1a", "cap", "none", 0, "suit", "old"],
  tza: ["Samia Suluhu Hassan", "President", "f", SKIN.deep, "#1a1a1a", "hijab", "none", 0, "dress", "mid"],
  rwa: ["Paul Kagame", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  bdi: ["Évariste Ndayishimiye", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  cod: ["Félix Tshisekedi", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  cog: ["Denis Sassou Nguesso", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  ago: ["João Lourenço", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  zmb: ["Hakainde Hichilema", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  zwe: ["Emmerson Mnangagwa", "President", "m", SKIN.deep, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  moz: ["Daniel Chapo", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  mwi: ["Peter Mutharika", "President", "m", SKIN.deep, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  bwa: ["Duma Boko", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  nam: ["Netumbo Nandi-Ndaitwah", "President", "f", SKIN.deep, "#1a1a1a", "long", "none", 0, "suit", "old"],
  lso: ["Sam Matekane", "Prime Minister", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  swz: ["Mswati III", "King", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "robe", "mid"],
  mdg: ["Michael Randrianirina", "President", "m", SKIN.deep, "#1a1a1a", "military", "none", 0, "uniform", "mid"],
  gha: ["John Mahama", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  civ: ["Alassane Ouattara", "President", "m", SKIN.deep, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  sen: ["Bassirou Diomaye Faye", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  mli: ["Assimi Goita", "President", "m", SKIN.deep, "#1a1a1a", "military", "none", 0, "uniform", "mid"],
  bfa: ["Ibrahim Traoré", "President", "m", SKIN.deep, "#1a1a1a", "military", "stubble", 0, "uniform", "young"],
  ner: ["Abdourahamane Tiani", "President", "m", SKIN.deep, "#1a1a1a", "military", "none", 0, "uniform", "mid"],
  tcd: ["Mahamat Déby", "President", "m", SKIN.deep, "#1a1a1a", "military", "none", 0, "uniform", "mid"],
  cmr: ["Paul Biya", "President", "m", SKIN.deep, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  gab: ["Brice Oligui Nguema", "President", "m", SKIN.deep, "#1a1a1a", "military", "none", 0, "uniform", "mid"],
  gnq: ["Teodoro Obiang Nguema Mbasogo", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  caf: ["Faustin-Archange Touadéra", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  cog2: ["Denis Sassou Nguesso", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  gin: ["Mamady Doumbouya", "President", "m", SKIN.deep, "#1a1a1a", "military", "none", 0, "uniform", "mid"],
  gnb: ["Horta Inta-A Na Man", "Transitional President", "m", SKIN.deep, "#1a1a1a", "military", "none", 0, "uniform", "mid"],
  sle: ["Julius Maada Bio", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  lbr: ["Joseph Boakai", "President", "m", SKIN.deep, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  ben: ["Romuald Wadagni", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  tgo: ["Faure Gnassingbé", "Prime Minister", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  mrt: ["Mohamed Ould Ghazouani", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "robe", "old"],
  gmb: ["Adama Barrow", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  cpv: ["José Maria Neves", "President", "m", SKIN.brown, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  stp: ["Carlos Vila Nova", "President", "m", SKIN.brown, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  com: ["Azali Assoumani", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  mus: ["Navin Ramgoolam", "Prime Minister", "m", SKIN.south, "#d8d2c6", "crop", "none", 1, "suit", "old"],
  mdv: ["Mohamed Muizzu", "President", "m", SKIN.south, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  lka: ["Anura Kumara Dissanayake", "President", "m", SKIN.south, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  npl: ["Balen Shah", "Prime Minister", "m", SKIN.south, "#1a1a1a", "crop", "stubble", 0, "suit", "young"],
  btn: ["Tshering Tobgay", "Prime Minister", "m", SKIN.east, "#1a1a1a", "crop", "none", 0, "robe", "mid"],
  mmr: ["Min Aung Hlaing", "President", "m", SKIN.tan, "#1a1a1a", "military", "none", 0, "uniform", "old"],
  khm: ["Hun Manet", "Prime Minister", "m", SKIN.tan, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  lao: ["Thongloun Sisoulith", "President", "m", SKIN.tan, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  mng: ["Nyam-Osoryn Uchral", "Prime Minister", "m", SKIN.east, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  tls: ["Xanana Gusmão", "Prime Minister", "m", SKIN.tan, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  png: ["James Marape", "Prime Minister", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  fji: ["Sitiveni Rabuka", "Prime Minister", "m", SKIN.deep, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  slb: ["Matthew Wale", "Prime Minister", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  vut: ["Jotham Napat", "Prime Minister", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  ncl: ["Emmanuel Macron", "President", "m", SKIN.light, "#3b2a22", "crop", "none", 0, "suit", "mid"],
  isl: ["Kristrún Frostadóttir", "Prime Minister", "f", SKIN.light, "#c9a15a", "long", "none", 0, "suit", "mid"],
  lux: ["Luc Frieden", "Prime Minister", "m", SKIN.light, "#6b5a48", "crop", "none", 0, "suit", "mid"],
  mlt: ["Robert Abela", "Prime Minister", "m", SKIN.olive, "#2a2118", "crop", "none", 0, "suit", "mid"],
  cyp: ["Nikos Christodoulides", "President", "m", SKIN.olive, "#2a2118", "crop", "none", 0, "suit", "mid"],
  alb: ["Edi Rama", "Prime Minister", "m", SKIN.olive, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  mkd: ["Hristijan Mickoski", "Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  mne: ["Milojko Spajić", "Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "young"],
  kos: ["Albin Kurti", "Prime Minister", "m", SKIN.olive, "#1a1a1a", "crop", "stubble", 0, "suit", "mid"],
  cyn: ["Tufan Erhürman", "President", "m", SKIN.olive, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  brn: ["Hassanal Bolkiah", "Sultan", "m", SKIN.tan, "#1a1a1a", "crop", "none", 0, "uniform", "old"],
  tjk: ["Emomali Rahmon", "President", "m", SKIN.east, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  kgz: ["Sadyr Japarov", "President", "m", SKIN.east, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  tkm: ["Serdar Berdimuhamedow", "President", "m", SKIN.east, "#1a1a1a", "crop", "none", 0, "suit", "mid"],
  bhs: ["Philip Davis", "Prime Minister", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  tto: ["Kamla Persad-Bissessar", "Prime Minister", "f", SKIN.south, "#1a1a1a", "long", "none", 0, "suit", "old"],
  brb: ["Mia Mottley", "Prime Minister", "f", SKIN.deep, "#1a1a1a", "long", "none", 0, "suit", "mid"],
  pri: ["Jenniffer González", "Governor", "f", SKIN.olive, "#2a1c14", "long", "none", 0, "suit", "mid"],
  grl: ["Mette Frederiksen", "Prime Minister", "f", SKIN.light, "#c9a15a", "long", "none", 0, "suit", "mid"],
  flk: ["Andy Burnham", "Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  esh: ["Brahim Ghali", "President", "m", SKIN.mena, "#1a1a1a", "crop", "stubble", 0, "uniform", "old"],
  sol: ["Abdirahman Mohamed Abdullahi", "President", "m", SKIN.deep, "#1a1a1a", "crop", "none", 0, "suit", "old"],
  atf: ["Emmanuel Macron", "President", "m", SKIN.light, "#3b2a22", "crop", "none", 0, "suit", "mid"],
  egy2: ["Abdel Fattah el-Sisi", "President", "m", SKIN.mena, "#1a1a1a", "military", "none", 0, "uniform", "old"],
};

const WW2: Record<string, Row> = {
  usa: ["Franklin D. Roosevelt", "President", "m", SKIN.light, "#d8d2c6", "crop", "none", 1, "suit", "old"],
  uk: ["Winston Churchill", "Prime Minister", "m", SKIN.light, "#d8d2c6", "bald", "none", 0, "suit", "old"],
  can: ["William Lyon Mackenzie King", "Prime Minister", "m", SKIN.light, "#d8d2c6", "bald", "none", 0, "suit", "old"],
  aus: ["John Curtin", "Prime Minister", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "suit", "mid"],
  france: ["Charles de Gaulle", "Free France", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "uniform", "mid"],
  fra: ["Charles de Gaulle", "Free France", "m", SKIN.light, "#3a2a22", "crop", "none", 0, "uniform", "mid"],
  ussr: ["Joseph Stalin", "Premier", "m", SKIN.olive, "#3a2a22", "crop", "mustache", 0, "uniform", "old"],
  china: ["Chiang Kai-shek", "Generalissimo", "m", SKIN.east, "#1a1a1a", "bald", "none", 0, "uniform", "mid"],
  ger: ["Adolf Hitler", "Führer", "m", SKIN.light, "#2a2118", "sweep", "mustache", 0, "uniform", "mid"],
  ita: ["Benito Mussolini", "Duce", "m", SKIN.olive, "#1a1a1a", "bald", "none", 0, "uniform", "mid"],
  jpn: ["Hirohito", "Emperor", "m", SKIN.east, "#1a1a1a", "military", "mustache", 1, "uniform", "mid"],
  spain: ["Francisco Franco", "Caudillo", "m", SKIN.olive, "#1a1a1a", "military", "none", 0, "uniform", "old"],
  turkey: ["İsmet İnönü", "President", "m", SKIN.olive, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  sweden: ["Per Albin Hansson", "Prime Minister", "m", SKIN.light, "#d8d2c6", "crop", "none", 0, "suit", "old"],
  swiss: ["Marcel Pilet-Golaz", "President", "m", SKIN.light, "#d8d2c6", "crop", "none", 0, "suit", "old"],
};

const REV: Record<string, Row> = {
  patriots: ["George Washington", "Commander-in-Chief", "m", SKIN.light, "#f2efe6", "powder", "none", 0, "uniform", "mid"],
  crown: ["George III", "King", "m", SKIN.light, "#f2efe6", "powder", "none", 0, "uniform", "mid"],
  france: ["Louis XVI", "King", "m", SKIN.light, "#f2efe6", "powder", "none", 0, "uniform", "mid"],
  spain: ["Charles III", "King", "m", SKIN.olive, "#f2efe6", "powder", "none", 0, "uniform", "old"],
  dutch: ["William V", "Stadtholder", "m", SKIN.light, "#f2efe6", "powder", "none", 0, "uniform", "mid"],
  native: ["Council of sachems", "Native Nations", "m", SKIN.tan, "#1a1a1a", "long", "none", 0, "robe", "mid"],
  loyal: ["George III", "King", "m", SKIN.light, "#f2efe6", "powder", "none", 0, "uniform", "mid"],
  rus: ["Catherine the Great", "Empress", "f", SKIN.light, "#f2efe6", "powder", "none", 0, "dress", "mid"],
  chn: ["Qianlong Emperor", "Emperor", "m", SKIN.east, "#1a1a1a", "cap", "none", 0, "robe", "old"],
  tur: ["Abdul Hamid I", "Sultan", "m", SKIN.mena, "#1a1a1a", "turban", "full", 0, "robe", "old"],
};

const COLDWAR: Record<string, Row> = {
  usa: ["John F. Kennedy", "President", "m", SKIN.light, "#3a2a22", "sweep", "none", 0, "suit", "mid"],
  ussr: ["Nikita Khrushchev", "First Secretary", "m", SKIN.light, "#d8d2c6", "bald", "none", 0, "suit", "old"],
  uk: ["Harold Macmillan", "Prime Minister", "m", SKIN.light, "#d8d2c6", "crop", "mustache", 0, "suit", "old"],
  prc: ["Mao Zedong", "Chairman", "m", SKIN.east, "#1a1a1a", "crop", "none", 0, "uniform", "old"],
};

const UFO: Record<string, Row> = {
  usa: ["Harry S. Truman", "President", "m", SKIN.light, "#d8d2c6", "crop", "none", 1, "suit", "old"],
  ussr: ["Joseph Stalin", "Premier", "m", SKIN.olive, "#3a2a22", "crop", "mustache", 0, "uniform", "old"],
  uk: ["Clement Attlee", "Prime Minister", "m", SKIN.light, "#d8d2c6", "crop", "mustache", 0, "suit", "old"],
  can: ["William Lyon Mackenzie King", "Prime Minister", "m", SKIN.light, "#d8d2c6", "bald", "none", 0, "suit", "old"],
  china: ["Chiang Kai-shek", "Generalissimo", "m", SKIN.east, "#1a1a1a", "bald", "none", 0, "uniform", "mid"],
  chn: ["Chiang Kai-shek", "Generalissimo", "m", SKIN.east, "#1a1a1a", "bald", "none", 0, "uniform", "mid"],
  roswell: ["Roswell ranchers", "New Mexico", "m", SKIN.tan, "#3a2a22", "cap", "none", 0, "suit", "mid"],
  saucers: ["GRAYS", "Zeta Reticuli", "m", "#b7c4b0", "#1a3a32", "bald", "none", 0, "uniform", "mid"],
};

const ALIAS: Record<string, string> = {
  uk: "gbr", gbr: "gbr", france: "fra", fra: "fra", ger: "deu", deu: "deu", china: "prc", jpn: "jpn",
  japan: "jpn", ita: "ita", turkey: "tur", tur: "tur", sweden: "swe", swiss: "che", spain: "esp",
  dutch: "nld", nld: "nld", ussr: "rus", patriots: "usa", crown: "gbr",
};

function hashId(id: string) {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function fallback(id: string): LeaderInfo {
  const h = hashId(id);
  const skins = [SKIN.light, SKIN.tan, SKIN.olive, SKIN.brown, SKIN.deep, SKIN.east, SKIN.south];
  const hairs = ["#1a1a1a", "#3a2a22", "#6b5a48", "#d8d2c6"];
  const cuts: LeaderInfo["cut"][] = ["crop", "sweep", "bald", "bun"];
  return {
    name: "National leader",
    title: "Head of government",
    gender: h % 5 === 0 ? "f" : "m",
    skin: skins[h % skins.length],
    hair: hairs[h % hairs.length],
    cut: cuts[h % cuts.length],
    beard: h % 3 === 0 ? "stubble" : "none",
    glasses: h % 4 === 0,
    wear: "suit",
    age: h % 2 ? "mid" : "old",
  };
}

export function leaderOf(id: string, era = "modern"): LeaderInfo {
  const key = (id || "").toLowerCase();
  if (era === "ww2") return WW2[key] ? L(WW2[key]) : fallback(key);
  if (era === "revwar") return REV[key] ? L(REV[key]) : fallback(key);
  if (era === "ufo1947") return UFO[key] ? L(UFO[key]) : fallback(key);
  if (era === "coldwar") return COLDWAR[key] ? L(COLDWAR[key]) : (MODERN[key] ? L(MODERN[key]) : fallback(key));
  const modernKey = MODERN[key] ? key : (ALIAS[key] || key);
  return MODERN[modernKey] ? L(MODERN[modernKey]) : fallback(modernKey);
}

export function leaderName(id: string, era = "modern") {
  return leaderOf(id, era).name;
}

export function leaderHonorific(id: string, era = "modern") {
  const info = leaderOf(id, era);
  const key = (id || "").toLowerCase();
  const short = key === "prc" ? "Xi"
    : key === "sau" ? "bin Salman"
    : key === "usa" ? "Trump"
    : key === "can" ? "Carney"
    : info.name.split(" ").slice(-1)[0];
  return `${info.title} ${short}`;
}

let seq = 0;

function hairPath(cut: LeaderInfo["cut"], hair: string, gender: LeaderInfo["gender"]) {
  if (cut === "bald") return `<ellipse cx="32" cy="22" rx="13" ry="6" fill="${hair}" opacity=".25"/>`;
  if (cut === "powder") return `<path d="M16 28 Q18 10 32 9 Q46 10 48 28 Q44 18 32 17 Q20 18 16 28Z" fill="${hair}"/><circle cx="16" cy="30" r="5" fill="${hair}"/><circle cx="48" cy="30" r="5" fill="${hair}"/>`;
  if (cut === "turban") return `<path d="M15 30 Q18 8 32 8 Q46 8 49 30 Q40 16 32 16 Q24 16 15 30Z" fill="#f4efe2"/><path d="M18 20 H46" stroke="#c9a227" stroke-width="2"/>`;
  if (cut === "hijab") return `<path d="M14 34 Q16 8 32 8 Q48 8 50 34 Q50 50 32 54 Q14 50 14 34Z" fill="#1f3b5a"/>`;
  if (cut === "keffiyeh") return `<path d="M14 32 Q16 8 32 8 Q48 8 50 32 L46 40 H18 Z" fill="#f4f0e6"/><path d="M18 18 H46" stroke="#111" stroke-width="2"/>`;
  if (cut === "cap" || cut === "military") return `<path d="M16 24 Q18 10 32 10 Q46 10 48 24 H16Z" fill="${cut === "military" ? "#3d4a2a" : "#1f3b5a"}"/><rect x="14" y="23" width="36" height="4" fill="#c9a227"/>`;
  if (cut === "bun" || (gender === "f" && cut === "long")) return `<path d="M16 30 Q18 10 32 9 Q46 10 48 30 Q46 18 32 16 Q18 18 16 30Z" fill="${hair}"/><ellipse cx="32" cy="12" rx="6" ry="5" fill="${hair}"/><path d="M16 30 Q14 46 18 50" stroke="${hair}" stroke-width="4" fill="none"/><path d="M48 30 Q50 46 46 50" stroke="${hair}" stroke-width="4" fill="none"/>`;
  if (cut === "long") return `<path d="M15 30 Q17 8 32 8 Q47 8 49 30 L50 48 H44 L46 28 Q40 16 32 16 Q24 16 18 28 L20 48 H14 Z" fill="${hair}"/>`;
  if (cut === "sweep") return `<path d="M16 28 Q20 8 38 10 Q50 14 48 28 Q40 16 28 18 Q20 20 16 28Z" fill="${hair}"/>`;
  return `<path d="M17 28 Q19 11 32 10 Q45 11 47 28 Q42 18 32 17 Q22 18 17 28Z" fill="${hair}"/>`;
}

function graySvg(size: number) {
  const clip = `ld${++seq}`;
  return `<svg class="leader gray" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" data-leader="GRAYS">
    <defs><clipPath id="${clip}"><circle cx="32" cy="32" r="31"/></clipPath></defs>
    <g clip-path="url(#${clip})">
      <rect width="64" height="64" fill="#04140c"/>
      <ellipse cx="32" cy="54" rx="22" ry="7" fill="#7dffb3" opacity=".28"/>
      <path d="M10 64 Q16 46 32 44 Q48 46 54 64Z" fill="#1a2a22"/>
      <ellipse cx="32" cy="30" rx="16" ry="18" fill="#c5d0c0"/>
      <ellipse cx="32" cy="18" rx="14" ry="10" fill="#d7e0d2"/>
      <ellipse cx="24" cy="30" rx="6.2" ry="8.4" fill="#050805"/>
      <ellipse cx="40" cy="30" rx="6.2" ry="8.4" fill="#050805"/>
      <ellipse cx="22.4" cy="27.4" rx="1.5" ry="2.1" fill="#7dffb3" opacity=".55"/>
      <ellipse cx="38.4" cy="27.4" rx="1.5" ry="2.1" fill="#7dffb3" opacity=".55"/>
      <path d="M31 38 V41" stroke="#6d7a68" stroke-width="1.1"/>
      <path d="M28 44 H36" stroke="#5c6858" stroke-width="1.2"/>
    </g>
    <circle cx="32" cy="32" r="30.2" fill="none" stroke="#7dffb3" stroke-width="2.6"/>
  </svg>`;
}

export function leaderSvg(id: string, era = "modern", size = 40) {
  if ((id || "").toLowerCase() === "saucers") return graySvg(size);
  const p = leaderOf(id, era);
  const clip = `ld${++seq}`;
  const jaw = p.age === "old" ? 2.2 : 0.6;
  const wear = p.wear === "uniform" ? "#3d4a2a" : p.wear === "robe" || p.wear === "cleric" ? "#1f3b5a" : p.wear === "dress" ? "#6b2140" : "#1b2a44";
  const tie = p.wear === "suit" ? `<path d="M32 46 L29 62 H35 Z" fill="#8b1e2d"/>` : "";
  const beard = p.beard === "full" ? `<path d="M22 38 Q32 52 42 38 Q40 48 32 50 Q24 48 22 38Z" fill="${p.hair}"/>`
    : p.beard === "goatee" ? `<path d="M28 42 Q32 50 36 42" fill="${p.hair}"/>`
    : p.beard === "mustache" ? `<path d="M26 38 Q32 41 38 38 Q32 40 26 38Z" fill="${p.hair}"/>`
    : p.beard === "stubble" ? `<path d="M23 38 Q32 48 41 38" fill="${p.hair}" opacity=".35"/>` : "";
  const glasses = p.glasses ? `<circle cx="26" cy="31" r="4.4" fill="none" stroke="#1a1a1a" stroke-width="1.4"/><circle cx="38" cy="31" r="4.4" fill="none" stroke="#1a1a1a" stroke-width="1.4"/><path d="M30 31 H34" stroke="#1a1a1a" stroke-width="1.4"/>` : "";
  return `<svg class="leader" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" data-leader="${p.name}">
    <defs><clipPath id="${clip}"><circle cx="32" cy="32" r="31"/></clipPath></defs>
    <g clip-path="url(#${clip})">
      <rect width="64" height="64" fill="#0b1726"/>
      <ellipse cx="22" cy="18" rx="10" ry="8" fill="#fff" opacity=".12"/>
      <path d="M6 64 Q10 46 32 44 Q54 46 58 64Z" fill="${wear}"/>
      ${tie}
      <rect x="28" y="40" width="8" height="8" fill="${p.skin}"/>
      <ellipse cx="32" cy="30" rx="${14 + jaw}" ry="16.5" fill="${p.skin}"/>
      <path d="M20 34 Q22 46 32 48 Q42 46 44 34" fill="#000" opacity=".12"/>
      ${p.cut === "hijab" ? "" : hairPath(p.cut, p.hair, p.gender)}
      <path d="M21 26 Q26 22 30 26" stroke="#1a120c" stroke-width="2.1" fill="none"/>
      <path d="M34 26 Q38 22 43 26" stroke="#1a120c" stroke-width="2.1" fill="none"/>
      <ellipse cx="26" cy="31" rx="2.3" ry="2.6" fill="#1a120c"/>
      <ellipse cx="38" cy="31" rx="2.3" ry="2.6" fill="#1a120c"/>
      <circle cx="26.7" cy="30.3" r="0.7" fill="#fff"/>
      <circle cx="38.7" cy="30.3" r="0.7" fill="#fff"/>
      <path d="M32 32 V37" stroke="#8a5a3a" stroke-width="1.3"/>
      <path d="M26 41 Q32 44 38 41" stroke="#6b2a22" stroke-width="1.6" fill="none"/>
      ${beard}${glasses}
    </g>
    <circle cx="32" cy="32" r="30.2" fill="none" stroke="#f0c14b" stroke-width="2.2"/>
  </svg>`;
}
