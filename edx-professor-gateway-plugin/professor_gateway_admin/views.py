import re

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils import timezone
from django.utils.crypto import get_random_string
from django.utils.http import base36_to_int, int_to_base36

from common.djangoapps.student.models import UserProfile
from edx_rest_framework_extensions.auth.jwt.authentication import JwtAuthentication
from edx_rest_framework_extensions.auth.session.authentication import SessionAuthenticationAllowInactiveUser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import AdminAccount

User = get_user_model()

# Where the Admin Panel React app itself lives -- the invite email links back
# here (its own "accept invite" page), not to the LMS. Overridable per
# deployment via ENV_PATCH once this has a real domain.
ADMIN_PANEL_BASE_URL = getattr(settings, "PROFESSOR_GATEWAY_ADMIN_PANEL_URL", "http://apps.local.openedx.io:2050")


def _account_for(user):
    return AdminAccount.objects.filter(user=user).first()


def _is_approved(account):
    return bool(account and account.status == AdminAccount.STATUS_APPROVED)


def _is_primary(account):
    return bool(_is_approved(account) and account.is_primary)


def _serialize(account):
    return {
        "id": account.id,
        "username": account.user.username,
        "email": account.user.email,
        "status": account.status,
        "is_primary": account.is_primary,
        "approved_by": account.approved_by.username if account.approved_by else None,
        "created": account.created.isoformat(),
    }


class AdminMeView(APIView):
    """"Admin ли съм, главен ли съм" -- the one check the frontend needs to
    decide what to render. Anyone authenticated can call this; it just
    answers about themselves.
    """

    authentication_classes = [JwtAuthentication, SessionAuthenticationAllowInactiveUser]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        account = _account_for(request.user)
        return Response({
            "is_admin": _is_approved(account),
            "is_primary": _is_primary(account),
            "status": account.status if account else None,
        })


class AdminRosterView(APIView):
    """Full roster -- visible to any approved admin (primary or sub), not
    just the primary. Seeing who else administers the platform is not a
    primary-only power; approving/revoking is (see AdminInviteView /
    AdminRevokeView).
    """

    authentication_classes = [JwtAuthentication, SessionAuthenticationAllowInactiveUser]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not _is_approved(_account_for(request.user)):
            return Response({"error": "not an admin"}, status=403)

        accounts = AdminAccount.objects.select_related("user", "approved_by").order_by("-is_primary", "created")
        return Response({"admins": [_serialize(a) for a in accounts]})


def _unique_username_from_email(email):
    base = re.sub(r"[^a-zA-Z0-9_.-]", "", email.split("@")[0]).lower() or "admin"
    username = base
    suffix = 1
    while User.objects.filter(username=username).exists():
        suffix += 1
        username = f"{base}{suffix}"
    return username


def _create_pending_admin_account(email, primary_user):
    """Creates a brand-new platform account for someone who has never
    registered -- deliberately bypasses the public Student/Professor
    registration form entirely, since neither of those two roles is what an
    invited admin actually is. `is_active=False` until they actually open
    the invite link and set a real password -- the random placeholder
    password set here is never given to anyone.
    """
    target = User.objects.create_user(
        username=_unique_username_from_email(email),
        email=email,
        password=get_random_string(40),
    )
    target.is_active = False
    target.save()
    UserProfile.objects.create(user=target)
    return target


def _send_invite_email(user, primary_user):
    """Reuses Django's own password-reset token generator -- the exact same
    one Open edX's real "forgot password" flow uses (see
    send_password_reset_email_for_user in openedx/core/djangoapps/
    user_authn/views/password_reset.py) -- instead of inventing our own
    token scheme. The token is bound to the user's current password hash +
    a timestamp, so it naturally expires the moment they actually set a
    password, exactly like the real thing.

    Points at OUR OWN accept-invite page (not Open edX's), because
    accepting an admin invite needs to flip AdminAccount.status too, not
    just set a password.
    """
    token = default_token_generator.make_token(user)
    uid = int_to_base36(user.id)
    accept_url = f"{ADMIN_PANEL_BASE_URL}/accept-invite?uid={uid}&token={token}"
    send_mail(
        subject="Покана за администратор — Андон Университет",
        message=(
            f"Здравей, {user.username},\n\n"
            f"{primary_user.username} те покани да станеш администратор "
            f"на платформата на Андон Университет.\n\n"
            f"Задай своя парола тук, за да приемеш поканата:\n{accept_url}\n\n"
            f"Ако не очакваш тази покана, просто игнорирай това писмо."
        ),
        from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@local.openedx.io"),
        recipient_list=[user.email],
        fail_silently=False,
    )


class AdminInviteView(APIView):
    """Invites someone by email -- sets them to "pending", not "approved"
    outright. They only become an approved admin once they actually open
    the emailed link and set a password (see AdminAcceptInviteView). Only
    the primary can invite.

    If the email belongs to an existing platform user (learner, professor,
    whatever), that account is reused as-is -- their existing access is
    untouched while the invite is pending. If nobody has that email yet, a
    brand-new account is created (see _create_pending_admin_account) --
    deliberately NOT by sending them through the public registration form,
    since an invited admin is neither a Student nor a Professor and forcing
    that choice on them would be wrong.
    """

    authentication_classes = [JwtAuthentication, SessionAuthenticationAllowInactiveUser]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if not _is_primary(_account_for(request.user)):
            return Response({"error": "only the primary admin can add admins"}, status=403)

        email = (request.data.get("email") or "").strip()
        if not email:
            return Response({"error": "email is required"}, status=400)

        target = User.objects.filter(email__iexact=email).first()
        created_new_account = False
        if not target:
            target = _create_pending_admin_account(email, request.user)
            created_new_account = True

        existing = _account_for(target)
        if existing and existing.status != AdminAccount.STATUS_REVOKED:
            return Response({"error": "this user is already an admin or already invited"}, status=400)

        if existing:
            existing.status = AdminAccount.STATUS_PENDING
            existing.is_primary = False
            existing.approved_by = request.user
            existing.revoked_at = None
            existing.save()
            account = existing
        else:
            account = AdminAccount.objects.create(
                user=target, status=AdminAccount.STATUS_PENDING, approved_by=request.user,
            )

        try:
            _send_invite_email(target, request.user)
        except Exception:  # pylint: disable=broad-except
            # The AdminAccount row stays "pending" either way -- the primary
            # can just invite again (re-sends the email) once SMTP is fixed,
            # rather than losing the invite silently.
            return Response({
                **_serialize(account),
                "created_new_account": created_new_account,
                "email_warning": "invite saved but the email failed to send",
            }, status=201)

        return Response({**_serialize(account), "created_new_account": created_new_account}, status=201)


class AdminAcceptInviteView(APIView):
    """Public, unauthenticated on purpose -- same security model as Open
    edX's own password-reset-confirm page: the person's identity is proven
    by possession of the emailed token, not by an existing session (they
    don't have a working password yet, that's the whole point). No
    SessionAuthentication in authentication_classes -- deliberately empty,
    so DRF never expects a CSRF token here either.
    """

    authentication_classes = []
    permission_classes = []

    def post(self, request):
        uidb36 = request.data.get("uid")
        token = request.data.get("token")
        password = request.data.get("password") or ""

        if not uidb36 or not token:
            return Response({"error": "invalid or expired invite link"}, status=400)
        if len(password) < 8:
            return Response({"error": "password must be at least 8 characters"}, status=400)

        try:
            target = User.objects.get(id=base36_to_int(uidb36))
        except (ValueError, User.DoesNotExist):
            return Response({"error": "invalid or expired invite link"}, status=400)

        if not default_token_generator.check_token(target, token):
            return Response({"error": "invalid or expired invite link"}, status=400)

        account = _account_for(target)
        if not account or account.status != AdminAccount.STATUS_PENDING:
            return Response({"error": "this invite is no longer valid"}, status=400)

        target.set_password(password)
        target.is_active = True  # covers the brand-new-account case; a no-op for an already-active user
        target.save()
        account.status = AdminAccount.STATUS_APPROVED
        account.save()
        return Response({"ok": True})


class AdminRevokeView(APIView):
    """Only the primary can revoke -- and the primary itself can never be
    revoked through this endpoint (there'd be nobody left who could reverse
    that). Swapping who the primary is is a deliberately separate, rarer
    operation, not folded into this one.
    """

    authentication_classes = [JwtAuthentication, SessionAuthenticationAllowInactiveUser]
    permission_classes = [IsAuthenticated]

    def post(self, request, admin_id):
        if not _is_primary(_account_for(request.user)):
            return Response({"error": "only the primary admin can revoke admins"}, status=403)

        target = AdminAccount.objects.filter(id=admin_id).first()
        if not target:
            return Response({"error": "not found"}, status=404)
        if target.is_primary:
            return Response({"error": "cannot revoke the primary admin"}, status=400)

        target.status = AdminAccount.STATUS_REVOKED
        target.revoked_at = timezone.now()
        target.save()
        return Response(_serialize(target))
