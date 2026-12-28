import { useEffect, useRef } from 'react'
import { getLocaleString } from '../../../utils/locale/getLocaleString'
import { themeConfig } from '../../../themeConfig'
import { getRootUrl } from '../../../utils/routes'

type Props = {
  // Server-rendered copy, link and product cards for an empty cart
  // (cart drawer settings); adopted while the cart is empty.
  extra?: HTMLElement | null
}

const dispatchCartClose = () => {
  document.dispatchEvent(new CustomEvent(themeConfig.overlayEvents.cartClose))
}

export const CartEmpty = ({ extra = null }: Props) => {
  const slot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const target = slot.current
    const home = extra?.parentElement
    if (!extra || !target || !home) return
    target.appendChild(extra)
    extra.hidden = false
    return () => {
      extra.hidden = true
      home.appendChild(extra)
    }
  }, [extra])

  return (
    <div className="cart-app__empty">
      <p className="cart-app__empty-message">
        {getLocaleString('cart.empty_message', {
          fallback: 'Your cart is currently empty.',
        })}
      </p>
      {extra ? (
        <div ref={slot} className="cart-app__empty-extra" />
      ) : (
        <a
          href={getRootUrl()}
          className="cart-app__continue-link"
          onClick={(e) => {
            e.preventDefault()
            dispatchCartClose()
          }}
        >
          {getLocaleString('cart.empty_cta', { fallback: 'Continue shopping' })}
        </a>
      )}
    </div>
  )
}
