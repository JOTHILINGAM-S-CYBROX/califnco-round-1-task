import { initializeApp } from "firebase/app";
import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
} from "firebase/auth";
import { getFirestore, doc, setDoc, serverTimestamp } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyCGttTfA0eptn0jcvR6Pgh9_Kh9P85p41Q",
    authDomain: "web-app-7be70.firebaseapp.com",
    projectId: "web-app-7be70",
    storageBucket: "web-app-7be70.firebasestorage.app",
    messagingSenderId: "651718241499",
    appId: "1:651718241499:web:cce288cd13044e0853f0fe",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const ADMIN_NAME = process.env.ADMIN_NAME || "Califnco Admin";

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.error("Missing ADMIN_EMAIL or ADMIN_PASSWORD environment variables.");
    process.exit(1);
}

async function seedAdmin() {
    try {
        let userCredential;

        try {
            userCredential = await createUserWithEmailAndPassword(
                auth,
                ADMIN_EMAIL,
                ADMIN_PASSWORD
            );
            console.log("Created new admin user in Firebase Auth.");
        } catch (authError) {
            if (authError.code === "auth/email-already-in-use") {
                userCredential = await signInWithEmailAndPassword(
                    auth,
                    ADMIN_EMAIL,
                    ADMIN_PASSWORD
                );
                console.log("Admin user already exists in Auth; signed in to sync profile.");
            } else {
                throw authError;
            }
        }

        const { uid } = userCredential.user;

        await setDoc(
            doc(db, "users", uid),
            {
                uid,
                name: ADMIN_NAME,
                email: ADMIN_EMAIL,
                role: "admin",
                isApproved: true,
                updatedAt: serverTimestamp(),
            },
            { merge: true }
        );

        console.log(`Admin profile saved to Firestore: users/${uid}`);
        console.log(`Login Email: ${ADMIN_EMAIL}`);
        process.exit(0);
    } catch (error) {
        console.error("Failed to seed admin:", error.message);
        process.exit(1);
    }
}

seedAdmin();