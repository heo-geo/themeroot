import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import type { AppProps } from '../../utils/react/create-react-loader'
import type { ProductData } from '../../schemas/product'
import { PriceDisplay, hasRealOptions } from '../../features/product-form'
import { addToCart } from '../../cart/api/mutations'
import { addToCartErrorMessage } from '../../features/add-to-cart/errorMessage'
import { getLocaleString } from '../../utils/locale/getLocaleString'
import {
  openQuickShop,
  prefetchQuickShop,
} from '../../features/quick-shop/events'
import type { ProductCardData } from './io'
import { ProductCardQuickShopIcon } from './ProductCardQuickShopIcon'
import { ProductCardSwatchDots } from './ProductCardSwatchDots'
import { getSwatchDots } from './swatchDots'
import { themeConfig } from '../../themeConfig'

type CardBehavior = 'direct-add' | 'quick-shop'

const STATUS_MS = 2000
const ERROR_MS = 4000

// Cards never pick variants: options open quick shop, colors show as dots.
export const getProductCardBehavior = (data: ProductData): CardBehavior =>
  hasRealOptions(data) ? 'quick-shop' : 'direct-add'

const TITLE_ROW = '.tr-block-product-card-content--title-row'
const PRICE_VARS = ['--pc-price-size', '--pc-price-size-mob']

/**
 * Content > "Title and price on one row" places a price block that follows
 * the title beside it. Without one, the form's own price takes that place.
 */
const useTitleRowPriceSlot = (
  host: HTMLElement | undefined,
  enabled: boolean
): HTMLElement | null => {
  const [slot, setSlot] = useState<HTMLElement | null>(null)

  useLayoutEffect(() => {
    const content = enabled ? host?.closest(TITLE_ROW) : null
    const title = content?.querySelector(
      ':scope > .tr-block-product-card-title'
    )
    if (
      !host ||
      !title ||
      title.nextElementSibling?.matches('.tr-block-product-card-price')
    ) {
      return
    }

    const element = document.createElement('div')
    element.className = 'tr-block-product-card-price product-card-price-slot'
    for (const name of PRICE_VARS) {
      element.style.setProperty(name, host.style.getPropertyValue(name))
    }
    title.after(element)
    setSlot(element)
    return () => {
      element.remove()
      setSlot(null)
    }
  }, [host, enabled])

  return slot
}

type ProductCardActionProps = {
  actionTarget: HTMLElement | null
  behavior: CardBehavior
  data: ProductCardData
  priceTarget: HTMLElement | null
}

const ProductCardAction = ({
  actionTarget,
  behavior,
  data,
  priceTarget,
}: ProductCardActionProps) => {
  const [loading, setLoading] = useState(false)
  const [added, setAdded] = useState(false)
  const [error, setError] = useState('')
  const statusTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(statusTimer.current), [])
  const variant = data.selected_or_first_available_variant
  const isDirectAdd = behavior === 'direct-add'
  const actionLabel = isDirectAdd
    ? variant?.available
      ? getLocaleString('products.form.add_to_cart', {
          fallback: 'Add to cart',
        })
      : getLocaleString('products.form.sold_out', {
          fallback: 'Sold out',
        })
    : getLocaleString('products.form.choose_options', {
        fallback: 'Choose options',
      })
  const loadingLabel = getLocaleString('products.form.adding', {
    fallback: 'Adding...',
  })
  const addedLabel = getLocaleString('products.form.added', {
    fallback: 'Added',
  })
  const currentLabel = loading
    ? loadingLabel
    : error || (added ? addedLabel : actionLabel)
  const disabled = isDirectAdd && (!variant?.available || loading)

  const handleIntent = (): void => {
    if (!isDirectAdd) {
      prefetchQuickShop(data.handle)
    }
  }

  const handleClick = (event: MouseEvent<HTMLButtonElement>): void => {
    if (!isDirectAdd) {
      openQuickShop(data.handle, event.currentTarget)
      return
    }

    if (!variant?.available || loading) {
      return
    }

    setLoading(true)
    setError('')
    window.clearTimeout(statusTimer.current)
    void addToCart(variant.id)
      .then(() => {
        setAdded(true)
        statusTimer.current = window.setTimeout(
          () => setAdded(false),
          STATUS_MS
        )
      })
      .catch((err: unknown) => {
        console.error(
          `${themeConfig.themeName} Unable to add product to cart:`,
          err
        )
        setError(addToCartErrorMessage(err))
        statusTimer.current = window.setTimeout(() => setError(''), ERROR_MS)
      })
      .finally(() => setLoading(false))
  }

  const button = (
    <button
      type="button"
      className={`product-card-action__button product-card-action__button--${data.card_action_style}`}
      aria-disabled={disabled}
      aria-busy={loading}
      aria-label={currentLabel}
      data-added={added || undefined}
      data-error={error ? '' : undefined}
      onClick={handleClick}
      onFocus={handleIntent}
      onPointerEnter={handleIntent}
    >
      {data.card_action_style === 'icon' && <ProductCardQuickShopIcon />}
      <span className="product-card-action__label">{currentLabel}</span>
    </button>
  )

  const price = data.show_price ? (
    priceTarget ? (
      createPortal(<PriceDisplay variant={variant} />, priceTarget)
    ) : (
      <PriceDisplay variant={variant} />
    )
  ) : null

  if (!data.show_action) {
    return price ? <div className="product-card-action">{price}</div> : null
  }

  // The label also shows it, but a focused button's new name isn't announced.
  const alert = (
    <span className="visually-hidden" role="alert">
      {error}
    </span>
  )

  return (
    <div className="product-card-action">
      {price}
      {alert}
      {data.card_action_style === 'icon' && actionTarget
        ? createPortal(button, actionTarget)
        : button}
    </div>
  )
}

export const App = ({ data, host }: AppProps<ProductCardData>) => {
  const actionTarget =
    host
      ?.closest('tr-product-card')
      ?.querySelector<HTMLElement>('.js-product-card-image-actions') ?? null
  const priceTarget = useTitleRowPriceSlot(host, data.show_price)
  const swatches = getSwatchDots(data)

  return (
    <>
      {swatches && <ProductCardSwatchDots swatches={swatches} />}
      <ProductCardAction
        actionTarget={actionTarget}
        behavior={getProductCardBehavior(data)}
        data={data}
        priceTarget={priceTarget}
      />
    </>
  )
}
