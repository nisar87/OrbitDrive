import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { PairedConnect, CONNECT_MS, CONNECT_REDUCED_MS } from './features/pairing/PairedConnect';

// The pairing success picture is presentation only: it renders after approval, names the PC, is hidden from assistive
// technology, carries no inline style (the app's CSP forbids it) and the pairing logic itself is untouched.
describe('pairing success picture', () => {
  const html = (reduced: boolean) => renderToStaticMarkup(createElement(PairedConnect, { pcName: 'Office PC', onDone: () => undefined, reduced }));

  it('still renders the success state with the PC name and a way to continue at once', () => {
    const out = html(false);
    expect(out).toContain('Connected');
    expect(out).toContain('Office PC');
    expect(out).toContain('Open now');
    expect(out).toContain('data-testid="paired-connect"');
  });

  it('draws the animation hidden from screen readers, with no inline styles', () => {
    const out = html(false);
    expect(out).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(out).not.toMatch(/\sstyle=/);
    expect(out).toContain('o-dot');
    expect(out).not.toMatch(/animateMotion|<animate/);   // SVG SMIL trips Firefox's style-src-attr under the CSP
  });

  it('with reduced motion shows the final picture: no moving dot, no animation class, a shorter wait', () => {
    const out = html(true);
    expect(out).toContain('orbit-link still');
    expect(out).not.toContain('o-dot');
    expect(CONNECT_REDUCED_MS).toBeLessThan(CONNECT_MS);
  });

  it('escapes the PC name instead of trusting it', () => {
    const out = renderToStaticMarkup(createElement(PairedConnect, { pcName: '<img src=x onerror=alert(1)>', onDone: () => undefined, reduced: true }));
    expect(out).not.toContain('<img');
  });

  it('leaves the pairing logic as it was: the same claim, poll and approval calls, and the device is saved before the picture ends', () => {
    const pairing = readFileSync(new URL('./features/pairing/Pairing.tsx', import.meta.url), 'utf8');
    for (const must of ['api.claimPairing(session, target.id, target.secret, browserName())', 'api.pairingStatus(session, claim.pairingId)', "if (status.state === 'approved') onPaired(claim.deviceSecret === '' && session.device ? session.device : { id: claim.browserDeviceId, secret: claim.deviceSecret })", 'setInterval(', '1500']) expect(pairing).toContain(must);
    const app = readFileSync(new URL('./App.tsx', import.meta.url), 'utf8');
    expect(app).toContain('onPaired={(device) => { setPairing(true); onDevice(device); }}');
  });
});
