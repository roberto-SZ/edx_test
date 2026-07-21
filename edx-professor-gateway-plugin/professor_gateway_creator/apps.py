from django.apps import AppConfig


class ProfessorGatewayCreatorConfig(AppConfig):
    name = "professor_gateway_creator"
    verbose_name = "Professor Gateway: Course Creator Auto-Grant (CMS)"

    # get_plugin_apps() (edx_django_utils.plugins) only includes apps that
    # define this attribute -- being registered under the cms.djangoapp entry
    # point group alone is not enough. No URLs/settings needed, so this is
    # deliberately empty; its presence (not its contents) is what matters.
    plugin_app = {}
