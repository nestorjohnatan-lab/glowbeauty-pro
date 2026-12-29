# Despliegue en Google Cloud (Compute Engine `e2-micro` + Backup en Cloud Storage)

Esta guía despliega **GlowBeauty Pro** en una máquina virtual **Compute Engine (`e2-micro`)** con disco persistente (compatible con la capa gratuita *Always Free* de Google Cloud) y respaldo automático diario de SQLite hacia **Google Cloud Storage (GCS)**.

---

## 1. Crear el Bucket de Respaldos en Cloud Storage

En **Google Cloud Console** (o Cloud Shell), crea un bucket privado para respaldos:

```bash
export PROJECT_ID="TU_PROJECT_ID"
export BUCKET_NAME="glowbeauty-backups-${PROJECT_ID}"

gcloud config set project "$PROJECT_ID"

gcloud storage buckets create "gs://${BUCKET_NAME}" \
  --location=us-central1 \
  --uniform-bucket-level-access \
  --public-access-prevention

# Activa versionado para proteger contra borrados accidentales
gcloud storage buckets update "gs://${BUCKET_NAME}" --versioning
```

---

## 2. Crear la VM `e2-micro` en Compute Engine

> Regiones elegibles para capa gratuita *Always Free*: `us-central1`, `us-east1` o `us-west1` (disco estándar `pd-standard` de hasta 30 GB).

```bash
gcloud compute instances create glowbeauty-vm \
  --zone=us-central1-a \
  --machine-type=e2-micro \
  --image-family=ubuntu-2404-lts-amd64 \
  --image-project=ubuntu-os-cloud \
  --boot-disk-size=30GB \
  --boot-disk-type=pd-standard \
  --tags=http-server,https-server \
  --scopes=https://www.googleapis.com/auth/devstorage.read_write
```

Asegúrate de tener las reglas de firewall para HTTP (80) y HTTPS (443):
```bash
gcloud compute firewall-rules create allow-http-https \
  --allow=tcp:80,tcp:443 \
  --target-tags=http-server,https-server
```

---

## 3. Instalar Node.js 22, PM2 y Nginx en la VM

Conéctate por SSH desde Cloud Shell o tu terminal:
  ```bash
  gcloud compute ssh glowbeauty-vm --zone=us-central1-a
  ```

  Dentro de la VM:
  ```bash
  sudo apt update && sudo apt upgrade -y
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt install -y nodejs nginx certbot python3-certbot-nginx git sqlite3
  sudo npm install -g pm2
  ```

---

## 4. Subir y Compilar el Proyecto

```bash
sudo mkdir -p /var/www/glowbeauty
sudo chown -R "$USER:$USER" /var/www/glowbeauty
cd /var/www/glowbeauty

# Clona tu repositorio (o sube los archivos con gcloud compute scp)
git clone <URL_DE_TU_REPO> .
npm install
cp .env.example .env
nano .env
```

En `.env` configura:
```env
PORT=3000
NODE_ENV=production
JWT_SECRET=CAMBIA_ESTA_CLAVE_POR_UNA_LARGA_Y_ALEATORIA
GEMINI_API_KEY=
```

Compila y arranca con PM2:
```bash
npm run build
pm2 start dist/server.cjs --name "glowbeauty"
pm2 save
pm2 startup
```

Verifica que responda localmente:
```bash
curl http://localhost:3000/api/health
```

---

## 5. Configurar Nginx + HTTPS

Crea `/etc/nginx/sites-available/glowbeauty`:
```nginx
server {
    server_name tudominio.com www.tudominio.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    client_max_body_size 15M;
}
```

Activa el sitio y genera el certificado SSL gratuito:
```bash
sudo ln -s /etc/nginx/sites-available/glowbeauty /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d tudominio.com -d www.tudominio.com
```

---

## 6. Activar Respaldo Automático Diario a Cloud Storage

La VM ya incluye `gcloud` CLI y el script `scripts/backup-sqlite-gcs.sh` hace una copia segura de SQLite (compatible con modo `WAL`) y la sube comprimida a tu bucket:

```bash
chmod +x /var/www/glowbeauty/scripts/backup-sqlite-gcs.sh

# Prueba manual inmediata
GCS_BUCKET="gs://glowbeauty-backups-TU_PROJECT_ID" /var/www/glowbeauty/scripts/backup-sqlite-gcs.sh
```

Programa el respaldo automático todos los días a las 03:00 AM con `crontab -e`:
```cron
0 3 * * * GCS_BUCKET="gs://glowbeauty-backups-TU_PROJECT_ID" /var/www/glowbeauty/scripts/backup-sqlite-gcs.sh >> /var/log/glowbeauty-backup.log 2>&1
```
