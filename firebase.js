
// =====================================
// KUJ STUDENT MANAGEMENT - FIREBASE
// =====================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyDoIEsHgICGf7Tp5uBikF_htf_NXEaIXxw",
    authDomain: "kuj-student-management-system.firebaseapp.com",
    projectId: "kuj-student-management-system",
    storageBucket: "kuj-student-management-system.firebasestorage.app",
    messagingSenderId: "629846549411",
    appId: "1:629846549411:web:7df2729e8b22302c84f016"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Authentication
const auth = getAuth(app);

// Initialize Firestore Database
const db = getFirestore(app);

// Export for use in other files
export { app, auth, db };

console.log("KUJ Student Management Firebase connected");
