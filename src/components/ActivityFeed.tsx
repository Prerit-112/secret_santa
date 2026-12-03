import type { ActivityItem } from '../types'

export function ActivityFeed({ items }: { items: ActivityItem[] }) {
  if (!items.length) {
    return <p className="empty">No activity yet — the stockings are empty.</p>
  }

  return (
    <ul className="list activity">
      {items.map((item) => (
        <li key={item.id}>
          <strong>{item.message}</strong>
          <time dateTime={item.createdAt}>
            {new Date(item.createdAt).toLocaleString()}
          </time>
        </li>
      ))}
    </ul>
  )
}
