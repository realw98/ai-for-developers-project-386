import { createContext, useContext, type Dispatch, type SetStateAction } from "react"

import type { BookingConfirmation } from "@/generated/types.gen"

export type BookingFlowContextValue = {
  guestName: string
  setGuestName: Dispatch<SetStateAction<string>>
  guestEmail: string
  setGuestEmail: Dispatch<SetStateAction<string>>
  confirmation: BookingConfirmation | null
  setConfirmation: Dispatch<SetStateAction<BookingConfirmation | null>>
}

export const BookingFlowContext = createContext<BookingFlowContextValue | null>(null)

export function useBookingFlow(): BookingFlowContextValue {
  const context = useContext(BookingFlowContext)
  if (context === null) {
    throw new Error("Booking route pages must be rendered inside BookingFlowLayout.")
  }
  return context
}
