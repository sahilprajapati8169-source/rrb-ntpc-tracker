import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// 1. Apna Firebase Config yahan ek baar paste karo
// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAHOSBK38gTUC10HXv2pvDPRTOGrKP9shc",
  authDomain: "rrb-ntpc-tracker.firebaseapp.com",
  projectId: "rrb-ntpc-tracker",
  storageBucket: "rrb-ntpc-tracker.firebasestorage.app",
  messagingSenderId: "487202422269",
  appId: "1:487202422269:web:af09fac7a334d156fc2d94"
};

// Initialize Firebase

// 2. Firebase start karo
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// 3. Har page par automatic login check lagao
onAuthStateChanged(auth, (user) => {
  if (!user) {
    // Agar login nahi hai to login.html par bhej do
    window.location.href = 'login.html';
  } else {
    console.log("Logged in as:", user.email);
    // Jis page par ho, usko bata do ki user ready hai
    window.dispatchEvent(new CustomEvent('user-ready', { detail: user }));
  }
});

// 4. Data save/load ke common functions (taaki baaki files mein kaam aaye)
export async function saveUserData(data) {
  const user = auth.currentUser;
  if (!user) return;
  await setDoc(doc(db, "users", user.uid), data, { merge: true });
}

export async function loadUserData() {
  const user = auth.currentUser;
  if (!user) return null;
  const snap = await getDoc(doc(db, "users", user.uid));
  return snap.exists() ? snap.data() : {};
}

export function listenUserData(callback) {
  const user = auth.currentUser;
  if (!user) return;
  onSnapshot(doc(db, "users", user.uid), (snap) => {
    if (snap.exists()) callback(snap.data());
  });
}