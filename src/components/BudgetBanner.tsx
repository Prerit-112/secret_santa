import { formatMoney } from '../lib/store'

function formatDeadline(deadline: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(deadline)
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(deadline)
  return date.toLocaleDateString()
}

export function BudgetBanner({
  budget,
  currency,
  deadline,
}: {
  budget: number
  currency: string
  deadline?: string
}) {
  return (
    <div className="budget-banner">
      <div>
        <div className="chip">Gift budget</div>
        <div>
          Stay around <strong>{formatMoney(budget, currency)}</strong>
        </div>
      </div>
      {deadline ? (
        <div className="chip">Exchange by {formatDeadline(deadline)}</div>
      ) : (
        <div className="chip">Make it thoughtful</div>
      )}
    </div>
  )
}
