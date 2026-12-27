import { NavLink } from "react-router-dom";
import { isDesktopOffline, isPrivateReporting } from "../services/appMode";

import {
  ShieldCheck,
  LayoutDashboard,
  FileCode,
  Network,
  Users,
  Cpu,
  ShieldAlert,
  GitCompare,
  FileText,
  History,
  Settings,
  Box,
} from "lucide-react";

const navigation = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "API Import", path: "/import", icon: FileCode },
  { name: "Endpoints", path: "/endpoints", icon: Network },
  { name: "Identities", path: "/identities", icon: Users },
  { name: "Test Engine", path: "/engine", icon: Cpu },
  { name: "Findings", path: "/findings", icon: ShieldAlert },
  { name: "Evidence", path: "/evidence", icon: GitCompare },
  { name: "Reports", path: "/reports", icon: FileText },
  { name: "Scan History", path: "/history", icon: History },
  { name: "Settings", path: "/settings", icon: Settings },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">

      <div className="brand">
        <ShieldCheck size={38} />

        <div>
          <h2>AUTHZ HUNTER</h2>

          <small>
            {isDesktopOffline ? "SECURITY COMMAND CENTER" : isPrivateReporting
              ? "WEB EDITION"
              : "SECURITY COMMAND CENTER"}
          </small>
        </div>
      </div>

      <nav className="navigation">

        {navigation.map(({ name, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/"}
            title={name}
            className={({ isActive }) =>
              `nav-item ${isActive ? "active" : ""}`
            }
          >
            <Icon size={19} />
            <span>{name}</span>
          </NavLink>
        ))}

      </nav>

      <div className="sidebar-bottom">

        <div className="target-card">
          <Box size={28} />

          <div>
            <strong>OWASP crAPI</strong>

            <small>
              {isDesktopOffline ? "Offline fixture" : isPrivateReporting
                ? "Demonstration target"
                : "Local lab target"}
            </small>
          </div>
        </div>

        <p className="version">
          AUTHZ HUNTER v0.1.0
        </p>

      </div>

    </aside>
  );
}