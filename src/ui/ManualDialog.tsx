import { useEffect, useRef } from 'react';
import { useFoundryStore } from '../store/foundryStore';

export function ManualDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const manualOpen = useFoundryStore((s) => s.manualOpen);
  const setManualOpen = useFoundryStore((s) => s.setManualOpen);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (manualOpen && !dialog.open) {
      dialog.showModal();
    } else if (!manualOpen && dialog.open) {
      dialog.close();
    }
  }, [manualOpen]);

  // Light-dismiss fallback for browsers without native dialog closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const closedByAttr = { closedby: 'any' } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      className="horology-dialog"
      aria-labelledby="manual-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        setManualOpen(false);
      }}
      {...closedByAttr}
    >
      <div className="dialog-header">
        <h1 id="manual-dialog-title">Horologist&apos;s Field Manual</h1>
        <form method="dialog">
          <button type="submit" value="close" className="dialog-close-btn" autoFocus>
            Close
          </button>
        </form>
      </div>

      <div className="dialog-body">
        <section>
          <h2>1. Angular Momentum Is Currency</h2>
          <p>
            Every wheel, escapement, and flywheel obeys coupled rotational constraint physics.
            Mainsprings store elastic energy, anchor escapements meter regulated torque impulses,
            and heavy <strong>Brass Flywheels</strong> bank angular momentum (<code>L = I·ω</code>)
            that feeds your Foundry treasury.
          </p>
        </section>

        <section>
          <h2>2. Phase-Locking &amp; Beat-Frequency Resonance</h2>
          <p>
            Running two or more Pendulum Escapements creates an interference beat waveform shown on
            the bottom oscilloscope. When their swings constructively align, the bezel glows cyan.
            Press <strong>SPACE</strong> (or click <strong>TAP RESONANCE PEAK</strong>) to fire a
            phase-locked torque surge that shatters static friction on stalled{' '}
            <strong>Foundry Presses</strong>!
          </p>
        </section>

        <section>
          <h2>3. Fighting Energy Leaks</h2>
          <ul>
            <li>
              <strong>Jeweled Bearings:</strong> Cuts Coulomb &amp; viscous arbor drag (adds ruby
              &amp; diamond endstones).
            </li>
            <li>
              <strong>Vacuum Bell Chamber:</strong> Evacuates air down to 0.01 atm to crush
              aerodynamic drag.
            </li>
            <li>
              <strong>Bimetallic Compensation:</strong> Shields pendulum length from workshop
              thermal waves so phase-lock never drifts.
            </li>
          </ul>
        </section>

        <section>
          <h2>4. Shortcuts</h2>
          <p className="shortcut-row">
            <code>SPACE</code> Tap Resonance · <code>W</code> Wind Mainsprings ·{' '}
            <code>1 / 2 / 3</code> Camera Views · <code>B</code> Toggle Top Build View ·{' '}
            <code>H</code> Cycle HUD Mode (Minimal / Compact / Full) · <code>ESC</code> Close
            Drawers / Select Tool
          </p>
        </section>
      </div>
    </dialog>
  );
}
