def plugin_settings(settings):
    # Shared secret for the internal LMS -> CMS grant-course-creator call.
    # Same value must be set on the LMS side (professor_gateway_enroll).
    # TODO: move to a real per-deployment secret (env var / vault) before
    # this ever runs anywhere internet-reachable -- fine for now since this
    # endpoint is only reachable on the Docker-internal network.
    settings.PROFESSOR_GATEWAY_INTERNAL_SECRET = getattr(
        settings, "PROFESSOR_GATEWAY_INTERNAL_SECRET", "dev-only-shared-secret-change-me",
    )
