import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getConfig } from '@edx/frontend-platform';
import { getAuthenticatedUser, getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

import './NavBar.scss';

// The ONE admin dropdown -- meant to render byte-for-byte the same set of
// links (Studio / Admin Panel / Admin Management / Dashboard / Account /
// Sign out) as the copy of this same component living in every other
// vendored app's src/custom/. Under the username, not loose top-bar
// buttons -- that was wrong the first time.
const AdminDropdown = () => {
  const user = getAuthenticatedUser();
  const [isPrimary, setIsPrimary] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) { return; }
    getAuthenticatedHttpClient()
      .get(`${getConfig().LMS_BASE_URL}/professor-gateway-admin/api/me/`)
      .then((res) => setIsPrimary(res.data.is_primary))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) { setOpen(false); }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  if (!user) { return null; }

  return (
    <div className="admin-dropdown" ref={ref}>
      <button type="button" className="admin-dropdown-toggle" onClick={() => setOpen((v) => !v)}>
        {user.username} ▾
      </button>
      {open && (
        <div className="admin-dropdown-menu">
          <a href={`${getConfig().STUDIO_BASE_URL || 'http://studio.local.openedx.io:8001'}/home`}>Studio</a>
          <Link to="/" onClick={() => setOpen(false)}>Admin Panel</Link>
          {isPrimary && <Link to="/management" onClick={() => setOpen(false)}>Admin Management</Link>}
          <a href="http://apps.local.openedx.io:1996/learner-dashboard/">Dashboard</a>
          <a href="http://apps.local.openedx.io:1997/account/">Account</a>
          <div className="admin-dropdown-divider" />
          <a href={getConfig().LOGOUT_URL}>Изход</a>
        </div>
      )}
    </div>
  );
};

const NavBar = () => {
  const user = getAuthenticatedUser();
  if (!user) { return null; }

  return (
    <nav className="admin-navbar">
      <Link to="/" className="admin-navbar-brand">Admin Panel</Link>
      <AdminDropdown />
    </nav>
  );
};

export default NavBar;
