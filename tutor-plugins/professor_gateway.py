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
])
