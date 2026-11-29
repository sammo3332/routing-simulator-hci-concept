import { useEffect } from "react";
import { GOLD } from "../styles/sharedStyles";
import {
  DEMO_BADGE,
  DEMO_DOCUMENT_TITLE,
  DEMO_REFERENCE_LABEL,
  DEMO_REFERENCE_URL,
  DEMO_TEXT,
  isDemoBuild,
} from "../utils/demoNotice";

const SHOW_DEMO_NOTICE = isDemoBuild(import.meta.env);

// Dauerhaft sichtbare Kennzeichnung der öffentlichen Demo; nur im Demo-Build.
export default function DemoNotice() {
  useEffect(() => {
    if (SHOW_DEMO_NOTICE) document.title = DEMO_DOCUMENT_TITLE;
  }, []);

  if (!SHOW_DEMO_NOTICE) return null;
  return (
    <div
      role="note"
      aria-label={DEMO_BADGE}
      style={{
        flexShrink: 0,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "4px 12px",
        padding: "6px 18px",
        background: "rgba(251,191,36,.10)",
        borderBottom: "1px solid rgba(251,191,36,.35)",
        color: "#e2e8f4",
        fontSize: 11.5,
        lineHeight: 1.45,
      }}
    >
      <strong style={{ color: GOLD, textTransform: "uppercase", letterSpacing: ".08em", fontSize: 10.5 }}>
        {DEMO_BADGE}
      </strong>
      <span style={{ flex: "1 1 420px", minWidth: 0 }}>{DEMO_TEXT}</span>
      <a
        href={DEMO_REFERENCE_URL}
        target="_blank"
        rel="noreferrer"
        style={{ color: GOLD, fontWeight: 700, whiteSpace: "nowrap" }}
      >
        {DEMO_REFERENCE_LABEL} ↗
      </a>
    </div>
  );
}
