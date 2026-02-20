/*
 * Twidder - Lab 01 (TDDD97/732A56)
 * client.js
 *
 * This file is intentionally organized by the lab steps.
 * Each section starts with a "Step X" banner comment (Style A).
 *
 * NOTE: This implementation keeps the current approach of inline HTML handlers
 * (e.g., onsubmit="return validateSignIn(event)") as requested.
 */

/* =========================================================
 * Step 2: View rendering (display Welcome vs Profile)
 * ========================================================= */
function displayView(viewId) {
    const viewScript = document.getElementById(viewId);
    const container = document.getElementById("view-container");

    if (!viewScript) throw new Error(`View not found: ${viewId}`);
    if (!container) throw new Error('Missing <div id="view-container"> in <body>.');

    // Insert the selected view's HTML into the single-page container.
    container.innerHTML = viewScript.innerHTML;
}

/* =========================================================
 * Step 5: Token storage (HTML5 Web Storage)
 * ========================================================= */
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

/* =========================================================
 * Step 3: Client-side validation helpers
 * ========================================================= */
const MIN_PASSWORD_LENGTH = 4; // X = 4 (as requested)

function setFeedback(feedbackId, message) {
    const el = document.getElementById(feedbackId);
    if (el) el.textContent = message || "";
}

function clearFieldErrors(form) {
    if (!form) return;
    form.querySelectorAll(".field-error").forEach((n) => n.classList.remove("field-error"));
}

function markFieldError(field) {
    if (field) field.classList.add("field-error");
}

/* =========================================================
 * Shared helpers (used across steps)
 * ========================================================= */
function requireTokenOrRedirect() {
    const token = getStoredToken();
    if (!token) {
        // No session: go back to Welcome
        displayView("welcomeview");
        return null;
    }
    return token;
}

function handleAuthFailure(message, feedbackId) {
    // Reasonable fix: if the token became invalid, reset to Welcome.
    if (message) setFeedback(feedbackId, message);
    clearStoredToken();
    displayView("welcomeview");
}

/**
 * Safe wall renderer (prevents executing user-provided HTML/JS).
 * Used by both Step 8 (Home wall) and Step 9 (Browse wall).
 */
function renderWall(containerId, messages) {
    const wall = document.getElementById(containerId);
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

/* =========================================================
 * Step 5: Decide which view to show (Welcome vs Profile)
 * ========================================================= */
function decideView() {
    const token = getStoredToken();

    if (!token) {
        displayView("welcomeview");
        return;
    }

    // Profile view
    displayView("profileview");
    setupProfileTabs();

    // Step 8: Initialize Home tab content
    loadHome();

    // Reasonable fix: verify token once to avoid staying in a broken state
    const check = serverstub.getUserDataByToken(token);
    if (!check.success) {
        handleAuthFailure(check.message);
    }
}

/* =========================================================
 * Step 4: Sign-up mechanism (serverstub.signUp)
 * Also: auto-login + redirect to Profile (as requested)
 * ========================================================= */
function performSignUpAndAutoLogin() {
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;

    const dataObject = {
        email,
        password,
        firstname: document.getElementById("signup-firstname").value.trim(),
        familyname: document.getElementById("signup-familyname").value.trim(),
        gender: document.getElementById("signup-gender").value,
        city: document.getElementById("signup-city").value.trim(),
        country: document.getElementById("signup-country").value.trim(),
    };

    const signUpRes = serverstub.signUp(dataObject);
    if (!signUpRes.success) {
        setFeedback("signup-feedback", signUpRes.message);
        markFieldError(document.getElementById("signup-email"));
        return false;
    }

    // Step 4 allows direct redirect + login after successful signup.
    const signInRes = serverstub.signIn(email, password);
    if (!signInRes.success) {
        // Rare case: signup succeeded but signin failed (still handle gracefully)
        setFeedback("signup-feedback", signInRes.message);
        return false;
    }

    storeToken(signInRes.data);

    // Clear form state before switching view.
    const form = document.getElementById("signup-box");
    if (form) form.reset();
    setFeedback("signup-feedback", "");

    decideView();
    return true;
}

/* =========================================================
 * Step 3 + Step 5: Sign-in mechanism (serverstub.signIn)
 * ========================================================= */
function validateSignIn(event) {
    event.preventDefault();

    const form = document.getElementById("login-box");
    if (!form) return false;

    setFeedback("signin-feedback", "");
    clearFieldErrors(form);

    // Built-in HTML5 checks (type=email, required, etc.)
    if (!form.checkValidity()) {
        form.reportValidity();
        return false;
    }

    const email = document.getElementById("signin-email").value.trim();
    const pwEl = document.getElementById("signin-password");

    if (pwEl.value.length < MIN_PASSWORD_LENGTH) {
        markFieldError(pwEl);
        setFeedback("signin-feedback", `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        return false;
    }

    const res = serverstub.signIn(email, pwEl.value);

    if (!res.success) {
        clearStoredToken();
        setFeedback("signin-feedback", res.message);
        markFieldError(document.getElementById("signin-email"));
        markFieldError(pwEl);
        return false;
    }

    storeToken(res.data);

    // As described in the lab, call the decision logic manually after storing the token.
    decideView();

    form.reset();
    return false;
}

/* =========================================================
 * Step 3 + Step 4: Sign-up validation (password match + length)
 * ========================================================= */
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

    performSignUpAndAutoLogin();
    return false;
}

/* =========================================================
 * Step 6: Tabs (Home / Browse / Account)
 * ========================================================= */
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

    // Account: Sign out button wiring
    const signOutBtn = document.getElementById("profile-signout-btn");
    if (signOutBtn) signOutBtn.onclick = performSignOut;

    // Home: Refresh wall button wiring
    const homeRefreshBtn = document.getElementById("home-refresh-btn");
    if (homeRefreshBtn) homeRefreshBtn.onclick = refreshHomeWall;

    // Tabs switching
    const tabs = tabsContainer.querySelectorAll(".tab");
    tabs.forEach((btn) => {
        btn.onclick = () => showProfileTab(btn.dataset.tab);
    });

    // Home selected by default
    showProfileTab("home");
}

/* =========================================================
 * Step 8: Home tab (personal info + wall + post + refresh)
 * ========================================================= */
function loadHome() {
    const token = requireTokenOrRedirect();
    if (!token) return;

    const userRes = serverstub.getUserDataByToken(token);
    if (!userRes.success) {
        handleAuthFailure(userRes.message, "home-feedback");
        return;
    }

    const u = userRes.data;

    // Personal information (excluding password)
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

    refreshHomeWall();
}

function refreshHomeWall() {
    const token = requireTokenOrRedirect();
    if (!token) return;

    const res = serverstub.getUserMessagesByToken(token);
    if (!res.success) {
        setFeedback("home-feedback", res.message);
        return;
    }

    setFeedback("home-feedback", "");
    renderWall("home-wall", res.data);
}

function validatePostMessage(event) {
    event.preventDefault();

    const token = requireTokenOrRedirect();
    if (!token) return false;

    setFeedback("postmessage-feedback", "");

    const textarea = document.getElementById("postmessage-content");
    const content = (textarea?.value || "").trim();

    // Lab NOTE: empty messages shall not be allowed.
    if (!content) {
        setFeedback("postmessage-feedback", "Message cannot be empty.");
        return false;
    }

    // Post to your own wall: toEmail = null
    const res = serverstub.postMessage(token, content, null);
    if (!res.success) {
        setFeedback("postmessage-feedback", res.message);
        return false;
    }

    setFeedback("postmessage-feedback", res.message);
    if (textarea) textarea.value = "";
    refreshHomeWall();

    return false;
}

/* =========================================================
 * Step 9: Browse tab (search other user, view/post/refresh their wall)
 * ========================================================= */
let browseTargetEmail = null; // preserved while user stays in the SPA

function searchUser() {
    const token = requireTokenOrRedirect();
    if (!token) return;

    setFeedback("browse-feedback", "");

    const emailInput = document.getElementById("browse-email");
    const email = (emailInput?.value || "").trim();

    if (!email) {
        setFeedback("browse-feedback", "Please enter an email address.");
        return;
    }

    const res = serverstub.getUserDataByEmail(token, email);
    const resultContainer = document.getElementById("browse-result-container");

    if (!res.success) {
        browseTargetEmail = null;
        if (resultContainer) resultContainer.style.display = "none";
        setFeedback("browse-feedback", res.message);
        return;
    }

    browseTargetEmail = email;

    // Show user data
    const u = res.data;
    const nameEl = document.getElementById("browse-name");
    const cityEl = document.getElementById("browse-city");
    const countryEl = document.getElementById("browse-country");
    const genderEl = document.getElementById("browse-gender");
    const emailEl = document.getElementById("browse-email-display");

    if (nameEl) nameEl.textContent = `${u.firstname || ""} ${u.familyname || ""}`.trim();
    if (cityEl) cityEl.textContent = u.city || "";
    if (countryEl) countryEl.textContent = u.country || "";
    if (genderEl) genderEl.textContent = u.gender || "";
    if (emailEl) emailEl.textContent = u.email || "";

    if (resultContainer) resultContainer.style.display = "block";

    // Wire browse buttons to the selected user
    const postBtn = document.getElementById("browse-post-btn");
    const refreshBtn = document.getElementById("browse-refresh-btn");

    if (postBtn) postBtn.onclick = () => performBrowsePost();
    if (refreshBtn) refreshBtn.onclick = () => refreshBrowseWall();

    // Initial wall load
    refreshBrowseWall();
}

function performBrowsePost() {
    const token = requireTokenOrRedirect();
    if (!token) return;

    if (!browseTargetEmail) {
        setFeedback("browse-feedback", "Search for a user first.");
        return;
    }

    const textarea = document.getElementById("browse-post-content");
    const content = (textarea?.value || "").trim();

    if (!content) {
        setFeedback("browse-feedback", "Message cannot be empty.");
        return;
    }

    const res = serverstub.postMessage(token, content, browseTargetEmail);
    if (!res.success) {
        setFeedback("browse-feedback", res.message);
        return;
    }

    setFeedback("browse-feedback", "");
    if (textarea) textarea.value = "";
    refreshBrowseWall();
}

function refreshBrowseWall() {
    const token = requireTokenOrRedirect();
    if (!token) return;

    if (!browseTargetEmail) return;

    const res = serverstub.getUserMessagesByEmail(token, browseTargetEmail);
    if (!res.success) {
        setFeedback("browse-feedback", res.message);
        return;
    }

    setFeedback("browse-feedback", "");
    renderWall("browse-wall", res.data);
}

/* =========================================================
 * Step 7: Account tab (change password + sign out)
 * ========================================================= */
function performSignOut() {
    const token = getStoredToken();
    if (token) {
        serverstub.signOut(token);
    }
    clearStoredToken();
    decideView();
}

function validateChangePassword(event) {
    event.preventDefault();

    const feedbackId = "changepassword-feedback";
    setFeedback(feedbackId, "");

    const oldPw = document.getElementById("old-password")?.value || "";
    const newPw1 = document.getElementById("new-password")?.value || "";
    const newPw2 = document.getElementById("new-password-repeat")?.value || "";

    if (newPw1 !== newPw2) {
        setFeedback(feedbackId, "New passwords do not match.");
        return false;
    }

    if (newPw1.length < MIN_PASSWORD_LENGTH) {
        setFeedback(feedbackId, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        return false;
    }

    const token = requireTokenOrRedirect();
    if (!token) return false;

    const res = serverstub.changePassword(token, oldPw, newPw1);
    setFeedback(feedbackId, res.message);

    if (res.success) {
        document.getElementById("changepassword-box")?.reset();
    }

    return false;
}

/* =========================================================
 * On load: run Step 5 decision logic
 * ========================================================= */
window.onload = function () {
    decideView();
};