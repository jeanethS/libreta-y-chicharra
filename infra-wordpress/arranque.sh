#!/bin/bash
set -euo pipefail
umask 077
trap 'echo "Falló la preparación del bazar en línea $LINENO" >/dev/console' ERR

# La instancia se termina al apagar el sistema. El temporizador sobrevive reinicios.
cat > /etc/systemd/system/bazar.timer <<'UNIT'
[Unit]
Description=Cierre de la demo
[Timer]
OnCalendar=2026-12-20 05:59:00 UTC
Persistent=true
Unit=bazar.service
[Install]
WantedBy=timers.target
UNIT
cat > /etc/systemd/system/bazar.service <<'UNIT'
[Unit]
Description=Terminar la instancia de prueba
[Service]
Type=oneshot
ExecStart=/usr/bin/systemctl --no-block poweroff
UNIT
systemctl daemon-reload
systemctl enable --now bazar.timer
if [[ $(date +%s) -ge $(date -d '2026-12-20 05:59 UTC' +%s) ]]; then poweroff; exit; fi

meta=http://169.254.169.254/latest
token=$(curl -fsS -X PUT -H 'X-aws-ec2-metadata-token-ttl-seconds: 120' "$meta/api/token")
ip=$(curl -fsS -H "X-aws-ec2-metadata-token: $token" "$meta/meta-data/public-ipv4")
id=$(curl -fsS -H "X-aws-ec2-metadata-token: $token" "$meta/meta-data/instance-id")

umask 022
export DEBIAN_FRONTEND=noninteractive
apt-get -qq -o Acquire::Retries=3 update
apt-get -qq -o Acquire::Retries=3 -y install cron nginx mariadb-server python3-boto3 python3-venv \
  php-cli php-fpm php-mysql php-curl php-gd php-mbstring php-xml php-zip unzip
python3 -m venv /opt/certbot
/opt/certbot/bin/pip install --quiet 'certbot>=5.4,<7'
mkdir -p /var/www/acme
cat > /etc/nginx/sites-available/default <<'HTTP'
limit_req_zone $binary_remote_addr zone=bazar:10m rate=4r/s;
server {
    listen 80 default_server;
    location ^~ /.well-known/acme-challenge/ { root /var/www/acme; }
    location / { return 404; }
}
HTTP
nginx -t
systemctl reload nginx
/opt/certbot/bin/certbot certonly -n --agree-tos --register-unsafely-without-email \
  --webroot -w /var/www/acme --preferred-profile shortlived --ip-address "$ip"
echo '13 */6 * * * root /opt/certbot/bin/certbot renew -q --deploy-hook "systemctl reload nginx"' > /etc/cron.d/bazar
echo 'TLS listo' > /dev/console

cd /var/www
descarga() {
    curl -fsSL --retry 3 "$1" -o "$2"
    echo "$3  $2" | sha256sum -c -
}
descarga https://github.com/wp-cli/wp-cli/releases/download/v2.12.0/wp-cli-2.12.0.phar wp.phar ce34ddd838f7351d6759068d09793f26755463b4a4610a5a5c0a97b68220d85c
descarga https://wordpress.org/wordpress-7.2.zip wp.zip 1c2cc8b25bf47aedc0bf5efcdd3188280cadab326ef40f2f90f84940517889a7
descarga https://downloads.wordpress.org/plugin/woocommerce.11.3.2.zip woo.zip fc14c4f29b37ce23074bddd243784dcffdd4f991cfe87c24c2a5ff3278881455
echo '@ZIP@' | base64 -d > chicharra.zip
unzip -q wp.zip
unzip -q woo.zip -d wordpress/wp-content/plugins
unzip -q chicharra.zip -d wordpress/wp-content/plugins

cd wordpress
install -d -o www-data -g www-data wp-content/uploads
mkdir demo
python3 - <<'PY3'
import boto3
s3 = boto3.client("s3", region_name="us-east-2")
for i in range(1, 4):
    foto = f"demo/F{i}.jpg"
    s3.download_file("@BUCKET@", foto, foto)
PY3
chmod 644 demo/*.jpg
chown www-data .
umask 077
pass=$(openssl rand -hex 32)
mysql <<SQL
CREATE DATABASE bazar CHARACTER SET utf8mb4;
CREATE USER 'bazar'@'localhost' IDENTIFIED BY '$pass';
GRANT ALL ON bazar.* TO 'bazar'@'localhost';
SQL
wp() {
    runuser -u www-data -- env HOME=/tmp php -d memory_limit=384M ../wp.phar --url="https://$ip" "$@"
}
printf '%s\n' "$pass" | wp config create --dbname=bazar --dbuser=bazar --prompt=dbpass
wp config set DISABLE_WP_CRON true --raw
wp config set DISALLOW_FILE_MODS true --raw
wp config set FORCE_SSL_ADMIN true --raw
wp config set WP_MEMORY_LIMIT 256M
openssl rand -hex 32 | wp core install --title='Bazar de prueba' --admin_user=encargada \
  --admin_email=demo@example.org --skip-email --prompt=admin_password
wp option update blog_public 0
wp option update woocommerce_currency MXN
wp option update woocommerce_default_country MX
wp option update woocommerce_coming_soon no
wp option update chicharra_catalogo_url '@CATALOGO@'
wp rewrite structure '/%postname%/'
wp plugin activate woocommerce
wp plugin activate chicharra
wp option update woocommerce_coming_soon no
page=$(wp post create --post_type=page --post_status=publish --post_title='Catálogo de prueba' \
  --post_content='<!-- wp:paragraph --><p>Demo con datos ficticios. No se realizan cobros.</p><!-- /wp:paragraph --><!-- wp:shortcode -->[chicharra_catalogo]<!-- /wp:shortcode -->' --porcelain)
wp option update show_on_front page
wp option update page_on_front "$page"
wp user create sincronizacion sincronizacion@example.org --role=chicharra_sync --porcelain
clave=$(wp user application-password create sincronizacion Bazar --porcelain)
chown root:www-data . wp-config.php
chmod 640 wp-config.php
export clave ip id
python3 - <<'PY'
import boto3, json, os
cfg = dict(woo_clave=os.environ["clave"], woo_usuario="sincronizacion", woo_url="https://"+os.environ["ip"])
assert cfg["woo_clave"]
boto3.client("ssm", region_name="us-east-2").put_parameter(
    Name="/ChicharraWp/"+os.environ["id"], Value=json.dumps(cfg), Type="SecureString", Overwrite=False)
PY
unset clave pass
umask 022
sed "s/@IP@/$ip/g" >> /etc/nginx/sites-available/default <<'HTTPS'
server {
    listen 443 ssl;
    server_name @IP@;
    ssl_certificate /etc/letsencrypt/live/@IP@/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/@IP@/privkey.pem;
    root /var/www/wordpress;
    add_header X-Robots-Tag noindex always;
    location ~ ^/demo/F[123]\.jpg$ { try_files $uri =404; }
    location ~ ^/(wp-content|wp-includes)/.+\.(css|js|woff2|png|svg|webp|jpg)$ {
        try_files $uri =404;
    }
    location ~ ^/(wp-json/chicharra/v1/(pedidos|pagos))?$ {
        if ($args != "") { return 400; }
        limit_req zone=bazar burst=12 nodelay;
        include fastcgi_params;
        fastcgi_param HTTP_HOST @IP@;
        fastcgi_param SCRIPT_FILENAME $document_root/index.php;
        fastcgi_param SCRIPT_NAME /index.php;
        fastcgi_param HTTP_AUTHORIZATION $http_authorization;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
    }
    location / { return 404; }
}
HTTPS
nginx -t
systemctl reload nginx
echo 'Tienda lista' >/dev/console
