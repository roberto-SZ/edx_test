import React from 'react';

import MasqueradeBar from 'containers/MasqueradeBar';

import ConfirmEmailBanner from './ConfirmEmailBanner';
import AndonDashboardHeader from '../../custom/AndonDashboardHeader';

import './index.scss';

// Full replacement of @edx/frontend-component-header's <Header> -- see
// custom/AndonDashboardHeader.jsx for why (the avatar toggle button isn't
// actually part of the slotted menu, only its dropdown panel is).
export const LearnerDashboardHeader = () => (
  <>
    <ConfirmEmailBanner />
    <AndonDashboardHeader />
    <MasqueradeBar />
  </>
);

LearnerDashboardHeader.propTypes = {};

export default LearnerDashboardHeader;
