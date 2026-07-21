import json

from celery import current_app
from django.dispatch import receiver

from openedx_events.learning.signals import STUDENT_REGISTRATION_COMPLETED
from common.djangoapps.student.models import UserProfile

PROFESSOR_PROFESSION_VALUE = "professor"  # EXTRA_FIELD_OPTIONS choices are lower-cased on save


@receiver(STUDENT_REGISTRATION_COMPLETED)
def maybe_grant_professor(sender, user, **kwargs):
    """If the new user picked "Professor" at signup, auto-grant course creator status.

    Dispatches by task name into the cms-worker queue instead of importing
    CMS-only code directly, since CMS's Django apps aren't loaded in this
    (LMS) process.
    """
    profile = UserProfile.objects.get(user_id=user.id)
    role = json.loads(profile.meta or "{}").get("profession")
    if role == PROFESSOR_PROFESSION_VALUE:
        current_app.send_task(
            "professor_gateway_creator.tasks.grant_course_creator_status",
            args=[user.id],
            queue="edx.cms.core.default",
        )
