// Request fields that are safe to log. Never log credentials (interactiveNonce) or player identity
// (displayName, username, profileId, visitorId).
const LOGGED_REQUEST_FIELDS = ["urlSlug", "assetId", "uniqueName", "sceneDropId", "webhookType"];

const pickRequestFields = (req: any) => {
  const fields: Record<string, any> = { requestId: req?.id };
  for (const key of LOGGED_REQUEST_FIELDS) {
    const value = req?.body?.[key] ?? req?.query?.[key];
    if (value !== undefined) fields[key] = value;
  }
  return fields;
};

// One compact description of the error: status and API message for SDK/Axios errors (never the
// response body, which can be a whole HTML page), message and top stack frames for code errors.
const describeError = (error: any) => {
  if (typeof error !== "object" || error === null) return { message: String(error) };
  const source = error.originalError ?? error;
  if (source.sdkMethod || source.status || source.response) {
    return {
      status: source.status ?? source.response?.status,
      message: source.message,
      sdkMethod: source.sdkMethod,
    };
  }
  return {
    message: error.message,
    stack:
      typeof error.stack === "string"
        ? error.stack
            .split("\n")
            .slice(1, 4)
            .map((line: string) => line.trim())
            .join(" | ")
        : undefined,
  };
};

export const errorHandler = ({
  error,
  functionName,
  message,
  reason,
  req,
  res,
}: {
  error: any;
  functionName: string;
  message: string;
  /** Set for expected outcomes (game rules, not allowed). Logged as one info line, not as an error. */
  reason?: string;
  req?: any;
  res?: any;
}) => {
  try {
    if (reason) console.info(JSON.stringify({ level: "info", event: "rejected", functionName, reason }));
    else if (process.env.NODE_ENV === "development") console.error("❌ Error:", error);
    else {
      console.error(
        JSON.stringify({
          errorContext: {
            message,
            functionName,
          },
          requestContext: pickRequestFields(req),
          error: describeError(error),
        }),
      );
    }

    if (res && !res.headersSent) return res.status(error.status || 500).send({ error, message, success: false });
    return { error };
  } catch (e) {
    console.error("❌ Error printing the logs", JSON.stringify(describeError(e)));
    if (res && !res.headersSent) return res.status(500).send({ error: e, message, success: false });
    return { error: e };
  }
};
