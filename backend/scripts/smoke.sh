#!/usr/bin/env bash
# Run while the server is up: bash scripts/smoke.sh
API=${API:-http://localhost:4000}
call() { curl -s -w "  [%{http_code}]\n" -H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN" "$@"; }
EMAIL="test$RANDOM@example.com"
BODY="{\"name\":\"Test\",\"email\":\"$EMAIL\",\"password\":\"password123\"}"
TOKEN=$(curl -s -H 'Content-Type: application/json' -d "$BODY" $API/auth/register | sed 's/.*"token":"\([^"]*\)".*/\1/')
call -d "$BODY" $API/auth/register
call -X PUT -d '{"goal":"strength","level":"beginner","equipment":"none","default_minutes":30}' $API/profile
call "$API/exercises?muscle=chest"
S="{\"id\":\"$(cat /proc/sys/kernel/random/uuid 2>/dev/null || uuidgen)\",\"started_at\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",\"total_minutes\":25,\"sets\":[{\"exercise_id\":1,\"set_no\":1,\"reps\":12}]}"
call -d "$S" $API/sessions
call -d "$S" $API/sessions
call $API/sessions
call $API/stats/me
call $API/leaderboard/week
call -d '{"name":"Quick","exercise_ids":[1,9]}' $API/routines
call -d '{"minutes":30}' $API/workouts/generate
call -d '{"day_of_week":1,"start_time":"06:00","end_time":"08:00"}' $API/availability
echo "Availability"
call $API/availability/best
TOKEN= call $API/sessions
