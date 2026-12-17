import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// 🔴 YAHAN APNA FIREBASE CONFIG PASTE KARO (Bilkul same jo login.html mein hai)
const firebaseConfig = {
  apiKey: "AIzaSyAHOSBK38gTUC10HXv2pvDPRTOGrKP9shc",
  authDomain: "rrb-ntpc-tracker.firebaseapp.com",
  projectId: "rrb-ntpc-tracker",
  storageBucket: "rrb-ntpc-tracker.firebasestorage.app",
  messagingSenderId: "487202422269",
  appId: "1:487202422269:web:af09fac7a334d156fc2d94"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Har page par automatic login check
onAuthStateChanged(auth, (user) => {
  if (!user) {
    console.log("❌ User login nahi hai, login.html par bhej rahe hain");
    window.location.href = 'login.html';
  } else {
    console.log("✅ User Logged In:", user.email, "UID:", user.uid);
    window.dispatchEvent(new CustomEvent('user-ready', { detail: user }));
  }
});

// 🔥 Data Save to Firestore
export async function saveUserData(data) {
  const user = auth.currentUser;
  if (!user) {
    console.error("❌ saveUserData: User login nahi hai (auth.currentUser null)");
    return;
  }
  try {
    await setDoc(doc(db, "users", user.uid), data, { merge: true });
    console.log("✅ Cloud sync success! Data Firestore mein save ho gaya.");
  } catch (e) {
    console.error("❌ Cloud sync FAILED:", e.code, e.message);
  }
}

// 🔥 Data Load from Firestore (ek baar)
export async function loadUserData() {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    return snap.exists() ? snap.data() : {};
  } catch (e) {
    console.error("❌ Load data failed:", e.message);
    return null;
  }
}

// 🔥 Real-time Sync (dusre device par turant update)
export function listenUserData(callback) {
  const user = auth.currentUser;
  if (!user) return;
  onSnapshot(doc(db, "users", user.uid), (snap) => {
    if (snap.exists()) callback(snap.data());
  }, (error) => {
    console.error("❌ Listener error:", error.message);
  });
}

// Logout
export function logout() {
  signOut(auth).then(() => {
    window.location.href = 'login.html';
  });
}