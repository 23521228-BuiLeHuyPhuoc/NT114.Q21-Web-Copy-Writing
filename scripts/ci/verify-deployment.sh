#!/usr/bin/env bash
# Smoke-tests a Vercel deployment of CopyPro. Used by .github/workflows/cd.yml.
#
# Inputs (environment variables):
#   ENVIRONMENT   GitHub deployment environment, e.g. "Production – frontend" or
#                 "Preview – backend". "Production" alone checks both services.
#   DEPLOY_URL    URL of this deployment (from the deployment status). Used for previews.
#   FRONTEND_URL  Stable production URL of the frontend.
#   BACKEND_URL   Stable production URL of the backend.
#   ATTEMPTS, DELAY_SECONDS  Retry policy (defaults: 6 tries, 10 s apart).
set -uo pipefail

attempts=${ATTEMPTS:-6}
delay=${DELAY_SECONDS:-10}
failures=0
summary=${GITHUB_STEP_SUMMARY:-/dev/null}

environment=${ENVIRONMENT:-Production}
env_lower=$(printf '%s' "$environment" | tr '[:upper:]' '[:lower:]')
is_preview=false
[[ $env_lower == preview* ]] && is_preview=true

# check NAME URL EXPECTED_TEXT
check() {
  local name=$1 url=$2 expect=$3 status final result body i
  body=$(mktemp)
  for ((i = 1; i <= attempts; i++)); do
    result=$(curl -sS -L -o "$body" -w '%{http_code} %{url_effective}' --max-time 30 "$url" 2>/dev/null) || result="000 $url"
    status=${result%% *}
    final=${result#* }
    if [[ $status == 200 && $final != https://vercel.com/* ]] && grep -qF -- "$expect" "$body"; then
      echo "ok    $name: $url -> 200"
      echo "| $name | \`$url\` | ✅ 200 |" >> "$summary"
      rm -f "$body"
      return 0
    fi
    # Vercel Deployment Protection answers 401/403, or redirects to vercel.com/sso-api -> login.
    if [[ $final == https://vercel.com/* ]]; then status="$status (redirected to vercel.com sign-in)"; fi
    if [[ $is_preview == true && ( $status == 401 || $status == 403 || $final == https://vercel.com/* ) ]]; then
      echo "::notice title=$name not checked::$url is behind Vercel Deployment Protection (HTTP $status)."
      echo "| $name | \`$url\` | ⏭️ protected ($status) |" >> "$summary"
      rm -f "$body"
      return 0
    fi
    echo "retry $name: $url -> HTTP $status (attempt $i/$attempts)"
    if ((i < attempts)); then sleep "$delay"; fi
  done
  rm -f "$body"
  echo "::error title=$name failed::$url did not return HTTP 200 containing '$expect' after $attempts attempts (last: $status)."
  echo "| $name | \`$url\` | ❌ $status |" >> "$summary"
  failures=$((failures + 1))
}

case $env_lower in
  *backend*) targets=(backend) ;;
  *frontend*) targets=(frontend) ;;
  *) targets=(frontend backend) ;;
esac

{
  echo "### Deployment check: $environment"
  echo
  echo "| Check | URL | Result |"
  echo "| --- | --- | --- |"
} >> "$summary"

for target in "${targets[@]}"; do
  if [[ $is_preview == true ]]; then
    if [[ -z ${DEPLOY_URL:-} ]]; then
      echo "::error::DEPLOY_URL is empty for a preview deployment."
      exit 1
    fi
    base=$DEPLOY_URL
  elif [[ $target == frontend ]]; then
    base=${FRONTEND_URL:?FRONTEND_URL is not set}
  else
    base=${BACKEND_URL:?BACKEND_URL is not set}
  fi
  base=${base%/}

  if [[ $target == frontend ]]; then
    check "Frontend /" "$base/" "CopyPro"
    check "Frontend /about" "$base/about" "CopyPro"
  else
    check "Backend /api/health" "$base/api/health" '"success":true'
  fi
done

if ((failures > 0)); then
  echo "$failures check(s) failed."
  exit 1
fi
echo "All deployment checks passed."
