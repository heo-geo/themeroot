import { useEffect, useRef } from 'react'

type Props = {
  node: HTMLElement | null
  home: HTMLElement | null
  // Keep it between the line items and the totals at every width.
  inline?: boolean
}

const DESKTOP = '(min-width: 1024px)'

// The cart drawer's upsell sits in a side panel on desktop and between the
// line items and the totals on mobile. Liquid renders it in the panel
// (`home`); below 1024px this slot adopts it.
export const CartUpsellSlot = ({ node, home, inline = false }: Props) => {
  const slot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mobileSlot = slot.current
    if (!node || !home || !mobileSlot) return
    const query = window.matchMedia(DESKTOP)
    const place = () => {
      const target = query.matches && !inline ? home : mobileSlot
      if (node.parentElement !== target) target.appendChild(node)
    }
    place()
    query.addEventListener('change', place)
    return () => {
      query.removeEventListener('change', place)
      // Don't lose the node when this slot unmounts (cart emptied on mobile).
      if (node.parentElement === mobileSlot) home.appendChild(node)
    }
  }, [node, home, inline])

  if (!node || !home) return null
  return <div ref={slot} className="cart-app__upsell-slot" />
}
