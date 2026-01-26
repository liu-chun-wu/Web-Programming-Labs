/******************************
 * Step 2: View rendering
 ******************************/
function displayView(viewId) {
    const viewScript = document.getElementById(viewId);
    const container = document.getElementById("view-container");

    if (!viewScript) throw new Error(`View not found: ${viewId}`);
    if (!container) throw new Error(`Missing #view-container in <body>.`);

    container.innerHTML = viewScript.innerHTML;
}

/******************************
 * Step 3: Validation helpers
 ******************************/
const MIN_PASSWORD_LENGTH = 10; // keep your current value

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

/******************************
 * Step 5: Token storage (HTML5 web storage)
 ******************************/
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

/******************************
 * Step 4: Sign up (serverstub.signUp)
 ******************************/
function performSignUp() {
    const dataObject = {
        email: document.getElementById("signup-email").value.trim(),
        password: document.getElementById("signup-password").value,
        firstname: document.getElementById("signup-firstname").value.trim(),
        familyname: document.getElementById("signup-familyname").value.trim(),
        gender: document.getElementById("signup-gender").value,
        city: document.getElementById("signup-city").value.trim(),
        country: document.getElementById("signup-country").value.trim(),
    };

    const result = serverstub.signUp(dataObject);

    if (!result.success) {
        setFeedback("signup-feedback", result.message);
        markFieldError(document.getElementById("signup-email"));
        return false;
    }

    setFeedback("signup-feedback", result.message + " You can now sign in.");
    document.getElementById("signup-box").reset();
    return true;
}

/******************************
 * Step 5: Profile rendering (using token)
 ******************************/
function renderProfileFromToken(token) {
    const result = serverstub.getUserDataByToken(token);

    const feedback = document.getElementById("profile-feedback");
    const jsonBox = document.getElementById("profile-json");

    if (!result.success) {
        if (feedback) feedback.textContent = result.message;
        if (jsonBox) jsonBox.textContent = "{}";
        return { ok: false, message: result.message };
    }

    if (feedback) feedback.textContent = "";
    if (jsonBox) jsonBox.textContent = JSON.stringify(result.data, null, 2);

    return { ok: true };
}

/******************************
 * Step 2:  Displaying a welcomeview or profileview + step 5 token check
 ******************************/
function decideView() {
    const token = getStoredToken();

    if (!token) {
        displayView("welcomeview");
        return;
    }

    displayView("profileview");

    // Only check token once (your previous version checked twice)
    const rendered = renderProfileFromToken(token);
    if (!rendered.ok) {
        clearStoredToken();
        displayView("welcomeview");
    }
}

/******************************
 * Step 3: Form validation handlers
 * - Sign in validation + Step 5 sign-in
 * - Sign up validation + Step 4 sign-up
 ******************************/
function validateSignIn(event) {
    event.preventDefault();

    const form = document.getElementById("login-box");
    if (!form) return false;

    setFeedback("signin-feedback", "");
    clearFieldErrors(form);

    if (!form.checkValidity()) {
        form.reportValidity();
        return false;
    }

    const email = document.getElementById("signin-email").value.trim();
    const pw = document.getElementById("signin-password");

    if (pw.value.length < MIN_PASSWORD_LENGTH) {
        markFieldError(pw);
        setFeedback("signin-feedback", `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        return false;
    }

    // Step 5: sign-in with serverstub
    const result = serverstub.signIn(email, pw.value);

    if (!result.success) {
        clearStoredToken();
        setFeedback("signin-feedback", result.message);
        markFieldError(document.getElementById("signin-email"));
        markFieldError(pw);
        return false;
    }

    storeToken(result.data);
    decideView();
    form.reset();
    return false;
}

function validateSignUp(event) {
    event.preventDefault();

    const form = document.getElementById("signup-box");
    if (!form) return false;

    setFeedback("signup-feedback", "");
    clearFieldErrors(form);

    if (!form.checkValidity()) {
        form.reportValidity();
        return false;
    }

    const pw1 = document.getElementById("signup-password");
    const pw2 = document.getElementById("signup-password-repeat");

    if (pw1.value !== pw2.value) {
        markFieldError(pw1);
        markFieldError(pw2);
        setFeedback("signup-feedback", "Passwords do not match.");
        return false;
    }

    if (pw1.value.length < MIN_PASSWORD_LENGTH) {
        markFieldError(pw1);
        markFieldError(pw2);
        setFeedback("signup-feedback", `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        return false;
    }

    performSignUp();
    return false;
}

/******************************
 * Step 5: On load decide view
 ******************************/
window.onload = function () {
    decideView();
};
