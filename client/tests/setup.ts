import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// jsdom has no showModal or close, so these stand in for the parts the app relies on.
// Focus trapping and Escape belong to the browser and are not covered by these tests.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

// jsdom has no CSS.supports either. False is what an older browser would answer.
globalThis.CSS ??= { supports: () => false } as unknown as typeof CSS;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
