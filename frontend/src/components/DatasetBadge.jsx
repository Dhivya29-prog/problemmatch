const BADGE_STYLES = {
  Official: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Suggested: 'border-violet-200 bg-violet-50 text-violet-700',
  None: 'border-slate-200 bg-slate-100 text-slate-600',
}

const DOT_STYLES = {
  Official: 'bg-emerald-500',
  Suggested: 'bg-violet-500',
  None: 'bg-slate-400',
}

export default function DatasetBadge({ badge }) {
  const label = badge || 'None'
  const style = BADGE_STYLES[label] || BADGE_STYLES.None
  const dot = DOT_STYLES[label] || DOT_STYLES.None

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight ${style}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      Dataset: {label}
    </span>
  )
}
