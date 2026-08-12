"""
Internal-only endpoint that grants course-creator status. Called directly
by the LMS registration signal receiver (professor_gateway_enroll) over the
Docker-internal network, instead of routing through Celery.

Why not Celery: `send_task()`-by-name requires a *separate* worker process
consuming the target queue -- `tutor dev` doesn't run one by default, and
even where it does, dispatching by name from a process that never imported
this app (LMS) has proven to crash outright (see project docs). Calling this
view runs entirely inside the CMS process, where professor_gateway_creator
and course_creators are actually installed -- no cross-process handoff needed.
"""
import hmac

from django.conf import settings
from django.contrib.auth import get_user_model
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from cms.djangoapps.course_creators.views import add_user_with_status_granted

SERVICE_ACCOUNT_USERNAME = "internal_service"


@csrf_exempt
@require_POST
def grant_course_creator(request):
    shared_secret = getattr(settings, "PROFESSOR_GATEWAY_INTERNAL_SECRET", "")
    provided = request.META.get("HTTP_X_INTERNAL_TOKEN", "")
    if not shared_secret or not hmac.compare_digest(shared_secret, provided):
        return JsonResponse({"error": "forbidden"}, status=403)

    user_id = request.POST.get("user_id")
    if not user_id:
        return JsonResponse({"error": "user_id is required"}, status=400)

    User = get_user_model()
    try:
        target_user = User.objects.get(id=user_id)
        caller = User.objects.get(username=SERVICE_ACCOUNT_USERNAME, is_staff=True)
    except User.DoesNotExist:
        return JsonResponse({"error": "user not found"}, status=404)

    add_user_with_status_granted(caller, target_user)
    return JsonResponse({"granted": True, "user_id": user_id})
