# EDX Test

A custom Open edX setup built on [Tutor](https://github.com/overhangio/tutor), adding a "Professor Gateway"
feature (professor self-signup with auto-granted course-creator status, plus paid-course checkout via Stripe)
on top of two customized MFEs.

## Repo layout

| Folder | What it is |
|---|---|
| `edx-professor-gateway-plugin/` | Django plugin installed into the LMS/CMS. Adds a "profession" signup field, auto-grants Course Creator status to professors, and adds Stripe Checkout + webhook endpoints for paid enrollment. |
| `tutor-plugins/` | A Tutor plugin (`professor_gateway.py`) that patches LMS settings (currently disables email-activation requirement for local dev). |
| `frontend-app-authn/` | The Open edX login/registration MFE (React). |
| `frontend-app-course-catalog/` | The course catalog/checkout MFE (React), based on `frontend-template-application`. |

## Prerequisites

- Docker + Docker Compose
- Python 3.11+ and `pip`
- Node (see each MFE's `.nvmrc` — currently Node 24) and `npm`
- [Tutor](https://docs.tutor.overhang.io/install.html): `pip install "tutor[full]"`
- A [Stripe](https://stripe.com) account (test mode is fine) for the paid-enrollment feature

## 1. Bring up the Open edX platform (Tutor)

```bash
# Point tutor at a local dev environment
tutor config save --set RUN_WITH_DEBUGGER=true

# Register the Professor Gateway tutor plugin
tutor plugins install "$(pwd)/tutor-plugins/professor_gateway.py"
tutor plugins enable professor_gateway

# Launch the dev stack (LMS, CMS, DB, etc.)
tutor dev launch
```

This creates a full local Open edX instance (LMS at `http://local.openedx.io:8000`,
CMS/Studio at `http://studio.local.openedx.io:8001`).

## 2. Install the Professor Gateway plugin

Install the Django plugin into the LMS/CMS images so its entry points
(`professor_gateway_creator`, `professor_gateway_enroll`) are picked up:

```bash
tutor dev exec lms pip install -e /openedx/edx-professor-gateway-plugin
tutor dev exec cms pip install -e /openedx/edx-professor-gateway-plugin
```

(Mount this repo's `edx-professor-gateway-plugin/` folder into the containers at that path —
either via a bind-mount in your `tutor` dev config, or by copying it in before installing.)

Then configure the Stripe settings the plugin needs (`edx-professor-gateway-plugin/professor_gateway_enroll/views.py`
reads these from Django settings — inject them via a tutor plugin patch or `tutor config save --set`):

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_CHECKOUT_SUCCESS_URL`
- `STRIPE_CHECKOUT_CANCEL_URL`

Also create the `internal_service` staff user the auto-grant task looks up:

```bash
tutor dev exec lms ./manage.py lms manage_user internal_service internal_service@example.com --staff
```

Restart LMS/CMS after installing so the new apps/settings load:

```bash
tutor dev restart lms cms
```

## 3. Run the MFEs

Each MFE is a standalone Node app. From this repo root:

```bash
# Authn (login/register) — served at localhost:1999 by default
cd frontend-app-authn
nvm use          # or install the Node version in .nvmrc
npm install
npm run dev       # talks to the local LMS at localhost:8000

# Course catalog — in a separate terminal
cd frontend-app-course-catalog
nvm use
npm install
npm start
```

Copy `.env.development` to `.env.private` (or edit `.env.development` directly) in each MFE
to point `LMS_BASE_URL`, `BASE_URL`, etc. at your local Tutor instance if the defaults don't match.

## 4. Try it out

1. Open the Authn MFE and register a new account, choosing **Professor** as the profession.
2. Check Studio — the new user should already have Course Creator access (granted async via Celery,
   check `tutor dev logs cms-worker` if it hasn't shown up yet).
3. In the course catalog, attempt to enroll in a paid (verified-mode) course — this should redirect to a
   Stripe Checkout session, and on completion the webhook enrolls the user in verified mode.

## Notes

- `tutor-plugins/professor_gateway.py` currently only disables email-activation locally; it does not yet
  inject the Stripe settings above — those must be configured separately until that's wired up.
- These are dev-mode instructions (`tutor dev ...`). For a production-like setup use `tutor local ...` instead,
  see the [Tutor docs](https://docs.tutor.overhang.io/).
