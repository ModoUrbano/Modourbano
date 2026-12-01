import { doc, setDoc, serverTimestamp, Timestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { auditions } from "./firebase.mjs";
import { validateAudition } from "./audition-data.mjs";

export async function saveAudition(values, id) {
  const data = validateAudition(values);
  await setDoc(doc(auditions, id), {
    ...data,
    birthDate: Timestamp.fromDate(data.birthDate),
    status: "pendiente",
    createdAt: serverTimestamp()
  });
}