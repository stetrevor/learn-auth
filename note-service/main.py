from typing import Annotated
from fastapi import FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
import os
from pydantic import BaseModel
from settings import settings

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.learn_auth_client_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class NoteCreate(BaseModel):
    title: str
    content: str


# In-memory storage for testing forwardAuth
notes_db = [
    {
        "id": 1,
        "user_id": "3643ac8b-a710-44c2-872e-840c6e87c57a",
        "title": "First Note",
        "content": "Hello World",
    }
]


@app.get("/notes")
async def list_notes(
    x_user_id: Annotated[str | None, Header(alias="X-Authenticated-User-Id")] = None,
):
    if not x_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing X-Authenticated-User-Id header",
        )
    user_notes = [n for n in notes_db if n["user_id"] == x_user_id]
    return {"user_id": x_user_id, "notes": user_notes}


@app.post("/notes")
async def create_note(
    payload: NoteCreate,
    x_user_id: Annotated[str | None, Header(alias="X-Authenticated-User-Id")] = None,
):
    if not x_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing X-Authenticated-User-Id header",
        )
    note = {
        "id": len(notes_db) + 1,
        "user_id": x_user_id,
        "title": payload.title,
        "content": payload.content,
    }
    notes_db.append(note)
    return {"status": "created", "note": note}
