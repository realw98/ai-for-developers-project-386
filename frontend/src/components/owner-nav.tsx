import { Link } from "react-router"

import { cn } from "cn"

const SECTIONS = [
  { path: "/owner/meeting-types", label: "Типы встреч" },
  { path: "/owner/bookings", label: "Предстоящие встречи" },
] as const

export function OwnerNav({ active }: { active: (typeof SECTIONS)[number]["path"] }) {
  return (
    <nav aria-label="Разделы администрирования" className="mt-6 flex flex-wrap gap-5">
      {SECTIONS.map((section) => (
        <Link
          key={section.path}
          to={section.path}
          aria-current={section.path === active ? "page" : undefined}
          className={cn(
            "text-sm font-medium transition-colors",
            section.path === active
              ? "text-[#20251f] underline decoration-[#8a8f85] underline-offset-8"
              : "text-[#666a62] hover:text-[#30352e]",
          )}
        >
          {section.label}
        </Link>
      ))}
    </nav>
  )
}
