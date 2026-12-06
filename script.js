
import { auth, db } from "./firebase.js";

import {
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    where,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// ======================================
// GENERAL FUNCTIONS
// ======================================

const $ = (id) => document.getElementById(id);

const formatMoney = (amount) =>
    "UGX " + Number(amount || 0).toLocaleString("en-UG");

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function showMessage(element, message, color = "red") {
    if (!element) return;
    element.textContent = message;
    element.style.color = color;
}

function formatDate(timestamp) {
    if (!timestamp || !timestamp.toDate) return "Not available";
    return timestamp.toDate().toLocaleDateString();
}

async function checkAdmin(uid) {
    const adminRef = doc(db, "admins", uid);
    const adminSnap = await getDoc(adminRef);

    return adminSnap.exists() &&
        adminSnap.data().role === "admin";
}

function goTo(page) {
    window.location.replace(page);
}

// ======================================
// STUDENT AND ADMIN LOGIN
// ======================================

const loginForm = $("loginForm");

if (loginForm) {

    loginForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const email = $("loginEmail").value.trim();
        const password = $("loginPassword").value;
        const message = $("loginMessage");
        const button = loginForm.querySelector("button");

        try {

            button.disabled = true;
            button.textContent = "Logging in...";

            const result = await signInWithEmailAndPassword(
                auth,
                email,
                password
            );

            const user = result.user;

            // Check administrator account first
            if (await checkAdmin(user.uid)) {
                goTo("admin.html");
                return;
            }

            // Otherwise check student account
            const studentRef = doc(db, "students", user.uid);
            const studentSnap = await getDoc(studentRef);

            if (studentSnap.exists()) {
                goTo("dashboard.html");
            } else {
                await signOut(auth);

                showMessage(
                    message,
                    "This account is not registered as a student or administrator."
                );
            }

        } catch (error) {

            console.error(error);

            showMessage(
                message,
                "Login failed. Check your email and password."
            );

        } finally {

            button.disabled = false;
            button.textContent = "Login";

        }

    });

}

// ======================================
// LOGOUT
// ======================================

async function logoutUser() {

    try {
        await signOut(auth);
        goTo("login.html");
    } catch (error) {
        console.error("Logout error:", error);
        alert("Could not log out. Please try again.");
    }

}

if ($("logoutBtn")) {
    $("logoutBtn").addEventListener("click", logoutUser);
}

if ($("adminLogoutBtn")) {
    $("adminLogoutBtn").addEventListener("click", logoutUser);
}

// ======================================
// STUDENT DASHBOARD
// ======================================

async function loadStudentDashboard(user) {

    const studentRef = doc(db, "students", user.uid);
    const studentSnap = await getDoc(studentRef);

    if (!studentSnap.exists()) {
        await signOut(auth);
        goTo("login.html");
        return;
    }

    const student = studentSnap.data();

    if ($("studentName"))
        $("studentName").textContent = student.fullName || "";

    if ($("studentReg"))
        $("studentReg").textContent = student.regNumber || "";

    if ($("studentEmail"))
        $("studentEmail").textContent = student.email || "";

    if ($("studentPhone"))
        $("studentPhone").textContent = student.phone || "";

    if ($("studentFaculty"))
        $("studentFaculty").textContent = student.faculty || "";

    if ($("studentCourse"))
        $("studentCourse").textContent = student.course || "";

}

// ======================================
// ADMIN STUDENT MANAGEMENT
// ======================================

let allStudents = [];

async function loadAdminStudents() {

    const table = $("studentsTable");
    const message = $("adminMessage");

    if (!table) return;

    try {

        const snapshot = await getDocs(
            collection(db, "students")
        );

        allStudents = snapshot.docs.map(item => ({
            uid: item.id,
            ...item.data()
        }));

        if ($("totalStudents")) {
            $("totalStudents").textContent = allStudents.length;
        }

        const today = new Date();

        const todayCount = allStudents.filter(student => {

            if (!student.createdAt?.toDate) return false;

            const date = student.createdAt.toDate();

            return date.getDate() === today.getDate() &&
                date.getMonth() === today.getMonth() &&
                date.getFullYear() === today.getFullYear();

        }).length;

        if ($("todayStudents")) {
            $("todayStudents").textContent = todayCount;
        }

        displayStudents(allStudents);

    } catch (error) {

        console.error(error);

        table.innerHTML =
            '<tr><td colspan="5">Could not load student records.</td></tr>';

        showMessage(message, "Failed to load students.");

    }

}

function displayStudents(students) {

    const table = $("studentsTable");

    if (!table) return;

    if (students.length === 0) {
        table.innerHTML =
            '<tr><td colspan="5">No students found.</td></tr>';
        return;
    }

    table.innerHTML = students.map(student => `
        <tr>
            <td>${escapeHTML(student.fullName)}</td>
            <td>${escapeHTML(student.regNumber)}</td>
            <td>${escapeHTML(student.email)}</td>
            <td>${escapeHTML(student.course)}</td>
            <td>
                <button type="button"
                    class="view-student"
                    data-uid="${escapeHTML(student.uid)}">
                    View
                </button>
            </td>
        </tr>
    `).join("");

}

if ($("studentSearch")) {

    $("studentSearch").addEventListener("input", function() {

        const term = this.value.trim().toLowerCase();

        const filtered = allStudents.filter(student =>

            (student.fullName || "").toLowerCase().includes(term) ||
            (student.regNumber || "").toLowerCase().includes(term)

        );

        displayStudents(filtered);

    });

}

if ($("studentsTable")) {

    $("studentsTable").addEventListener("click", function(event) {

        const button = event.target.closest(".view-student");

        if (!button) return;

        const student = allStudents.find(
            item => item.uid === button.dataset.uid
        );

        if (student) {
            alert(
                "STUDENT DETAILS\n\n" +
                "Name: " + student.fullName + "\n" +
                "Registration: " + student.regNumber + "\n" +
                "Email: " + student.email + "\n" +
                "Phone: " + student.phone + "\n" +
                "Faculty: " + student.faculty + "\n" +
                "Course: " + student.course
            );
        }

    });

}

// ======================================
// STUDENT FEES PAGE
// ======================================

async function loadStudentFees(user) {

    const financeRef = doc(
        db,
        "student_finances",
        user.uid
    );

    const financeSnap = await getDoc(financeRef);

    let finance = {
        totalFees: 0,
        amountPaid: 0,
        balance: 0
    };

    if (financeSnap.exists()) {
        finance = financeSnap.data();
    }

    if ($("totalFees"))
        $("totalFees").textContent = formatMoney(finance.totalFees);

    if ($("amountPaid"))
        $("amountPaid").textContent = formatMoney(finance.amountPaid);

    if ($("balance"))
        $("balance").textContent = formatMoney(finance.balance);

    // Display payment history
    const paymentQuery = query(
        collection(db, "payments"),
        where("studentUid", "==", user.uid)
    );

    const paymentSnapshot = await getDocs(paymentQuery);

    const history = $("paymentHistory");

    if (!history) return;

    if (paymentSnapshot.empty) {
        history.innerHTML =
            '<tr><td colspan="5">No payment records available.</td></tr>';
        return;
    }

    const payments = paymentSnapshot.docs
        .map(item => item.data())
        .sort((a, b) =>
            (b.createdAt?.seconds || 0) -
            (a.createdAt?.seconds || 0)
        );

    history.innerHTML = payments.map(payment => `
        <tr>
            <td>${escapeHTML(formatDate(payment.createdAt))}</td>
            <td>${escapeHTML(payment.transactionReference)}</td>
            <td>${escapeHTML(payment.method)}</td>
            <td>${escapeHTML(formatMoney(payment.amount))}</td>
            <td>${escapeHTML(payment.status)}</td>
        </tr>
    `).join("");

}

// Student cannot submit an unverified payment
if ($("paymentForm")) {

    const paymentButton =
        $("paymentForm").querySelector("button");

    paymentButton.disabled = true;
    paymentButton.textContent = "Online Payment Not Yet Available";

    showMessage(
        $("paymentMessage"),
        "Approved MTN/Airtel payment integration is pending.",
        "orange"
    );

}

// ======================================
// ADMIN: SET TUITION FEES
// ======================================

if ($("setFeesForm")) {

    $("setFeesForm").addEventListener("submit", async function(event) {

        event.preventDefault();

        const regNumber = $("adminRegNumber")
            .value.trim().toUpperCase();

        const totalFees = Number($("adminTotalFees").value);

        const message = $("financeMessage");
        const button = this.querySelector("button");

        if (!Number.isFinite(totalFees) || totalFees <= 0) {
            showMessage(message, "Enter a valid tuition amount.");
            return;
        }

        try {

            button.disabled = true;

            const studentsSnapshot = await getDocs(
                collection(db, "students")
            );

            const studentDoc = studentsSnapshot.docs.find(
                item =>
                    (item.data().regNumber || "").toUpperCase() === regNumber
            );

            if (!studentDoc) {
                showMessage(message, "Student registration number not found.");
                return;
            }

            const uid = studentDoc.id;

            const financeRef = doc(
                db,
                "student_finances",
                uid
            );

            await runTransaction(db, async transaction => {

                const financeSnap = await transaction.get(financeRef);

                const oldPaid = financeSnap.exists()
                    ? Number(financeSnap.data().amountPaid || 0)
                    : 0;

                if (totalFees < oldPaid) {
                    throw new Error("FEES_BELOW_PAID");
                }

                transaction.set(financeRef, {
                    studentUid: uid,
                    regNumber: regNumber,
                    totalFees: totalFees,
                    amountPaid: oldPaid,
                    balance: totalFees - oldPaid,
                    updatedAt: serverTimestamp()
                });

            });

            showMessage(message, "Tuition fees saved successfully.", "green");

            this.reset();

            await loadAdminFinance();

        } catch (error) {

            console.error(error);

            showMessage(
                message,
                error.message === "FEES_BELOW_PAID"
                    ? "Tuition cannot be less than the amount already paid."
                    : "Could not save tuition fees."
            );

        } finally {

            button.disabled = false;

        }

    });

}

// ======================================
// ADMIN: RECORD VERIFIED PAYMENT
// ======================================

if ($("recordPaymentForm")) {

    $("recordPaymentForm").addEventListener("submit", async function(event) {

        event.preventDefault();

        const regNumber = $("paymentRegNumber")
            .value.trim().toUpperCase();

        const amount = Number($("adminPaymentAmount").value);

        const method = $("adminPaymentMethod").value;

        const reference = $("transactionReference")
            .value.trim();

        const message = $("financeMessage");
        const button = this.querySelector("button");

        if (!Number.isFinite(amount) || amount <= 0 || !reference) {
            showMessage(message, "Enter valid payment details.");
            return;
        }

        try {

            button.disabled = true;

            const studentsSnapshot = await getDocs(
                collection(db, "students")
            );

            const studentDoc = studentsSnapshot.docs.find(
                item =>
                    (item.data().regNumber || "").toUpperCase() === regNumber
            );

            if (!studentDoc) {
                showMessage(message, "Student not found.");
                return;
            }

            const uid = studentDoc.id;

            const financeRef = doc(db, "student_finances", uid);

            const paymentId =
                "manual_" + encodeURIComponent(reference.toUpperCase());

            const paymentRef = doc(db, "payments", paymentId);

            await runTransaction(db, async transaction => {

                const financeSnap = await transaction.get(financeRef);
                const paymentSnap = await transaction.get(paymentRef);

                if (!financeSnap.exists()) {
                    throw new Error("NO_FEES");
                }

                if (paymentSnap.exists()) {
                    throw new Error("DUPLICATE_REFERENCE");
                }

                const finance = financeSnap.data();

                const paid = Number(finance.amountPaid || 0);
                const balance = Number(finance.balance || 0);

                if (amount > balance) {
                    throw new Error("EXCEEDS_BALANCE");
                }

                transaction.update(financeRef, {
                    amountPaid: paid + amount,
                    balance: balance - amount,
                    updatedAt: serverTimestamp()
                });

                transaction.set(paymentRef, {
                    studentUid: uid,
                    regNumber: regNumber,
                    amount: amount,
                    method: method,
                    transactionReference: reference,
                    status: "Verified",
                    createdAt: serverTimestamp()
                });

            });

            showMessage(message, "Verified payment recorded successfully.", "green");

            this.reset();

            await loadAdminFinance();

        } catch (error) {

            console.error(error);

            const errors = {
                NO_FEES: "Set tuition fees for this student first.",
                DUPLICATE_REFERENCE: "This transaction reference has already been recorded.",
                EXCEEDS_BALANCE: "Payment exceeds the outstanding balance."
            };

            showMessage(
                message,
                errors[error.message] || "Could not record payment."
            );

        } finally {

            button.disabled = false;

        }

    });

}

// ======================================
// ADMIN FINANCE DASHBOARD
// ======================================

let allFinanceRecords = [];

async function loadAdminFinance() {

    const table = $("financeTable");

    if (!table) return;

    try {

        const [studentsSnapshot, financeSnapshot] = await Promise.all([
            getDocs(collection(db, "students")),
            getDocs(collection(db, "student_finances"))
        ]);

        const financeMap = new Map();

        financeSnapshot.docs.forEach(item => {
            financeMap.set(item.id, item.data());
        });

        allFinanceRecords = studentsSnapshot.docs.map(item => {

            const student = item.data();

            const finance = financeMap.get(item.id) || {
                totalFees: 0,
                amountPaid: 0,
                balance: 0
            };

            return {
                uid: item.id,
                regNumber: student.regNumber || "",
                fullName: student.fullName || "",
                totalFees: Number(finance.totalFees || 0),
                amountPaid: Number(finance.amountPaid || 0),
                balance: Number(finance.balance || 0)
            };

        });

        const totalCharged = allFinanceRecords.reduce(
            (sum, item) => sum + item.totalFees, 0
        );

        const totalReceived = allFinanceRecords.reduce(
            (sum, item) => sum + item.amountPaid, 0
        );

        const totalOutstanding = allFinanceRecords.reduce(
            (sum, item) => sum + item.balance, 0
        );

        if ($("totalCharged"))
            $("totalCharged").textContent = formatMoney(totalCharged);

        if ($("totalReceived"))
            $("totalReceived").textContent = formatMoney(totalReceived);

        if ($("totalOutstanding"))
            $("totalOutstanding").textContent = formatMoney(totalOutstanding);

        displayFinanceRecords(allFinanceRecords);

    } catch (error) {

        console.error(error);

        table.innerHTML =
            '<tr><td colspan="5">Could not load financial records.</td></tr>';

    }

}

function displayFinanceRecords(records) {

    const table = $("financeTable");

    if (!table) return;

    if (records.length === 0) {
        table.innerHTML =
            '<tr><td colspan="5">No student records found.</td></tr>';
        return;
    }

    table.innerHTML = records.map(item => {

        let status = "Not Set";

        if (item.totalFees > 0) {
            status = item.balance <= 0 ? "Fully Paid" :
                item.amountPaid > 0 ? "Partially Paid" : "Unpaid";
        }

        return `
            <tr>
                <td>${escapeHTML(item.regNumber)}</td>
                <td>${escapeHTML(formatMoney(item.totalFees))}</td>
                <td>${escapeHTML(formatMoney(item.amountPaid))}</td>
                <td>${escapeHTML(formatMoney(item.balance))}</td>
                <td>${escapeHTML(status)}</td>
            </tr>
        `;

    }).join("");

}

if ($("financeSearch")) {

    $("financeSearch").addEventListener("input", function() {

        const term = this.value.trim().toLowerCase();

        const filtered = allFinanceRecords.filter(item =>
            item.regNumber.toLowerCase().includes(term)
        );

        displayFinanceRecords(filtered);

    });

}

// ======================================
// AUTHENTICATION AND PAGE PROTECTION
// ======================================

const currentPage = window.location.pathname
    .split("/")
    .pop()
    .toLowerCase();

onAuthStateChanged(auth, async user => {

    // Login page is handled by the login form
    if (currentPage === "login.html" || currentPage === "") {
        return;
    }

    const protectedPages = [
        "dashboard.html",
        "fees.html",
        "admin.html",
        "admin-fees.html"
    ];

    if (!protectedPages.includes(currentPage)) {
        return;
    }

    if (!user) {
        goTo("login.html");
        return;
    }

    try {

        const admin = await checkAdmin(user.uid);

        if (currentPage === "admin.html" ||
            currentPage === "admin-fees.html") {

            if (!admin) {
                goTo("dashboard.html");
                return;
            }

            if (currentPage === "admin.html") {
                await loadAdminStudents();
            }

            if (currentPage === "admin-fees.html") {
                await loadAdminFinance();
            }

            return;
        }

        // Student pages
        if (admin) {
            goTo("admin.html");
            return;
        }

        const studentSnap = await getDoc(
            doc(db, "students", user.uid)
        );

        if (!studentSnap.exists()) {
            await signOut(auth);
            goTo("login.html");
            return;
        }

        if (currentPage === "dashboard.html") {
            await loadStudentDashboard(user);
        }

        if (currentPage === "fees.html") {
            await loadStudentFees(user);
        }

    } catch (error) {

        console.error("Page access error:", error);

        alert("Could not verify your account. Please try again.");

    }

});

console.log("KUJ Student Management System loaded");
