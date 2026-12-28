const iconProps = {
  xmlns: 'http://www.w3.org/2000/svg',
  width: 16,
  height: 16,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  'aria-hidden': true,
}

type IconProps = {
  color?: string
}

const getIconStyle = (color?: string) => ({
  color: color ?? 'var(--tr-icon-color, currentColor)',
})

export const PlusIcon = ({ color }: IconProps) => (
  <svg {...iconProps} style={getIconStyle(color)}>
    <line x1="8" y1="2" x2="8" y2="14" />
    <line x1="2" y1="8" x2="14" y2="8" />
  </svg>
)

export const MinusIcon = ({ color }: IconProps) => (
  <svg {...iconProps} style={getIconStyle(color)}>
    <line x1="2" y1="8" x2="14" y2="8" />
  </svg>
)

export const CrossIcon = ({ color }: IconProps) => (
  <svg {...iconProps} style={getIconStyle(color)}>
    <line x1="3" y1="3" x2="13" y2="13" />
    <line x1="13" y1="3" x2="3" y2="13" />
  </svg>
)

export const ChevronIcon = ({ color }: IconProps) => (
  <svg {...iconProps} style={getIconStyle(color)}>
    <polyline points="3,5 8,11 13,5" />
  </svg>
)

export const AlertIcon = () => (
  <svg {...iconProps} stroke="none" fill="currentColor">
    <path d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0Zm0 10.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm0-7a1 1 0 0 0-1 1v4a1 1 0 0 0 2 0v-4a1 1 0 0 0-1-1Z" />
  </svg>
)
