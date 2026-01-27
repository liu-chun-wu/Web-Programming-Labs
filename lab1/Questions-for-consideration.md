Note
===
# Questions for consideration
## 1) Why validate on the client before sending to the server? What do you gain/lose?

**What you gain with client-side validation**

* **Better UX:** users get instant feedback (e.g., “invalid email”, “password too short”) without waiting for a network round trip.
* **Less unnecessary traffic/load:** obviously invalid inputs never hit the server.
* **Clearer field-level feedback:** the UI can highlight exactly which field is wrong and how to fix it.

**What you lose / trade-offs**

* **Duplicate logic:** you must implement validation rules both on client and server.
* **Risk of inconsistency:** if rules drift, the client may accept input that the server rejects (or vice versa).
* **No real security:** client-side checks can always be bypassed (devtools, curl/postman, modified JS).

**Conclusion**

* Client-side validation is mainly for **usability and efficiency**.
* Server-side validation is required for **correctness and security**.

---

## 2) How secure is access-token authentication? Can it be bypassed to get private data?

**Token-based auth can be secure if**

* Tokens are **high-entropy and unguessable**.
* Tokens **expire** and can be **revoked** (logout invalidates them).
* Tokens are stored and transported safely (HTTPS, correct storage choice).

**Ways it can be bypassed/abused**

* **Token theft (XSS):** if an attacker can run JS in your page, they can often steal tokens stored in localStorage.
* **Replay / long-lived tokens:** if tokens never expire or aren’t revoked on logout, a stolen token can be used for a long time.
* **CSRF (when tokens are in cookies):** if you rely on cookies without CSRF defenses, cross-site requests may succeed.

**Mitigations (conceptually)**

* Short-lived tokens + refresh strategy, revoke on logout, rotate tokens.
* Reduce XSS risk (see Q3) and consider HttpOnly cookies (but then handle CSRF).

---

## 3) If a user posts JavaScript code in a message, will it execute? Threats? Prevention?

**Will it execute? Depends on rendering**

* If you render messages via **`textContent` / `createTextNode`**, it will be displayed as text (**no execution**).
* If you render messages via **`innerHTML`**, the browser may interpret it as HTML and execute scripts (**XSS**).

**Threats**

* **Steal tokens / private data** (e.g., read from localStorage or DOM and exfiltrate it).
* **Impersonate the user** (post messages, change settings, call APIs with the user’s token).
* **Phishing UI injection** (fake login forms/buttons inside the page).

**Prevention**

* Treat all user input as **untrusted**.
* Never insert raw user input into the DOM using `innerHTML`.
* If HTML must be allowed, use a **trusted sanitizer** (e.g., DOMPurify) with a strict allowlist.
* Use **CSP** to reduce the impact of XSS (not a replacement for correct DOM handling).

---

## 4) What happens if the user presses browser back/forward? Is it expected? Why? How to fix?

**In a typical SPA without history handling**

* Back/forward may **not** switch your internal “views/tabs”.
* It may instead navigate to the previous **real browser history entry** (leaving your app).

**Why**

* SPA view changes often only update the DOM.
* The browser back/forward buttons operate on the **history stack**, not your internal UI state.

**How to fix**

* Use the **History API**:

  * `history.pushState({view:'profile', tab:'home'}, '', '#profile/home')`
  * Listen to `window.onpopstate` and restore the UI accordingly.
* Or use **hash routing** + `hashchange` and encode state into `location.hash`.

---

## 5) What happens when the user refreshes the page? Is it expected? Why?

**What happens**

* The whole page reloads: JS variables/state reset.
* If the token is stored in Web Storage (e.g., localStorage), it can be read again after reload.

**Why**

* Refresh reloads the document and resets in-memory state.
* localStorage persists across refresh (sessionStorage persists per tab until it’s closed).

**What you should do**

* On load, check whether a token exists and decide which view to show.
* Re-initialize UI state (e.g., default tab, re-fetch wall content).

---

## 6) Would it be better to fetch views from the server instead of embedding templates in `client.html`?

**Pros**

* **Maintainability:** templates can be split into separate files and updated independently.
* **Flexible delivery:** server can serve different templates for different roles/experiments.
* **Potentially smaller initial HTML:** load views on demand.

**Cons**

* **Extra network requests:** switching views may require fetch + loading states.
* **More complexity:** caching, versioning, offline handling, error handling.
* **Security considerations:** server-delivered HTML must still be handled safely.

**Lab perspective**

* Embedding templates is a simpler approach that keeps focus on SPA DOM logic.

---

## 7) Is it a good idea for the server to only return true/false for success/failure? How to improve?

**Problems with boolean-only responses**

* No diagnostic info: the client can’t tell *why* it failed (wrong password vs user missing vs token expired).
* Poor UX: users only see “failed” without actionable guidance.
* Harder to monitor and debug: logs and analytics become vague.

**Better approach**

* Return structured JSON:

  * `{ success: true/false, message: "...", data: {...} }`
* Add machine-readable error codes:

  * `{ success:false, code:"INVALID_PASSWORD", message:"..." }`
* In real APIs, also use proper HTTP status codes (400/401/403/500).

---

## 8) Is client-side data validation reliable? If not, how do you improve it?

**Not reliable as security**

* Users can bypass client validation by modifying JS, disabling JS, or calling APIs directly.

**Still useful**

* Great for preventing accidental mistakes and improving UX.
* Reduces server load from clearly invalid requests.

**How to improve (real solution)**

* Always do **server-side validation** (authoritative).
* Keep client/server rules consistent:

  * shared schema (e.g., JSON Schema) or a single source of truth for constraints.

---

## 9) Why is using tables for layout discouraged? What should be used instead?

**Why not tables for layout**

* Wrong semantics: tables are for **tabular data**, not UI layout.
* Accessibility/SEO issues: screen readers interpret table structure as data.
* Poor responsiveness: hard to adapt to different screen sizes.
* Less flexible styling/maintainability.

**Alternatives**

* **Flexbox** for one-dimensional layouts (rows/columns).
* **CSS Grid** for two-dimensional layouts (great for form-like UIs).
* Combine with media queries for responsive design.

---

## 10) What does SPA contribute to the web’s future? Pros/cons for users and developers?

**User advantages**

* Faster-feeling navigation: partial updates without full page reloads.
* More app-like interaction: state can persist between views.

**User disadvantages**

* Slower initial load (large JS bundles).
* Back/forward, deep linking, and SEO need extra handling.

**Developer advantages**

* Clear separation of frontend UI and backend APIs.
* Reusable components, easier rich interactions for complex UIs.

**Developer disadvantages**

* Higher engineering complexity: routing, state management, bundling, caching, error boundaries.
* Security concerns: XSS/token handling become more critical.
* SEO often requires SSR/SSG or pre-rendering for best results.

# Architecture + Function Map (Flowchart)
## Diagram 1 — System Context (Files + Runtime + Stub)

```mermaid
flowchart LR
  subgraph Browser["Browser Runtime"]
    DOM["DOM"]
    LS[("localStorage (twidder_token)")]
  end

  subgraph Static["Static Files"]
    HTML["client.html (welcomeview + profileview templates)"]
    CSS["client.css"]
    JS["client.js"]
    STUB["serverstub.js"]
  end

  subgraph Stub["serverstub (in browser)"]
    API["serverstub APIs"]
    DB[("In-memory data store")]
  end

  HTML --> DOM
  CSS --> DOM
  JS --> DOM
  JS <--> LS
  JS --> API
  API --> DB
```

---

## Diagram 2 — View Templates & Injection (Step 2)

```mermaid
flowchart TB
  subgraph HTML["client.html"]
    WV["welcomeview"]
    PV["profileview"]
    VC["view-container"]
  end

  subgraph Step2["client.js (Step 2)"]
    displayView["displayView(viewId)"]
  end

  WV --> displayView
  PV --> displayView
  displayView --> VC
```

---

## Diagram 3 — Bootstrap + Decide View (Step 5)

```mermaid
flowchart TB
  subgraph Boot["Bootstrap"]
    onload["window.onload"]
    decideView["decideView()"]
  end

  subgraph Token["Step 5: Token Storage"]
    getTok["getStoredToken()"]
    storeTok["storeToken(token)"]
    clearTok["clearStoredToken()"]
  end

  subgraph Views["Views"]
    showWelcome["displayView(welcomeview)"]
    showProfile["displayView(profileview)"]
  end

  subgraph Init["Profile Init"]
    setupTabs["setupProfileTabs()"]
    loadHome["loadHome()"]
  end

  subgraph Stub["serverstub"]
    checkToken["getUserDataByToken(token)"]
  end

  onload --> decideView
  decideView --> getTok
  decideView -->|no token| showWelcome

  decideView -->|has token| showProfile
  showProfile --> setupTabs
  showProfile --> loadHome
  decideView --> checkToken
  checkToken -->|invalid| clearTok --> showWelcome

  storeTok --> decideView
```

---

## Diagram 4 — Auth Flows (Sign in / Sign up auto-login)

```mermaid
flowchart TB
  subgraph WelcomeUI["welcomeview (forms)"]
    SI["Sign-in form onsubmit"]
    SU["Sign-up form onsubmit"]
  end

  subgraph Validate["Step 3: Validation"]
    vSI["validateSignIn(event)"]
    vSU["validateSignUp(event)"]
    minpw["MIN_PASSWORD_LENGTH = 4"]
  end

  subgraph Signup["Step 4: Sign up + Auto-login"]
    signUpAuto["performSignUpAndAutoLogin()"]
  end

  subgraph Token["Step 5"]
    storeTok["storeToken(token)"]
  end

  subgraph Stub["serverstub"]
    apiSignIn["signIn(email, password)"]
    apiSignUp["signUp(userData)"]
  end

  subgraph Route["Routing"]
    decideView["decideView()"]
  end

  SI --> vSI --> apiSignIn
  apiSignIn -->|success| storeTok --> decideView
  apiSignIn -->|fail| vSI

  SU --> vSU --> signUpAuto --> apiSignUp
  apiSignUp -->|success| apiSignIn --> storeTok --> decideView
  apiSignUp -->|fail| signUpAuto
```

---

## Diagram 5 — Tabs + Wiring (Step 6)

```mermaid
flowchart TB
  subgraph Tabs["profileview tabs"]
    HomeTab["Home tab (data-tab=home)"]
    BrowseTab["Browse tab (data-tab=browse)"]
    AccountTab["Account tab (data-tab=account)"]
  end

  subgraph Step6["Step 6"]
    setupTabs["setupProfileTabs()"]
    showTab["showProfileTab(tabName)"]
  end

  subgraph Buttons["Wired buttons (onclick)"]
    homeRefresh["home-refresh-btn -> refreshHomeWall()"]
    signOutBtn["profile-signout-btn -> performSignOut()"]
  end

  setupTabs --> showTab
  HomeTab --> showTab
  BrowseTab --> showTab
  AccountTab --> showTab

  setupTabs --> homeRefresh
  setupTabs --> signOutBtn
```

---

## Diagram 6 — Home Wall (Step 8)

```mermaid
flowchart TB
  subgraph HomeUI["Home panel"]
    PostForm["postmessage-box onsubmit"]
    RefreshBtn["home-refresh-btn"]
    Wall["home-wall"]
  end

  subgraph Step8["Step 8"]
    loadHome["loadHome()"]
    refreshHome["refreshHomeWall()"]
    postMsg["validatePostMessage(event)"]
    render["renderWall(home-wall, messages)"]
    token["requireTokenOrRedirect()"]
  end

  subgraph Stub["serverstub"]
    getUser["getUserDataByToken(token)"]
    getMsgs["getUserMessagesByToken(token)"]
    post["postMessage(token, content, null)"]
  end

  loadHome --> token --> getUser
  loadHome --> refreshHome
  RefreshBtn --> refreshHome --> token --> getMsgs --> render --> Wall

  PostForm --> postMsg --> token --> post --> refreshHome
```

---

## Diagram 7 — Browse (Step 9) 

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant UI as Browse Panel (DOM)
  participant App as client.js (Step 9)
  participant LS as localStorage
  participant Stub as serverstub.js

  Note over App: Step 9 Browse flow (search -> show user -> wall -> post -> refresh)

  User->>UI: Enter email in browse-email
  User->>UI: Click "Search" (onclick=searchUser())
  UI->>App: searchUser()

  App->>LS: Read token (via requireTokenOrRedirect/getStoredToken)
  alt No token / invalid token
    App-->>UI: Redirect to welcomeview (decideView/displayView)
  else Token OK
    App->>Stub: getUserDataByEmail(token, email)
    alt user not found / failure
      App-->>UI: Show error / hide result container
    else success
      App-->>UI: Fill browse-name/browse-city/browse-country
      App-->>UI: Show browse-result-container
      App->>App: Set browseTargetEmail=email
      App->>App: refreshBrowseWall()
      App->>Stub: getUserMessagesByEmail(token, email)
      App-->>UI: renderWall(browse-wall, messages)
    end
  end

  rect rgba(200,255,200,0.15)
    Note over User,App: Post to other user's wall
    User->>UI: Type message in browse-post-content
    User->>UI: Click "Post" (browse-post-btn)
    UI->>App: performBrowsePost()

    App->>LS: Read token
    alt Token missing/invalid
      App-->>UI: Redirect to welcomeview
    else Token OK
      App->>Stub: postMessage(token, content, toEmail=email)
      alt post failed
        App-->>UI: Show error feedback
      else post success
        App->>App: refreshBrowseWall()
        App->>Stub: getUserMessagesByEmail(token, email)
        App-->>UI: renderWall(browse-wall, messages)
      end
    end
  end

  rect rgba(200,200,255,0.15)
    Note over User,App: Manual refresh
    User->>UI: Click "Refresh" (browse-refresh-btn)
    UI->>App: refreshBrowseWall()
    App->>LS: Read token
    App->>Stub: getUserMessagesByEmail(token, email)
    App-->>UI: renderWall(browse-wall, messages)
  end

```