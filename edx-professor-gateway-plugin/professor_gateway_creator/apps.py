from django.apps import AppConfig

from edx_django_utils.plugins.constants import PluginURLs, PluginSettings


class ProfessorGatewayCreatorConfig(AppConfig):
    name = "professor_gateway_creator"
    verbose_name = "Professor Gateway: Course Creator Auto-Grant (CMS)"

    plugin_app = {
        PluginURLs.CONFIG: {
            "cms.djangoapp": {
                PluginURLs.NAMESPACE: "professor_gateway_creator",
                PluginURLs.REGEX: r"^professor-gateway-creator/api/",
                PluginURLs.RELATIVE_PATH: "urls",
            },
        },
        PluginSettings.CONFIG: {
            "cms.djangoapp": {
                "common": {PluginSettings.RELATIVE_PATH: "settings.common"},
            },
        },
    }
