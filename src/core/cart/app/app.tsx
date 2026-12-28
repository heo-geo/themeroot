import { useCallback, useState } from 'react'
import autoAnimate, { type AutoAnimationPlugin } from '@formkit/auto-animate'
import { CartProvider, useCart } from './context'
import { CartList } from './components/CartList'
import { CartTotals } from './components/CartTotals'
import { CartNote } from './components/CartNote'
import { CartDiscount } from './components/CartDiscount'
import { AdditionalCheckoutButtons } from './components/AdditionalCheckoutButtons'
import { CartUpsellSlot } from './components/CartUpsellSlot'
import { CartShare } from './components/CartShare'
import { AdoptedNode } from './components/AdoptedNode'
import { getLocaleString } from '../../utils/locale/getLocaleString'
import { localizeUrl } from '../../utils/routes'
import { formatMoney } from '../../utils/money'

type Props = {
  showDiscountInput?: boolean
  showNote?: boolean
  taxesIncluded?: boolean
  checkoutButtons?: HTMLElement | null
  upsell?: HTMLElement | null
  upsellHome?: HTMLElement | null
  upsellInline?: boolean
  checkoutShowTotal?: boolean
  showViewCart?: boolean
  showShareCart?: boolean
  noteLabel?: string
  emptyExtra?: HTMLElement | null
  summaryTop?: HTMLElement | null
  animateOnDrawerOpen?: boolean
}

const CartItemSkeleton = () => (
  <li className="cart-app__item">
    <div className="cart-app__item-image">
      <div
        className="cart-app__item-image-placeholder skeleton"
        aria-hidden="true"
      />
    </div>
    <div className="cart-app__item-details">
      <div className="skeleton cart-app__skeleton-line-lg" />
      <div className="skeleton skeleton--line" />
      <div className="skeleton skeleton--price" />
    </div>
    <div className="cart-app__item-controls">
      <div className="skeleton cart-app__skeleton-qty" />
    </div>
  </li>
)

const CartSkeleton = () => (
  <div className="cart-app" aria-busy="true">
    <p className="visually-hidden">
      {getLocaleString('cart.loading', { fallback: 'Loading cart' })}
    </p>
    <ul className="cart-app__list">
      <CartItemSkeleton />
      <CartItemSkeleton />
      <CartItemSkeleton />
    </ul>
  </div>
)

const cartAnimation: AutoAnimationPlugin = (
  el,
  action,
  newCoords,
  oldCoords
) => {
  if (action === 'add') {
    return new KeyframeEffect(
      el,
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 300, easing: 'ease-out', fill: 'both' }
    )
  }

  if (action === 'remove') {
    return new KeyframeEffect(
      el,
      [
        { opacity: 1, transform: 'translateY(0)' },
        { opacity: 0, transform: 'translateY(6px)' },
      ],
      { duration: 220, easing: 'ease-in', fill: 'both' }
    )
  }

  const deltaY = (oldCoords?.top ?? 0) - (newCoords?.top ?? 0)
  return new KeyframeEffect(
    el,
    [{ transform: `translateY(${deltaY}px)` }, { transform: 'translateY(0)' }],
    { duration: 280, easing: 'ease-out', fill: 'both' }
  )
}

const CartContent = ({
  showDiscountInput,
  showNote,
  taxesIncluded = false,
  checkoutButtons = null,
  upsell = null,
  upsellHome = null,
  upsellInline = false,
  checkoutShowTotal = false,
  showViewCart = false,
  showShareCart = false,
  noteLabel,
  emptyExtra = null,
  summaryTop = null,
  animateOnDrawerOpen = false,
}: Props) => {
  const { cart, isLoading, isMutating, clearCart } = useCart()
  const [clearError, setClearError] = useState('')

  // A plugin skips auto-animate's own reduced-motion check.
  const cartRef = useCallback((el: HTMLDivElement | null) => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (el && !reduce.matches) autoAnimate(el, cartAnimation)
  }, [])

  const handleClear = (): void => {
    if (isMutating) return
    setClearError('')
    clearCart().catch(() => {
      setClearError(
        getLocaleString('cart.actions.remove_all_error', {
          fallback: "Couldn't empty the cart. Try again.",
        })
      )
    })
  }

  if (isLoading) {
    return <CartSkeleton />
  }

  const hasItems = cart && cart.item_count > 0

  return (
    <div className="cart-app" ref={cartRef}>
      <div
        className="cart-app__overlay"
        aria-hidden="true"
        data-active={isMutating || undefined}
      />
      {hasItems && (
        <div className="cart-app__top-bar">
          <p className="cart-app__remove-all-error" role="alert">
            {clearError}
          </p>
          <button
            type="button"
            className="cart-app__remove-all"
            aria-disabled={isMutating}
            onClick={handleClear}
          >
            {getLocaleString('cart.actions.remove_all', {
              fallback: 'Remove all',
            })}
          </button>
        </div>
      )}
      <CartList
        emptyExtra={emptyExtra}
        animateOnDrawerOpen={animateOnDrawerOpen}
      />
      {hasItems && (
        <CartUpsellSlot node={upsell} home={upsellHome} inline={upsellInline} />
      )}
      {hasItems && (
        <div className="cart-app__footer">
          <AdoptedNode node={summaryTop} className="cart-app__summary-top" />
          {showNote && <CartNote label={noteLabel} />}
          {showDiscountInput && <CartDiscount />}
          <div className="cart-app__summary">
            <CartTotals taxesIncluded={taxesIncluded} />
            <form action={localizeUrl('/cart')} method="post">
              <button
                type="submit"
                name="checkout"
                className="cart-app__checkout-btn"
              >
                {getLocaleString('cart.footer.checkout', {
                  fallback: 'Checkout',
                })}
                {checkoutShowTotal && cart && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>{formatMoney(cart.total_price)}</span>
                  </>
                )}
              </button>
            </form>
            {(showViewCart || showShareCart) && (
              <div className="cart-app__secondary-actions">
                {showViewCart && (
                  <a
                    href={localizeUrl('/cart')}
                    className="cart-app__view-cart"
                  >
                    {getLocaleString('cart.footer.view_cart', {
                      fallback: 'View cart',
                    })}
                  </a>
                )}
                {showShareCart && <CartShare />}
              </div>
            )}
            <AdditionalCheckoutButtons node={checkoutButtons} />
          </div>
        </div>
      )}
    </div>
  )
}

export const CartApp = (props: Props) => (
  <CartProvider>
    <CartContent {...props} />
  </CartProvider>
)
