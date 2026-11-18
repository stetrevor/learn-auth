from settings import settings
from supertokens_python import InputAppInfo, SupertokensConfig, init
from supertokens_python.recipe import dashboard, emailpassword, session


def initSupertokens():
    return init(
        app_info=InputAppInfo(
            app_name=settings.supertokens_app_name,  # Your app name
            api_domain=settings.supertokens_authn_service_origin,  # Your FastAPI URL
            website_domain=settings.supertokens_learn_auth_client_origin,
            api_base_path="/auth",
            website_base_path="/auth",  # The base path for the website
        ),
        supertokens_config=SupertokensConfig(
            # Using the environment variables from your .env
            connection_uri=settings.supertokens_connection_uri,
            api_key=settings.supertokens_api_key,
        ),
        framework="fastapi",
        recipe_list=[
            session.init(
                cookie_domain=settings.cookie_domain,
                cookie_same_site="lax",
                cookie_secure=settings.cookie_secure == "true",
            ),  # Initializes session management
            emailpassword.init(),  # Or thirdpartyemailpassword, etc.
            dashboard.init(),
        ],
        mode="asgi",  # Critical: Tells SuperTokens you are using an ASGI framework
    )
