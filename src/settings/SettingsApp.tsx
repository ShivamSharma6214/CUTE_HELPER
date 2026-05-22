import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { PlanetMascot } from "../components/mascot/PlanetMascot";
import {
  MASCOT_COLOR_STORAGE_KEY,
  isMascotColorId,
  mascotColorOptions,
  type MascotColorId,
} from "../constants/mascotColors";
import type { CharacterState } from "../types/assistant";
import { DeveloperConsole } from "./components/DeveloperConsole";
import { SettingsSection } from "./components/SettingsSection";
import { SettingsSidebar } from "./components/SettingsSidebar";

const navItems = [
  { id: "general", label: "General", description: "Startup and alerts" },
  { id: "api-keys", label: "API Keys", description: "Providers" },
  { id: "voice", label: "Voice", description: "Persona and audio" },
  { id: "appearance", label: "Appearance", description: "Theme and glow" },
  { id: "models", label: "Models", description: "Routing" },
  { id: "memory", label: "Memory", description: "History" },
  { id: "advanced", label: "Advanced", description: "Debug" },
];

type GeneralSettings = {
  launchAtLogin: boolean;
  startHidden: boolean;
  trayQuickActions: boolean;
  defaultWorkspace: string;
};

const noop = () => {};

export default function SettingsApp() {
  const [activeId, setActiveId] = useState(navItems[0]?.id ?? "general");
  const [isLogsOpen, setIsLogsOpen] = useState(false);
  const [previewColorId, setPreviewColorId] = useState<MascotColorId>(() => {
    if (typeof window === "undefined") return "purple";
    const stored = window.localStorage.getItem(MASCOT_COLOR_STORAGE_KEY) ?? "";
    return isMascotColorId(stored) ? stored : "purple";
  });
  const [generalSettings, setGeneralSettings] = useState<GeneralSettings>({
    launchAtLogin: false,
    startHidden: false,
    trayQuickActions: true,
    defaultWorkspace: "",
  });
  const [workspaceDraft, setWorkspaceDraft] = useState("");
  const [generalLoaded, setGeneralLoaded] = useState(false);
  const sectionsRef = useRef<HTMLDivElement | null>(null);
  const previewState: CharacterState = "idle";
  const activeColor =
    mascotColorOptions.find((option) => option.id === previewColorId) ??
    mascotColorOptions[0];

  const previewStyle = useMemo(
    () =>
      ({
        "--bubble-size": "86px",
        ...activeColor.vars,
      }) as CSSProperties,
    [activeColor],
  );

  const handleSelect = (id: string) => {
    setActiveId(id);
  };

  useEffect(() => {
    const container = sectionsRef.current;
    if (container) container.scrollTop = 0;
  }, [activeId]);

  useEffect(() => {
    window.localStorage.setItem(MASCOT_COLOR_STORAGE_KEY, previewColorId);
  }, [previewColorId]);

  useEffect(() => {
    let isMounted = true;
    const loadGeneralSettings = async () => {
      try {
        const loaded = await window.electronAPI.getAppSettings();
        if (!isMounted) return;
        const next: GeneralSettings = {
          launchAtLogin: loaded.launchAtLogin,
          startHidden: loaded.startHidden,
          trayQuickActions: loaded.trayQuickActions,
          defaultWorkspace: loaded.defaultWorkspace,
        };
        setGeneralSettings(next);
        setWorkspaceDraft(next.defaultWorkspace);
      } catch {
        // Ignore settings load failures and keep defaults.
      } finally {
        if (isMounted) setGeneralLoaded(true);
      }
    };
    void loadGeneralSettings();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isLogsOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsLogsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLogsOpen]);

  const updateGeneralSetting = <K extends keyof GeneralSettings>(
    key: K,
    value: GeneralSettings[K],
  ) => {
    setGeneralSettings((prev) => ({ ...prev, [key]: value }));
    void window.electronAPI
      .updateAppSettings({ [key]: value })
      .then((saved) => {
        const next: GeneralSettings = {
          launchAtLogin: saved.launchAtLogin,
          startHidden: saved.startHidden,
          trayQuickActions: saved.trayQuickActions,
          defaultWorkspace: saved.defaultWorkspace,
        };
        setGeneralSettings(next);
        setWorkspaceDraft(next.defaultWorkspace);
      })
      .catch(() => {
        // Ignore update failures; user can retry by toggling again.
      });
  };

  const commitWorkspace = () => {
    const nextWorkspace = workspaceDraft;
    if (nextWorkspace === generalSettings.defaultWorkspace) return;
    updateGeneralSetting("defaultWorkspace", nextWorkspace);
  };

  const renderActiveSection = (): ReactNode => {
    switch (activeId) {
      case "general":
        return (
          <SettingsSection
            id="general"
            title="General"
            description="Startup behavior and assistant visibility."
          >
            <div className="settings-toggle-grid">
              <label className="settings-toggle">
                <input
                  type="checkbox"
                  checked={generalSettings.launchAtLogin}
                  onChange={(event) =>
                    updateGeneralSetting("launchAtLogin", event.target.checked)
                  }
                  disabled={!generalLoaded}
                />
                <span className="settings-toggle__control" />
                <span className="settings-toggle__text">
                  <span className="settings-toggle__title">
                    Launch at login
                  </span>
                  <span className="settings-toggle__hint">
                    Start quietly in the tray.
                  </span>
                </span>
              </label>
              <label className="settings-toggle">
                <input
                  type="checkbox"
                  checked={generalSettings.startHidden}
                  onChange={(event) =>
                    updateGeneralSetting("startHidden", event.target.checked)
                  }
                  disabled={!generalLoaded}
                />
                <span className="settings-toggle__control" />
                <span className="settings-toggle__text">
                  <span className="settings-toggle__title">Start hidden</span>
                  <span className="settings-toggle__hint">
                    Keep overlay off until summoned.
                  </span>
                </span>
              </label>
              <label className="settings-toggle">
                <input
                  type="checkbox"
                  checked={generalSettings.trayQuickActions}
                  onChange={(event) =>
                    updateGeneralSetting("trayQuickActions", event.target.checked)
                  }
                  disabled={!generalLoaded}
                />
                <span className="settings-toggle__control" />
                <span className="settings-toggle__text">
                  <span className="settings-toggle__title">
                    Tray quick actions
                  </span>
                  <span className="settings-toggle__hint">
                    Show shortcuts on tray menu.
                  </span>
                </span>
              </label>
            </div>
            <div className="settings-field">
              <label className="settings-label" htmlFor="workspace">
                Default workspace
              </label>
              <input
                id="workspace"
                className="settings-input"
                value={workspaceDraft}
                onChange={(event) => setWorkspaceDraft(event.target.value)}
                onBlur={commitWorkspace}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  commitWorkspace();
                  (event.currentTarget as HTMLInputElement).blur();
                }}
                placeholder="Auto-detect"
                disabled={!generalLoaded}
              />
              <p className="settings-help">
                Used when the assistant needs project context.
              </p>
            </div>
          </SettingsSection>
        );
      case "api-keys":
        return (
          <SettingsSection
            id="api-keys"
            title="API Keys"
            description="Secure access to language and voice models."
          >
            <div className="settings-field">
              <label className="settings-label" htmlFor="groq-key">
                Groq API key
              </label>
              <div className="settings-input-row">
                <input
                  id="groq-key"
                  className="settings-input"
                  type="password"
                  placeholder="gsk_..."
                />
                <button className="btn-ghost" type="button">
                  Validate
                </button>
              </div>
              <p className="settings-help">
                Used for chat completion and transcription.
              </p>
            </div>
            <div className="settings-field">
              <label className="settings-label" htmlFor="openai-key">
                Backup provider key
              </label>
              <input
                id="openai-key"
                className="settings-input"
                type="password"
                placeholder="Optional"
              />
            </div>
          </SettingsSection>
        );
      case "voice":
        return (
          <SettingsSection
            id="voice"
            title="Voice"
            description="Pick a tone, pace, and testing flow."
          >
            <div className="settings-field">
              <label className="settings-label" htmlFor="voice-select">
                Voice profile
              </label>
              <select id="voice-select" className="settings-select">
                <option>Calm Orbit</option>
                <option>Bright Nova</option>
                <option>Soft Focus</option>
              </select>
            </div>
            <div className="settings-field">
              <label className="settings-label" htmlFor="voice-rate">
                Speaking rate
              </label>
              <input
                id="voice-rate"
                className="settings-range"
                type="range"
                min="0.85"
                max="1.2"
                step="0.05"
                defaultValue="1"
              />
            </div>
            <div className="settings-field settings-field--row">
              <div>
                <div className="settings-label">Voice test</div>
                <p className="settings-help">
                  Play a short sample with current tuning.
                </p>
              </div>
              <button className="btn-primary" type="button">
                Test voice
              </button>
            </div>
          </SettingsSection>
        );
      case "appearance":
        return (
          <SettingsSection
            id="appearance"
            title="Appearance"
            description="Adjust the aura, glow, and panel mood."
          >
            <div className="settings-field">
              <label className="settings-label" htmlFor="theme-select">
                Theme preset
              </label>
              <select id="theme-select" className="settings-select">
                <option>Midnight Nebula</option>
                <option>Twilight Calm</option>
                <option>Soft Eclipse</option>
              </select>
            </div>
            <div className="settings-field">
              <label className="settings-label" htmlFor="glow-strength">
                Glow strength
              </label>
              <input
                id="glow-strength"
                className="settings-range"
                type="range"
                min="0.5"
                max="1.3"
                step="0.1"
                defaultValue="1"
              />
            </div>
            <div className="settings-field">
              <div className="settings-label">Mascot color</div>
              <div className="settings-color-grid">
                {mascotColorOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={`settings-color-chip ${
                      previewColorId === option.id ? "is-active" : ""
                    }`}
                    onClick={() => setPreviewColorId(option.id)}
                    aria-pressed={previewColorId === option.id}
                  >
                    <span
                      className="settings-color-chip__swatch"
                      style={
                        {
                          "--swatch-start": option.swatch[0],
                          "--swatch-end": option.swatch[1],
                        } as CSSProperties
                      }
                    />
                    <span className="settings-color-chip__meta">
                      <span className="settings-color-chip__label">
                        {option.label}
                      </span>
                      <span className="settings-color-chip__hint">
                        {option.hint}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="settings-toggle-grid">
              <label className="settings-toggle">
                <input type="checkbox" defaultChecked />
                <span className="settings-toggle__control" />
                <span className="settings-toggle__text">
                  <span className="settings-toggle__title">Subtle glass</span>
                  <span className="settings-toggle__hint">
                    Keep panels lightly translucent.
                  </span>
                </span>
              </label>
              <label className="settings-toggle">
                <input type="checkbox" defaultChecked />
                <span className="settings-toggle__control" />
                <span className="settings-toggle__text">
                  <span className="settings-toggle__title">
                    Ambient particles
                  </span>
                  <span className="settings-toggle__hint">
                    Soft stars around the assistant.
                  </span>
                </span>
              </label>
            </div>
          </SettingsSection>
        );
      case "models":
        return (
          <SettingsSection
            id="models"
            title="Models"
            description="Select a primary and fallback brain."
          >
            <div className="settings-field">
              <label className="settings-label" htmlFor="primary-model">
                Primary model
              </label>
              <select id="primary-model" className="settings-select">
                <option>meta-llama/llama-4-scout-17b</option>
                <option>meta-llama/llama-3.3-70b</option>
                <option>mixtral-8x7b</option>
              </select>
            </div>
            <div className="settings-field">
              <label className="settings-label" htmlFor="fallback-model">
                Fallback model
              </label>
              <select id="fallback-model" className="settings-select">
                <option>meta-llama/llama-4-scout-17b</option>
                <option>mixtral-8x7b</option>
                <option>gemma-2-27b</option>
              </select>
            </div>
            <div className="settings-toggle-grid">
              <label className="settings-toggle">
                <input type="checkbox" defaultChecked />
                <span className="settings-toggle__control" />
                <span className="settings-toggle__text">
                  <span className="settings-toggle__title">Auto fallback</span>
                  <span className="settings-toggle__hint">
                    Switch if latency spikes.
                  </span>
                </span>
              </label>
            </div>
          </SettingsSection>
        );
      case "memory":
        return (
          <SettingsSection
            id="memory"
            title="Memory"
            description="Control how long sessions are remembered."
          >
            <div className="settings-field">
              <label className="settings-label" htmlFor="memory-depth">
                Memory depth
              </label>
              <select id="memory-depth" className="settings-select">
                <option>Last 6 turns</option>
                <option>Last 12 turns</option>
                <option>Session only</option>
              </select>
            </div>
            <div className="settings-field settings-field--row">
              <div>
                <div className="settings-label">Conversation history</div>
                <p className="settings-help">Erase stored context instantly.</p>
              </div>
              <button className="btn-ghost" type="button">
                Clear history
              </button>
            </div>
          </SettingsSection>
        );
      case "advanced":
      default:
        return (
          <SettingsSection
            id="advanced"
            title="Advanced"
            description="Developer tools and diagnostics."
          >
            <div className="settings-toggle-grid">
              <label className="settings-toggle">
                <input type="checkbox" />
                <span className="settings-toggle__control" />
                <span className="settings-toggle__text">
                  <span className="settings-toggle__title">Debug logging</span>
                  <span className="settings-toggle__hint">
                    Capture verbose console output.
                  </span>
                </span>
              </label>
              <label className="settings-toggle">
                <input type="checkbox" />
                <span className="settings-toggle__control" />
                <span className="settings-toggle__text">
                  <span className="settings-toggle__title">
                    Experimental UI
                  </span>
                  <span className="settings-toggle__hint">
                    Try upcoming companion visuals.
                  </span>
                </span>
              </label>
            </div>
            <div className="settings-field settings-field--row">
              <div>
                <div className="settings-label">Reset assistant</div>
                <p className="settings-help">
                  Restore defaults and clear caches.
                </p>
              </div>
              <button className="btn-danger" type="button">
                Reset
              </button>
            </div>
          </SettingsSection>
        );
    }
  };

  return (
    <div className="settings-root">
      <SettingsSidebar
        items={navItems}
        activeId={activeId}
        onSelect={handleSelect}
        onOpenLogs={() => setIsLogsOpen(true)}
      />

      <main className="settings-main">
        <header className="settings-header">
          <div>
            <div className="settings-header__eyebrow">Settings</div>
            <h1 className="settings-header__title">
              CUTE HELPER Control Center
            </h1>
            <p className="settings-header__subtitle">
              Shape how your companion listens, responds, and glows.
            </p>
          </div>
          <div className="settings-header__actions">
            <button className="btn-ghost" type="button">
              Check updates
            </button>
            <button className="btn-primary" type="button">
              Save changes
            </button>
          </div>
        </header>

        <div className="settings-content">
          <div className="settings-sections" ref={sectionsRef}>
            {renderActiveSection()}
          </div>

          <aside className="settings-aside">
            <div className="settings-preview">
              <div className="settings-preview__header">Assistant preview</div>
              <div className="settings-preview__body">
                <PlanetMascot
                  state={previewState}
                  isDragging={false}
                  onClick={noop}
                  onMouseEnter={noop}
                  onMouseLeave={noop}
                  onMouseDown={noop}
                  className="settings-preview__mascot"
                  style={previewStyle}
                />
                <div className="settings-preview__label">
                  {activeColor.label} aura
                </div>
              </div>
            </div>

            <div className="settings-card settings-card--compact">
              <div className="settings-card__header">
                <div>
                  <h3 className="settings-card__title">Memory snapshot</h3>
                  <p className="settings-card__description">
                    Live context for the current session.
                  </p>
                </div>
              </div>
              <div className="settings-metrics">
                <div>
                  <div className="settings-metric__value">6</div>
                  <div className="settings-metric__label">Turns stored</div>
                </div>
                <div>
                  <div className="settings-metric__value">18 KB</div>
                  <div className="settings-metric__label">Memory size</div>
                </div>
              </div>
              <button className="btn-ghost" type="button">
                Export session
              </button>
            </div>
          </aside>
        </div>
      </main>

      {isLogsOpen ? (
        <div
          className="settings-logs-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-logs-title"
        >
          <button
            className="settings-logs-modal__backdrop"
            type="button"
            onClick={() => setIsLogsOpen(false)}
            aria-label="Close developer console"
          />
          <section className="settings-logs-modal__panel">
            <header className="settings-logs-modal__header">
              <div>
                <div className="settings-header__eyebrow">Diagnostics</div>
                <h2 className="settings-logs-modal__title" id="settings-logs-title">
                  Developer Console
                </h2>
                <p className="settings-card__description">
                  Live runtime diagnostics and event trace.
                </p>
              </div>
              <button
                className="btn-ghost"
                type="button"
                onClick={() => setIsLogsOpen(false)}
              >
                Close
              </button>
            </header>

            <DeveloperConsole showHeader={false} className="dev-console--modal" />
          </section>
        </div>
      ) : null}
    </div>
  );
}
