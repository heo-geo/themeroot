import { useEffect, useRef } from 'react'

type Props = {
  node: HTMLElement | null
  className?: string
}

// Shows server-rendered markup (Liquid blocks) inside the cart app: the node
// moves in while this is mounted and back to where it came from after.
export const AdoptedNode = ({ node, className }: Props) => {
  const slot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const target = slot.current
    const home = node?.parentElement
    if (!node || !target || !home) return
    target.appendChild(node)
    node.hidden = false
    return () => {
      node.hidden = true
      home.appendChild(node)
    }
  }, [node])

  if (!node) return null
  return <div ref={slot} className={className} />
}
