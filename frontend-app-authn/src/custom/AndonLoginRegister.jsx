import React, { useEffect, useState } from 'react';

import { getConfig } from '@edx/frontend-platform';
import PropTypes from 'prop-types';

import { getRegistrationFields, login, register } from './andonAuthApi';
import AndonAuthShell from './AndonAuthShell';

const redirectTo = (url) => { window.location.href = url || `${getConfig().LMS_BASE_URL}/dashboard`; };

const LoginForm = () => {
  const [fields, setFields] = useState({ emailOrUsername: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await login(fields);
      redirectTo(res.redirectUrl);
    } catch (err) {
      const apiMsg = err?.customAttributes?.httpErrorResponseData || err?.response?.data;
      setError(typeof apiMsg === 'string' ? apiMsg : 'Грешен потребител/парола.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      {error && <div className="andon-error">{error}</div>}
      <input
        className="andon-field"
        placeholder="Username or email"
        value={fields.emailOrUsername}
        onChange={(e) => setFields({ ...fields, emailOrUsername: e.target.value })}
        required
      />
      <input
        className="andon-field"
        type="password"
        placeholder="Password"
        value={fields.password}
        onChange={(e) => setFields({ ...fields, password: e.target.value })}
        required
      />
      <button className="andon-btn" type="submit" disabled={busy}>
        {busy ? 'Sign in...' : 'Sign in'}
      </button>
      <div className="mt-3 text-center">
        <a className="andon-link" href="/authn/reset">Forgot password</a>
      </div>
    </form>
  );
};

// Fallback ако live fetch-ът на mfe_context се провали по каквато и да е причина
// (мрежа/CORS/timing) — регистрацията никога не бива да блокира заради това.
const FALLBACK_PROFESSION_OPTIONS = [['student', 'Student'], ['professor', 'Professor']];

const RegisterForm = () => {
  const [fields, setFields] = useState({
    name: '', email: '', username: '', password: '', profession: '',
  });
  const [professionOptions, setProfessionOptions] = useState(FALLBACK_PROFESSION_OPTIONS);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getRegistrationFields().then((f) => {
      const opts = f?.profession?.options;
      if (opts && opts.length > 0) {
        setProfessionOptions(opts);
      }
    }).catch((err) => {
      // eslint-disable-next-line no-console
      console.warn('getRegistrationFields failed, using fallback profession options:', err);
    });
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await register({
        ...fields,
        honor_code: true,
        terms_of_service: true,
      });
      redirectTo(res.redirectUrl);
    } catch (err) {
      const data = err?.response?.data;
      const firstError = data && Object.values(data)[0];
      const msg = Array.isArray(firstError) ? firstError[0]?.user_message : null;
      setError(msg || 'Неуспешна регистрация — провери въведените данни.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      {error && <div className="andon-error">{error}</div>}
      <input
        className="andon-field"
        placeholder="Full name"
        value={fields.name}
        onChange={(e) => setFields({ ...fields, name: e.target.value })}
        required
      />
      <input
        className="andon-field"
        type="email"
        placeholder="Email"
        value={fields.email}
        onChange={(e) => setFields({ ...fields, email: e.target.value })}
        required
      />
      <input
        className="andon-field"
        placeholder="Public username"
        value={fields.username}
        onChange={(e) => setFields({ ...fields, username: e.target.value })}
        required
      />
      <input
        className="andon-field"
        type="password"
        placeholder="Password"
        value={fields.password}
        onChange={(e) => setFields({ ...fields, password: e.target.value })}
        required
      />
      {professionOptions.length > 0 && (
        <select
          className="andon-field"
          value={fields.profession}
          onChange={(e) => setFields({ ...fields, profession: e.target.value })}
          required
        >
          <option value="" disabled>Profession</option>
          {professionOptions.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      )}
      <button className="andon-btn" type="submit" disabled={busy}>
        {busy ? 'Creating...' : 'Create an account for free'}
      </button>
    </form>
  );
};

const AndonLoginRegister = ({ initialTab }) => {
  const [tab, setTab] = useState(initialTab);

  return (
    <AndonAuthShell>
      <div className="andon-tabs">
        <button type="button" className={`andon-tab ${tab === 'register' ? 'active' : ''}`} onClick={() => setTab('register')}>
          Register
        </button>
        <button type="button" className={`andon-tab ${tab === 'login' ? 'active' : ''}`} onClick={() => setTab('login')}>
          Sign in
        </button>
      </div>
      {tab === 'login' ? <LoginForm /> : <RegisterForm />}
    </AndonAuthShell>
  );
};

AndonLoginRegister.propTypes = { initialTab: PropTypes.oneOf(['login', 'register']) };
AndonLoginRegister.defaultProps = { initialTab: 'register' };

export default AndonLoginRegister;
