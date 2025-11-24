import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// TODO: replace with your own config from Firebase console
const firebaseConfig = {
    apiKey: "AIzaSyCkk-QwN7Roi3zYDudLdVcDagwD-6yTKgg",
    authDomain: "study-arena-f4af3.firebaseapp.com",
    projectId: "study-arena-f4af3",
    storageBucket: "study-arena-f4af3.firebasestorage.app",
    messagingSenderId: "505783216102",
    appId: "1:505783216102:web:bf1936288e7d0113da5827",
    measurementId: "G-02228ZKPM9"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
