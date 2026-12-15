// sdkMock:fixture-code:7c41e9
// The fakes' one clock (workspace specs/fixture-layer.md decision 7): every fake reads `clock()`, so a test that moves its
// own clock sets it here and the `expiresAt` the fakes mint stays relative to it. `reset()` puts it back to `Date.now`.
let current: (() => number) | null = null;

export const clock = (): number => (current ? current() : Date.now());

/** Tests only: a function the fakes read the time from; null puts the default (`Date.now`) back. */
export function setClock(fn: (() => number) | null): void {
  current = fn;
}
