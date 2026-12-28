#!/bin/sh
# 파이어베이스 흉내 서버를 띄우고 그 안에서 명령을 돌린다: tools/emu.sh node tools/rules-test.mjs
# 자바가 있어야 한다. 처음 한 번은 .cache/firebase에 도구를 받는다 (저장소에는 올리지 않는다).
set -e
cd "$(dirname "$0")/.."
export FIREBASE_EMULATORS_PATH="$PWD/.cache/firebase/jars" FIREBASE_CLI_DISABLE_UPDATE_CHECK=1
if [ ! -x .cache/firebase/node_modules/.bin/firebase ]; then
  mkdir -p .cache/firebase
  (cd .cache/firebase && npm init -y >/dev/null && npm i firebase-tools@15.40.0)
fi
exec .cache/firebase/node_modules/.bin/firebase emulators:exec --project demo-alles --only auth,database "$*"
