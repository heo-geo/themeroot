type EventHandler<T extends Event = Event> = (target: Element, event: T) => void

type ListenerHandler = (event: Event) => void

type ListenerOptions = {
  capture?: boolean
  once?: boolean
  passive?: boolean
}

type EventNamespace = {
  addDelegatedEventListener: (
    parent: Element | Document,
    selector: string,
    eventType: string,
    handler: EventHandler,
    capture?: boolean
  ) => void

  addEventListener: (
    target: Element | Document | Window,
    eventType: string,
    handler: ListenerHandler,
    options?: boolean | ListenerOptions
  ) => void

  destroy: () => void
}

type RegisteredListener = {
  target: Element | Document | Window
  eventType: string
  handler: ListenerHandler
  options?: boolean | ListenerOptions
}

export const makeEventNamespace = (): EventNamespace => {
  const listeners: RegisteredListener[] = []

  const addDelegatedEventListener = (
    parent: Element | Document,
    selector: string,
    eventType: string,
    handler: EventHandler,
    capture = false
  ): void => {
    const listener = (event: Event): void => {
      const eventTarget = event.target

      if (!(eventTarget instanceof Element)) {
        return
      }

      const target = eventTarget.closest(selector)

      if (target && parent.contains(target)) {
        handler(target, event)
      }
    }

    parent.addEventListener(eventType, listener, capture)

    listeners.push({
      target: parent,
      eventType,
      handler: listener,
      options: capture,
    })
  }

  const addEventListener = (
    target: Element | Document | Window,
    eventType: string,
    handler: ListenerHandler,
    options?: boolean | ListenerOptions
  ): void => {
    target.addEventListener(eventType, handler, options)

    listeners.push({
      target,
      eventType,
      handler,
      options,
    })
  }

  const destroy = (): void => {
    for (const { target, eventType, handler, options } of listeners) {
      target.removeEventListener(eventType, handler, options)
    }
    listeners.length = 0
  }

  return {
    addDelegatedEventListener,
    addEventListener,
    destroy,
  }
}
