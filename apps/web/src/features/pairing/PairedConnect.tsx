import { useEffect, useRef } from 'react';

/** How long the "connected" picture stays before the workspace opens. Reduced motion shows the final picture for less time. */
export const CONNECT_MS = 1800;
export const CONNECT_REDUCED_MS = 900;

// Keep in step with `offset-path` in styles.css. The moving dot is a CSS animation, not SVG SMIL: Firefox reports SMIL
// animation as a `style-src-attr` violation under this app's strict CSP (found by the csp e2e).
const ORBIT = 'M45 52C60 -8 160 -8 174 58';

export const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Presentation only: a PC and a phone joined by the same orbit line as the MyOrbitDrive website hero.
 * It runs after pairing has already succeeded and the device has been saved; it changes no pairing state.
 * Decorative (hidden from assistive technology); the status line says the same thing in words.
 */
export function PairedConnect({ pcName, onDone, reduced = prefersReducedMotion() }: { pcName: string; onDone: () => void; reduced?: boolean }) {
  const done = useRef(onDone);                       // the parent re-renders freely; the timer must not restart each time
  done.current = onDone;
  useEffect(() => {
    const timer = setTimeout(() => done.current(), reduced ? CONNECT_REDUCED_MS : CONNECT_MS);
    return () => clearTimeout(timer);
  }, [reduced]);
  return (
    <section className="card paired" aria-live="polite" data-testid="paired-connect">
      <svg className={reduced ? 'orbit-link still' : 'orbit-link'} viewBox="0 0 220 110" aria-hidden="true" focusable="false">
        <rect className="o-body" x="10" y="26" width="72" height="50" rx="6" />
        <path className="o-body" d="M46 76v10M30 86h32" />
        <rect className="o-body" x="150" y="14" width="46" height="84" rx="10" />
        <path className="o-body" d="M165 89h16" />
        <path className="o-ghost" d={ORBIT} />
        <path className="o-line" d={ORBIT} pathLength={1} />
        <path className="o-check" d="M162 58l7 7 14-15" pathLength={1} />
        {!reduced && (
          <circle className="o-dot" r="4.5" />
        )}
      </svg>
      <h2>Connected</h2>
      <p role="status">This browser is paired with <strong>{pcName}</strong>. Opening your files…</p>
      <button type="button" className="secondary" onClick={onDone}>Open now</button>
    </section>
  );
}
