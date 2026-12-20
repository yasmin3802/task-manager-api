import { Router } from "express";
import { db, save } from "../db.js";
import { HttpError } from "../errors.js";
import { requireKey } from "../middleware/requireKey.js";
import { validate } from "../middleware/validate.js";
import { checkProject } from "../validators/project.js";
import projectTasksRouter from "./projectTasks.js";

const router = Router();

router.param("projectId", (req, res, next, id) => {
  req.project = db.projects.find((p) => p.id === Number(id));
  if (!req.project) throw new HttpError(404, "Project not found");
  next();
});

function taskCounts(projectId) {
  const counts = { open: 0, in_progress: 0, done: 0 };
  for (const task of db.tasks) {
    if (task.projectId === projectId) counts[task.status]++;
  }
  return counts;
}

router.get("/", (req, res) => {
  res.json(db.projects);
});

router.post("/", validate(checkProject), async (req, res) => {
  const name = req.body.name.trim();

  const exists = db.projects.some(
    (p) => p.name.toLowerCase() === name.toLowerCase(),
  );
  if (exists)
    throw new HttpError(409, "A project with this name already exists");

  const project = {
    id: db.nextProjectId++,
    name,
    createdAt: new Date().toISOString(),
  };
  db.projects.push(project);
  await save();

  res.status(201).location(`/projects/${project.id}`).json(project);
});

router.get("/:projectId", (req, res) => {
  res.json({ ...req.project, taskCounts: taskCounts(req.project.id) });
});

router.patch(
  "/:projectId",
  validate((body) => checkProject(body, { partial: true })),
  async (req, res) => {
    const name = req.body.name.trim();

    const clash = db.projects.some(
      (p) =>
        p.id !== req.project.id && p.name.toLowerCase() === name.toLowerCase(),
    );
    if (clash)
      throw new HttpError(409, "A project with this name already exists");

    req.project.name = name;
    await save();

    res.json(req.project);
  },
);

router.delete("/:projectId", requireKey, async (req, res) => {
  const count = db.tasks.filter((t) => t.projectId === req.project.id).length;

  if (count > 0 && req.query.force !== "true") {
    throw new HttpError(
      409,
      `Project still has ${count} ${count === 1 ? "task" : "tasks"}. Add ?force=true to delete them too`,
    );
  }

  db.tasks = db.tasks.filter((t) => t.projectId !== req.project.id);
  db.projects = db.projects.filter((p) => p.id !== req.project.id);
  await save();

  res.status(204).end();
});

router.use("/:projectId/tasks", projectTasksRouter);

export default router;
