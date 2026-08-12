"""
Recreates the local, database-only "Андон Университет" configuration so every
developer works off the same baseline instead of clicking through Django
Admin by hand. Safe to re-run (uses get_or_create / update_or_create
throughout).

Usage (inside the lms container):
    ./manage.py lms seed_andon_platform
"""
from django.contrib.auth import get_user_model
from django.contrib.sites.models import Site
from django.core.management.base import BaseCommand

SITE_NAME = "Андон Университет"
ORG_SHORT_NAME = "SoftZen"
INTERNAL_SERVICE_USERNAME = "internal_service"
INTERNAL_SERVICE_EMAIL = "internal_service@example.com"
CERT_TEMPLATE_NAME = "andon-university-verified"

CERT_TEMPLATE_HTML = """<!DOCTYPE html>
<html lang="bg">
<head>
<meta charset="UTF-8">
<title>${document_title}</title>
<style>
  html, body { margin: 0; padding: 0; background: #8b0000; font-family: Georgia, serif; }
  .cert-wrap { max-width: 900px; margin: 3rem auto; padding: 0 1rem; }
  .cert {
    background: #fff;
    border: 10px double #8b0000;
    border-radius: 6px;
    padding: 3.5rem 3rem;
    text-align: center;
  }
  .cert h1 { color: #8b0000; font-size: 2rem; margin: 0 0 2rem; }
  .cert .name { font-size: 2.4rem; margin: 1rem 0; }
  .cert .desc { color: #444; font-size: 1.05rem; }
  .cert .course { font-size: 1.6rem; font-weight: bold; margin: 1rem 0 2rem; }
  .cert .meta { margin-top: 2.5rem; color: #666; font-size: 0.85rem; }
  @media print { html, body { background: #fff; } }
</style>
</head>
<body>
  <div class="cert-wrap">
    <div class="cert">
      <h1>Тежък сертификат от Андон Университет</h1>
      <div class="desc">удостоверява, че</div>
      <div class="name">${accomplishment_copy_name}</div>
      <div class="desc">${accomplishment_copy_description_full}</div>
      <div class="course">${accomplishment_copy_course_org}: ${accomplishment_copy_course_name}</div>
      <div class="meta">
        Certificate ID: ${certificate_id_number} &bull; ${username}
      </div>
    </div>
  </div>
</body>
</html>"""


class Command(BaseCommand):
    help = "Seeds the local DB-only Андон Университет config (site branding, org, service user, certificate)."

    def handle(self, *args, **options):
        self._seed_site_configuration()
        self._seed_organization()
        self._seed_internal_service_user()
        self._seed_certificate_template()
        self.stdout.write(self.style.SUCCESS("Андон Университет platform config seeded."))

    def _seed_site_configuration(self):
        # Imported here (not at module level) since site_configuration isn't
        # installed in every process that might import this file.
        from openedx.core.djangoapps.site_configuration.models import SiteConfiguration

        mfe_config = {
            "SITE_NAME": SITE_NAME,
            # LMS_BASE_URL isn't known here without another setting lookup, so this
            # stays a plain string matching the local dev URL. Adjust per deployment.
            "FAVICON_URL": "http://local.openedx.io:8000/favicon.ico",
        }
        # SITE_ID resolution has proven inconsistent across request contexts in this
        # deployment (see project memory), so we seed every Site row defensively
        # rather than guessing which one is "the" current site.
        sites = Site.objects.all()
        if not sites.exists():
            self.stdout.write(self.style.WARNING("No Site rows found — skipping SiteConfiguration seed."))
            return
        for site in sites:
            config, created = SiteConfiguration.objects.get_or_create(
                site=site, defaults={"enabled": True, "site_values": {"MFE_CONFIG": mfe_config}},
            )
            if not created:
                config.enabled = True
                values = config.site_values or {}
                values.setdefault("MFE_CONFIG", {})
                values["MFE_CONFIG"].update(mfe_config)
                config.site_values = values
                config.save()
            self.stdout.write(f"  SiteConfiguration OK for {site.domain} (id={site.id})")

    def _seed_organization(self):
        from organizations.models import Organization

        Organization.objects.get_or_create(
            short_name=ORG_SHORT_NAME, defaults={"name": ORG_SHORT_NAME},
        )
        self.stdout.write(f"  Organization '{ORG_SHORT_NAME}' OK")

    def _seed_internal_service_user(self):
        User = get_user_model()
        user, created = User.objects.get_or_create(
            username=INTERNAL_SERVICE_USERNAME,
            defaults={"email": INTERNAL_SERVICE_EMAIL, "is_staff": True},
        )
        if not created and not user.is_staff:
            user.is_staff = True
            user.save()
        self.stdout.write(f"  User '{INTERNAL_SERVICE_USERNAME}' OK (staff={user.is_staff})")

    def _seed_certificate_template(self):
        from lms.djangoapps.certificates.models import CertificateTemplate
        from organizations.models import Organization

        org = Organization.objects.filter(short_name=ORG_SHORT_NAME).first()
        if not org:
            self.stdout.write(self.style.WARNING("No SoftZen organization — skipping certificate template seed."))
            return
        CertificateTemplate.objects.update_or_create(
            name=CERT_TEMPLATE_NAME,
            defaults=dict(
                description="Custom red certificate for Андон Университет",
                template=CERT_TEMPLATE_HTML,
                organization_id=org.id,
                mode="verified",
                is_active=True,
            ),
        )
        self.stdout.write(f"  CertificateTemplate '{CERT_TEMPLATE_NAME}' OK")
