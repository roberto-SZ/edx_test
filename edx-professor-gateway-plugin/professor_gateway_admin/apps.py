from django.apps import AppConfig

from edx_django_utils.plugins.constants import PluginURLs


class ProfessorGatewayAdminConfig(AppConfig):
    """The main-admin / sub-admin roster -- a Tier 1 Django Plugin App.

    Lives entirely outside edx-platform's own source tree (this whole
    directory is a separate installed Python package, discovered by
    Django's plugin system via the `plugin_app` block below -- see
    professor_gateway_enroll/apps.py for the fuller explanation of why
    that means zero merge risk at upgrade time, only an API-compatibility
    check).

    Deliberately its own plugin app, not folded into professor_gateway_enroll:
    that one is about a single course's self-service settings (course staff
    scope); this one is about who is allowed to administer the whole
    platform (site-wide scope). Different permission model, different
    blast radius if something's wrong -- worth keeping the files apart.
    """

    name = "professor_gateway_admin"
    verbose_name = "Professor Gateway: Admin Roster (LMS)"

    plugin_app = {
        PluginURLs.CONFIG: {
            "lms.djangoapp": {
                PluginURLs.NAMESPACE: "professor_gateway_admin",
                PluginURLs.REGEX: r"^professor-gateway-admin/",
                PluginURLs.RELATIVE_PATH: "urls",
            },
        },
    }

    def ready(self):
        self._allow_admin_panel_origin()

    @staticmethod
    def _allow_admin_panel_origin():
        """Whitelists the new Admin Panel MFE's own origin.

        Every app in tutor-mfe's own CORE_MFE_APPS list (authn, dashboard,
        course-authoring, ...) gets CORS/CSRF/redirect entries generated for
        it automatically by the mfe plugin's settings patches. This app is
        NOT one of those -- it's ours, cloned from the plain
        frontend-template-application starter, on a port tutor has never
        heard of (2050) -- so those entries don't exist for it unless we add
        them ourselves, same AppConfig.ready() pattern as the theme/logout
        patches in professor_gateway_enroll/apps.py (last word, regardless
        of what order plugins patch settings in).
        """
        from django.conf import settings

        origin_host = "apps.local.openedx.io:2050"
        origin_url = f"http://{origin_host}"

        whitelist = getattr(settings, "LOGIN_REDIRECT_WHITELIST", None)
        if isinstance(whitelist, list) and origin_host not in whitelist:
            whitelist.append(origin_host)

        cors = getattr(settings, "CORS_ORIGIN_WHITELIST", None)
        if isinstance(cors, list) and origin_url not in cors:
            cors.append(origin_url)

        csrf = getattr(settings, "CSRF_TRUSTED_ORIGINS", None)
        if isinstance(csrf, list) and origin_url not in csrf:
            csrf.append(origin_url)
