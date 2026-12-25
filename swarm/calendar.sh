#!/usr/bin/env bash
# calendar.sh <user> <file>: the last year of public contributions, one entry per day.
set -euo pipefail
gh api graphql -f user="$1" -f query='query($user:String!){user(login:$user){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount contributionLevel}}}}}}' \
  --jq '[.data.user.contributionsCollection.contributionCalendar.weeks[].contributionDays[]
    | {date, count: .contributionCount, level: ({NONE:0,FIRST_QUARTILE:1,SECOND_QUARTILE:2,THIRD_QUARTILE:3,FOURTH_QUARTILE:4}[.contributionLevel])}]' > "$2"
