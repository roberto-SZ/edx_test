import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useParams } from 'react-router-dom';

import AndonAuthShell from './AndonAuthShell';
import { submitNewPassword, validateResetToken } from './andonAuthApi';

const AndonResetPassword = ({ token: tokenProp }) => {
  const params = useParams();
  const token = tokenProp || params.token;

  const [status, setStatus] = useState('checking'); // checking | valid | invalid | done
  const [pw1, setPw1] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    validateResetToken(token)
      .then((res) => setStatus(res.isValid ? 'valid' : 'invalid'))
      .catch(() => setStatus('invalid'));
  }, [token]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (pw1 !== pw2) {
      setError('Паролите не съвпадат.');
      return;
    }
    setBusy(true);
    try {
      await submitNewPassword(token, pw1, pw2);
      setStatus('done');
    } catch (err) {
      setError('Не успяхме да сменим паролата. Пробвай пак.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AndonAuthShell>
      <h2>Reset password</h2>
      {status === 'checking' && <p>Проверка...</p>}
      {status === 'invalid' && <p>Този линк за смяна на парола е невалиден или изтекъл.</p>}
      {status === 'done' && <p>Паролата е сменена успешно. Може да влезеш с новата парола.</p>}
      {status === 'valid' && (
        <form onSubmit={onSubmit}>
          {error && <div className="andon-error">{error}</div>}
          <input
            className="andon-field"
            type="password"
            placeholder="New password"
            value={pw1}
            onChange={(e) => setPw1(e.target.value)}
            required
          />
          <input
            className="andon-field"
            type="password"
            placeholder="Confirm new password"
            value={pw2}
            onChange={(e) => setPw2(e.target.value)}
            required
          />
          <button className="andon-btn" type="submit" disabled={busy}>
            {busy ? 'Saving...' : 'Set new password'}
          </button>
        </form>
      )}
    </AndonAuthShell>
  );
};

AndonResetPassword.propTypes = { token: PropTypes.string };
AndonResetPassword.defaultProps = { token: null };

export default AndonResetPassword;
