import os
from typing import Annotated
from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from cerbos.sdk.client import AsyncCerbosClient
from cerbos.sdk.model import Principal, Resource

from database import get_db
from models import Note

CERBOS_HOST = os.getenv("CERBOS_HOST", "http://cerbos:3592")
cerbos_client = AsyncCerbosClient(CERBOS_HOST, tls_verify=False)


class RequireNotePermission:
    def __init__(self, action: str):
        self.action = action

    async def __call__(
        self,
        note_id: int,
        x_user_id: Annotated[
            str | None, Header(alias="X-Authenticated-User-Id")
        ] = None,
        db: AsyncSession = Depends(get_db),
    ) -> Note:
        if not x_user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing user identity"
            )

        # 1. Fetch record from PostgreSQL
        note = await db.get(Note, note_id)
        if not note:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Note not found"
            )

        # 2. Build Cerbos payload
        principal = Principal(id=x_user_id, roles={"user"})
        resource = Resource(
            id=str(note.id),
            kind="note",
            attr={
                # Match the exact attribute key used in your note.yaml
                "author_id": note.user_id,
                "user_id": note.user_id,
                "is_public": note.is_public,
            },
        )

        # 3. Query Cerbos PDP
        is_allowed = await cerbos_client.is_allowed(self.action, principal, resource)
        if not is_allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Forbidden: Cannot {self.action} this note",
            )

        return note
