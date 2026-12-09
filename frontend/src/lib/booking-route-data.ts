import { useCallback, useEffect, useState } from "react"

import type {
  BookingWindow,
  MeetingTypeAvailability,
  PublicMeetingType,
} from "@/generated/types.gen"
import { getBookingWindow, getMeetingTypeAvailability, listPublicMeetingTypes } from "@/lib/api"

type RequestOutcome<T> = { kind: "ready"; data: T } | { kind: "error"; code?: string }
type AsyncResourceState<T> = { kind: "idle" | "loading" } | RequestOutcome<T>

type RequestSnapshot<T> = {
  key: string | null
  state: AsyncResourceState<T>
}

function useAsyncResource<T>(key: string | null, load: () => Promise<RequestOutcome<T>>) {
  const [attempt, setAttempt] = useState(0)
  const requestKey = key === null ? null : `${key}:${attempt}`
  const [snapshot, setSnapshot] = useState<RequestSnapshot<T>>({
    key: null,
    state: { kind: "idle" },
  })

  useEffect(() => {
    if (requestKey === null) {
      return
    }

    let active = true
    void load()
      .then((state) => {
        if (active) {
          setSnapshot({ key: requestKey, state })
        }
      })
      .catch(() => {
        if (active) {
          setSnapshot({ key: requestKey, state: { kind: "error" } })
        }
      })

    return () => {
      active = false
    }
  }, [load, requestKey])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  const state: AsyncResourceState<T> =
    requestKey === null
      ? { kind: "idle" }
      : snapshot.key === requestKey
        ? snapshot.state
        : { kind: "loading" }

  return { state, retry }
}

export type PublicMeetingTypesState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; meetingTypes: PublicMeetingType[] }

export function usePublicMeetingTypes(enabled = true) {
  const load = useCallback(async (): Promise<RequestOutcome<PublicMeetingType[]>> => {
    const { data, response } = await listPublicMeetingTypes()
    return response?.ok && data !== undefined ? { kind: "ready", data } : { kind: "error" }
  }, [])
  const resource = useAsyncResource(enabled ? "public-meeting-types" : null, load)
  const state: PublicMeetingTypesState =
    resource.state.kind === "ready"
      ? { kind: "ready", meetingTypes: resource.state.data }
      : resource.state.kind === "error"
        ? { kind: "error" }
        : resource.state

  return { state, retry: resource.retry }
}

export type BookingWindowState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; bookingWindow: BookingWindow }

export function useBookingWindow(enabled: boolean) {
  const load = useCallback(async (): Promise<RequestOutcome<BookingWindow>> => {
    const { data, response } = await getBookingWindow()
    return response?.ok && data !== undefined ? { kind: "ready", data } : { kind: "error" }
  }, [])
  const resource = useAsyncResource(enabled ? "booking-window" : null, load)
  const state: BookingWindowState =
    resource.state.kind === "ready"
      ? { kind: "ready", bookingWindow: resource.state.data }
      : resource.state.kind === "error"
        ? { kind: "error" }
        : resource.state

  return { state, retry: resource.retry }
}

export type AvailabilityState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; code?: string }
  | { kind: "ready"; availability: MeetingTypeAvailability }

export function useMeetingTypeAvailability(meetingTypeId: number | null, date: string | null) {
  const load = useCallback(async (): Promise<RequestOutcome<MeetingTypeAvailability>> => {
    if (meetingTypeId === null || date === null) {
      return { kind: "error" }
    }
    const { data, error } = await getMeetingTypeAvailability({
      path: { id: meetingTypeId },
      query: { date },
    })
    return data !== undefined ? { kind: "ready", data } : { kind: "error", code: error?.code }
  }, [date, meetingTypeId])
  const resource = useAsyncResource(
    meetingTypeId === null || date === null ? null : `${meetingTypeId}:${date}`,
    load,
  )
  const state: AvailabilityState =
    resource.state.kind === "ready"
      ? { kind: "ready", availability: resource.state.data }
      : resource.state

  return { state, retry: resource.retry }
}
