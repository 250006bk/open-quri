/** 2 つの教材を並べる grid の列数を、ブラウザが計算した grid-template-columns から数える */
export function materialGridColumns(first: HTMLElement, second: HTMLElement) {
  const window = first.ownerDocument.defaultView!
  const isMaterialGrid = (element: HTMLElement) =>
    element.contains(second) && window.getComputedStyle(element).display === 'grid'
  let grid = first.parentElement
  while (grid && !isMaterialGrid(grid)) grid = grid.parentElement
  return window.getComputedStyle(grid!).gridTemplateColumns.split(' ').length
}
