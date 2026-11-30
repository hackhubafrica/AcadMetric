import React, { useState } from 'react';
import { Download, MonitorSmartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallControl: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
      >
        {isInstallable ? <Download className="w-3.5 h-3.5" /> : <MonitorSmartphone className="w-3.5 h-3.5" />}
        <span>{isInstallable ? 'Install App (Offline)' : 'Install / Run Cross-Platform'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-[1px] p-4"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Install AcadMetric across Windows, Linux, and Android"
        >
          <div
            className="w-full max-w-lg rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Install AcadMetric (Windows, Linux &amp; Android)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  AcadMetric is configured as an offline-capable Progressive Web App (PWA).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  1. Windows &amp; Linux (Desktop Standalone Window)
                </div>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                  Open the app URL directly in Chrome, Edge, or Chromium (outside the embedded preview frame) and click the{' '}
                  <span className="font-semibold">Install AcadMetric</span> icon in the address bar. It installs as a desktop app with offline dataset caching.
                </p>
              </div>

              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  2. Android (Home Screen / WebAPK)
                </div>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                  Open the app URL in Chrome for Android, tap the menu (<span className="font-mono">⋮</span>), and select{' '}
                  <span className="font-semibold">Add to Home screen → Install app</span>.
                </p>
              </div>

              {isIOS && (
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    iPhone / iPad (Safari)
                  </div>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                    Tap the <span className="font-semibold">Share</span> button in Safari and select{' '}
                    <span className="font-semibold">Add to Home Screen</span>.
                  </p>
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Need a native .exe, AppImage, or .apk binary?
                </div>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                  Compiling native Windows binaries and Android APKs requires local Android SDK/Gradle or Electron/Tauri build tools not included in this cloud container. You can wrap the{' '}
                  <span className="font-mono">dist/</span> production build locally using Capacitor (<span className="font-mono">npx cap add android</span>) or Electron/Tauri.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline Mode — Cached datasets active</span>
    </div>
  );
};
