from django.db import models


class CertificateDesign(models.Model):
    """The professor-facing source of truth for "what does my certificate say
    and look like" -- edited through the self-service Studio card, never
    through Django Admin.

    A save here regenerates the underlying (Open edX) ``CertificateTemplate``
    HTML from these plain fields, so the professor only ever fills in a
    form -- they never see or touch Mako/HTML. Keeping our own model is what
    lets the GET side of the API answer "what did the professor last choose"
    without trying to reverse-parse rendered HTML.
    """

    course_id = models.CharField(max_length=255, unique=True, db_index=True)
    title = models.CharField(max_length=200, default="Сертификат за успешно завършване")
    body_text = models.CharField(max_length=300, default="удостоверява, че")
    accent_color = models.CharField(max_length=7, default="#8b0000")  # border color
    background_color = models.CharField(max_length=7, default="#ffffff")
    title_color = models.CharField(max_length=7, default="#8b0000")
    body_color = models.CharField(max_length=7, default="#444444")
    # Data URI (data:image/png;base64,...) -- kept small and inline so we don't
    # need MEDIA storage wiring for a one-off logo. Optional.
    logo_data_url = models.TextField(blank=True, default="")
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        app_label = "professor_gateway_enroll"

    def __str__(self):
        return f"CertificateDesign({self.course_id})"
