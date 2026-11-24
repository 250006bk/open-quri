// Vitest は Storybook の UI と違いアニメーションの終わりを待たないため、止めて Radix の Presence をすぐ unmount させる。
const style = document.createElement('style')
style.textContent =
  '*, *::before, *::after { animation: none !important; transition: none !important; }'
document.head.appendChild(style)
