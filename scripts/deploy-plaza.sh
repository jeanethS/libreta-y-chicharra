#!/usr/bin/env bash
set -euo pipefail
: "${TMPDIR:?}" "${PLAZA_FUNCTION:?}"
[[ "$AWS_REGION" == us-east-2 ]]
web=${1:?Falta el sitio generado}
test -s "$web/index.html"
mkdir "$TMPDIR/plaza"
TMPDIR="$TMPDIR/plaza"
(cd "$web" && zip -q -r "$TMPDIR/web.zip" . -x vercel.json '.vercel/*')

cp lambdas/plaza.py "$TMPDIR/index.py"
(cd "$TMPDIR" && TZ=UTC touch -t 200001010000 index.py && TZ=UTC zip -Xq api.zip index.py)
sha=$(openssl dgst -sha256 -binary "$TMPDIR/api.zip" | openssl base64 -A)
fn=(--function-name "$PLAZA_FUNCTION")
state=$(aws lambda get-function-configuration "${fn[@]}" --query '[RevisionId,CodeSha256]' --output text)
read -r revision deployed <<< "$state"
if [[ "$sha" != "$deployed" ]]; then
  aws lambda update-function-code "${fn[@]}" --revision-id "$revision" \
    --zip-file "fileb://$TMPDIR/api.zip" --query CodeSha256 --output text
  aws lambda wait function-updated "${fn[@]}"
  actual=$(aws lambda get-function-configuration "${fn[@]}" --query CodeSha256 --output text)
  [[ "$actual" == "$sha" ]] || { echo "El código de la API no coincide con el paquete" >&2; exit 1; }
fi

branch=(--app-id d1f5xx56p4e02g --branch-name plaza)
job=$(aws amplify create-deployment "${branch[@]}" --output json)
id=$(jq -er .jobId <<< "$job")
url=$(jq -er .zipUploadUrl <<< "$job")
curl --fail --silent --show-error --proto '=https' --upload-file "$TMPDIR/web.zip" "$url"
aws amplify start-deployment "${branch[@]}" --job-id "$id" --query jobSummary.status
for ((i=0; i<60; i++)); do
  status=$(aws amplify get-job "${branch[@]}" --job-id "$id" --query job.summary.status --output text)
  echo "Amplify $id · $status"
  case "$status" in
    SUCCEED) exit 0 ;;
    FAILED|CANCELLED|CANCELLING) exit 1 ;;
  esac
  sleep 5
done
exit 1
