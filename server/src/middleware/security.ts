/**
 * SkillBridge AI — Security Hardening Middleware
 *
 * - Correlation / Request IDs (X-Request-Id)
 * - NoSQL operator injection sanitization ($ and . keys)
 * - File magic-byte validation for PDF & DOCX uploads
 */

import crypto from "node:crypto";
import path from "node:path";
import type { Request, Response, NextFunction } from "express";
import { AppError } from "./errorHandler";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

/**
 * Attach a correlation ID to every request and response header.
 */
export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const incoming = req.header("x-request-id");
  const id =
    incoming && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming)
      ? incoming
      : crypto.randomUUID();
  req.requestId = id;
  res.setHeader("X-Request-Id", id);
  next();
}

/**
 * Recursively strip MongoDB operator keys (starting with "$" or containing ".")
 * from objects in-place to mitigate NoSQL injection.
 */
export function stripDangerousKeys(obj: unknown, depth = 0): void {
  if (!obj || typeof obj !== "object" || depth > 10) return;

  if (Array.isArray(obj)) {
    for (const item of obj) {
      stripDangerousKeys(item, depth + 1);
    }
    return;
  }

  const record = obj as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key.startsWith("$") || key.includes(".")) {
      delete record[key];
    } else {
      stripDangerousKeys(record[key], depth + 1);
    }
  }
}

export function sanitizeNoSqlInput(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (req.body && typeof req.body === "object") {
    stripDangerousKeys(req.body);
  }
  if (req.query && typeof req.query === "object") {
    stripDangerousKeys(req.query);
  }
  next();
}

/**
 * Validate uploaded resume buffer magic bytes against expected extension.
 * PDF files must start with "%PDF-".
 * DOCX files are ZIP archives starting with PK\x03\x04 (0x50 0x4B 0x03 0x04).
 */
export function hasValidFileSignature(buffer: Buffer, originalName: string): boolean {
  if (!buffer || buffer.length < 5) return false;
  const ext = path.extname(originalName).toLowerCase();

  if (ext === ".pdf") {
    return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }

  if (ext === ".docx") {
    return (
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    );
  }

  return false;
}

/**
 * Express middleware verifying multer-uploaded file magic bytes.
 */
export function verifyUploadedFileSignature(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const file = req.file;
  if (!file) {
    return next();
  }
  if (!hasValidFileSignature(file.buffer, file.originalname)) {
    return next(
      new AppError(
        "Uploaded file content does not match a valid PDF or DOCX signature.",
        400
      )
    );
  }
  next();
}
