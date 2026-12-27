import { useId } from "react";

export default function SentinelRobot({ scanning = false }) {
  const id = useId().replaceAll(":", "");

  return (
    <div className={`sentinel ${scanning ? "scanning" : ""}`}>
      <div className="sentinel-label">
        AUTHZ SENTINEL CORE
      </div>

      <svg viewBox="0 0 320 320" className="robot-svg">
        <defs>
          <linearGradient id={`${id}-metal`}>
            <stop stopColor="#dcefff" />
            <stop offset=".5" stopColor="#7698b2" />
            <stop offset="1" stopColor="#1c344c" />
          </linearGradient>

          <radialGradient id={`${id}-light`}>
            <stop stopColor="#ffffff" />
            <stop offset=".45" stopColor="#00e5ff" />
            <stop offset="1" stopColor="#007d9c" />
          </radialGradient>
        </defs>

        <g className="hologram-platform">
          {[0, 1, 2, 3].map((n) => (
            <ellipse
              key={n}
              cx="160"
              cy="272"
              rx={45 + n * 20}
              ry={10 + n * 6}
              fill="none"
              stroke="#00e5ff"
              strokeOpacity={0.9 - n * 0.19}
            />
          ))}
        </g>

        <g className="robot-float">
          <ellipse
            cx="160" cy="170" rx="143" ry="40"
            fill="none" stroke="#00bbf9"
            opacity=".6"
          />

          <rect
            x="83" y="70" width="16" height="62"
            rx="7" fill={`url(#${id}-metal)`}
            stroke="#00bbf9"
          />

          <rect
            x="221" y="70" width="16" height="62"
            rx="7" fill={`url(#${id}-metal)`}
            stroke="#00bbf9"
          />

          <rect
            x="96" y="45" width="128" height="105"
            rx="45" fill={`url(#${id}-metal)`}
            stroke="#79eaff" strokeWidth="2"
          />

          <rect
            x="105" y="78" width="110" height="54"
            rx="24" fill="#020c17"
            stroke="#00bbf9"
          />

          {[135, 185].map((x) => (
            <g key={x} className="robot-eye">
              <circle
                cx={x} cy="104" r="17"
                fill="#00e5ff" opacity=".15"
              />

              <circle
                cx={x} cy="104" r="12"
                fill={`url(#${id}-light)`}
              />
            </g>
          ))}

          <rect
            x="143" y="148" width="34" height="17"
            rx="5" fill="#132c40"
          />

          {[98, 222].map((x) => (
            <ellipse
              key={x}
              cx={x} cy="182" rx="22" ry="29"
              fill={`url(#${id}-metal)`}
              stroke="#00bbf9"
            />
          ))}

          <path
            d="M112 165 Q160 150 208 165
               L202 205 Q190 234 160 240
               Q130 234 118 205Z"
            fill={`url(#${id}-metal)`}
            stroke="#79eaff"
            strokeWidth="2"
          />

          <circle
            cx="160" cy="192" r="24"
            fill="#12374e" stroke="#00bbf9"
          />

          <circle
            cx="160" cy="192" r="15"
            fill={`url(#${id}-light)`}
          />

          <path
            d="M17 170 Q160 251 303 170"
            fill="none" stroke="#00e5ff"
            strokeWidth="2"
          />
        </g>
      </svg>

      <div className="sentinel-status">
        <span className="status-dot" />
        {scanning ? "ASSESSMENT RUNNING" : "AWAITING ASSESSMENT"}
      </div>
    </div>
  );
}
