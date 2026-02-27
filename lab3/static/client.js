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
        header.textContent = `From: ${m.writer}`;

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
        const xhr = new XMLHttpRequest();
        xhr.open(method, url, true);

        // We always send/expect JSON (server returns text JSON)
        xhr.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
        if (token) xhr.setRequestHeader("Authorization", token);

        xhr.onload = () => {
            let resp = null;
            try {
                resp = xhr.responseText ? JSON.parse(xhr.responseText) : null;
            } catch (e) {
                reject({ type: "parse", status: xhr.status, raw: xhr.responseText });
                return;
            }
            resolve({ resp, xhr });
        };

        xhr.onerror = () => reject({ type: "network", status: 0, raw: "" });

        xhr.send(body ? JSON.stringify(body) : null);
    });
}
const api = {
    // ---- AUTH ----
    // ---- AUTH (XHR) ----
    signIn(username, password) {
        return xhrRequestJSON({
            method: "POST",
            url: "/sign_in",
            body: { username, password },
        }).then(({ resp, xhr }) => {
            // token comes from response header "Authorization"
            const token = xhr.getResponseHeader("Authorization");
            return { resp, token };
        });
    },

    signUp(dataObject) {
        return xhrRequestJSON({
            method: "POST",
            url: "/sign_up",
            body: dataObject,
        }).then(({ resp }) => resp);
    },

    signOut(token) {
        return xhrRequestJSON({
            method: "DELETE",
            url: "/sign_out",
            token,
        }).then(({ resp }) => resp);
    },

    // ---- USER DATA ----
    getUserDataByToken(token) {
        return serverstub.getUserDataByToken(token); // TODO: XHR in Lab3
    },

    getUserDataByEmail(token, email) {
        return serverstub.getUserDataByEmail(token, email); // TODO: XHR in Lab3
    },

    // ---- MESSAGES ----
    getUserMessagesByToken(token) {
        return serverstub.getUserMessagesByToken(token); // TODO: XHR in Lab3
    },

    getUserMessagesByEmail(token, email) {
        return serverstub.getUserMessagesByEmail(token, email); // TODO: XHR in Lab3
    },

    postMessage(token, message, emailOrNull) {
        return serverstub.postMessage(token, message, emailOrNull); // TODO: XHR in Lab3
    },

    // ---- ACCOUNT ----
    changePassword(token, oldPassword, newPassword) {
        return serverstub.changePassword(token, oldPassword, newPassword); // TODO: XHR in Lab3
    },
};

/* =========================================================
 * 5) Controller Layer (UI event handlers)
 * ========================================================= */

/* ---------- Welcome (sign in / sign up) ---------- */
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
    const pwEl = document.getElementById("signin-password");

    if (pwEl.value.length < MIN_PASSWORD_LENGTH) {
        markFieldError(pwEl);
        setFeedback("signin-feedback", `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        return false;
    }

    api.signIn(email, pwEl.value)
        .then(({ resp, token }) => {
            if (!resp || !resp.success) {
                clearStoredToken();
                setFeedback("signin-feedback", resp ? resp.message : "Login failed.");
                markFieldError(document.getElementById("signin-email"));
                markFieldError(pwEl);
                return;
            }

            if (!token) {
                clearStoredToken();
                setFeedback("signin-feedback", "Login succeeded but no token returned in header.");
                return;
            }

            storeToken(token);
            setFeedback("signin-feedback", "");
            decideView();
            form.reset();
        })
        .catch(() => {
            setFeedback("signin-feedback", "Network/JSON error while signing in.");
        });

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

    return performSignUp();
}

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

    api.signUp(dataObject)
        .then((resp) => {
            if (!resp || !resp.success) {
                setFeedback("signup-feedback", resp ? resp.message : "Sign up failed.");
                markFieldError(document.getElementById("signup-email"));
                return;
            }

            document.getElementById("signup-box")?.reset();
            setFeedback("signup-feedback", "Sign up successful. Please sign in.");
        })
        .catch(() => {
            setFeedback("signup-feedback", "Network/JSON error while signing up.");
        });

    return false;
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
function loadHome() {
    const token = requireTokenOrRedirect("home-feedback");
    if (!token) return;

    const userRes = api.getUserDataByToken(token);
    if (!userRes.success) {
        handleAuthFailure(userRes.message, "home-feedback");
        return;
    }

    const u = userRes.data;
    document.getElementById("home-email").textContent = u.email || "";
    document.getElementById("home-name").textContent = `${u.firstname || ""} ${u.familyname || ""}`.trim();
    document.getElementById("home-gender").textContent = u.gender || "";
    document.getElementById("home-city").textContent = u.city || "";
    document.getElementById("home-country").textContent = u.country || "";

    refreshHomeWall();
}

function refreshHomeWall() {
    const token = requireTokenOrRedirect("home-feedback");
    if (!token) return;

    const res = api.getUserMessagesByToken(token);
    if (!res.success) {
        setFeedback("home-feedback", res.message);
        return;
    }
    setFeedback("home-feedback", "");
    renderWall("home-wall", res.data);
}

function validatePostMessage(event) {
    event.preventDefault();

    const token = requireTokenOrRedirect("postmessage-feedback");
    if (!token) return false;

    const textarea = document.getElementById("postmessage-content");
    const content = (textarea?.value || "").trim();

    if (!content) {
        setFeedback("postmessage-feedback", "Message cannot be empty.");
        return false;
    }

    const res = api.postMessage(token, content, null);
    if (!res.success) {
        setFeedback("postmessage-feedback", res.message);
        return false;
    }

    setFeedback("postmessage-feedback", res.message);
    if (textarea) textarea.value = "";
    refreshHomeWall();
    return false;
}

/* ---------- Browse Tab ---------- */
let browseTargetEmail = null;

function searchUser() {
    const token = requireTokenOrRedirect("browse-feedback");
    if (!token) return;

    const email = (document.getElementById("browse-email")?.value || "").trim();
    if (!email) {
        setFeedback("browse-feedback", "Please enter an email address.");
        return;
    }

    const res = api.getUserDataByEmail(token, email);
    const resultContainer = document.getElementById("browse-result-container");

    if (!res.success) {
        browseTargetEmail = null;
        if (resultContainer) resultContainer.style.display = "none";
        setFeedback("browse-feedback", res.message);
        return;
    }

    browseTargetEmail = email;
    const u = res.data;
    document.getElementById("browse-name").textContent = `${u.firstname || ""} ${u.familyname || ""}`.trim();
    document.getElementById("browse-city").textContent = u.city || "";
    document.getElementById("browse-country").textContent = u.country || "";
    document.getElementById("browse-gender").textContent = u.gender || "";
    document.getElementById("browse-email-display").textContent = u.email || "";

    if (resultContainer) resultContainer.style.display = "block";

    document.getElementById("browse-post-btn").onclick = performBrowsePost;
    document.getElementById("browse-refresh-btn").onclick = refreshBrowseWall;

    refreshBrowseWall();
}

function refreshBrowseWall() {
    const token = requireTokenOrRedirect("browse-feedback");
    if (!token || !browseTargetEmail) return;

    const res = api.getUserMessagesByEmail(token, browseTargetEmail);
    if (!res.success) {
        setFeedback("browse-feedback", res.message);
        return;
    }

    setFeedback("browse-feedback", "");
    renderWall("browse-wall", res.data);
}

function performBrowsePost() {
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

    const res = api.postMessage(token, content, browseTargetEmail);
    if (!res.success) {
        setFeedback("browse-feedback", res.message);
        return;
    }

    setFeedback("browse-feedback", "");
    if (textarea) textarea.value = "";
    refreshBrowseWall();
}

/* ---------- Account Tab ---------- */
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

    const token = requireTokenOrRedirect(feedbackId);
    if (!token) return false;

    const res = api.changePassword(token, oldPw, newPw1);
    setFeedback(feedbackId, res.message);

    if (res.success) document.getElementById("changepassword-box")?.reset();
    return false;
}

function performSignOut() {
    const token = getStoredToken();

    // restore to welcome view immediately for better UX, then do server call (which may fail but it's not critical since we've already cleared the token and updated the UI).
    clearStoredToken();
    decideView();

    if (!token) return;

    api.signOut(token).catch(() => {
        // Sign-out failure is not critical since we've already cleared the token and updated the UI.
    });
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
    // The HTML currently uses inline onclick for the Search button. We bind it here instead
    // so later you can remove inline onclick safely.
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

    // Load initial data (Home tab)
    loadHome();

    // NOTE: In your original code, you did a server check inside decideView().
    // LAB3 (XHR) will make server calls async, so keep decideView() "UI-only"
    // and handle auth errors inside loadHome() / other loaders.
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
            clearStoredToken();
            displayView("welcomeview");
            alert("Logged out: session started elsewhere.");
        }
    };

    socket.onclose = function () {
        console.log("WebSocket connection closed.");
        socket = null; // Reset the variable
    };
} 