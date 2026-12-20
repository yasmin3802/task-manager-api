// Which status can follow which (the solid arrows in the diagram)
const ALLOWED_MOVES = {
  open: ["in_progress"],
  in_progress: ["open", "done"],
  done: ["open"],
};

const PRIORITY_RANK = { low: 1, medium: 2, high: 3 };

export function canMove(from, to) {
  return ALLOWED_MOVES[from].includes(to);
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

// Adds "overdue" to a COPY of the task. It is never stored.
export function withOverdue(task) {
  const overdue =
    task.dueDate !== null && task.dueDate < today() && task.status !== "done";
  return { ...task, overdue };
}

// ["Design", "UI", "design"] -> ["design", "ui"]
export function normalizeTags(tags) {
  return [...new Set(tags.map((tag) => tag.trim().toLowerCase()))];
}

// Returns a compare function for Array.sort
function compareBy(field, direction) {
  return (a, b) => {
    let result;

    if (field === "priority") {
      result = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    } else if (field === "dueDate") {
      // tasks without a due date always go last, in either direction
      if (a.dueDate === null && b.dueDate === null) result = 0;
      else if (a.dueDate === null) return 1;
      else if (b.dueDate === null) return -1;
      else result = a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0;
    } else {
      result =
        a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
    }

    // ties keep id order
    return result * direction || a.id - b.id;
  };
}

// The query has already been validated, so every value here is safe to use
export function listTasks(tasks, query) {
  // .map builds a NEW array, so sorting below never changes the stored tasks
  let list = tasks.map(withOverdue);

  if (query.status) list = list.filter((t) => t.status === query.status);
  if (query.priority) list = list.filter((t) => t.priority === query.priority);
  if (query.tag) {
    const tag = query.tag.trim().toLowerCase();
    list = list.filter((t) => t.tags.includes(tag));
  }
  if (query.overdue === "true") list = list.filter((t) => t.overdue);
  if (query.q) {
    const needle = query.q.toLowerCase();
    list = list.filter((t) => t.title.toLowerCase().includes(needle));
  }

  if (query.sort) {
    const descending = query.sort.startsWith("-");
    const field = descending ? query.sort.slice(1) : query.sort;
    list.sort(compareBy(field, descending ? -1 : 1));
  }

  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);
  const total = list.length;

  return {
    data: list.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
