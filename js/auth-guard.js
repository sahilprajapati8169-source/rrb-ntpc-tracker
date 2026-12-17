import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// 🔴 YAHAN APNA FIREBASE CONFIG PASTE KARO
const firebaseConfig = {
  apiKey: "YAHAN_PASTE_KARO",
  authDomain: "YAHAN_PASTE_KARO",
  projectId: "YAHAN_PASTE_KARO",
  storageBucket: "YAHAN_PASTE_KARO",
  messagingSenderId: "YAHAN_PASTE_KARO",
  appId: "YAHAN_PASTE_KARO"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// ✅ FIX: Pehle wait karo jab tak Firebase auth state check na kar le
let authChecked = false;

onAuthStateChanged(auth, (user) => {
  authChecked = true;
  
  if (user) {
    // User login hai
    console.log("✅ User Logged In:", user.email, "UID:", user.uid);
    window.dispatchEvent(new CustomEvent('user-ready', { detail: user }));
  } else {
    // User login nahi hai — tabhi redirect karo
    console.log("❌ User login nahi hai, login.html par bhej rahe hain");
    // Agar pehle se login.html par hain to redirect mat karo
    if (!window.location.pathname.includes('login.html')) {
      window.location.href = 'login.html';
    }
  }
});

export async function saveUserData(data) {
  const user = auth.currentUser;
  if (!user) {
    console.error("❌ saveUserData: User login nahi hai");
    return;
  }
  try {
    await setDoc(doc(db, "users", user.uid), data, { merge: true });
    console.log("✅ Cloud sync success!");
  } catch (e) {
    console.error("❌ Cloud sync FAILED:", e.code, e.message);
  }
}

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

export function listenUserData(callback) {
  const user = auth.currentUser;
  if (!user) return;
  onSnapshot(doc(db, "users", user.uid), (snap) => {
    if (snap.exists()) callback(snap.data());
  }, (error) => {
    console.error("❌ Listener error:", error.message);
  });
}

export function logout() {
  signOut(auth).then(() => {
    window.location.href = 'login.html';
  });
}