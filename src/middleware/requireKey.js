import { HttpError } from "../errors.js";

export function requireKey(req, res, next) {
  const key = process.env.API_KEY;

  // If API_KEY is not set at all, nobody gets in (never "open by accident")
  if (!key || req.get("x-api-key") !== key) {
    throw new HttpError(401, "Unauthorized");
  }
  next();
}
