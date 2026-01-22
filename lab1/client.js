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

function clearFieldErrors(form) {
    form.querySelectorAll(".field-error").forEach((n) => n.classList.remove("field-error"));
}

function markFieldError(field) {
    if (field) field.classList.add("field-error");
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

    // Step 3 ends here: DO NOT call serverstub yet (that’s Step 5)
    setFeedback("signin-feedback", ""); // valid
    return false; // prevent actual submit/navigation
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

    // Step 3 ends here: DO NOT call serverstub.signUp yet (that’s Step 4)
    setFeedback("signup-feedback", ""); // valid
    return false;
}

// Step 2: no login yet, so always show Welcome on load
window.onload = function () {
    displayView("welcomeview");
};
