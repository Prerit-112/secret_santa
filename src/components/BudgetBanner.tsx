import { formatMoney } from '../lib/store'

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
        <div className="chip">Exchange by {new Date(deadline).toLocaleDateString()}</div>
      ) : (
        <div className="chip">Make it thoughtful</div>
      )}
    </div>
  )
}
