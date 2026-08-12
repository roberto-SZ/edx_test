from django.urls import path

from . import views

app_name = "professor_gateway_creator"

urlpatterns = [
    path("grant/", views.grant_course_creator, name="grant"),
]
