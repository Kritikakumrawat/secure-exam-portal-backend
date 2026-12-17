# Exam Portal Backend

A beginner-friendly Express.js authentication API for an exam portal. It uses SQLite, bcrypt password hashing, Multer image uploads, and backend-only login attempt counting.

## Features

- Register users with a hashed password.
- Log in with email, password and an optional JPG/JPEG/PNG photo.
- Record every login attempt with IP address and user-agent.
- Lock an account after the fifth failed password attempt.
- Block locked accounts.
- Reset failed attempts after a successful login.
- Read login history and account lock status.

## Technology and packages

- **Node.js / Express.js**: Runs the API and simple routes.
- **better-sqlite3**: Stores users and audit records in SQLite.
- **bcrypt**: Hashes passwords and compares entered passwords safely.
- **jsonwebtoken**: Creates one-hour login tokens for protected dashboard APIs.
- **cors**: Allows the separate React frontend to call the API.
- **Multer**: Accepts and saves optional image uploads.
- **dotenv**: Loads environment values from `.env`.

## Folder structure

```text
exam-portal-backend/
├── config/database.js       # Opens SQLite and runs the schema
├── controllers/authController.js
├── database/schema.sql      # Users and login attempts tables
├── middleware/upload.js     # Multer image configuration
├── middleware/authenticate.js # Verifies dashboard JWTs
├── middleware/errorHandler.js
├── routes/authRoutes.js
├── uploads/                 # Uploaded images
├── server.js                # Express entry point
├── .env.example
└── README.md
```

## Installation

1. Install Node.js 18 or newer.
2. Open this folder in a terminal.
3. Run `npm install`.
4. Copy `.env.example` to `.env`.
5. Run `npm start`.

The API runs at `http://localhost:5000`.

## Environment setup

```env
PORT=5000
DB_PATH=database/exam-portal.db
UPLOAD_DIR=uploads
JWT_SECRET=replace-with-a-long-random-secret
```

`DB_PATH` is relative to the backend folder. The SQLite database and `uploads` folder are created automatically.
Use a long, random value for `JWT_SECRET`. Never commit the real secret.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Authenticate and save an optional photo |
| GET | `/api/auth/user/:userId` | Read a user's profile details (JWT required) |
| GET | `/api/auth/attempts/:userId` | Read a user's login history (JWT required) |
| GET | `/api/auth/lock-status/:email` | Read failed attempts and lock status (JWT required) |

Login and registration use `multipart/form-data` fields: `full_name`, `email`, `password`, and optional `user_image`.

Successful login returns a one-hour JWT. Send it to protected endpoints in the
`Authorization: Bearer <token>` header.

The login response for an incorrect password includes `attemptsRemaining`. The account locks on the fifth failed password attempt (`failed_attempts > 4`), as specified by the assignment.

## Testing

Use Postman or curl. Example registration:

```bash
curl -X POST http://localhost:5000/api/auth/register ^
  -F "full_name=Test User" ^
  -F "email=test@example.com" ^
  -F "password=secret123"
```

Then test login:

```bash
curl -X POST http://localhost:5000/api/auth/login ^
  -F "email=test@example.com" ^
  -F "password=wrong123"
```

Repeat the incorrect login five times to verify locking. Check history with `GET /api/auth/attempts/1`.

## How it works

- **Password hashing:** bcrypt converts a password into a salted hash. The original password is never saved.
- **SQLite:** `users` stores account data and `login_attempts` stores audit records.
- **Attempt tracking:** every login attempt inserts an audit row with IP and user-agent.
- **Locking:** a failed password increments `failed_attempts`. The fifth failure sets `is_locked` to true.
- **Unlock behavior:** a successful login resets failed attempts and sets `is_locked` to false. A currently locked account is blocked, so an administrator must unlock it outside this simple API.

## Screenshots

Add Postman/API screenshots here after testing.

## Future improvements

- Add administrator-only unlock and password reset endpoints.
- Add refresh tokens and server-side session revocation.
- Add rate limiting and security headers.
