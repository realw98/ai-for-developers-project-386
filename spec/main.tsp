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

@route("/health")
@summary("Health check")
@get
op health(): HealthResponse;

// Define your models, operations, and other TypeSpec constructs here