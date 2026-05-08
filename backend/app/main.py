from __future__ import annotations

import logging

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from starlette.status import HTTP_401_UNAUTHORIZED


from .auth import (
    create_access_token,
    decode_and_validate_token,
    get_user_by_username,
    hash_password,
    verify_password,
)
from .config import settings
from .db import Base, SessionLocal, engine
from .logging_config import setup_logging
from .models import User
from .schemas import LoginRequest, ProtectedResponse, RegisterRequest, TokenResponse

logger = logging.getLogger(__name__)

setup_logging()

app = FastAPI(title="Muzukuru ToDo API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    Base.metadata.create_all(bind=engine)


def get_db() -> Session:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def require_bearer_token(authorization: str | None = Header(default=None)) -> str:
    if not authorization:
        raise HTTPException(status_code=HTTP_401_UNAUTHORIZED, detail="Missing Authorization header")
    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise HTTPException(status_code=HTTP_401_UNAUTHORIZED, detail="Invalid Authorization header")
    token = parts[1]
    return decode_and_validate_token(token)


@app.post("/register", response_model=TokenResponse)
def register(req: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    logger.info("register username=%s", req.username)

    existing = get_user_by_username(db, req.username)
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    user = User(username=req.username, password_hash=hash_password(req.password))
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.username)
    return TokenResponse(access_token=token)


@app.post("/login", response_model=TokenResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    logger.info("login username=%s", req.username)

    user = get_user_by_username(db, req.username)
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_access_token(subject=user.username)
    return TokenResponse(access_token=token)


@app.get("/protected", response_model=ProtectedResponse)
def protected(username: str = Depends(require_bearer_token)) -> ProtectedResponse:
    logger.info("protected accessed by username=%s", username)
    return ProtectedResponse(message="You are authenticated", username=username)


@app.exception_handler(Exception)
def handle_unexpected_exceptions(request, exc: Exception):  # type: ignore[no-untyped-def]
    logger.exception("Unhandled error: %s", exc)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})




