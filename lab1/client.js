/*Js File : Juan Ignacio Acevedo and Chun Wu Liu 
/*This file contains all the functions that make our ourpage work . There are going to be comments explaining the code.

/******************************
 * Step 2: View rendering, With this function we are able to have a SPA . The function choose every different view instead of realoding every time. 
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
/*Alternative for showing errors instead of window alerts*/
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
 * Step 5: Token storage. This function manages to get the 'key' for the user. Searchs the token in the local storage 
 * , so the web knows that the user is log in even if he refresh Twidder.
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
 * Step 3 + Step 4: Sign up. Here we prevent unnecesary stress to the server by not send it wrong sign-up data. 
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
 * Step 4: Sign up. In this part we create and object with all the data we need from the user. 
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

    const result = serverstub.signUp(dataObject); /*Conection with the server*/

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
 * Step 3 + Step 5: Sign in. He exchange credentials ( email and password) with the token . 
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
 * Step 5: Decide view. In this part we check if the user has or not a token for deciding if the welcome or profile view must be shown.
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

    //  verify token validity once
    const check = serverstub.getUserDataByToken(token);
    if (!check.success) {
        clearStoredToken();
        displayView("welcomeview");
    }
}






/******************************
 * Step 6: Tabs. This two function are the ones that decide wich tab should be display.-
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
/*Recongnizes the what tab was clicked . Give every buton a real meaning*/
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
 * Step 8: Home (personal info + wall + post + refresh). In this part are the details of the home view . 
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
/*Better presentation of the data*/
    if (emailEl) emailEl.textContent = u.email || "";
    if (nameEl) nameEl.textContent = `${u.firstname || ""} ${u.familyname || ""}`.trim();
    if (genderEl) genderEl.textContent = u.gender || "";
    if (cityEl) cityEl.textContent = u.city || "";
    if (countryEl) countryEl.textContent = u.country || "";

    // 2) Load wall
    refreshHomeWall();
}

function renderWall(messages) /*We clean the data and create the visualiazation*/
 {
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
/*Here the user can post messages in his own wall*/
function validatePostMessage(event) {
    event.preventDefault();

    const token = getStoredToken();
    if (!token) return false;

    setFeedback("postmessage-feedback", "");
    const textarea = document.getElementById("postmessage-content");
    const content = (textarea?.value || "").trim();
/*Prevention of empty messages*/
    if (!content) {
        setFeedback("postmessage-feedback", "Message cannot be empty.");
        return false;
    }

    // post to your own wall 
    const res = serverstub.postMessage(token, content, null);
    if (!res.success) {
        setFeedback("postmessage-feedback", res.message);
        return false;
    }

    setFeedback("postmessage-feedback", res.message);
    textarea.value = "";
    refreshHomeWall(); /*We reuse the refreshHomeWall function from above*/
    return false;
}



/******************************
 * Step 7: Sign out + Change password (your existing). Here are the details for the Account tab 
 ******************************/
function performSignOut() {
    const token = getStoredToken();
    if (token) {
        // Call stub signOut (recommended by lab docs)
        serverstub.signOut(token);
    }
    clearStoredToken(); /*We eliminate the token. Then decide view will notice that there is no token and send us to the welcome view*/
    decideView();
}

function validateChangePassword(event) {
    event.preventDefault();

    const feedbackId = "changepassword-feedback";
    const oldPw = document.getElementById("old-password").value;
    const newPw1 = document.getElementById("new-password").value;
    const newPw2 = document.getElementById("new-password-repeat").value;
/*Validate that all the changes are correct before bothering the server*/
    if (newPw1 !== newPw2) {
        setFeedback(feedbackId, "New passwords do not match.");
        return false;
    }

    if (newPw1.length < MIN_PASSWORD_LENGTH) {
        setFeedback(feedbackId, "Password is too short.");
        return false;
    }

    if (oldPw === newPw1) {
        setFeedback(feedbackId, "New password must be different from the current one.");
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
/*Step 9. Allows to search for another user in the browse tab  */
function searchUser() {
    const email = document.getElementById("browse-email").value;
    const container = document.getElementById("browse-result-container");
    const response = serverstub.getUserDataByEmail(getStoredToken(), email);

    if (response.success) {
        container.style.display = "block";
        const user = response.data;
        document.getElementById("browse-email-display").innerText = user.email || "";
        document.getElementById("browse-gender").innerText = user.gender || "";
        document.getElementById("browse-name").innerText = user.firstname + " " + user.familyname;
        document.getElementById("browse-city").innerText = user.city;
        document.getElementById("browse-country").innerText = user.country;
        
        //
        // Connect the buttom with the user 
        document.getElementById("browse-post-btn").onclick = () => performBrowsePost(user.email);
        document.getElementById("browse-refresh-btn").onclick = () => refreshBrowseWall(user.email);
        
        // Uploads the wall for first time 
        refreshBrowseWall(user.email);
        // -------------------
        
        setFeedback("browse-feedback", "");
    } else {
        container.style.display = "none";
        setFeedback("browse-feedback", response.message);
    }
}
/*Function for posting on others wall*/
function performBrowsePost(targetEmail) {
    const token = getStoredToken();
    const content = document.getElementById("browse-post-content").value.trim();
    
    if (!content) {
        setFeedback("browse-feedback", "You cannot post an empty message.");
        return;
    }
    const res = serverstub.postMessage(token, content, targetEmail);
    if (res.success) {
        document.getElementById("browse-post-content").value = "";
        refreshBrowseWall(targetEmail);
    }
}
// Function for looking for new messages 
function refreshBrowseWall(targetEmail) {
    //we get the initial data , so the server allows to write on the wall .
    var token = getStoredToken();
    var res = serverstub.getUserMessagesByEmail(token, targetEmail); //info of the other user 
    var wallContainer = document.getElementById("browse-wall");

    if (res.success) {
        // Clean the wall 
        wallContainer.innerHTML = ""; 

        var mensajes = res.data;

        
        if (mensajes.length === 0) {
            wallContainer.innerHTML = "No messages yet."; // if there is nothing to share we comunicate it to the user
        } else {
            // we use a simple cycle
            for (var i = 0; i < mensajes.length; i++) {
                var m = mensajes[i];
                
                // add the divs one by one 
                wallContainer.innerHTML += 
                    '<div class="wall-message">' +
                        '<div class="wall-header">From: ' + m.writer + '</div>' +
                        '<div class="wall-content">' + m.content + '</div>' +
                    '</div>';
            }
        }
    }
}