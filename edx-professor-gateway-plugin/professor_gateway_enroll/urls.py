from django.urls import path

from . import views

app_name = "professor_gateway_enroll"

urlpatterns = [
    path("checkout/", views.CheckoutView.as_view(), name="checkout"),
    path("stripe-webhook/", views.stripe_webhook, name="stripe_webhook"),
]
