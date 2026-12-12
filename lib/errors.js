// Errors that the API turns into JSON answers with the right HTTP status code.

/** Any error with an HTTP status: 401 not signed in, 403 not allowed, 404 not found, 429 too many tries... */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** 422: the input is not valid. fields = { fieldName: ["message", ...] } */
export class ValidationError extends HttpError {
  constructor(fields, message) {
    const first = Object.values(fields)[0];
    super(422, message || (Array.isArray(first) ? first[0] : "Please correct the highlighted fields."));
    this.fields = fields;
  }
}

/** 409: a business rule of the order workflow refused the action. */
export class WorkflowError extends HttpError {
  constructor(message) {
    super(409, message);
  }
}
