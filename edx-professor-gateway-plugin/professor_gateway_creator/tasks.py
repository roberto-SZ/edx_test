from celery import shared_task
from django.contrib.auth import get_user_model

from cms.djangoapps.course_creators.views import add_user_with_status_granted

SERVICE_ACCOUNT_USERNAME = "internal_service"


@shared_task
def grant_course_creator_status(user_id):
    """Grant CourseCreator status to a newly registered professor.

    Runs in the cms-worker process, dispatched by name (no cross-process
    import) from the LMS-side registration signal receiver.
    """
    User = get_user_model()
    target_user = User.objects.get(id=user_id)
    caller = User.objects.get(username=SERVICE_ACCOUNT_USERNAME, is_staff=True)
    add_user_with_status_granted(caller, target_user)
