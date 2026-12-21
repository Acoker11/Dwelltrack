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

// Badge colors from the tokens in index.css (same as the badge on the property detail page).
// Use them with a border class (border-2): the badge shows the priority word and has a border,
// so neither its meaning nor its shape depends on color alone.
export const PRIORITY_STYLES = {
  low: 'border-line bg-neutral-bg text-ink',
  medium: 'border-warning bg-warning-bg text-warning',
  urgent: 'border-danger bg-danger-bg text-danger',
}

// "in_progress" -> "In progress"
export function statusLabel(value) {
  return STATUSES.find((status) => status.value === value)?.label ?? value
}
