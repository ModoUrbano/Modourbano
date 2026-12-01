export const groups = {
  "elite-crew": ["ÉLITE CREW", "Juvenil"],
  "rebel-crew": ["REBEL CREW", "Infantil"],
  "delta-crew": ["DELTA CREW", "Juvenil"],
  "alpha-crew": ["ALPHA CREW", "Infantil"]
};
export const experiences = ["Sí", "No", "Estoy entrenando actualmente"];
export const states = ["pendiente", "confirmada"];
export const studioWhatsApp = "https://wa.me/1126949206";
export function validateAudition(values) {
  const get = key => String(values.get(key) ?? "").trim();
  const name = get("name");
  const birthDate = get("birthDate");
  const date = new Date(birthDate + "T00:00:00Z");
  const crewId = get("crewId");
  const experience = get("experience");
  const motivation = get("motivation");
  const notes = get("notes");
  if (name.length < 2 || name.length > 100 || !/^\S+(?: +\S+)+$/u.test(name)) throw Error("Ingresá tu nombre y apellido.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== birthDate) throw Error("Revisá la fecha de nacimiento.");
  const age = 2027 - date.getUTCFullYear() - Number(birthDate.slice(5) > "08-01");
  if (age < 10 || age > 18) throw Error("La convocatoria es de 10 a 18 años al 1 de agosto de 2027.");
  const division = age < 14 ? "Infantil" : "Juvenil";
  if (!Object.hasOwn(groups, crewId) || groups[crewId][1] !== division) throw Error("Elegí un grupo de tu categoría.");
  if (!experiences.includes(experience)) throw Error("Seleccioná una opción de experiencia.");
  function phoneNumber(key) {
    const raw = get(key);
    const digits = raw.replace(/\D/g, "");
    if (!/^\+?[\d ().-]+$/.test(raw) || !/^\d{8,15}$/.test(digits)) throw Error("Revisá los dos números de contacto.");
    return (raw.startsWith("+") ? "+" : "") + digits;
  }
  if (!motivation || motivation.length > 600 || notes.length > 400) throw Error("Revisá tu motivación y los comentarios.");
  return { name, birthDate: date, age, division, crewId, experience, phone: phoneNumber("phone"), guardianPhone: phoneNumber("guardianPhone"), motivation, notes };
}
export function contactUrl(phone) {
  // Treat an explicitly international number as supplied; Argentine local numbers need country and mobile prefixes.
  const digits = phone.replace(/\D/g, "");
  const number = phone.startsWith("+") || (digits.startsWith("54") && digits.length >= 12)
    ? digits : digits.length === 10 ? "549" + digits : "";
  return number ? "https://wa.me/" + number : null;
}