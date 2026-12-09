import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { MeetingDurationMinutes } from "@/generated/types.gen"
import { createMeetingType } from "@/lib/api"

const DURATION_MINUTES: MeetingDurationMinutes[] = [
  15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 210, 225, 240,
]

const DURATION_ITEMS = DURATION_MINUTES.map((minutes) => ({
  value: minutes,
  label: `${minutes} минут`,
}))

const DUPLICATE_NAME_MESSAGE = "Активный тип встречи с таким названием уже существует."
const SUBMIT_FAILURE_MESSAGE = "Не удалось создать тип встречи. Попробуйте ещё раз."

type FieldErrors = {
  name?: string
  description?: string
  durationMinutes?: string
}

type MeetingTypeFormProps = {
  onCreated: () => void
  onClose: () => void
}

export function MeetingTypeForm({ onCreated, onClose }: MeetingTypeFormProps) {
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [durationMinutes, setDurationMinutes] = useState<MeetingDurationMinutes>(30)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {}

    if (name.trim().length < 1) {
      errors.name = "Введите название (1–120 символов)."
    } else if (name.trim().length > 120) {
      errors.name = "Название не должно превышать 120 символов."
    }

    if (description.trim().length < 1) {
      errors.description = "Введите описание (1–2000 символов)."
    } else if (description.trim().length > 2000) {
      errors.description = "Описание не должно превышать 2000 символов."
    }

    return errors
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const errors = validate()
    setFieldErrors(errors)
    setSubmitError(null)
    if (Object.keys(errors).length > 0) {
      return
    }

    setSubmitting(true)
    const { data, error } = await createMeetingType({
      body: {
        name: name.trim(),
        description: description.trim(),
        durationMinutes,
      },
    })
    setSubmitting(false)

    if (data) {
      onCreated()
      return
    }

    if (!error) {
      setSubmitError(SUBMIT_FAILURE_MESSAGE)
      return
    }

    if (error.code === "DUPLICATE_MEETING_TYPE_NAME") {
      setFieldErrors({ name: DUPLICATE_NAME_MESSAGE })
      return
    }

    const serverFieldErrors: FieldErrors = {}
    for (const fieldError of error.fieldErrors ?? []) {
      serverFieldErrors[fieldError.field as keyof FieldErrors] = fieldError.message
    }

    if (Object.keys(serverFieldErrors).length > 0) {
      setFieldErrors(serverFieldErrors)
      return
    }

    setSubmitError(error.message)
  }

  return (
    <form
      aria-label="Новый тип встречи"
      className="mt-8 rounded-2xl border border-[#d6d8d1] bg-white p-6 sm:p-8"
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
    >
      <h2 className="text-xl font-semibold tracking-[-0.02em]">Новый тип встречи</h2>

      <div className="mt-6 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="meeting-type-name">Название</Label>
          <Input
            id="meeting-type-name"
            name="name"
            placeholder="Например, Знакомственный звонок"
            value={name}
            aria-invalid={fieldErrors.name !== undefined}
            aria-describedby={
              fieldErrors.name !== undefined ? "meeting-type-name-error" : undefined
            }
            onChange={(event) => setName(event.target.value)}
          />
          {fieldErrors.name !== undefined ? (
            <p id="meeting-type-name-error" className="text-sm text-destructive">
              {fieldErrors.name}
            </p>
          ) : (
            <p className="text-sm text-[#8a8f85]">1–120 символов</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="meeting-type-description">Описание</Label>
          <Textarea
            id="meeting-type-description"
            name="description"
            placeholder="О чём будет встреча и как к ней подготовиться"
            value={description}
            aria-invalid={fieldErrors.description !== undefined}
            aria-describedby={
              fieldErrors.description !== undefined ? "meeting-type-description-error" : undefined
            }
            onChange={(event) => setDescription(event.target.value)}
          />
          {fieldErrors.description !== undefined ? (
            <p id="meeting-type-description-error" className="text-sm text-destructive">
              {fieldErrors.description}
            </p>
          ) : (
            <p className="text-sm text-[#8a8f85]">1–2000 символов</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="meeting-type-duration">Длительность</Label>
          <Select
            items={DURATION_ITEMS}
            value={durationMinutes}
            onValueChange={(value) => setDurationMinutes(value as MeetingDurationMinutes)}
          >
            <SelectTrigger
              id="meeting-type-duration"
              className="w-44"
              aria-describedby={
                fieldErrors.durationMinutes !== undefined
                  ? "meeting-type-duration-error"
                  : undefined
              }
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DURATION_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fieldErrors.durationMinutes !== undefined && (
            <p id="meeting-type-duration-error" className="text-sm text-destructive">
              {fieldErrors.durationMinutes}
            </p>
          )}
        </div>
      </div>

      {submitError !== null && (
        <p role="alert" className="mt-5 text-sm text-destructive">
          {submitError}
        </p>
      )}

      <div className="mt-7 flex items-center gap-3">
        <Button type="submit" disabled={submitting}>
          {submitting ? "Создаём…" : "Создать"}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Отмена
        </Button>
      </div>
    </form>
  )
}
