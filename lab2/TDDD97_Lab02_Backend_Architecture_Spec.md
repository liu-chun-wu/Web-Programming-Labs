# TDDD97 Lab02 Backend Architecture Spec (Hexagonal, Option A)

**Date:** 2026-02-09  
**Scope:** Final architecture we discussed for Lab02 backend (Flask + SQLite) using a minimal Hexagonal (Ports & Adapters) design with **segregated inbound use-case interfaces** (Option A).

---

## 1. Goals

- Keep business rules in the **Core**; keep Flask and SQLite as replaceable outer details.
- Use **small inbound use-case interfaces** (AuthUserAPI, MessageAPI) to avoid a large “fat” interface.
- Use **outbound repository ports** to isolate persistence from core logic.
- Maintain a clear **Composition Root** (wiring point) that instantiates adapters and injects them into services.
- Ensure uniform JSON responses for every endpoint.

## 2. Non-goals

- No DI container framework.
- No ORM requirement (direct SQLite is fine).
- No async processing or background jobs.

---

## 3. Architecture Diagram

```mermaid
flowchart LR
  %% ---------------------------
  %% Inbound Adapter (HTTP)
  %% ---------------------------
  subgraph IN["Inbound Adapter<br>and HTTP request"]
    SP["server.py / routes<br/>Flask handlers<br/>- parse request JSON URL<br/>- read Authorization header<br/>- call use case ports<br/>- return JSON envelope"]
  end

  %% ---------------------------
  %% Core (Application + Domain)
  %% ---------------------------
  subgraph CORE["Core Application"]
    %% Core boundary on the outbound side (same side as DB)
    subgraph OUTBOUND_BOUNDARY["Outbound Ports"]
      OUTPORTS["core/outbound_ports.py<br/>Outbound Ports Interfaces<br/>- UserRepoPort<br/>- TokenRepoPort<br/>- MessageRepoPort"]
    end

    %% Core boundary on the inbound side
    subgraph INBOUND_BOUNDARY["Inbound Ports"]
      AUTHAPI["core/inbound_ports.py<br/>AuthUserAPI<br/>- sign_in sign_out<br/>- sign_up change_password<br/>- get_user_data_by_token by_email"]
      MSGAPI["core/inbound_ports.py<br/>MessageAPI<br/>- post_message<br/>- get_user_messages_by_token by_email"]
    end

    %% Use-case implementations
    subgraph SERVICES["Use Case Implementations"]
      AUTHSVC["core/services/auth_user_service.py<br/>AuthUserService<br/>implements AuthUserAPI"]
      MSGSVC["core/services/message_service.py<br/>MessageService<br/>implements MessageAPI"]
    end

    MODELS["core/models.py<br/>User Message DTOs"]
    SEC["core/security.py<br/>hash verify password<br/>generate token"]
    ERR["core/errors.py<br/>Domain errors and mapping"]


  end


  %% ---------------------------
  %% Outbound Adapters (Persistence)
  %% ---------------------------
  subgraph OUT["Outbound Adapters"]
    SQLR["adapters/sqlite_repo.py<br/>SQLiteRepo<br/>implements outbound ports<br/>calls database_helper CRUD"]
    DBH["database_helper.py<br/>SQL-only CRUD<br/>no sign_in sign_up logic"]
  end

  %% ---------------------------
  %% External Resources (same side as outbound ports)
  %% ---------------------------
  subgraph EXT["External Resources"]
    DB["database.db<br/>SQLite file runtime generated"]
    SCHEMA["schema.sql<br/>init tables"]
  end


  %% ---------------------------
  %% Wiring and Dependencies
  %% ---------------------------

  %% Services implement inbound ports
  AUTHSVC -->|implements| AUTHAPI 
  MSGSVC -->|implements| MSGAPI
  
  %% Inbound calls inbound use-case ports
  SP -->|calls port| AUTHAPI
  SP -->|calls port| MSGAPI

  %% Services use helpers models errors
  AUTHSVC -->|uses| MODELS
  MSGSVC -->|uses| MODELS
  AUTHSVC -->|uses| SEC
  AUTHSVC -->|uses| ERR
  MSGSVC -->|uses| ERR

  %% Services depend on outbound ports
  AUTHSVC -->|depends on| OUTPORTS
  MSGSVC -->|depends on| OUTPORTS

  %% Outbound adapter implements outbound ports
  SQLR -->|implements| OUTPORTS

  %% Composition root in server.py creates and injects
  SP -->|creates repo| SQLR
  SP -->|creates use case| AUTHSVC
  SP -->|creates use case| MSGSVC

  %% Outbound adapter to DB helper to DB
  SQLR -->|CRUD| DBH
  DBH --> SCHEMA
  SCHEMA -->|initializes| DB
  DBH --> |Access| DB
```

---

## 4. Key Concepts and Responsibilities

### 4.1 Inbound adapter (HTTP)
**File:** `server.py`  
**Responsibilities:**
- Parse HTTP inputs (URL params, JSON body).
- Read token from `Authorization` header.
- Call **inbound use-case ports** (interfaces) rather than DB directly.
- Wrap results into the standard JSON envelope.

### 4.2 Core (Application + Domain)
Core contains:
- **Inbound use-case ports**: what the system *offers* to the outside.
- **Use-case implementations**: scenario logic and orchestration.
- **Outbound ports**: what the core *needs* from persistence (abstract contracts).
- Shared domain utilities: models, security helpers, domain errors.

#### Inbound use-case ports (Option A)
**File:** `twidder/core/inbound_ports.py`

- **AuthUserAPI**
  - `sign_in`
  - `sign_out`
  - `sign_up`
  - `change_password`
  - `get_user_data_by_token`
  - `get_user_data_by_email`

- **MessageAPI**
  - `post_message`
  - `get_user_messages_by_token`
  - `get_user_messages_by_email`

> Rationale: avoids a single large interface while keeping routes thin and testable.

#### Use-case implementations
**Files:**
- `twidder/core/services/auth_user_service.py` → implements `AuthUserAPI`
- `twidder/core/services/message_service.py` → implements `MessageAPI`

**Responsibilities:**
- Enforce Lab scenarios (invalid token, user not found, empty message, wrong password, etc.).
- Validate business rules (e.g., password length `X`, non-empty inputs).
- Use outbound ports to read/write state.
- Return results (or raise domain errors) without depending on Flask or sqlite3.

#### Outbound ports (Repository interfaces)
**File:** `twidder/core/outbound_ports.py`

- `UserRepoPort`
- `TokenRepoPort`
- `MessageRepoPort`

**Responsibilities:**
- Define persistence capabilities needed by the core (get user, store token, insert message, fetch messages).
- Must not expose SQL or framework details.

### 4.3 Outbound adapters (Persistence)
**Files:**
- `twidder/adapters/sqlite_repo.py` (SQLiteRepo)
- `database_helper.py` (SQL-only CRUD)

**Responsibilities:**
- `SQLiteRepo` implements outbound ports and maps DB rows ↔ core models/DTOs.
- `database_helper.py` contains only low-level DB access (connect/execute/fetch/commit/rollback).
  - **No** sign-in/sign-up logic here (per lab guidance).

### 4.4 External resources
- `schema.sql`: creates tables and initial schema.
- `database.db`: runtime state file (should be in `.gitignore`).

---

## 5. Repository Layout

```text
lab02/
├─ server.py
├─ database_helper.py
├─ schema.sql
├─ database.db                  (runtime generated; gitignore)
└─ twidder/
   ├─ core/
   │  ├─ inbound_ports.py       (AuthUserAPI, MessageAPI)
   │  ├─ outbound_ports.py      (UserRepoPort, TokenRepoPort, MessageRepoPort)
   │  ├─ models.py              (User, Message, DTOs)
   │  ├─ security.py            (hash/verify, token generation)
   │  ├─ errors.py              (domain errors + mapping)
   │  └─ services/
   │     ├─ auth_user_service.py (implements AuthUserAPI)
   │     └─ message_service.py   (implements MessageAPI)
   └─ adapters/
      └─ sqlite_repo.py         (implements outbound ports; calls database_helper)
```

---

## 6. Dependency Rules (What may import what)

- Core services **may import**:
  - core models/security/errors
  - **core outbound ports (interfaces)**
- Core services **must not import**:
  - Flask, request/response objects
  - sqlite3, database_helper, adapters
- Outbound adapters **may import**:
  - sqlite3 / database_helper
  - core outbound ports + core models
- Inbound adapter (server.py) may import:
  - Flask
  - core inbound ports (types) and use-case implementations (for wiring)

---

## 7. Composition Root (Wiring)

**Where:** `server.py`  
**What happens there:**
1. Create repo adapter instance: `SQLiteRepo(db_path)`
2. Create use-case implementations:
   - `AuthUserService(...ports...)`
   - `MessageService(...ports...)`
3. Store these instances somewhere accessible to routes (module globals, app context, or closure).
4. Routes call the **inbound ports** (interfaces) implemented by these services.

> The core never “news” the repo; wiring happens at the edge.

---

## 8. API Functional Specification

### 8.1 Standard Response Envelope (All endpoints)
Every API returns JSON:

```json
{
  "success": true,
  "message": "Human-readable message",
  "data": null
}
```

- `data` can be `null` when not needed.
- On success, `data` may contain token, user info, messages list, etc.

### 8.2 Token transport rule
- Token is provided via HTTP header:
  - `Authorization: <token>`
- On successful `sign_in`, the server also returns the token in the `Authorization` response header, in addition to the JSON `data` field.

### 8.3 Recommended endpoint mapping (REST-friendly)
(You can keep your original lab naming, but these map cleanly.)

- `POST /sign_in` → sign_in
- `POST /sign_up` → sign_up
- `POST /sign_out` → sign_out
- `PUT /change_password` → change_password
- `GET /user` → get_user_data_by_token
- `GET /user/<email>` → get_user_data_by_email
- `GET /messages` → get_user_messages_by_token
- `GET /messages/<email>` → get_user_messages_by_email
- `POST /messages` → post_message

### 8.4 Use-case behaviors (what must be supported)

#### Auth and user
- **sign_in(username, password)**  
  - Success: returns token in `data`
  - Failure: wrong credentials

- **sign_up(email, password, firstname, familyname, gender, city, country)**  
  - Failure: any field empty/invalid, user already exists
  - Rule: password length must be at least `X` (same as Lab1)

- **sign_out(token)**  
  - Failure: invalid token

- **change_password(token, oldpassword, newpassword)**  
  - Failure: invalid token, wrong oldpassword, newpassword invalid

- **get_user_data_by_token(token)**  
  - Success: returns user profile data in `data`
  - Failure: invalid token

- **get_user_data_by_email(token, email)**  
  - Success: returns user profile data
  - Failure: invalid token, email not found

#### Messages
- **get_user_messages_by_token(token)**  
  - Success: returns message list for token owner
  - Failure: invalid token

- **get_user_messages_by_email(token, email)**  
  - Success: returns message list for target user
  - Failure: invalid token, email not found

- **post_message(token, message, email)**  
  - `email` is recipient
  - Failure: invalid token, recipient not found, message empty

---

## 9. Data Model (Suggested SQLite tables)

You can implement any reasonable schema, but this structure is easy to defend:

- `users(email PK, password_hash, firstname, familyname, gender, city, country)`
- `tokens(token PK, email FK, created_at)`
- `messages(id PK, from_email, to_email, content, created_at)`

---

## 10. Request Flow (End-to-end)

1. HTTP request arrives at a Flask route (`server.py`).
2. Route extracts token from `Authorization` header and inputs from URL/JSON.
3. Route calls `AuthUserAPI` or `MessageAPI`.
4. Use-case implementation validates scenarios and uses outbound repo ports.
5. `SQLiteRepo` executes persistence via `database_helper.py` against `database.db`.
6. Result returns to route; route wraps it in JSON envelope and responds.

---

## 11. Git hygiene

Add to `.gitignore`:

```gitignore
# SQLite DB runtime files
*.db
*.sqlite
*.sqlite3

# Python caches
__pycache__/
*.pyc

# Environment
.env

# IDE
.vscode/
.idea/
```

---

## 12. Notes for demo defense

- Explain why `database_helper.py` contains SQL-only CRUD (separation of concerns; per lab guidance).
- Explain why ports are defined in core: stable contracts, adapters are replaceable.
- Explain why inbound ports are split (AuthUserAPI vs MessageAPI): avoids fat interface, matches feature boundaries.
- Explain how you would test the core: inject fake repos into services without needing a real DB.
