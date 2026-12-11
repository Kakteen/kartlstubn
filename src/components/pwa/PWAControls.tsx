import React, {useState} from 'react';
import {Download, Share, WifiOff} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../../hooks/usePWAInstall.ts';
import {Modal} from '../ui/Modal.tsx';

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="btn-ghost !min-h-[40px] !px-3 text-brass-200 whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">App installieren</span>
        <span className="sm:hidden">Installieren</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="btn-ghost !min-h-[40px] !px-3 text-brass-200 whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Zum Home-Bildschirm</span>
          <span className="sm:hidden">Startbildschirm</span>
        </button>

        <Modal
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="Als App installieren"
          ariaLabel="Auf iPhone oder iPad installieren"
          size="sm"
        >
          <div className="p-5 space-y-4">
            <ol className="space-y-2 text-sm text-stone-200 list-decimal pl-5">
              <li>
                Tippe unten in Safari auf{' '}
                <Share className="w-3.5 h-3.5 inline text-brass-300 mx-0.5" />{' '}
                <strong>Teilen</strong>.
              </li>
              <li>
                Wähle <strong>Zum Home-Bildschirm</strong> und bestätige mit <strong>Hinzufügen</strong>.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="btn-primary w-full"
            >
              Verstanden
            </button>
          </div>
        </Modal>
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed left-4 z-50 flex items-center gap-2 rounded-xl bg-brass-700/95 border border-brass-300/40 px-3.5 py-2 text-xs font-medium text-brass-200 shadow-xl backdrop-blur-md"
      style={{bottom: 'max(1rem, env(safe-area-inset-bottom, 0px))'}}
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline-Modus — Solospiel gegen Bots bereit</span>
    </div>
  );
};
