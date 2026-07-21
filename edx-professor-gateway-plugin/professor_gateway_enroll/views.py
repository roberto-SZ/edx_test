import json

import stripe
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.http import HttpResponse, HttpResponseBadRequest
from django.views.decorators.csrf import csrf_exempt
from opaque_keys.edx.keys import CourseKey
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from common.djangoapps.course_modes.models import CourseMode
from common.djangoapps.student.models import CourseEnrollment
from edx_rest_framework_extensions.auth.jwt.authentication import JwtAuthentication
from edx_rest_framework_extensions.auth.session.authentication import SessionAuthenticationAllowInactiveUser

PROCESSED_STRIPE_EVENT_CACHE_PREFIX = "professor_gateway:stripe_event:"
PROCESSED_STRIPE_EVENT_TTL_SECONDS = 60 * 60 * 24 * 7


class CheckoutView(APIView):
    """Creates a Stripe Checkout session for a paid (verified-mode) course."""

    authentication_classes = [JwtAuthentication, SessionAuthenticationAllowInactiveUser]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        course_id = request.data.get("course_id")
        if not course_id:
            return Response({"error": "course_id is required"}, status=400)

        try:
            course_key = CourseKey.from_string(course_id)
        except Exception:
            return Response({"error": "invalid course_id"}, status=400)

        verified_mode = CourseMode.verified_mode_for_course(course_key)
        if verified_mode is None or not verified_mode.min_price:
            return Response({"error": "course has no paid mode"}, status=400)

        stripe.api_key = settings.STRIPE_SECRET_KEY
        session = stripe.checkout.Session.create(
            mode="payment",
            payment_method_types=["card"],
            line_items=[{
                "price_data": {
                    "currency": verified_mode.currency,
                    "unit_amount": int(verified_mode.min_price) * 100,
                    "product_data": {"name": str(course_key)},
                },
                "quantity": 1,
            }],
            success_url=settings.STRIPE_CHECKOUT_SUCCESS_URL,
            cancel_url=settings.STRIPE_CHECKOUT_CANCEL_URL,
            metadata={"user_id": str(request.user.id), "course_id": str(course_key)},
        )
        return Response({"checkout_url": session.url})


@csrf_exempt
def stripe_webhook(request):
    """Stripe calls this on checkout completion; enrolls the student in verified mode.

    Guards against Stripe's at-least-once webhook delivery by recording
    processed event ids in cache before enrolling.
    """
    payload = request.body
    sig_header = request.META.get("HTTP_STRIPE_SIGNATURE", "")

    try:
        event = stripe.Webhook.construct_event(payload, sig_header, settings.STRIPE_WEBHOOK_SECRET)
    except (ValueError, stripe.error.SignatureVerificationError):
        return HttpResponseBadRequest("invalid payload or signature")

    if event["type"] == "checkout.session.completed":
        event_id = event["id"]
        cache_key = f"{PROCESSED_STRIPE_EVENT_CACHE_PREFIX}{event_id}"
        if cache.add(cache_key, "1", timeout=PROCESSED_STRIPE_EVENT_TTL_SECONDS):
            metadata = event["data"]["object"].get("metadata", {})
            user = get_user_model().objects.get(id=metadata["user_id"])
            course_key = CourseKey.from_string(metadata["course_id"])
            CourseEnrollment.enroll(user, course_key, mode="verified", check_access=True)

    return HttpResponse(status=200)
