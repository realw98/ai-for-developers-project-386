import { useLocation } from "react-router"

export function BookingTestCurrentLocation() {
  const location = useLocation()

  return (
    <output aria-label="Current URL">
      {location.pathname}
      {location.search}
    </output>
  )
}
