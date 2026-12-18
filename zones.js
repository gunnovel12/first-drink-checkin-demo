// Where each person sleeps on the event night, for the ID code:
//   1 = หอใน (KMITL dorm)
//   2 = ใกล้ KMITL: the box between Soi Ban Klang Suan and KMITL, from the Prawet Buri Rom canal
//       up to Soi Chalong Krung 1 (about lat 13.7238–13.7283, lon 100.7632–100.7723)
//   3 = ไม่ใกล้: anywhere else
// The sign-up form only has free text, so this guesses from dorm names. Dorms below were placed with
// OpenStreetMap / RentHub on 18/12/2026. Staff can override anyone on the page (stored as `zone`).

export const ZONES = {
  1: { short: "หอใน", label: "หอใน (KMITL)" },
  2: { short: "ใกล้", label: "ใกล้ KMITL" },
  3: { short: "ไกล", label: "ไม่ใกล้" },
};

// Inside the box: RNP project, ซอยแสงภากรณ์, ฉลองกรุง 1 แยก 1 / 3 / 6 (ซอยหอใหม่), ซอยเกกีงาม 1, ซอยถาวรพฤกษ์
const NEAR = [
  "ajpark", "aj park", "aj mantion", "aj mansion", "a&j", "เอเจ", "เอ เจ", "เอแอนด์เจ",
  "rnp", "อาร์เอ็นพี", "u-place", "uplace", "u place", "ยูเพลส", "ยู เพลส",
  "แสงวัฒนา", "กัลยรัตน์", "white oak", "ไวท์โอ๊ค",
  "bbcort", "bbcourt", "bb court", "bb cort", "บีบีคอร์ท", "บีบี คอร์ท",
  "เอ็นจอยเพลส", "enjoy place", "ทริปเปิล", "triple a", "triplea",
  "2son", "2 son", "ทูซัน", "หอใหม่", "ดีน่า", "dina place", "ภัทรสลิล", "ภัทร สลิล",
  "ศิริวัฒน์", "กมล", "ณหทัย", "ขวัญพยงค์", "ชัยพร", "ศรัญญา", "ssyplace", "ssy place",
  "เจเจ", "jj", "ถาวรพฤกษ์", "เกกีงาม", "เก1", "เก2", "เก3", "ฉลองกรุง 1 แยก", "ฉลองกรุง1 แยก",
];
// Checked and outside the box
const FAR = [
  "fbt", "ราชพฤกษ์", "bed jinda", "เบด จินดา", "ลาดกระบัง24", "ลาดกระบัง 24",
  "vcondo", "v condo", "h1 condo", "atmoz", "แอทโมซ",
];

const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ");

/** Returns { zone: 1|2|3, sure: boolean } from the form answers. */
export function autoZone(p) {
  const stay = norm(p.stay);
  if (stay.includes("หอใน")) return { zone: 1, sure: true };
  const text = norm(p.stayDetail);
  const squashed = text.replace(/ /g, "");
  const has = (k) => text.includes(k) || squashed.includes(k.replace(/ /g, ""));
  if (FAR.some(has)) return { zone: 3, sure: true };
  if (NEAR.some(has)) return { zone: 2, sure: true };
  // Home addresses and condos are outside the box unless named above
  if (stay.includes("บ้าน") || stay.includes("คอนโด")) return { zone: 3, sure: true };
  return { zone: 3, sure: false };
}

/** The zone used for the code: a staff choice wins over the guess. */
export function zoneOf(p) {
  if ([1, 2, 3].includes(p.zone)) return { zone: p.zone, sure: true, manual: true };
  return { ...autoZone(p), manual: false };
}

const DRINK_LETTER = { "ดื่มมาก": "R", "ดื่มกลาง": "Y", "ดื่มน้อย": "G", "ไม่ดื่ม": "B" };

/**
 * ID code, e.g. AR1M-007:
 * A/N = แพ้/เฝ้าระวัง or not · R/Y/G/B = drink color (X = not given) ·
 * 1/2/3 = where they stay · M/F (X = not given) · running number (never changes).
 */
export function codeOf(p, isWatch) {
  const w = isWatch(p) ? "A" : "N";
  const d = DRINK_LETTER[p.drink] || "X";
  const z = zoneOf(p).zone;
  const g = p.gender === "ชาย" ? "M" : p.gender === "หญิง" ? "F" : "X";
  const n = Number.isInteger(p.no) ? String(p.no).padStart(3, "0") : "???";
  return `${w}${d}${z}${g}-${n}`;
}
