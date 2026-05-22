export {};

declare global {
  type AppSettings = {
    launchAtLogin: boolean;
    startHidden: boolean;
    trayQuickActions: boolean;
    defaultWorkspace: string;
    lastWindowPosition: { x: number; y: number } | null;
  };

  interface Window {
    electronAPI: {
      setIgnoreMouse: (ignore: boolean) => void;
      moveWindow: (delta: { deltaX: number; deltaY: number }) => void;
      resizeWindow: (options: {
        width: number;
        height: number;
        anchor: string;
      }) => Promise<{ x: number; y: number }>;
      takeScreenshot: () => Promise<string>;
      copyToClipboard: (text: string) => void;
      openSettings?: () => Promise<boolean> | void;
      getAppSettings: () => Promise<AppSettings>;
      updateAppSettings: (patch: {
        launchAtLogin?: boolean;
        startHidden?: boolean;
        trayQuickActions?: boolean;
        defaultWorkspace?: string;
      }) => Promise<AppSettings>;
    };
  }
}
