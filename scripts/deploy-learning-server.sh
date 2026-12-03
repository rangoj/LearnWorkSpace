#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
cd /home/LearnWorkSpace
app=learnworkspace
rev=$(git rev-parse --short HEAD)
stamp=$(date +%Y%m%d-%H%M%S)
base=/var/lib/learnworkspace/releases/$stamp
old="$app-old-$stamp"
image="$app:build-$rev-$stamp"
state=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/app/.wrangler/state"}}{{.Source}}{{end}}{{end}}' "$app")
[[ -n "$state" && -d "$state/v3/d1" && -d "$state/v3/r2" ]] || { echo '未找到预期的数据挂载，已停止。'; exit 1; }
mkdir -p "$base/build"
git archive HEAD | tar x -C "$base/build"
cat > "$base/build/Dockerfile.release" <<'DOCKER'
FROM node:22-slim
WORKDIR /app
COPY . .
RUN npm run install:ci && npm run build && test -s dist/server/wrangler.json
CMD ["node","--import","./scripts/sites-env.mjs","./node_modules/wrangler/bin/wrangler.js","dev","--config","dist/server/wrangler.json","--local","--persist-to",".wrangler/state","--ip","0.0.0.0","--port","3000","--inspector-port","0"]
DOCKER
docker build -f "$base/build/Dockerfile.release" -t "$image" "$base/build"
docker inspect "$app" | python3 -c 'import json,sys
values=json.load(sys.stdin)[0]["Config"]["Env"] or []
if any("\n" in s or "\r" in s for s in values): sys.exit("环境变量含多行值，已停止")
print("\n".join(values))' > "$base/runtime.env"
probe=$(docker run -d -p 127.0.0.1::3000 "$image")
trap 'docker rm -f "$probe" >/dev/null 2>&1 || true' EXIT
addr=$(docker port "$probe" 3000/tcp | head -1)
verify() {
  local addr=$1 headers="$base/check.headers"
  for ((i=0;i<60;i++)); do
    if curl -fsS -m 3 "http://$addr/register" -o "$base/check.html" 2>/dev/null &&
       grep -Fq '注册学习账号' "$base/check.html" &&
       curl -fsS -m 3 -D "$headers" -o /dev/null -H 'Content-Type: application/json' -H 'Origin: https://1.14.164.123' -H 'X-Forwarded-Host: 1.14.164.123' -H 'X-Forwarded-Proto: https' -H 'Sec-Fetch-Site: same-origin' -d '{"action":"logout"}' "http://$addr/api/account" &&
       grep -Eiq '^set-cookie: learning-session=' "$headers" &&
       ! grep -Eiq '^set-cookie:.*; *secure([;[:space:]]|$)' "$headers"; then return 0; fi
    sleep 1
  done
  return 1
}
verify "$addr" || { echo '备用容器验证失败，原服务仍在线'; docker logs --tail 25 "$probe"; exit 1; }
rollback(){
  local rc=$?
  trap - ERR
  set +e
  if docker container inspect "$old" >/dev/null 2>&1; then
    docker rm -f "$app" >/dev/null 2>&1
    docker rename "$old" "$app"
  fi
  docker start "$app"
  echo '切换失败，已尝试恢复旧容器。'
  exit "$rc"
}
trap rollback ERR
docker stop -t 30 "$app"
cp -a "$state" "$base/backup-state"
vars=/var/lib/learnworkspace/model.dev.vars
if [[ ! -s "$vars" ]]; then
  python3 - "$state" "$base/runtime.env" "$vars" <<'PYKEY'
import base64,os,pathlib,sqlite3,sys
state,env,target=map(pathlib.Path,sys.argv[1:])
key=next((v.split('=',1)[1] for v in env.read_text().splitlines() if v.startswith('MODEL_KEY_SECRET=')), '')
if not key:
    for file in (state/'v3/d1').rglob('*.sqlite'):
        with sqlite3.connect(file.as_uri()+'?mode=ro',uri=True) as db:
            if db.execute("select 1 from sqlite_master where name='model_settings'").fetchone() and db.execute('select 1 from model_settings limit 1').fetchone():
                sys.exit('已有加密配置，请先恢复原 MODEL_KEY_SECRET')
    key=base64.b64encode(os.urandom(32)).decode()
if len(base64.b64decode(key,validate=True))!=32: sys.exit('密钥保护配置错误')
target.write_text('MODEL_KEY_SECRET='+key+'\n')
PYKEY
fi
chmod 600 "$vars"
docker rename "$app" "$old"
docker run -d --restart unless-stopped --name "$app" --mount "type=bind,source=$vars,target=/app/dist/server/.dev.vars,readonly" --env-file "$base/runtime.env" --mount "type=bind,source=$state,target=/app/.wrangler/state" -p 3000:3000 "$image"
verify 127.0.0.1:3000
trap - ERR
if systemctl is-active --quiet cron && command -v curl >/dev/null; then
  echo '5 * * * * root /usr/bin/curl -fsS --max-time 60 -X POST http://127.0.0.1:3000/api/maintenance >/dev/null' > /etc/cron.d/learnworkspace-reminders
  chmod 644 /etc/cron.d/learnworkspace-reminders
else
  echo 'cron 未运行，请配置每小时触发站内提醒'
fi
echo "切换成功：$image；数据：$state；备份：$base/backup-state；旧容器：$old"
