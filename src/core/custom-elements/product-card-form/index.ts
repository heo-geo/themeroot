import { createReactLoader } from '../../utils/react/create-react-loader'
import { App } from './app'
import { ProductCardDataSchema } from './io'

export const registerProductCardForm = (): void => {
  createReactLoader({
    tagName: 'tr-product-card-form',
    App,
    dataSelector: 'js-product-card-form-data',
    dataParser: (data) => ProductCardDataSchema.safeParse(data),
  })
}
