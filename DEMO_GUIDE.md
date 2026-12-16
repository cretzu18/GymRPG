# GymRPG — Ghid de Rulare și Prezentare Intermediară (16 Decembrie)

Aplicație web **Mobile-First & Dark Mode** construită pe **Clean Architecture (.NET 8 + EF Core 8)** și **Angular SPA (Tailwind CSS + Chart.js + SVG Dinamic)**.

---

## 1. Pornire Rapidă (2 terminale PowerShell)

### Terminal 1 — Backend API (`http://localhost:5088`)
```powershell
cd e:\IngineriaProgramarii\GymRPG\backend\src\GymRPG.Api
dotnet run --launch-profile http
```
* Creează automat baza de date SQLite (`gymrpg.db`) și rulează `DbSeeder` la prima pornire.
* Swagger / OpenAPI: `http://localhost:5088/swagger`
* Health & seed counts: `http://localhost:5088/api/health`

### Terminal 2 — Frontend Angular (`http://localhost:4200`)
```powershell
cd e:\IngineriaProgramarii\GymRPG\frontend
npm start
```
* Deschide `http://localhost:4200` în Chrome.
* **Recomandat pentru demo:** `F12` → `Ctrl + Shift + M` (Device Toolbar, ex. iPhone 14 / Pixel 7) pentru a evidenția ergonomia **Mobile-First**.

### Resetare rapidă a datelor demo înainte de prezentare
Pentru a readuce toate cele 4 scenarii la starea inițială (ex. Sportiv Public pe `#4`, Presă la Picioare necalibrată, Sportiv Privat fără whitelist):
1. Oprește backend-ul (`Ctrl + C`).
2. Șterge fișierul `e:\IngineriaProgramarii\GymRPG\backend\src\GymRPG.Api\gymrpg.db`.
3. Repornește backend-ul (`dotnet run --launch-profile http`) — `DbSeeder` va repopula automat baza de date.

> **Notă PostgreSQL:** Proiectul include deja provider-ul `Npgsql`. Pentru comutarea din SQLite în PostgreSQL este suficient să schimbați `"Database:Provider": "PostgreSQL"` și connection string-ul în `appsettings.json`.

---

## 2. Conturi Demo Preconfigurate (Parolă: `Demo123!`)

Pe ecranul de Login există butoane de **Acces rapid** pentru toate conturile de mai jos:

| Rol | Email | Username | Scenariu Demo |
| :--- | :--- | :--- | :--- |
| **Sportiv (Privat)** | `darius.privat@gymrpg.ro` | `darius.munteanu` | **S1 & S2** (9 șabloane, 11 misiuni + 2 gata de revendicat, 16 sesiuni, asimetrie Picioare/Spate) |
| **Antrenor (Autorizat)** | `bogdan.antrenor@gymrpg.ro` | `coach.bogdan` | **S2** (primește acces Whitelist de la `darius.munteanu`) |
| **Antrenor (Neautorizat)** | `ioana.antrenor@gymrpg.ro` | `coach.ioana` | **S2** (demonstrează protecția confidențialității / 403) |
| **Antrenor (Extra)** | `razvan.antrenor@gymrpg.ro` | `coach.razvan` | **S2** (testare gestionare Whitelist în Setări/Profil) |
| **Sportiv (Public)** | `mara.public@gymrpg.ro` | `mara.arena` | **S3** (începe pe `#4`, la 130 XP sub podium `#3`, gata de upgrade la Gold Spartan) |
| **Administrator** | `admin.sorin@gymrpg.ro` | `admin.sorin` | **S4** (detectare anomalie XP la Presă la Picioare & calibrare) |

---

## 3. Script de Prezentare — Cele 4 Scenarii End-to-End

### Scenariul 1 — Sportivul cu Profil Privat în Sala de Fitness (Self-Gamification)
1. Click pe **S1/S2 Sportiv Privat** (`andrei.privat`).
2. În **Acasă (Ecran 1)**: arată modul `Self-Gamification`, streak-ul, misiunile personale și apasă **▶ Începe antrenamentul** pe *Push Day — Piept, Umeri & Triceps*.
3. În **Sesiune Activă (Ecran 2)**:
   * Arată **pre-completarea istorică (`CF4`)** (`Ant: 70 kg × 8`).
   * Crește greutatea la `75 kg` → apare instant badge-ul animat **`⚡ PR +15% Overload!`**.
   * Apasă **`▶ Serie`** (cronometru execuție) și apoi **`Bifează`** → cronometrul comută automat pe **Pauză (90s)**, iar **Harta Anatomică SVG** iluminează live grupa principală în roșu (`Piept 100%`) și grupele secundare în galben (`Umeri 40%`, `Brațe 40%`).
   * Apasă **`↻ Aparat ocupat`** (`CF2`) → înlocuiește exercițiul cu *Împins la aparat (Chest Press)* fără a pierde punctarea pe Piept.
   * *(Opțional — Test Offline `CNF4`)*: în DevTools (`F12`) → **Network** → **`Offline`**, bifează o serie (rămâne salvată local în `localStorage` cu indicator `Offline (buffer activ)`), apoi revino pe `No throttling`.
4. Apasă **🏁 Finalizează antrenamentul** → **Modal Sumar (Ecran 3)** cu XP pe grupe, `PR Overload`, `Cronometru %`, misiuni îndeplinite și insigne simbolice noi → apasă **Vezi Diagrama Radar (Ecran 4)** pentru actualizarea poligonului și vitrina de insigne.

### Scenariul 2 — Colaborarea Sportiv–Antrenor (Diagnostic & Corectare Dezechilibru)
1. *(Pas de confidențialitate)* Loghează-te scurt ca **S2 Antrenor neautorizat (`coach.elena`)** sau **Antrenor Mihai (`coach.mihai`)** → arată că `andrei.privat` **nu apare** în lista de sportivi deoarece are profil `Privat`.
2. Revino ca **S1/S2 Sportiv Privat (`andrei.privat`)** → intră în **Profil & Radar (Ecran 4)** → la secțiunea **Confidențialitate**, apasă **Acordă acces** pentru **Mihai Ionescu** (profilul trece automat pe `Antrenori Selectați`, rămânând ascuns față de public și de `coach.elena`).
3. Loghează-te ca **S2 Antrenor Mihai (`coach.mihai`)** → în **Portalul Antrenorului (Ecran 6)** filtrează **Whitelist** → deschide profilul lui **Andrei Popescu**:
   * Arată **Diagnosticul Obiectiv**, **complianța scăzută la cronometru (~68%)**, **Diagrama Radar (`Curent vs. acum 30 de zile`)** și grupa neglijată evidențiată (**Picioare**).
4. *(Verificare `coach.elena`)*: opțional, arată că `coach.elena` tot nu îl vede (`ProfilePrivacyGuard` respinge cu `403 Forbidden`).
5. Revino ca **Andrei (`andrei.privat`)** → din **Acasă**, apasă **`+ Misiune nouă`** (creează o misiune pe **Picioare**, ex. `2.000 kg`) și pornește șablonul **Corectare Simetrie — Picioare & Spate**, bifează seriile și finalizează → arată creșterea nivelului la Picioare și a **Simetriei Radar** (vizibilă atât la sportiv, cât și la Antrenor Mihai la refresh!).

### Scenariul 3 — Sportivul cu Profil Public în Arena Competitivă (Evoluție în Clasament)
1. Loghează-te ca **S3 Sportiv Public #4 (`alex.arena`)**.
2. Intră în **Arena (Ecran 5)**:
   * Arată că se află pe **locul `#4`**, la doar **121 XP** sub locul `#3` (podium) și comută scurt pe tab-ul **⚖️ Simetrie Radar**.
3. Apasă **▶ Antrenează-te** (sau din Dashboard pornește *Arena Full Power — Push & Legs*) → bifează seriile cu greutăți peste istoric (`PR +15% Overload!`) și finalizează sesiunea.
4. În **Modalul Sumar (Ecran 3)**: evidențiază bannerul **„🏆 Ai urcat de pe locul #4 pe locul #3 (pe podium!)”** + insigna/rama nouă.
5. Apasă **🏆 Vezi Clasamentul** → sportivul apare acum pe **podium (`#3` sau mai sus)** cu indicatorul verde **`▲ +1`** și rama/insigna vizibilă!

### Scenariul 4 — Monitorizare și Calibrare Biomecanică (Administrator)
1. Loghează-te ca **S4 Administrator (`admin.gymrpg`)**.
2. În **Panoul Administratorului (Ecran 7)**:
   * Arată bannerul **⚠️ Anomalii de Balansare XP Detectate** — explicând **de ce** intervine administratorul: *Presa la Picioare (Leg Press)* are `Ci = 1.40` (supraevaluat față de exercițiile compuse), generând un XP mediu/sesiune disproporționat față de media grupei Picioare și distorsionând clasamentele.
3. Apasă **🔧 Calibrează acum** pe *Presa la Picioare*:
   * Demonstrează **cum** calibrează: ajustează slider-ul **`Ci`** din `1.40` → `0.90`, pauza din `60s` → `75s`, bifează grupa secundară **Abdomen (40%)**.
   * Arată **Previzualizarea Live**: silueta SVG aprinde acum `Picioare` (roșu 100%) + `Abdomen` (galben 40%), iar **Simulatorul XP** afișează comparativ scăderea procentuală exactă a XP-ului pentru un set etalon (`200 kg × 10 rep`) *înainte* de salvare.
   * Salvează calibrarea (sesiunile istorice rămân intacte datorită `XpAwardedSnapshot`).
4. *(Opțional)* Apasă **+ Exercițiu** și adaugă un exercițiu nou (ex. *Bulgarian Split Squat*), apoi verifică imediat efectul în sesiunea unui sportiv (noul timp de pauză și harta SVG actualizată).

---

## 4. Testare Automată

### Backend (`xUnit` — 15 teste unitare & end-to-end)
```powershell
cd e:\IngineriaProgramarii\GymRPG\backend
dotnet test GymRPG.sln --verbosity normal
```
Acoperă: formulele `XpCalculationService`, `SymbolicRewardService`, `ProfilePrivacyGuard` (403 vs. Whitelist vs. Public), Strategy Pattern, `DbSeeder` și toate cele 4 scenarii cap-coadă.

### Frontend (`Angular Build` & teste)
```powershell
cd e:\IngineriaProgramarii\GymRPG\frontend
npm run build
```
