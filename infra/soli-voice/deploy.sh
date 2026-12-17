#!/usr/bin/env bash
# Soli voice service: run in AWS CloudShell (region us-west-2). Safe to run again; it updates what exists.
# Creates: one secret (AssemblyAI key), one role, one Lambda function with a public Function URL.
set -euo pipefail
export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-west-2}"
NAME=helixona-soli-voice
SECRET=helixona/soli/assemblyai
ORIGINS="https://crpozo.github.io,http://localhost:4173,http://localhost:5173"
MODEL_ID="${MODEL_ID:-us.anthropic.claude-haiku-4-5-20251001-v1:0}"
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)

echo "== 1. AssemblyAI key (typed here, stored in Secrets Manager, never shown) =="
if aws secretsmanager describe-secret --secret-id "$SECRET" >/dev/null 2>&1; then
  echo "A key is already stored; keeping it. (To replace it, run with REPLACE_KEY=1.)"
  if [[ "${REPLACE_KEY:-}" == "1" ]]; then read -r -s -p "AssemblyAI API key: " K; echo; aws secretsmanager put-secret-value --secret-id "$SECRET" --secret-string "$K" >/dev/null; fi
else
  read -r -s -p "AssemblyAI API key: " K; echo
  aws secretsmanager create-secret --name "$SECRET" --secret-string "$K" >/dev/null
fi
unset K || true
SECRET_ARN=$(aws secretsmanager describe-secret --secret-id "$SECRET" --query ARN --output text)

echo "== 2. Role =="
if ! aws iam get-role --role-name "$NAME" >/dev/null 2>&1; then
  aws iam create-role --role-name "$NAME" --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
  aws iam attach-role-policy --role-name "$NAME" --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
  sleep 10
fi
aws iam put-role-policy --role-name "$NAME" --policy-name soli-voice --policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[
 {\"Effect\":\"Allow\",\"Action\":\"secretsmanager:GetSecretValue\",\"Resource\":\"$SECRET_ARN\"},
 {\"Effect\":\"Allow\",\"Action\":[\"bedrock:InvokeModel\",\"bedrock:InvokeModelWithResponseStream\"],\"Resource\":\"*\"},
 {\"Effect\":\"Allow\",\"Action\":\"polly:SynthesizeSpeech\",\"Resource\":\"*\"}]}"

echo "== 3. Function =="
DIR=$(mktemp -d); cp "$(dirname "$0")/index.mjs" "$DIR/index.mjs"; (cd "$DIR" && zip -q fn.zip index.mjs)
ENV="Variables={ASSEMBLYAI_SECRET=$SECRET,MODEL_ID=$MODEL_ID,ALLOWED_ORIGINS='$ORIGINS'}"
if aws lambda get-function --function-name "$NAME" >/dev/null 2>&1; then
  aws lambda update-function-code --function-name "$NAME" --zip-file "fileb://$DIR/fn.zip" >/dev/null
  aws lambda wait function-updated --function-name "$NAME"
  aws lambda update-function-configuration --function-name "$NAME" --environment "$ENV" --timeout 25 --memory-size 256 >/dev/null
else
  aws lambda create-function --function-name "$NAME" --runtime nodejs22.x --handler index.handler --architectures arm64 \
    --role "arn:aws:iam::$ACCOUNT:role/$NAME" --timeout 25 --memory-size 256 --environment "$ENV" --zip-file "fileb://$DIR/fn.zip" >/dev/null
fi
aws lambda wait function-updated --function-name "$NAME"
# Cost cap: at most 3 conversations answered at the same moment.
aws lambda put-function-concurrency --function-name "$NAME" --reserved-concurrent-executions 3 >/dev/null 2>&1 || echo "(could not set the concurrency cap; continuing)"

echo "== 4. Public address =="
CORS="AllowOrigins=$ORIGINS,AllowMethods=POST,AllowHeaders=content-type,MaxAge=3600"
if aws lambda get-function-url-config --function-name "$NAME" >/dev/null 2>&1; then
  aws lambda update-function-url-config --function-name "$NAME" --auth-type NONE --cors "$CORS" >/dev/null
else
  aws lambda create-function-url-config --function-name "$NAME" --auth-type NONE --cors "$CORS" >/dev/null
fi
aws lambda add-permission --function-name "$NAME" --statement-id FunctionURLAllowPublicAccess --action lambda:InvokeFunctionUrl --principal "*" --function-url-auth-type NONE >/dev/null 2>&1 || true
aws lambda add-permission --function-name "$NAME" --statement-id FunctionURLAllowInvoke --action lambda:InvokeFunction --principal "*" --invoked-via-function-url >/dev/null 2>&1 || true
URL=$(aws lambda get-function-url-config --function-name "$NAME" --query FunctionUrl --output text)

echo "== 5. Test =="
sleep 5
echo -n "Speech token: "; curl -s -X POST "${URL}token" -H "origin: https://crpozo.github.io" | cut -c1-60; echo
echo -n "Soli answers: "; curl -s -X POST "${URL}reply" -H "origin: https://crpozo.github.io" -H "content-type: application/json" -d '{"voice":false,"messages":[{"role":"user","text":"Hi Soli, when is my next session?"}]}' | cut -c1-300; echo
echo -n "Soli speaks:  "; curl -s -X POST "${URL}reply" -H "origin: https://crpozo.github.io" -H "content-type: application/json" -d '{"voice":true,"messages":[{"role":"user","text":"Say hello in five words."}]}' | grep -q '"audio":"' && echo "voice ok" || echo "NO VOICE"
echo -n "Voice alone:  "; curl -s -X POST "${URL}say" -H "origin: https://crpozo.github.io" -H "content-type: application/json" -d '{"text":"Hello. Soli is ready."}' | grep -o '"by":"[^"]*"' || echo "NO VOICE"
echo; echo "Last messages from the service (empty is good):"; aws logs tail "/aws/lambda/$NAME" --since 3m 2>/dev/null | grep -E "assemblyai|llm gateway|polly|error" | tail -14 || true
echo
echo "If 'Soli answers' shows an error, these are the Claude models this account can call:"
aws bedrock list-inference-profiles --query "inferenceProfileSummaries[?contains(inferenceProfileId,'anthropic')].inferenceProfileId" --output text 2>/dev/null || true
echo
echo "DONE. Send this address back:  $URL"
