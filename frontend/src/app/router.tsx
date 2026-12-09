import { BrowserRouter, Routes, Route } from "react-router"

import { HomePage } from "@/pages/home-page"
import { BookingPage } from "@/pages/booking-page"
import { OwnerMeetingTypesPage } from "@/pages/owner-meeting-types-page"
import { NotFoundPage } from "@/pages/not-found-page"

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/booking" element={<BookingPage />} />
        <Route path="/owner/meeting-types" element={<OwnerMeetingTypesPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
