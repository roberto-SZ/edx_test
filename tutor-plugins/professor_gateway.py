from tutor import hooks

hooks.Filters.ENV_PATCHES.add_items([
    (
        "openedx-lms-common-settings",
        # Local dev only, explicitly requested: there's no real mail delivery
        # here (the bundled smtp container is a genuine relay that just fails
        # to deliver), so requiring email activation would otherwise lock
        # every new signup out until manually activated via Django shell.
        'FEATURES["SKIP_EMAIL_VALIDATION"] = True',
    ),
    (
        "openedx-lms-common-settings",
        # Needed for our custom "Андон Университет" certificate design
        # (lms/djangoapps/certificates/views/webview.py reads this to decide
        # whether to look up a CertificateTemplate DB record at all).
        'FEATURES["CUSTOM_CERTIFICATE_TEMPLATES_ENABLED"] = True',
    ),
    (
        "openedx-lms-common-settings",
        # We deliberately never built real photo ID verification (no
        # business need for it -- "verified" here just means "paid", not
        # "identity-checked"), so the stock Upgrade-Now checkout flow's photo
        # capture step is a dead end for every browser/device that can't do
        # getUserMedia (all iOS browsers included, by Apple's own WebKit
        # restriction -- not an Open edX bug). This built-in dev/test flag
        # auto-approves any verification attempt instead of contacting a
        # real ID-verification vendor.
        'FEATURES["AUTOMATIC_VERIFY_STUDENT_IDENTITY_FOR_TESTING"] = True',
    ),
    # Note: the missing MFE_CONFIG["PARAGON_THEME_URLS"]["defaults"] map (see
    # below) is deliberately NOT patched here as a settings-file line -- the
    # "indigo" theme plugin's own patch does a full reassignment of that same
    # key and happens to run after ours in generated settings.py, silently
    # wiping out anything added here. Patched instead in
    # professor_gateway_enroll/apps.py::ready(), which is guaranteed to run
    # after the whole settings module (every plugin's patches, any order)
    # has already executed.
])
