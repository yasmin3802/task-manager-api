import { Router } from "express";
import { db } from "../db.js";
import { withOverdue } from "../lib/tasks.js";

const router = Router();

router.get("/", (req, res) => {
  const tasks = db.tasks.map(withOverdue);
  const byStatus = { open: 0, in_progress: 0, done: 0 };
  const byPriority = { low: 0, medium: 0, high: 0 };

  for (const task of tasks) {
    byStatus[task.status]++;
    byPriority[task.priority]++;
  }

  const total = tasks.length;

  res.json({
    projects: db.projects.length,
    tasks: total,
    byStatus,
    byPriority,
    overdue: tasks.filter((task) => task.overdue).length,
    completionRate:
      total === 0 ? 0 : Math.round((byStatus.done / total) * 100) / 100,
  });
});

export default router;
