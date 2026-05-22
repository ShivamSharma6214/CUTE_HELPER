import React from "react";
import ReactDOM from "react-dom/client";
import SettingsApp from "./SettingsApp";
import "./settings.css";
import { initDebugConsoleBridge } from "../utils/debugConsoleBridge";

initDebugConsoleBridge("settings");

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <SettingsApp />
  </React.StrictMode>,
);
