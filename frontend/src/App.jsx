import { BrowserRouter, HashRouter, Routes, Route } from "react-router-dom";

import AppLayout from "./layouts/AppLayout";
import ScrollToTop from "./components/ScrollToTop";

import Dashboard from "./pages/Dashboard";
import APIImport from "./pages/APIImport";
import Endpoints from "./pages/Endpoints";
import Identities from "./pages/Identities";
import TestEngine from "./pages/TestEngine";
import ReportingEngine from "./pages/ReportingEngine";
import Findings from "./pages/Findings";
import Evidence from "./pages/Evidence";
import Reports from "./pages/Reports";
import ScanHistory from "./pages/ScanHistory";
import Settings from "./pages/Settings";

import {
  isDesktopOffline,
  isPrivateReporting
} from "./services/appMode";

const Router =
  window.location.protocol === "file:"
    ? HashRouter
    : BrowserRouter;

export default function App() {
  return (
    <Router>
      <ScrollToTop />

      <Routes>
        <Route path="/" element={<AppLayout />}>

          <Route index element={<Dashboard />} />

          <Route
            path="import"
            element={<APIImport readOnly={isPrivateReporting} />}
          />

          <Route
            path="endpoints"
            element={<Endpoints readOnly={isPrivateReporting} />}
          />

          <Route
            path="identities"
            element={<Identities readOnly={isPrivateReporting} />}
          />

          <Route
            path="engine"
            element={
              isDesktopOffline
                ? <p>Desktop edition has been removed.</p>
                : isPrivateReporting
                ? <ReportingEngine />
                : <TestEngine />
            }
          />

          <Route path="findings" element={<Findings />} />

          <Route
            path="evidence"
            element={<Evidence readOnly={isPrivateReporting} />}
          />

          <Route path="reports" element={<Reports />} />

          <Route path="history" element={<ScanHistory />} />

          <Route
            path="settings"
            element={<Settings readOnly={isPrivateReporting} />}
          />

        </Route>
      </Routes>
    </Router>
  );
}
