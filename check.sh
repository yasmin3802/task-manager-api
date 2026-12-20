#!/usr/bin/env bash
# Task Manager API: automatic check of the whole assignment.
#
# BEFORE YOU RUN IT (Git Bash):
#   1. Stop the server (Ctrl+C), delete data/db.json, start it again: npm run dev
#   2. In a second terminal, in the project folder:   bash check.sh
#   3. When it asks, restart the server and run:      bash check.sh restart

B=${BASE:-localhost:3000}
H='Content-Type: application/json'

# Read the API key from .env so it always matches the server
KEY=$(grep '^API_KEY=' .env 2>/dev/null | cut -d= -f2- | tr -d '\r')
KEY=${KEY:-s3cret}
AUTH="x-api-key: $KEY"

pass=0
fail=0
failed=()

# --- helpers ---------------------------------------------------------------
ok()  { echo "  PASS  $1"; pass=$((pass + 1)); }
bad() { echo "  FAIL  $1"; echo "        $2"; fail=$((fail + 1)); failed+=("$1"); }

# check "label" STATUS "text the body must contain" curl-arguments...
check() {
  local label=$1 want=$2 text=$3
  shift 3
  local out code body
  out=$(curl -s -w $'\n%{http_code}' "$@") || { bad "$label" "could not reach the server"; return; }
  code=${out##*$'\n'}
  body=${out%$'\n'*}
  if [[ "$code" == "$want" && "$body" == *"$text"* ]]; then
    ok "$label"
  else
    bad "$label" "wanted $want containing [$text] but got $code: ${body:0:220}"
  fi
}

# refute "label" "text the body must NOT contain" curl-arguments...
refute() {
  local label=$1 text=$2
  shift 2
  local body
  body=$(curl -s "$@")
  if [[ "$body" == *"$text"* ]]; then
    bad "$label" "the response should not contain [$text]: ${body:0:200}"
  else
    ok "$label"
  fi
}

# ids "label" "1,3,2" url   (the task ids, in order, from a list response)
ids() {
  local label=$1 want=$2 url=$3 got
  got=$(curl -s "$url" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).data.map(t=>t.id).join(","))}catch{console.log("not-a-list")}})')
  if [[ "$got" == "$want" ]]; then ok "$label"; else bad "$label" "wanted ids [$want] but got [$got]"; fi
}

# header "label" "header-name" url
header() {
  if curl -si "$3" | grep -qi "^$2:"; then ok "$1"; else bad "$1" "header $2 is missing"; fi
}

section() { echo; echo "== $1"; }

summary() {
  echo
  echo "$pass passed, $fail failed"
  if (( fail > 0 )); then
    echo "Failed checks:"
    printf '  - %s\n' "${failed[@]}"
    exit 1
  fi
}
# --- end helpers -------------------------------------------------------------

start=$(curl -s "$B/projects") || { echo "Cannot reach $B. Start the server first: npm run dev"; exit 1; }

# ---------- second run, after you restarted the server ----------
if [[ "$1" == "restart" ]]; then
  section "[M10] After the restart"
  check "projects survived the restart" 200 '"name":"Mobile app"' "$B/projects"
  check "id counter survived (next project gets id 5)" 201 '"id":5' -X POST "$B/projects" -H "$H" -d '{"name":"After restart"}'
  summary
  exit 0
fi

if [[ "$start" != "[]" ]]; then
  echo "The server already has data. Stop it, delete data/db.json, start it again, then re-run."
  exit 1
fi

section "[M1-3] Base: health, request id, errors"
check  "health answers"                       200 '"status":"ok"'                  "$B/health"
header "X-Request-Id header is sent"          x-request-id                         "$B/health"
check  "unknown path gives 404"               404 '"error":"Not found"'            "$B/nope"
check  "broken JSON gives 400"                400 'Invalid JSON in request body'   -X POST "$B/projects" -H "$H" -d '{oops'
check  "crash gives 500 with a requestId"     500 '"requestId"'                    "$B/boom"
refute "crash does not leak the real message" 'test crash'                         "$B/boom"

section "[M4-5] Projects and validation"
check "create project"                        201 '"name":"Website"'               -X POST "$B/projects" -H "$H" -d '{"name":"Website"}'
check "Location header is set"                201 'Location: /projects/'           -i -X POST "$B/projects" -H "$H" -d '{"name":"Header test"}'
check "duplicate name (other case) is 409"    409 'already exists'                 -X POST "$B/projects" -H "$H" -d '{"name":"website"}'
check "name too short is 400"                 400 'name must be 2 to 50 characters' -X POST "$B/projects" -H "$H" -d '{"name":"x"}'
check "no body at all is 400"                 400 'name is required'               -X POST "$B/projects"
check "missing project is 404"                404 'Project not found'              "$B/projects/99"
check "rename project"                        200 '"name":"Website v2"'            -X PATCH "$B/projects/2" -H "$H" -d '{"name":"Website v2"}'
check "PATCH with nothing is 400"             400 'send at least one field to change' -X PATCH "$B/projects/2" -H "$H" -d '{}'
# clean up the two helper projects so the numbers below stay simple
curl -s -X DELETE "$B/projects/2" -H "$AUTH" > /dev/null

section "[M6-7] Tasks and workflow"
check "task 1: tags cleaned"                  201 '"tags":["design","ui"]'         -X POST "$B/projects/1/tasks" -H "$H" -d '{"title":"Design the home page","priority":"high","dueDate":"2025-06-01","tags":["Design","UI","design"]}'
check "task 1 is overdue while open"          200 '"overdue":true'                 "$B/tasks/1"
check "task 2: defaults fill in"              201 '"priority":"medium"'            -X POST "$B/projects/1/tasks" -H "$H" -d '{"title":"Write the about page"}'
check "task 3: future date is not overdue"    201 '"overdue":false'                -X POST "$B/projects/1/tasks" -H "$H" -d '{"title":"Fix the contact form","priority":"low","dueDate":"2099-01-01","tags":["bug"]}'
check "three mistakes reported together"      400 '"field":"dueDate"'              -X POST "$B/projects/1/tasks" -H "$H" -d '{"title":"Hi","priority":"urgent","dueDate":"2026-02-30"}'
check "task in a missing project is 404"     404 'Project not found'              -X POST "$B/projects/9/tasks" -H "$H" -d '{"title":"Lost task"}'
check "open to done is 409"                   409 'Cannot move a task from open to done' -X PATCH "$B/tasks/1" -H "$H" -d '{"status":"done"}'
check "start (open to in_progress)"           200 '"status":"in_progress"'         -X PATCH "$B/tasks/1" -H "$H" -d '{"status":"in_progress"}'
check "finish (in_progress to done)"          200 '"status":"done"'                -X PATCH "$B/tasks/1" -H "$H" -d '{"status":"done"}'
check "done tasks are never overdue"          200 '"overdue":false'                "$B/tasks/1"
check "PATCH with nothing is 400"             400 'send at least one field to change' -X PATCH "$B/tasks/1" -H "$H" -d '{}'
check "missing task is 404"                   404 'Task not found'                 "$B/tasks/99"
check "pause (in_progress to open)"           200 '"status":"in_progress"'         -X PATCH "$B/tasks/2" -H "$H" -d '{"status":"in_progress"}'
check "back to open"                          200 '"status":"open"'                -X PATCH "$B/tasks/2" -H "$H" -d '{"status":"open"}'

section "[M8] Filter, search, sort, page"
ids   "sort=-priority puts high first"        "1,2,3" "$B/tasks?sort=-priority"
check "limit and page info"                   200 '"totalPages":2'                 "$B/tasks?sort=-priority&limit=2"
check "q search ignores case"                 200 '"total":1'                      "$B/tasks?q=PAGE&status=open"
ids   "sort=dueDate puts no-date last"        "1,3,2" "$B/tasks?sort=dueDate"
ids   "sort=-dueDate still puts no-date last" "3,1,2" "$B/tasks?sort=-dueDate"
ids   "same filters inside one project"       "3"     "$B/projects/1/tasks?tag=bug"
check "overdue=true finds nothing"            200 '"total":0'                      "$B/tasks?overdue=true"
check "bad query is 400"                      400 'limit must be a whole number from 1 to 50' "$B/tasks?limit=500&sort=name"

section "[M9] Counts, stats, protected deletes"
check "project shows task counts"             200 '"taskCounts":{"open":2,"in_progress":0,"done":1}' "$B/projects/1"
check "stats completion rate"                 200 '"completionRate":0.33'          "$B/stats"
check "delete without a key is 401"           401 'Unauthorized'                   -X DELETE "$B/tasks/2"
check "delete with a wrong key is 401"        401 'Unauthorized'                   -X DELETE "$B/tasks/2" -H "x-api-key: wrong"
check "project with tasks is 409"             409 'Project still has 3 tasks'      -X DELETE "$B/projects/1" -H "$AUTH"
curl -s -X POST "$B/projects" -H "$H" -d '{"name":"Temp"}' > /dev/null
curl -s -X POST "$B/projects/3/tasks" -H "$H" -d '{"title":"Throwaway task"}' > /dev/null
check "delete a task with the key is 204"     204 ''                               -X DELETE "$B/tasks/4" -H "$AUTH"
check "deleted task is gone"                  404 'Task not found'                 "$B/tasks/4"
check "empty project deletes without force"   204 ''                               -X DELETE "$B/projects/3" -H "$AUTH"
check "force delete removes project"          204 ''                               -X DELETE "$B/projects/1?force=true" -H "$AUTH"
check "its tasks are gone too"                404 'Task not found'                 "$B/tasks/1"

section "[M10] Saving to disk"
check "create a project to keep"              201 '"name":"Mobile app"'            -X POST "$B/projects" -H "$H" -d '{"name":"Mobile app"}'

summary
echo
echo "NEXT: stop the server (Ctrl+C), start it again (npm run dev), then run:  bash check.sh restart"