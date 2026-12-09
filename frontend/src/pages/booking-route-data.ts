import { useCallback, useEffect, useState } from "react"

import type {
  BookingWindow,
  MeetingTypeAvailability,
  PublicMeetingType,
} from "@/generated/types.gen"
import { getBookingWindow, getMeetingTypeAvailability, listPublicMeetingTypes } from "@/lib/api"

type LoadState = "loading" | "error"

export type PublicMeetingTypesState =
  | { kind: "idle" }
  | { kind: LoadState }
  | { kind: "ready"; meetingTypes: PublicMeetingType[] }

export type BookingWindowState =
  | { kind: "idle" }
  | { kind: LoadState }
  | { kind: "ready"; bookingWindow: BookingWindow }

export type AvailabilityState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; code?: string }
  | { kind: "ready"; availability: MeetingTypeAvailability }

type RequestState<T> = {
  key: string
  state: T
}

export function usePublicMeetingTypes(enabled = true) {
  const [attempt, setAttempt] = useState(0)
  const requestKey = `${enabled}:${attempt}`
  const [result, setResult] = useState<RequestState<PublicMeetingTypesState>>({
    key: "",
    state: { kind: "idle" },
  })

  useEffect(() => {
    if (!enabled) {
      return
    }

    let active = true
    void listPublicMeetingTypes()
      .then(({ data, response }) => {
        if (!active) {
          return
        }
        const state: PublicMeetingTypesState =
          response?.ok && data !== undefined
            ? { kind: "ready", meetingTypes: data }
            : { kind: "error" }
        setResult({ key: requestKey, state })
      })
      .catch(() => {
        if (active) {
          setResult({ key: requestKey, state: { kind: "error" } })
        }
      })

    return () => {
      active = false
    }
  }, [enabled, requestKey])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  const state: PublicMeetingTypesState = !enabled
    ? { kind: "idle" }
    : result.key === requestKey
      ? result.state
      : { kind: "loading" }

  return { state, retry }
}

export function useBookingWindow(enabled: boolean) {
  const [attempt, setAttempt] = useState(0)
  const requestKey = `${enabled}:${attempt}`
  const [result, setResult] = useState<RequestState<BookingWindowState>>({
    key: "",
    state: { kind: "idle" },
  })

  useEffect(() => {
    if (!enabled) {
      return
    }

    let active = true
    void getBookingWindow()
      .then(({ data, response }) => {
        if (!active) {
          return
        }
        const state: BookingWindowState =
          response?.ok && data !== undefined
            ? { kind: "ready", bookingWindow: data }
            : { kind: "error" }
        setResult({ key: requestKey, state })
      })
      .catch(() => {
        if (active) {
          setResult({ key: requestKey, state: { kind: "error" } })
        }
      })

    return () => {
      active = false
    }
  }, [enabled, requestKey])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  const state: BookingWindowState = !enabled
    ? { kind: "idle" }
    : result.key === requestKey
      ? result.state
      : { kind: "loading" }

  return { state, retry }
}

export function useMeetingTypeAvailability(meetingTypeId: number | null, date: string | null) {
  const [attempt, setAttempt] = useState(0)
  const requestKey = `${meetingTypeId ?? ""}:${date ?? ""}:${attempt}`
  const [result, setResult] = useState<RequestState<AvailabilityState>>({
    key: "",
    state: { kind: "idle" },
  })

  useEffect(() => {
    if (meetingTypeId === null || date === null) {
      return
    }

    let active = true
    void getMeetingTypeAvailability({
      path: { id: meetingTypeId },
      query: { date },
    })
      .then(({ data, error }) => {
        if (!active) {
          return
        }
        const state: AvailabilityState =
          data !== undefined
            ? { kind: "ready", availability: data }
            : { kind: "error", code: error?.code }
        setResult({ key: requestKey, state })
      })
      .catch(() => {
        if (active) {
          setResult({ key: requestKey, state: { kind: "error" } })
        }
      })

    return () => {
      active = false
    }
  }, [date, meetingTypeId, requestKey])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  const state: AvailabilityState =
    meetingTypeId === null || date === null
      ? { kind: "idle" }
      : result.key === requestKey
        ? result.state
        : { kind: "loading" }

  return { state, retry }
}
