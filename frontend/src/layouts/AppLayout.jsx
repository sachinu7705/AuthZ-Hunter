import { Outlet } from "react-router-dom";

import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import GuestPreview from "../components/GuestPreview";

import { isDesktopOffline, isPrivateReporting } from "../services/appMode";

export default function AppLayout() {
  return (
    <div className="app-shell">

      <Sidebar
        profileName={isDesktopOffline ? "Desktop User" : isPrivateReporting ? "Visitor" : "Local User"}
        profileRole={
          isDesktopOffline ? "Offline workspace" : isPrivateReporting
            ? "Demonstration"
            : "Local laboratory user"
        }
      />

      <div className="workspace">

        <Topbar />

        <main className="main-content">
          {isDesktopOffline && <p className="sub" style={{marginBottom:14}}>Offline workspace · synthetic diagnostics and imported records only. No live API requests.</p>}
          {isPrivateReporting
            ? <GuestPreview />
            : <Outlet />}
        </main>

      </div>

    </div>
  );
}