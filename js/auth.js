/* ============================
   AUTH.JS — Firebase Login System
   ============================ */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// 🔴 APNA FIREBASE CONFIG YAHAN PASTE KARO
const firebaseConfig = {
  apiKey: "AIzaSyAHOSBK38gTUC10HXv2pvDPRTOGrKP9shc",
  authDomain: "rrb-ntpc-tracker.firebaseapp.com",
  projectId: "rrb-ntpc-tracker",
  storageBucket: "rrb-ntpc-tracker.firebasestorage.app",
  messagingSenderId: "487202422269",
  appId: "1:487202422269:web:af09fac7a334d156fc2d94"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

function showError(msg) {
  const el = document.getElementById('loginError');
  if (!el) return;
  el.textContent = '❌ ' + msg;
  el.classList.add('show');
}

function clearError() {
  const el = document.getElementById('loginError');
  if (!el) return;
  el.textContent = '';
  el.classList.remove('show');
}

function saveUserLocal(firebaseUser, name) {
  const user = {
    name: name || firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'User'),
    email: firebaseUser.email,
    uid: firebaseUser.uid,
    loginDate: new Date().toISOString().split('T')[0],
    loginTime: new Date().toISOString()
  };
  localStorage.setItem('rrb_user', JSON.stringify(user));
}

function initLoginPage() {
  const form = document.getElementById('loginForm');
  const googleBtn = document.getElementById('googleBtn');
  const skipBtn = document.getElementById('skipBtn');

  // Already logged in -> dashboard
  onAuthStateChanged(auth, (user) => {
    if (user) {
      window.location.href = 'dashboard.html';
    }
  });

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearError();

      const name = document.getElementById('nameInput').value.trim();
      const email = document.getElementById('emailInput').value.trim();
      const password = document.getElementById('passwordInput').value;

      if (!email || !password) {
        showError('Email aur password zaroori hai');
        return;
      }
      if (password.length < 6) {
        showError('Password kam se kam 6 characters ka hona chahiye');
        return;
      }

      const btn = document.getElementById('submitBtn');
      btn.disabled = true;
      btn.textContent = 'Please wait...';

      try {
        // Try login first
        const cred = await signInWithEmailAndPassword(auth, email, password);
        saveUserLocal(cred.user, name);
        window.location.href = 'dashboard.html';
      } catch (err) {
        // If user not found -> signup
        if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
          try {
            const cred = await createUserWithEmailAndPassword(auth, email, password);
            saveUserLocal(cred.user, name);
            window.location.href = 'dashboard.html';
          } catch (signupErr) {
            showError(signupErr.message);
          }
        } else {
          showError(err.message);
        }
      } finally {
        btn.disabled = false;
        btn.textContent = 'Login / Sign Up';
      }
    });
  }

  if (googleBtn) {
    googleBtn.addEventListener('click', async () => {
      clearError();
      try {
        const result = await signInWithPopup(auth, googleProvider);
        saveUserLocal(result.user);
        window.location.href = 'dashboard.html';
      } catch (err) {
        showError(err.message);
      }
    });
  }

  if (skipBtn) {
    skipBtn.addEventListener('click', () => {
      const guest = {
        name: 'Guest',
        email: 'guest@local',
        uid: 'guest-' + Date.now(),
        type: 'guest',
        loginDate: new Date().toISOString().split('T')[0],
        loginTime: new Date().toISOString()
      };
      localStorage.setItem('rrb_user', JSON.stringify(guest));
      window.location.href = 'dashboard.html';
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('loginForm')) {
    initLoginPage();
  }
});