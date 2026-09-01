from django.urls import path

from . import views

app_name = "professor_gateway_admin"

urlpatterns = [
    path("api/me/", views.AdminMeView.as_view(), name="admin_me"),
    path("api/admins/", views.AdminRosterView.as_view(), name="admin_roster"),
    path("api/admins/invite/", views.AdminInviteView.as_view(), name="admin_invite"),
    path("api/accept-invite/", views.AdminAcceptInviteView.as_view(), name="admin_accept_invite"),
    path("api/admins/<int:admin_id>/revoke/", views.AdminRevokeView.as_view(), name="admin_revoke"),
]
