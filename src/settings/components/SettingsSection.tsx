import type { ReactNode } from "react";

type SettingsSectionProps = {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
};

export function SettingsSection({
  id,
  title,
  description,
  children,
}: SettingsSectionProps) {
  return (
    <section id={id} className="settings-card">
      <header className="settings-card__header">
        <div>
          <h2 className="settings-card__title">{title}</h2>
          <p className="settings-card__description">{description}</p>
        </div>
      </header>
      <div className="settings-card__content">{children}</div>
    </section>
  );
}
