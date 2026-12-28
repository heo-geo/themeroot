import { CartApp } from '../../../core/cart/app'

type Props = {
  showDiscountInput: boolean
  showNote: boolean
  taxesIncluded: boolean
  checkoutButtons: HTMLElement | null
  upsell: HTMLElement | null
  upsellHome: HTMLElement | null
  upsellInline: boolean
  checkoutShowTotal: boolean
  showViewCart: boolean
  showShareCart: boolean
  noteLabel?: string
  emptyExtra: HTMLElement | null
}

export const App = (props: Props) => <CartApp {...props} animateOnDrawerOpen />
