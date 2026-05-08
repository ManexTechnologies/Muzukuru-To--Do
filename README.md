# Muzukuru (FastAPI + React)

Small full-stack example with JWT authentication.

- **Backend:** FastAPI (SQLite + SQLAlchemy, bcrypt password hashing, JWT with PyJWT)
- **Frontend:** React (Vite + TypeScript)

## Features

- Register: `POST /register` → returns a JWT access token
- Login: `POST /login` → returns a JWT access token
- Protected endpoint: `GET /protected` (requires `Authorization: Bearer <token>`)

## Prerequisites

- Python 3.10+
- Node.js 18+

## Backend

### 1) Install

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

### 2) Run

```bash
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Backend base URL: **http://127.0.0.1:8000**

### API

#### Register

`POST /register`

Request:

```json
{
  "username": "alice",
  "password": "secret"
}
```

Response:

```json
{
  "access_token": "<jwt>",
  "token_type": "bearer"
}
```

#### Login

`POST /login`

Request:

```json
{
  "username": "alice",
  "password": "secret"
}
```

Response:

```json
{
  "access_token": "<jwt>",
  "token_type": "bearer"
}
```

#### Protected

`GET /protected`

Headers:

- `Authorization: Bearer <jwt>`

Response:

```json
{
  "message": "You are authenticated",
  "username": "alice"
}
```

If the token is missing/invalid/expired, the API returns **401** with:

```json
{ "detail": "Invalid or expired token" }
```

## Frontend

### 1) Install

```bash
cd frontend
npm install
```

### 2) Run (dev)

```bash
npm run dev
```

Frontend dev server: **http://localhost:3000**

## How authentication works

1. Frontend stores the returned JWT in `localStorage` under the key `token`.
2. When a token exists, the app calls:
   - `GET /protected`
   - with header: `Authorization: Bearer <token>`
3. If the backend returns **401**, the frontend clears `localStorage.token` and shows a login message.

## Configuration notes

- Backend CORS allows these origins by default:
  - `http://localhost:3000`
  - `http://127.0.0.1:3000`
- Frontend currently uses a hardcoded API base URL:
  - `http://127.0.0.1:8000`

## Logs

Backend writes to `app.log` using a rotating file handler.

