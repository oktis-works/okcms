// jsdom lacks the browser APIs the admin UI tree touches on mount.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (!('ResizeObserver' in globalThis)) {
  // @ts-expect-error — assigning a minimal stub for jsdom
  globalThis.ResizeObserver = ResizeObserverStub;
}

import '@testing-library/jest-dom/vitest';
