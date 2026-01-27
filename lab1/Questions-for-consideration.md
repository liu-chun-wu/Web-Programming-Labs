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
```mermaid
flowchart LR
  %% High-level runtime pieces
  subgraph Browser["Browser Runtime"]
    DOM["DOM / Rendered Page"]
    VC["view-container (view host)"]
    LS[("localStorage (TOKEN_STORAGE_KEY)")]
  end

  subgraph Files["Static Files"]
    H["client.html (view templates)"]
    C["client.css (UI styles)"]
    J["client.js (app logic)"]
    S["serverstub.js (fake backend)"]
  end

  subgraph Stub["Server Stub (in-browser)"]
    API["serverstub APIs: signIn/signUp/signOut/getUserDataByToken/getUserMessagesByToken/postMessage/changePassword"]
    DB[("In-memory data store")]
  end

  H --> DOM
  C --> DOM
  DOM --> VC

  J --> DOM
  J <--> LS
  J --> API
  API --> DB

  %% client.js function groups
  subgraph JS["client.js - Functions"]
    subgraph Step2["Step 2: View Rendering"]
      displayView["displayView(viewId)"]
    end

    subgraph Step3["Step 3: Validation Helpers"]
      setFeedback["setFeedback(feedbackId, msg)"]
      clearFieldErrors["clearFieldErrors(form)"]
      markFieldError["markFieldError(field)"]
      MINPW["MIN_PASSWORD_LENGTH"]
    end

    subgraph Step5["Step 5: Token Storage"]
      getStoredToken["getStoredToken()"]
      storeToken["storeToken(token)"]
      clearStoredToken["clearStoredToken()"]
    end

    subgraph Step4["Step 4: Sign Up"]
      validateSignUp["validateSignUp(event) (HTML onsubmit)"]
      performSignUp["performSignUp()"]
    end

    subgraph Boot["App Bootstrap / Routing"]
      decideView["decideView()"]
      onload["window.onload"]
    end

    subgraph Step6["Step 6: Profile Tabs"]
      setupProfileTabs["setupProfileTabs()"]
      showProfileTab["showProfileTab(tabName)"]
    end

    subgraph Step8["Step 8: Home + Wall"]
      loadHome["loadHome()"]
      refreshHomeWall["refreshHomeWall()"]
      validatePostMessage["validatePostMessage(event) (HTML onsubmit)"]
      renderWall["renderWall(messages)"]
    end

    subgraph Step7["Step 7: Sign Out + Change Password"]
      performSignOut["performSignOut()"]
      validateChangePassword["validateChangePassword(event) (HTML onsubmit)"]
    end

    subgraph Inline["Inline handlers in templates"]
      validateSignIn["validateSignIn(event) (HTML onsubmit)"]
      HInline1["welcomeview: onsubmit validateSignIn + validateSignUp"]
      HInline2["profileview: onsubmit validatePostMessage + validateChangePassword"]
    end
  end

  %% Call relationships
  onload --> decideView

  decideView --> getStoredToken
  decideView --> displayView
  decideView --> setupProfileTabs
  decideView --> loadHome
  decideView --> API

  HInline1 --> validateSignIn
  HInline1 --> validateSignUp

  validateSignIn --> setFeedback
  validateSignIn --> clearFieldErrors
  validateSignIn --> markFieldError
  validateSignIn --> API
  validateSignIn --> storeToken
  validateSignIn --> decideView

  validateSignUp --> setFeedback
  validateSignUp --> clearFieldErrors
  validateSignUp --> markFieldError
  validateSignUp --> performSignUp
  performSignUp --> API
  performSignUp --> setFeedback

  setupProfileTabs --> showProfileTab
  setupProfileTabs --> performSignOut
  setupProfileTabs --> refreshHomeWall

  loadHome --> getStoredToken
  loadHome --> API

  refreshHomeWall --> getStoredToken
  refreshHomeWall --> API
  refreshHomeWall --> renderWall

  HInline2 --> validatePostMessage
  validatePostMessage --> getStoredToken
  validatePostMessage --> API
  validatePostMessage --> refreshHomeWall

  HInline2 --> validateChangePassword
  validateChangePassword --> getStoredToken
  validateChangePassword --> API
  validateChangePassword --> setFeedback

  performSignOut --> getStoredToken
  performSignOut --> API
  performSignOut --> clearStoredToken
  performSignOut --> decideView

```
# Key User Flows (Sequence)
```mermaid
sequenceDiagram
  autonumber
  actor User
  participant UI as DOM / View
  participant App as client.js
  participant LS as localStorage
  participant Stub as serverstub.js

  Note over App: window.onload -> decideView()

  User->>UI: Open page / refresh
  UI->>App: window.onload
  App->>LS: getStoredToken()
  alt No token
    App->>UI: displayView(welcomeview)
  else Has token
    App->>UI: displayView(profileview)
    App->>App: setupProfileTabs()
    App->>App: loadHome()
    App->>Stub: getUserDataByToken(token)
    alt Token invalid
      App->>LS: clearStoredToken()
      App->>UI: displayView(welcomeview)
    else Token valid
      App->>Stub: getUserMessagesByToken(token)
      App->>UI: renderWall(messages)
    end
  end

  rect rgba(200,200,255,0.2)
    Note over User,App: Sign in flow (welcomeview form)
    User->>UI: Submit Sign-in form
    UI->>App: validateSignIn(event)
    App->>Stub: signIn(email, password)
    alt success
      App->>LS: storeToken(token)
      App->>App: decideView()
    else fail
      App->>UI: setFeedback("signin-feedback", message)
    end
  end

  rect rgba(200,255,200,0.2)
    Note over User,App: Post message to own wall (profileview Home)
    User->>UI: Submit Post Message form
    UI->>App: validatePostMessage(event)
    App->>LS: getStoredToken()
    App->>Stub: postMessage(token, content, null)
    App->>Stub: getUserMessagesByToken(token)
    App->>UI: renderWall(messages)
  end

  rect rgba(255,220,200,0.2)
    Note over User,App: Sign out flow
    User->>UI: Click Sign out
    UI->>App: performSignOut()
    App->>LS: getStoredToken()
    App->>Stub: signOut(token)
    App->>LS: clearStoredToken()
    App->>App: decideView()
    App->>UI: displayView(welcomeview)
  end

```