import os

from supertokens_python import InputAppInfo, SupertokensConfig, init
from supertokens_python.recipe import emailpassword, session, dashboard

init(
    app_info=InputAppInfo(
        app_name=os.environ.get("APP_NAME", "Learn Auth"),  # Your app name
        api_domain=os.environ.get(
            "API_DOMAIN", "http://localhost:8000"
        ),  # Your FastAPI URL
        website_domain=os.environ.get(
            "WEBSITE_DOMAIN", "http://localhost:5173"
        ),  # Your React URL
        api_base_path="/auth",
        website_base_path="/auth",  # The base path for the website
    ),
    supertokens_config=SupertokensConfig(
        # Using the environment variables from your .env
        connection_uri=os.environ.get(
            "SUPERTOKENS_CONNECTION_URI", "http://supertokens-core:3567"
        ),
        api_key=os.environ.get("SUPERTOKENS_API_KEY"),
    ),
    framework="fastapi",
    recipe_list=[
        session.init(),
        emailpassword.init(),  # Or thirdpartyemailpassword, etc.
        dashboard.init(),
    ],
    mode="asgi",  # Critical: Tells SuperTokens you are using an ASGI framework
)
