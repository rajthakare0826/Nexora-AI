import { User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { handleFirestoreError, OperationType } from "./firestoreErrors";

/**
 * Ensures the parent `users/{uid}` document exists and stays synchronized
 * with the authenticated Firebase user. Required by Firestore Master Gate rules
 * before writing to any user subcollections.
 */
export async function ensureUserDocument(user: FirebaseUser): Promise<void> {
  if (!user || !user.emailVerified) return;

  const userPath = `users/${user.uid}`;
  const userRef = doc(db, "users", user.uid);
  const safeEmail = (user.email || `${user.uid}@nexora.local`).slice(0, 200);
  const safeDisplayName = (user.displayName || "").slice(0, 120);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  try {
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: safeEmail,
        displayName: safeDisplayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        email: safeEmail,
        displayName: safeDisplayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}
