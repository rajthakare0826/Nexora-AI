import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { doc, getDoc, setDoc, addDoc, collection, getDocs, query, where, updateDoc, serverTimestamp } from "firebase/firestore";

let testEnv: RulesTestEnvironment;

const VALID_USER_A = { uid: "user_a", email: "usera@example.com", email_verified: true };
const UNVERIFIED_USER = { uid: "user_unverified", email: "unverified@example.com", email_verified: false };
const SPOOFED_ADMIN = { uid: "spoof_uid", email: "rajthakare0826@gmail.com", email_verified: false };
const REAL_ADMIN = { uid: "admin_uid", email: "rajthakare0826@gmail.com", email_verified: true };

export async function runSecurityRulesTests() {
  testEnv = await initializeTestEnvironment({
    projectId: "gen-lang-client-0036166494",
    firestore: {
      rules: readFileSync("firestore.rules", "utf8"),
    },
  });

  const dbUserA = testEnv.authenticatedContext(VALID_USER_A.uid, VALID_USER_A).firestore();
  const dbUnverified = testEnv.authenticatedContext(UNVERIFIED_USER.uid, UNVERIFIED_USER).firestore();
  const dbSpoofAdmin = testEnv.authenticatedContext(SPOOFED_ADMIN.uid, SPOOFED_ADMIN).firestore();
  const dbAdmin = testEnv.authenticatedContext(REAL_ADMIN.uid, REAL_ADMIN).firestore();
  const dbAnon = testEnv.unauthenticatedContext().firestore();

  // Seed parent user doc cleanly
  await assertSucceeds(
    setDoc(doc(dbUserA, "users", VALID_USER_A.uid), {
      uid: VALID_USER_A.uid,
      email: VALID_USER_A.email,
      displayName: "User A",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 1. Cross-User Chat Injection -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(dbUserA, "users", "user_b", "chats", "c1"), {
      userId: VALID_USER_A.uid,
      role: "user",
      content: "Hello",
      timestamp: Date.now(),
      botRole: "career_coach",
    })
  );

  // 2. Owner UID Spoofing -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(dbUserA, "users", VALID_USER_A.uid, "chats", "c1"), {
      userId: "user_b",
      role: "user",
      content: "Hello",
      timestamp: Date.now(),
      botRole: "career_coach",
    })
  );

  // 3. Unverified Email Write -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(dbUnverified, "users", UNVERIFIED_USER.uid), {
      uid: UNVERIFIED_USER.uid,
      email: UNVERIFIED_USER.email,
      displayName: "Unverified",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 4. Shadow Field Injection (isAdmin: true) -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(dbUserA, "users", VALID_USER_A.uid), {
      uid: VALID_USER_A.uid,
      email: VALID_USER_A.email,
      displayName: "User A",
      isAdmin: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 5. Poisoned Document ID -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(dbUserA, "users", VALID_USER_A.uid, "chats", "bad$id!"), {
      userId: VALID_USER_A.uid,
      role: "user",
      content: "Hello",
      timestamp: Date.now(),
      botRole: "career_coach",
    })
  );

  // 6. Oversized String Exhaustion -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(dbUserA, "users", VALID_USER_A.uid, "chats", "c_huge"), {
      userId: VALID_USER_A.uid,
      role: "user",
      content: "x".repeat(33000),
      timestamp: Date.now(),
      botRole: "career_coach",
    })
  );

  // 7. Unbounded Array Injection -> PERMISSION_DENIED
  await assertFails(
    setDoc(doc(dbUserA, "users", VALID_USER_A.uid, "resume_analyses", "r1"), {
      userId: VALID_USER_A.uid,
      timestamp: Date.now(),
      targetRole: "Engineer",
      atsScore: 90,
      summary: "Good",
      strengths: Array.from({ length: 60 }, (_, i) => `s${i}`),
    })
  );

  // 8. PII Blanket Read on Contacts -> PERMISSION_DENIED
  await assertFails(getDocs(collection(dbUserA, "contacts")));

  // 9. Spoofed Admin Email Without Verification -> PERMISSION_DENIED
  await assertFails(getDocs(collection(dbSpoofAdmin, "activities")));

  // 10. Contact Status Forgery on Create -> PERMISSION_DENIED
  await assertFails(
    addDoc(collection(dbAnon, "contacts"), {
      fullName: "Attacker",
      email: "attacker@example.com",
      subject: "Hi",
      message: "Bypass",
      createdAt: serverTimestamp(),
      status: "Resolved",
    })
  );

  // 11. OAuth Secret Exfiltration -> PERMISSION_DENIED
  await assertFails(getDoc(doc(dbUserA, "microsoft_integration", "config")));

  // 12. Valid Owner Query & Admin Read -> SUCCEEDS
  await assertSucceeds(
    setDoc(doc(dbUserA, "users", VALID_USER_A.uid, "chats", "c_valid"), {
      userId: VALID_USER_A.uid,
      role: "user",
      content: "Hello coach",
      timestamp: Date.now(),
      botRole: "career_coach",
    })
  );
  await assertSucceeds(
    getDocs(query(collection(dbUserA, "users", VALID_USER_A.uid, "chats"), where("userId", "==", VALID_USER_A.uid)))
  );
  await assertSucceeds(getDocs(collection(dbAdmin, "contacts")));

  await testEnv.cleanup();
}
