# 🏋️ GymRPG

**GymRPG** este o aplicație web **Mobile-First** de fitness tracking gamificat în stil RPG, care transformă antrenamentele de forță din sală într-un sistem obiectiv de progres bazat pe **biomecanică**, **Progressive Overload**, **simetrie musculară** și **misiuni personalizate**.

Aplicația suportă **3 roluri distincte** (*Sportiv*, *Antrenor Personal*, *Administrator*), **3 teme vizuale** (*Iron Dark*, *High Contrast* pentru lumina din sală și *Light Mode*), **interfață bilingvă (`RO` / `EN`)** și **funcționare offline cu buffer local** pentru sesiunile din sală cu semnal slab.

---

## ✨ Funcționalități Principale

### 🏃 Sportiv (Athlete)
- **Antrenament Activ & Mod Sală**:
  - Pornire rapidă din **șabloane recurente** (configurabile complet pe exerciții, serii, greutăți și pauze) sau **Antrenament Liber** direct din catalogul de 24+ exerciții.
  - **Pre-completare istorică (Progressive Overload)**: seriile se pre-populează automat cu valorile din ultima sesiune, afișează ținte rapide de PR și aprind instant badge-ul **`⚡ PR +15% Overload`** la depășirea volumului anterior.
  - **Cronometru Dual-Mode cu Focus Pop-Out**:
    - La pornirea unei serii (`▶ Serie`), cronometrul apare automat într-un **pop-out de focus** lizibil de la distanță, cu inel circular de progres, ținta seriei (`kg × rep` / secunde), **Rep Pacer / Tempo live**, grupe musculare active, ajustare rapidă `+10s`, semnale audio/haptice pe ultimele 3 secunde (`3-2-1`) și **Screen Wake Lock**.
    - La finalizarea seriei (automat sau printr-o singură atingere pe butonul de finalizare), pop-out-ul **revine automat la ecranul normal**, iar bara compactă rulează countdown-ul de pauză cu controale rapide (`-15s` / `+15s`) și indicatorul ferestrei optime **`+10% XP`**.
  - **Hartă Anatomică SVG Live**: vizualizare față/spate cu iluminare dinamică a grupei principale (**100% XP**) și a grupelor secundare (**40% XP**).
  - **Înlocuire Rapidă („Aparat ocupat”)**: propune alternative biomecanice echivalente pe aceeași grupă musculară principală, păstrând punctarea XP.
  - **Suport Offline (Buffer Local)**: draft-ul sesiunii și antrenamentele finalizate fără conexiune sunt salvate sigur în `localStorage` și sincronizate la revenirea semnalului.
- **Progres RPG, Radar & Recompense**:
  - **Diagramă Radar pe 6 grupe musculare** (*Piept, Spate, Picioare, Umeri, Brațe, Abdomen*) cu comparație *Nivel Curent vs. acum 30 de zile* și calcul automat al **Indicelui de Simetrie `Sym(U)`**.
  - **Misiuni Săptămânale & Personale (Quests)**: obiective de volum, complianță la cronometru sau streak, cu revendicare manuală de XP și notificări în bara de navigare.
  - **Insigne Simbolice & Rame de Avatar**: deblocare automată (*Novice*, *Silver Athlete*, *Gold Spartan*) și echipare în profil.
  - **Confidențialitate & Strategie duală**: comutare oricând între **Privat** (*Self-Gamification*), **Antrenori Selectați** (*Whitelist*) și **Public** (*Arena Competitivă* — clasament săptămânal de XP și Simetrie Radar).

### 🎯 Antrenor Personal (Trainer)
- **Portal Antrenor protejat prin Whitelist**: sportivii cu profil Privat devin vizibili doar după acordarea explicită a accesului (`ProfilePrivacyGuard` blochează accesul neautorizat cu `403 Forbidden`).
- **Diagnostic Obiectiv**: analiză bazată pe date reale din sală — frecvență pe 30 de zile, complianță la cronometrul de pauză, comparație Radar și identificarea automată a grupei musculare neglijate.
- **Atribuire Obiective**: crearea de misiuni personalizate direct pentru sportivii autorizați.

### ⚙️ Administrator Biomecanic (Admin)
- **Detecție Anomalii XP**: identifică automat exercițiile supraevaluate/subevaluate din catalog față de media grupei musculare.
- **Calibrare Live**: editor pentru coeficientul de efort **`Ci` (`0.80 – 1.50`)**, timpul de pauză implicit și grupele musculare principale/secundare, cu **previzualizare SVG live** și **Simulator XP** înainte de salvare.
- **Integritate Istorică**: recalibrările afectează doar sesiunile viitoare; istoricul rămâne intact prin `XpAwardedSnapshot`.

---

## 🎮 Motorul de Gamificare

Pentru fiecare serie de lucru (seriile de încălzire sunt excluse din punctare):

- **Volum brut**: `Greutate (kg) × Repetări` (sau `Durată (sec) × max(50, Greutate)` pentru exerciții izometrice/cronometrate).
- **Bonus Progressive Overload (`×1.15`)**: acordat când volumul seriei depășește volumul înregistrat anterior pe aceeași poziție.
- **Bonus Cronometru (`×1.10`)**: acordat când pauza reală respectă pauza țintă în fereastra optimă `±15 secunde`.
- **Distribuție XP**: `Volum Ponderat × Coeficient Biomecanic (Ci) × 0.1`, distribuit **100%** pe grupa principală și **40%** pe fiecare grupă secundară.

---

## 🧱 Arhitectură & Stack Tehnologic

| Strat | Tehnologii |
| :--- | :--- |
| **Backend** | **.NET 8** (ASP.NET Core Web API), **Clean Architecture** (`Domain`, `Application`, `Infrastructure`, `Api`), **Entity Framework Core 8** (SQLite implicit pentru dev / **PostgreSQL** via Npgsql pentru producție), autentificare **JWT Bearer**, Swagger/OpenAPI |
| **Frontend** | **Angular 21** (Standalone Components & Signals), **TypeScript 5.9**, **Tailwind CSS v4**, **Chart.js 4** (Diagramă Radar), SVG anatomic dinamic |
| **Testare** | **xUnit** (teste unitare & end-to-end backend), **Vitest** (frontend) |
| **Infrastructură** | **Docker** & **Docker Compose** (PostgreSQL 16 + .NET API + Nginx SPA) |

---

## 📁 Structura Proiectului

```text
GymRPG/
├── backend/
│   ├── GymRPG.sln
│   ├── Dockerfile
│   ├── src/
│   │   ├── GymRPG.Domain/          # Entități, Enum-uri și Excepții de domeniu
│   │   ├── GymRPG.Application/     # DTO-uri, Interfețe, Servicii & Motorul de Gamificare
│   │   ├── GymRPG.Infrastructure/  # EF Core AppDbContext, DbSeeder, JWT & Password Hasher
│   │   └── GymRPG.Api/             # Controllere REST, Middleware, Configurare DI & Swagger
│   └── tests/
│       └── GymRPG.UnitTests/       # Teste unitare și scenarii end-to-end (xUnit)
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── src/app/
│       ├── core/                   # Auth, API, TimerService, OfflineWorkoutStore, I18n, Settings
│       ├── features/               # Login, Dashboard, Active Workout, Profile, Leaderboard, Trainer, Admin, Settings
│       └── shared/                 # MuscleHeatmap SVG, RadarChart, BadgeIcon, Pagination
├── docker-compose.yml              # Stack complet (PostgreSQL + API + Web)
├── DEMO_GUIDE.md                   # Ghid detaliat de prezentare și scenarii end-to-end
└── README.md
```

---

## 🚀 Pornire Rapidă

### Varianta 1 — Dezvoltare Locală (SQLite + Angular Dev Server)

**Cerințe:** [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) și [Node.js 20+](https://nodejs.org/).

1. **Pornire Backend API (`http://localhost:5088`)**
   ```bash
   cd backend/src/GymRPG.Api
   dotnet run --launch-profile http
   ```
   > La prima pornire, aplicația creează automat baza de date SQLite (`gymrpg.db`) și o populează cu date demo prin `DbSeeder`.
   - Swagger UI: `http://localhost:5088/swagger`
   - Health check: `http://localhost:5088/api/health`

2. **Pornire Frontend Angular (`http://localhost:4200`)**
   ```bash
   cd frontend
   npm install
   npm start
   ```
   Deschide `http://localhost:4200` în browser (recomandat și în *Device Toolbar* pentru experiența Mobile-First).

---

### Varianta 2 — Docker Compose (PostgreSQL 16 + API + Nginx)

1. Creează un fișier `.env` în rădăcina proiectului:
   ```env
   POSTGRES_DB=gymrpg
   POSTGRES_USER=gymrpg
   POSTGRES_PASSWORD=parola_sigura_aici
   JWT_SECRET_KEY=cheie_secreta_jwt_de_minim_32_de_caractere_2026
   APP_PORT=8080
   SWAGGER_ENABLED=true
   SEEDING_ENABLED=true
   ```

2. Pornește containerele:
   ```bash
   docker compose up -d --build
   ```
   Aplicația va fi disponibilă la `http://localhost:8080`.

---

## 🔑 Conturi Demo Preconfigurate

Pe ecranul de autentificare există butoane de **Acces Rapid Demo** (parolă comună: `Demo123!`):

| Rol | Email | Username | Descriere |
| :--- | :--- | :--- | :--- |
| **Sportiv (Privat)** | `darius.privat@gymrpg.ro` | `darius.munteanu` | Self-Gamification, 9 șabloane, misiuni & istoric bogat |
| **Sportiv (Public)** | `mara.public@gymrpg.ro` | `mara.arena` | Arena Competitivă (`#4`, aproape de podium) |
| **Antrenor** | `bogdan.antrenor@gymrpg.ro` | `coach.bogdan` | Portal Antrenor (Whitelist & diagnostic sportivi) |
| **Antrenor (Test 403)** | `ioana.antrenor@gymrpg.ro` | `coach.ioana` | Demonstrează protecția confidențialității (`403 Forbidden`) |
| **Administrator** | `admin.sorin@gymrpg.ro` | `admin.sorin` | Calibrare biomecanică & detecție anomalii XP |

Pentru scenariile complete pas cu pas, consultă [DEMO_GUIDE.md](./DEMO_GUIDE.md).

---

## 🧪 Testare Automată

### Backend (`xUnit`)
```bash
cd backend
dotnet test GymRPG.sln --verbosity normal
```

### Frontend (`Angular Build` & `Vitest`)
```bash
cd frontend
npm run build
npm test
```
