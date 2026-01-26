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
const MIN_PASSWORD_LENGTH = 10;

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
 * Step 5: Token storage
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
 * Step 4: Sign up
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
 * Step 6: Tabs
 ******************************/
function showProfileTab(tabName) {
    const tabs = document.querySelectorAll("#profile-tabs .tab");
    tabs.forEach((btn) => {
        const active = btn.dataset.tab === tabName;
        btn.classList.toggle("tab--active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    const panels = document.querySelectorAll("#profile-panels .tab-panel");
    panels.forEach((panel) => {
        const active = panel.dataset.panel === tabName;
        panel.classList.toggle("tab-panel--active", active);
    });
}

function setupProfileTabs() {
    const tabsContainer = document.getElementById("profile-tabs");
    if (!tabsContainer) return;

    const signOutBtn = document.getElementById("profile-signout-btn");
    if (signOutBtn) signOutBtn.onclick = performSignOut;

    const refreshBtn = document.getElementById("home-refresh-btn");
    if (refreshBtn) refreshBtn.onclick = refreshHomeWall;

    const tabs = tabsContainer.querySelectorAll(".tab");
    tabs.forEach((btn) => {
        btn.onclick = () => showProfileTab(btn.dataset.tab);
    });

    showProfileTab("home");
}

/******************************
 * Step 8: Home (personal info + wall + post + refresh)
 ******************************/
function loadHome() {
    const token = getStoredToken();
    if (!token) return;

    // 1) Load personal data
    const userRes = serverstub.getUserDataByToken(token);
    if (!userRes.success) {
        setFeedback("home-feedback", userRes.message);
        clearStoredToken();
        displayView("welcomeview");
        return;
    }

    const u = userRes.data;
    const emailEl = document.getElementById("home-email");
    const nameEl = document.getElementById("home-name");
    const genderEl = document.getElementById("home-gender");
    const cityEl = document.getElementById("home-city");
    const countryEl = document.getElementById("home-country");

    if (emailEl) emailEl.textContent = u.email || "";
    if (nameEl) nameEl.textContent = `${u.firstname || ""} ${u.familyname || ""}`.trim();
    if (genderEl) genderEl.textContent = u.gender || "";
    if (cityEl) cityEl.textContent = u.city || "";
    if (countryEl) countryEl.textContent = u.country || "";

    // 2) Load wall
    refreshHomeWall();
}

function renderWall(messages) {
    const wall = document.getElementById("home-wall");
    if (!wall) return;

    wall.innerHTML = "";

    if (!messages || messages.length === 0) {
        wall.textContent = "No messages yet.";
        return;
    }

    messages.forEach((m) => {
        const item = document.createElement("div");
        item.className = "wall-message";

        const header = document.createElement("div");
        header.className = "wall-header";
        header.textContent = `From: ${m.writer}`;

        const content = document.createElement("div");
        content.className = "wall-content";
        content.textContent = m.content;

        item.appendChild(header);
        item.appendChild(content);
        wall.appendChild(item);
    });
}

function refreshHomeWall() {
    const token = getStoredToken();
    if (!token) return;

    const res = serverstub.getUserMessagesByToken(token);
    if (!res.success) {
        setFeedback("home-feedback", res.message);
        return;
    }

    setFeedback("home-feedback", "");
    renderWall(res.data);
}

function validatePostMessage(event) {
    event.preventDefault();

    const token = getStoredToken();
    if (!token) return false;

    setFeedback("postmessage-feedback", "");
    const textarea = document.getElementById("postmessage-content");
    const content = (textarea?.value || "").trim();

    if (!content) {
        setFeedback("postmessage-feedback", "Message cannot be empty.");
        return false;
    }

    // post to your own wall (toEmail omitted / null => self) :contentReference[oaicite:6]{index=6}
    const res = serverstub.postMessage(token, content, null);
    if (!res.success) {
        setFeedback("postmessage-feedback", res.message);
        return false;
    }

    setFeedback("postmessage-feedback", res.message);
    textarea.value = "";
    refreshHomeWall();
    return false;
}

/******************************
 * Step 5: Decide view
 ******************************/
function decideView() {
    const token = getStoredToken();

    if (!token) {
        displayView("welcomeview");
        return;
    }

    displayView("profileview");
    setupProfileTabs();

    // Step 8: initialize Home content (personal info + wall)
    loadHome();

    // Optional: verify token validity once
    const check = serverstub.getUserDataByToken(token);
    if (!check.success) {
        clearStoredToken();
        displayView("welcomeview");
    }
}

/******************************
 * Step 3 + Step 5: Sign in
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

/******************************
 * Step 3 + Step 4: Sign up
 ******************************/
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
 * Step 7: Sign out + Change password (your existing)
 ******************************/
function performSignOut() {
    const token = getStoredToken();
    if (token) {
        // Call stub signOut (recommended by lab docs)
        serverstub.signOut(token);
    }
    clearStoredToken();
    decideView();
}

function validateChangePassword(event) {
    event.preventDefault();

    const feedbackId = "changepassword-feedback";
    const oldPw = document.getElementById("old-password").value;
    const newPw1 = document.getElementById("new-password").value;
    const newPw2 = document.getElementById("new-password-repeat").value;

    if (newPw1 !== newPw2) {
        setFeedback(feedbackId, "New passwords do not match.");
        return false;
    }

    if (newPw1.length < MIN_PASSWORD_LENGTH) {
        setFeedback(feedbackId, "Password is too short.");
        return false;
    }

    const token = getStoredToken();
    const result = serverstub.changePassword(token, oldPw, newPw1);

    setFeedback(feedbackId, result.message);

    if (result.success) {
        document.getElementById("changepassword-box").reset();
    }

    return false;
}

/******************************
 * On load
 ******************************/
window.onload = function () {
    decideView();
};
