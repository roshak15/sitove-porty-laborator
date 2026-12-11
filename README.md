# Síťové porty — interaktivní laboratoř pro studenty

Interaktivní webová aplikace pro studenty středních IT škol (SOŠ/SPŠ) a prvních ročníků VŠ, která převádí tabulky síťových portů do vizuální metafory:

> **Jeden server = jedna budova · každý port jsou dveře.**  
> **IP = adresa ulice · port = konkrétní dveře.**

Student si v přehledném dashboardu vybere libovolný z **21 síťových portů** (přepínatelných mezi **15 základními porty** z předlohy a **rozšířenou sadou 21 portů**), po kliknutí otevře interaktivní laboratoř (`PortLabModal`) se simulací průchodnosti, pravidly firewallu, odposlechem sítě, krokováním handshake i ověřovacím úkolem a může porovnávat bezpečnostní dvojice portů bok po boku.

---

## Hlavní funkce aplikace

- **Dashboard dveří (`15` / `21` portů):**
  - **Základních 15:** `21 FTP`, `22 SSH`, `23 Telnet`, `25 SMTP`, `53 DNS`, `80 HTTP`, `143 IMAP`, `443 HTTPS`, `3000 Dev server`, `3306 MySQL`, `3389 RDP`, `5432 PostgreSQL`, `6379 Redis`, `8080 HTTP-alt`, `27017 MongoDB`.
  - **Rozšířených +6:** `67 DHCP`, `123 NTP`, `445 SMB`, `587 SMTP Submission`, `993 IMAPS`, `51820 WireGuard`.
  - Okamžité vyhledávání a filtrování podle kategorie, transportního protokolu (`TCP` / `UDP`) i úrovně zabezpečení (*Šifrované*, *Plain text*, *STARTTLS*, *Interní*).
- **Laboratoř portu (`PortLabModal`) se 4 moduly:**
  1. **Průchodnost & Firewall:** živá `<canvas>` vizualizace toku paketů (`Klient → Síť → Firewall → Server`), přepínání stavu dveří (`Otevřený`, `Zavřený — RST/ICMP`, `Filtrovaný — tichý DROP`), posuvníky pro šířku pásma (`Mbps`), jednosměrnou latenci (`ms`), ztrátovost paketů (`%`) a objem dat (`KB`), živý graf vývoje propustnosti a česká diagnostika úzkých hrdel.
  2. **Odposlech sítě (*Packet Sniffer*):** přepínač útočníka na společné Wi-Fi/LAN ukazuje rozdíl mezi tím, co odesílá aplikace, a tím, co je viditelné na síti (*plain text* vs. šifrování + metadata hlaviček a SNI).
  3. **Krokování komunikace (*Handshake Stepper*):** interaktivní sekvenční diagram `Klient ↔ Server` s automatickým přehráváním i ručním krokováním.
  4. **Ověřovací úkol:** scénářová otázka s okamžitým výkladem a bezpečným ukládáním splněných portů do `localStorage`.
- **Porovnání dvojic (`ComparisonModal`):** 7 kurátorovaných dvojic (např. `23 Telnet ↔ 22 SSH`, `80 HTTP ↔ 443 HTTPS`, `25 SMTP ↔ 587 SMTP Submission`) se sdílenými posuvníky parametrů linky a náhledem odposlechu.
- **Plně offline / CSP-safe build:** nula externích CDN, nulové externí požadavky, export do jediného přenosného HTML souboru (`dist-single/index.html`).

---

## Rychlý start a npm skripty

Požadavky: Node.js 20+ a npm.

```bash
# Instalace závislostí
npm install

# Vývojový server s HMR
npm run dev

# Kontrola typů TypeScript (tsc --noEmit)
npm run typecheck

# Unit testy simulačního enginu a bezpečného úložiště (Vitest)
npm test

# Standardní produkční build (dist/)
npm run build

# Samostatný single-file offline build (dist-single/index.html)
npm run build:singlefile

# Lokální náhled buildu na http://127.0.0.1:4173
npm run preview
```

---

## Struktura projektu

```text
network-ports-lab/
├── index.html                    # Vstupní HTML (inline SVG favicon, bez externích CDN)
├── package.json                  # Skripty a závislosti (React 19, Vite 8, TS, Vitest, Playwright CLI)
├── tsconfig.json                 # Přísná konfigurace TypeScriptu (strict: true)
├── vite.config.ts                # Standardní Vite build konfigurace
├── vite.singlefile.config.ts     # Export do jediného offline HTML (vite-plugin-singlefile)
├── PRODUCT.md                    # Produktová specifikace a pedagogické zásady
├── DESIGN.md                     # Designový systém, paleta, typografie a anti-slop pravidla
├── README.md                     # Tento přehled projektu
├── docs/
│   └── ARCHITECTURE.md           # Technická architektura, datové schéma a stavové modely
├── .agents/
│   └── skills/                   # Nainstalované Antigravity workspace skilly
│       ├── impeccable/           # pbakaus/impeccable (design audit & copywriting)
│       ├── playwright-cli/       # microsoft/playwright-cli (E2E testování v prohlížeči)
│       └── cbh-*/                # elementalsouls/Claude-BugHunter (bezpečnostní audit)
└── src/
    ├── main.tsx                  # React entry point
    ├── App.tsx                   # Kořenový stav aplikace (15/21, filtry, modály, pokrok)
    ├── types/
    │   └── port.ts               # Sdílené TS kontrakty (PortDefinition, SimulationParams...)
    ├── data/
    │   ├── ports.ts              # 21 kompletně zpracovaných portů a CATEGORY_LABELS
    │   └── comparisons.ts        # 7 srovnávacích dvojic (COMPARISON_PAIRS)
    ├── engine/
    │   ├── throughput.ts         # Fyzikální model průchodnosti a firewallu (simulatePortTraffic)
    │   └── throughput.test.ts    # Unit testy datové integrity, fyziky a storage guardů
    ├── utils/
    │   └── storage.ts            # Bezpečné čtení a zápis do localStorage
    ├── styles/
    │   ├── tokens.css            # Sémantické CSS proměnné barev, typografie a mezer
    │   └── app.css               # Responzivní styly dashboardu, karet, modálů a formulářů
    └── components/
        ├── accent.ts             # Bezpečné mapování CSS tokenů na hex barvy pro SVG/Canvas
        ├── Icons.tsx             # Inline vektorové ikony UI (bez externích ikonových sad)
        ├── HeaderBar.tsx         # Hlavička s přepínačem 15/21, počítadlem pokroku a srovnáním
        ├── FilterBar.tsx         # Hledání a filtry kategorií, transportu a bezpečnosti
        ├── DoorIllustration.tsx  # SVG ilustrace dveří serveru pro 18 vizuálních motivů a stavy
        ├── PortCard.tsx          # Karta portu na hlavním dashboardu
        ├── PortLabModal.tsx      # Přístupný dialog se 4 záložkami laboratoře portu
        ├── ThroughputSimulator.tsx # Canvas simulace paketů, firewall, posuvníky a sparkline
        ├── SnifferPanel.tsx      # Interaktivní přepínač pasivního odposlechu
        ├── HandshakeStepper.tsx  # Krokovací sekvenční diagram komunikace
        ├── MiniQuizPanel.tsx     # Ověřovací mini-úkol s vyhodnocením
        └── ComparisonModal.tsx   # Srovnání vybrané dvojice portů bok po boku
```

---

## Jak přidat nový port nebo srovnávací dvojici

1. **Kontrola kontraktu:** V [src/types/port.ts](src/types/port.ts) zkontrolujte existující typy `PortCategory`, `DoorVisualKind`, `SecurityLevel` a `PortDefinition`.
2. **Přidání portu do `PORTS`:** Do pole `PORTS` v [src/data/ports.ts](src/data/ports.ts) vložte nový objekt `PortDefinition` (včetně 4–6 kroků `handshake`, minimálně 2 rámců `sniffer.frames` a jedné `quiz` otázky). Zachovejte řazení podle čísla portu a jedinečné `id` splňující regulární výraz `^[a-z0-9_-]{1,64}$`.
3. **Přidání dvojice do `COMPARISON_PAIRS`:** V [src/data/comparisons.ts](src/data/comparisons.ts) zadejte `leftPortId` a `rightPortId` odkazující na existující `id` v `PORTS`.
4. **Aktualizace testů a ověření:** V [src/engine/throughput.test.ts](src/engine/throughput.test.ts) aktualizujte očekávaný počet portů/dvojic a spusťte:
   ```bash
   npm run typecheck && npm test && npm run build && npm run build:singlefile
   ```

---

## Kvalitativní a bezpečnostní brány (`.agents/skills/`)

Projekt integruje tři specializované sady skillů uložené v `.agents/skills/`:

- **Impeccable (`pbakaus/impeccable`):** detekce vizuálního klišé a kontrastních či typografických vad na zdrojovém kódu i na živém preview serveru:
  ```bash
  npx -y impeccable detect src/
  npx -y impeccable detect http://127.0.0.1:4173
  ```
- **Claude-BugHunter (`elementalsouls/Claude-BugHunter`):** metodika bezpečnostní kontroly XSS/DOM sinků (`cbh-hunt-xss`, `cbh-hunt-dom`, `cbh-hunt-html-injection`), ochrany proti clickjackingu a SPA únikům (`cbh-hunt-clickjacking`, `cbh-hunt-spa-api`) a přesnosti síťových/TLS vysvětlení (`cbh-hunt-tls-network`).
- **Playwright CLI (`microsoft/playwright-cli`):** prohlížečové E2E testování proti preview serveru i proti samostatnému `dist-single/index.html` s ověřením nulových chyb konzole a nulových externích požadavků:
  ```bash
  npx playwright-cli --help
  ```

Další detaily technické architektury a schémata najdete v [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), produktové specifikaci [PRODUCT.md](PRODUCT.md) a designovém manuálu [DESIGN.md](DESIGN.md).
