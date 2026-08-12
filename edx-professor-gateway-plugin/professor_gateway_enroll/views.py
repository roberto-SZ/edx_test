import html
import json
import re

import requests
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
from common.djangoapps.student.roles import CourseInstructorRole, CourseStaffRole
from edx_rest_framework_extensions.auth.jwt.authentication import JwtAuthentication
from edx_rest_framework_extensions.auth.session.authentication import SessionAuthenticationAllowInactiveUser

from .models import CertificateDesign

PROCESSED_STRIPE_EVENT_CACHE_PREFIX = "professor_gateway:stripe_event:"
PROCESSED_STRIPE_EVENT_TTL_SECONDS = 60 * 60 * 24 * 7
ACCENT_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
DEFAULT_ACCENT_COLOR = "#8b0000"


def _is_course_staff(user, course_key):
    return CourseInstructorRole(course_key).has_user(user) or CourseStaffRole(course_key).has_user(user)


class EnrollmentTrackView(APIView):
    """Self-service verified-track + price setup for the professor who owns the course.

    Lets a course's own Instructor/Staff enable a paid "verified" enrollment
    track (a prerequisite for certificates -- see Studio's Certificates page)
    without needing Django Admin. Backs the "Enrollment & Pricing" card added
    to Studio's Pages & Resources screen via a Plugin Slot -- no Open edX
    files were touched to add this.
    """

    authentication_classes = [JwtAuthentication, SessionAuthenticationAllowInactiveUser]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        course_key = self._parse_course_id(request.query_params.get("course_id"))
        if isinstance(course_key, Response):
            return course_key
        if not _is_course_staff(request.user, course_key):
            return Response({"error": "not course staff"}, status=403)

        mode = CourseMode.verified_mode_for_course(course_key, include_expired=True)
        return Response({
            "enabled": mode is not None,
            "price": int(mode.min_price) if mode else 0,
            "currency": mode.currency if mode else "usd",
        })

    def post(self, request):
        course_key = self._parse_course_id(request.data.get("course_id"))
        if isinstance(course_key, Response):
            return course_key
        if not _is_course_staff(request.user, course_key):
            return Response({"error": "not course staff"}, status=403)

        enabled = request.data.get("enabled") in (True, "true", "True", "1", 1)
        if not enabled:
            CourseMode.objects.filter(course_id=course_key, mode_slug="verified").delete()
            return Response({"enabled": False, "price": 0})

        try:
            price = int(request.data.get("price", 0))
        except (TypeError, ValueError):
            return Response({"error": "price must be a whole number"}, status=400)
        if price < 1:
            return Response({"error": "price must be at least 1 to enable a verified track"}, status=400)

        CourseMode.objects.update_or_create(
            course_id=course_key,
            mode_slug="verified",
            defaults={
                "mode_display_name": "Verified Certificate",
                "min_price": price,
                "currency": "usd",
            },
        )
        return Response({"enabled": True, "price": price, "currency": "usd"})

    @staticmethod
    def _parse_course_id(course_id):
        if not course_id:
            return Response({"error": "course_id is required"}, status=400)
        try:
            return CourseKey.from_string(course_id)
        except Exception:
            return Response({"error": "invalid course_id"}, status=400)


LOGO_DATA_URL_RE = re.compile(r"^data:image/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$")
MAX_LOGO_DATA_URL_LENGTH = 700_000  # ~500KB image, base64-inflated


def _render_certificate_template_html(design):
    """Builds the Mako HTML stored on ``CertificateTemplate.template``.

    Every field on ``design`` is the professor's own choice -- baked in as
    plain text/CSS here, HTML-escaped since it came from a form. The
    ``${...}`` placeholders are left untouched: those are filled in by
    Open edX itself per-learner at render time (see webview.py), not by us.
    """
    title = html.escape(design.title)
    body_text = html.escape(design.body_text)
    logo_html = ""
    if design.logo_data_url:
        logo_html = f'<img class="cert-logo" src="{design.logo_data_url}" alt="" />'
    return f"""<!DOCTYPE html>
<html lang="bg">
<head>
<meta charset="UTF-8">
<title>${{document_title}}</title>
<style>
  html, body {{ margin: 0; padding: 0; background: {design.accent_color}; font-family: Georgia, serif; }}
  .cert-wrap {{ max-width: 900px; margin: 3rem auto; padding: 0 1rem; }}
  .cert {{
    background: {design.background_color};
    border: 10px double {design.accent_color};
    border-radius: 6px;
    padding: 3.5rem 3rem;
    text-align: center;
  }}
  .cert-logo {{ max-width: 160px; max-height: 160px; margin: 0 auto 1.5rem; display: block; }}
  .cert h1 {{ color: {design.title_color}; font-size: 2rem; margin: 0 0 2rem; }}
  .cert .name {{ color: {design.title_color}; font-size: 2.4rem; margin: 1rem 0; }}
  .cert .desc {{ color: {design.body_color}; font-size: 1.05rem; }}
  .cert .course {{ color: {design.body_color}; font-size: 1.6rem; font-weight: bold; margin: 1rem 0 2rem; }}
  .cert .meta {{ margin-top: 2.5rem; color: {design.body_color}; font-size: 0.85rem; }}
  .cert-download-row {{ max-width: 900px; margin: 0 auto 1.5rem; text-align: center; }}
  .cert-download-btn {{
    display: inline-block;
    background: {design.accent_color};
    color: #fff;
    border: none;
    border-radius: 6px;
    padding: 0.7rem 1.6rem;
    font-family: Georgia, serif;
    font-size: 1rem;
    cursor: pointer;
  }}
  @media print {{
    html, body {{ background: #fff; }}
    .cert-download-row {{ display: none; }}
  }}
</style>
</head>
<body>
  <div class="cert-download-row">
    <button type="button" class="cert-download-btn" onclick="window.print()">
      Свали / Разпечатай сертификата (PDF)
    </button>
  </div>
  <div class="cert-wrap">
    <div class="cert">
      {logo_html}
      <h1>{title}</h1>
      <div class="desc">{body_text}</div>
      <div class="name">${{accomplishment_copy_name}}</div>
      <div class="desc">${{accomplishment_copy_description_full}}</div>
      <div class="course">${{accomplishment_copy_course_org}}: ${{accomplishment_copy_course_name}}</div>
      <div class="meta">
        Certificate ID: ${{certificate_id_number}} &bull; ${{username}}
      </div>
    </div>
  </div>
</body>
</html>"""


class CertificateDesignView(APIView):
    """Self-service certificate CONTENT + LOOK for the professor who owns the
    course -- what it says and what color it is, filled in as a plain form.

    No Mako/HTML/Django Admin involved on the professor's side: saving here
    writes the professor's own ``CertificateDesign`` row (so the form can be
    reloaded with what they last chose) and, from it, regenerates the actual
    Open edX ``CertificateTemplate`` HTML that the certificate renderer
    (webview.py) picks up automatically for this course's verified track.
    Reachable via the same "Enrollment & Pricing" Plugin Slot page in Studio
    -- no Open edX files touched to add this.
    """

    authentication_classes = [JwtAuthentication, SessionAuthenticationAllowInactiveUser]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        course_key = self._parse_course_id(request.query_params.get("course_id"))
        if isinstance(course_key, Response):
            return course_key
        if not _is_course_staff(request.user, course_key):
            return Response({"error": "not course staff"}, status=403)

        design = CertificateDesign.objects.filter(course_id=str(course_key)).first()
        if design:
            return Response({
                "title": design.title,
                "body_text": design.body_text,
                "accent_color": design.accent_color,
                "background_color": design.background_color,
                "title_color": design.title_color,
                "body_color": design.body_color,
                "logo_data_url": design.logo_data_url,
            })
        defaults = {f.name: f.default for f in CertificateDesign._meta.fields}
        return Response({
            "title": defaults["title"],
            "body_text": defaults["body_text"],
            "accent_color": defaults["accent_color"],
            "background_color": defaults["background_color"],
            "title_color": defaults["title_color"],
            "body_color": defaults["body_color"],
            "logo_data_url": "",
        })

    def post(self, request):
        course_key = self._parse_course_id(request.data.get("course_id"))
        if isinstance(course_key, Response):
            return course_key
        if not _is_course_staff(request.user, course_key):
            return Response({"error": "not course staff"}, status=403)

        title = (request.data.get("title") or "").strip()
        body_text = (request.data.get("body_text") or "").strip()
        color_fields = {}
        for field_name, label in [
            ("accent_color", "accent_color (рамка)"),
            ("background_color", "background_color"),
            ("title_color", "title_color"),
            ("body_color", "body_color"),
        ]:
            value = (request.data.get(field_name) or "").strip()
            if not ACCENT_COLOR_RE.match(value):
                return Response({"error": f"{label} трябва да е hex цвят като #8b0000"}, status=400)
            color_fields[field_name] = value

        logo_data_url = (request.data.get("logo_data_url") or "").strip()
        if logo_data_url:
            if len(logo_data_url) > MAX_LOGO_DATA_URL_LENGTH:
                return Response({"error": "логото е твърде голямо (макс. ~500KB)"}, status=400)
            if not LOGO_DATA_URL_RE.match(logo_data_url):
                return Response({"error": "логото трябва да е PNG/JPEG/GIF/WEBP изображение"}, status=400)

        if not title:
            return Response({"error": "title is required"}, status=400)
        if not body_text:
            return Response({"error": "body_text is required"}, status=400)

        design, _created = CertificateDesign.objects.update_or_create(
            course_id=str(course_key),
            defaults={
                "title": title,
                "body_text": body_text,
                "logo_data_url": logo_data_url,
                **color_fields,
            },
        )

        self._sync_certificate_template(course_key, design)

        return Response({
            "title": design.title,
            "body_text": design.body_text,
            "accent_color": design.accent_color,
            "background_color": design.background_color,
            "title_color": design.title_color,
            "body_color": design.body_color,
            "logo_data_url": design.logo_data_url,
        })

    @staticmethod
    def _sync_certificate_template(course_key, design):
        from lms.djangoapps.certificates.models import CertificateTemplate
        from organizations.models import Organization

        org = Organization.objects.filter(short_name=course_key.org).first()
        if not org:
            # Course's org isn't a registered Organization row -- shouldn't
            # normally happen since course creation requires picking one from
            # that same table, but don't crash the professor's save over it.
            return
        CertificateTemplate.objects.update_or_create(
            organization_id=org.id,
            course_key=course_key,
            mode="verified",
            language=None,
            defaults={
                "name": f"{course_key}-verified-custom",
                "description": "Self-service design, set from Studio by the course team.",
                "template": _render_certificate_template_html(design),
                "is_active": True,
            },
        )

    @staticmethod
    def _parse_course_id(course_id):
        if not course_id:
            return Response({"error": "course_id is required"}, status=400)
        try:
            return CourseKey.from_string(course_id)
        except Exception:
            return Response({"error": "invalid course_id"}, status=400)


_THEME_SYNC_JS = """
// Shares the light/dark Paragon theme choice across every MFE on this
// domain, the same way the login session already is -- via a domain-wide
// cookie, not per-origin localStorage. @edx/frontend-platform's own theme
// hook only ever reads localStorage, so this seeds it from the shared
// cookie before that hook runs, and mirrors future writes back to the
// cookie so the next MFE picks up the same choice.
//
// Served from ONE place (this LMS endpoint) instead of copy-pasted into
// each vendored app's index.html -- adding a 5th, 10th, Nth MFE later is a
// single <script src> line here, not another hand-copied inline block that
// can silently drift or get forgotten (as happened with two of our four
// apps the first time this was added inline).
(function () {
  var THEME_KEY = 'selected-paragon-theme-variant';
  var COOKIE_NAME = 'andon-theme-variant';
  var COOKIE_DOMAIN = 'local.openedx.io';

  function getCookie(name) {
    var match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : null;
  }
  function setCookie(name, value) {
    document.cookie = name + '=' + encodeURIComponent(value)
      + '; domain=' + COOKIE_DOMAIN + '; path=/; max-age=31536000; SameSite=Lax';
  }

  try {
    var cookieValue = getCookie(COOKIE_NAME);
    if (cookieValue) {
      // A real, explicit cross-app choice exists (someone toggled the theme
      // at some point) -- always honor that over whatever this one origin's
      // localStorage happens to already hold.
      window.localStorage.setItem(THEME_KEY, cookieValue);
    } else {
      // No shared choice was ever made. In principle @edx/frontend-platform
      // should pick this MFE's dark variant on its own from
      // `prefers-color-scheme` -- but that auto-detection isn't reliably
      // kicking in for every one of our vendored apps, and the platform
      // otherwise runs dark everywhere. Force dark explicitly instead of
      // leaving it to chance, overwriting any stale local-only "light"
      // value nobody actually chose on purpose. Anyone who prefers light
      // can still toggle it manually afterward (that choice then persists
      // and becomes the new shared cookie value).
      window.localStorage.setItem(THEME_KEY, 'dark');
    }
  } catch (e) { /* localStorage/cookies unavailable -- ignore */ }

  try {
    var originalSetItem = window.localStorage.setItem.bind(window.localStorage);
    window.localStorage.setItem = function (key, value) {
      if (key === THEME_KEY) {
        setCookie(COOKIE_NAME, value);
      }
      return originalSetItem(key, value);
    };
  } catch (e) { /* ignore */ }
})();
""".strip()


def theme_sync_js(request):
    """Serves the cross-MFE theme-sync shim as a single shared static file.

    Every vendored app's index.html loads this via one <script src> line
    instead of duplicating the code -- see _THEME_SYNC_JS docstring above.
    """
    response = HttpResponse(_THEME_SYNC_JS, content_type="application/javascript")
    response["Cache-Control"] = "public, max-age=300"
    return response


_DARK_THEME_CSS_UPSTREAM_URL = (
    "https://raw.githubusercontent.com/edly-io/brand-openedx/"
    "refs/heads/ulmo/indigo/dist/dark.min.css"
)


def theme_dark_css(request):
    """Proxies the platform's own dark theme CSS as a normal, unconditionally
    loaded stylesheet -- not the dynamically-injected alternate/current pair
    @edx/frontend-platform's own theme hook manages.

    Both light.min.css and dark.min.css define the SAME `:root { --pgn-color-*:
    ... }` custom properties with different values -- whichever one the
    browser treats as the active (non-"alternate") stylesheet wins the
    cascade. The platform's own hook is supposed to pick the right one based
    on the stored preference, but doesn't reliably for every one of our
    vendored apps (course-authoring in particular kept rendering the light
    palette despite the correct 'dark' value already present in
    localStorage/cookie). Loading this CSS as a plain <link> placed after
    anything the hook injects (see each app's index.html) guarantees the
    dark palette wins the cascade regardless of that hook's behavior.

    Proxied rather than copy-pasted so it always mirrors upstream instead of
    silently going stale.
    """
    try:
        upstream = requests.get(_DARK_THEME_CSS_UPSTREAM_URL, timeout=5)
        upstream.raise_for_status()
        css = upstream.text
    except requests.RequestException:
        css = "/* dark theme CSS temporarily unavailable */"
    response = HttpResponse(css, content_type="text/css")
    response["Cache-Control"] = "public, max-age=3600"
    return response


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
