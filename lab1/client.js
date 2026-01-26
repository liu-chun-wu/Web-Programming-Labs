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

function showProfileTab(tabName) {
    // Mark tab buttons
    const tabs = document.querySelectorAll("#profile-tabs .tab");
    tabs.forEach((btn) => {
        const active = btn.dataset.tab === tabName;
        btn.classList.toggle("tab--active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    // Show/hide panels
    const panels = document.querySelectorAll("#profile-panels .tab-panel");
    panels.forEach((panel) => {
        const active = panel.dataset.panel === tabName;
        panel.classList.toggle("tab-panel--active", active);
    });
}

function setupProfileTabs() {
    const tabsContainer = document.getElementById("profile-tabs");
    if (!tabsContainer) return; // profile view not currently mounted

    const signOutBtn = document.getElementById("profile-signout-btn");
    if (signOutBtn) {
        signOutBtn.onclick = performSignOut; // Conecta el botón con la función de arriba
    }

    // Attach click listeners once (safe even if called multiple times after re-render)
    const tabs = tabsContainer.querySelectorAll(".tab");
    tabs.forEach((btn) => {
        btn.onclick = () => showProfileTab(btn.dataset.tab);
    });

    // Step 6: Home is selected by default
    showProfileTab("home");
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
    setupProfileTabs();          // Step 6
    renderProfileFromToken(token); // Step 5 behavior stays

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
/**Making Sign Out Buttom  */
function performSignOut() {
    clearStoredToken(); // Clears the token
    decideView();       // Without token you go to the main view 
}
/*Function for changing the password */

function validateChangePassword(event) {
    event.preventDefault(); // no reload

    const feedbackId = "changepassword-feedback";
    const oldPw = document.getElementById("old-password").value;
    const newPw1 = document.getElementById("new-password").value;
    const newPw2 = document.getElementById("new-password-repeat").value;

    // 1. New passwords match?
    if (newPw1 !== newPw2) {
        setFeedback(feedbackId, "New passwords do not match.");
        return false;
    }

    // 2.  MIN_PASSWORD_LENGTH
    if (newPw1.length < MIN_PASSWORD_LENGTH) {
        setFeedback(feedbackId, "Password is too short.");
        return false;
    }

    // 3. Call serverstub ( token, old and new password )
    const token = getStoredToken();
    const result = serverstub.changePassword(token, oldPw, newPw1);

    // 4. Mostrar el mensaje que devuelve el servidor de la LiU
    setFeedback(feedbackId, result.message);
    
    // Si tuvo éxito, limpia el formulario
    if (result.success) {
        document.getElementById("changepassword-box").reset();
    }

    return false;
}