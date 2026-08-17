import { getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAgN0i4Jn0-vxhCD585dWwpoyYIANYwsZc",
  authDomain: "indiroutefromchatgpt.firebaseapp.com",
  projectId: "indiroutefromchatgpt",
  storageBucket: "indiroutefromchatgpt.firebasestorage.app",
  messagingSenderId: "780635646195",
  appId: "1:780635646195:web:6b56a81b399dab9c75af86",
  measurementId: "G-JVFLPM2LW0",
};

export const firebaseApp = getApps()[0] ?? initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export function customerIdFromUid(uid: string) {
  return `IND-${uid.replace(/[^a-z0-9]/gi, "").slice(0, 5).toUpperCase()}`;
}
