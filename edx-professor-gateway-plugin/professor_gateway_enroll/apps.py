from django.apps import AppConfig

from edx_django_utils.plugins.constants import PluginURLs, PluginSettings


class ProfessorGatewayEnrollConfig(AppConfig):
    name = "professor_gateway_enroll"
    verbose_name = "Professor Gateway: Registration Hook + Paid Enrollment (LMS)"

    plugin_app = {
        PluginURLs.CONFIG: {
            "lms.djangoapp": {
                PluginURLs.NAMESPACE: "professor_gateway_enroll",
                PluginURLs.REGEX: r"^professor-gateway/api/",
                PluginURLs.RELATIVE_PATH: "urls",
            },
        },
        PluginSettings.CONFIG: {
            "lms.djangoapp": {
                "common": {PluginSettings.RELATIVE_PATH: "settings.common"},
            },
        },
    }

    def ready(self):
        from . import receivers  # noqa: F401  (registers the signal receiver)
        self._patch_paragon_theme_defaults()
        self._patch_logout_redirect()

    @staticmethod
    def _patch_paragon_theme_defaults():
        """Adds the missing "defaults" map to MFE_CONFIG["PARAGON_THEME_URLS"].

        The "indigo" theme plugin sets a light+dark "variants" map but no
        "defaults" map -- and every MFE's own automatic dark/light selection
        (via `prefers-color-scheme`) needs "defaults" to know which variant
        key means "the dark one" vs "the light one". Without it every MFE
        silently falls back to its own locally-bundled light theme regardless
        of OS dark mode.

        Tried removing "dark" from "variants" entirely instead (single-theme
        deployment, no toggle possible anywhere) -- confirmed BROKE
        frontend-app-account and frontend-app-profile outright (blank black
        screen, uncaught render error). Those two apps' own bespoke
        theme-toggle-button component reads `variants.dark`/`defaults.dark`
        directly with no null-check, so removing "dark" from site config
        crashes their render tree instead of hiding the toggle gracefully.
        Reverted back to keeping both variants + both defaults, the last
        confirmed-working state, until/unless those specific apps get
        vendored and their toggle component patched directly.

        This can't be a plain ENV_PATCHES settings-file line: indigo's own
        patch does a full `MFE_CONFIG["PARAGON_THEME_URLS"] = {...}`
        reassignment, not a merge, and it happens to run after ours in
        generated settings.py, silently wiping out anything added earlier in
        the same file. AppConfig.ready() runs once the whole settings
        module -- including every plugin's patches, in whatever order -- has
        already finished executing, so it's the one place guaranteed to have
        the last word regardless of patch ordering.
        """
        from django.conf import settings

        theme_urls = getattr(settings, "MFE_CONFIG", {}).get("PARAGON_THEME_URLS")
        if isinstance(theme_urls, dict):
            theme_urls.setdefault("defaults", {}).update({"light": "light", "dark": "dark"})

    @staticmethod
    def _patch_logout_redirect():
        """Makes "Sign Out" land back on OUR authn login page, not the bare
        LMS homepage.

        `MFE_CONFIG["LOGOUT_URL"]` is what every MFE's "Sign Out" link
        (`getConfig().LOGOUT_URL`, see @edx/frontend-component-header's
        AuthenticatedUserDropdown) points its href at -- served site-wide via
        the same `/api/mfe_config/v1` endpoint the theme patch above uses.
        By default it's plain "<LMS>/logout" with no redirect target, so
        edx-platform's own LogoutView (openedx/core/djangoapps/user_authn/
        views/logout.py) falls through to its hardcoded `default_target =
        '/'` -- the vanilla, un-branded LMS homepage (with its own legacy
        light/dark controls) instead of our authn app.

        That same view already supports a `?redirect_url=` query param
        (validated via `is_safe_login_or_logout_redirect` against
        `LOGIN_REDIRECT_WHITELIST`, which already includes
        "apps.local.openedx.io:1999" -- confirmed via the running LMS
        settings) -- so appending it here, in the one shared config
        endpoint, redirects every MFE's Sign Out consistently to our authn
        login page, still going through LMS's real /logout view first (so
        the session/cookies actually get cleared, not skipped).
        """
        from urllib.parse import quote

        from django.conf import settings

        mfe_config = getattr(settings, "MFE_CONFIG", {})
        logout_url = mfe_config.get("LOGOUT_URL")
        if not logout_url or "redirect_url=" in logout_url:
            return
        authn_login_url = "http://apps.local.openedx.io:1999/authn/login"
        separator = "&" if "?" in logout_url else "?"
        mfe_config["LOGOUT_URL"] = f"{logout_url}{separator}redirect_url={quote(authn_login_url, safe='')}"
