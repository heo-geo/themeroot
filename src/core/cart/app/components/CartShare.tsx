import { useEffect, useRef, useState } from 'react'
import { useCart } from '../context'
import { getLocaleString } from '../../../utils/locale/getLocaleString'
import { themeConfig } from '../../../themeConfig'
import { buildCartShareUrl } from '../shareUrl'

type Status = 'idle' | 'copied' | 'failed'

const STATUS_TIMEOUT = 4000

const isAbort = (error: unknown): boolean =>
  error instanceof DOMException && error.name === 'AbortError'

export const CartShare = () => {
  const { cart } = useCart()
  const [status, setStatus] = useState<Status>('idle')
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null)
  const timerRef = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  if (!cart || cart.item_count === 0) return null

  const label = getLocaleString('cart.footer.share_cart', {
    fallback: 'Share cart',
  })

  const showStatus = (next: Status): void => {
    setStatus(next)
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(
      () => setStatus('idle'),
      STATUS_TIMEOUT
    )
  }

  const handleShare = async (): Promise<void> => {
    const url = buildCartShareUrl(cart.items)
    setFallbackUrl(null)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: document.title, url })
        return
      } catch (error) {
        if (isAbort(error)) return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      showStatus('copied')
    } catch (error) {
      console.error(`${themeConfig.themeName} Share cart:`, error)
      setFallbackUrl(url)
      showStatus('failed')
    }
  }

  return (
    <div className="cart-app__share">
      <button
        type="button"
        className="cart-app__share-btn"
        onClick={() => {
          void handleShare()
        }}
      >
        {label}
      </button>
      {fallbackUrl && (
        <input
          className="cart-app__share-url"
          type="text"
          readOnly
          value={fallbackUrl}
          aria-label={getLocaleString('cart.share.link_label', {
            fallback: 'Cart link',
          })}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
      <p className="cart-app__share-status" role="status">
        {status === 'copied' &&
          getLocaleString('cart.share.copied', { fallback: 'Link copied' })}
        {status === 'failed' &&
          getLocaleString('cart.share.copy_failed', {
            fallback: 'Copy the link below to share your cart',
          })}
      </p>
    </div>
  )
}
