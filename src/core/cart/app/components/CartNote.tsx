import { useEffect, useRef, useState } from 'react'
import { useCart } from '../context'
import { ChevronIcon } from '../icons'
import { getLocaleString } from '../../../utils/locale/getLocaleString'

type Props = {
  label?: string
}

export const CartNote = ({ label: customLabel }: Props) => {
  const { cart, isMutating, updateCart } = useCart()
  const [value, setValue] = useState(cart?.note ?? '')
  const [isOpen, setIsOpen] = useState(false)
  const [error, setError] = useState('')
  const panelRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)

  const savedNote = cart?.note ?? ''
  const isDirty = value !== savedNote
  const label =
    customLabel ||
    getLocaleString('cart.note.label', { fallback: 'Order note' })

  const handleToggle = () => {
    const panel = panelRef.current
    const inner = innerRef.current
    if (!panel || !inner) return

    if (!isOpen) {
      setIsOpen(true)
      panel.style.height = `${inner.getBoundingClientRect().height}px`
    } else {
      panel.style.height = '0px'
      setIsOpen(false)
    }
  }

  const handleApply = () => {
    if (isMutating || !isDirty) return
    setError('')
    updateCart({ note: value }).catch(() => {
      setError(
        getLocaleString('cart.note.error', {
          fallback: "Couldn't save the note. Try again.",
        })
      )
    })
  }

  useEffect(() => {
    const panel = panelRef.current
    const inner = innerRef.current
    if (!isOpen || !panel || !inner) return
    panel.style.height = `${inner.getBoundingClientRect().height}px`
  }, [isOpen, error])

  return (
    <div className="cart-app__note">
      <button
        id="cart-note-toggle"
        type="button"
        className="cart-app__section-toggle"
        aria-expanded={isOpen}
        aria-controls="cart-note-panel"
        onClick={handleToggle}
      >
        <span>{label}</span>
        <ChevronIcon />
      </button>
      <div
        id="cart-note-panel"
        ref={panelRef}
        className="cart-app__note-content"
        inert={!isOpen}
      >
        <div ref={innerRef} className="cart-app__note-inner">
          <div className="cart-app__note-field">
            <textarea
              id="cart-note"
              className="cart-app__note-input"
              aria-label={label}
              aria-describedby="cart-note-error"
              value={value}
              readOnly={isMutating}
              onChange={(e) => {
                setValue(e.target.value)
                setError('')
              }}
              rows={3}
            />
            <p
              id="cart-note-error"
              className="cart-app__note-error"
              role="alert"
            >
              {error}
            </p>
          </div>
          <button
            type="button"
            className="cart-app__note-btn"
            aria-disabled={isMutating || !isDirty}
            onClick={handleApply}
          >
            {getLocaleString('cart.note.apply', { fallback: 'Apply' })}
          </button>
        </div>
      </div>
    </div>
  )
}
