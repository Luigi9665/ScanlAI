# Manga Scanlation Studio

> **Piattaforma full-stack per team di scanlation manga** — gestione serie, pipeline OCR/pulizia/traduzione automatizzata con AI, lettore pubblico e dashboard admin.

---

## 🇮🇹 Italiano

### Cos'è Manga Scanlation Studio

Manga Scanlation Studio è un'applicazione web completa pensata per i team che si occupano di scanlation (traduzione amatoriale di manga). Permette di gestire serie, capitoli e immagini, automatizzare il processo di rimozione dei testi originali e inserimento delle traduzioni tramite intelligenza artificiale, e offrire un lettore pubblico agli utenti finali.

Il progetto nasce dall'esigenza di centralizzare in un'unica piattaforma tutti i passaggi che normalmente richiedono tool separati: dall'OCR alla traduzione, dal typesetting alla pubblicazione.

---

### Funzionalità principali

#### Gestione contenuti
- **Serie e capitoli** — creazione, modifica, importazione metadati da MangaDex API
- **Upload immagini** — caricamento dei raw panel, organizzazione per serie e capitolo
- **Dashboard admin** — gestione utenti, ruoli (Admin / User), moderazione contenuti

#### Pipeline AI di elaborazione immagini
Il cuore del progetto è la pipeline Python a 5 fasi, eseguita lato server:

1. **OCR e rilevamento testo** — modello YOLO custom (`comic-text-segmenter.pt`) + EasyOCR per individuare i balloon di testo nei panel manga
2. **Pulizia immagine** — rimozione del testo originale tramite inpainting con il modello **LaMa** (Large Mask inpainting), che ricostruisce lo sfondo in modo naturale
3. **Rilevamento watermark** — script dedicato per individuare e rimuovere watermark in batch
4. **Traduzione automatica** — integrazione con l'API **DeepL** per la traduzione professionale del testo OCR
5. **Typesetting** — reinserimento del testo tradotto nei panel con font dedicati, gestione automatica del layout e del wrapping

#### Comunicazione real-time
- Aggiornamenti live dello stato della pipeline tramite **SignalR** (WebSocket)

#### Autenticazione e sicurezza
- JWT Bearer token per l'autenticazione
- ASP.NET Identity con conferma email (SMTP Gmail)
- Ruoli utente differenziati

#### Lettore pubblico
- Interfaccia di lettura per i capitoli pubblicati
- Navigazione per serie, paginazione dei capitoli

#### Integrazione MangaFire (microservizio esterno)
- Microservizio Python separato per lo scraping di metadati da fonti esterne (non incluso in questa repo)

---

### Stack tecnologico

#### Backend — C# ASP.NET Core 8.0
| Tecnologia | Scopo |
|---|---|
| ASP.NET Core 8.0 Web API | Framework backend principale |
| Entity Framework Core 8.0 | ORM per SQL Server |
| SQL Server 2022 | Database relazionale |
| ASP.NET Identity | Autenticazione e gestione utenti |
| JWT Bearer | Token di autenticazione stateless |
| SignalR | WebSocket per aggiornamenti real-time |
| Serilog | Logging strutturato su file e console |
| DeepL.net | Client ufficiale DeepL per .NET |
| SixLabors ImageSharp | Elaborazione immagini lato server |
| Swagger / Swashbuckle | Documentazione API automatica |

#### Frontend — Next.js + React
| Tecnologia | Scopo |
|---|---|
| Next.js 16 (App Router) | Framework React con SSR/SSG |
| React 19 | UI library |
| TypeScript 5 | Type safety |
| Tailwind CSS 4 | Utility-first styling |
| Zustand | State management globale |
| Axios | HTTP client con interceptors JWT |
| @microsoft/signalr | Client SignalR per real-time |
| React Hook Form + Zod | Gestione e validazione form |
| Framer Motion | Animazioni |
| Shadcn / Radix UI | Componenti UI accessibili |

#### Python Pipeline (AI/OCR)
| Libreria | Scopo |
|---|---|
| Ultralytics YOLO | Rilevamento regioni di testo nei panel |
| EasyOCR | Riconoscimento ottico dei caratteri |
| simple-lama-inpainting | Rimozione testo e ricostruzione sfondo (LaMa) |
| PyTorch + TorchVision | Framework ML per i modelli AI |
| OpenCV + Pillow + NumPy | Elaborazione immagini |
| DeepL API | Traduzione automatica |

#### Infrastruttura
| Tecnologia | Scopo |
|---|---|
| Docker + Docker Compose | Containerizzazione di tutti i servizi |
| Nginx (Alpine) | Reverse proxy con routing frontend/backend |
| SQL Server 2022 | Database in container |

---

### Architettura dei servizi

```
┌─────────────────────────────────────────────────────────────┐
│                        Internet / Browser                     │
└───────────────────────────┬─────────────────────────────────┘
                            │ :80
                    ┌───────▼───────┐
                    │     Nginx     │  reverse proxy
                    └──┬────────┬──┘
                       │        │
              /api/*   │        │  /*
        ┌────▼────┐  ┌─▼──────────┐
        │ Backend │  │  Frontend  │
        │ ASP.NET │  │  Next.js   │
        │  :5153  │  │   :3000    │
        └────┬────┘  └────────────┘
             │
     ┌───────┼───────────┐
     │       │           │
┌────▼────┐ ┌▼─────────┐ ┌▼──────────┐
│SQL Srv  │ │MangaFire │ │  Python   │
│  :1433  │ │  :8002   │ │ Pipeline  │
│(Docker) │ │(esterno) │ │ (locale)  │
└─────────┘ └──────────┘ └───────────┘
```

---

### Prerequisiti

- **Docker Desktop** (con Docker Compose v2)
- **Account DeepL API** (piano Free o Pro) — [deepl.com/pro-api](https://www.deepl.com/pro-api)
- **Account Gmail** con App Password abilitata (per le email di conferma)
- *(Opzionale per sviluppo locale)* .NET 8 SDK, Node.js 20+, Python 3.10+

---

### Setup e avvio

#### 1. Clona la repository

```bash
git clone https://github.com/tuo-username/manga-scanlation-studio.git
cd manga-scanlation-studio
```

#### 2. Configura le variabili d'ambiente

```bash
cp .env.example .env
```

Apri `.env` e compila tutti i valori:

```env
# Password sicura per SQL Server
MSSQL_SA_PASSWORD=TuaPasswordSicura!2026

# JWT — genera con: openssl rand -hex 32
JWT_KEY=chiave-segreta-minimo-32-caratteri
JWT_ISSUER=https://tuodominio.com
JWT_AUDIENCE=https://tuodominio.com

# DeepL API (https://www.deepl.com/pro-api)
DEEPL_API_KEY=la-tua-chiave-deepl

# Gmail SMTP (usa una App Password, non la password principale)
SMTP_USER=tua-email@gmail.com
SMTP_PASS=xxxx xxxx xxxx xxxx

# URL pubblico del frontend
NEXT_PUBLIC_API_URL=http://localhost/api/
```

#### 3. Configura il backend in sviluppo locale (senza Docker)

```bash
cp MangaScanlationStudio/MangaScanlationStudio/appsettings.Development.json.example \
   MangaScanlationStudio/MangaScanlationStudio/appsettings.Development.json
```

Modifica il file con le tue credenziali locali.

#### 4. Configura gli script Python

```bash
cp MangaScanlationStudio/PythonScripts/api_keys.json.example \
   MangaScanlationStudio/PythonScripts/api_keys.json
```

Inserisci la tua chiave DeepL nel file.

#### 5. Installa le dipendenze Python (opzionale, per esecuzione locale)

```bash
cd MangaScanlationStudio/PythonScripts
pip install -r requirements.txt
```

> Il modello YOLO (`comic-text-segmenter.pt`) non è incluso nella repository per via delle dimensioni. Scaricalo separatamente e posizionalo nella cartella `PythonScripts/`.

#### 6. Avvia con Docker Compose

```bash
docker compose up --build
```

L'applicazione sarà disponibile su `http://localhost`.

---

### Struttura della repository

```
.
├── docker-compose.yml              # Orchestrazione servizi Docker
├── docker-compose.db.yml           # Avvio solo database (sviluppo)
├── .env.example                    # Template variabili d'ambiente
├── nginx/
│   └── nginx.conf                  # Configurazione reverse proxy
├── MangaScanlationStudio/
│   ├── MangaScanlationStudio/      # Progetto C# ASP.NET Core
│   │   ├── Controllers/            # Endpoint REST API
│   │   ├── Services/               # Business logic
│   │   ├── Models/                 # Entity Framework models
│   │   ├── Hubs/                   # SignalR WebSocket hub
│   │   ├── Migrations/             # Migrazioni database EF Core
│   │   ├── appsettings.json        # Config produzione (senza secrets)
│   │   └── appsettings.Development.json.example
│   └── PythonScripts/              # Pipeline AI
│       ├── ocr_yolo_text.py        # Rilevamento testo con YOLO
│       ├── clean_image.py          # Inpainting LaMa
│       ├── translate_deepl.py      # Traduzione DeepL
│       ├── typesetter.py           # Reinserimento testo tradotto
│       ├── detect_watermarks_batch.py
│       ├── requirements.txt
│       └── api_keys.json.example
└── manga-scan-frontend/            # App Next.js
    ├── app/                        # Next.js App Router
    │   ├── (auth)/                 # Login, signup, conferma email
    │   ├── dashboard/              # Area admin
    │   ├── library/                # Lettore pubblico
    │   └── series/                 # Pagine serie
    ├── components/                 # Componenti React riutilizzabili
    ├── store/                      # State management Zustand
    └── hooks/                      # Custom React hooks
```

---

---

## 🇬🇧 English

### What is Manga Scanlation Studio

Manga Scanlation Studio is a full-stack web platform designed for manga scanlation teams (fan translation groups). It centralizes every step of the scanlation workflow into a single application: from OCR text detection and AI-powered image cleaning, to automated translation and typesetting, all the way to public publishing.

---

### Key Features

#### Content Management
- **Series & chapters** — create, edit, import metadata from MangaDex API
- **Image upload** — raw panel management organized by series and chapter
- **Admin dashboard** — user management, role assignment (Admin / User), content moderation

#### AI Image Processing Pipeline
The core of the project is a 5-stage Python pipeline running server-side:

1. **Text detection via OCR** — custom YOLO model (`comic-text-segmenter.pt`) + EasyOCR to locate speech bubbles and text regions in manga panels
2. **Image cleaning** — original text removal using **LaMa** (Large Mask inpainting) model, which naturally reconstructs the background behind text
3. **Watermark detection** — dedicated batch script to detect and remove watermarks
4. **Automated translation** — integration with the **DeepL API** for high-quality machine translation of OCR-extracted text
5. **Typesetting** — re-insertion of translated text into the cleaned panels with proper font rendering, automatic text wrapping, and layout management

#### Real-time Communication
- Live pipeline status updates via **SignalR** (WebSocket)

#### Authentication & Security
- JWT Bearer token authentication
- ASP.NET Identity with email confirmation (Gmail SMTP)
- Role-based access control

#### Public Reader
- Clean reading interface for published chapters
- Series browsing and chapter pagination

#### MangaFire Integration (external microservice)
- Separate Python microservice for scraping metadata from external sources (not included in this repository)

---

### Tech Stack

#### Backend — C# ASP.NET Core 8.0
| Technology | Purpose |
|---|---|
| ASP.NET Core 8.0 Web API | Main backend framework |
| Entity Framework Core 8.0 | ORM for SQL Server |
| SQL Server 2022 | Relational database |
| ASP.NET Identity | Authentication & user management |
| JWT Bearer | Stateless authentication tokens |
| SignalR | WebSocket for real-time updates |
| Serilog | Structured logging to file and console |
| DeepL.net | Official DeepL client for .NET |
| SixLabors ImageSharp | Server-side image processing |
| Swagger / Swashbuckle | Auto-generated API documentation |

#### Frontend — Next.js + React
| Technology | Purpose |
|---|---|
| Next.js 16 (App Router) | React framework with SSR/SSG |
| React 19 | UI library |
| TypeScript 5 | Type safety |
| Tailwind CSS 4 | Utility-first styling |
| Zustand | Global state management |
| Axios | HTTP client with JWT interceptors |
| @microsoft/signalr | SignalR client for real-time |
| React Hook Form + Zod | Form management and validation |
| Framer Motion | Animations |
| Shadcn / Radix UI | Accessible UI components |

#### Python Pipeline (AI/OCR)
| Library | Purpose |
|---|---|
| Ultralytics YOLO | Text region detection in panels |
| EasyOCR | Optical character recognition |
| simple-lama-inpainting | Text removal and background reconstruction (LaMa) |
| PyTorch + TorchVision | ML framework for AI models |
| OpenCV + Pillow + NumPy | Image processing |
| DeepL API | Automated translation |

#### Infrastructure
| Technology | Purpose |
|---|---|
| Docker + Docker Compose | Full service containerization |
| Nginx (Alpine) | Reverse proxy routing frontend/backend |
| SQL Server 2022 | Containerized database |

---

### Service Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Internet / Browser                       │
└───────────────────────────┬─────────────────────────────────┘
                            │ :80
                    ┌───────▼───────┐
                    │     Nginx     │  reverse proxy
                    └──┬────────┬──┘
                       │        │
              /api/*   │        │  /*
        ┌────▼────┐  ┌─▼──────────┐
        │ Backend │  │  Frontend  │
        │ ASP.NET │  │  Next.js   │
        │  :5153  │  │   :3000    │
        └────┬────┘  └────────────┘
             │
     ┌───────┼───────────┐
     │       │           │
┌────▼────┐ ┌▼─────────┐ ┌▼──────────┐
│SQL Srv  │ │MangaFire │ │  Python   │
│  :1433  │ │  :8002   │ │ Pipeline  │
│(Docker) │ │(external)│ │  (local)  │
└─────────┘ └──────────┘ └───────────┘
```

---

### Prerequisites

- **Docker Desktop** (with Docker Compose v2)
- **DeepL API account** (Free or Pro plan) — [deepl.com/pro-api](https://www.deepl.com/pro-api)
- **Gmail account** with App Password enabled (for confirmation emails)
- *(Optional for local development)* .NET 8 SDK, Node.js 20+, Python 3.10+

---

### Setup & Installation

#### 1. Clone the repository

```bash
git clone https://github.com/your-username/manga-scanlation-studio.git
cd manga-scanlation-studio
```

#### 2. Configure environment variables

```bash
cp .env.example .env
```

Open `.env` and fill in all values:

```env
# Strong password for SQL Server
MSSQL_SA_PASSWORD=YourStrongPassword!2026

# JWT — generate with: openssl rand -hex 32
JWT_KEY=your-super-secret-jwt-key-minimum-32-chars
JWT_ISSUER=https://yourdomain.com
JWT_AUDIENCE=https://yourdomain.com

# DeepL API (https://www.deepl.com/pro-api)
DEEPL_API_KEY=your-deepl-api-key

# Gmail SMTP (use an App Password, not your main password)
SMTP_USER=your-email@gmail.com
SMTP_PASS=xxxx xxxx xxxx xxxx

# Public frontend URL
NEXT_PUBLIC_API_URL=http://localhost/api/
```

#### 3. Configure the backend for local development (without Docker)

```bash
cp MangaScanlationStudio/MangaScanlationStudio/appsettings.Development.json.example \
   MangaScanlationStudio/MangaScanlationStudio/appsettings.Development.json
```

Edit the file with your local credentials.

#### 4. Configure Python scripts

```bash
cp MangaScanlationStudio/PythonScripts/api_keys.json.example \
   MangaScanlationStudio/PythonScripts/api_keys.json
```

Add your DeepL API key to the file.

#### 5. Install Python dependencies (optional, for local execution)

```bash
cd MangaScanlationStudio/PythonScripts
pip install -r requirements.txt
```

> The YOLO model (`comic-text-segmenter.pt`) is not included in the repository due to its size. Download it separately and place it in the `PythonScripts/` folder.

#### 6. Start with Docker Compose

```bash
docker compose up --build
```

The application will be available at `http://localhost`.

---

### Repository Structure

```
.
├── docker-compose.yml              # Docker service orchestration
├── docker-compose.db.yml           # Database-only startup (development)
├── .env.example                    # Environment variables template
├── nginx/
│   └── nginx.conf                  # Reverse proxy configuration
├── MangaScanlationStudio/
│   ├── MangaScanlationStudio/      # C# ASP.NET Core project
│   │   ├── Controllers/            # REST API endpoints
│   │   ├── Services/               # Business logic
│   │   ├── Models/                 # Entity Framework models
│   │   ├── Hubs/                   # SignalR WebSocket hub
│   │   ├── Migrations/             # EF Core database migrations
│   │   ├── appsettings.json        # Production config (no secrets)
│   │   └── appsettings.Development.json.example
│   └── PythonScripts/              # AI Pipeline
│       ├── ocr_yolo_text.py        # YOLO text detection
│       ├── clean_image.py          # LaMa inpainting
│       ├── translate_deepl.py      # DeepL translation
│       ├── typesetter.py           # Translated text re-insertion
│       ├── detect_watermarks_batch.py
│       ├── requirements.txt
│       └── api_keys.json.example
└── manga-scan-frontend/            # Next.js app
    ├── app/                        # Next.js App Router
    │   ├── (auth)/                 # Login, signup, email confirmation
    │   ├── dashboard/              # Admin area
    │   ├── library/                # Public reader
    │   └── series/                 # Series pages
    ├── components/                 # Reusable React components
    ├── store/                      # Zustand state management
    └── hooks/                      # Custom React hooks
```

---

### Security

Sensitive files are excluded from this repository via `.gitignore`:
- `.env` — environment variables with secrets
- `appsettings.Development.json` — local dev configuration with credentials
- `api_keys.json` — Python script API keys
- `*.pt` / `*.pth` / `*.onnx` — AI model weights (also too large for git)

Use the provided `.example` files as templates and **never commit real credentials**.

---

### License

This project is open source. See [LICENSE](LICENSE) for details.
