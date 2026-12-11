# DESIGN.md — Vizuální a interakční systém

## 1. Architektonický koncept

Vizuální styl navazuje přímo na referenční kartu `IMG_3833.png`:

- **Metafora budovy a dveří**: Server představuje tmavou technologickou budovu a každý port jsou samostatné dveře s číselným štítkem nad zárubní a typickým prvkem na prahu (krabice u FTP, klíč u SSH, unikající heslo `pw:1234` u Telnetu, obálka u SMTP, dotaz `shop.com?` u DNS, bublina `hi!` u HTTP, visací zámek u HTTPS, datový válec u databází, blesk u Redisu, tunel u WireGuardu).
- **Informační ukotvení**:
  - Hlavička nese motto **„jeden server = jedna budova · každý port jsou dveře“**.
  - Orientační lišta / patička připomíná pravidlo **„IP = adresa ulice · port = konkrétní dveře“**.

## 2. Barevná paleta a kontrast

Tmavý břidlicový základ (*dark slate architectural palette*) s přísnou kontrolou čitelnosti a minimálním kontrastem textu **>= 4,5 : 1** (WCAG AA).

| Token | Hodnota | Použití |
|---|---|---|
| `--bg-canvas` | `#0b0e14` | Hlavní pozadí aplikace |
| `--bg-surface` | `#111621` | Karty dveří, pracovní panely |
| `--bg-panel` | `#161c2a` | Zvýšené bloky v Port Labu, modální okna |
| `--bg-hover` | `#1c2436` | Hover a aktivní stavy prvků |
| `--border-subtle` | `rgba(148, 163, 184, 0.16)` | Tenké architektonické linky mřížky a karet |
| `--border-strong` | `rgba(148, 163, 184, 0.34)` | Aktivní vybraná karta, oddělovače |
| `--text-primary` | `#f1f5f9` | Nadpisy, názvy portů, hlavní hodnoty |
| `--text-secondary` | `#cbd5e1` | Vysvětlující texty, popisy kroků |
| `--text-muted` | `#94a3b8` | Kategorie v rohu karty, popisky os a jednotky (kontrast > 5.4:1 na `#111621`) |

### Sémantické barvy kategorií (shodné s `IMG_3833.png`)
- `--cat-files`: `#38bdf8` (azurová — FTP, SMB)
- `--cat-remote`: `#38bdf8` (azurová — SSH, RDP; výjimka nebezpečný Telnet `23` používá `--danger`)
- `--cat-mail`: `#fb923c` (jantarová — SMTP, IMAP, Submission, IMAPS)
- `--cat-network`: `#60a5fa` (modrá — DNS, DHCP, NTP)
- `--cat-web`: `#a3e635` (limetková — HTTP, HTTPS, HTTP-alt)
- `--cat-dev`: `#a3e635` (limetková — Dev server `3000`)
- `--cat-database`: `#a78bfa` (fialová — MySQL, PostgreSQL, MongoDB)
- `--cat-cache`: `#a78bfa` (fialová — Redis)
- `--cat-vpn`: `#2dd4bf` (tyrkysová — WireGuard)

### Bezpečnostní stavy
- `--sec-encrypted`: `#34d399` (zelená — šifrovaný přenos)
- `--sec-starttls`: `#fbbf24` (žlutooranžová — podmíněné povýšení na TLS)
- `--sec-internal`: `#c084fc` (světle fialová — určeno pro interní síť / localhost)
- `--sec-plaintext` / `--danger`: `#f87171` (červená — nešifrovaný přenos / únik citlivých dat)

## 3. Typografie a číselná disciplína

- **Základní písmo (Sans)**: `'IBM Plex Sans', 'Segoe UI', system-ui, -apple-system, sans-serif`
- **Technické písmo (Mono)**: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
- **Zarovnání čísel**: Všechna čísla portů (`21`, `443`, `51820`), hodnoty propustnosti, latence a čítače pokroku používají `font-variant-numeric: tabular-nums`, aby sloupce a karty působily klidně a přesně.

## 4. Pravidla proti vizuálnímu klišé a nulové externí požadavky

1. **Žádný font Inter**: Nesmí být použit ani v CSS, ani v inline stylech.
2. **Žádné gradientové nadpisy**: Hlavní nadpis nepoužívá fialovo-modré ani duhové textové gradienty (`background-clip: text`). Číslo `15` / `21` v nadpisu nese čistý akcent `--cat-web` a zbytek nadpisu `--text-primary` po vzoru `IMG_3833.png`.
3. **Žádné neonové svítící rámečky**: Dlaždice portů nemají rozmazaný neonový `box-shadow` glow. Vizuální důraz tvoří pevný 1px okraj, přesné zvýraznění rohu a ilustrace dveří se směrovým světlem uvnitř zárubně.
4. **Žádné pulzující tečky nad nadpisem**: Nepoužívají se dekorativní blikající indikátory stavu bez reálného významu.
5. **Nula externích síťových požadavků**:
   - Žádné vzdálené Google Fonts, CDN skripty, ikony ani externí obrázky.
   - `index.html` používá vlastní inline SVG datovou ikonu (`favicon`).
   - Veškeré dveře, ikonografie i živá vizualizace paketů používají výhradně lokální inline SVG a HTML5 `<canvas>`.

## 5. Komponentová anatomie a rozvržení

### Dlaždice portu (Door Card)
Vychází z poměru a rozložení karty v `IMG_3833.png`:
- **Horní řádek**: Velké tučné mono číslo portu (`tabular-nums`) vlevo v barvě kategorie (u Telnetu `23` výstražná červená), vpravo drobný štítek kategorie a indikátor splnění úkolu.
- **Název & popis**: Název služby (`FTP`, `SSH`, `HTTPS`…), stručný technický štítek protokolu/bezpečnosti (`TCP · encrypted`) a jednořádkový popis funkce.
- **Vizuál dveří**: Stylizovaná architektonická záruběň s číselnou tabulkou portu a unikátní ilustrací `DoorVisualKind` (krabice, klíč, `pw:1234`, obálka, `shop.com?`, `hi!`, zámek, ozubené kolo, datový válec, obrazovka, blesk, boční okno, IP štítek, hodiny, sdílená složka, zabezpečená obálka, VPN tunel).

### Pracovní plocha (Desktop & Mobil)
- **Desktop (`>= 1100px`)**: Dvouproudé rozložení — levá sekce obsahuje přepínač `15 / 21`, vyhledávání, filtry a mřížku dveří (3 sloupce pro věrný dojem ze snímku); pravá sekce zobrazuje fixovaný nebo plynule navázaný **Port Lab** s hlavičkou vybraného portu, tlačítkem pro srovnání dvojic a 4 přepínatelnými záložkami.
- **Mobil (`390px`) a tablet**: Jednosloupcový tok bez horizontálního scrollu, pohodlné dotykové plochy (`>= 44px`), kompaktní přepínač záložek a modální okno pro srovnání s bezpečným uzavřením přes `Escape` i tlačítko zavření.
- **Přístupnost**: Jednoznačná sémantika (`button`, `role="tablist"`, `role="tab"`, `aria-selected`, `role="dialog"`, `aria-modal="true"`), zřetelný `:focus-visible` obrys a plná podpora ovládání klávesnicí.
