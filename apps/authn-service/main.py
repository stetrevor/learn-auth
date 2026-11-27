import secrets

from fastapi import Depends, FastAPI, Request, Response, status
from settings import settings
from starlette.middleware.cors import CORSMiddleware
from supertokens import initSupertokens
from supertokens_python import get_all_cors_headers
from supertokens_python.asyncio import list_users_by_account_info
from supertokens_python.framework.fastapi import get_middleware
from supertokens_python.recipe.emailpassword.asyncio import sign_up
from supertokens_python.recipe.emailpassword.interfaces import SignUpOkResult
from supertokens_python.recipe.session import SessionContainer
from supertokens_python.recipe.session.asyncio import create_new_session
from supertokens_python.recipe.session.framework.fastapi import verify_session
from supertokens_python.types.base import AccountInfoInput

DEMO_EMAIL = "demo@trevorops.dev"

initSupertokens()

app = FastAPI()

app.add_middleware(get_middleware())

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.learn_auth_client_origin],
    allow_credentials=True,
    allow_methods=["GET", "PUT", "POST", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["Content-Type"] + get_all_cors_headers(),
)


async def get_or_create_demo_recipe_user_id():
    res = await sign_up("public", DEMO_EMAIL, secrets.token_urlsafe(32))
    if isinstance(res, SignUpOkResult):
        return res.recipe_user_id

    users = await list_users_by_account_info(
        "public", AccountInfoInput(email=DEMO_EMAIL)
    )
    return users[0].login_methods[0].recipe_user_id


@app.post("/auth/demo")
async def demo_login(request: Request):
    """
    Idempotently provisions the recruiter demo user and issues a standard
    SuperTokens session cookie pair.
    """
    recipe_user_id = await get_or_create_demo_recipe_user_id()
    session = await create_new_session(request, "public", recipe_user_id)
    return {
        "status": "authenticated",
        "user_id": session.get_user_id(),
    }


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


@app.get("/health", status_code=status.HTTP_200_OK, tags=["health"])
async def health() -> dict[str, str]:
    return {"status": "ok"}
