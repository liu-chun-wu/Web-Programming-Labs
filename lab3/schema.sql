--SQL file : Here all the data is stored . We always work with CRUD (Create, Read, Upload or Delete)

--  Tables with the correct format of the files .

-- Users Table  : Contains all the information from a user. Note that the email is the primary key because it can not repeat among users. 
CREATE TABLE IF NOT EXISTS users (
  email TEXT PRIMARY KEY,       
  password_hash TEXT NOT NULL,  
  firstname TEXT NOT NULL,
  familyname TEXT NOT NULL,
  gender TEXT NOT NULL,
  city TEXT NOT NULL,
  country TEXT NOT NULL
);

-- Tokens Table : Keeps the information for active sessions 
CREATE TABLE IF NOT EXISTS tokens (
  token TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  -- If we delete the user we also eliminate it's token 
  FOREIGN KEY (email) REFERENCES users(email) ON DELETE CASCADE
);

-- Message Table : Keeps all the data from the wall 
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- For keeping messages in order
  from_email TEXT NOT NULL,
  to_email TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP, -- hour
  FOREIGN KEY (from_email) REFERENCES users(email) ON DELETE CASCADE, --for avoiding messages that don't have real user
  FOREIGN KEY (to_email) REFERENCES users(email) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_messages_to_email ON messages(to_email);
CREATE INDEX IF NOT EXISTS idx_tokens_email ON tokens(email);
