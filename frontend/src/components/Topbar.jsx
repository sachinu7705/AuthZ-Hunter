import { useEffect, useState } from "react";
import { Crosshair, Activity, Shield } from "lucide-react";

import api from "../services/api";
import { isDesktopOffline, isPrivateReporting } from "../services/appMode";

export default function Topbar() {
  const [online, setOnline] = useState(null);

  useEffect(() => {
    if (isPrivateReporting || isDesktopOffline) return;

    let active = true;

    async function checkHealth() {
      try {
        const { data } = await api.get("/health");

        if (active) {
          setOnline(data.status === "online");
        }
      } catch {
        if (active) setOnline(false);
      }
    }

    checkHealth();

    const timer = setInterval(checkHealth, 10000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <header className="topbar">
      <div className="topbar-title">
        API AUTHORIZATION SECURITY TESTER
      </div>

      <div className="topbar-status">

        <span className="status-pill">
          <Crosshair size={15} />
          {isDesktopOffline ? "Desktop offline" : isPrivateReporting
            ? "Web Edition"
            : "Local testing"}
        </span>

        <span className="status-pill">
          <Shield size={15} />
          Safe scope
        </span>

        <span
          className={`status-pill ${
            isPrivateReporting || isDesktopOffline || online ? "online" : ""
          }`}
        >
          <Activity size={15} />

          {isDesktopOffline ? "Offline data" : isPrivateReporting
            ? "Demonstration"
            : online === null
              ? "Checking backend"
              : online
                ? "Backend online"
                : "Backend offline"}
        </span>

      </div>
    </header>
  );
}