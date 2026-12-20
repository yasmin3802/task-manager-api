# Task Manager API

A RESTful API built with Node.js and Express for managing projects and their tasks. It supports task workflows, validation, filtering, searching, sorting, pagination, statistics, API-key protection for deletion operations, and persistent JSON-file storage.

## Features

- Create, view, update, and delete projects.
- Create, view, update, and delete tasks.
- Organize tasks under projects.
- Manage task statuses: `open`, `in_progress`, and `done`.
- Set task priorities: `low`, `medium`, and `high`.
- Add and normalize task tags.
- Track overdue tasks automatically.
- Filter tasks by status, priority, tag, and overdue status.
- Search tasks by text.
- Sort and paginate task results.
- View project task counts and overall statistics.
- Protect deletion operations using an API key.
- Persist project and task data in a JSON file.
- Handle errors with consistent responses and request IDs.

## Technologies

- Node.js
- Express 5
- JavaScript (ES Modules)
- JSON file storage
- REST API
- Bash and cURL for integration testing

## Project Structure

```text
task-manager-api/
├── src/
│   ├── lib/
│   │   └── tasks.js
│   ├── middleware/
│   │   ├── errorHandler.js
│   │   ├── logger.js
│   │   ├── notFound.js
│   │   ├── requestId.js
│   │   ├── requireKey.js
│   │   └── validate.js
│   ├── routes/
│   │   ├── projects.js
│   │   ├── projectTasks.js
│   │   ├── stats.js
│   │   └── tasks.js
│   ├── validators/
│   │   ├── project.js
│   │   └── task.js
│   ├── app.js
│   ├── db.js
│   ├── errors.js
│   └── server.js
├── .env.example
├── .gitignore
├── check.sh
├── package.json
├── package-lock.json
└── README.md
```

## Requirements

- Node.js 20.6 or later (for the built-in `--env-file` option).
- npm
- Git Bash or another Bash environment for running the integration checks.

## Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd task-manager-api
```

Replace `YOUR_GITHUB_REPOSITORY_URL` with your repository URL.

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a local `.env` file in the project root.

You can use `.env.example` as a template.

```env
PORT=3000
API_KEY=replace_with_your_own_secret_key
DATA_FILE=data/db.json
```

Use your own strong, private API key. Do not commit the `.env` file to GitHub.

### 4. Start the development server

```bash
npm run dev
```

The API will run at:

```text
http://localhost:3000
```

## API Endpoints

Base URL:

```text
http://localhost:3000
```

### Health

| Method | Endpoint  | Description                 |
| ------ | --------- | --------------------------- |
| GET    | `/health` | Check API health and uptime |

### Projects

| Method | Endpoint               | Description                       |
| ------ | ---------------------- | --------------------------------- |
| GET    | `/projects`            | Get all projects                  |
| POST   | `/projects`            | Create a project                  |
| GET    | `/projects/:projectId` | Get a project and its task counts |
| PATCH  | `/projects/:projectId` | Update a project name             |
| DELETE | `/projects/:projectId` | Delete a project                  |

Example: Create a project

```http
POST /projects
Content-Type: application/json
```

```json
{
  "name": "Website Development"
}
```

Example response:

```json
{
  "id": 1,
  "name": "Website Development",
  "createdAt": "2026-12-20T10:00:00.000Z"
}
```

Project names must contain between 2 and 50 characters. Duplicate names are rejected, ignoring capitalization.

### Tasks

| Method | Endpoint         | Description                     |
| ------ | ---------------- | ------------------------------- |
| GET    | `/tasks`         | Get tasks with optional filters |
| GET    | `/tasks/:taskId` | Get one task                    |
| PATCH  | `/tasks/:taskId` | Update a task                   |
| DELETE | `/tasks/:taskId` | Delete a task                   |

### Project-specific tasks

| Method | Endpoint                     | Description                      |
| ------ | ---------------------------- | -------------------------------- |
| GET    | `/projects/:projectId/tasks` | Get tasks belonging to a project |
| POST   | `/projects/:projectId/tasks` | Create a task in a project       |

Example: Create a task

```http
POST /projects/1/tasks
Content-Type: application/json
```

```json
{
  "title": "Build the login page",
  "priority": "high",
  "dueDate": "2026-12-30",
  "tags": ["frontend", "development"]
}
```

New tasks receive these defaults:

- Status: `open`
- Priority: `medium` when not supplied
- Due date: `null` when not supplied
- Tags: an empty list when not supplied

Example: Update a task

```http
PATCH /tasks/1
Content-Type: application/json
```

```json
{
  "status": "in_progress",
  "priority": "high"
}
```

### Task validation rules

| Field    | Accepted values                            |
| -------- | ------------------------------------------ |
| title    | 3–100 characters                           |
| status   | `open`, `in_progress`, `done`              |
| priority | `low`, `medium`, `high`                    |
| dueDate  | Real date in `YYYY-MM-DD` format or `null` |
| tags     | Up to 5 tags, each 1–20 characters         |

Task status changes follow the workflow rules implemented by the API. Invalid transitions return a conflict response.

## Filtering, Searching and Sorting

The `GET /tasks` endpoint supports query parameters.

| Parameter | Description        | Example         |
| --------- | ------------------ | --------------- |
| status    | Filter by status   | `status=open`   |
| priority  | Filter by priority | `priority=high` |
| tag       | Filter by tag      | `tag=frontend`  |
| overdue   | Show overdue tasks | `overdue=true`  |
| q         | Search task text   | `q=website`     |
| sort      | Sort results       | `sort=priority` |
| page      | Select page        | `page=1`        |
| limit     | Results per page   | `limit=10`      |

Sorting supports:

- `createdAt`
- `dueDate`
- `priority`

Add a minus sign (`-`) for descending order.

Examples:

```text
GET /tasks?status=open
GET /tasks?priority=high
GET /tasks?overdue=true
GET /tasks?q=website
GET /tasks?sort=-priority
GET /tasks?page=1&limit=10
GET /tasks?status=open&priority=high&sort=createdAt
```

The maximum allowed page size is 50.

The same task-list query options are available for project-specific task lists.

## Statistics

| Method | Endpoint | Description                             |
| ------ | -------- | --------------------------------------- |
| GET    | `/stats` | Get overall project and task statistics |

The statistics response includes:

- Total number of projects.
- Total number of tasks.
- Task counts by status.
- Task counts by priority.
- Number of overdue tasks.
- Task completion rate.

The completion rate is returned as a decimal between `0` and `1`.

## Authentication

An API key is required for deletion operations.

Send the key through the `x-api-key` request header.

```http
x-api-key: your_secret_api_key
```

Example using cURL:

```bash
curl -X DELETE http://localhost:3000/tasks/1 \
  -H "x-api-key: your_secret_api_key"
```

Project deletion:

```bash
curl -X DELETE "http://localhost:3000/projects/1?force=true" \
  -H "x-api-key: your_secret_api_key"
```

A project containing tasks cannot be deleted unless `force=true` is supplied. Forced deletion also removes its associated tasks.

Requests without a valid API key receive a `401 Unauthorized` response.

## Error Handling

The API uses standard HTTP status codes.

| Status | Meaning                                                               |
| ------ | --------------------------------------------------------------------- |
| 200    | Request successful                                                    |
| 201    | Resource created                                                      |
| 204    | Resource deleted successfully                                         |
| 400    | Invalid request or validation error                                   |
| 401    | Missing or incorrect API key                                          |
| 404    | Resource or route not found                                           |
| 409    | Conflict, such as duplicate project names or invalid task transitions |
| 500    | Internal server error                                                 |

Responses to errors include a request ID to help identify and investigate requests.

## Data Persistence

Project and task information is stored in a JSON file.

The default configuration is:

```env
DATA_FILE=data/db.json
```

The database directory and data file are generated locally when needed. They are excluded from Git using `.gitignore`.

Data is saved to disk and remains available after the server restarts.

## Testing

The project includes a Bash integration-testing script:

```bash
bash check.sh
```

The initial test run checks the API features and expects a fresh database.

For a clean initial test:

1. Stop the server.
2. Remove the local database file if it exists.
3. Start the server again.
4. Run `bash check.sh` in a separate terminal.

After the initial test completes successfully, restart the server without deleting the database and run:

```bash
bash check.sh restart
```

This second check verifies that saved projects and ID counters survive a server restart.

### Verified test results

The project passed the following checks:

- Initial integration tests: 47 passed, 0 failed.
- Restart persistence tests: 2 passed, 0 failed.
- Total: **49 passed, 0 failed.**

## Security Notes

- Keep `.env` private.
- Never publish real API keys.
- Use a strong API key instead of example credentials.
- The `.gitignore` file excludes environment secrets, dependencies, and local database files.

## License

This project is currently provided without a specified open-source license. Add a license before granting others explicit reuse permissions.
