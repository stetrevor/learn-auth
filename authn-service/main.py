import os
from urllib.request import Request

from fastapi import Depends, FastAPI, Response, status
from starlette.middleware.cors import CORSMiddleware
from starlette.requests import Request
from supertokens_python import get_all_cors_headers
from supertokens_python.framework.fastapi import get_middleware
from supertokens_python.recipe.session import SessionContainer
from supertokens_python.recipe.session.framework.fastapi import verify_session

import supertokens

from settings import settings

app = FastAPI()

app.add_middleware(get_middleware())

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.learn_auth_client_origin],
    allow_credentials=True,
    allow_methods=["GET", "PUT", "POST", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["Content-Type"] + get_all_cors_headers(),
)


@app.get("/auth/verify-session")
async def verify_session_probe(
    response: Response, session: SessionContainer = Depends(verify_session())
):
    """
    Called by Traefik forwardAuth.
    If the session is invalid, the verify_session dependency raises an exception
    and SuperTokens middleware returns 401 automatically.
    """
    # 200 OK: Expose user ID in response header for Traefik to forward
    response.headers["X-Authenticated-User-Id"] = session.get_user_id()
    return {"status": "authenticated"}
