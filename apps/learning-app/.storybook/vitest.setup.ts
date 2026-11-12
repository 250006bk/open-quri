// Storybook の UI では操作の記録の待ち時間でアニメーションが終わってから確かめるが、Vitest では待たないため、
// 開閉や拡大のアニメーションの途中を確かめて不安定になる。
// アニメーションを止めて、Radix の Presence がすぐに unmount するようにする。
const style = document.createElement('style')
style.textContent =
  '*, *::before, *::after { animation: none !important; transition: none !important; }'
document.head.appendChild(style)
