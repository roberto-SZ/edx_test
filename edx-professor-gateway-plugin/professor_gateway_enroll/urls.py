from django.urls import path

from . import views

app_name = "professor_gateway_enroll"

urlpatterns = [
    path("checkout/", views.CheckoutView.as_view(), name="checkout"),
    path("stripe-webhook/", views.stripe_webhook, name="stripe_webhook"),
    path("enrollment-track/", views.EnrollmentTrackView.as_view(), name="enrollment_track"),
    path("certificate-design/", views.CertificateDesignView.as_view(), name="certificate_design"),
    path("theme-sync.js", views.theme_sync_js, name="theme_sync_js"),
    path("studio-theme.css", views.studio_theme_css, name="studio_theme_css"),
]
