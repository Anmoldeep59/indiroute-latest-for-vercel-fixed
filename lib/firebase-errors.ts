export function friendlyFirebaseError(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  const messages: Record<string, string> = {
    "auth/email-already-in-use": "An account already exists with this email. Please log in instead.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/weak-password": "Use a stronger password with at least 8 characters.",
    "auth/popup-closed-by-user": "Google sign-in was cancelled before it finished.",
    "auth/unauthorized-domain": "This website must be added to Firebase Authentication’s authorised domains before sign-in can work.",
    "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
    "permission-denied": "Firebase database access is not enabled yet. Apply the supplied Firestore rules first.",
  };
  return messages[code] ?? "Something went wrong. Please try again.";
}
