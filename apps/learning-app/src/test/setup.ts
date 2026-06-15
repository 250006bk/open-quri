import '@testing-library/jest-dom/vitest'

// react-resizable-panels v4 は Group マウント時に ResizeObserver を生成するが、
// jsdom には ResizeObserver が無いため最小限のスタブを登録する。
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver
}
