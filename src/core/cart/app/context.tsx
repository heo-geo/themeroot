import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { subscribeToCart } from '../api/queries'
import {
  setLineQuantity as _setLineQuantity,
  updateCart as _updateCart,
  clearCart as _clearCart,
} from '../api/mutations'
import type { Cart } from '../api/types'
import type { UpdateCartInput } from '../api/api'

type CartState = {
  cart: Cart | undefined
  isLoading: boolean
  isFetching: boolean
  isError: boolean
}

type CartContextValue = CartState & {
  isMutating: boolean
  setLineQuantity: typeof _setLineQuantity
  updateCart: typeof _updateCart
  clearCart: typeof _clearCart
}

const CartContext = createContext<CartContextValue | null>(null)

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<CartState>({
    cart: undefined,
    isLoading: true,
    isFetching: false,
    isError: false,
  })
  const [mutationsInFlight, setMutationsInFlight] = useState(0)
  const flightRef = useRef(setMutationsInFlight)
  flightRef.current = setMutationsInFlight

  useEffect(
    () =>
      subscribeToCart((cart, isLoading, isFetching, isError) => {
        setState({ cart, isLoading, isFetching, isError })
      }),
    []
  )

  const track = async <T,>(fn: () => Promise<T>): Promise<T> => {
    flightRef.current((n) => n + 1)
    try {
      return await fn()
    } finally {
      flightRef.current((n) => n - 1)
    }
  }

  return (
    <CartContext.Provider
      value={{
        ...state,
        isMutating: mutationsInFlight > 0,
        setLineQuantity: (lineId: string, quantity: number) =>
          track(() => _setLineQuantity(lineId, quantity)),
        updateCart: (input: UpdateCartInput) => track(() => _updateCart(input)),
        clearCart: () => track(() => _clearCart()),
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export const useCart = (): CartContextValue => {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
