const BADGE_STYLES = {
  Official: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Suggested: 'border-sky-200 bg-sky-50 text-sky-700',
  None: 'border-slate-200 bg-slate-100 text-slate-600',
}

export default function DatasetBadge({ badge }) {
  const label = badge || 'None'
  const style = BADGE_STYLES[label] || BADGE_STYLES.None

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}
    >
      Dataset: {label}
    </span>
  )
}
