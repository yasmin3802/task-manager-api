import { Router } from "express";
import { db, save } from "../db.js";
import { HttpError } from "../errors.js";
import { requireKey } from "../middleware/requireKey.js";
import { validate, validateQuery } from "../middleware/validate.js";
import { checkTask, checkTaskQuery } from "../validators/task.js";
import {
  canMove,
  listTasks,
  normalizeTags,
  withOverdue,
} from "../lib/tasks.js";

const router = Router();

router.param("taskId", (req, res, next, id) => {
  req.task = db.tasks.find((task) => task.id === Number(id));
  if (!req.task) throw new HttpError(404, "Task not found");
  next();
});

router.get("/", validateQuery(checkTaskQuery), (req, res) => {
  res.json(listTasks(db.tasks, req.query));
});

router.get("/:taskId", (req, res) => {
  res.json(withOverdue(req.task));
});

router.patch(
  "/:taskId",
  validate((body) => checkTask(body, { partial: true })),
  async (req, res) => {
    const task = req.task;
    const { title, priority, dueDate, tags, status } = req.body;

    // 1. Check the one thing that can still fail BEFORE changing anything
    const changingStatus = status !== undefined && status !== task.status;
    if (changingStatus && !canMove(task.status, status)) {
      throw new HttpError(
        409,
        `Cannot move a task from ${task.status} to ${status}`,
      );
    }

    // 2. Now apply the changes
    if (changingStatus) {
      task.status = status;
      task.completedAt = status === "done" ? new Date().toISOString() : null;
    }
    if (title !== undefined) task.title = title.trim();
    if (priority !== undefined) task.priority = priority;
    if (dueDate !== undefined) task.dueDate = dueDate;
    if (tags !== undefined) task.tags = normalizeTags(tags);

    task.updatedAt = new Date().toISOString();
    await save();

    res.json(withOverdue(task));
  },
);

router.delete("/:taskId", requireKey, async (req, res) => {
  db.tasks = db.tasks.filter((task) => task.id !== req.task.id);
  await save();
  res.status(204).end();
});

export default router;
