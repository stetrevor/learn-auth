from contextlib import asynccontextmanager
from typing import Annotated

from authz import RequireNotePermission
from database import Base, engine, get_db
from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from models import Note
from pydantic import BaseModel
from settings import settings
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

MAX_NOTES_PER_USER = 10
SYSTEM_USER_ID = "system"


async def ensure_system_note(db: AsyncSession) -> None:
    existing = await db.scalar(
        select(Note.id).where(Note.user_id == SYSTEM_USER_ID).limit(1)
    )
    if existing is None:
        db.add(
            Note(
                user_id=SYSTEM_USER_ID,
                title="Architecture Overview (Cerbos Policy Demo)",
                content=(
                    "This public note is owned by 'system'. Cerbos allows any authenticated "
                    "user to read it (is_public == true), but blocks Edit and Delete with "
                    "403 Forbidden because author_id != principal.id."
                ),
                is_public=True,
            )
        )
        await db.commit()


async def ensure_user_starter_note(db: AsyncSession, user_id: str) -> None:
    user_note_count = await db.scalar(
        select(func.count(Note.id)).where(Note.user_id == user_id)
    )
    if (user_note_count or 0) == 0:
        db.add(
            Note(
                user_id=user_id,
                title="Welcome to Your Demo Workspace",
                content=(
                    "You own this private note—try editing or deleting it, or create a new note. "
                    "Then try editing the amber-badged public note to see Cerbos deny unauthorized writes."
                ),
                is_public=False,
            )
        )
        await db.commit()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create database tables and seed the read-only public system note on startup
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSession(engine) as db:
        await ensure_system_note(db)

    yield

    await engine.dispose()


app = FastAPI(lifespan=lifespan)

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
    is_public: bool = False


class NoteUpdate(BaseModel):
    title: str
    content: str
    is_public: bool = False


# 1. LIST (Returns notes owned by user OR marked public)
@app.get("/notes")
async def list_notes(
    x_user_id: Annotated[str | None, Header(alias="X-Authenticated-User-Id")] = None,
    db: AsyncSession = Depends(get_db),
):
    if not x_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing user identity"
        )

    await ensure_user_starter_note(db, x_user_id)

    query = (
        select(Note)
        .where(or_(Note.user_id == x_user_id, Note.is_public.is_(True)))
        .order_by(Note.id.desc())
    )
    result = await db.execute(query)
    notes = result.scalars().all()
    return {"notes": notes}


# 2. CREATE
@app.post("/notes", status_code=status.HTTP_201_CREATED)
async def create_note(
    payload: NoteCreate,
    x_user_id: Annotated[str | None, Header(alias="X-Authenticated-User-Id")] = None,
    db: AsyncSession = Depends(get_db),
):
    if not x_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing user identity"
        )

    current_count = await db.scalar(
        select(func.count(Note.id)).where(Note.user_id == x_user_id)
    )
    if (current_count or 0) >= MAX_NOTES_PER_USER:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Note limit reached ({MAX_NOTES_PER_USER} max per account).",
        )

    new_note = Note(
        user_id=x_user_id,
        title=payload.title,
        content=payload.content,
        is_public=payload.is_public,
    )
    db.add(new_note)
    await db.commit()
    await db.refresh(new_note)
    return {"status": "created", "note": new_note}


# 3. READ (Cerbos evaluates: is_public == true OR author_id == principal.id)
@app.get("/notes/{note_id}")
async def get_note(note: Annotated[Note, Depends(RequireNotePermission("read"))]):
    return {"note": note}


# 4. UPDATE (Cerbos evaluates: author_id == principal.id)
@app.put("/notes/{note_id}")
async def update_note(
    payload: NoteUpdate,
    note: Annotated[Note, Depends(RequireNotePermission("update"))],
    db: AsyncSession = Depends(get_db),
):
    note.title = payload.title
    note.content = payload.content
    note.is_public = payload.is_public
    await db.commit()
    await db.refresh(note)
    return {"status": "updated", "note": note}


# 5. DELETE (Cerbos evaluates: author_id == principal.id)
@app.delete("/notes/{note_id}")
async def delete_note(
    note: Annotated[Note, Depends(RequireNotePermission("delete"))],
    db: AsyncSession = Depends(get_db),
):
    await db.delete(note)
    await db.commit()
    return {"status": "deleted", "note_id": note.id}


@app.get("/health", status_code=status.HTTP_200_OK, tags=["health"])
async def health() -> dict[str, str]:
    return {"status": "ok"}
