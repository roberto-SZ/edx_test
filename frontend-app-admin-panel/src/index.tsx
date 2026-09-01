import 'core-js/stable';
import 'regenerator-runtime/runtime';

import {
  APP_INIT_ERROR, APP_READY, subscribe, initialize, getConfig,
} from '@edx/frontend-platform';
import { getAuthenticatedUser } from '@edx/frontend-platform/auth';
import { AppProvider, ErrorPage } from '@edx/frontend-platform/react';
import { createRoot } from 'react-dom/client';
import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import {
  BrowserRouter, Routes, Route,
} from 'react-router-dom';

import messages from './i18n';
import AdminHome from './admin-panel/AdminHome';
import AdminManagement from './admin-management/AdminManagement';
import AcceptInvite from './accept-invite/AcceptInvite';
import NavBar from './nav/NavBar';

import './index.scss';

const queryClient = new QueryClient();

const container = document.getElementById('root');
const root = createRoot(container!);

// Not `requireAuthenticatedUser: true` at the app level -- /accept-invite
// has to be reachable by someone who isn't logged in yet (they don't have
// a working password until that page sets one). Auth is enforced per-route
// below instead, only where it actually applies.
const RequireAuth = ({ children }: { children: JSX.Element }) => {
  const user = getAuthenticatedUser();
  if (!user) {
    window.location.assign(`${getConfig().LOGIN_URL}?next=${encodeURIComponent(window.location.href)}`);
    return null;
  }
  return children;
};

subscribe(APP_READY, () => {
  root.render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/accept-invite" element={<AcceptInvite />} />
          <Route
            path="*"
            element={(
              <AppProvider wrapWithRouter={false}>
                <NavBar />
                <Routes>
                  <Route path="/" element={<RequireAuth><AdminHome /></RequireAuth>} />
                  <Route path="/management" element={<RequireAuth><AdminManagement /></RequireAuth>} />
                </Routes>
              </AppProvider>
            )}
          />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>,
  );
});

subscribe(APP_INIT_ERROR, (error: { message: any }) => {
  root.render(<ErrorPage message={error.message} />);
});

initialize({
  messages,
});
