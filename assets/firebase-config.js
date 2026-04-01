export const firebaseConfig = {
  apiKey: "AIzaSyBl1mj8igIL0Ts06f_JTVGCw8cR3CuesDI",
  authDomain: "billing-ph-f827c.firebaseapp.com",
  projectId: "billing-ph-f827c",
  storageBucket: "billing-ph-f827c.firebasestorage.app",
  messagingSenderId: "530656449918",
  appId: "1:530656449918:web:b1b3bde329b59f06990f2f",
  measurementId: "G-LTK4HHD0S4",
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every(
  (value) => typeof value === "string" && value.trim()
);
