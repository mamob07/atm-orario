# ATM Orario Milano

Web app per consultare gli orari di passaggio di bus, tram e metro ATM di Milano con dati in tempo reale, preferiti sincronizzati e avvisi deviazioni.

![ATM Orario Milano](https://img.shields.io/badge/ATM-Orario%20Milano-blue)
![Node.js](https://img.shields.io/badge/Node.js-20+-green)
![React](https://img.shields.io/badge/React-18+-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5+-blue)
![Docker](https://img.shields.io/badge/Docker-Ready-blue)

## 🚀 Funzionalità

- **🔍 Ricerca fermate** - Autocompletamento per nome fermata con stop_id
- **🚌 Linee e direzioni** - Visualizza tutte le linee che passano per una fermata con relative direzioni
- **⏰ Orari in tempo reale** - Tempi di attesa reali (wait) + orari teorici
- **🗺️ Tratte complete** - Percorso capolinea-capolinea con tutte le fermate intermedie
- **📄 PDF orari** - Download diretto dei libretti orario ufficiali ATM
- **⚠️ Avvisi e deviazioni** - Bulletins attivi (deviazioni, fermate sospese) con filtro per data
- **⭐ Preferiti sincronizzati** - Salva fermate+linea+direzione, sincronizzati su tutti i dispositivi via account
- **🌙 Dark mode** - Supporto tema chiaro/scuro
- **📱 PWA** - Installabile come app nativa
- **🔐 Autenticazione JWT** - Access tokens (15min) + Refresh tokens (7gg) con blacklist

## 🏗️ Architettura

```
├── backend/                 # Node.js/Express/TypeScript API
│   ├── src/
│   │   ├── config/         # Configurazione validata (Zod)
│   │   ├── db/             # SQLite + migrazioni
│   │   ├── services/       # Business logic
│   │   │   ├── gtfsSync.ts     # Sync giornaliero GTFS (02:00)
│   │   │   ├── atmApi.ts       # Client API ATM Proxy
│   │   │   ├── auth.ts         # JWT auth + bcrypt
│   │   │   ├── favorites.ts    # CRUD preferiti
│   │   │   └── bulletins.ts    # Sync avvisi (ogni 30min)
│   │   ├── routes/         # API REST endpoints
│   │   ├── middleware/     # Auth, error handling, rate limiting
│   │   └── jobs/           # Cron jobs (node-cron)
│   └── Dockerfile
├── frontend/               # React/TypeScript/Vite
│   ├── src/
│   │   ├── components/     # UI components riutilizzabili
│   │   ├── pages/          # Pagine (Home, Schedule, Favorites, Settings, Login, Register)
│   │   ├── hooks/          # Custom hooks (useRealtime, useDebounce)
│   │   ├── context/        # React Context (Auth, Favorites)
│   │   ├── services/       # API client (Axios + interceptors)
│   │   └── types/          # TypeScript interfaces
│   └── Dockerfile
├── nginx.conf              # Reverse proxy + SSL + rate limiting
├── docker-compose.yml      # Orchestrazione servizi
├── deploy.sh               # Script deploy zero-downtime
├── backup.sh / restore.sh  # Backup/restore SQLite
└── ssl-renew.sh            # Rinnovo automatico Let's Encrypt
```

## 🛠️ Tecnologie

### Backend
- **Runtime**: Node.js 20+ (TypeScript strict)
- **Framework**: Express.js
- **Database**: SQLite (better-sqlite3) con WAL mode
- **Auth**: JWT (jsonwebtoken) + bcryptjs
- **Scheduler**: node-cron
- **HTTP Client**: Axios
- **Validation**: Zod
- **Logging**: Pino
- **GTFS Parsing**: adm-zip + csv-parse

### Frontend
- **Framework**: React 18 + TypeScript
- **Build**: Vite 5
- **Routing**: React Router 6
- **Styling**: Tailwind CSS
- **State**: Zustand (via React Context)
- **HTTP**: Axios con interceptors
- **Icons**: Lucide React
- **Toast**: React Hot Toast
- **Date**: date-fns

### Infrastructure
- **Container**: Docker + Docker Compose
- **Reverse Proxy**: Nginx esterno sulla VPS (SSL, rate limiting, caching)
- **SSL**: Let's Encrypt (certbot)
- **Process Manager**: dumb-init

## 📦 Installazione Sviluppo

```bash
# Clona e installa dipendenze
cd "Passaggi ATM"
npm install

# Copia file env e configura
cp .env.example .env.development
# Modifica .env.development con i tuoi valori

# Avvia database e seed
cd backend && npm run db:migrate && npm run db:seed

# Avvia tutto in sviluppo
cd .. && npm run dev
```

Backend: http://localhost:4000 | Frontend: http://localhost:5173

## 🐳 Deploy Produzione (Docker)

### Prerequisiti
- Docker 24+ e Docker Compose 2+
- Dominio configurato (atm-orario.matteomobilio.eu.org)
- Certificati SSL Let's Encrypt

### Setup iniziale

```bash
# 1. Configura environment
cp .env.example .env.production
# Modifica .env.production con valori reali (JWT_SECRET, ecc.)

# 2. Ottieni certificati SSL (Let's Encrypt)
# Opzione A: certbot standalone (richiede porta 80 libera)
sudo certbot certonly --standalone -d atm-orario.matteomobilio.eu.org

# Opzione B: certbot webroot (se nginx già gira su 80)
sudo certbot certonly --webroot -w /var/www/certbot -d atm-orario.matteomobilio.eu.org

# 3. Copia certificati in ./ssl/
mkdir -p ssl
sudo cp /etc/letsencrypt/live/atm-orario.matteomobilio.eu.org/fullchain.pem ssl/
sudo cp /etc/letsencrypt/live/atm-orario.matteomobilio.eu.org/privkey.pem ssl/
sudo cp /etc/letsencrypt/live/atm-orario.matteomobilio.eu.org/chain.pem ssl/
sudo chown -R $USER:$USER ssl/
```

### Deploy

```bash
# Deploy completo
./deploy.sh production

# Oppure manualmente
docker-compose build --parallel
docker-compose up -d --remove-orphans
docker-compose exec backend npm run db:migrate
```

### Verifica
```bash
# Health check
curl https://atm-orario.matteomobilio.eu.org/health

# Logs
docker-compose logs -f backend
docker-compose logs -f frontend
```

### Configurazione Nginx VPS (Reverse Proxy Esterno)

Poiché nginx gira già sulla VPS per altri servizi, usa la configurazione in `nginx.vps.conf`:

```bash
# 1. Copia la configurazione
sudo cp nginx.vps.conf /etc/nginx/sites-available/atm-orario.matteomobilio.eu.org

# 2. Adatta i percorsi SSL nel file se diversi dai default Let's Encrypt
#    ssl_certificate /etc/letsencrypt/live/atm-orario.matteomobilio.eu.org/fullchain.pem;
#    ssl_certificate_key /etc/letsencrypt/live/atm-orario.matteomobilio.eu.org/privkey.pem;

# 3. Abilita il sito
sudo ln -sf /etc/nginx/sites-available/atm-orario.matteomobilio.eu.org /etc/nginx/sites-enabled/

# 4. Verifica configurazione
sudo nginx -t

# 5. Ricarica nginx
sudo systemctl reload nginx
```

**Il file `nginx.vps.conf` configura:**
- Upstream `atm_backend` → `127.0.0.1:4000` (backend container)
- Upstream `atm_frontend` → `127.0.0.1:5173` (frontend container)
- Rate limiting per API, auth e traffico generale
- Proxy `/api/*` → backend, `/*` → frontend
- SSL/TLS con Let's Encrypt, HSTS, security headers
- Caching asset statici, gzip, fallback SPA

## 🔄 Operazioni Manutenzione

### Backup Database
```bash
# Backup manuale
./backup.sh

# Backup automatico (cron)
# 0 4 * * * /path/to/Passaggi ATM/backup.sh >> /var/log/atm-backup.log 2>&1
```

### Ripristino
```bash
# Lista backup disponibili
ls -la backups/

# Ripristina
./restore.sh backups/atm_backup_20240115_040000.sqlite3.gz
```

### Rinnovo SSL
```bash
# Manuale
./ssl-renew.sh

# Automatico (cron - esegue alle 03:00)
# 0 3 * * * /path/to/Passaggi ATM/ssl-renew.sh >> /var/log/ssl-renew.log 2>&1
```

### Aggiornamento Applicazione
```bash
# Pull ultime modifiche
git pull

# Rebuild e deploy
./deploy.sh production
```

## 📚 API Endpoints

### Autenticazione
| Metodo | Endpoint | Descrizione |
|--------|----------|-------------|
| POST | `/api/auth/register` | Registrazione utente |
| POST | `/api/auth/login` | Login (restituisce access + refresh token) |
| POST | `/api/auth/refresh` | Refresh access token |
| POST | `/api/auth/logout` | Logout (blacklist tokens) |
| GET | `/api/auth/me` | Profilo utente corrente |
| PATCH | `/api/auth/me` | Aggiorna profilo |
| POST | `/api/auth/change-password` | Cambia password |

### Fermate e Linee
| Metodo | Endpoint | Descrizione |
|--------|----------|-------------|
| GET | `/api/stops/search?q=` | Ricerca fermate (autocomplete) |
| GET | `/api/stops/:stopId` | Dettaglio fermata |
| GET | `/api/stops/:stopId/lines` | Linee per fermata |
| GET | `/api/stops/:stopId/lines/:lineCode/directions` | Direzioni per linea |

### Orari
| Metodo | Endpoint | Descrizione |
|--------|----------|-------------|
| GET | `/api/schedule/:stopId/:lineCode/:direction` | Orari teorici + real-time |
| GET | `/api/schedule/:stopId/:lineCode/:direction/realtime` | Solo tempo attesa real-time |
| GET | `/api/schedule/lines/:lineCode/route/:direction` | Tratta capolinea-capolinea |
| GET | `/api/schedule/lines/:lineCode/pdf` | URL PDF libretti orario |

### Preferiti
| Metodo | Endpoint | Descrizione |
|--------|----------|-------------|
| GET | `/api/favorites` | Lista preferiti utente |
| GET | `/api/favorites/check` | Verifica se preferito |
| POST | `/api/favorites` | Aggiungi preferito |
| PATCH | `/api/favorites/:id` | Aggiorna preferito |
| DELETE | `/api/favorites/:id` | Rimuovi preferito |
| POST | `/api/favorites/reorder` | Riordina preferiti |

### Avvisi
| Metodo | Endpoint | Descrizione |
|--------|----------|-------------|
| GET | `/api/bulletins` | Tutti gli avvisi attivi |
| GET | `/api/bulletins/stop/:stopId/line/:lineCode` | Avvisi per fermata/linea |
| GET | `/api/bulletins/favorites` | Avvisi per preferiti utente |
| POST | `/api/bulletins/sync` | Sync manuale (admin) |

## 🗄️ Database Schema

```sql
-- Utenti
users (id, email, password_hash, name, created_at, updated_at)

-- Fermate (GTFS)
stops (stop_id PK, stop_name, stop_lat, stop_lon, location_type, parent_station, wheelchair_boarding)

-- Linee (GTFS)
lines (line_code PK, route_id, route_short_name, route_long_name, route_type, route_color, route_text_color, agency_id)

-- Tratte linee
line_routes (id, line_code, direction, direction_name, origin_stop_id, destination_stop_id)

-- Associazioni fermata-linea
stop_lines (id, stop_id, line_code, direction)

-- Preferiti utente
favorites (id, user_id, stop_id, line_code, direction, custom_name, sort_order)

-- Avvisi/Deviazioni
bulletins (id, bulletin_id, title, description, severity, publication_date, expiration_date, affected_lines, affected_stops, url)

-- Token blacklist
token_blacklist (id, token_hash, expires_at)

-- Log sync GTFS
gtfs_sync_log (id, status, stops_count, lines_count, routes_count, error_message, started_at, completed_at)
```

## 🔧 Configurazione Avanzata

### Variabili Ambiente Backend
| Variabile | Default | Descrizione |
|-----------|---------|-------------|
| `NODE_ENV` | development | Ambiente |
| `PORT` | 4000 | Porta server |
| `DB_PATH` | ./data/atm.db | Path database SQLite |
| `JWT_SECRET` | **richiesto** | Chiave firma access token (min 32 char) |
| `JWT_REFRESH_SECRET` | **richiesto** | Chiave firma refresh token (min 32 char) |
| `ATM_API_BASE_URL` | https://atm-proxy.matteomobilio.eu.org | Base URL API ATM |
| `GTFS_SYNC_CRON` | 0 2 * * * | Cron sync GTFS (02:00 daily) |
| `FRONTEND_URL` | http://localhost:5173 | Origin CORS frontend |
| `LOG_LEVEL` | info | Livello log Pino |

### Personalizzazione Colori (Tailwind)
Modifica `frontend/tailwind.config.js`:
```js
colors: {
  atm: {
    blue: { 600: '#2563eb', ... },
    orange: { 600: '#ea580c', ... },
  }
}
```

## 🧪 Testing

```bash
# Backend tests
cd backend && npm test

# Frontend tests
cd frontend && npm test

# E2E tests (se configurati)
cd frontend && npm run test:e2e
```

## 📝 Licenza

MIT License - Vedi [LICENSE](LICENSE) per dettagli.

## ⚠️ Disclaimer

**Questa applicazione non è affiliata, autorizzata o sponsorizzata da ATM S.p.A. o dal Comune di Milano.**

I dati sono forniti "così come sono" senza garanzie di alcun tipo. Per informazioni ufficiali su orari, percorsi e modifiche al servizio, consultare sempre i canali ufficiali ATM:
- Sito: https://www.atm.it
- App ufficiale: ATM Milano
- Numero verde: 800.808.181

## 🤝 Contribuire

1. Fork del repository
2. Crea branch feature (`git checkout -b feature/amazing-feature`)
3. Commit modifiche (`git commit -m 'Add amazing feature'`)
4. Push al branch (`git push origin feature/amazing-feature`)
5. Apri Pull Request

## 📞 Supporto

- **Issues**: GitHub Issues per bug e feature request
- **Email**: dev@matteomobilio.eu.org

---

Costruito con ❤️ per i pendolari milanesi