import Swiper from 'swiper'
import { Autoplay, EffectFade, Navigation, Scrollbar } from 'swiper/modules'
import { getLocaleString } from '../../utils/locale/getLocaleString.js'
import { updateSlideTabIndexes } from '../../utils/accessibility/swiper-slides-tabs.js'
import { bindTrackpadSwipe } from '../../utils/accessibility/swiper-trackpad-swipe.js'
import { fetchRecommendedCards } from '../../features/card-feed/index.js'
import { themeConfig } from '../../themeConfig.js'

type TransitionEffect = 'slide' | 'fade'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

const parseInteger = (
  value: string | undefined,
  fallback: number,
  minimum: number
): number => {
  const parsedValue = Number.parseInt(value ?? '', 10)

  return Number.isFinite(parsedValue) && parsedValue >= minimum
    ? parsedValue
    : fallback
}

const parseNumber = (
  value: string | undefined,
  fallback: number,
  minimum: number
): number => {
  const parsedValue = Number.parseFloat(value ?? '')

  return Number.isFinite(parsedValue) && parsedValue >= minimum
    ? parsedValue
    : fallback
}

const parseTransitionEffect = (value: string | undefined): TransitionEffect => {
  return value === 'fade' ? 'fade' : 'slide'
}

class Slider extends HTMLElement {
  private swiper: Swiper | null = null
  private detailsAbort: AbortController | null = null
  private animationFrame: number | null = null
  private rotationButton: HTMLButtonElement | null = null
  private wrapper: HTMLElement | null = null
  private unbindTrackpad: (() => void) | null = null
  private transitionDuration = 300
  private recommendationsState: 'idle' | 'loading' | 'done' = 'idle'
  private readonly reducedMotionQuery = window.matchMedia(REDUCED_MOTION_QUERY)

  private onSelectBlock = (event: Event): void => {
    if (!this.swiper || !(event instanceof CustomEvent)) {
      return
    }

    const detail: unknown = event.detail
    if (
      typeof detail !== 'object' ||
      detail === null ||
      !('blockId' in detail)
    ) {
      return
    }

    const { blockId } = detail
    if (typeof blockId !== 'string') {
      return
    }

    const blockEl = this.querySelector<HTMLElement>(
      `[data-shopify-editor-block*="${blockId}"]`
    )
    if (!blockEl) {
      return
    }

    const wrapper = this.querySelector<HTMLElement>('.swiper-wrapper')
    if (!wrapper) {
      return
    }

    const slideIndex = Array.from(wrapper.children).findIndex(
      (slide) => slide === blockEl || slide.contains(blockEl)
    )
    if (slideIndex !== -1) {
      this.swiper.slideTo(slideIndex)
    }
  }

  private onFocusIn = (): void => {
    this.stopAutoplay()
  }

  private onRotationClick = (): void => {
    if (!this.swiper) {
      return
    }

    if (this.swiper.autoplay.running) {
      this.stopAutoplay()
      return
    }

    this.swiper.autoplay.start()
    this.updateRotationControl(true)
  }

  private onReducedMotionChange = (event: MediaQueryListEvent): void => {
    if (!this.swiper) {
      return
    }

    this.swiper.params.speed = event.matches ? 0 : this.transitionDuration
    if (event.matches) {
      this.stopAutoplay()
    }
  }

  connectedCallback(): void {
    this.destroySwiper()
    this.watchDetails()
    if (
      this.dataset.recommendationsProduct &&
      this.recommendationsState !== 'done'
    ) {
      if (this.recommendationsState === 'idle') void this.loadRecommendations()
      return
    }
    this.animationFrame = requestAnimationFrame(() => {
      this.animationFrame = null
      this.initSwiper()
    })
  }

  // Recommendation slides come from the card feed; Swiper starts once they're in.
  private async loadRecommendations(): Promise<void> {
    this.recommendationsState = 'loading'
    const productId = Number(this.dataset.recommendationsProduct)
    const limit = Number(this.dataset.recommendationsLimit) || 8
    const intent =
      this.dataset.recommendationsIntent === 'related'
        ? 'related'
        : 'complementary'
    try {
      const cards = await fetchRecommendedCards(productId, limit, intent)
      const wrapper = this.querySelector<HTMLElement>('.swiper-wrapper')
      if (!wrapper || cards.length === 0) {
        this.hidden = true
        return
      }
      wrapper.replaceChildren(
        ...cards.map((card) => {
          const slide = document.createElement('div')
          slide.append(...Array.from(card.childNodes))
          return slide
        })
      )
    } catch (error) {
      console.error(`${themeConfig.themeName} Slider recommendations:`, error)
      this.hidden = true
      return
    } finally {
      this.recommendationsState = 'done'
    }
    if (this.isConnected) this.connectedCallback()
  }

  disconnectedCallback(): void {
    this.detailsAbort?.abort()
    this.detailsAbort = null
    this.destroySwiper()
  }

  // A slider inside a closed <details> (a mega menu panel) starts at zero size,
  // and Swiper's resize observer catches up over several frames once it opens,
  // so the slides drift in. Measure right away when the panel opens instead.
  private watchDetails(): void {
    this.detailsAbort?.abort()
    const details = this.closest('details')
    if (!details) return
    this.detailsAbort = new AbortController()
    details.addEventListener(
      'toggle',
      () => {
        if (details.open) this.swiper?.update()
      },
      { signal: this.detailsAbort.signal }
    )
  }

  private initSwiper(): void {
    if (!this.isConnected) {
      return
    }

    const wrapper = this.querySelector<HTMLElement>('.swiper-wrapper')
    if (!wrapper) {
      return
    }

    for (const child of wrapper.children) {
      child.classList.add('swiper-slide')
    }
    const isSingleSlide = wrapper.children.length === 1
    this.classList.toggle('is-single-slide', isSingleSlide)

    const carousel = this.querySelector<HTMLElement>('.swiper')
    if (!carousel) {
      return
    }

    const next = this.querySelector<HTMLElement>('.swiper-button-next')
    const prev = this.querySelector<HTMLElement>('.swiper-button-prev')
    const scrollbar = this.querySelector<HTMLElement>('.swiper-scrollbar')
    const rotationButton = this.querySelector<HTMLButtonElement>(
      '[data-slider-rotation]'
    )

    const slidesPerView = parseNumber(this.dataset.slidesPerView, 3, 1)
    const slidesPerViewMobile = parseNumber(
      this.dataset.slidesPerViewMobile,
      1,
      1
    )
    const gap = parseInteger(this.dataset.gap, 16, 0)
    const gapMobile = parseInteger(this.dataset.gapMobile, 8, 0)
    const showNavigation = this.dataset.navigation === 'true'
    const showScrollbar = this.dataset.scrollbar === 'true'
    const loop = this.dataset.loop === 'true'
    const autorotate = this.dataset.autorotate === 'true'
    const autorotateSpeed = parseInteger(this.dataset.autorotateSpeed, 3, 1)
    const transitionEffect = parseTransitionEffect(
      this.dataset.transitionEffect
    )
    const transitionDuration = parseInteger(
      this.dataset.transitionDuration,
      300,
      0
    )

    this.wrapper = wrapper
    this.rotationButton = rotationButton
    this.transitionDuration = transitionDuration

    prev?.setAttribute(
      'aria-label',
      getLocaleString('accessibility.carousel.previous_slide', {
        fallback: 'Previous slide',
      })
    )
    next?.setAttribute(
      'aria-label',
      getLocaleString('accessibility.carousel.next_slide', {
        fallback: 'Next slide',
      })
    )

    this.swiper = new Swiper(carousel, {
      modules: [Navigation, Scrollbar, Autoplay, EffectFade],
      watchSlidesProgress: true,
      slidesPerView: isSingleSlide
        ? 'auto'
        : transitionEffect === 'fade'
          ? 1
          : slidesPerViewMobile,
      spaceBetween:
        isSingleSlide || transitionEffect === 'fade' ? 0 : gapMobile,
      // A single slide is centered by the stylesheet; centeredSlides would offset it twice
      centeredSlides: false,
      speed: this.reducedMotionQuery.matches ? 0 : transitionDuration,
      effect: transitionEffect,
      fadeEffect: { crossFade: true },
      loop: loop && !isSingleSlide,
      navigation:
        showNavigation && !isSingleSlide
          ? { nextEl: next, prevEl: prev }
          : false,
      scrollbar:
        showScrollbar && !isSingleSlide
          ? { el: scrollbar, draggable: true }
          : false,
      autoplay:
        autorotate && !isSingleSlide
          ? { delay: autorotateSpeed * 1000, disableOnInteraction: true }
          : false,
      breakpoints:
        transitionEffect === 'slide'
          ? {
              768: {
                slidesPerView: isSingleSlide ? 'auto' : slidesPerView,
                spaceBetween: isSingleSlide ? 0 : gap,
              },
            }
          : undefined,
      on: {
        init: (swiper) => {
          this.updateAccessibility(swiper)
          if (this.reducedMotionQuery.matches) {
            swiper.autoplay.stop()
            this.updateRotationControl(false)
          } else {
            this.updateRotationControl(swiper.autoplay.running)
          }
        },
        // Not slideChangeTransitionEnd: with watchSlidesProgress a drag moves the
        // active index live, so its release is a "reset" and that event never
        // fires, leaving the slides that came into view inert and untouchable.
        transitionEnd: (swiper) => {
          this.updateAccessibility(swiper)
        },
        // A drag released exactly on a slide has no transition to end.
        touchEnd: (swiper) => {
          this.updateAccessibility(swiper)
        },
        resize: (swiper) => {
          this.updateAccessibility(swiper)
        },
        breakpoint: (swiper) => {
          this.updateAccessibility(swiper)
        },
        autoplayStart: () => {
          this.updateRotationControl(true)
        },
        autoplayStop: () => {
          this.updateRotationControl(false)
        },
      },
    })

    const swiper = this.swiper
    const slideByTrackpad = (direction: 'next' | 'prev'): void => {
      if (swiper.autoplay.running) {
        swiper.autoplay.stop()
      }
      if (direction === 'next') {
        swiper.slideNext()
      } else {
        swiper.slidePrev()
      }
    }
    this.unbindTrackpad = bindTrackpadSwipe(carousel, {
      slideNext: () => slideByTrackpad('next'),
      slidePrev: () => slideByTrackpad('prev'),
      isEnabled: () => !isSingleSlide && !swiper.isLocked && !swiper.animating,
      isRtl: () => swiper.rtlTranslate,
    })

    this.addEventListener('tr-slider:select-block', this.onSelectBlock)
    this.addEventListener('focusin', this.onFocusIn)
    rotationButton?.addEventListener('click', this.onRotationClick)
    this.reducedMotionQuery.addEventListener(
      'change',
      this.onReducedMotionChange
    )
    this.classList.add('is-ready')
  }

  private updateAccessibility(swiper: Swiper): void {
    const totalSlides = swiper.slides.length

    swiper.slides.forEach((slide, index) => {
      const slideIndex = parseInteger(slide.dataset.swiperSlideIndex, index, 0)

      slide.setAttribute('role', 'group')
      slide.setAttribute('aria-roledescription', 'slide')
      slide.setAttribute(
        'aria-label',
        getLocaleString('accessibility.carousel.slide', {
          replacements: {
            index: String(slideIndex + 1),
            total: String(totalSlides),
          },
          fallback: `Slide ${slideIndex + 1} of ${totalSlides}`,
        })
      )
    })

    updateSlideTabIndexes(swiper)
  }

  private stopAutoplay(): void {
    if (!this.swiper || !this.rotationButton) {
      return
    }

    this.swiper.autoplay.stop()
    this.updateRotationControl(false)
  }

  private updateRotationControl(isRunning: boolean): void {
    if (!this.rotationButton) {
      this.wrapper?.setAttribute('aria-live', 'polite')
      return
    }

    this.rotationButton.textContent = isRunning
      ? getLocaleString('accessibility.carousel.stop_rotation', {
          fallback: 'Stop slide rotation',
        })
      : getLocaleString('accessibility.carousel.start_rotation', {
          fallback: 'Start slide rotation',
        })
    this.wrapper?.setAttribute('aria-live', isRunning ? 'off' : 'polite')
  }

  private destroySwiper(): void {
    if (this.animationFrame !== null) {
      cancelAnimationFrame(this.animationFrame)
      this.animationFrame = null
    }

    this.unbindTrackpad?.()
    this.unbindTrackpad = null
    this.removeEventListener('tr-slider:select-block', this.onSelectBlock)
    this.removeEventListener('focusin', this.onFocusIn)
    this.rotationButton?.removeEventListener('click', this.onRotationClick)
    this.reducedMotionQuery.removeEventListener(
      'change',
      this.onReducedMotionChange
    )
    this.swiper?.destroy(true, true)
    this.swiper = null
    this.rotationButton = null
    this.wrapper = null
    this.classList.remove('is-ready')
    this.classList.remove('is-single-slide')
  }
}

export const registerSlider = (): void => {
  customElements.define('tr-slider', Slider)
}
