import { useEffect, useRef, useState } from 'react';
import { getConfig } from '@edx/frontend-platform';
import { getAuthenticatedUser, getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

import './AndonAdminDropdown.scss';

// Full replacement of the default user-menu render, not data fed into it --
// same reasoning as Studio's AndonStudioHeader: styling the Paragon-native
// DesktopHeaderUserMenu to visually match our own hand-built dropdown would
// mean depending on ITS internal CSS classes staying put, which is exactly
// the "don't rely on a third-party component's internals" rule we just
// wrote down. Owning the whole render means the SAME markup/CSS renders
// here as in Studio and the Admin Panel app -- genuinely identical, not
// just similar.
const ADMIN_PANEL_URL = 'http://apps.local.openedx.io:2050/';
const ADMIN_MANAGEMENT_URL = 'http://apps.local.openedx.io:2050/management';
const STUDIO_URL = 'http://apps.local.openedx.io:2001/authoring/home';

const AndonAdminDropdown = () => {
  const user = getAuthenticatedUser();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPrimary, setIsPrimary] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!user) { return; }
    getAuthenticatedHttpClient()
      .get(`${getConfig().LMS_BASE_URL}/professor-gateway-admin/api/me/`)
      .then((res) => {
        setIsAdmin(!!res.data.is_admin);
        setIsPrimary(!!res.data.is_primary);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) { setOpen(false); }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  if (!user) { return null; }

  const config = getConfig();

  return (
    <div className="admin-dropdown" ref={ref}>
      <button type="button" className="admin-dropdown-toggle" onClick={() => setOpen((v) => !v)}>
        {user.username} ▾
      </button>
      {open && (
        <div className="admin-dropdown-menu">
          <a href={`${config.ACCOUNT_PROFILE_URL}/u/${user.username}`}>Profile</a>
          <a href={config.ACCOUNT_SETTINGS_URL}>Account</a>
          {config.ORDER_HISTORY_URL && <a href={config.ORDER_HISTORY_URL}>Order History</a>}
          {isAdmin && (
            <>
              <div className="admin-dropdown-divider" />
              <a href={STUDIO_URL}>Studio</a>
              <a href={ADMIN_PANEL_URL}>Admin Panel</a>
              {isPrimary && <a href={ADMIN_MANAGEMENT_URL}>Admin Management</a>}
            </>
          )}
          <div className="admin-dropdown-divider" />
          <a href={config.LOGOUT_URL}>Sign out</a>
        </div>
      )}
    </div>
  );
};

export default AndonAdminDropdown;
