import { useState } from 'react'
import type { CartItem as CartItemType } from '../../api/types'
import { CartApiError } from '../../api/types'
import { useCart } from '../context'
import { formatMoney } from '../../../utils/money'
import { PlusIcon, MinusIcon, CrossIcon, AlertIcon } from '../icons'
import { getLocaleString } from '../../../utils/locale/getLocaleString'
import { localizeUrl } from '../../../utils/routes'
import { isGiftLine } from '../../../features/cart-threshold/gift'

type Props = {
  // lineIdentity() of the lines this row stands for.
  lineId: string
  item: CartItemType
}

// 80px thumbnail at up to 3x density.
const THUMBNAIL_WIDTH = 240

const thumbnailUrl = (src: string): string => {
  const url = new URL(src, window.location.origin)
  url.searchParams.set('width', String(THUMBNAIL_WIDTH))
  return url.toString()
}

export const CartItem = ({ lineId, item }: Props) => {
  const { isMutating, setLineQuantity, cart } = useCart()
  const [error, setError] = useState('')
  // The cart API doesn't expose stock, so the limit is learned from a refusal.
  const [stockLimit, setStockLimit] = useState<number | null>(null)

  const ruleMax = item.quantity_rule?.max ?? null
  // A refusal says nothing once the line has changed (restock, another tab).
  const atMax =
    stockLimit === item.quantity ||
    (ruleMax !== null && item.quantity >= ruleMax)

  const update = async (quantity: number): Promise<void> => {
    // Controls use aria-disabled so focus survives a mutation; guard here.
    if (isMutating) return
    setError('')
    try {
      await setLineQuantity(lineId, quantity)
    } catch (err) {
      const refused = err instanceof CartApiError && err.status === 422
      if (refused && quantity > item.quantity) setStockLimit(item.quantity)
      setError(
        refused && err.shopifyMessage
          ? err.shopifyMessage
          : getLocaleString('cart.item.update_error', {
              fallback: "Couldn't update the quantity. Try again.",
            })
      )
    }
  }

  const handleDecrement = () => {
    void update(item.quantity - 1)
  }

  const handleIncrement = () => {
    if (atMax) return
    void update(item.quantity + 1)
  }

  const handleRemove = () => {
    void update(0)
  }

  const errorId = `cart-item-error-${item.key}`

  // Shopify treats keys starting with `_` as private (e.g. `__shopify_*`).
  const visibleProperties = Object.entries(item.properties ?? {}).filter(
    (entry): entry is [string, string] =>
      !entry[0].startsWith('_') && Boolean(entry[1])
  )

  const planName = item.selling_plan_allocation?.selling_plan.name
  const measurement = item.unit_price_measurement
  const unitPrice =
    measurement && item.unit_price !== undefined
      ? `${formatMoney(item.unit_price, { withCurrency: false })}/${
          measurement.reference_value === 1 ? '' : measurement.reference_value
        }${measurement.reference_unit}`
      : null

  // Spend-tier gifts stay at 1; removing one declines it (cart-threshold).
  const isGift = isGiftLine(item)

  // Shopify also lists a Buy X get Y discount on the lines that qualify for
  // it, at 0.
  const appliedDiscounts = item.discounts.filter(
    (discount) => discount.amount > 0
  )

  const variantLabel =
    item.variant_title && item.variant_title !== 'Default Title'
      ? item.variant_title
      : null

  return (
    <li className="cart-app__item">
      <div className="cart-app__item-image">
        {item.featured_image?.url ? (
          <img
            src={thumbnailUrl(item.featured_image.url)}
            alt=""
            width={80}
            height={80}
            loading="lazy"
          />
        ) : (
          <div
            className="cart-app__item-image-placeholder"
            aria-hidden="true"
          />
        )}
      </div>

      <div className="cart-app__item-details">
        {isGift ? (
          <p className="cart-app__item-title">{item.product_title}</p>
        ) : (
          <a href={localizeUrl(item.url)} className="cart-app__item-title">
            {item.product_title}
          </a>
        )}
        {variantLabel && (
          <p className="cart-app__item-variant">{variantLabel}</p>
        )}
        {planName && <p className="cart-app__item-variant">{planName}</p>}
        {visibleProperties.length > 0 && (
          <dl className="cart-app__item-properties">
            {visibleProperties.map(([name, value]) => (
              <div key={name} className="cart-app__item-property">
                <dt>{name}:</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="cart-app__item-price">
          {cart && item.total_discount > 0 && (
            <s className="cart-app__item-price-compare">
              {formatMoney(item.original_line_price, { withCurrency: false })}
            </s>
          )}
          {cart && formatMoney(item.final_line_price, { withCurrency: false })}
        </p>
        {unitPrice && (
          <p className="cart-app__item-unit-price">
            <span className="visually-hidden">
              {getLocaleString('products.form.unit_price', {
                fallback: 'Unit price',
              })}
            </span>
            {unitPrice}
          </p>
        )}
        {appliedDiscounts.length > 0 && (
          <ul className="cart-app__item-discounts">
            {appliedDiscounts.map((discount) => (
              <li key={discount.title} className="cart-app__item-discount">
                {discount.title}
              </li>
            ))}
          </ul>
        )}
        <p id={errorId} className="cart-app__item-error" role="alert">
          {error && (
            <>
              <AlertIcon />
              <span>{error}</span>
            </>
          )}
        </p>
      </div>

      <div className="cart-app__item-controls">
        <button
          type="button"
          className="cart-app__item-remove"
          aria-disabled={isMutating}
          aria-label={getLocaleString('cart.item.remove', {
            replacements: { title: item.title },
            fallback: `Remove ${item.title}`,
          })}
          onClick={handleRemove}
        >
          <CrossIcon />
        </button>
        {!isGift && (
          <div className="cart-app__item-qty-group">
            <button
              type="button"
              className="cart-app__item-qty-btn"
              aria-disabled={isMutating}
              aria-label={getLocaleString('cart.item.decrease_qty', {
                replacements: { title: item.title },
                fallback: `Decrease quantity for ${item.title}`,
              })}
              onClick={handleDecrement}
            >
              <MinusIcon />
            </button>
            <span className="cart-app__item-qty-value">{item.quantity}</span>
            <button
              type="button"
              className="cart-app__item-qty-btn"
              aria-disabled={isMutating || atMax}
              aria-describedby={error ? errorId : undefined}
              aria-label={getLocaleString('cart.item.increase_qty', {
                replacements: { title: item.title },
                fallback: `Increase quantity for ${item.title}`,
              })}
              onClick={handleIncrement}
            >
              <PlusIcon />
            </button>
          </div>
        )}
      </div>
    </li>
  )
}
