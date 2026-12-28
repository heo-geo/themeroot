import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import autoAnimate from '@formkit/auto-animate'
import { useCart } from '../context'
import { CrossIcon, ChevronIcon, AlertIcon } from '../icons'
import { isCodeRejected } from '../discountCodes'
import { getDiscountBreakdown } from '../getDiscountBreakdown'
import { getLocaleString } from '../../../utils/locale/getLocaleString'

type DiscountPill = { title: string; removable: boolean; pending: boolean }

export const CartDiscount = () => {
  const { cart, isMutating, updateCart } = useCart()
  const [code, setCode] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [error, setError] = useState('')
  const panelRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const pillsRef = useCallback((el: HTMLUListElement | null) => {
    if (el) autoAnimate(el)
  }, [])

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

  const appliedDiscounts = cart?.cart_level_discount_applications ?? []

  const appliedCodes = (cart?.discount_codes ?? []).map((d) => d.code)
  const isCode = (title: string): boolean =>
    appliedCodes.some((c) => c.toLowerCase() === title.toLowerCase())

  // Line-level discounts (automatic, or a code limited to some products) never
  // appear in cart_level_discount_applications; merge them in.
  const shownTitles = new Set<string>()
  const appliedTitles = [
    ...appliedDiscounts
      .map((d) => d.title)
      .filter((title): title is string => !!title),
    ...(cart ? getDiscountBreakdown(cart).map((d) => d.title) : []),
  ].filter((title) => {
    const key = title.toLowerCase()
    if (shownTitles.has(key)) return false
    shownTitles.add(key)
    return true
  })
  // A code Shopify holds until the cart qualifies applies nowhere yet, so it
  // would otherwise be invisible and impossible to remove.
  const pendingCodes = (cart?.discount_codes ?? [])
    .filter((d) => d.applicable === false)
    .map((d) => d.code)
    .filter((code) => !shownTitles.has(code.toLowerCase()))

  const discountPills: DiscountPill[] = [
    ...appliedTitles.map((title) => ({
      title,
      removable: isCode(title),
      pending: false,
    })),
    ...pendingCodes.map((title) => ({ title, removable: true, pending: true })),
  ]

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const newCode = code.trim()
    if (!newCode || isMutating) return
    setError('')
    setCode('')
    void updateCart({ discount: [...appliedCodes, newCode].join(',') })
      .then((updated) => {
        if (!isCodeRejected(updated, newCode)) return
        setError(
          getLocaleString('cart.discount.not_applicable', {
            fallback:
              "This code can't be applied to your cart. If it's a gift card, enter it at checkout.",
          })
        )
      })
      .catch(() => {
        setCode(newCode)
        setError(
          getLocaleString('cart.discount.error', {
            fallback: "Couldn't apply the code. Try again.",
          })
        )
      })
  }

  const handleRemoveDiscount = (codeToRemove: string) => {
    if (isMutating) return
    setError('')
    const lower = codeToRemove.toLowerCase()
    const remaining = appliedCodes.filter((c) => c.toLowerCase() !== lower)
    updateCart({ discount: remaining.join(',') })
      // The pill and its button are gone; keep focus in the panel.
      .then(() => inputRef.current?.focus())
      .catch(() => {
        setError(
          getLocaleString('cart.discount.remove_error', {
            fallback: "Couldn't remove the code. Try again.",
          })
        )
      })
  }

  useEffect(() => {
    if (!isOpen) return
    const panel = panelRef.current
    const inner = innerRef.current
    if (!panel || !inner) return
    panel.style.height = `${inner.getBoundingClientRect().height}px`
  }, [isOpen, discountPills.length, error])

  return (
    <div className="cart-app__discount">
      <button
        id="cart-discount-toggle"
        type="button"
        className="cart-app__section-toggle"
        aria-expanded={isOpen}
        aria-controls="cart-discount-panel"
        onClick={handleToggle}
      >
        <span>
          {getLocaleString('cart.discount.label', {
            fallback: 'Discount code',
          })}
        </span>
        <ChevronIcon />
      </button>
      <div
        id="cart-discount-panel"
        ref={panelRef}
        className="cart-app__discount-content"
        inert={!isOpen}
      >
        <div ref={innerRef} className="cart-app__discount-inner">
          <form className="cart-app__discount-form" onSubmit={handleSubmit}>
            <div className="cart-app__discount-row">
              <input
                ref={inputRef}
                id="cart-discount"
                type="text"
                className="cart-app__discount-input"
                value={code}
                readOnly={isMutating}
                placeholder={getLocaleString('cart.discount.placeholder', {
                  fallback: 'Enter code',
                })}
                aria-label={getLocaleString('cart.discount.label', {
                  fallback: 'Discount code',
                })}
                aria-invalid={error ? true : undefined}
                aria-describedby="cart-discount-error"
                onChange={(e) => {
                  setCode(e.target.value)
                  setError('')
                }}
              />
              <button
                type="submit"
                className="cart-app__discount-btn"
                aria-disabled={isMutating || !code.trim()}
              >
                {getLocaleString('cart.discount.apply', { fallback: 'Apply' })}
              </button>
            </div>
            <p
              id="cart-discount-error"
              className="cart-app__discount-error"
              role="alert"
            >
              {error && (
                <>
                  <AlertIcon />
                  <span>{error}</span>
                </>
              )}
            </p>
          </form>

          {discountPills.length > 0 && (
            <ul className="cart-app__discount-list" ref={pillsRef}>
              {discountPills.map(({ title, removable, pending }) => (
                <li
                  key={title}
                  className={`cart-app__discount-tag${pending ? ' cart-app__discount-tag--pending' : ''}`}
                >
                  <span>{title}</span>
                  {pending && (
                    <span className="cart-app__discount-tag-status">
                      {getLocaleString('cart.discount.pending', {
                        fallback: 'Not applied',
                      })}
                    </span>
                  )}
                  {removable && (
                    <button
                      type="button"
                      className="cart-app__discount-tag-remove"
                      aria-disabled={isMutating}
                      aria-label={getLocaleString('cart.discount.remove_aria', {
                        fallback: 'Remove discount',
                      })}
                      onClick={() => handleRemoveDiscount(title)}
                    >
                      <CrossIcon />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
