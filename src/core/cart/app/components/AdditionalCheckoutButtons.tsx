import { useEffect, useRef } from 'react'

type Props = {
  node: HTMLElement | null
}

// Shopify renders accelerated checkout buttons in Liquid only, so the section
// renders them outside the React root and this slot adopts that node.
export const AdditionalCheckoutButtons = ({ node }: Props) => {
  const slot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!node || !slot.current) return
    slot.current.appendChild(node)
    node.hidden = false
  }, [node])

  if (!node) return null
  return <div ref={slot} className="cart-app__additional-checkout-slot" />
}
