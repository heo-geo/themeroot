// Inerts every sibling branch on the path from `element` up to <body>, which
// works wherever the element sits in the tree. Returns a restore function.
export const inertOutside = (element: HTMLElement): (() => void) => {
  const previous = new Map<HTMLElement, boolean>()
  let current = element

  while (current.parentElement !== null) {
    const parent = current.parentElement

    for (const sibling of parent.children) {
      if (sibling instanceof HTMLElement && sibling !== current) {
        previous.set(sibling, sibling.inert)
        sibling.inert = true
      }
    }

    if (parent === document.body) {
      break
    }
    current = parent
  }

  return () => {
    for (const [sibling, wasInert] of previous) {
      sibling.inert = wasInert
    }
  }
}
