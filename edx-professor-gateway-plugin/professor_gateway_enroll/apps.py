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

    @staticmethod
    def _patch_paragon_theme_defaults():
        """Adds the missing "defaults" map to MFE_CONFIG["PARAGON_THEME_URLS"].

        The "indigo" theme plugin sets a light+dark "variants" map but no
        "defaults" map -- and every MFE's own automatic dark/light selection
        (via `prefers-color-scheme`) needs "defaults" to know which variant
        key means "the dark one" vs "the light one". Without it every MFE
        silently falls back to its own locally-bundled light theme regardless
        of OS dark mode.

        This can't be a plain ENV_PATCHES settings-file line (tried that
        first): indigo's own patch does a full `MFE_CONFIG["PARAGON_THEME_URLS"]
        = {...}` reassignment, not a merge, and it happens to run after ours
        in generated settings.py, silently wiping out anything added earlier
        in the same file. AppConfig.ready() runs once the whole settings
        module -- including every plugin's patches, in whatever order -- has
        already finished executing, so it's the one place guaranteed to have
        the last word regardless of patch ordering.
        """
        from django.conf import settings

        theme_urls = getattr(settings, "MFE_CONFIG", {}).get("PARAGON_THEME_URLS")
        if isinstance(theme_urls, dict):
            theme_urls.setdefault("defaults", {}).update({"light": "light", "dark": "dark"})
