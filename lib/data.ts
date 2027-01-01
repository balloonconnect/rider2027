export type Theme = "RideSafe" | "Green" | "Blue" | "Red" | "Black" | "Silver" | "Orange" | "Yellow";
export type Contact = { name: string; relation: string; mobile: string };
export type Health = { company: string; policy: string; holder: string; ends: string; cover: string; helpline: string };
export type ServiceEntry = { date: string; work: string[]; place: string; amount: string };
export type Request = { id: string; who: string; name: string; place: string; at: string; status: "waiting" | "allowed" | "refused" };

export type Privacy = {
  family: boolean; blood: boolean; allergies: boolean; medicines: boolean; health: boolean;
  message: boolean; photo: boolean; social: boolean; mobile: boolean; email: boolean; fullName: boolean; area: boolean;
};

export type Rider = {
  code: string; name: string; photo?: string; mobile: string; email: string;
  instagram: string; facebook: string; link: string; area: string; address: string;
  plate: string; kind: "bike" | "car"; brand: string; model: string; colour: string; theme: Theme;
  insurer: string; insuranceEnds: string; pollutionEnds: string;
  contacts: Contact[]; blood: string; allergies: string; medicines: string; conditions: string;
  health: Health | null; privacy: Privacy; docsLink: string;
  service: { km: string; date: string; history: ServiceEntry[] };
  planEnds: string; joined: string; stickerColour: "amber" | "navy"; words: string; stopped: boolean; stolen: boolean;
};

export type Order = { id: string; name: string; plate: string; address: string; items: string; total: number; status: string; at: string };

export const SAMPLE_CODE = "7K4P2M";

export const PRIVACY: Privacy = {
  family: true, blood: true, allergies: true, medicines: true, health: true, message: true,
  photo: true, social: true, mobile: true, email: false, fullName: true, area: false,
};

/** Prices are samples until the final price is decided. Change them only here. */
export const PRICES = {
  plan: { me: 199, two: 349, four: 599 }, renew: { me: 99, two: 179, four: 299 },
  helmet: 49, bike: 49, car: 49, small: 79,
};

export const SIZES = { helmet: "62 × 30 mm", bike: "42 × 60 mm", car: "86 × 42 mm", small: "25 mm" };

export const FEATURES: [string, string][] = [
  ["Call family and 112", "In two taps, from any phone"],
  ["Medical and health insurance", "Shown to people who help you"],
  ["Parking and vehicle messages", "Blocking the way, lights left on"],
  ["Documents in your own Drive", "You decide who sees them"],
  ["Ride message", "Tell family when you will be back"],
  ["Bike service reminder", "Also insurance and pollution dates"],
  ["Stop a lost sticker", "In one tap"],
  ["Your own sticker design", "Colour and words"],
];

export const COLOURS: { name: string; hex: string; theme: Theme }[] = [
  { name: "Green", hex: "#1F4D3A", theme: "Green" }, { name: "Blue", hex: "#1E5AA8", theme: "Blue" },
  { name: "Red", hex: "#B3202A", theme: "Red" }, { name: "Black", hex: "#1C1D20", theme: "Black" },
  { name: "Grey", hex: "#7D8288", theme: "Silver" }, { name: "White", hex: "#F4F4F2", theme: "Silver" },
  { name: "Orange", hex: "#E8641B", theme: "Orange" }, { name: "Yellow", hex: "#F2B90F", theme: "Yellow" },
];
const METEOR: typeof COLOURS = [
  { name: "Interstellar Green", hex: "#1F4D3A", theme: "Green" }, { name: "Astral Green", hex: "#2F6B4F", theme: "Green" },
  { name: "Astral Blue", hex: "#1E5AA8", theme: "Blue" }, { name: "Celestial Blue", hex: "#5C8FC4", theme: "Blue" },
  { name: "Celestial Red", hex: "#B3202A", theme: "Red" }, { name: "Astral Black", hex: "#1C1D20", theme: "Black" },
  { name: "Interstellar Grey", hex: "#7D8288", theme: "Silver" },
];
export const coloursFor = (model: string) => (model === "Super Meteor 650" ? METEOR : COLOURS);

export const BIKES: Record<string, string[]> = {
  "Royal Enfield": ["Super Meteor 650", "Classic 350", "Bullet 350", "Meteor 350", "Hunter 350", "Himalayan 450", "Interceptor 650"],
  Hero: ["Splendor Plus", "HF Deluxe", "Glamour", "Xtreme 125R", "Xpulse 200"],
  Honda: ["Activa", "Shine", "Unicorn", "SP 125", "Dio"],
  TVS: ["Jupiter", "Apache RTR 160", "Raider 125", "Ntorq 125", "XL100"],
  Bajaj: ["Pulsar 150", "Pulsar NS200", "Platina 100", "Dominar 400"],
  Yamaha: ["FZ", "R15", "MT-15", "RayZR 125"],
  Suzuki: ["Access 125", "Gixxer", "Burgman Street"],
  KTM: ["Duke 200", "Duke 390", "RC 200", "Adventure 390"],
};
export const CARS: Record<string, string[]> = {
  "Maruti Suzuki": ["Swift", "Baleno", "Wagon R", "Dzire", "Brezza", "Ertiga"],
  Hyundai: ["Creta", "i20", "Venue", "Grand i10 Nios"],
  Tata: ["Nexon", "Punch", "Tiago", "Harrier"],
  Mahindra: ["Scorpio N", "XUV700", "Thar", "Bolero"],
  Toyota: ["Innova Crysta", "Fortuner", "Glanza"],
  Honda: ["City", "Amaze", "Elevate"],
  Kia: ["Seltos", "Sonet", "Carens"],
};

export const SAMPLE: Rider = {
  code: SAMPLE_CODE, name: "Arjun Mehta", mobile: "9800000345", email: "arjun@example.com",
  instagram: "arjun.rides", facebook: "arjun.mehta.rides", link: "", area: "RS Puram", address: "RS Puram, Coimbatore 641002",
  plate: "TN 38 AB 1234", kind: "bike", brand: "Royal Enfield", model: "Super Meteor 650", colour: "Interstellar Green", theme: "Green",
  insurer: "Sample General Insurance", insuranceEnds: "2027-02-12", pollutionEnds: "2027-08-03",
  contacts: [
    { name: "Priya Mehta", relation: "Wife", mobile: "9800000118" },
    { name: "Ramesh Mehta", relation: "Father", mobile: "9800000602" },
    { name: "Dr. Kavitha S", relation: "Family doctor", mobile: "9800000450" },
  ],
  blood: "B+", allergies: "Penicillin", medicines: "Thyroxine, 50 mcg", conditions: "",
  health: { company: "Sample Health Insurance", policy: "SHI/2026/0045 8812", holder: "Arjun Mehta", ends: "2027-09-30", cover: "5,00,000", helpline: "1800 000 0000" },
  privacy: { ...PRIVACY }, docsLink: "",
  service: { km: "13240", date: "2027-04-12", history: [{ date: "2026-10-12", work: ["Oil change", "Chain"], place: "", amount: "2450" }] },
  planEnds: "2027-11-27", joined: "2026-11-28", stickerColour: "amber", words: "Rider hurt?", stopped: false, stolen: false,
};

export const BLANK: Rider = {
  code: "", name: "", mobile: "", email: "", instagram: "", facebook: "", link: "", area: "", address: "",
  plate: "", kind: "bike", brand: "", model: "", colour: "", theme: "RideSafe", insurer: "", insuranceEnds: "", pollutionEnds: "",
  contacts: [{ name: "", relation: "", mobile: "" }], blood: "", allergies: "", medicines: "", conditions: "", health: null,
  privacy: { ...PRIVACY }, docsLink: "", service: { km: "", date: "", history: [] },
  planEnds: "", joined: "", stickerColour: "amber", words: "Rider hurt?", stopped: false, stolen: false,
};

/** What a stranger may see. Everything the rider hides is removed here, before it is shown or shared. */
export type PublicRider = {
  code: string; name: string; first: string; photo?: string; plate: string; vehicle: string; theme: Theme;
  contacts: Contact[]; blood: string; allergies: string; medicines: string; conditions: string; health: Health | null;
  mobile: string; showMobile: boolean; canMessage: boolean; email: string; instagram: string; facebook: string; link: string; area: string;
  insuranceEnds: string; ended: boolean; stolen: boolean; stopped: boolean;
};

export function publicView(r: Rider, today = new Date()): PublicRider {
  const p = r.privacy;
  const first = r.name.trim().split(/\s+/)[0] || "Rider";
  const ended = !!r.planEnds && new Date(r.planEnds + "T23:59:59") < today;
  const extra = !ended && !r.stopped;
  return {
    code: r.code, first, name: p.fullName ? r.name : first, photo: p.photo ? r.photo : undefined,
    plate: r.plate, vehicle: [[r.brand, r.model].filter(Boolean).join(" "), r.colour].filter(Boolean).join(", "), theme: r.theme,
    contacts: p.family && !r.stopped ? r.contacts.filter((c) => c.mobile) : [],
    blood: p.blood && !r.stopped ? r.blood : "", allergies: p.allergies && !r.stopped ? r.allergies : "",
    medicines: p.medicines && !r.stopped ? r.medicines : "", conditions: p.medicines && !r.stopped ? r.conditions : "",
    health: extra && p.health ? r.health : null,
    mobile: extra && (p.mobile || p.message) ? r.mobile : "", showMobile: extra && p.mobile, canMessage: extra && p.message,
    email: extra && p.email ? r.email : "", instagram: extra && p.social ? r.instagram : "", facebook: extra && p.social ? r.facebook : "",
    link: extra && p.social ? r.link : "", area: extra && p.area ? r.area : "", insuranceEnds: extra ? r.insuranceEnds : "",
    ended, stolen: r.stolen, stopped: r.stopped,
  };
}
