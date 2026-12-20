import { HttpError } from "../errors.js";

export function validate(check) {
  return (req, res, next) => {
    const problems = check(req.body ?? {});

    if (problems.length > 0) {
      throw new HttpError(400, "Validation failed", problems);
    }

    next();
  };
}

export function validateQuery(check) {
  return (req, res, next) => {
    const problems = check(req.query);

    if (problems.length > 0) {
      throw new HttpError(400, "Validation failed", problems);
    }

    next();
  };
}
