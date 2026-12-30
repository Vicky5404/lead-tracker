import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

type ErrorBody = {
  error: {
    message: string;
    fields?: Record<string, string>;
  };
};

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function notFoundHandler(req: Request): never {
  throw new HttpError(404, `Route not found: ${req.method} ${req.path}`);
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response<ErrorBody>,
  _next: NextFunction,
): void {
  if (error instanceof z.ZodError) {
    res.status(400).json({ error: toValidationError(error) });
    return;
  }

  if (error instanceof HttpError || isExposedClientError(error)) {
    res.status(error.status).json({ error: { message: error.message } });
    return;
  }

  console.error(error);
  res.status(500).json({ error: { message: 'Something went wrong. Please try again.' } });
}

function toValidationError(error: z.ZodError): ErrorBody['error'] {
  let message = 'Invalid input';
  const fields: Record<string, string> = {};

  for (const issue of error.issues) {
    if (issue.path.length === 0) {
      message = issue.message;
      continue;
    }
    fields[issue.path.join('.')] ??= issue.message;
  }

  return { message, fields };
}

function isExposedClientError(error: unknown): error is Error & { status: number } {
  return (
    error instanceof Error &&
    'expose' in error &&
    error.expose === true &&
    'status' in error &&
    typeof error.status === 'number' &&
    error.status >= 400 &&
    error.status < 500
  );
}
