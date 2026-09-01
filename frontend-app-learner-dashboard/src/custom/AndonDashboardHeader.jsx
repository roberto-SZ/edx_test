import { getConfig } from '@edx/frontend-platform';

import urls from 'data/services/lms/urls';
import { useInitializeLearnerHome } from 'data/hooks';
import track from 'tracking';
import { linkNames } from 'tracking/constants';

import AndonAdminDropdown from './AndonAdminDropdown';
import './AndonDashboardHeader.scss';

// Full replacement of @edx/frontend-component-header's <Header> -- not
// just its userMenuItems content. That component's own avatar toggle
// button (the icon + "devadmin ⌄" chevron) turned out to NOT be part of
// the header_desktop_user_menu.v1 slot at all -- only the dropdown PANEL
// content is slotted, the toggle button that opens it is hardcoded
// elsewhere in the package. Feeding it a replacement widget just meant our
// own toggle rendered ALONGSIDE the original one, not instead of it --
// confirmed live (two "devadmin" buttons stacked). Same root cause as
// Studio's avatar menu, just one layer up. Owning the whole header is the
// fix, same rule as everywhere else now.
const AndonDashboardHeader = () => {
  const { data: learnerData } = useInitializeLearnerHome();
  const courseSearchUrl = learnerData?.platformSettings?.courseSearchUrl || '';

  const handleDiscoverClick = () => {
    const href = urls.baseAppUrl(courseSearchUrl);
    track.findCourses.findCoursesClicked(href, { linkName: linkNames.learnerHomeNavExplore });
  };

  return (
    <header className="andon-dashboard-header">
      <div className="andon-dashboard-header-left">
        <a href="/" className="andon-dashboard-brand">
          <img src={getConfig().LOGO_URL} alt={getConfig().SITE_NAME} className="andon-dashboard-logo" />
        </a>
        <nav className="andon-dashboard-nav">
          <a href="/" className="andon-dashboard-nav-item active">Courses</a>
          <a
            href={urls.baseAppUrl(courseSearchUrl)}
            className="andon-dashboard-nav-item"
            onClick={handleDiscoverClick}
          >
            Discover New
          </a>
        </nav>
      </div>
      <AndonAdminDropdown />
    </header>
  );
};

export default AndonDashboardHeader;
