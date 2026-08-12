def plugin_settings(settings):
    # Config-only role picker at signup: reuses the built-in "profession"
    # registration field, no Authn MFE fork needed.
    settings.REGISTRATION_EXTRA_FIELDS = {
        **getattr(settings, "REGISTRATION_EXTRA_FIELDS", {}),
        "profession": "required",
    }
    settings.EXTRA_FIELD_OPTIONS = {
        **getattr(settings, "EXTRA_FIELD_OPTIONS", {}),
        "profession": ["Student", "Professor"],
    }

    # STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET / STRIPE_CHECKOUT_SUCCESS_URL /
    # STRIPE_CHECKOUT_CANCEL_URL are injected directly into the settings module
    # by the tutor-plugins/professor_gateway.py ENV_PATCH — nothing to do here.

    # Must match professor_gateway_creator's setting of the same name (CMS side).
    settings.PROFESSOR_GATEWAY_INTERNAL_SECRET = getattr(
        settings, "PROFESSOR_GATEWAY_INTERNAL_SECRET", "dev-only-shared-secret-change-me",
    )
    # Internal Docker-network URL for CMS -- overridable via ENV_PATCH per deployment.
    settings.PROFESSOR_GATEWAY_CMS_INTERNAL_URL = getattr(
        settings, "PROFESSOR_GATEWAY_CMS_INTERNAL_URL", "http://cms:8000",
    )
