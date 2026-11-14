import { Buffer } from "node:buffer";
import { resolve } from "node:path";
import process from "node:process";
import dotenv from "dotenv";
import { Resend } from "resend";

let localEnvFileLoaded = false;
if (process.env.NODE_ENV === "development") {
  const result = dotenv.config({
    path: resolve(process.cwd(), ".env.local"),
    override: true,
  });
  if (result.error && result.error.code !== "ENOENT") throw result.error;
  localEnvFileLoaded = !result.error;
}

const MAX_BODY_BYTES = 12 * 1024;
const INVALID_BODY = Symbol("invalid_body");
const BODY_TOO_LARGE = Symbol("body_too_large");
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const RATE_LIMIT_MAX_CLIENTS = 1000;
const rateLimit = new Map();
let hasLoggedEmailConfiguration = false;

function sendJson(response, status, payload) {
  return response.status(status).json(payload);
}

function logEmailConfigurationAvailability() {
  if (hasLoggedEmailConfiguration) return;

  console.info("[api/contact] Email configuration availability", {
    RESEND_API_KEY: Boolean(process.env.RESEND_API_KEY),
    CONTACT_TO_EMAIL: Boolean(process.env.CONTACT_TO_EMAIL),
    NODE_ENV_DEVELOPMENT: process.env.NODE_ENV === "development",
    LOCAL_ENV_FILE_LOADED: localEnvFileLoaded,
  });
  hasLoggedEmailConfiguration = true;
}

function safeDiagnostic(value) {
  if (typeof value !== "string") return undefined;

  return value
    .replace(/[\r\n]+/g, " ")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .replace(/\bre_[A-Za-z0-9_-]+\b/g, "[redacted-key]")
    .slice(0, 500);
}

function getProviderDiagnostic(error) {
  return {
    category: "resend_rejected",
    name: safeDiagnostic(error?.name),
    statusCode: Number.isInteger(error?.statusCode) ? error.statusCode : undefined,
    code: safeDiagnostic(error?.code),
    message: safeDiagnostic(error?.message),
  };
}

function getClientKey(request) {
  const forwardedFor = request.headers["x-forwarded-for"];
  const address = typeof forwardedFor === "string"
    ? forwardedFor.split(",")[0].trim()
    : request.socket?.remoteAddress;

  return address || "unknown";
}

function isRateLimited(clientKey) {
  const now = Date.now();
  for (const [key, entry] of rateLimit) {
    if (entry.resetAt <= now) rateLimit.delete(key);
  }

  const entry = rateLimit.get(clientKey);
  if (entry) {
    if (entry.count >= RATE_LIMIT_MAX_REQUESTS) return true;
    entry.count += 1;
    return false;
  }

  if (rateLimit.size >= RATE_LIMIT_MAX_CLIENTS) return true;
  rateLimit.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  return false;
}

function parseJsonText(rawBody) {
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) return BODY_TOO_LARGE;
  try {
    return JSON.parse(rawBody);
  } catch {
    return INVALID_BODY;
  }
}

function isReadableBody(value) {
  return value && (
    typeof value[Symbol.asyncIterator] === "function"
    || typeof value.getReader === "function"
  );
}

async function readBodyStream(stream) {
  const chunks = [];
  let totalBytes = 0;

  const appendChunk = (chunk) => {
    let bytes;
    if (typeof chunk === "string") {
      bytes = Buffer.from(chunk, "utf8");
    } else if (Buffer.isBuffer(chunk)) {
      bytes = chunk;
    } else if (ArrayBuffer.isView(chunk)) {
      bytes = Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength);
    } else if (chunk instanceof ArrayBuffer) {
      bytes = Buffer.from(chunk);
    } else {
      throw new TypeError("Unsupported request body stream chunk.");
    }

    totalBytes += bytes.byteLength;
    if (totalBytes > MAX_BODY_BYTES) return false;
    chunks.push(bytes);
    return true;
  };

  if (typeof stream[Symbol.asyncIterator] === "function") {
    for await (const chunk of stream) {
      if (!appendChunk(chunk)) return BODY_TOO_LARGE;
    }
  } else if (typeof stream.getReader === "function") {
    const reader = stream.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!appendChunk(value)) {
          await reader.cancel();
          return BODY_TOO_LARGE;
        }
      }
    } finally {
      reader.releaseLock();
    }
  } else {
    return INVALID_BODY;
  }

  return Buffer.concat(chunks, totalBytes).toString("utf8");
}

async function parseBody(request) {
  let rawBody;
  try {
    rawBody = request.body;
  } catch {
    return INVALID_BODY;
  }

  if (typeof rawBody === "string") return parseJsonText(rawBody);
  if (Buffer.isBuffer(rawBody)) return parseJsonText(rawBody.toString("utf8"));
  if (ArrayBuffer.isView(rawBody)) {
    return parseJsonText(Buffer.from(rawBody.buffer, rawBody.byteOffset, rawBody.byteLength).toString("utf8"));
  }
  if (rawBody instanceof ArrayBuffer) return parseJsonText(Buffer.from(rawBody).toString("utf8"));

  if (isReadableBody(rawBody)) {
    const bodyText = await readBodyStream(rawBody);
    return bodyText === BODY_TOO_LARGE
      ? BODY_TOO_LARGE
      : bodyText === INVALID_BODY
        ? INVALID_BODY
        : parseJsonText(bodyText);
  }

  if (rawBody && typeof rawBody === "object" && !Array.isArray(rawBody)) {
    let serialized;
    try {
      serialized = JSON.stringify(rawBody);
    } catch {
      return INVALID_BODY;
    }
    if (Buffer.byteLength(serialized, "utf8") > MAX_BODY_BYTES) return BODY_TOO_LARGE;
    return rawBody;
  }

  if (rawBody !== undefined) return INVALID_BODY;
  if (request.readableEnded || request.destroyed) return INVALID_BODY;

  const bodyText = await readBodyStream(request);
  return bodyText === BODY_TOO_LARGE
    ? BODY_TOO_LARGE
    : bodyText === INVALID_BODY
      ? INVALID_BODY
      : parseJsonText(bodyText);
}

function validateBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;

  const { name, email, subject, message, website } = body;
  if ([name, email, subject, message].some((value) => typeof value !== "string")) {
    return null;
  }
  if (website !== undefined && typeof website !== "string") return null;
  if (website?.trim()) return { spam: true };

  const fields = {
    name: name.trim(),
    email: email.trim(),
    subject: subject.trim(),
    message: message.trim(),
  };

  if (Object.values(fields).some((value) => value.length === 0)) return null;
  if (fields.name.length > 100 || fields.email.length > 254) return null;
  if (fields.subject.length > 200 || fields.message.length > 5000) return null;
  if (/\r|\n/.test(fields.subject)) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) return null;

  return { fields };
}

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  logEmailConfigurationAvailability();

  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return sendJson(response, 405, { ok: false, error: "Method not allowed." });
  }

  if (Number(request.headers["content-length"]) > MAX_BODY_BYTES) {
    return sendJson(response, 413, { ok: false, error: "Request is too large." });
  }

  let body;
  try {
    body = await parseBody(request);
  } catch (error) {
    console.error("[api/contact] Unable to read request body", {
      message: safeDiagnostic(error?.message),
    });
    return sendJson(response, 400, { ok: false, error: "Unable to read request body." });
  }
  if (body === BODY_TOO_LARGE) {
    return sendJson(response, 413, { ok: false, error: "Request is too large." });
  }
  if (body === INVALID_BODY) {
    return sendJson(response, 400, { ok: false, error: "Invalid request body." });
  }

  const validation = validateBody(body);
  if (!validation) {
    return sendJson(response, 400, { ok: false, error: "Please provide a valid name, email, subject, and message." });
  }
  if (validation.spam) {
    return sendJson(response, 400, { ok: false, error: "Unable to send your message." });
  }

  if (isRateLimited(getClientKey(request))) {
    response.setHeader("Retry-After", String(RATE_LIMIT_WINDOW_MS / 1000));
    return sendJson(response, 429, { ok: false, error: "Too many messages. Please try again later." });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.CONTACT_TO_EMAIL;
  const fromEmail = process.env.CONTACT_FROM_EMAIL || "Portfolio Contact <onboarding@resend.dev>";
  if (!apiKey || !toEmail) {
    console.error("[api/contact] Email configuration missing", {
      RESEND_API_KEY: Boolean(apiKey),
      CONTACT_TO_EMAIL: Boolean(toEmail),
    });
    return sendJson(response, 503, { ok: false, error: "Contact email is temporarily unavailable." });
  }

  try {
    const resend = new Resend(apiKey);
    const { name, email, subject, message } = validation.fields;
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [toEmail],
      replyTo: email,
      subject: `New portfolio contact: ${subject}`,
      text: [
        "New portfolio contact message",
        "",
        `Name: ${name}`,
        `Email: ${email}`,
        `Subject: ${subject}`,
        "",
        "Message:",
        message,
      ].join("\n"),
    });

    if (error) {
      const providerStatus = Number.isInteger(error.statusCode)
        && error.statusCode >= 400
        && error.statusCode <= 599
        ? error.statusCode
        : 502;
      const safeMessage = safeDiagnostic(error.message)
        || "Email provider did not accept the message.";
      console.error("[api/contact] Resend rejected email", getProviderDiagnostic(error));
      return sendJson(response, providerStatus, {
        ok: false,
        code: "EMAIL_PROVIDER_REJECTED",
        error: safeMessage,
        statusCode: providerStatus,
      });
    }
    if (!data?.id) {
      console.error("[api/contact] Resend returned no email id", { category: "resend_missing_id" });
      return sendJson(response, 502, {
        ok: false,
        code: "EMAIL_PROVIDER_REJECTED",
        error: "Email provider did not accept the message. Please try again later.",
      });
    }

    return sendJson(response, 200, { ok: true, message: "Message accepted for delivery." });
  } catch (error) {
    console.error("[api/contact] Email request threw", getProviderDiagnostic(error));
    return sendJson(response, 500, { ok: false, error: "Unable to send your message right now." });
  }
}