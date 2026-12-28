const SKELETON = '.skeleton--img'
const LOADED_CLASS = 'is-loaded'

const markLoaded = (event: Event): void => {
  if (event.target instanceof HTMLImageElement) {
    event.target.closest(SKELETON)?.classList.add(LOADED_CLASS)
  }
}

// An endless shimmer repaints every card each frame, so stop it once the image
// settles. Capture phase: load/error don't bubble, and one document listener
// covers cards added later (collection swaps, sliders, Theme Editor reloads).
export const initImageSkeletons = (): void => {
  document.addEventListener('load', markLoaded, true)
  document.addEventListener('error', markLoaded, true)

  for (const img of document.querySelectorAll<HTMLImageElement>(
    `${SKELETON} img`
  )) {
    if (img.complete) {
      img.closest(SKELETON)?.classList.add(LOADED_CLASS)
    }
  }
}
