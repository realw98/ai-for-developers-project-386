import { useCallback, useEffect } from "react"
import { useNavigate } from "react-router"

import { toast } from "@/components/ui/toast"
import { usePublicMeetingTypes } from "@/pages/booking-route-data"
import { TYPE_REMOVED_MESSAGE } from "@/pages/booking-route-utils"

export function useBookingTypeRoute(meetingTypeId: number | null) {
  const navigate = useNavigate()
  const { state, retry } = usePublicMeetingTypes(meetingTypeId !== null)
  const meetingType =
    state.kind === "ready"
      ? state.meetingTypes.find((type) => type.id === meetingTypeId)
      : undefined
  const returnToCatalogWithRemovedType = useCallback(() => {
    toast.add({ title: TYPE_REMOVED_MESSAGE, type: "info" })
    navigate("/booking", { replace: true })
  }, [navigate])

  useEffect(() => {
    if (meetingTypeId === null) {
      navigate("/booking", {
        replace: true,
        state: { bookingNotice: TYPE_REMOVED_MESSAGE },
      })
      return
    }

    if (state.kind === "ready" && meetingType === undefined) {
      returnToCatalogWithRemovedType()
    }
  }, [meetingType, meetingTypeId, navigate, returnToCatalogWithRemovedType, state.kind])

  return { state, meetingType, retry, returnToCatalogWithRemovedType }
}
