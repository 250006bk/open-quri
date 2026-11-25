import '@testing-library/jest-dom/vitest'

// react-resizable-panels v4 が Group のマウントで生成する ResizeObserver が jsdom に無いため、スタブを置く
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver
}
