import "@typespec/http";
import "@typespec/openapi3";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{
    title: "Calendar App API"
})
@server("/api", "Calendar API")
namespace CalendarAPI;

model HealthResponse {
  status: "ok";
}

enum MeetingTypeStatus {
  active: "active",
  removed: "removed",
}

union MeetingDurationMinutes {
  Fifteen: 15;
  Thirty: 30;
  FortyFive: 45;
  Sixty: 60;
  SeventyFive: 75;
  Ninety: 90;
  OneHundredFive: 105;
  OneHundredTwenty: 120;
  OneHundredThirtyFive: 135;
  OneHundredFifty: 150;
  OneHundredSixtyFive: 165;
  OneHundredEighty: 180;
  OneHundredNinetyFive: 195;
  TwoHundredTen: 210;
  TwoHundredTwentyFive: 225;
  TwoHundredForty: 240;
}

model PublicMeetingType {
  @minValue(1)
  id: int32;

  /** Leading and trailing whitespace is trimmed before validation. */
  @minLength(1)
  @maxLength(120)
  name: string;

  @minLength(1)
  @maxLength(2000)
  description: string;

  durationMinutes: MeetingDurationMinutes;
}

model OwnerMeetingType {
  @minValue(1)
  id: int32;

  /** Leading and trailing whitespace is trimmed before validation. */
  @minLength(1)
  @maxLength(120)
  name: string;

  @minLength(1)
  @maxLength(2000)
  description: string;

  durationMinutes: MeetingDurationMinutes;
  status: MeetingTypeStatus;
}

model CreateMeetingTypeRequest {
  /**
   * Input is trimmed before validation.
   * Active names are unique case-insensitively after trimming. Removed names may be reused.
   */
  @minLength(1)
  @maxLength(120)
  name: string;

  /** Input is trimmed before validation. */
  @minLength(1)
  @maxLength(2000)
  description: string;

  durationMinutes: MeetingDurationMinutes;
}

model FieldError {
  field: string;
  message: string;
}

@error
model MeetingTypeValidationError {
  code: "VALIDATION_ERROR";
  /** Human-readable Russian message. */
  message: string;
  fieldErrors?: FieldError[];
}

@error
model DuplicateMeetingTypeNameError {
  code: "DUPLICATE_MEETING_TYPE_NAME";
  /** Human-readable Russian message. */
  message: string;
}

@error
model MeetingTypeNotFoundError {
  code: "MEETING_TYPE_NOT_FOUND";
  /** Human-readable Russian message. */
  message: string;
}

@route("/health")
@summary("Health check")
@get
op health(): HealthResponse;

@route("/meeting-types")
@summary("List active meeting types alphabetically for guests")
@get
op listPublicMeetingTypes(): {
  @statusCode statusCode: 200;
  @body meetingTypes: PublicMeetingType[];
};

@route("/owner/meeting-types")
@summary("List all active and removed meeting types for the owner, newest first")
@get
op listOwnerMeetingTypes(): {
  @statusCode statusCode: 200;
  @body meetingTypes: OwnerMeetingType[];
};

@route("/owner/meeting-types")
@summary("Create a meeting type")
@post
op createMeetingType(@body request: CreateMeetingTypeRequest):
  | {
      @statusCode statusCode: 201;
      @body meetingType: OwnerMeetingType;
    }
  | {
      @statusCode statusCode: 400;
      @body error: MeetingTypeValidationError;
    }
  | {
      @statusCode statusCode: 409;
      @body error: DuplicateMeetingTypeNameError;
    };

/** Existing meetings remain valid, and repeating this request succeeds. */
@route("/owner/meeting-types/{id}")
@summary("Irreversibly remove a meeting type from the public catalog")
@delete
op removeMeetingType(@path @minValue(1) id: int32):
  | {
      @statusCode statusCode: 204;
    }
  | {
      @statusCode statusCode: 404;
      @body error: MeetingTypeNotFoundError;
    };
