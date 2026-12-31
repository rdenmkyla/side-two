export type ScheduleDays = Record<string, string>

type SchedulePayload = {
  generatedAt?: string
  days?: unknown
}

let schedulePromise: Promise<ScheduleDays | null> | null = null

function isValidDays(value: unknown): value is ScheduleDays {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  return Object.entries(value as Record<string, unknown>).every(
    ([key, id]) => /^\d{4}-\d{2}-\d{2}$/.test(key) && typeof id === 'string' && id.length > 0,
  )
}

export function loadSchedule(): Promise<ScheduleDays | null> {
  if (!schedulePromise) {
    schedulePromise = fetch('/schedule.json')
      .then(async (response) => {
        if (!response.ok) throw new Error('schedule-failed')
        const data = (await response.json()) as SchedulePayload
        return isValidDays(data?.days) ? data.days : null
      })
      .catch(() => {
        schedulePromise = null
        return null
      })
  }
  return schedulePromise
}