import { useEffect } from 'react';
import { horologyAudio } from './audio/horologyAudio';
import { ClockworkCanvas } from './scene/ClockworkCanvas';
import { useFoundryStore } from './store/foundryStore';
import { LeftPalette } from './ui/LeftPalette';
import { ManualDialog } from './ui/ManualDialog';
import { OscilloscopePanel } from './ui/OscilloscopePanel';
import { RightInspector } from './ui/RightInspector';
import { TopBar } from './ui/TopBar';

export function App() {
  const toast = useFoundryStore((s) => s.toast);
  const hudMode = useFoundryStore((s) => s.hudMode);

  // Global keyboard shortcuts & first-interaction Web Audio unlock
  useEffect(() => {
    const unlock = () => {
      horologyAudio.unlock();
    };
    window.addEventListener('pointerdown', unlock, { once: true });

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isFormInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isFormInput) return;

      const store = useFoundryStore.getState();
      if (store.manualOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        store.tapResonance();
      } else if (e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        store.windAll();
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        store.setCameraMode(store.cameraMode === 'build' ? 'orbit' : 'build');
      } else if (e.key === '1') {
        store.setCameraMode('orbit');
      } else if (e.key === '2') {
        store.setCameraMode('build');
      } else if (e.key === '3') {
        store.setCameraMode('pendulum');
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        store.cycleHudMode();
      } else if (e.key === 'Escape') {
        if (store.rightDrawerOpen || store.leftExpanded || store.scopeExpanded) {
          store.setRightDrawerOpen(false);
          store.setLeftExpanded(false);
          store.setScopeExpanded(false);
        }
        store.setActiveTool('select');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <main className="foundry-shell">
      <ClockworkCanvas />

      <div className={`hud-overlay hud-mode-${hudMode}`} data-hud-mode={hudMode}>
        <TopBar />
        <LeftPalette />
        <div className="hud-center-slot">
          {toast && (
            <p className="toast-banner" role="status" aria-live="polite">
              {toast}
            </p>
          )}
        </div>
        <RightInspector />
        <OscilloscopePanel />
      </div>

      <ManualDialog />
    </main>
  );
}
