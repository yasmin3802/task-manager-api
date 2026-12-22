import express from "express";
import { requestId } from "./middleware/requestId.js";
import { logger } from "./middleware/logger.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";
import projectsRouter from "./routes/projects.js";
import tasksRouter from "./routes/tasks.js";
import statsRouter from "./routes/stats.js";

const app = express();

app.disable("x-powered-by");

app.use(requestId);
app.use(logger);
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ status: "ok", uptime: Math.round(process.uptime()) });
});

app.use("/projects", projectsRouter);
app.use("/tasks", tasksRouter);
app.use("/stats", statsRouter);

// Development-only error testing route
if (process.env.NODE_ENV !== "production") {
  app.get("/boom", () => {
    throw new Error("test crash");
  });
}

app.use(notFound);
app.use(errorHandler);

export default app;
