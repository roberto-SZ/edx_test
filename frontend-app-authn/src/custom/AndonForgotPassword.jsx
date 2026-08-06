import React, { useState } from 'react';
import { getConfig } from '@edx/frontend-platform';

import AndonAuthShell from './AndonAuthShell';
import { requestPasswordReset } from './andonAuthApi';

const AndonForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError('Нещо се обърка, пробвай пак.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AndonAuthShell>
      <h2>Reset password</h2>
      {sent ? (
        <p>
          Ако <strong>{email}</strong> е регистриран имейл, ще получиш инструкции за
          смяна на паролата.
        </p>
      ) : (
        <form onSubmit={onSubmit}>
          {error && <div className="andon-error">{error}</div>}
          <p>Please enter your email address below and we will send you instructions.</p>
          <input
            className="andon-field"
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <button className="andon-btn" type="submit" disabled={busy}>
            {busy ? 'Submitting...' : 'Submit'}
          </button>
        </form>
      )}
      <p className="mt-3" style={{ fontSize: '.85rem' }}>
        For additional help, contact {getConfig().SITE_NAME} support at{' '}
        <a className="andon-link" href={`mailto:${getConfig().INFO_EMAIL}`}>{getConfig().INFO_EMAIL}</a>
      </p>
    </AndonAuthShell>
  );
};

export default AndonForgotPassword;
