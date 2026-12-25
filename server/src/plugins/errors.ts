import type { ErrorBody } from "@lantern/shared";
import { hasZodFastifySchemaValidationErrors, isResponseSerializationError } from "@fastify/type-provider-zod";
import type { FastifyPluginAsync, FastifyReply } from "fastify";
import fp from "fastify-plugin";

export const BODY_LIMIT = 64 * 1024;

export function fail(reply: FastifyReply, status: number, body: ErrorBody): FastifyReply {
  return reply.status(status).send(body);
}

/** The log keeps an address without its query, which holds what a person typed into the search. */
export function withoutQuery(url: string): string {
  return url.split("?", 1)[0] ?? url;
}

function describeValidation(error: { validation: readonly { instancePath: string; message?: string }[] }): string {
  const issue = error.validation[0];
  if (!issue) return "invalid request";
  const path = issue.instancePath.replace(/^\//, "").replaceAll("/", ".");
  return `${path || "request"}: ${issue.message ?? "invalid"}`;
}

export const errorsPlugin: FastifyPluginAsync = fp(
  async (app) => {
    app.setErrorHandler((error: Error & { statusCode?: number; code?: string }, request, reply) => {
      if (hasZodFastifySchemaValidationErrors(error)) {
        return fail(reply, 400, { code: "invalid_request", message: describeValidation(error) });
      }
      if (isResponseSerializationError(error)) {
        request.log.error(
          { err: { name: error.name, code: error.code }, method: request.method, path: withoutQuery(request.url) },
          "a reply failed its response schema",
        );
        return fail(reply, 500, { code: "internal", message: "Lantern hit an error; see its log" });
      }
      const status = error.statusCode ?? 500;
      if (status >= 500) {
        request.log.error({ err: error, method: request.method, path: withoutQuery(request.url) }, "unhandled error");
        return fail(reply, 500, { code: "internal", message: "Lantern hit an error; see its log" });
      }
      const message =
        error.code === "FST_ERR_CTP_INVALID_JSON_BODY" || error.name === "SyntaxError"
          ? "the body is not valid JSON"
          : error.code === "FST_ERR_CTP_BODY_TOO_LARGE"
            ? `the body is larger than ${BODY_LIMIT} bytes`
            : error.code === "FST_ERR_CTP_INVALID_MEDIA_TYPE"
              ? "send the body as application/json"
              : "the request is not valid";
      return fail(reply, status, { code: "invalid_request", message });
    });
  },
  { name: "lantern-errors" },
);
