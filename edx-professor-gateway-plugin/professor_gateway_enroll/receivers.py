import json
import logging

import requests
from django.conf import settings
from django.dispatch import receiver

from openedx_events.learning.signals import STUDENT_REGISTRATION_COMPLETED
from common.djangoapps.student.models import UserProfile

logger = logging.getLogger(__name__)

PROFESSOR_PROFESSION_VALUE = "professor"  # EXTRA_FIELD_OPTIONS choices are lower-cased on save


@receiver(STUDENT_REGISTRATION_COMPLETED)
def maybe_grant_professor(sender, user, **kwargs):
    """If the new user picked "Professor" at signup, auto-grant course creator status.

    Calls CMS's internal grant endpoint directly over HTTP instead of dispatching
    a Celery task by name: `send_task()` ignores CELERY_TASK_ALWAYS_EAGER and
    requires a separate worker process consuming the CMS queue (not present in
    `tutor dev`), and even where a worker exists, this specific dispatch-by-name
    pattern has been observed to crash because the CMS-only course_creators app
    isn't installed in the LMS process. An internal HTTP call runs the grant
    code in the CMS process itself, where everything it needs is actually
    loaded -- no worker, no cross-process import.
    """
    profile = UserProfile.objects.get(user_id=user.id)
    role = json.loads(profile.meta or "{}").get("profession")
    if role != PROFESSOR_PROFESSION_VALUE:
        return

    url = f"{settings.PROFESSOR_GATEWAY_CMS_INTERNAL_URL}/professor-gateway-creator/api/grant/"
    try:
        response = requests.post(
            url,
            data={"user_id": user.id},
            headers={"X-Internal-Token": settings.PROFESSOR_GATEWAY_INTERNAL_SECRET},
            timeout=5,
        )
        response.raise_for_status()
    except requests.RequestException:
        # Don't let a CMS hiccup break registration for the user; log loudly
        # so it's visible instead of silently missing a grant.
        logger.exception("Failed to grant course-creator status to user_id=%s via CMS internal API", user.id)
