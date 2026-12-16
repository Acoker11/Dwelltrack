// Words and colors for request statuses and priorities, shared by the landlord and tenant pages.
// The `value` is what the API sends and receives; the `label` is what people read.

export const STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
]

export const PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'urgent', label: 'Urgent' },
]

export const PRIORITY_STYLES = {
  low: 'bg-gray-100 text-gray-700',
  medium: 'bg-yellow-100 text-yellow-800',
  urgent: 'bg-red-100 text-red-700',
}

// "in_progress" -> "In progress"
export function statusLabel(value) {
  return STATUSES.find((status) => status.value === value)?.label ?? value
}
