export default function BrandLogo({ size = 'md' }) {
  const boxClass =
    size === 'lg'
      ? 'h-12 w-12 rounded-2xl shadow-lg shadow-[#5145E5]/25'
      : 'h-8 w-8 rounded-xl shadow-sm shadow-[#5145E5]/25'
  const iconClass = size === 'lg' ? 'h-7 w-7' : 'h-5 w-5'

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-[#5145E5] to-purple-600 text-white ${boxClass}`}
      aria-hidden="true"
    >
      <svg
        className={iconClass}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2 16h20" />
        <path d="M4 16a8 8 0 0 1 16 0" />
        <path d="M8 16v-4.5" />
        <path d="M12 16V8" />
        <path d="M16 16v-4.5" />
      </svg>
    </span>
  )
}
