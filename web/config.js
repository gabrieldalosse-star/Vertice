// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyD9aDzcMXRD5jKTB6wwIELjojFUM6TgObQ",
  authDomain: "vertice-50b4e.firebaseapp.com",
  projectId: "vertice-50b4e",
  storageBucket: "vertice-50b4e.firebasestorage.app",
  messagingSenderId: "1093424105933",
  appId: "1:1093424105933:web:f1d90719a0510a89265c84",
  measurementId: "G-WBR1K31HFS"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
