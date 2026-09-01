/**
 * Наш custom компонент за slot "course_list" на learner-dashboard.
 * Не пипа нито един файл на Open edX — само преизползва официалните
 * CourseCard компоненти (3-точки меню, verified badge, banners остават работещи).
 */
import React, { useEffect } from 'react';
import PropTypes from 'prop-types';

import { getConfig } from '@edx/frontend-platform';
import { Pagination } from '@openedx/paragon';

import CourseCard from '../containers/CourseCard';
import { ActiveCourseFilters } from '../containers/CourseFilterControls';

const gridStyles = `
  .andon-course-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 1rem;
    align-items: start;
  }
  /* Принуждаваме вертикална подредба на картата (снимка отгоре) в тясната grid клетка */
  .andon-course-grid .course-card .pgn__card > div > .d-flex {
    flex-direction: column;
  }
  .andon-course-grid .pgn__card-wrapper-image-cap.horizontal {
    width: 100%;
    /* Без това "Verified" ribbon-ът (position: absolute в официалния CSS)
       губи опорната си точка и се закача далеч извън мястото си. */
    position: relative;
  }
  /* Трите точки — червени */
  .andon-course-grid .pgn__dropdown-toggle-iconbutton {
    color: #c00 !important;
  }
  /* Дебел червен борд около картата на курса */
  .andon-course-grid .course-card .pgn__card {
    border: 4px solid #c00 !important;
  }
  .andon-banner {
    background: #1a2b4c;
    color: #fff;
    padding: 1rem 1.5rem;
    border-radius: 8px;
    margin-bottom: 1.5rem;
  }
  .andon-banner h2 { margin: 0; }
`;

export const AndonCourseGrid = ({ courseListData }) => {
  const {
    setPageNumber, numPages, visibleList, showFilters,
  } = courseListData;

  const siteName = getConfig().SITE_NAME;

  useEffect(() => {
    // Име на браузър таба — следва SITE_NAME от конфигурацията
    document.title = siteName;
  }, [siteName]);

  return (
    <>
      <style>{gridStyles}</style>
      <div className="andon-banner">
        <h2>{siteName}</h2>
      </div>
      {showFilters && (
        <div id="course-list-active-filters-container">
          <ActiveCourseFilters />
        </div>
      )}
      <div className="andon-course-grid">
        {visibleList.map(({ cardId }) => (
          <CourseCard key={cardId} cardId={cardId} />
        ))}
      </div>
      {numPages > 1 && (
        <Pagination
          variant="secondary"
          paginationLabel="Course List"
          className="mx-auto mb-2"
          pageCount={numPages}
          onPageSelect={setPageNumber}
        />
      )}
    </>
  );
};

AndonCourseGrid.propTypes = {
  courseListData: PropTypes.shape({
    showFilters: PropTypes.bool,
    visibleList: PropTypes.arrayOf(PropTypes.shape()),
    numPages: PropTypes.number,
    setPageNumber: PropTypes.func,
  }).isRequired,
};

export default AndonCourseGrid;
