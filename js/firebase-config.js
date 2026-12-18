import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-database.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js";

export const firebaseConfig = {
  apiKey: "AIzaSyCcyKb3dzcjVffj2e7yhiLkmo8Pt1GRrt0",
  authDomain: "gdes208-assignment3.firebaseapp.com",
  databaseURL: "https://gdes208-assignment3-default-rtdb.firebaseio.com/",
  projectId: "gdes208-assignment3",
  storageBucket: "gdes208-assignment3.firebasestorage.app",
  messagingSenderId: "285341727805",
  appId: "1:285341727805:web:0d3f383ebef6d18e0c7e54"
};

export const isAuthConfigured = ["apiKey", "authDomain", "projectId", "appId"]
  .every((key) => typeof firebaseConfig[key] === "string" && firebaseConfig[key].trim());

export const isDatabaseConfigured =
  typeof firebaseConfig.databaseURL === "string" && firebaseConfig.databaseURL.trim();

export let app = null;
export let auth = null;
export let database = null;
export let storage = null;

if (isAuthConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  if (isDatabaseConfigured) database = getDatabase(app);
  storage = getStorage(app);
}
