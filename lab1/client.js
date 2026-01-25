// Displays the HTML from a <script type="text/view" id="..."> into #view-container
function displayView(viewId) {
    const viewScript = document.getElementById(viewId);
    const container = document.getElementById("view-container");

    if (!viewScript) {
        throw new Error(`View not found: ${viewId}`);
    }
    if (!container) {
        throw new Error(`Missing #view-container in <body>.`);
    }

    container.innerHTML = viewScript.innerHTML;
}
// TODO: set X based on your course requirement (Step 3 says "at least X characters")
const MIN_PASSWORD_LENGTH = 10;

// Helper: set message + (optionally) highlight fields
function setFeedback(feedbackId, message) {
    const el = document.getElementById(feedbackId);
    if (el) el.textContent = message || "";
}

const TOKEN_STORAGE_KEY = "twidder_token";

function getStoredToken() {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
}

function storeToken(token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

function clearStoredToken() {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
}

function clearFieldErrors(form) {
    form.querySelectorAll(".field-error").forEach((n) => n.classList.remove("field-error"));
}

function markFieldError(field) {
    if (field) field.classList.add("field-error");
}

function performSignUp() {
    // Collect values from the form
    const dataObject = {
        email: document.getElementById("signup-email").value.trim(),
        password: document.getElementById("signup-password").value,
        firstname: document.getElementById("signup-firstname").value.trim(),
        familyname: document.getElementById("signup-familyname").value.trim(),
        gender: document.getElementById("signup-gender").value,
        city: document.getElementById("signup-city").value.trim(),
        country: document.getElementById("signup-country").value.trim(),
    };

    // Call server-stub signUp (Step 4 requirement)
    const result = serverstub.signUp(dataObject); // returns {success, message, data?} :contentReference[oaicite:3]{index=3}

    if (!result.success) {
        // Show server error like validation errors (Step 4 requirement)
        setFeedback("signup-feedback", result.message);
        markFieldError(document.getElementById("signup-email")); // most common failure: email already exists
        return false;
    }

    // Sign-up succeeded: show message OR redirect/log in.
    // To keep Step 5 separate, we’ll just show the success message.
    setFeedback("signup-feedback", result.message + " You can now sign in.");

    // Optional (nice UX): clear the signup form
    document.getElementById("signup-box").reset();

    return true;
}



/**
 * Validate Sign-in form:
 * - Use HTML5 validation for required + email format
 * - Enforce MIN_PASSWORD_LENGTH
 */
function validateSignIn(event) {
    event.preventDefault();

    const form = document.getElementById("login-box");
    if (!form) return false;

    setFeedback("signin-feedback", "");
    clearFieldErrors(form);

    // 1) HTML5 built-in checks: required + email format
    if (!form.checkValidity()) {
        form.reportValidity(); // shows browser native validation bubble
        return false;
    }

    // 2) Password length rule (Step 3, item 4) :contentReference[oaicite:5]{index=5}
    const pw = document.getElementById("signin-password");
    if (typeof MIN_PASSWORD_LENGTH !== "number") {
        setFeedback("signin-feedback", "Developer: set MIN_PASSWORD_LENGTH (X) in client.js.");
        return false;
    }
    if (pw.value.length < MIN_PASSWORD_LENGTH) {
        markFieldError(pw);
        setFeedback("signin-feedback", `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        return false;
    }

    // // Step 3 ends here: DO NOT call serverstub yet (that’s Step 5)
    // setFeedback("signin-feedback", ""); // valid
    // return false; // prevent actual submit/navigation

    // ✅ Step 5: call serverstub.signIn(email, password)
    const email = document.getElementById("signin-email").value.trim();
    const result = serverstub.signIn(email, pw.value); // returns {success, message, data: token} 

    if (!result.success) {
        // Show server error and ensure no token is stored
        clearStoredToken();
        setFeedback("signin-feedback", result.message); // e.g., "Wrong username or password." :contentReference[oaicite:13]{index=13}
        markFieldError(document.getElementById("signin-email"));
        markFieldError(pw);
        return false;
    }

    // Success: store token client-side (HTML5 web storage requirement)
    storeToken(result.data);

    // The lab says: call the deciding code manually after storing token (no refresh needed)
    decideView();

    // Optional UX: clear sign-in form
    form.reset();

    return false;
}

/**
 * Validate Sign-up form:
 * - Use HTML5 validation for required + email format
 * - Enforce passwords match
 * - Enforce MIN_PASSWORD_LENGTH
 */
function validateSignUp(event) {
    event.preventDefault();

    const form = document.getElementById("signup-box");
    if (!form) return false;

    setFeedback("signup-feedback", "");
    clearFieldErrors(form);

    // 1) HTML5 built-in checks: required + email format
    if (!form.checkValidity()) {
        form.reportValidity();
        return false;
    }

    const pw1 = document.getElementById("signup-password");
    const pw2 = document.getElementById("signup-password-repeat");

    // 2) Password match (Step 3, item 3) :contentReference[oaicite:6]{index=6}
    if (pw1.value !== pw2.value) {
        markFieldError(pw1);
        markFieldError(pw2);
        setFeedback("signup-feedback", "Passwords do not match.");
        return false;
    }

    // 3) Password length (Step 3, item 4) :contentReference[oaicite:7]{index=7}
    if (typeof MIN_PASSWORD_LENGTH !== "number") {
        setFeedback("signup-feedback", "Developer: set MIN_PASSWORD_LENGTH (X) in client.js.");
        return false;
    }
    if (pw1.value.length < MIN_PASSWORD_LENGTH) {
        markFieldError(pw1);
        markFieldError(pw2);
        setFeedback("signup-feedback", `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        return false;
    }

    performSignUp();

    // Step 3 ends here: DO NOT call serverstub.signUp yet (that’s Step 4)
    return false;
}

function renderProfileFromToken(token) {
    const result = serverstub.getUserDataByToken(token); // returns user object in result.data 
    const feedback = document.getElementById("profile-feedback");
    const jsonBox = document.getElementById("profile-json");

    if (!result.success) {
        if (feedback) feedback.textContent = result.message;
        if (jsonBox) jsonBox.textContent = "{}";
        return;
    }

    if (feedback) feedback.textContent = "";
    if (jsonBox) jsonBox.textContent = JSON.stringify(result.data, null, 2);
}



function decideView() {
    const token = getStoredToken();

    if (!token) {
        displayView("welcomeview");
        return;
    }

    // Token exists -> show profile
    displayView("profileview");

    // After profile HTML is injected, we can render data into it
    renderProfileFromToken(token);

    // If token is invalid, renderProfileFromToken will show an error,
    // but we should also ensure the app state is consistent.
    // Optional hardening: verify token and if invalid -> clear token + show welcome.
    const check = serverstub.getUserDataByToken(token);
    if (!check.success) {
        clearStoredToken();
        displayView("welcomeview");
    }
}

// Step 2: no login yet, so always show Welcome on load
window.onload = function () {
    // displayView("welcomeview");
    decideView();
};