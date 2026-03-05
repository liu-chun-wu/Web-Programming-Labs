/* =========================================================
 * Twidder Client (Refactored)
 * - Goal: keep UI logic clean, isolate server calls in `api`
 * - Current backend: serverstub (sync)
 * - Lab3 migration: replace api.* internals with XHR (async)
 * ========================================================= */

/* -----------------------------
 * 0) Constants & Token Storage
 * ----------------------------- */
const TOKEN_STORAGE_KEY = "twidder_token";
const MIN_PASSWORD_LENGTH = 4;

function getStoredToken() {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
}
function storeToken(token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
}
function clearStoredToken() {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
}

let currentUserEmail = null;

/* -----------------------------
 * 1) View Rendering (SPA)
 * ----------------------------- */
function displayView(viewId) {
    const viewScript = document.getElementById(viewId);
    const container = document.getElementById("view-container");
    if (!viewScript) throw new Error(`View not found: ${viewId}`);
    if (!container) throw new Error('Missing <div id="view-container"> in <body>.');
    container.innerHTML = viewScript.innerHTML;
}

/* -----------------------------
 * 2) UI Helpers (feedback, field errors, safe DOM)
 * ----------------------------- */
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

/**
 * Render wall messages safely (no HTML injection).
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
        header.textContent = `From: ${m.from_email}`;

        const content = document.createElement("div");
        content.className = "wall-content";
        content.textContent = m.content;

        item.appendChild(header);
        item.appendChild(content);
        wall.appendChild(item);
    });
}

/* -----------------------------
 * 3) Session Guard
 * ----------------------------- */
function requireTokenOrRedirect(feedbackId) {
    const token = getStoredToken();
    if (!token) {
        if (feedbackId) setFeedback(feedbackId, "You are signed out. Please sign in again.");
        displayView("welcomeview");
        wireWelcomeHandlers();
        return null;
    }
    return token;
}

/* =========================================================
 * 4) API Layer (ONLY place that talks to server)
 *    - NOW: serverstub (sync)
 *    - LAB3: Replace internals with XHR (async)
 * ========================================================= */
// --- Lab3 Step 1.1: XHR helper for JSON APIs ---
function xhrRequestJSON({ method, url, body, token }) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest(); /*interaction with server*/
        xhr.open(method, url, true);

        xhr.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
        if (token) xhr.setRequestHeader("Authorization", token);

        xhr.onload = () => {
            let resp = null;
            try {
                resp = xhr.responseText ? JSON.parse(xhr.responseText) : null;
            } catch (e) {
                reject(new Error("Invalid JSON response from server."));
                return;
            }
            resolve({ resp, xhr });
        };

        xhr.onerror = () => reject(new Error("Network error (XHR)."));

        xhr.send(body ? JSON.stringify(body) : null);
    });
}

api = {
    // ---- AUTH ----
    async signIn(username, password) {
        const { resp, xhr } = await xhrRequestJSON({
            method: "POST",
            url: "/sign_in",
            body: { username, password }, // backend expects "username"
        });

        // IMPORTANT: token is returned via response header "Authorization"
        const token = xhr.getResponseHeader("Authorization");
        return { resp, token };
    },

    async signUp(dataObject) {
        const { resp } = await xhrRequestJSON({
            method: "POST",
            url: "/sign_up",
            body: dataObject,
        });
        return resp;
    },

    async signOut(token) {
        const { resp } = await xhrRequestJSON({
            method: "DELETE",
            url: "/sign_out",
            token,
        });
        return resp;
    },

    // ---- USER DATA ----
    async getUserDataByToken(token) {
        const { resp } = await xhrRequestJSON({
            method: "GET",
            url: "/get_user_data_by_token",
            token,
        });
        return resp;
    },

    async getUserDataByEmail(token, email) {
        const { resp } = await xhrRequestJSON({
            method: "GET",
            url: "/get_user_data_by_email/" + encodeURIComponent(email),
            token,
        });
        return resp;
    },

    // ---- MESSAGES ----
    async getUserMessagesByToken(token) {
        const { resp } = await xhrRequestJSON({
            method: "GET",
            url: "/get_user_messages_by_token",
            token,
        });
        return resp;
    },

    async getUserMessagesByEmail(token, email) {
        const { resp } = await xhrRequestJSON({
            method: "GET",
            url: "/get_user_messages_by_email/" + encodeURIComponent(email),
            token,
        });
        return resp;
    },

    async postMessage(token, message, email) {
        const { resp } = await xhrRequestJSON({
            method: "POST",
            url: "/post_message",
            token,
            body: { message, email },
        });

        return resp;
    },

    // ---- ACCOUNT ----
    async changePassword(token, oldPassword, newPassword) {
        const { resp } = await xhrRequestJSON({
            method: "PUT",
            url: "/change_password",
            token,
            body: { oldPassword, newPassword },
        });
        return resp;
    },
};

/* =========================================================
 * 5) Controller Layer (UI event handlers)
 * ========================================================= */

/* ---------- Welcome (sign in / sign up) ---------- */
async function validateSignIn(event) {
    event.preventDefault();

    const form = document.getElementById("login-box");
    if (!form) return false;

    setFeedback("signin-feedback", "");
    clearFieldErrors(form);

    if (!form.checkValidity()) {
        form.reportValidity();
        return false;
    }

    const emailEl = document.getElementById("signin-email");
    const pwEl = document.getElementById("signin-password");
    const email = (emailEl?.value || "").trim();

    if (pwEl.value.length < MIN_PASSWORD_LENGTH) {
        markFieldError(pwEl);
        setFeedback("signin-feedback", `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        return false;
    }

    try {
        const { resp, token } = await api.signIn(email, pwEl.value);

        if (!resp || !resp.success) {
            clearStoredToken();
            setFeedback("signin-feedback", resp ? resp.message : "Login failed.");
            markFieldError(emailEl);
            markFieldError(pwEl);
            return false;
        }

        if (!token) {
            clearStoredToken();
            setFeedback("signin-feedback", "Login succeeded but no token returned in header.");
            return false;
        }

        storeToken(token);
        setFeedback("signin-feedback", "");
        form.reset();
        decideView();
        return false;
    } catch (err) {
        setFeedback("signin-feedback", "Network/JSON error while signing in.");
        return false;
    }
}

async function validateSignUp(event) {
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

    const dataObject = {
        email: document.getElementById("signup-email").value.trim(),
        password: pw1.value,
        firstname: document.getElementById("signup-firstname").value.trim(),
        familyname: document.getElementById("signup-familyname").value.trim(),
        gender: document.getElementById("signup-gender").value,
        city: document.getElementById("signup-city").value.trim(),
        country: document.getElementById("signup-country").value.trim(),
    };

    try {
        const resp = await api.signUp(dataObject);

        if (!resp || !resp.success) {
            setFeedback("signup-feedback", resp ? resp.message : "Sign up failed.");
            markFieldError(document.getElementById("signup-email"));
            return false;
        }

        document.getElementById("signup-box")?.reset();
        setFeedback("signup-feedback", "Sign up successful. Please sign in.");
        return false;
    } catch (err) {
        setFeedback("signup-feedback", "Network/JSON error while signing up.");
        return false;
    }
}

/* ---------- Profile Tabs ---------- */
function setupProfileTabs() {
    const tabsContainer = document.getElementById("profile-tabs");
    if (!tabsContainer) return;

    document.getElementById("profile-signout-btn")?.addEventListener("click", performSignOut);
    document.getElementById("home-refresh-btn")?.addEventListener("click", refreshHomeWall);

    tabsContainer.querySelectorAll(".tab").forEach((btn) => {
        btn.addEventListener("click", () => showProfileTab(btn.dataset.tab));
    });

    showProfileTab("home");
}

function showProfileTab(tabName) {
    document.querySelectorAll("#profile-tabs .tab").forEach((btn) => {
        const active = btn.dataset.tab === tabName;
        btn.classList.toggle("tab--active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    document.querySelectorAll("#profile-panels .tab-panel").forEach((panel) => {
        const active = panel.dataset.panel === tabName;
        panel.classList.toggle("tab-panel--active", active);
    });
}

/* ---------- Home Tab ---------- */
function handleAuthFailure(message, feedbackId) {
    clearStoredToken();
    if (feedbackId) setFeedback(feedbackId, message || "Session expired. Please sign in again.");
    displayView("welcomeview");
    wireWelcomeHandlers();
}

async function loadHome() {
    const token = requireTokenOrRedirect("home-feedback");
    if (!token) return;

    const userRes = await api.getUserDataByToken(token);
    if (!userRes || !userRes.success) {
        handleAuthFailure(userRes ? userRes.message : "Failed to load user data.", "home-feedback");
        return;
    }

    const u = userRes.data || {};
    document.getElementById("home-email").textContent = u.email || "";
    document.getElementById("home-name").textContent = `${u.firstname || ""} ${u.familyname || ""}`.trim();
    document.getElementById("home-gender").textContent = u.gender || "";
    document.getElementById("home-city").textContent = u.city || "";
    document.getElementById("home-country").textContent = u.country || "";

    currentUserEmail = u.email || null;

    await refreshHomeWall();
}

async function refreshHomeWall() {
    const token = requireTokenOrRedirect("home-feedback");
    if (!token) return;

    const res = await api.getUserMessagesByToken(token);
    if (!res || !res.success) {
        handleAuthFailure(res ? res.message : "Failed to load messages.", "home-feedback");
        return;
    }

    setFeedback("home-feedback", "");
    renderWall("home-wall", res.data);
}

async function validatePostMessage(event) {
    event.preventDefault();

    const token = requireTokenOrRedirect("postmessage-feedback");
    if (!token) return false;

    const textarea = document.getElementById("postmessage-content");
    const content = (textarea?.value || "").trim();

    if (!content) {
        setFeedback("postmessage-feedback", "Message cannot be empty.");
        return false;
    }

    const res = await api.postMessage(token, content, currentUserEmail);
    if (!res || !res.success) {
        setFeedback("postmessage-feedback", res ? res.message : "Failed to post message.");
        return false;
    }

    setFeedback("postmessage-feedback", res.message || "OK");
    if (textarea) textarea.value = "";
    await refreshHomeWall();
    return false;
}

/* ---------- Browse Tab ---------- */
let browseTargetEmail = null;

async function searchUser() {
    const token = requireTokenOrRedirect("browse-feedback");
    if (!token) return;

    const email = (document.getElementById("browse-email")?.value || "").trim();
    if (!email) {
        setFeedback("browse-feedback", "Please enter an email address.");
        return;
    }

    const res = await api.getUserDataByEmail(token, email);
    const resultContainer = document.getElementById("browse-result-container");

    if (!res || !res.success) {
        browseTargetEmail = null;
        if (resultContainer) resultContainer.style.display = "none";
        setFeedback("browse-feedback", res ? res.message : "User lookup failed.");
        return;
    }

    browseTargetEmail = email;

    const u = res.data || {};
    document.getElementById("browse-name").textContent = `${u.firstname || ""} ${u.familyname || ""}`.trim();
    document.getElementById("browse-city").textContent = u.city || "";
    document.getElementById("browse-country").textContent = u.country || "";
    document.getElementById("browse-gender").textContent = u.gender || "";
    document.getElementById("browse-email-display").textContent = u.email || "";

    if (resultContainer) resultContainer.style.display = "block";

    await refreshBrowseWall();
}

async function refreshBrowseWall() {
    const token = requireTokenOrRedirect("browse-feedback");
    if (!token || !browseTargetEmail) return;

    const res = await api.getUserMessagesByEmail(token, browseTargetEmail);
    if (!res || !res.success) {
        setFeedback("browse-feedback", res ? res.message : "Failed to load wall.");
        return;
    }

    setFeedback("browse-feedback", "");
    renderWall("browse-wall", res.data);
}

async function performBrowsePost() {
    const token = requireTokenOrRedirect("browse-feedback");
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

    const res = await api.postMessage(token, content, browseTargetEmail);
    if (!res || !res.success) {
        setFeedback("browse-feedback", res ? res.message : "Failed to post message.");
        return;
    }

    setFeedback("browse-feedback", "");
    if (textarea) textarea.value = "";
    await refreshBrowseWall();
}

/* ---------- Account Tab ---------- */
async function validateChangePassword(event) {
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

    const token = requireTokenOrRedirect(feedbackId);
    if (!token) return false;

    const res = await api.changePassword(token, oldPw, newPw1);
    setFeedback(feedbackId, res ? res.message : "Failed to change password.");

    if (res && res.success) document.getElementById("changepassword-box")?.reset();
    return false;
}

async function performSignOut() {
    const token = getStoredToken();

    // Update UI immediately. Server call is best-effort.
    closeWebSocket();
    clearStoredToken();
    decideView();

    if (!token) return;

    try {
        await api.signOut(token);
    } catch (err) {
        // Ignore server/network errors here; local logout already happened.
    }
}

/* =========================================================
 * 6) Wiring & App Entry
 * ========================================================= */
function wireWelcomeHandlers() {
    const loginForm = document.getElementById("login-box");
    const signupForm = document.getElementById("signup-box");

    if (loginForm) loginForm.onsubmit = validateSignIn;
    if (signupForm) signupForm.onsubmit = validateSignUp;
}

function wireProfileHandlers() {
    setupProfileTabs();

    // Home tab
    const postForm = document.getElementById("postmessage-box");
    if (postForm) postForm.onsubmit = validatePostMessage;

    // Browse tab
    const browseSearchBtn = document.querySelector(
        '.tab-panel[data-panel="browse"] .search-area button[type="button"]'
    );
    if (browseSearchBtn) browseSearchBtn.onclick = searchUser;

    const browsePostBtn = document.getElementById("browse-post-btn");
    if (browsePostBtn) browsePostBtn.onclick = performBrowsePost;

    const browseRefreshBtn = document.getElementById("browse-refresh-btn");
    if (browseRefreshBtn) browseRefreshBtn.onclick = refreshBrowseWall;

    // Account tab
    const changePwForm = document.getElementById("changepassword-box");
    if (changePwForm) changePwForm.onsubmit = validateChangePassword;
}

function decideView() {
    const token = getStoredToken();

    if (!token) {
        displayView("welcomeview");
        wireWelcomeHandlers();
        return;
    }

    displayView("profileview");
    wireProfileHandlers();

    initWebSocket();

    loadHome().catch(err => {
        console.error(err);
        setFeedback("home-feedback", "Failed to load home data.");
    });
}

window.onload = function () {
    decideView();
};


/*Lab 3 :WebSocket - Auto-logout functionality*/
let socket = null;

function initWebSocket() {
    // 2. We check if we have a token. If there's no token, we can't identify ourselves.
    const token = getStoredToken();
    if (!token) {
        return;
    }

    // already connected/connecting → don't open another
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        return;
    }

    // Opening the connection. 
    // "/echo" must match the @sock.route('/echo') we wrote in server.py.
    socket = new WebSocket("ws://" + location.host + "/echo");

    // Once the connection is open, we must identify ourselves
    socket.onopen = function () {
        console.log("WebSocket connection opened.");

        // We retrieve the token again 
        const token = getStoredToken();

        //send the token in JSON 
        const identification = { "token": token };
        socket.send(JSON.stringify(identification));
    };

    socket.onmessage = function (event) {
        if (event.data === "logout") {
            closeWebSocket();
            clearStoredToken();
            displayView("welcomeview");
            wireWelcomeHandlers();
            alert("Logged out: session started elsewhere.");
        }
    };

    socket.onclose = function () {
        console.log("WebSocket connection closed.");
        socket = null; // Reset the variable
    };
}

function closeWebSocket() {
    if (!socket) return;
    try { socket.close(); } catch (e) { }
    socket = null;
}