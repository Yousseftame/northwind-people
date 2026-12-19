import { extendZodWithOpenApi, OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import * as schemas from "@ems/contracts";
extendZodWithOpenApi(z);
const registry = new OpenAPIRegistry();
function json(schema: z.ZodType) {
  return { "application/json": { schema } };
}
function response(description: string, schema: z.ZodType) {
  return { description, content: json(schema) };
}
// Clone schemas before attaching API-only metadata to the shared contracts.
const error = registry.register("ApiError", schemas.apiErrorResponseSchema.clone());
const internal = response("Unexpected error", error);
const invalid = response("Invalid parameters", error);
const missing = response("Employee not found", error);
const employee = response("Employee", schemas.employeeResponseSchema);
const query = schemas.listEmployeesQuerySchema;
const defaults = query.parse({});
// Query parameters travel as strings even though validation returns numbers.
const listParameters = query.extend({
  page: query.shape.page
    .clone()
    .openapi({ default: String(defaults.page), description: `1 to ${schemas.PAGINATION.maxPage}` }),
  limit: query.shape.limit
    .clone()
    .openapi({ default: String(defaults.limit), description: `1 to ${schemas.PAGINATION.maxLimit}` }),
  search: query.shape.search.clone().openapi({
    description: "Match every word in the name or the whole phrase in the email, ignoring case.",
  }),
});
const params = schemas.idParamsSchema;
const writeErrors = {
  400: response("Invalid JSON or validation error", error),
  409: response("Email already taken", error),
  413: response("Body exceeds 100 kB", error),
  415: response("Expected application/json", error),
  500: internal,
};
registry.registerComponent("securitySchemes", "session", {
  type: "apiKey",
  in: "cookie",
  name: "ems_session",
  description: "HttpOnly session cookie, named __Host-ems_session in production.",
});
const security = [{ session: [] }];
const unauthenticated = response("Please sign in", error);
const forbidden = response("Insufficient permission or cross-site request blocked", error);
const currentUser = response("Signed-in user", schemas.authUserResponseSchema);
registry.registerPath({
  method: "post",
  path: "/auth/login",
  tags: ["Auth"],
  request: { body: { required: true, content: json(schemas.loginSchema) } },
  responses: {
    200: { ...currentUser, headers: { "Set-Cookie": { schema: { type: "string" } } } },
    400: writeErrors[400],
    401: response("Invalid email or password", error),
    403: forbidden,
    413: writeErrors[413],
    415: writeErrors[415],
    429: response("Too many login attempts", error),
    500: internal,
  },
});
registry.registerPath({
  method: "post",
  path: "/auth/logout",
  tags: ["Auth"],
  responses: {
    204: { description: "Session revoked and cookie cleared" },
    403: forbidden,
    415: writeErrors[415],
    500: internal,
  },
});
registry.registerPath({
  method: "get",
  path: "/auth/me",
  tags: ["Auth"],
  security,
  responses: { 200: currentUser, 401: unauthenticated, 500: internal },
});
registry.registerPath({
  method: "get",
  path: "/health",
  tags: ["Health"],
  responses: {
    200: response("Healthy", schemas.healthResponseSchema),
    503: response("Database unavailable", error),
    500: internal,
  },
});
registry.registerPath({
  method: "get",
  tags: ["Departments"],
  security,
  path: "/departments",
  responses: {
    401: unauthenticated,
    200: response("Departments by name", schemas.departmentListResponseSchema),
    500: internal,
  },
});
registry.registerPath({
  method: "get",
  tags: ["Employees"],
  security,
  path: "/employees",
  request: { query: listParameters },
  responses: {
    401: unauthenticated,
    200: response("Employee page", schemas.employeeListResponseSchema),
    400: invalid,
    500: internal,
  },
});
registry.registerPath({
  method: "get",
  tags: ["Employees"],
  security,
  path: "/employees/stats",
  responses: {
    401: unauthenticated,
    200: response("Employee statistics", schemas.employeeStatsResponseSchema),
    500: internal,
  },
});
registry.registerPath({
  method: "get",
  tags: ["Employees"],
  security,
  path: "/employees/{id}",
  request: { params },
  responses: { 401: unauthenticated, 200: employee, 400: invalid, 404: missing, 500: internal },
});
registry.registerPath({
  method: "post",
  tags: ["Employees"],
  security,
  path: "/employees",
  request: { body: { required: true, content: json(schemas.createEmployeeSchema) } },
  responses: {
    401: unauthenticated,
    403: forbidden,
    201: { ...employee, headers: { Location: { schema: { type: "string" } } } },
    ...writeErrors,
  },
});
registry.registerPath({
  method: "patch",
  tags: ["Employees"],
  security,
  path: "/employees/{id}",
  request: {
    params,
    body: {
      required: true,
      content: json(schemas.updateEmployeeSchema.clone().openapi({ minProperties: 1 })),
    },
  },
  responses: { 401: unauthenticated, 403: forbidden, 200: employee, 404: missing, ...writeErrors },
});
registry.registerPath({
  method: "delete",
  tags: ["Employees"],
  security,
  path: "/employees/{id}",
  request: { params },
  responses: {
    401: unauthenticated,
    403: forbidden,
    204: { description: "Deleted" },
    400: invalid,
    404: missing,
    500: internal,
  },
});
export const openapi = new OpenApiGeneratorV31(registry.definitions).generateDocument({
  openapi: "3.1.0",
  info: { title: "Employee Management", version: "1.0.0" },
  servers: [{ url: "/api/v1" }],
});
