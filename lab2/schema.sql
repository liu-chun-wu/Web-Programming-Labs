-- Suggested schema for Lab02 (SQLite)
-- Note: kept as comments/placeholders; adjust as needed during implementation.

-- Users
-- CREATE TABLE IF NOT EXISTS users (
--   email TEXT PRIMARY KEY,
--   password_hash TEXT NOT NULL,
--   firstname TEXT NOT NULL,
--   familyname TEXT NOT NULL,
--   gender TEXT NOT NULL,
--   city TEXT NOT NULL,
--   country TEXT NOT NULL
-- );

-- Tokens
-- CREATE TABLE IF NOT EXISTS tokens (
--   token TEXT PRIMARY KEY,
--   email TEXT NOT NULL REFERENCES users(email),
--   created_at DATETIME DEFAULT CURRENT_TIMESTAMP
-- );

-- Messages
-- CREATE TABLE IF NOT EXISTS messages (
--   id INTEGER PRIMARY KEY AUTOINCREMENT,
--   from_email TEXT NOT NULL REFERENCES users(email),
--   to_email TEXT NOT NULL REFERENCES users(email),
--   content TEXT NOT NULL,
--   created_at DATETIME DEFAULT CURRENT_TIMESTAMP
-- );
