from django.conf import settings
from django.db import models


class AdminAccount(models.Model):
    """The platform's admin roster -- who is an admin, and who is THE admin.

    This is the whole answer to "can there be more than one admin, with one
    primary who approves/revokes the others": Django's own `is_staff` /
    `is_superuser` flags are flat -- any superuser can edit any other
    superuser's flags through the raw Django Admin, so that hierarchy can't
    be expressed with Django's built-in flags alone. This table is where it
    actually lives: `is_primary` marks the one account allowed to approve or
    revoke anyone else's row, and every check in views.py reads THIS table,
    never `is_superuser`, for that specific question.

    Deliberately does not grant `is_staff`/`is_superuser` on approval --
    "approved" here only means "can use our own admin panel and its API".
    Whether an approved admin should also get raw Django Admin access is a
    separate decision (see AndonAuthShell-era discussion) and, if wanted
    later, is a one-line change in views.py, not a change to this model.
    """

    STATUS_PENDING = "pending"
    STATUS_APPROVED = "approved"
    STATUS_REVOKED = "revoked"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_APPROVED, "Approved"),
        (STATUS_REVOKED, "Revoked"),
    ]

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="admin_account")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_APPROVED)
    is_primary = models.BooleanField(default=False)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+",
    )
    created = models.DateTimeField(auto_now_add=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        app_label = "professor_gateway_admin"

    def __str__(self):
        role = "primary" if self.is_primary else "sub-admin"
        return f"AdminAccount({self.user.username}, {role}, {self.status})"
