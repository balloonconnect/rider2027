export type Lang = "en" | "ta";
const en = {
  hurt: "Is {n} hurt?", callFirst: "Call 112 first. Then tell the family.", call112: "Call 112", callP: "Call {p}", sendLoc: "Send my location to the family",
  medic: "Tell the medic", blood: "Blood group", age: "Age {a}", allergic: "Allergic to {x}", allergyNote: "Tell the doctor before any medicine", medicines: "Daily medicines", conditions: "Health conditions",
  health: "Health insurance", company: "Insurance company", policy: "Policy number", holder: "Policy holder", valid: "Valid until", cover: "Cover", helpline: "Call the insurance helpline",
  family: "Family and friends", call: "Call", contact: "Contact {n}", message: "Message the owner", messageD: "Vehicle in the way, lights left on, or found parked", callOwner: "Call {n}", email: "Email {n}",
  vehicle: "Check the vehicle", insured: "Insured until {d}", insuredD: "Policy details are private", docs: "Ask the owner for documents", docsD: "They decide on WhatsApp", papers: "Documents", police: "Police: open documents", policeD: "Needs the owner's police code",
  licence: "Driving licence", rc: "RC (registration)", insurance: "Vehicle insurance", pollution: "Pollution certificate", other: "Other document",
  foot: "{n} chose what you see here.", ended: "Only emergency details are shown because there is no active plan.",
  helping: "Helping {n}", read: "Read this to the 112 operator", oneHurt: "One person hurt.", getting: "Finding where you are...", noLoc: "Tell them the nearest shop, road or milestone.", within: "From your phone, within {m} metres",
  todo: "What to do", s1: "Call 112", s2: "Call the family", s3: "Send your location", aloud: "Read it aloud", sendTo: "Who should get it?", update: "Tell them what is happening", u1: "I am with them and help is called", u2: "The ambulance has come", u3: "Going to hospital", hospName: "Hospital name (if you know it)",
  near: "Find help nearby", nearD: "Opens Google Maps", hospital: "Hospital", station: "Police station", fuel: "Petrol pump", repair: "Repair shop",
  numbers: "Other numbers", n108: "Ambulance", n108d: "If 112 does not answer", n1033: "Highway help", n1033d: "On National Highways: ambulance, crane, breakdown",
  locOk: "Your location is ready", locAsk: "If your phone asks, tap Allow", locOff: "Location is blocked", locOffD: "Allow location for this site in your browser settings, and turn on Location on your phone. Then try again.", locWeak: "Location not found", locWeakD: "Turn on Location on your phone, or move to open sky. Then try again.", locNew: "Update", locTry: "Try again", locMap: "See it on the map", locWa: "Send to {p} on WhatsApp", locSms: "Send to {p} by SMS", locShare: "Send another way",
  next: "If nobody answers, try the next person", until: "Until the ambulance arrives",
  c1: "Do not move them", c1d: "Unless there is fire or traffic danger", c2: "Leave the helmet on", c2d: "If they are awake and breathing normally", c3: "Press on any bleeding", c3d: "Use a clean cloth and keep the pressure on",
  safe: "You are safe to help", safeD: "The law protects people who help. You do not have to give your name.", back: "Back",
};
const ta: typeof en = {
  hurt: "{n}-க்கு அடிபட்டதா?", callFirst: "முதலில் 112-ஐ அழையுங்கள். பிறகு குடும்பத்திடம் சொல்லுங்கள்.", call112: "112-ஐ அழைக்கவும்", callP: "{p}-ஐ அழைக்கவும்", sendLoc: "என் இடத்தை அனுப்பவும்",
  medic: "மருத்துவரிடம் சொல்லுங்கள்", blood: "இரத்த வகை", age: "வயது {a}", allergic: "ஒவ்வாமை: {x}", allergyNote: "மருந்து தரும் முன் மருத்துவரிடம் சொல்லுங்கள்", medicines: "தினசரி மருந்துகள்", conditions: "உடல்நலப் பிரச்சினைகள்",
  health: "மருத்துவக் காப்பீடு", company: "காப்பீட்டு நிறுவனம்", policy: "பாலிசி எண்", holder: "பாலிசிதாரர்", valid: "செல்லுபடியாகும் நாள்", cover: "காப்பீட்டுத் தொகை", helpline: "காப்பீட்டு உதவி எண்",
  family: "குடும்பம், நண்பர்கள்", call: "அழைக்க", contact: "{n}-ஐ தொடர்பு கொள்ள", message: "உரிமையாளருக்குச் செய்தி", messageD: "வண்டி வழியை மறைக்கிறது, விளக்கு எரிகிறது", callOwner: "{n}-ஐ அழைக்கவும்", email: "{n}-க்கு மின்னஞ்சல்",
  vehicle: "வண்டியைச் சரிபார்க்கவும்", insured: "காப்பீடு {d} வரை", insuredD: "விவரங்கள் காட்டப்படாது", docs: "உரிமையாளரிடம் ஆவணம் கேட்க", docsD: "அவர் வாட்ஸ்அப்பில் முடிவு செய்வார்", papers: "ஆவணங்கள்", police: "காவல்துறை: ஆவணங்களைத் திறக்க", policeD: "உரிமையாளரின் காவல் குறியீடு தேவை",
  licence: "ஓட்டுநர் உரிமம்", rc: "பதிவுச் சான்று (RC)", insurance: "வாகனக் காப்பீடு", pollution: "மாசுச் சான்று", other: "மற்ற ஆவணம்",
  foot: "இங்கே தெரிவதை {n} தேர்ந்தெடுத்தார்.", ended: "திட்டம் செயலில் இல்லாததால் அவசர விவரங்கள் மட்டும் தெரிகின்றன.",
  helping: "{n}-க்கு உதவி", read: "112-இல் இதைப் படித்துச் சொல்லுங்கள்", oneHurt: "ஒருவருக்கு அடிபட்டுள்ளது.", getting: "உங்கள் இடத்தைக் கண்டறிகிறது...", noLoc: "அருகில் உள்ள கடை, சாலை அல்லது மைல்கல்லைச் சொல்லுங்கள்.", within: "உங்கள் ஃபோனிலிருந்து, {m} மீட்டருக்குள்",
  todo: "என்ன செய்ய வேண்டும்", s1: "112-ஐ அழைக்கவும்", s2: "குடும்பத்தை அழைக்கவும்", s3: "உங்கள் இடத்தை அனுப்பவும்", aloud: "சத்தமாகப் படி", sendTo: "யாருக்கு அனுப்ப வேண்டும்?", update: "என்ன நடக்கிறது என்று சொல்லுங்கள்", u1: "நான் அருகில் இருக்கிறேன், உதவிக்கு அழைத்துவிட்டேன்", u2: "ஆம்புலன்ஸ் வந்துவிட்டது", u3: "மருத்துவமனைக்குச் செல்கிறோம்", hospName: "மருத்துவமனை பெயர் (தெரிந்தால்)",
  near: "அருகில் உதவி", nearD: "Google Maps திறக்கும்", hospital: "மருத்துவமனை", station: "காவல் நிலையம்", fuel: "பெட்ரோல் பங்க்", repair: "பழுது பார்க்கும் கடை",
  numbers: "மற்ற எண்கள்", n108: "ஆம்புலன்ஸ்", n108d: "112 எடுக்கவில்லை என்றால்", n1033: "நெடுஞ்சாலை உதவி", n1033d: "தேசிய நெடுஞ்சாலையில்: ஆம்புலன்ஸ், கிரேன், வண்டி பழுது",
  locOk: "உங்கள் இடம் தயார்", locAsk: "ஃபோன் கேட்டால் அனுமதி என்பதைத் தட்டவும்", locOff: "இட அனுமதி தடுக்கப்பட்டுள்ளது", locOffD: "பிரவுசர் அமைப்பில் இந்தத் தளத்துக்கு இட அனுமதி தரவும். ஃபோனில் Location-ஐ இயக்கவும். பிறகு மீண்டும் முயலவும்.", locWeak: "இடம் கிடைக்கவில்லை", locWeakD: "ஃபோனில் Location-ஐ இயக்கவும், அல்லது திறந்த வெளிக்குச் செல்லவும். பிறகு மீண்டும் முயலவும்.", locNew: "புதுப்பி", locTry: "மீண்டும் முயல்க", locMap: "வரைபடத்தில் பார்க்க", locWa: "{p}-க்கு வாட்ஸ்அப்பில் அனுப்பு", locSms: "{p}-க்கு SMS அனுப்பு", locShare: "வேறு வழியில் அனுப்பு",
  next: "யாரும் எடுக்கவில்லை என்றால் அடுத்தவரை அழையுங்கள்", until: "ஆம்புலன்ஸ் வரும் வரை",
  c1: "அவரை நகர்த்த வேண்டாம்", c1d: "தீ அல்லது போக்குவரத்து ஆபத்து இருந்தால் மட்டும் நகர்த்தவும்", c2: "ஹெல்மெட்டைக் கழற்ற வேண்டாம்", c2d: "விழிப்புடன் சாதாரணமாக மூச்சு விட்டால்", c3: "இரத்தம் வந்தால் அழுத்திப் பிடிக்கவும்", c3d: "சுத்தமான துணியால் தொடர்ந்து அழுத்தவும்",
  safe: "நீங்கள் பயமின்றி உதவலாம்", safeD: "உதவுபவர்களைச் சட்டம் பாதுகாக்கிறது. பெயர் சொல்ல வேண்டியதில்லை.", back: "பின்செல்",
};
export type Key = keyof typeof en;
export const makeT = (l: Lang) => (k: Key, v: Record<string, string | number> = {}) => (l === "ta" ? ta : en)[k].replace(/\{(\w)\}/g, (_, x) => String(v[x] ?? ""));
