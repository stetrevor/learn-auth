import os

from supertokens_python import InputAppInfo, SupertokensConfig, init
from supertokens_python.recipe import emailpassword, session, dashboard

init(
    app_info=InputAppInfo(
        app_name=os.environ.get("SUPERTOKENS_APP_NAME"),  # Your app name
        api_domain=os.environ.get(
            "SUPERTOKENS_AUTHN_SERVICE_ORIGIN"
        ),  # Your FastAPI URL
        website_domain=os.environ.get(
            "SUPERTOKENS_LEARN_AUTH_CLIENT_ORIGIN"
        ),  # Your React URL
        api_base_path="/auth",
        website_base_path="/auth",  # The base path for the website
    ),
    supertokens_config=SupertokensConfig(
        # Using the environment variables from your .env
        connection_uri=os.environ.get("SUPERTOKENS_CONNECTION_URI"),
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
