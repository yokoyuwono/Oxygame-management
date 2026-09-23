import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  projectId: "gen-lang-client-0636193422",
  appId: "1:220321823448:web:7f36eb761b056e332875ad",
  apiKey: "AIzaSyBwpsLA5DFtpb7_l5Gz-u7qDPrmCM_qL5o",
  authDomain: "gen-lang-client-0636193422.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-7f2fa323-5ea6-49e6-83be-ce6b42fe4131",
  storageBucket: "gen-lang-client-0636193422.firebasestorage.app",
  messagingSenderId: "220321823448",
  measurementId: "",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, "ai-studio-7f2fa323-5ea6-49e6-83be-ce6b42fe4131");

// Secondary app for creating users without logging out current user
export const secondaryApp = initializeApp(firebaseConfig, "Secondary");
export const secondaryAuth = getAuth(secondaryApp);

