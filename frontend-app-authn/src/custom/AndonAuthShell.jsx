import React from 'react';

import { getConfig } from '@edx/frontend-platform';
import PropTypes from 'prop-types';

const styles = `
  .andon-shell { min-height: 100vh; display: flex; flex-direction: column; align-items: center; background: #f5f6fa; }
  .andon-shell-hero {
    width: 100%; min-height: 220px; display: flex; align-items: center; justify-content: center;
    text-align: center; padding: 2rem 1.5rem;
    background: linear-gradient(135deg, #ff6fa5 0%, #ffd76f 100%);
  }
  .andon-shell-hero h1 { color: #fff; font-weight: 800; font-size: 1.75rem; margin: 0; text-shadow: 0 2px 10px rgba(0,0,0,.15); }
  .andon-shell-card {
    background: #c00 !important; border-radius: 10px; box-shadow: 0 1px 8px rgba(0,0,0,.08);
    padding: 2rem; width: 100%; max-width: 420px; margin: 2rem 1rem;
  }
  .andon-field { width: 100%; padding: .65rem .75rem; margin-bottom: 1rem; border: 1px solid #ccc; border-radius: 6px; font-size: 1rem; }
  .andon-btn { background: #1a2b4c; color: #fff; border: none; border-radius: 6px; padding: .7rem 1.2rem; font-weight: 600; cursor: pointer; width: 100%; }
  .andon-btn:disabled { opacity: .6; cursor: not-allowed; }
  .andon-error { background: #fdecea; color: #b3261e; padding: .6rem .75rem; border-radius: 6px; margin-bottom: 1rem; font-size: .9rem; }
  .andon-tabs { display: flex; gap: 1.5rem; margin-bottom: 1.5rem; border-bottom: 1px solid #ddd; }
  .andon-tab { background: none; border: none; padding: 0 0 .6rem; font-size: 1rem; color: #555; cursor: pointer; border-bottom: 2px solid transparent; }
  .andon-tab.active { color: #1a2b4c; font-weight: 700; border-bottom-color: #1a2b4c; }
  .andon-link { color: #1a2b4c; font-size: .9rem; text-decoration: none; }
`;

const AndonAuthShell = ({ children }) => (
  <div className="andon-shell">
    <style>{styles}</style>
    <div className="andon-shell-hero">
      <h1>Start learning with {getConfig().SITE_NAME}</h1>
    </div>
    <div className="andon-shell-card">{children}</div>
  </div>
);

AndonAuthShell.propTypes = { children: PropTypes.node.isRequired };
export default AndonAuthShell;
