import { useEffect } from "react"
import { useMemo, useState } from "react"
import { Outlet, useNavigate } from "react-router"

import type { BookingConfirmation } from "@/generated/types.gen"
import { BookingFlowContext } from "@/pages/booking-flow-context"

export function BookingFlowLayout() {
  const [guestName, setGuestName] = useState("")
  const [guestEmail, setGuestEmail] = useState("")
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null)
  const context = useMemo(
    () => ({
      guestName,
      setGuestName,
      guestEmail,
      setGuestEmail,
      confirmation,
      setConfirmation,
    }),
    [confirmation, guestEmail, guestName],
  )

  return (
    <BookingFlowContext.Provider value={context}>
      <Outlet />
    </BookingFlowContext.Provider>
  )
}

export function BookingRouteFallback() {
  const navigate = useNavigate()

  useEffect(() => {
    navigate("/booking", { replace: true })
  }, [navigate])

  return null
}
