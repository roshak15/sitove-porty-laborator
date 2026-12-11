# PRODUCT.md — Síťové porty: Interaktivní laboratoř

## 1. Vize a cílová skupina

**Síťové porty — interaktivní laboratoř** (`network-ports-lab`) je výuková webová aplikace pro studenty českých středních IT škol (SOŠ/SPŠ) a prvních ročníků technických vysokých škol. Staví na vizuální a prostorové metafoře z referenční karty `IMG_3833.png`:

- **„jeden server = jedna budova · každý port jsou dveře“**
- **„IP = adresa ulice · port = konkrétní dveře“**

Místo pasivní tabulky čísel si student každou síťovou službu „otevře“, otestuje její chování za firewallem a při ztrátě paketů, podívá se na odposlech provozu na síťovém kabelu (*wire view*) a projde si krok za krokem úvodní domluvu komunikace (*handshake*).

## 2. Jazyk a pedagogické zásady

- **Jazyk rozhraní**: Přirozená, přesná čeština na úrovni učitele počítačových sítí.
- **Práce s anglickými pojmy**: Odborné anglické výrazy se nezatajují, ale při prvním výskytu a v kontextu se srozumitelně vysvětlují:
  - *plain text* — nešifrovaný prostý text čitelný při odposlechu
  - *handshake* — úvodní domluva parametrů spojení před přenosem dat
  - *packet* — samostatný síťový blok dat (paket) putující sítí
  - *throughput* — skutečná dosažená datová propustnost (nejen papírová rychlost linky)
  - *RTT* (*Round-Trip Time*) — doba odezvy tam a zpět mezi klientem a serverem
  - *firewall* — síťová brána rozhodující, které dveře jsou otevřené, zavřené nebo skrytě filtrované

## 3. Rozsah portů a režimy zobrazení (15 / 21)

Aplikace obsahuje **21 detailně zpracovaných síťových portů** rozdělených přepínačem rozsahu (`15 / 21`):

### Základní sada (Core 15 — přesná shoda s `IMG_3833.png`)
| Port | Služba | Kategorie | Výchozí bezpečnost | Podstata pro studenty |
|---:|---|---|---|---|
| `21` | **FTP** | `files` (Soubory) | *plain text* | Přenos souborů bez šifrování; heslo i data jdou otevřeně. |
| `22` | **SSH** | `remote` (Vzdálený přístup) | *encrypted* | Šifrovaný vzdálený terminál a základ pro SFTP/SCP. |
| `23` | **Telnet** | `remote` (Vzdálený přístup) | *plain text* | Zastaralý vzdálený přístup v prostém textu — nutno se vyhnout. |
| `25` | **SMTP** | `mail` (Pošta) | *starttls* / nešifrovaný základ | Předávání e-mailů mezi poštovními servery. |
| `53` | **DNS** | `network` (Síťová jádra) | *plaintext* (UDP/TCP) | Překlad doménových jmen (`shop.com`) na IP adresy. |
| `80` | **HTTP** | `web` (Web) | *plain text* | Klasický web bez šifrování; obsah i formuláře lze číst. |
| `143` | **IMAP** | `mail` (Pošta) | *starttls* / prostý základ | Synchronizace a čtení pošty přímo na serveru. |
| `443` | **HTTPS** | `web` (Web) | *encrypted* | Šifrovaný web přes TLS — dnešní výchozí standard. |
| `3000` | **Dev server** | `dev` (Vývoj) | *internal* / *plain text* | Vývojářská konvence (Node/React), ne standardní IANA služba. |
| `3306` | **MySQL** | `database` (Databáze) | *internal* | Výchozí port MySQL / MariaDB — neotevírat veřejně do internetu. |
| `3389` | **RDP** | `remote` (Vzdálený přístup) | *encrypted* | Vzdálená plocha Windows; bez VPN/brány častý cíl útoků na hesla. |
| `5432` | **PostgreSQL** | `database` (Databáze) | *internal* | Výchozí port relační databáze PostgreSQL. |
| `6379` | **Redis** | `cache` (Mezipaměť) | *internal* / *plain text* | Rychlá paměťová mezipaměť; v základu bez autentizace a šifrování. |
| `8080` | **HTTP-alt** | `web` (Web) | *internal* / *plain text* | „Boční dveře“ pro proxy, testovací webové aplikace a kontejnery. |
| `27017` | **MongoDB** | `database` (Databáze) | *internal* | Výchozí port dokumentové databáze MongoDB. |

### Rozšířená výuková sada (+6 klíčových portů pro celkem 21)
| Port | Služba | Kategorie | Výchozí bezpečnost | Podstata pro studenty |
|---:|---|---|---|---|
| `67` | **DHCP** | `network` (Síťová jádra) | *plaintext* (UDP) | Automatické přidělování IP adresy, masky a brány v síti. |
| `123` | **NTP** | `network` (Síťová jádra) | *plaintext* (UDP) | Synchronizace přesného času (klíčové pro TLS certifikáty a logy). |
| `445` | **SMB** | `files` (Soubory) | *encrypted* / *internal* | Sdílení souborů a tiskáren v LAN (Windows/Samba); nebezpečné do WAN. |
| `587` | **SMTP Submission** | `mail` (Pošta) | *starttls* | Odesílání pošty z poštovního klienta na server s ověřením a TLS. |
| `993` | **IMAPS** | `mail` (Pošta) | *encrypted* | Čtení e-mailů přes IMAP přímo zabalené v šifrovaném TLS tunelu. |
| `51820` | **WireGuard** | `vpn` (VPN & Tunel) | *encrypted* | Moderní rychlý UDP VPN tunel chránící celý provoz mezi sítěmi. |

## 4. Hlavní funkce a interaktivní moduly

### 4.1 Přehledová budova portů (Mřížka dveří + vyhledávání a filtry)
- Přepínač rozsahu **15 základních / 21 všech portů**.
- Okamžité vyhledávání podle čísla portu, zkratky, názvu či popisu.
- Filtrování podle kategorie (`Soubory`, `Vzdálený přístup`, `Pošta`, `Síťová jádra`, `Web`, `Vývoj`, `Databáze`, `Mezipaměť`, `VPN & Tunel`) a podle bezpečnosti (`Šifrovaný`, `Prostý text`, `STARTTLS`, `Interní`).
- Jasné označení již vyřešených portů podle výsledků z ověřovacích úkolů.

### 4.2 Port Lab — 4 interaktivní záložky pro vybraný port
1. **Průchodnost & Firewall**:
   - Nastavení stavu firewallu: `Otevřený (open)`, `Zavřený (closed — vrací RST/ICMP odmítnutí)` a `Filtrovaný (filtered — tiše zahazuje pakety až do timeoutu)`.
   - Posuvníky pro šířku pásma linky (`Mbps`), latenci (`ms`), ztrátovost paketů (`%`) a velikost přenášených dat (`KB`).
   - Výstupní telemetrie: skutečná propustnost (`effectiveMbps`), reálné `RTT`, míra doručení i retransmisí, doba úvodní domluvy (`handshakeTimeMs`), celkový čas přenosu, stavový kód (`ESTABLISHED`, `CONNECTION_REFUSED`, `TIMEOUT_DROPPED`), slovní diagnóza a živá animovaná vizualizace toku paketů.
2. **Odposlech sítě (Wire View)**:
   - Zobrazuje, co vidí útočník na síti (*na kabelu*) oproti tomu, co posílá aplikace.
   - Zvýrazňuje viditelná metadata (IP adresy, cílový port, SNI u TLS), citlivé úniky u *plain text* protokolů (např. heslo `pw:1234` u Telnetu nebo příkaz `PASS` u FTP) a konkrétní obranné doporučení.
3. **Krokování komunikace (Handshake Stepper)**:
   - Interaktivní procházení jednotlivých kroků komunikace klient ↔ server (`SYN`, `SYN-ACK`, `ACK`, `ClientHello`, `DORA` u DHCP, `4-way handshake` u TLS/SSH atd.) včetně směru přenosu, stavového štítku šifrování a vysvětlení významu každého kroku.
4. **Ověřovací úkol (Quiz)**:
   - Praktická otázka navázaná na reálnou situaci správy sítě nebo bezpečnosti daného portu.
   - Okamžité vyhodnocení, výklad správné odpovědi a uložení splnění portu do `localStorage`.

### 4.3 Srovnávací modál (Comparison Modal)
- Umožňuje otevřít srovnání klíčových dvojic portů bok po boku (např. `22 SSH vs. 23 Telnet`, `80 HTTP vs. 443 HTTPS`, `21 FTP vs. 22 SSH/SFTP`, `25 SMTP vs. 587 Submission`, `143 IMAP vs. 993 IMAPS`, `3000 Dev vs. 8080 HTTP-alt`, `53 DNS vs. 67 DHCP`, `3306 MySQL vs. 5432 PostgreSQL`) s jasným shrnutím hlavního rozdílu a praktickým závěrem pro studenty.

### 4.4 Ukládání pokroku a samostatné spuštění
- Pokrok zvládnutých portů se ukládá do `localStorage` pod verzovaným klíčem s bezpečným ošetřením neplatných dat a možností resetu.
- Aplikace nevyžaduje žádný backend ani připojení k internetu — v režimu `build:singlefile` se sestaví do jediného HTML souboru použitelného i offline ve školní učebně.
