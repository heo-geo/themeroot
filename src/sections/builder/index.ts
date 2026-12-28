import { sectionInit } from '../../core/sections-manager/section-initializer.js'
import { makeEventNamespace } from '../../core/utils/events/makeEventNamespace.js'

sectionInit('js-builder-section', {
  onInit: (section) => {
    const ns = makeEventNamespace()
    const controls = section.querySelector<HTMLElement>('.js-video-controls')
    const videos = Array.from(
      section.querySelectorAll<HTMLVideoElement>('.js-video')
    )

    if (!controls || videos.length === 0) {
      return () => ns.destroy()
    }

    const getActiveVideo = (): HTMLVideoElement | undefined =>
      videos.find((video) => video.getClientRects().length > 0) ?? videos[0]

    const syncControls = (): void => {
      const video = getActiveVideo()
      if (!video) return

      const playButton =
        controls.querySelector<HTMLButtonElement>('.js-toggle-play')
      const soundButton =
        controls.querySelector<HTMLButtonElement>('.js-toggle-sound')

      if (playButton) {
        const playbackStatus = video.paused ? 'paused' : 'playing'
        playButton.dataset.playbackStatus = playbackStatus
        playButton.setAttribute('aria-pressed', String(!video.paused))
      }

      if (soundButton) {
        const muteStatus = video.muted ? 'muted' : 'unmuted'
        soundButton.dataset.muteStatus = muteStatus
        soundButton.setAttribute('aria-pressed', String(video.muted))
      }
    }

    for (const video of videos) {
      ns.addEventListener(video, 'play', syncControls)
      ns.addEventListener(video, 'pause', syncControls)
      ns.addEventListener(video, 'volumechange', syncControls)
    }

    ns.addDelegatedEventListener(controls, '.js-toggle-play', 'click', () => {
      const video = getActiveVideo()
      if (!video) return

      if (video.paused) {
        void video.play().catch(syncControls)
      } else {
        video.pause()
      }
    })

    ns.addDelegatedEventListener(controls, '.js-toggle-sound', 'click', () => {
      const video = getActiveVideo()
      if (!video) return

      video.muted = !video.muted
      syncControls()
    })

    syncControls()

    return () => ns.destroy()
  },

  onBlockSelect: (section, blockId) => {
    const blockEl = section.querySelector<HTMLElement>(
      `[data-shopify-editor-block*="${blockId}"]`
    )
    blockEl?.dispatchEvent(
      new CustomEvent('tr-slider:select-block', {
        bubbles: true,
        detail: { blockId },
      })
    )
  },
})
