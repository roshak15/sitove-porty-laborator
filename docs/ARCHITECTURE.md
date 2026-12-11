# Architektura a schéma aplikace (`network-ports-lab`)

Tento dokument popisuje vnitřní strukturu aplikace **Síťové porty — interaktivní laboratoř**, její datový model, stavový mechanismus simulačního enginu, bezpečnostní záruky i postup sestavení do offline HTML artefaktu.

---

## 1. Architektura vrstev a komponent

Aplikace je navržena jako čistě klientská jedno-stránková aplikace (SPA) bez backendu a bez externích síťových volání. Všechny vrstvy sdílejí striktní TypeScript kontrakty z [src/types/port.ts](file:///home/antigravity/network-ports-lab/src/types/port.ts).

```mermaid
flowchart TD
    Types["Doménové typy: src/types/port.ts"] --> DataPorts["Katalog 21 portů: src/data/ports.ts"]
    Types --> DataPairs["7 srovnávacích dvojic: src/data/comparisons.ts"]
    Types --> Engine["Simulační engine: simulatePortTraffic v src/engine/throughput.ts"]

    DataPorts --> App["Kořenový stav: src/App.tsx"]
    DataPairs --> CompModal["ComparisonModal.tsx"]
    Storage["Bezpečné úložiště: src/utils/storage.ts"] --> App

    App --> Header["HeaderBar.tsx (15/21, pokrok, srovnání)"]
    App --> Filter["FilterBar.tsx (hledání, kategorie, TCP/UDP, bezpečnost)"]
    App --> Grid["Mřížka karet: PortCard.tsx + DoorIllustration.tsx"]
    App --> LabModal["PortLabModal.tsx (dialog laboratoře portu)"]
    App --> CompModal

    LabModal --> SimTab["ThroughputSimulator.tsx (Canvas + firewall + graf)"]
    LabModal --> SniffTab["SnifferPanel.tsx (app vs. wire náhled)"]
    LabModal --> StepTab["HandshakeStepper.tsx (Klient vs. Server kroky)"]
    LabModal --> QuizTab["MiniQuizPanel.tsx (ověřovací úkol)"]

    Engine --> SimTab
    Engine --> CompModal
    QuizTab --> App

    App --> BuildStd["vite.config.ts -> dist/ (produkční web)"]
    App --> BuildSingle["vite.singlefile.config.ts -> dist-single/index.html (offline artefakt)"]
```

### Rozdělení odpovědností
- **Datová vrstva (`src/data/`):** Statické, typově kontrolované pole `PORTS` (21 portů seřazených podle čísla portu) a `COMPARISON_PAIRS` (7 výukových dvojic).
- **Výpočetní vrstva (`src/engine/throughput.ts`):** Čistá funkce [`simulatePortTraffic`](file:///home/antigravity/network-ports-lab/src/engine/throughput.ts#L5-L135) bez vedlejších efektů, která z parametrů linky a vlastností portu spočítá deterministické metriky a českou diagnózu.
- **Vrstva persistence (`src/utils/storage.ts`):** Funkce [`loadSolvedPorts`](file:///home/antigravity/network-ports-lab/src/utils/storage.ts#L52-L64), [`saveSolvedPort`](file:///home/antigravity/network-ports-lab/src/utils/storage.ts#L66-L81) a [`resetSolvedPorts`](file:///home/antigravity/network-ports-lab/src/utils/storage.ts#L83-L93) chráněné proti znečištění prototypu i výpadkům `localStorage`.
- **Prezentační vrstva (`src/components/`):** Přístupné komponenty s podporou klávesnice (`Escape`, `role="dialog"`, `role="tablist"`), responzivním rozvržením (`1440px` desktop až `390px` mobil) a plynulou `<canvas>` animací respektující `prefers-reduced-motion`.

---

## 2. Datové schéma (`src/types/port.ts`)

Každý protokol v katalogu nese kompletní výukový profil: metadata pro filtrování, parametry pro fyzikální simulaci, sekvenci kroků pro `HandshakeStepper`, rámce pro `SnifferPanel` a jednu scénářovou otázku pro `MiniQuizPanel`.

```mermaid
erDiagram
    PortDefinition ||--|{ HandshakeStep : "obsahuje 4-6 kroků"
    PortDefinition ||--|| SnifferConfig : "má konfiguraci odposlechu"
    SnifferConfig ||--|{ SnifferFrame : "obsahuje 2-4 rámce"
    PortDefinition ||--|| QuizQuestion : "má 1 ověřovací úkol"
    PortDefinition ||--o{ ComparisonPair : "levý nebo pravý port"
    PortDefinition ||--o{ SimulationMetrics : "vstup pro simulaci"
    SimulationParams ||--|| SimulationMetrics : "řídí výpočet"

    PortDefinition {
        string id
        number port
        string name
        string fullName
        PortCategory category
        string categoryLabel
        boolean inCore15
        TransportProtocol transport
        SecurityLevel security
        string securityLabel
        string tagline
        string realWorldExample
        string dangerCallout
        DoorVisualKind visualKind
        string accentToken
        number defaultRttOverheadMs
        number protocolOverheadPct
        number baseMaxMbps
    }

    HandshakeStep {
        string id
        string direction
        string label
        string protocolTag
        string summary
        string detail
        boolean encrypted
    }

    SnifferConfig {
        string intro
        string_array visibleMetadata
        string defenseAdvice
    }

    SnifferFrame {
        string direction
        string appView
        string wireView
        boolean sensitive
        string note
    }

    QuizQuestion {
        string prompt
        string_array options
        number correctIndex
        string explanation
    }

    ComparisonPair {
        string id
        string title
        string subtitle
        string leftPortId
        string rightPortId
        string keyDifference
        string studentTakeaway
    }

    SimulationParams {
        FirewallState firewall
        number bandwidthMbps
        number latencyMs
        number packetLossPct
        number payloadKB
    }

    SimulationMetrics {
        number effectiveMbps
        number effectiveRttMs
        number deliveryRatePct
        number retransmitRatePct
        number handshakeTimeMs
        number_or_null transferTimeMs
        string statusCode
        string statusLabel
        string diagnosis
    }
```

### Schéma lokálního úložiště (`localStorage`)

| Položka | Hodnota / Pravidlo |
|---|---|
| Klíč | `network-ports-lab:solved-ports:v1` |
| Formát | JSON pole řetězců (ID vyřešených portů, např. `["telnet-23", "https-443"]`) |
| Validace ID | Pouze znaky `/^[a-z0-9_-]{1,64}$/i`, kontrola proti `PORTS` (`validIds`) a deduplikace přes `Set` |
| Ochrana klíčů | `FORBIDDEN_KEYS` odmítá `__proto__`, `constructor`, `prototype`, `toString`, `valueOf`, `hasOwnProperty` |
| Odolnost při chybách | Přístup i `JSON.parse` běží v `try/catch`; při poškozeném JSON nebo blokovaném úložišti vrací `[]` bez pádu |

---

## 3. Stavový model firewallu a fyzika simulace

Výpočetní model v [src/engine/throughput.ts](file:///home/antigravity/network-ports-lab/src/engine/throughput.ts) převádí nastavení firewallu (`open`, `closed`, `filtered`) a parametry linky na reálné síťové chování.

```mermaid
stateDiagram-v2
    [*] --> Otevreny_Open : "Výchozí stav dveří (ALLOW)"
    Otevreny_Open --> Zavreny_Closed : "Firewall: Zavřený"
    Otevreny_Open --> Filtrovany_Filtered : "Firewall: Filtrovaný"
    Zavreny_Closed --> Otevreny_Open : "Firewall: Otevřený"
    Zavreny_Closed --> Filtrovany_Filtered : "Firewall: Filtrovaný"
    Filtrovany_Filtered --> Otevreny_Open : "Firewall: Otevřený"
    Filtrovany_Filtered --> Zavreny_Closed : "Firewall: Zavřený"

    state Otevreny_Open {
        [*] --> SpojeniNavazano
        SpojeniNavazano : "statusCode = ESTABLISHED"
        SpojeniNavazano : "TCP: pokles cwnd při ztrátě + BDP při vysoké latenci"
        SpojeniNavazano : "UDP: bez retransmisí, přímá ztráta paketů"
    }

    state Zavreny_Closed {
        [*] --> OdmitnutoOkamzite
        OdmitnutoOkamzite : "statusCode = CONNECTION_REFUSED"
        OdmitnutoOkamzite : "effectiveMbps = 0, effectiveRttMs = 2 * latencyMs"
        OdmitnutoOkamzite : "Server vrací TCP RST nebo ICMP Port Unreachable"
    }

    state Filtrovany_Filtered {
        [*] --> TicheZahozeni
        TicheZahozeni : "statusCode = TIMEOUT_DROPPED"
        TicheZahozeni : "effectiveMbps = 0, effectiveRttMs = 0"
        TicheZahozeni : "Tichý DROP na firewallu, timeout >= 3000 ms"
    }
```

### Matematický model v `simulatePortTraffic`

1. **Uzavřený port (`closed`):** Propustnost je `0 Mbps`, `transferTimeMs = null`, ale klient dostane okamžitou odpověď (`TCP RST` u TCP nebo `ICMP Port Unreachable` u UDP) za `rttMs = max(1, round(latencyMs * 2))`.
2. **Filtrovaný port (`filtered`):** Propustnost je `0 Mbps`, `effectiveRttMs = 0`, `transferTimeMs = null` a klient čeká na vypršení časového limitu `timeoutMs = max(3000, round(latencyMs * 12))`.
3. **Otevřený port (`open`):**
   - **Základní RTT:** `baseRtt = max(2, latencyMs * 2 + port.defaultRttOverheadMs)`.
   - **Počet kol handshake (`handshakeRounds`):**
     - `0 RTT`: bezstavové UDP služby (`53 DNS`, `67 DHCP`, `123 NTP`).
     - `1 RTT`: `51820 WireGuard` (1-RTT Noise handshake) a nešifrovaný / interní TCP provoz.
     - `2 RTT`: šifrovaný nebo `STARTTLS` TCP provoz (TCP 3-way + TLS/SSH vyjednávání).
   - **Dopad ztrátovosti paketů (`lossFrac = packetLossPct / 100`):**
     - **Čisté UDP (`port.transport === 'UDP'`):** `retransmitRatePct = 0`, `deliveryRatePct = 100 - packetLossPct`, `lossScale = 1 - lossFrac`, `rttAttenuation = 1`.
     - **TCP a duální protokoly:** `lossScale = 1 / (1 + 2.8 * sqrt(lossFrac) * max(0.5, latencyMs / 35))`, `retransmitRatePct = min(45, packetLossPct * 1.4)`, `deliveryRatePct = max(20, 100 - packetLossPct * 0.35)` a BDP útlum `rttAttenuation = 1 / (1 + max(0, latencyMs - 15) / 450)`.
   - **Efektivní propustnost a čas přenosu:**
     - `effectiveMbps = min(bandwidthMbps, port.baseMaxMbps) * max(0.15, 1 - port.protocolOverheadPct / 100) * lossScale * rttAttenuation`
     - `transferTimeMs = (payloadKB * 8) / effectiveMbps + handshakeTimeMs` (přenos dat v kilobitech dělený rychlostí v Mbps dává milisekundy + doba handshake).

---

## 4. Průběh interakce studenta (Sekvenční diagram)

```mermaid
sequenceDiagram
    actor Student
    participant App as "App.tsx (Dashboard)"
    participant Lab as "PortLabModal.tsx"
    participant Sim as "ThroughputSimulator.tsx"
    participant Engine as "simulatePortTraffic"
    participant Quiz as "MiniQuizPanel.tsx"
    participant Store as "storage.ts (localStorage)"

    Student->>App: "Klikne na kartu portu (např. :23 Telnet)"
    App->>Lab: "Otevře modální okno vybraného portu"
    Lab->>Sim: "Zobrazí výchozí záložku Průchodnost a Firewall"
    Sim->>Engine: "simulatePortTraffic(port, DEFAULT_PARAMS)"
    Engine-->>Sim: "Vrátí metriky (93.91 Mbps, ESTABLISHED)"
    Sim-->>Student: "Animuje pakety na canvasu a zobrazí KPI"

    Student->>Sim: "Přepne firewall na DROP nebo zvýší ztrátovost"
    Sim->>Engine: "Přepočet metrik podle nových parametrů"
    Engine-->>Sim: "TIMEOUT_DROPPED nebo pokles cwnd a retransmise"
    Sim-->>Student: "Aktualizuje dveře, graf sparkline a diagnózu"

    Student->>Lab: "Přepne na Odposlech / Krokování / Ověřovací úkol"
    Student->>Quiz: "Vybere správnou odpověď v mini-úkolu"
    Quiz->>App: "onMarkSolved(port.id)"
    App->>Store: "saveSolvedPort(port.id, validIds)"
    Store-->>App: "Aktualizovaný seznam splněných portů"
    App-->>Student: "Zvýší čítač X / 21 procvičeno a označí kartu"
```

---

## 5. Bezpečnostní a offline architektura

- **Nulové externí požadavky:** V `index.html`, CSS i TypeScript kódu nejsou žádné externí fonty, CDN skripty, externí obrázky ani telemetrie. Všechny ikony a dveře jsou inline SVG, písmo využívá lokální systémové fonty (`IBM Plex Sans` / `Segoe UI` / `system-ui` a `JetBrains Mono` / `ui-monospace` — bez použití fontu `Inter`).
- **Ochrana proti XSS a DOM injekcím:** Aplikace nikde nepoužívá `dangerouslySetInnerHTML`, `innerHTML`, `eval` ani dynamické `javascript:` odkazy; vstupy z vyhledávacího pole i `localStorage` jsou přísně validovány a vykreslovány pouze jako React textové uzly.
- **Dvojí distribuce (`vite.config.ts` vs. `vite.singlefile.config.ts`):** Standardní webový build generuje optimalizované chunky do `dist/`, zatímco `npm run build:singlefile` pomocí `vite-plugin-singlefile` zabalí celý JavaScript i CSS přímo do jediného HTML souboru `dist-single/index.html` pro snadné rozdání studentům i offline použití bez serveru.
