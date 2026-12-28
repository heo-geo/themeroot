import { CartApp } from '../../../core/cart/app'

type Props = {
  showDiscountInput: boolean
  showNote: boolean
  noteLabel?: string
  taxesIncluded: boolean
  checkoutButtons: HTMLElement | null
  checkoutShowTotal: boolean
  summaryTop: HTMLElement | null
  emptyExtra: HTMLElement | null
}

export const App = (props: Props) => <CartApp {...props} />
