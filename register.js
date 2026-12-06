
import { auth, db } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    deleteUser
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    doc,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const registrationForm = document.getElementById("registrationForm");
const message = document.getElementById("registrationMessage");

registrationForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const fullName = document.getElementById("fullName").value.trim();
    const regNumber = document.getElementById("regNumber").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const faculty = document.getElementById("faculty").value;
    const course = document.getElementById("course").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (password !== confirmPassword) {
        message.textContent = "Passwords do not match.";
        message.style.color = "red";
        return;
    }

    if (password.length < 6) {
        message.textContent = "Password must contain at least 6 characters.";
        message.style.color = "red";
        return;
    }

    if (!regNumber) {
        message.textContent = "Enter your registration number.";
        message.style.color = "red";
        return;
    }

    // Normalize registration number
    const normalizedRegNumber = regNumber.toUpperCase();

    // Create a safe Firestore document ID
    const regNumberKey = encodeURIComponent(normalizedRegNumber);

    const button = registrationForm.querySelector("button");

    let newUser = null;

    try {

        button.disabled = true;
        button.textContent = "Creating Account...";

        // Create Firebase Authentication account
        const userCredential = await createUserWithEmailAndPassword(
            auth,
            email,
            password
        );

        newUser = userCredential.user;

        const studentRef = doc(db, "students", newUser.uid);

        const registrationRef = doc(
            db,
            "registration_numbers",
            regNumberKey
        );

        // Atomically reserve the registration number
        // and create the student profile.
        await runTransaction(db, async (transaction) => {

            const registrationDoc = await transaction.get(registrationRef);

            if (registrationDoc.exists()) {
                throw new Error("REGISTRATION_NUMBER_EXISTS");
            }

            transaction.set(registrationRef, {
                uid: newUser.uid,
                regNumber: normalizedRegNumber,
                createdAt: serverTimestamp()
            });

            transaction.set(studentRef, {
                fullName: fullName,
                regNumber: normalizedRegNumber,
                regNumberKey: regNumberKey,
                email: email,
                phone: phone,
                faculty: faculty,
                course: course,
                createdAt: serverTimestamp()
            });

        });

        message.textContent =
            "Registration successful! Redirecting to your dashboard...";

        message.style.color = "green";

        registrationForm.reset();

        setTimeout(() => {
            window.location.href = "dashboard.html";
        }, 2000);

    } 
    catch (error) {
    console.error("REGISTRATION ERROR:", error);

    showMessage(
        message,
        error.code + ": " + error.message
    );
    }

        // Remove the newly created login account if
        // saving the student profile failed.
        if (newUser) {
            try {
                await deleteUser(newUser);
            } catch (cleanupError) {
                console.error("Account cleanup failed:", cleanupError);
            }
        }

        message.style.color = "red";

        if (error.message === "REGISTRATION_NUMBER_EXISTS") {
            message.textContent =
                "This registration number is already registered.";

        } else if (error.code === "auth/email-already-in-use") {
            message.textContent =
                "This email address is already registered.";

        } else if (error.code === "auth/weak-password") {
            message.textContent =
                "Please choose a stronger password.";

        } else if (error.code === "auth/invalid-email") {
            message.textContent =
                "Please enter a valid email address.";

        } else {
            message.textContent =
                "Registration failed. Please check your connection and try again.";
        }

    } finally {

        button.disabled = false;
        button.textContent = "Create Account";

    }

});
