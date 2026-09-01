import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getConfig } from '@edx/frontend-platform';
import { getAuthenticatedUser, getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { Dropdown, IconButton, Icon } from '@openedx/paragon';
import { Search } from '@openedx/paragon/icons';

import './AndonStudioHeader.scss';

// Full replacement of @edx/frontend-component-header's <StudioHeader> --
// not a scalpel edit into its internals. That component's avatar dropdown
// has no official Plugin Slot, and the only way to intercept it would be
// webpack-aliasing a PRIVATE internal file path inside node_modules
// (HeaderBody.tsx's own relative `import UserMenu from './UserMenu'`) --
// fragile by construction, silently breaks on any patch-level npm update
// of the package, since we'd depend on file paths the library never
// promised to keep stable.
//
// Owning the whole header instead means a future version bump of
// @edx/frontend-component-header literally cannot break this -- we no
// longer import anything from its studio-header/ internals at all. See
// project notes for the general rule this follows: replace the whole
// top-level component we already own, never alias into a third-party
// package's private submodule path.
const ADMIN_PANEL_URL = 'http://apps.local.openedx.io:2050/';
const ADMIN_MANAGEMENT_URL = 'http://apps.local.openedx.io:2050/management';
const DASHBOARD_URL = 'http://apps.local.openedx.io:1996/learner-dashboard/';
const ACCOUNT_URL = 'http://apps.local.openedx.io:1997/account/';

interface MenuDropdownItem {
  href: string;
  title: React.ReactNode;
}

interface MenuDropdown {
  id: string;
  buttonTitle: React.ReactNode;
  items: MenuDropdownItem[];
}

interface AndonStudioHeaderProps {
  org?: string;
  number?: string;
  title?: string;
  outlineLink: string;
  mainMenuDropdowns: MenuDropdown[];
  isHiddenMainMenu?: boolean;
  searchButtonAction?: () => void;
}

const AndonStudioHeader = ({
  org = '',
  number = '',
  title = '',
  outlineLink,
  mainMenuDropdowns,
  isHiddenMainMenu = false,
  searchButtonAction,
}: AndonStudioHeaderProps) => {
  const user = getAuthenticatedUser();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPrimary, setIsPrimary] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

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
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) { setMenuOpen(false); }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  return (
    <header className="andon-studio-header">
      <div className="andon-studio-header-left">
        <Link to="/home" className="andon-studio-brand">
          <img src={getConfig().LOGO_URL} alt={getConfig().SITE_NAME} className="andon-studio-logo" />
        </Link>
        {(org || number || title) && (
          <Link to={outlineLink} className="andon-studio-course-lockup">
            <span className="andon-studio-course-org">{[org, number].filter(Boolean).join(' ')}</span>
            <span className="andon-studio-course-title">{title}</span>
          </Link>
        )}
      </div>

      {!isHiddenMainMenu && (
        <nav className="andon-studio-header-nav">
          {mainMenuDropdowns.map((dropdown) => (
            <Dropdown key={dropdown.id}>
              <Dropdown.Toggle variant="tertiary" id={dropdown.id} className="andon-studio-nav-toggle">
                {dropdown.buttonTitle}
              </Dropdown.Toggle>
              <Dropdown.Menu>
                {dropdown.items.map((item) => (
                  <Dropdown.Item key={item.href} href={item.href}>{item.title}</Dropdown.Item>
                ))}
              </Dropdown.Menu>
            </Dropdown>
          ))}
        </nav>
      )}

      <div className="andon-studio-header-right">
        {searchButtonAction && (
          <IconButton
            src={Search}
            iconAs={Icon}
            alt="Search"
            onClick={searchButtonAction}
            className="andon-studio-search-btn"
          />
        )}
        {user && (
          <div className="admin-dropdown" ref={menuRef}>
            <button type="button" className="admin-dropdown-toggle" onClick={() => setMenuOpen((v) => !v)}>
              {user.username} ▾
            </button>
            {menuOpen && (
              <div className="admin-dropdown-menu">
                {isAdmin && <a href={ADMIN_PANEL_URL}>Admin Panel</a>}
                {isAdmin && isPrimary && <a href={ADMIN_MANAGEMENT_URL}>Admin Management</a>}
                <a href={DASHBOARD_URL}>Dashboard</a>
                <a href={ACCOUNT_URL}>Account</a>
                <div className="admin-dropdown-divider" />
                <a href={getConfig().LOGOUT_URL}>Изход</a>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};

export default AndonStudioHeader;
