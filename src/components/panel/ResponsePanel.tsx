import { useEffect, useMemo, useState } from "react";
import { RESPONSE_TYPING_CHAR_MS } from "../../constants/assistant";
import type { CharacterState, PanelSide } from "../../types/assistant";
import "./ResponsePanel.css";

type ResponsePanelProps = {
  text: string;
  side: PanelSide;
  state: CharacterState;
  onClose: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onMicClick?: () => void;
  onOpenSettings?: () => void;
};

const stateLabel: Record<CharacterState, string> = {
  idle: "Idle",
  listening: "Listening",
  thinking: "Thinking",
  talking: "Speaking",
};

export function ResponsePanel({
  text,
  side,
  state,
  onClose,
  onMouseEnter,
  onMouseLeave,
  onMicClick,
  onOpenSettings,
}: ResponsePanelProps) {
  const [displayText, setDisplayText] = useState("");
  const waveBars = useMemo(() => Array.from({ length: 6 }, (_, i) => i), []);

  useEffect(() => {
    setDisplayText("");
    if (!text) return;
    let index = 0;
    const interval = setInterval(() => {
      index += 1;
      setDisplayText(text.slice(0, index));
      if (index >= text.length) clearInterval(interval);
    }, RESPONSE_TYPING_CHAR_MS);
    return () => clearInterval(interval);
  }, [text]);

  return (
    <div
      className={`response-panel response-panel--${side}`}
      data-state={state}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="response-panel__motion">
        <div className="response-panel__shell">
          <div className="response-panel__header">
            <div className="response-panel__title">
              <span className="response-panel__brand">CUTE HELPER</span>
              <span className="response-panel__status">
                <span className="response-panel__status-dot" />
                {stateLabel[state]}
              </span>
            </div>
            <div className="response-panel__header-actions">
              {onOpenSettings ? (
                <button
                  className="panel__button panel__button--ghost"
                  type="button"
                  onClick={onOpenSettings}
                  aria-label="Open settings"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="panel__icon"
                    aria-hidden="true"
                  >
                    <path
                      d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Zm9.1 3.4-.9-.5a7.8 7.8 0 0 0-.5-1.3l.6-1a1 1 0 0 0-.2-1.2l-1.5-1.5a1 1 0 0 0-1.2-.2l-1 .6a7.8 7.8 0 0 0-1.3-.5l-.5-.9a1 1 0 0 0-.9-.6h-2.2a1 1 0 0 0-.9.6l-.5.9a7.8 7.8 0 0 0-1.3.5l-1-.6a1 1 0 0 0-1.2.2L4 7.6a1 1 0 0 0-.2 1.2l.6 1a7.8 7.8 0 0 0-.5 1.3l-.9.5a1 1 0 0 0-.6.9v2.2a1 1 0 0 0 .6.9l.9.5c.1.5.3.9.5 1.3l-.6 1a1 1 0 0 0 .2 1.2l1.5 1.5a1 1 0 0 0 1.2.2l1-.6c.4.2.8.4 1.3.5l.5.9a1 1 0 0 0 .9.6h2.2a1 1 0 0 0 .9-.6l.5-.9c.5-.1.9-.3 1.3-.5l1 .6a1 1 0 0 0 1.2-.2l1.5-1.5a1 1 0 0 0 .2-1.2l-.6-1c.2-.4.4-.8.5-1.3l.9-.5a1 1 0 0 0 .6-.9v-2.2a1 1 0 0 0-.6-.9Z"
                      fill="currentColor"
                    />
                  </svg>
                </button>
              ) : null}
            </div>
          </div>

          <div className="response-panel__body">
            <div className="response-panel__text" aria-live="polite">
              {displayText}
            </div>
          </div>

          <div className="response-panel__footer">
            <div className="response-panel__wave" aria-hidden="true">
              {waveBars.map((bar) => (
                <span key={bar} style={{ animationDelay: `${bar * 0.12}s` }} />
              ))}
            </div>
            <div className="response-panel__actions">
              {onMicClick ? (
                <button
                  className="panel__button panel__button--mic"
                  type="button"
                  onClick={onMicClick}
                  aria-label="Toggle microphone"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="panel__icon"
                    aria-hidden="true"
                  >
                    <path
                      d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-5 9a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.9V21h-2v-2.1A7 7 0 0 1 5 12h2Z"
                      fill="currentColor"
                    />
                  </svg>
                </button>
              ) : null}
              <button
                className="panel__button"
                type="button"
                onClick={() => window.electronAPI.copyToClipboard(text)}
                aria-label="Copy response"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="panel__icon"
                  aria-hidden="true"
                >
                  <path
                    d="M8 7a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2V7Zm-3 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h8v-2H5v-6h2V10H5Z"
                    fill="currentColor"
                  />
                </svg>
              </button>
              <button
                className="panel__button"
                type="button"
                onClick={onClose}
                aria-label="Close response"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="panel__icon"
                  aria-hidden="true"
                >
                  <path
                    d="m6.4 6.4 11.2 11.2m0-11.2L6.4 17.6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
