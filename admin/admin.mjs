import { getAuth, inMemoryPersistence, setPersistence, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { onSnapshot, updateDoc, deleteDoc, doc, Timestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { app, auditions } from "../public/firebase.mjs";
import { adminUid } from "../public/firebase-config.mjs";
import { groups, experiences, states, validateAudition, contactUrl } from "../public/audition-data.mjs";
import { downloadCsv, downloadExcel } from "./export.mjs";

const byId = id => document.getElementById(id);
const login = byId("login"), dashboard = byId("dashboard"), logout = byId("logout");
const filters = byId("filters"), edit = byId("edit"), editor = byId("editor");
const zone = "America/Argentina/Buenos_Aires";
const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year:"numeric", month:"2-digit", day:"2-digit" });
const displayDate = new Intl.DateTimeFormat("es-AR", { timeZone: zone, dateStyle:"short", timeStyle:"short" });
const dateKey = date => {
  const parts = Object.fromEntries(localDate.formatToParts(date).map(({type,value}) => [type,value]));
  return [parts.year, parts.month, parts.day].join("-");
};
const notice = message => { byId("notice").textContent = message; };
let data = [], visible = [], activeId = null, unsubscribe = null, authorized = false, loaded = false;
const fields = [
  ["Identificador", r => r.id], ["Nombre y apellido", r => r.name],
  ["Fecha de nacimiento", r => r.birthDate.toDate().toISOString().slice(0,10)],
  ["Edad", r => r.age], ["Categoría", r => r.division], ["Grupo", r => groups[r.crewId]?.[0] ?? r.crewId],
  ["Experiencia", r => r.experience], ["Teléfono", r => r.phone], ["Mayor a cargo", r => r.guardianPhone],
  ["Motivación", r => r.motivation], ["Comentarios", r => r.notes], ["Estado", r => r.status],
  ["Inscripción (hora argentina)", r => r.createdAt ? displayDate.format(r.createdAt.toDate()) : ""]
];
const element = (tag, value) => {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
};
const appendOptions = (select, entries) => {
  entries.forEach(([value, label]) => select.add(new Option(label, value)));
};
for (const form of [filters, editor]) {
  appendOptions(form.elements.crewId, Object.entries(groups).map(([id, [name]]) => [id, name]));
  appendOptions(form.elements.status, states.map(state => [state, state]));
}
appendOptions(editor.elements.experience, experiences.map(value => [value, value]));
appendOptions(filters.elements.age, Array.from({length:9}, (_, i) => [i + 10, i + 10]));
const heading = element("tr");
for (const [label] of fields) heading.append(element("th", label));
heading.append(element("th", "Acciones"));
byId("head").append(heading);

function breakdown(id, entries, valueFor) {
  byId(id).replaceChildren(...entries.map(([value,label]) =>
    element("li", label + " · " + data.filter(row => valueFor(row) === value).length)));
}
const normalize = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
function render() {
  const today = dateKey(new Date());
  const metrics = [
    ["Total", data.length], ["Hoy", data.filter(row => row.createdAt && dateKey(row.createdAt.toDate()) === today).length],
    ["Pendientes", data.filter(row => row.status === "pendiente").length],
    ["Confirmadas", data.filter(row => row.status === "confirmada").length]
  ];
  byId("metrics").replaceChildren(...metrics.map(([label, count]) => {
    const block = element("div", label);
    block.className = "metric"; block.append(element("strong", count)); return block;
  }));
  breakdown("age-stats", Array.from({length:9}, (_, i) => [i + 10, (i + 10) + " años"]), r => r.age);
  breakdown("division-stats", [["Infantil","Infantil"],["Juvenil","Juvenil"]], r => r.division);
  breakdown("group-stats", Object.entries(groups).map(([id,[name]]) => [id,name]), r => r.crewId);
  const f = new FormData(filters);
  visible = data.filter(r =>
    normalize(r.name).includes(normalize(f.get("name"))) &&
    ["status","division","crewId","age"].every(key => !f.get(key) || f.get(key) === String(r[key])) &&
    (!f.get("day") || (r.createdAt && f.get("day") === dateKey(r.createdAt.toDate()))));
  byId("results").textContent = loaded ? visible.length + " de " + data.length + " inscripciones" : "Cargando inscripciones…";
  byId("csv").disabled = byId("excel").disabled = !visible.length;
  byId("rows").replaceChildren(...visible.map(row => {
    const tr = element("tr"), actions = element("td");
    for (const [,value] of fields) tr.append(element("td", value(row)));
    const button = (label, handler) => {
      const b = element("button", label); b.type = "button";
      b.addEventListener("click", () => change(b, handler)); actions.append(b);
    };
    button("Editar", () => openEditor(row));
    button(row.status === "pendiente" ? "Confirmar" : "Marcar pendiente", () =>
      updateDoc(doc(auditions,row.id), {status:row.status === "pendiente" ? "confirmada" : "pendiente"}));
    button("Eliminar", async () => {
      if (confirm("¿Eliminar definitivamente la inscripción de " + row.name + "?")) await deleteDoc(doc(auditions,row.id));
    });
    for (const [label, number] of [["Participante",row.phone],["Mayor a cargo",row.guardianPhone]]) {
      const url = contactUrl(number);
      if (!url) continue;
      const link = element("a", "WhatsApp · " + label);
      link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer"; actions.append(link);
    }
    tr.append(actions); return tr;
  }));
}

async function change(button, callback) {
  button.disabled = true;
  try { await callback(); } catch { notice("No se pudo completar la acción. Revisá tu conexión y permisos."); }
  finally { button.disabled = false; }
}
function openEditor(row) {
  activeId = row.id;
  for (const input of editor.elements) {
    if (input.name && input.name in row) input.value = input.name === "birthDate" ? row.birthDate.toDate().toISOString().slice(0,10) : row[input.name];
  }
  byId("edit-error").textContent = "";
  edit.showModal();
}
editor.addEventListener("submit", async event => {
  event.preventDefault();
  if (!authorized || !activeId) return;
  const submit = editor.querySelector("button:not([type])");
  submit.disabled = true;
  try {
    const values = new FormData(editor);
    const row = validateAudition(values);
    await updateDoc(doc(auditions, activeId), { ...row, birthDate: Timestamp.fromDate(row.birthDate), status: values.get("status") });
    edit.close();
  } catch (error) {
    byId("edit-error").textContent = error.code ? "No se pudo guardar la edición." : error.message;
  } finally { submit.disabled = false; }
});
byId("cancel-edit").onclick = () => edit.close();
filters.addEventListener("input", render);
filters.addEventListener("submit", event => event.preventDefault());
function exportRows() { return [fields.map(([label]) => label), ...visible.map(r => fields.map(([,value]) => value(r)))]; }
byId("csv").onclick = () => { if (authorized && visible.length) downloadCsv(exportRows()); };
byId("excel").onclick = () => { if (authorized && visible.length) downloadExcel(exportRows()); };

const auth = getAuth(app);
await setPersistence(auth, inMemoryPersistence);
onAuthStateChanged(auth, async user => {
  unsubscribe?.(); unsubscribe = null;
  authorized = user?.uid === adminUid;
  data = []; visible = []; loaded = false; activeId = null;
  if (edit.open) edit.close();
  editor.reset(); filters.reset(); render();
  login.hidden = authorized; dashboard.hidden = logout.hidden = !authorized;
  if (!authorized) {
    if (user) { notice("Esta cuenta no tiene acceso al panel."); await signOut(auth); }
    return;
  }
  notice("");
  unsubscribe = onSnapshot(auditions, {includeMetadataChanges:true}, snapshot => {
    if (snapshot.metadata.fromCache) return;
    loaded = true;
    data = snapshot.docs.map(d => ({id:d.id,...d.data()})).sort((a,b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
    render();
  }, () => {
    loaded = true; data = []; render();
    notice("No se pudo acceder a las inscripciones. Revisá las reglas y la configuración de Firebase.");
  });
});
login.addEventListener("submit", async event => {
  event.preventDefault();
  const submit = login.querySelector("button");
  submit.disabled = true; notice("");
  try { await signInWithEmailAndPassword(auth, login.elements.email.value.trim(), login.elements.password.value); }
  catch { notice("No se pudo iniciar sesión. Revisá tus datos y la conexión."); }
  finally { login.elements.password.value = ""; submit.disabled = false; }
});
logout.onclick = () => change(logout, async () => { await signOut(auth); notice("Sesión cerrada."); });
setInterval(() => { if (authorized && loaded) render(); }, 60_000);