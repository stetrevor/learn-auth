import os

from fastapi import Depends, FastAPI
from starlette.middleware.cors import CORSMiddleware
from supertokens_python import get_all_cors_headers
from supertokens_python.framework.fastapi import get_middleware
from supertokens_python.recipe.session import SessionContainer
from supertokens_python.recipe.session.framework.fastapi import verify_session

import supertokens

app = FastAPI()

app.add_middleware(get_middleware())

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        os.getenv("WEBSITE_DOMAIN"),
    ],  # Must match website_domain exactly
    # allow_origin_regex=os.getenv(
    #     "CORS_ALLOW_ORIGIN_REGEX", r"^https?:\/\/learn-auth\.localhost(:\d+)?$"
    # ),  # Optional: Use regex for more flexible matching
    allow_credentials=True,
    allow_methods=["GET", "PUT", "POST", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["Content-Type"] + get_all_cors_headers(),
)


@app.get("/")
async def root():
    return {
        "WEBSITE_DOMAIN": os.getenv("WEBSITE_DOMAIN"),
        "CORS_ALLOW_ORIGIN_REGEX": os.getenv("CORS_ALLOW_ORIGIN_REGEX"),
    }


@app.get("/api/test-connection")
async def test_connection(session: SessionContainer = Depends(verify_session())):
    # If the code reaches here, the user is fully authenticated
    user_id = session.get_user_id()

    return {
        "status": "success",
        "message": "You successfully hit a protected backend route!",
        "supertokens_user_id": user_id,
    }
