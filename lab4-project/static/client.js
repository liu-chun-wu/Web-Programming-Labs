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

        /* --- LAB 4: Drag and Drop Implementation  */
        item.setAttribute("draggable", "true"); // Enable dragging for this element

        item.ondragstart = (event) => {
            // Store the message content to be retrieved on drop
            event.dataTransfer.setData("text/plain", m.content);
            item.style.opacity = "0.5"; // Visual feedback while dragging
        };

        item.ondragend = () => {
            item.style.opacity = "1"; // Reset visibility after drop
        };

        // Standard message rendering logic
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


function attachDropBehavior(textareaId, feedbackId) {
    const dropZone = document.getElementById(textareaId);
    if (!dropZone) return;

    dropZone.ondragover = (event) => {
        event.preventDefault();
        dropZone.style.border = "2px dashed #4A90E2";
        dropZone.style.backgroundColor = "#f0f8ff";
    };

    dropZone.ondragleave = () => {
        dropZone.style.border = "1px solid #ccc";
        dropZone.style.backgroundColor = "";
    };

    dropZone.ondrop = (event) => {
        event.preventDefault();
        dropZone.style.border = "1px solid #ccc";
        dropZone.style.backgroundColor = "";

        const data = event.dataTransfer.getData("text/plain");
        dropZone.value = data;

        setFeedback(feedbackId, "Message successfully copied!");
    };
}

function setupDragAndDrop() {
    attachDropBehavior("postmessage-content", "postmessage-feedback");
    attachDropBehavior("browse-post-content", "browse-feedback");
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

        xhr.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
        if (token) xhr.setRequestHeader("Authorization", token);

        xhr.onload = () => {
            let resp = null;

            try {
                resp = xhr.responseText ? JSON.parse(xhr.responseText) : null;
            } catch (e) {
                // Flask auto-generated HTML error page, or any non-JSON response
                resp = { message: getDefaultErrorKeyByStatus(xhr.status) };
            }

            resolve({ resp, status: xhr.status, xhr });
        };

        xhr.onerror = () => reject(new Error("Network error (XHR)."));

        xhr.send(body ? JSON.stringify(body) : null);
    });
}

/* --- LAB 4: diccionary for decoupling --- */
const UI_MESSAGES = {
    ok: "Operation successful.",
    created: "Request completed successfully.",
    unauthorized: "You are not authorized. Please sign in again.",
    user_exists: "This email is already registered.",
    not_found: "The requested resource could not be found.",
    bad_request: "The request was invalid.",
    forbidden: "You do not have permission to do that.",
    unprocessable_entity: "The submitted data is not valid.",
    method_not_allowed: "This action is not allowed for this endpoint.",
    service_unavailable: "The service is temporarily unavailable.",
    not_implemented: "This feature is not implemented.",
    server_error: "An unexpected error occurred."
};

function getFriendlyMessage(errorKey, defaultMsg = "An unexpected error occurred.") {
    return UI_MESSAGES[errorKey] || defaultMsg;
}

function getDefaultErrorKeyByStatus(status) {
    switch (status) {
        case 400: return "bad_request";
        case 401: return "unauthorized";
        case 403: return "forbidden";
        case 404: return "not_found";
        case 405: return "method_not_allowed";
        case 409: return "user_exists";
        case 422: return "unprocessable_entity";
        case 500: return "server_error";
        case 501: return "not_implemented";
        case 503: return "service_unavailable";
        default: return "server_error";
    }
}

function getErrorKey(resp, status) {
    return resp?.message || getDefaultErrorKeyByStatus(status);
}

api = {
    // ---- AUTH ----
    async signIn(username, password) {
        const { resp, xhr, status } = await xhrRequestJSON({
            method: "POST",
            url: "/sign_in",
            body: { username, password }, // backend expects "username"
        });

        // IMPORTANT: token is returned via response header "Authorization"
        const token = xhr.getResponseHeader("Authorization");
        return { resp, token, status };
    },

    async signUp(dataObject) {
        const { resp, status } = await xhrRequestJSON({
            method: "POST",
            url: "/sign_up",
            body: dataObject,
        });
        return { resp, status };
    },

    async signOut(token) {
        const { resp, status } = await xhrRequestJSON({
            method: "DELETE",
            url: "/sign_out",
            token,
        });
        return { resp, status };
    },

    // ---- USER DATA ----
    async getUserDataByToken(token) {
        const { resp, status } = await xhrRequestJSON({
            method: "GET",
            url: "/get_user_data_by_token",
            token,
        });
        return { resp, status };
    },

    async getUserDataByEmail(token, email) {
        const { resp, status } = await xhrRequestJSON({
            method: "GET",
            url: "/get_user_data_by_email/" + encodeURIComponent(email),
            token,
        });
        return { resp, status };
    },

    // ---- MESSAGES ----
    async getUserMessagesByToken(token) {
        const { resp, status } = await xhrRequestJSON({
            method: "GET",
            url: "/get_user_messages_by_token",
            token,
        });
        return { resp, status };
    },

    async getUserMessagesByEmail(token, email) {
        const { resp, status } = await xhrRequestJSON({
            method: "GET",
            url: "/get_user_messages_by_email/" + encodeURIComponent(email),
            token,
        });
        return { resp, status };
    },

    async postMessage(token, message, email) {
        const { resp, status } = await xhrRequestJSON({
            method: "POST",
            url: "/post_message",
            token,
            body: { message, email },
        });

        return { resp, status };
    },

    // ---- ACCOUNT ----
    async changePassword(token, oldPassword, newPassword) {
        const { resp, status } = await xhrRequestJSON({
            method: "PUT",
            url: "/change_password",
            token,
            body: { oldPassword, newPassword },
        });
        return { resp, status };
    },
};

/* =========================================================
 * 5) Controller Layer (UI event handlers)
 * ========================================================= */

/* ---------- Welcome (sign in / sign up) ---------- */

async function validateSignIn(event) {
    event.preventDefault();

    const form = document.getElementById("login-box");
    const feedbackId = "signin-feedback";
    if (!form) return false;


    setFeedback(feedbackId, "");
    clearFieldErrors(form);


    if (!form.checkValidity()) {
        form.reportValidity();
        return false;
    }

    const emailEl = document.getElementById("signin-email");
    const pwEl = document.getElementById("signin-password");
    const email = (emailEl?.value || "").trim();

    // Client-side length validation
    if (pwEl.value.length < MIN_PASSWORD_LENGTH) {
        markFieldError(pwEl);
        setFeedback(feedbackId, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        return false;
    }

    try {
        // Lab 4
        const { resp, token, status } = await api.signIn(email, pwEl.value);

        // Lab 4: 200
        if (status !== 200) {
            clearStoredToken();

            // Decoupling
            const errorKey = resp ? resp.message : "unauthorized";
            setFeedback(feedbackId, getFriendlyMessage(errorKey));

            markFieldError(emailEl);
            markFieldError(pwEl);
            return false;
        }

        // Ensure token was actually provided in the headers
        if (!token) {
            clearStoredToken();
            setFeedback(feedbackId, "Authentication failed: No token provided.");
            return false;
        }

        // Persist session and transition view
        storeToken(token);
        setFeedback(feedbackId, "");
        form.reset();
        decideView();

    } catch (err) {
        // Handle unexpected network or parsing failures
        setFeedback(feedbackId, getFriendlyMessage("server_error"));
    }

    return false;
}


async function validateSignUp(event) {
    event.preventDefault();

    const form = document.getElementById("signup-box");
    const feedbackId = "signup-feedback";
    if (!form) return false;

    setFeedback(feedbackId, "");
    clearFieldErrors(form);

    if (!form.checkValidity()) {
        form.reportValidity();
        return false;
    }

    const pw1 = document.getElementById("signup-password");
    const pw2 = document.getElementById("signup-password-repeat");

    // Client-side validation: Password match
    if (pw1.value !== pw2.value) {
        markFieldError(pw1);
        markFieldError(pw2);
        setFeedback(feedbackId, "Passwords do not match.");
        return false;
    }

    // Client-side validation: Password length
    if (pw1.value.length < MIN_PASSWORD_LENGTH) {
        markFieldError(pw1);
        markFieldError(pw2);
        setFeedback(feedbackId, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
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

        const { resp, status } = await api.signUp(dataObject);

        // Lab 4 
        if (status !== 201) {
            // Decoupling
            const errorKey = resp ? resp.message : "bad_request";
            setFeedback(feedbackId, getFriendlyMessage(errorKey));

            // Mark email as the likely conflict/error field
            markFieldError(document.getElementById("signup-email"));
            return false;
        }

        // Success: Reset form and show friendly success message
        form.reset();
        setFeedback(feedbackId, getFriendlyMessage("created"));

    } catch (err) {
        // Fallback for network or unexpected server errors
        setFeedback(feedbackId, getFriendlyMessage("server_error"));
    }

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
function handleAuthFailure(message, feedbackId) {
    clearStoredToken();
    if (feedbackId) setFeedback(feedbackId, message || "Session expired. Please sign in again.");
    displayView("welcomeview");
    wireWelcomeHandlers();
}

async function loadHome() {
    const token = requireTokenOrRedirect("home-feedback");
    if (!token) return;

    try {
        const { resp, status } = await api.getUserDataByToken(token);

        if (status !== 200) {
            handleAuthFailure(getFriendlyMessage(getErrorKey(resp, status)), "home-feedback");
            return;
        }

        const u = resp.data || {};
        document.getElementById("home-email").textContent = u.email || "";
        document.getElementById("home-name").textContent = `${u.firstname || ""} ${u.familyname || ""}`.trim();
        document.getElementById("home-gender").textContent = u.gender || "";
        document.getElementById("home-city").textContent = u.city || "";
        document.getElementById("home-country").textContent = u.country || "";

        currentUserEmail = u.email || null;
        await refreshHomeWall();
    } catch (err) {
        setFeedback("home-feedback", getFriendlyMessage("server_error"));
    }
}

async function refreshHomeWall() {
    const token = requireTokenOrRedirect("home-feedback");
    if (!token) return;

    try {
        const { resp, status } = await api.getUserMessagesByToken(token);

        if (status !== 200) {
            handleAuthFailure(getFriendlyMessage(getErrorKey(resp, status)), "home-feedback");
            return;
        }

        setFeedback("home-feedback", "");
        renderWall("home-wall", resp.data);
    } catch (err) {
        setFeedback("home-feedback", getFriendlyMessage("server_error"));
    }
}

/**
 * Post a message and verify the 201 Created status.
 */
async function validatePostMessage(event) {
    event.preventDefault();
    const feedbackId = "postmessage-feedback";
    const token = requireTokenOrRedirect(feedbackId);
    const content = document.getElementById("postmessage-content")?.value.trim();

    if (!token || !content) return false;

    try {
        const { resp, status } = await api.postMessage(token, content, currentUserEmail);

        if (status !== 201) {
            setFeedback(feedbackId, getFriendlyMessage(getErrorKey(resp, status)));
            return false;
        }

        setFeedback(feedbackId, "Message posted!");
        document.getElementById("postmessage-content").value = "";
        await refreshHomeWall();
        return false;
    } catch (err) {
        setFeedback(feedbackId, getFriendlyMessage("server_error"));
        return false;
    }
}

/* ---------- Browse Tab ---------- */
let browseTargetEmail = null;
async function searchUser() {
    const feedbackId = "browse-feedback";
    const token = requireTokenOrRedirect(feedbackId);
    if (!token) return;

    const email = (document.getElementById("browse-email")?.value || "").trim();
    if (!email) {
        setFeedback(feedbackId, "Please enter an email address.");
        return;
    }

    try {
        const { resp, status } = await api.getUserDataByEmail(token, email);
        const resultContainer = document.getElementById("browse-result-container");

        if (status !== 200) {
            browseTargetEmail = null;
            if (resultContainer) resultContainer.style.display = "none";
            setFeedback(feedbackId, getFriendlyMessage(getErrorKey(resp, status)));
            return;
        }

        browseTargetEmail = email;
        const u = resp.data || {};
        document.getElementById("browse-name").textContent = `${u.firstname || ""} ${u.familyname || ""}`.trim();
        document.getElementById("browse-city").textContent = u.city || "";
        document.getElementById("browse-country").textContent = u.country || "";
        document.getElementById("browse-gender").textContent = u.gender || "";
        document.getElementById("browse-email-display").textContent = u.email || "";

        if (resultContainer) resultContainer.style.display = "block";
        await refreshBrowseWall();
    } catch (err) {
        setFeedback(feedbackId, getFriendlyMessage("server_error"));
    }
}

async function refreshBrowseWall() {
    const token = requireTokenOrRedirect("browse-feedback");
    if (!token || !browseTargetEmail) return;

    try {
        const { resp, status } = await api.getUserMessagesByEmail(token, browseTargetEmail);

        if (status !== 200) {
            setFeedback("browse-feedback", getFriendlyMessage(getErrorKey(resp, status)));
            return;
        }

        setFeedback("browse-feedback", "");
        renderWall("browse-wall", resp.data);
    } catch (err) {
        setFeedback("browse-feedback", getFriendlyMessage("server_error"));
    }
}


async function performBrowsePost() {
    const feedbackId = "browse-feedback";
    const token = requireTokenOrRedirect(feedbackId);
    if (!token || !browseTargetEmail) return;

    // Get the UI elements 
    const textarea = document.getElementById("browse-post-content");
    const content = (textarea?.value || "").trim();

    if (!content) {
        setFeedback(feedbackId, "Message cannot be empty.");
        return;
    }

    try {
        // Lab 4:  201  for a POST request
        const { resp, status } = await api.postMessage(token, content, browseTargetEmail);

        if (status !== 201) {
            setFeedback(feedbackId, getFriendlyMessage(getErrorKey(resp, status)));
            return;
        }

        setFeedback(feedbackId, "");
        if (textarea) textarea.value = "";
        await refreshBrowseWall();
    } catch (err) {
        setFeedback(feedbackId, getFriendlyMessage("server_error"));
    }
}

/* ---------- Account Tab ---------- */
async function validateChangePassword(event) {
    event.preventDefault();
    const feedbackId = "changepassword-feedback";
    const token = requireTokenOrRedirect(feedbackId);
    if (!token) return false;

    const oldPw = document.getElementById("old-password").value;
    const newPw = document.getElementById("new-password").value;

    try {
        const { resp, status } = await api.changePassword(token, oldPw, newPw);

        if (status !== 200) {
            setFeedback(feedbackId, getFriendlyMessage(getErrorKey(resp, status)));
            return false;
        }

        setFeedback(feedbackId, "Password updated successfully.");
        document.getElementById("changepassword-box")?.reset();
        return false;
    } catch (err) {
        setFeedback(feedbackId, getFriendlyMessage("server_error"));
        return false;
    }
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
    // Activate the tab system (Home, Browse, Account)
    setupProfileTabs();

    /* --- LAB 4: HTML5 Drag and Drop Activation [1 point] --- */
    // This connects the 'drop' listeners to the textarea
    setupDragAndDrop();

    // --- Home Tab Handlers ---
    const postForm = document.getElementById("postmessage-box");
    if (postForm) {
        postForm.onsubmit = validatePostMessage;
    }

    // --- Browse Tab Handlers ---
    // Search button logic
    const browseSearchBtn = document.querySelector(
        '.tab-panel[data-panel="browse"] .search-area button[type="button"]'
    );
    if (browseSearchBtn) {
        browseSearchBtn.onclick = searchUser;
    }

    // Post to another wall button
    const browsePostBtn = document.getElementById("browse-post-btn");
    if (browsePostBtn) {
        browsePostBtn.onclick = performBrowsePost;
    }

    // Refresh another user's wall
    const browseRefreshBtn = document.getElementById("browse-refresh-btn");
    if (browseRefreshBtn) {
        browseRefreshBtn.onclick = refreshBrowseWall;
    }

    // --- Account Tab Handlers ---
    // Change password form
    const changePwForm = document.getElementById("changepassword-box");
    if (changePwForm) {
        changePwForm.onsubmit = validateChangePassword;
    }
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