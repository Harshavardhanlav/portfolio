import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import process from "node:process";
import { Readable } from "node:stream";
import test from "node:test";
import handler from "../api/contact.js";

const validBody = {
  name: "Test User",
  email: "visitor@example.com",
  subject: "Portfolio Contact",
  message: "Hello!",
};

let clientId = 0;

async function invoke(requestBody, stream) {
  const previousApiKey = process.env.RESEND_API_KEY;
  const previousRecipient = process.env.CONTACT_TO_EMAIL;
  delete process.env.RESEND_API_KEY;
  delete process.env.CONTACT_TO_EMAIL;

  const request = stream || {};
  Object.assign(request, {
    method: "POST",
    headers: {},
    body: requestBody,
    socket: { remoteAddress: `192.0.2.${++clientId}` },
  });

  const response = {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      return payload;
    },
  };

  try {
    await handler(request, response);
    return response;
  } finally {
    if (previousApiKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previousApiKey;
    if (previousRecipient === undefined) delete process.env.CONTACT_TO_EMAIL;
    else process.env.CONTACT_TO_EMAIL = previousRecipient;
  }
}

test("accepts a parsed Vercel JSON body through request validation", async () => {
  const response = await invoke(validBody);

  assert.equal(response.statusCode, 503);
  assert.equal(response.payload.error, "Contact email is temporarily unavailable.");
});

test("parses a JSON string body", async () => {
  const response = await invoke(JSON.stringify(validBody));

  assert.equal(response.statusCode, 503);
  assert.equal(response.payload.error, "Contact email is temporarily unavailable.");
});

test("reads a JSON stream when Vercel leaves request.body undefined", async () => {
  const response = await invoke(undefined, Readable.from([JSON.stringify(validBody)]));

  assert.equal(response.statusCode, 503);
  assert.equal(response.payload.error, "Contact email is temporarily unavailable.");
});

test("rejects malformed JSON and oversized streams", async () => {
  const malformed = await invoke("{invalid json");
  const oversized = await invoke(
    undefined,
    Readable.from([Buffer.alloc(12 * 1024 + 1)]),
  );

  assert.equal(malformed.statusCode, 400);
  assert.equal(malformed.payload.error, "Invalid request body.");
  assert.equal(oversized.statusCode, 413);
  assert.equal(oversized.payload.error, "Request is too large.");
});
