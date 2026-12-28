import { useCart } from '../context'
import { formatMoney } from '../../../utils/money'
import { getDiscountBreakdown, getSubtotal } from '../getDiscountBreakdown'
import { getLocaleString } from '../../../utils/locale/getLocaleString'

type Props = {
  taxesIncluded: boolean
}

export const CartTotals = ({ taxesIncluded }: Props) => {
  const { cart } = useCart()

  if (!cart) return null

  const discountBreakdown = getDiscountBreakdown(cart)

  return (
    <div className="cart-app__totals">
      <div className="cart-app__totals-row">
        <span>
          {getLocaleString('cart.footer.subtotal', { fallback: 'Subtotal' })}
        </span>
        <span>
          {formatMoney(getSubtotal(cart, discountBreakdown), {
            withCurrency: true,
          })}
        </span>
      </div>

      {cart.total_discount > 0 &&
        discountBreakdown.map(({ title, amount }) => (
          <div
            key={title}
            className="cart-app__totals-row cart-app__totals-discount"
          >
            <span>{title}</span>
            <span>−{formatMoney(amount, { withCurrency: false })}</span>
          </div>
        ))}

      <div className="cart-app__totals-row cart-app__totals-total">
        <span>
          {getLocaleString('cart.footer.total', { fallback: 'Total' })}
        </span>
        <span>{formatMoney(cart.total_price, { withCurrency: true })}</span>
      </div>
      <p className="cart-app__totals-note">
        {taxesIncluded
          ? getLocaleString('cart.footer.taxes_included', {
              fallback: 'Taxes included. Shipping calculated at checkout.',
            })
          : getLocaleString('cart.footer.taxes_at_checkout', {
              fallback: 'Taxes and shipping calculated at checkout.',
            })}
      </p>
    </div>
  )
}
