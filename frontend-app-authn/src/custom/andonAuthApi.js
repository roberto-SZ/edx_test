/**
 * Наш собствен, изцяло custom API слой за login/register/forgot-password.
 * Вика директно официалните Open edX REST endpoint-и (стабилен, версиониран контракт),
 * без да зависи от нито един официален React компонент/страница.
 *
 * HTTP клиентът идва от @edx/frontend-platform (CSRF token + cookie handling) —
 * това е инфраструктура (semver npm пакет), не UI бизнес логика, затова го ползваме.
 */
import { camelCaseObject, getConfig } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient, getHttpClient } from '@edx/frontend-platform/auth';
import QueryString from 'query-string';

const lms = (path) => `${getConfig().LMS_BASE_URL}${path}`;
const formHeaders = { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } };

export async function login({ emailOrUsername, password }) {
  const { data } = await getAuthenticatedHttpClient().post(
    lms('/api/user/v2/account/login_session/'),
    QueryString.stringify({ email_or_username: emailOrUsername, password }),
    { ...formHeaders, isPublic: true },
  );
  return camelCaseObject(data);
}

export async function register(fields) {
  const { data } = await getAuthenticatedHttpClient().post(
    lms('/api/user/v2/account/registration/'),
    QueryString.stringify(fields),
    { ...formHeaders, isPublic: true },
  );
  return camelCaseObject(data);
}

export async function requestPasswordReset(email) {
  const { data } = await getHttpClient().post(
    lms('/account/password'),
    QueryString.stringify({ email }),
    formHeaders,
  );
  return data;
}

export async function validateResetToken(token) {
  const { data } = await getHttpClient().post(
    lms('/user_api/v1/account/password_reset/token/validate/'),
    QueryString.stringify({ token }),
    formHeaders,
  );
  return camelCaseObject(data);
}

export async function submitNewPassword(token, newPassword1, newPassword2) {
  const { data } = await getHttpClient().post(
    lms(`/password/reset/${token}/`),
    QueryString.stringify({ new_password1: newPassword1, new_password2: newPassword2 }),
    formHeaders,
  );
  return data;
}

/** Извлича profession dropdown опциите живо от платформата (per-site конфигурируеми). */
export async function getRegistrationFields() {
  const { data } = await getHttpClient().get(lms('/api/mfe_context?is_register_page=true'));
  return data?.registrationFields?.fields || {};
}
