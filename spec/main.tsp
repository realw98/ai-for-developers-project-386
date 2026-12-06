import "@typespec/http";
import "@typespec/openapi3";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{title: "Calendar App API"})
namespace CalendarBooking;

// Define your models, operations, and other TypeSpec constructs here