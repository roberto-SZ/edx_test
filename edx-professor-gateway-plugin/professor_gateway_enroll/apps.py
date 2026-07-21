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
