const STATUSES = ["open", "in_progress", "done"];
const PRIORITIES = ["low", "medium", "high"];

// "2026-02-30" looks like a date but is not one, so we check by converting back
export function isRealDate(value) {
  if (typeof value !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(value + "T00:00:00Z");
  if (Number.isNaN(date.getTime())) return false;

  return date.toISOString().slice(0, 10) === value;
}

export function checkTask(body, { partial = false } = {}) {
  const problems = [];

  // title
  if (body.title === undefined) {
    if (!partial)
      problems.push({ field: "title", message: "title is required" });
  } else if (
    typeof body.title !== "string" ||
    body.title.trim().length < 3 ||
    body.title.trim().length > 100
  ) {
    problems.push({
      field: "title",
      message: "title must be 3 to 100 characters",
    });
  }

  // priority
  if (body.priority !== undefined && !PRIORITIES.includes(body.priority)) {
    problems.push({
      field: "priority",
      message: "priority must be low, medium or high",
    });
  }

  // dueDate (a real date, or null to clear it)
  if (
    body.dueDate !== undefined &&
    body.dueDate !== null &&
    !isRealDate(body.dueDate)
  ) {
    problems.push({
      field: "dueDate",
      message: "dueDate must be a real date like 2026-12-31",
    });
  }

  // tags
  if (body.tags !== undefined) {
    const valid =
      Array.isArray(body.tags) &&
      body.tags.length <= 5 &&
      body.tags.every(
        (tag) =>
          typeof tag === "string" &&
          tag.trim().length >= 1 &&
          tag.trim().length <= 20,
      );
    if (!valid) {
      problems.push({
        field: "tags",
        message:
          "tags must be a list of up to 5 words, each 1 to 20 characters",
      });
    }
  }

  // status (only used on PATCH)
  if (partial && body.status !== undefined && !STATUSES.includes(body.status)) {
    problems.push({
      field: "status",
      message: "status must be open, in_progress or done",
    });
  }

  // PATCH with nothing useful in it
  if (partial) {
    const fields = ["title", "priority", "dueDate", "tags", "status"];
    const sentSomething = fields.some((field) => body[field] !== undefined);
    if (!sentSomething) {
      problems.push({
        field: "body",
        message: "send at least one field to change",
      });
    }
  }

  return problems;
}

const SORT_FIELDS = ["createdAt", "dueDate", "priority"];

// Query values arrive as text. Repeating a parameter makes an array, which we reject.
export function checkTaskQuery(query) {
  const problems = [];
  const isText = (value) => typeof value === "string";

  if (query.status !== undefined && !STATUSES.includes(query.status)) {
    problems.push({
      field: "status",
      message: "status must be open, in_progress or done",
    });
  }
  if (query.priority !== undefined && !PRIORITIES.includes(query.priority)) {
    problems.push({
      field: "priority",
      message: "priority must be low, medium or high",
    });
  }
  if (
    query.tag !== undefined &&
    (!isText(query.tag) || query.tag.trim() === "")
  ) {
    problems.push({ field: "tag", message: "tag must be a single tag" });
  }
  if (query.overdue !== undefined && query.overdue !== "true") {
    problems.push({ field: "overdue", message: "overdue must be true" });
  }
  if (query.q !== undefined && !isText(query.q)) {
    problems.push({ field: "q", message: "q must be text" });
  }
  if (query.sort !== undefined) {
    const field = isText(query.sort) ? query.sort.replace(/^-/, "") : "";
    if (!SORT_FIELDS.includes(field)) {
      problems.push({
        field: "sort",
        message:
          "sort must be createdAt, dueDate or priority, optionally starting with -",
      });
    }
  }
  if (query.page !== undefined) {
    if (
      !isText(query.page) ||
      !/^\d+$/.test(query.page) ||
      Number(query.page) < 1
    ) {
      problems.push({
        field: "page",
        message: "page must be a whole number of 1 or more",
      });
    }
  }
  if (query.limit !== undefined) {
    const n = Number(query.limit);
    if (!isText(query.limit) || !/^\d+$/.test(query.limit) || n < 1 || n > 50) {
      problems.push({
        field: "limit",
        message: "limit must be a whole number from 1 to 50",
      });
    }
  }

  return problems;
}
