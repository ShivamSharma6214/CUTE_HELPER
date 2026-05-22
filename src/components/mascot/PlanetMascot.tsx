import type { CSSProperties, MouseEvent as ReactMouseEvent } from "react";
import type { CharacterState } from "../../types/assistant";
import "./PlanetMascot.css";

export type MascotExpression =
  | "happy"
  | "attentive"
  | "thinking"
  | "excited"
  | "sleepy"
  | "surprised";

type PlanetMascotProps = {
  state: CharacterState;
  isDragging: boolean;
  onClick: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onMouseDown: (event: ReactMouseEvent<HTMLDivElement>) => void;
  expression?: MascotExpression;
  className?: string;
  style?: CSSProperties;
};

const stateExpression: Record<CharacterState, MascotExpression> = {
  idle: "sleepy",
  listening: "attentive",
  thinking: "thinking",
  talking: "excited",
};

export function PlanetMascot({
  state,
  isDragging,
  onClick,
  onMouseEnter,
  onMouseLeave,
  onMouseDown,
  expression,
  className,
  style,
}: PlanetMascotProps) {
  const activeExpression = expression ?? stateExpression[state];

  return (
    <div
      className={`planet ${className ?? ""}`.trim()}
      data-state={state}
      data-expression={activeExpression}
      data-dragging={isDragging}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onMouseDown={onMouseDown}
      style={style}
      role="button"
      aria-label="CUTE HELPER"
    >
      <div className="planet__float">
        <div className="planet__stars planet__stars--back" aria-hidden="true" />
        <div className="planet__aura" aria-hidden="true" />
        <div className="planet__ring planet__ring--back" aria-hidden="true" />
        <div className="planet__body">
          <div className="planet__nebula" aria-hidden="true" />
          <div className="planet__haze" aria-hidden="true" />
          <div className="planet__texture" aria-hidden="true" />
          <div className="planet__shine" aria-hidden="true" />
          <div className="planet__face">
            <span className="planet__eye planet__eye--left" />
            <span className="planet__eye planet__eye--right" />
            <span className="planet__mouth" />
          </div>
        </div>
        <div className="planet__ring planet__ring--front" aria-hidden="true" />
        <div className="planet__stars planet__stars--front" aria-hidden="true" />
      </div>
    </div>
  );
}
