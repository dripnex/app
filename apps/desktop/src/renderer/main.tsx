import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LicenseProvider } from './contexts/LicenseContext';
// Initialize Sentry before App
import { initSentry } from './sentry';
initSentry();
import './styles/global.css';
import { UserStyles } from './components/UserStyles';
import { UserKeymap } from './components/UserKeymap';
import { BootScreen } from './components/boot/BootScreen';
import { applySavedAppearance, bootPanes } from './components/boot/bootState';

// Detect which view to render based on query param
const params = new URLSearchParams(window.location.search);
const view = params.get('view') || 'main';

// Lazy load components
const App = lazy(() => import('./App').then(m => ({ default: m.App })));
const SettingsApp = lazy(() =>
  import('./pages/settings/SettingsApp').then(m => ({ default: m.SettingsApp }))
);
const QuickCapture = lazy(() =>
  import('./components/QuickCapture').then(m => ({ default: m.QuickCapture }))
);
const StartupProblem = lazy(() =>
  import('./components/boot/StartupProblem').then(m => ({ default: m.StartupProblem }))
);

// Settings view needs LicenseProvider (used by AccountSection)
const SettingsView = () => (
  <LicenseProvider>
    <SettingsApp />
  </LicenseProvider>
);

// QueryClient shared across views
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      retry: 1,
    },
  },
});

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element not found');
}

// Render the appropriate view
const VIEWS: Record<string, React.ComponentType> = {
  settings: SettingsView,
  'quick-capture': QuickCapture,
  'startup-problem': StartupProblem,
};
const RootComponent = VIEWS[view] ?? App;

// Set before the first paint, so the window never opens in the wrong color or size.
applySavedAppearance();

createRoot(container).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <UserStyles />
      <UserKeymap />
      <Suspense fallback={<BootScreen panes={bootPanes(window.location.search)} />}>
        <RootComponent />
      </Suspense>
    </QueryClientProvider>
  </React.StrictMode>
);
