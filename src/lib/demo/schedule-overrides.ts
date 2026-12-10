'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { dayKeys, type Schedule } from './team-roster'

const storageKey = 'juant-demo-schedules'
const listeners = new Set<() => void>()
let memorySnapshot: string | null = null

function getSnapshot() {
  if (memorySnapshot !== null) return memorySnapshot
  try {
    return localStorage.getItem(storageKey) ?? '{}'
  } catch {
    return '{}'
  }
}

function subscribe(listener: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) listener()
  }
  listeners.add(listener)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

function isSchedule(value: Partial<Schedule> | null): value is Schedule {
  const validShift = (shift: { start?: string; end?: string } | undefined) =>
    shift && /^\d{2}:\d{2}$/.test(shift.start ?? '') && /^\d{2}:\d{2}$/.test(shift.end ?? '')

  return Boolean(value && Number.isFinite(value.breakMinutes) && dayKeys.every((key) => {
    const day = value.days?.[key]
    return day && typeof day.working === 'boolean' && typeof day.split === 'boolean'
      && validShift(day.shift) && validShift(day.second)
  }))
}

function parseSnapshot(snapshot: string): Record<string, Schedule> {
  try {
    const parsed = JSON.parse(snapshot) as Record<string, Partial<Schedule> | null> | null
    return Object.fromEntries(Object.entries(parsed ?? {}).flatMap(([id, value]) => isSchedule(value) ? [[id, value]] : []))
  } catch {
    return {}
  }
}

export function useDemoSchedules() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => '{}')
  return useMemo(() => parseSnapshot(snapshot), [snapshot])
}

export function saveDemoSchedule(id: string, schedule: Schedule) {
  const snapshot = JSON.stringify({ ...parseSnapshot(getSnapshot()), [id]: schedule })
  try {
    localStorage.setItem(storageKey, snapshot)
    memorySnapshot = null
  } catch {
    memorySnapshot = snapshot
  }
  listeners.forEach((listen) => listen())
}

