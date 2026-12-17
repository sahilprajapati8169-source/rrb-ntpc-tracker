import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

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

onAuthStateChanged(auth, (user) => {
  const isLoginPage = window.location.pathname.includes('login.html') || window.location.pathname === '/' || window.location.pathname.endsWith('/');

  if (user) {
    console.log("✅ User Logged In:", user.email, "UID:", user.uid);
    window.dispatchEvent(new CustomEvent('user-ready', { detail: user }));
  } else {
    const localUser = localStorage.getItem('rrb_user');
    if (localUser && JSON.parse(localUser).type === 'guest') {
      // Guest mode allowed
      return;
    }
    if (!isLoginPage) {
      console.log("❌ No user, redirecting to login");
      window.location.href = 'login.html';
    }
  }
});

export async function saveUserData(data) {
  const user = auth.currentUser;
  if (!user) return;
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
    localStorage.removeItem('rrb_user');
    window.location.href = 'login.html';
  });
}

window.auth = auth;
window.saveUserData = saveUserData;
window.loadUserData = loadUserData;
window.listenUserData = listenUserData;
window.logout = logout;