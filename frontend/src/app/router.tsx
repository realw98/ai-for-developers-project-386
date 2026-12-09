import { BrowserRouter, Routes, Route } from "react-router"

import { BookingCatalogPage } from "@/pages/booking-catalog-page"
import { BookingConfirmationPage } from "@/pages/booking-confirmation-page"
import { BookingFlowLayout, BookingRouteFallback } from "@/pages/booking-flow-layout"
import { BookingFormPage } from "@/pages/booking-form-page"
import { HomePage } from "@/pages/home-page"
import { BookingSchedulePage } from "@/pages/booking-schedule-page"
import { OwnerBookingsPage } from "@/pages/owner-bookings-page"
import { OwnerMeetingTypesPage } from "@/pages/owner-meeting-types-page"
import { NotFoundPage } from "@/pages/not-found-page"

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/booking" element={<BookingFlowLayout />}>
        <Route index element={<BookingCatalogPage />} />
        <Route path=":meetingTypeId/schedule" element={<BookingSchedulePage />} />
        <Route path=":meetingTypeId/form" element={<BookingFormPage />} />
        <Route path="confirmation" element={<BookingConfirmationPage />} />
        <Route path="*" element={<BookingRouteFallback />} />
      </Route>
      <Route path="/owner/meeting-types" element={<OwnerMeetingTypesPage />} />
      <Route path="/owner/bookings" element={<OwnerBookingsPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
