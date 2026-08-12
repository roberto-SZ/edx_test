import React from 'react';
import AndonEnrollmentPricing from './AndonEnrollmentPricing';
import AndonCertificateDesign from './AndonCertificateDesign';

/**
 * Pages & Resources inserts our plugin-slot content as ONE item inside
 * Paragon's <CardGrid>, which wraps it in a react-bootstrap <Col> sized to
 * HALF the row (col-lg-6/col-xl-6) next to whatever official card happens to
 * land beside it -- fine for a small official card, unreadable for a form
 * with labels and a color-swatch grid.
 *
 * Wrapping both of our cards here and forcing that one ancestor <Col> to
 * full width (via the `:has()` rule below, since we have no direct handle on
 * the column element Paragon generates) makes flexbox wrap it onto its own
 * full-width row, below every official card -- both custom cards then stack
 * normally inside it, each capped at a readable max-width.
 */
const AndonCourseTeamTools = () => (
  <div className="andon-course-team-tools">
    <style>{`
      .pgn__card-grid__card-item:has(> .andon-course-team-tools) {
        flex: 0 0 100% !important;
        max-width: 100% !important;
      }
      .andon-course-team-tools {
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
        width: 100%;
        margin-top: 1rem;
      }
    `}
    </style>
    <AndonEnrollmentPricing />
    <AndonCertificateDesign />
  </div>
);

export default AndonCourseTeamTools;
