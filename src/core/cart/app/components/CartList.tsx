import { useCallback, useEffect, useRef } from 'react'
import autoAnimate from '@formkit/auto-animate'
import { useCart } from '../context'
import { CartItem } from './CartItem'
import { CartEmpty } from './CartEmpty'
import { groupLines } from '../lineGroups'

type Props = {
  emptyExtra?: HTMLElement | null
  animateOnDrawerOpen?: boolean
}

const ANIMATION = { duration: 500, easing: 'ease-in-out' }

export const CartList = ({
  emptyExtra = null,
  animateOnDrawerOpen = false,
}: Props) => {
  const { cart } = useCart()
  const ulRef = useRef<HTMLUListElement | null>(null)
  const animateRef = useRef<{ destroy?: () => void } | null>(null)

  const parent = useCallback((el: HTMLUListElement | null) => {
    ulRef.current = el
  }, [])

  useEffect(() => {
    const el = ulRef.current
    if (!el) return

    if (!animateOnDrawerOpen) {
      const controller = autoAnimate(el, ANIMATION)
      return () => controller.destroy?.()
    }

    // In a closed drawer autoAnimate would measure an off-screen list
    const handler = () => {
      animateRef.current?.destroy?.()
      animateRef.current = autoAnimate(el, ANIMATION)
    }
    window.addEventListener('cart:drawer-opened', handler)
    return () => window.removeEventListener('cart:drawer-opened', handler)
  }, [animateOnDrawerOpen])

  const isEmpty = !cart?.item_count

  return (
    <ul className="cart-app__list" ref={parent}>
      {isEmpty ? (
        <li key="empty" className="cart-app__empty-item">
          <CartEmpty extra={emptyExtra} />
        </li>
      ) : (
        groupLines(cart?.items ?? []).map(({ id, item }) => (
          <CartItem key={id} lineId={id} item={item} />
        ))
      )}
    </ul>
  )
}
