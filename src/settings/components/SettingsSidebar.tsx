type SettingsNavItem = {
  id: string;
  label: string;
  description?: string;
};

type SettingsSidebarProps = {
  items: SettingsNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  onOpenLogs: () => void;
};

export function SettingsSidebar({
  items,
  activeId,
  onSelect,
  onOpenLogs,
}: SettingsSidebarProps) {
  return (
    <aside className="settings-sidebar">
      <div className="settings-brand">
        <div className="settings-brand__logo" aria-hidden="true" />
        <div>
          <div className="settings-brand__title">CUTE HELPER</div>
          <div className="settings-brand__subtitle">Desktop Companion</div>
        </div>
      </div>

      <nav className="settings-nav">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`settings-nav__item ${
              activeId === item.id ? "is-active" : ""
            }`}
            onClick={() => onSelect(item.id)}
          >
            <span className="settings-nav__marker" aria-hidden="true" />
            <span className="settings-nav__label">{item.label}</span>
            {item.description ? (
              <span className="settings-nav__desc">{item.description}</span>
            ) : null}
          </button>
        ))}
      </nav>

      <div className="settings-sidebar__footer">
        <div className="settings-sidebar__status">
          <span className="settings-status-dot" aria-hidden="true" />
          Companion online
        </div>
        <button className="settings-link" type="button" onClick={onOpenLogs}>
          Open logs
        </button>
      </div>
    </aside>
  );
}
