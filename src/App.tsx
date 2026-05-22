import { useEffect, useMemo, useState, type CSSProperties } from "react";
import "./App.css";
import { PlanetMascot } from "./components/mascot/PlanetMascot";
import { ResponsePanel } from "./components/panel/ResponsePanel";
import {
  BUBBLE_CONTAINER_SIZE,
  BUBBLE_DIAMETER,
  BUBBLE_RADIUS,
  RESPONSE_PANEL_GAP,
  RESPONSE_PANEL_MAX_HEIGHT,
  RESPONSE_PANEL_MAX_WIDTH,
} from "./constants/assistant";
import {
  MASCOT_COLOR_STORAGE_KEY,
  isMascotColorId,
  mascotColorOptions,
  type MascotColorId,
} from "./constants/mascotColors";
import { useAssistantController } from "./hooks/useAssistantController";

function App() {
  const [mascotColorId, setMascotColorId] = useState<MascotColorId>(() => {
    const stored = window.localStorage.getItem(MASCOT_COLOR_STORAGE_KEY) ?? "";
    return isMascotColorId(stored) ? stored : "purple";
  });
  const {
    bubbleAnchorRef,
    bubbleText,
    dismissResponsePanel,
    handleClick,
    handleMouseDown,
    handleMouseEnter,
    handleMouseLeave,
    isDragging,
    panelSide,
    showFollowUpHint,
    state,
  } = useAssistantController();

  const layoutVars: CSSProperties = {
    "--panel-width": `${RESPONSE_PANEL_MAX_WIDTH}px`,
    "--panel-height": `${RESPONSE_PANEL_MAX_HEIGHT}px`,
    "--panel-gap": `${RESPONSE_PANEL_GAP}px`,
    "--bubble-size": `${BUBBLE_DIAMETER}px`,
    "--bubble-radius": `${BUBBLE_RADIUS}px`,
    "--bubble-container-size": `${BUBBLE_CONTAINER_SIZE}px`,
  } as CSSProperties;
  const activeMascotColor =
    mascotColorOptions.find((option) => option.id === mascotColorId) ??
    mascotColorOptions[0];
  const mascotStyle = useMemo(
    () => ({ ...activeMascotColor.vars }) as CSSProperties,
    [activeMascotColor],
  );

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== MASCOT_COLOR_STORAGE_KEY) return;
      const next = event.newValue ?? "";
      if (isMascotColorId(next)) {
        setMascotColorId(next);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const handleOpenSettings = () => {
    window.electronAPI.openSettings?.();
  };

  return (
    <div className="assistant-root" style={layoutVars}>
      <div className="assistant-anchor" ref={bubbleAnchorRef}>
        {showFollowUpHint ? (
          <div className="follow-up-hint">Anything else?</div>
        ) : null}
        {bubbleText ? (
          <ResponsePanel
            text={bubbleText}
            side={panelSide}
            state={state}
            onClose={dismissResponsePanel}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onMicClick={handleClick}
            onOpenSettings={handleOpenSettings}
          />
        ) : null}
        <PlanetMascot
          state={state}
          isDragging={isDragging}
          onClick={handleClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onMouseDown={handleMouseDown}
          style={mascotStyle}
        />
      </div>
    </div>
  );
}

export default App;
