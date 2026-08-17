const FIREBASE_API_KEY = process.env.FIREBASE_WEB_API_KEY || "AIzaSyAgN0i4Jn0-vxhCD585dWwpoyYIANYwsZc";
export const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "indiroutefromchatgpt";

export async function lookupFirebaseUser(idToken: string) {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  if (!response.ok) return null;
  const body = await response.json() as { users?: Array<{ localId?: string; email?: string }> };
  const user = body.users?.[0];
  if (!user?.localId || !user.email) return null;
  return { uid: user.localId, email: user.email.trim().toLowerCase() };
}

type FirestoreValue = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
};

export async function readFirestoreDocument(idToken: string, collectionName: string, id: string) {
  const response = await fetch(
    `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/${collectionName}/${id}`,
    { headers: { Authorization: `Bearer ${idToken}` } },
  );
  if (!response.ok) return null;
  const body = await response.json() as { fields?: Record<string, FirestoreValue> };
  return body.fields || null;
}

export function firestoreString(fields: Record<string, FirestoreValue> | null, key: string) {
  return fields?.[key]?.stringValue || "";
}

export function firestoreNumber(fields: Record<string, FirestoreValue> | null, key: string) {
  const field = fields?.[key];
  if (!field) return 0;
  if (typeof field.doubleValue === "number") return field.doubleValue;
  if (field.integerValue != null) return Number(field.integerValue);
  return 0;
}
