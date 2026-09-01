from setuptools import setup, find_packages

setup(
    name="edx-professor-gateway-plugin",
    version="0.1.0",
    packages=find_packages(),
    install_requires=["stripe"],
    entry_points={
        "cms.djangoapp": [
            "professor_gateway_creator = professor_gateway_creator.apps:ProfessorGatewayCreatorConfig",
        ],
        "lms.djangoapp": [
            "professor_gateway_enroll = professor_gateway_enroll.apps:ProfessorGatewayEnrollConfig",
            "professor_gateway_admin = professor_gateway_admin.apps:ProfessorGatewayAdminConfig",
        ],
    },
)
