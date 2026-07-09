import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { X, Sun, Sunset, Moon, Circle, Leaf, RefreshCw, CalendarCheck2, CheckCircle2, AlertCircle } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api, formatApiError } from "@/lib/api";

const SETTINGS_KEY = (uid) => `calendry.v1.${uid || "anon"}.settings`;

export const defaultSettings = {
  defaultTab: "home",
  defaultView: "week",
  accent: "#4A3F35",
  theme: "warm",       // 'warm' | 'light' | 'sage' | 'dusk' | 'dark' | 'mono'
  showWeekends: true,
  compactMode: false,
  startWeekOn: "sun",  // 'sun' | 'mon'
  timeFormat: "12h",   // '12h' | '24h'
};

export function loadSettings(uid) {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY(uid));
    return raw ? { ...defaultSettings, ...JSON.parse(raw) } : defaultSettings;
  } catch {
    return defaultSettings;
  }
}
export function saveSettings(uid, s) {
  localStorage.setItem(SETTINGS_KEY(uid), JSON.stringify(s));
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme || "warm");
}

const ACCENTS = ["#4A3F35", "#617A4D", "#A8734A", "#7A5E7A", "#547A82", "#A35C65"];

const THEMES = [
  { id: "warm",  label: "Warm",  desc: "Ivory & clay",     Icon: Sun    },
  { id: "light", label: "Light", desc: "Cool & bright",    Icon: Sun    },
  { id: "sage",  label: "Sage",  desc: "Soft botanical",   Icon: Leaf   },
  { id: "dusk",  label: "Dusk",  desc: "Plum evenings",    Icon: Sunset },
  { id: "dark",  label: "Dark",  desc: "Cool slate night", Icon: Moon   },
  { id: "mono",  label: "Mono",  desc: "Black & grey",     Icon: Circle },
];

export default function SettingsModal({ settings, onChange, onClose, onSyncGoogleCalendar }) {
  const { user, logout } = useAuth();

  useEffect(() => {
    document.documentElement.style.setProperty("--accent", settings.accent);
  }, [settings.accent]);

  useEffect(() => {
    applyTheme(settings.theme);
  }, [settings.theme]);

  const set = (patch) => onChange({ ...settings, ...patch });

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      data-testid="settings-modal"
      className="fixed inset-0 z-50 bg-clay-800/25 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", stiffness: 300, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white rounded-[2rem] border border-ivory-300 shadow-[0_30px_80px_-30px_rgba(74,63,53,0.35)] p-8 md:p-10 relative"
      >
        <button
          onClick={onClose}
          data-testid="settings-close"
          className="absolute top-5 right-5 p-2 rounded-full text-clay-500 hover:text-clay-700 hover:bg-ivory-200 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-xs uppercase tracking-widest text-clay-500 mb-1">Preferences</div>
        <h2 className="font-serif text-3xl text-clay-700">Settings</h2>
        <div className="text-sm text-clay-500 mt-1 mb-6">{user?.email}</div>

        {/* Theme */}
        <Row label="Theme">
          <div className="flex gap-2 flex-wrap">
            {THEMES.map(({ id, label, desc, Icon }) => {
              const active = (settings.theme || "warm") === id;
              return (
                <button
                  key={id}
                  onClick={() => set({ theme: id })}
                  data-testid={`setting-theme-${id}`}
                  title={desc}
                  className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl border text-xs transition-all ${
                    active
                      ? "border-clay-700 bg-ivory-100 text-clay-700 shadow-sm"
                      : "border-ivory-300 text-clay-500 hover:border-clay-500 hover:text-clay-700"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              );
            })}
          </div>
        </Row>

        <Row label="Default page">
          <Segmented
            value={settings.defaultTab}
            options={[["home","Home"],["calendar","Calendar"],["tasks","Tasks"],["notes","Notes"]]}
            onChange={(v) => set({ defaultTab: v })}
            testidPrefix="setting-default-tab"
          />
        </Row>

        <Row label="Default calendar view">
          <Segmented
            value={settings.defaultView}
            options={[["day","Day"],["week","Week"],["month","Month"]]}
            onChange={(v) => set({ defaultView: v })}
            testidPrefix="setting-default-view"
          />
        </Row>

        <Row label="Accent color">
          <div className="flex gap-2">
            {ACCENTS.map((c) => (
              <button
                key={c}
                onClick={() => set({ accent: c })}
                data-testid={`setting-accent-${c}`}
                className={`w-7 h-7 rounded-full transition-transform ${settings.accent === c ? "ring-2 ring-offset-2 ring-offset-white scale-110" : "hover:scale-110"}`}
                style={{ background: c, boxShadow: settings.accent === c ? `0 0 0 2px ${c}` : "none" }}
              />
            ))}
          </div>
        </Row>

        <Row label="Start week on">
          <Segmented
            value={settings.startWeekOn}
            options={[["sun","Sunday"],["mon","Monday"]]}
            onChange={(v) => set({ startWeekOn: v })}
            testidPrefix="setting-start-week"
          />
        </Row>

        <Row label="Time format">
          <Segmented
            value={settings.timeFormat}
            options={[["12h","12-hour"],["24h","24-hour"]]}
            onChange={(v) => set({ timeFormat: v })}
            testidPrefix="setting-time-format"
          />
        </Row>

        <Row label="Compact mode">
          <Toggle value={settings.compactMode} onChange={(v) => set({ compactMode: v })} testid="setting-compact" />
        </Row>

        <div className="mt-6 pt-6 border-t border-ivory-300">
          <div className="text-xs uppercase tracking-widest text-clay-500 mb-3">Connected apps</div>
          <GoogleCalendarRow onSync={onSyncGoogleCalendar} />
        </div>

        <div className="mt-8 pt-6 border-t border-ivory-300 flex items-center justify-between">
          <button
            onClick={logout}
            data-testid="settings-logout"
            className="text-sm text-[#A35C65] hover:underline"
          >
            Sign out
          </button>
          <button
            onClick={onClose}
            data-testid="settings-done"
            className="px-5 py-2 rounded-full bg-clay-700 text-ivory-100 hover:bg-clay-800 transition-colors font-medium"
          >
            Done
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function GoogleCalendarRow({ onSync }) {
  const [status, setStatus] = useState("checking"); // checking | connected | disconnected | not-owner
  const [syncState, setSyncState] = useState("idle"); // idle | syncing | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .get("/integrations/google-calendar/status")
      .then(({ data }) => {
        if (cancelled) return;
        if (!data.owner) setStatus("not-owner");
        else setStatus(data.connected ? "connected" : "disconnected");
      })
      .catch(() => !cancelled && setStatus("disconnected"));
    return () => { cancelled = true; };
  }, []);

  const runSync = async () => {
    setSyncState("syncing");
    setError("");
    try {
      const data = await onSync?.();
      setResult({ pushed: data?.pushed?.length || 0, pulled: data?.pulled?.length || 0, failed: data?.failed?.length || 0 });
      setSyncState("done");
    } catch (e) {
      setError(formatApiError(e?.response?.data?.detail) || "Sync failed. Try again.");
      setSyncState("error");
    }
  };

  return (
    <div className="rounded-2xl border border-ivory-300 p-4 flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-ivory-100 flex items-center justify-center shrink-0">
        <CalendarCheck2 className="w-5 h-5 text-clay-600" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-clay-700">Google Calendar</div>
        <div className="text-xs text-clay-500 mt-0.5">
          {status === "checking" && "Checking connection…"}
          {status === "connected" && syncState === "idle" && "Connected — sync events both ways."}
          {status === "connected" && syncState === "syncing" && "Syncing…"}
          {status === "connected" && syncState === "done" && result && (
            <span className={`inline-flex items-center gap-1 ${result.failed ? "text-[#A35C65]" : "text-olive-600"}`}>
              {result.failed ? <AlertCircle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
              Synced — sent {result.pushed}, received {result.pulled}
              {result.failed ? `, ${result.failed} failed` : ""}
            </span>
          )}
          {status === "connected" && syncState === "error" && (
            <span className="inline-flex items-center gap-1 text-[#A35C65]">
              <AlertCircle className="w-3 h-3" /> {error}
            </span>
          )}
          {status === "disconnected" && "Not connected."}
          {status === "not-owner" && "Only the calendar owner account can sync (one Google account per app)."}
        </div>
      </div>
      {status === "connected" && (
        <button
          onClick={runSync}
          disabled={syncState === "syncing"}
          data-testid="setting-sync-google-calendar"
          className="shrink-0 inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-full border border-ivory-300 text-clay-700 hover:border-clay-500 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncState === "syncing" ? "animate-spin" : ""}`} />
          Sync now
        </button>
      )}
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-ivory-200">
      <div className="text-sm text-clay-700">{label}</div>
      <div>{children}</div>
    </div>
  );
}

function Segmented({ value, options, onChange, testidPrefix }) {
  return (
    <div className="bg-ivory-100 p-1 rounded-full flex gap-1 border border-ivory-300">
      {options.map(([v, l]) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          data-testid={`${testidPrefix}-${v}`}
          className={`px-3 py-1 rounded-full text-xs transition-colors ${value === v ? "bg-white text-clay-700 shadow-sm border border-ivory-300" : "text-clay-500 hover:text-clay-700"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function Toggle({ value, onChange, testid }) {
  return (
    <button
      onClick={() => onChange(!value)}
      data-testid={testid}
      className={`relative w-11 h-6 rounded-full transition-colors ${value ? "bg-clay-700" : "bg-ivory-300"}`}
    >
      <motion.span
        layout
        className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm"
        animate={{ x: value ? 20 : 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
      />
    </button>
  );
}
