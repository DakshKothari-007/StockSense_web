interface StockSenseLogoProps {
  size?: number
  showWordmark?: boolean
  subtitle?: string
}

export function StockSenseLogo({
  size = 40,
  showWordmark = true,
  subtitle,
}: StockSenseLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        style={{ width: size, height: size }}
        className="flex shrink-0 items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[#FFC93C] shadow-[2px_2px_0px_var(--ss-shadow)]"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-[58%] w-[58%] text-[#0B1230]"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5" />
          <path d="M12 22V12" />
        </svg>
      </div>
      {showWordmark && (
        <div className="leading-tight">
          <div className="text-lg font-bold tracking-tight text-[var(--ss-ink)]">
            StockSense
          </div>
          {subtitle && (
            <div className="text-[11px] font-medium text-[var(--ss-muted)]">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
