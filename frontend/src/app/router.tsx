import { BrowserRouter, Routes, Route } from "react-router"

import { HomePage } from "@/pages/home-page"
import { BookingPage } from "@/pages/booking-page"
import { OwnerMeetingTypesPage } from "@/pages/owner-meeting-types-page"
import { NotFoundPage } from "@/pages/not-found-page"

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      {/* Keep the flow mounted while its URL identifies the current step. */}
      <Route path="/booking" element={<BookingPage />}>
        <Route index element={null} />
        <Route path=":meetingTypeId/schedule" element={null} />
        <Route path=":meetingTypeId/form" element={null} />
        <Route path="confirmation" element={null} />
        <Route path="*" element={null} />
      </Route>
      <Route path="/owner/meeting-types" element={<OwnerMeetingTypesPage />} />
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
