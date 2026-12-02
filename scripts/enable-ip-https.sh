#!/usr/bin/env bash
set -euo pipefail
ip=1.14.164.123
base=/opt/learnworkspace-https
[ "$(id -u)" = 0 ] || { echo '请用 sudo bash 运行'; exit 1; }
curl -fsS http://127.0.0.1:3000/register -o /dev/null
for port in 80 443; do
  if ss -H -ltn "sport = :$port" | grep .; then
    echo "端口 $port 已被占用，请先核对现有反向代理。"; exit 1
  fi
done
mkdir -p "$base"
chmod 700 "$base"
docker pull certbot/certbot:latest
docker pull nginx:stable-alpine
# Interactive issuance lets the server owner review and accept the CA terms.
docker run --rm -it --network host -v "$base/certs:/etc/letsencrypt" certbot/certbot:latest certonly --standalone --preferred-profile shortlived --ip-address "$ip" --cert-name learning-ip
cat > "$base/nginx.conf" <<'NGINX'
events {}
http {
  server {
    listen 443 ssl;
    server_name 1.14.164.123;
    ssl_certificate /etc/letsencrypt/live/learning-ip/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/learning-ip/privkey.pem;
    client_max_body_size 30m;
    location / {
      proxy_pass http://127.0.0.1:3000;
      proxy_set_header Host $host;
      proxy_set_header X-Forwarded-Host $host;
      proxy_set_header X-Forwarded-Proto https;
      proxy_set_header X-Forwarded-For $remote_addr;
      proxy_read_timeout 120s;
    }
  }
}
NGINX
docker run -d --name learnworkspace-https --network host --restart unless-stopped -v "$base/certs:/etc/letsencrypt:ro" -v "$base/nginx.conf:/etc/nginx/nginx.conf:ro" nginx:stable-alpine
cat > "$base/renew.sh" <<'RENEW'
#!/usr/bin/env bash
set -eu
docker run --rm --network host -v /opt/learnworkspace-https/certs:/etc/letsencrypt certbot/certbot:latest renew --quiet
docker exec learnworkspace-https nginx -s reload
RENEW
chmod 700 "$base/renew.sh"
cat > /etc/systemd/system/learnworkspace-cert.service <<'SERVICE'
[Unit]
Description=Renew learning workspace IP certificate
After=docker.service
[Service]
Type=oneshot
ExecStart=/opt/learnworkspace-https/renew.sh
SERVICE
cat > /etc/systemd/system/learnworkspace-cert.timer <<'TIMER'
[Unit]
Description=Check learning workspace certificate twice daily
[Timer]
OnCalendar=*-*-* 00,12:00:00
RandomizedDelaySec=10min
Persistent=true
[Install]
WantedBy=timers.target
TIMER
systemctl daemon-reload
systemctl enable --now learnworkspace-cert.timer
curl --retry 5 --retry-connrefused --connect-to "$ip:443:127.0.0.1:443" -fsS "https://$ip/register" -o /dev/null
echo "HTTPS 证书及注册页检查通过：https://$ip/"
