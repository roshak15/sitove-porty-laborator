import type { ChainPreset, DetectiveCase, RequestChainNode } from '../types/lab'

export const REQUEST_CHAIN_NODES: RequestChainNode[] = [
  {
    portId: 'dhcp-67',
    stepNumber: 1,
    shortTitle: 'Získání IP adresy',
    roleSummary: 'Počítač dostane vlastní IP, masku, bránu a adresu DNS serveru.',
    okLatencyMs: 18,
    degradedLatencyMs: 240,
    okDetail: 'Klient získal IP 192.168.10.42, bránu a DNS 198.51.100.53 (proces DORA).',
    degradedDetail: 'DHCP odpovědělo až na opakovaný pokus po ztrátě broadcast paketů (+240 ms).',
    closedError: {
      code: 'APIPA 169.254.x.x',
      title: 'Síťová karta nedostala IP adresu',
      explanation:
        'DHCP služba spojení odmítla (ICMP Port Unreachable). Počítač si musel nastavit nouzovou adresu 169.254.x.x a do internetu se vůbec nedostane.',
      cliCommand: '$ ip -4 addr show wlan0',
      cliOutput: 'inet 169.254.83.14/16 scope link noprefixroute wlan0  # žádná výchozí brána',
    },
    filteredError: {
      code: 'ERR_NETWORK_TIMEOUT (DHCP)',
      title: 'Vypršel limit čekání na DHCP',
      explanation:
        'Firewall tiše zahodil pakety DHCPDISCOVER (DROP). Počítač zůstal bez IP adresy i bez adresy DNS serveru.',
      cliCommand: '$ sudo dhclient -v wlan0',
      cliOutput: 'DHCPDISCOVER on wlan0 to 255.255.255.255 port 67\nNo DHCPOFFERS received.',
    },
  },
  {
    portId: 'dns-53',
    stepNumber: 2,
    shortTitle: 'Překlad domény',
    roleSummary: 'Doména bakalari.skola.cz se přeloží na číselnou IP adresu serveru.',
    okLatencyMs: 14,
    degradedLatencyMs: 320,
    okDetail: 'DNS resolver vrátil záznam A: bakalari.skola.cz → 198.51.100.25.',
    degradedDetail: 'Rekurzivní dotaz trval pomalu kvůli ztrátě UDP datagramů (+320 ms).',
    closedError: {
      code: 'DNS_PROBE_FINISHED_NXDOMAIN',
      title: 'Prohlížeč nezná IP adresu serveru',
      explanation:
        'DNS port 53 je zavřený (ICMP odmítnutí). Přestože linka funguje a ping na IP by prošel, prohlížeč neví, na jakou adresu se má připojit.',
      cliCommand: '$ dig bakalari.skola.cz +short',
      cliOutput: ';; connection timed out / port 53 unreachable; no servers could be reached',
    },
    filteredError: {
      code: 'ERR_NAME_NOT_RESOLVED',
      title: 'DNS dotaz zmizel na firewallu',
      explanation:
        'Pakety na port 53 byly tiše zahozeny (DROP). Prohlížeč několik sekund marně čekal a pak zobrazil chybu překladu jména.',
      cliCommand: '$ dig @198.51.100.53 bakalari.skola.cz',
      cliOutput: ';; communications error to 198.51.100.53#53: timed out',
    },
  },
  {
    portId: 'ntp-123',
    stepNumber: 3,
    shortTitle: 'Kontrola přesného času',
    roleSummary: 'Zařízení ověří aktuální datum, aby mohlo posoudit platnost TLS certifikátu.',
    okLatencyMs: 9,
    degradedLatencyMs: 140,
    okDetail: 'Systémový čas je přesný (odchylka < 5 ms) — platnost certifikátu lze ověřit.',
    degradedDetail: 'Synchronizace času proběhla se zpožděním (+140 ms), hodiny ale sedí.',
    closedError: {
      code: 'NET::ERR_CERT_DATE_INVALID',
      title: 'Prohlížeč hlásí neplatné datum certifikátu',
      explanation:
        'Port 123 (NTP) je blokovaný a na stanici se po vybití baterie posunuly hodiny o několik let zpět. TLS certifikát serveru vypadá jako ještě nevydaný a prohlížeč spojení zablokuje!',
      cliCommand: '$ timedatectl status',
      cliOutput:
        'System clock synchronized: no\nNTP service: active (Port 123 unreachable — čas posunut na 2019-01-01!)',
    },
    filteredError: {
      code: 'NET::ERR_CERT_DATE_INVALID',
      title: 'Hodiny nejdou seřídit — firewall zahazuje NTP',
      explanation:
        'Firewall zahazuje pakety NTP na portu 123 (DROP). Bez správného času selže kontrola platnosti HTTPS certifikátu, i když je certifikát na serveru v pořádku.',
      cliCommand: '$ chronyc tracking',
      cliOutput: 'Reference ID : 00000000 ()  # Nelze dosáhnout NTP serveru na portu 123/udp',
    },
  },
  {
    portId: 'https-443',
    stepNumber: 4,
    shortTitle: 'Šifrovaná brána HTTPS',
    roleSummary: 'Prohlížeč naváže TCP + TLS 1.3 spojení s veřejnou reverse proxy.',
    okLatencyMs: 36,
    degradedLatencyMs: 410,
    okDetail: 'TLS 1.3 handshake dokončen (šifra TLS_AES_128_GCM_SHA256).',
    degradedDetail: 'Ztráta paketů zpomalila TCP okno zahlcení a TLS handshake (+410 ms).',
    closedError: {
      code: 'ERR_CONNECTION_REFUSED',
      title: 'Server okamžitě odmítl spojení na portu 443',
      explanation:
        'Dveře portu 443 jsou zavřené — server okamžitě poslal TCP RST (např. spadla služba Nginx). Prohlížeč zobrazil chybu ihned během několika milisekund.',
      cliCommand: '$ curl -Iv https://bakalari.skola.cz',
      cliOutput: '* Trying 198.51.100.25:443...\n* connect to 198.51.100.25 port 443 failed: Connection refused',
    },
    filteredError: {
      code: 'ERR_CONNECTION_TIMED_OUT',
      title: 'Spojení na port 443 zamrzlo na firewallu',
      explanation:
        'Firewall má pravidlo DROP na portu 443 — neodpověděl ani potvrzením, ani odmítnutím (RST). Prohlížeč se jen dlouho točil, až vypršel časový limit.',
      cliCommand: '$ curl -Iv --max-time 3 https://bakalari.skola.cz',
      cliOutput: '* Trying 198.51.100.25:443...\n* Connection timed out after 3001 milliseconds',
    },
  },
  {
    portId: 'http-alt-8080',
    stepNumber: 5,
    shortTitle: 'Aplikační backend',
    roleSummary: 'Reverse proxy předá požadavek uvnitř serveru aplikačnímu procesu na portu 8080.',
    okLatencyMs: 16,
    degradedLatencyMs: 520,
    okDetail: 'Node/Java backend na portu 8080 přijal požadavek od Nginx proxy.',
    degradedDetail: 'Aplikační backend je přetížený a zpracování požadavku trvalo +520 ms.',
    closedError: {
      code: 'HTTP 502 Bad Gateway',
      title: 'Veřejná brána běží, ale interní backend spadl',
      explanation:
        'Prohlížeč se úspěšně spojil přes HTTPS (:443), jenže Nginx uvnitř serveru narazil na zavřený port 8080 (backend aplikace neběží). Typická chyba 502 Bad Gateway!',
      cliCommand: '$ ss -tulpn | grep 8080',
      cliOutput: '(prázdný výstup — žádný proces neposlouchá na 127.0.0.1:8080)',
    },
    filteredError: {
      code: 'HTTP 504 Gateway Timeout',
      title: 'Proxy marně čekala na odpověď z backendu',
      explanation:
        'Nginx na portu 443 předal požadavek, ale komunikace k interní službě na portu 8080 byla zablokována (DROP). Prohlížeč obdržel chybu 504 Gateway Timeout.',
      cliCommand: '$ curl -I http://127.0.0.1:8080/health',
      cliOutput: 'curl: (28) Operation timed out after 3000 ms (interní pravidlo blokuje :8080)',
    },
  },
  {
    portId: 'postgres-5432',
    stepNumber: 6,
    shortTitle: 'Načtení dat z databáze',
    roleSummary: 'Backend vyzvedne rozvrh a známky studenta z interní databáze PostgreSQL.',
    okLatencyMs: 12,
    degradedLatencyMs: 680,
    okDetail: 'Dotaz SELECT vrátil data studenta a stránka je kompletní.',
    degradedDetail: 'Chybějící index nebo přetížená databáze zdržela dotaz o +680 ms.',
    closedError: {
      code: 'HTTP 500 Internal Server Error',
      title: 'Aplikace běží, ale databáze odmítla spojení',
      explanation:
        'Web i backend na portu 8080 fungují, ale při pokusu přečíst data z PostgreSQL (:5432) narazily na zavřený port. Aplikace proto vrátila chybu 500.',
      cliCommand: '$ pg_isready -h 127.0.0.1 -p 5432',
      cliOutput: '127.0.0.1:5432 - no response (Connection refused — služba postgresql neběží)',
    },
    filteredError: {
      code: 'HTTP 500 / DB Timeout',
      title: 'Dotaz do databáze uvízl na interním firewallu',
      explanation:
        'Interní firewall zahazuje pakety mířící na port 5432. Aplikace dlouho čekala na spojení s databází a nakonec selhala s chybou 500.',
      cliCommand: '$ pg_isready -h 127.0.0.1 -p 5432 -t 3',
      cliOutput: '127.0.0.1:5432 - no response (timeout při připojení k 5432/tcp)',
    },
  },
]

export const CHAIN_PRESETS: ChainPreset[] = [
  {
    id: 'all-ok',
    label: 'Vše v pořádku (200 OK)',
    health: {
      'dhcp-67': 'ok',
      'dns-53': 'ok',
      'ntp-123': 'ok',
      'https-443': 'ok',
      'http-alt-8080': 'ok',
      'postgres-5432': 'ok',
    },
  },
  {
    id: 'dns-fail',
    label: 'Výpadek DNS (53)',
    health: {
      'dhcp-67': 'ok',
      'dns-53': 'closed',
      'ntp-123': 'ok',
      'https-443': 'ok',
      'http-alt-8080': 'ok',
      'postgres-5432': 'ok',
    },
  },
  {
    id: 'ntp-skew',
    label: 'Rozhozený čas NTP (123)',
    health: {
      'dhcp-67': 'ok',
      'dns-53': 'ok',
      'ntp-123': 'filtered',
      'https-443': 'ok',
      'http-alt-8080': 'ok',
      'postgres-5432': 'ok',
    },
  },
  {
    id: 'fw-443-drop',
    label: 'Firewall DROP na 443',
    health: {
      'dhcp-67': 'ok',
      'dns-53': 'ok',
      'ntp-123': 'ok',
      'https-443': 'filtered',
      'http-alt-8080': 'ok',
      'postgres-5432': 'ok',
    },
  },
  {
    id: 'backend-502',
    label: 'Pád backendu — 502 (8080)',
    health: {
      'dhcp-67': 'ok',
      'dns-53': 'ok',
      'ntp-123': 'ok',
      'https-443': 'ok',
      'http-alt-8080': 'closed',
      'postgres-5432': 'ok',
    },
  },
  {
    id: 'db-500',
    label: 'Výpadek databáze — 500 (5432)',
    health: {
      'dhcp-67': 'ok',
      'dns-53': 'ok',
      'ntp-123': 'ok',
      'https-443': 'ok',
      'http-alt-8080': 'ok',
      'postgres-5432': 'closed',
    },
  },
]

export const DETECTIVE_CASES: DetectiveCase[] = [
  {
    id: 'case-502-backend',
    title: 'Případ 1: „Nginx běží, ale hlásí 502 Bad Gateway“',
    symptomCode: 'HTTP 502 Bad Gateway',
    ticketText:
      'Studenti píšou, že školní portál bakalari.skola.cz vrátí okamžitě chybu 502 Bad Gateway. Zámek HTTPS certifikátu v prohlížeči je přitom zelený a v pořádku.',
    clueCommand: '$ curl -I https://bakalari.skola.cz  &&  ss -tulpn | grep 8080',
    clueOutput: 'HTTP/2 502 Bad Gateway (server: nginx)\n# ss: žádný proces neposlouchá na 127.0.0.1:8080',
    culpritPortId: 'http-alt-8080',
    presetHealth: {
      'dhcp-67': 'ok',
      'dns-53': 'ok',
      'ntp-123': 'ok',
      'https-443': 'ok',
      'http-alt-8080': 'closed',
      'postgres-5432': 'ok',
    },
    explanation:
      'Správně! Zelený zámeček dokazuje, že HTTPS (:443) na Nginx funguje. Chybu 502 způsobil spadlý interní aplikační backend na portu 8080.',
  },
  {
    id: 'case-dns-vs-ip',
    title: 'Případ 2: „Ping na IP projde, ale název domény nejde“',
    symptomCode: 'DNS_PROBE_FINISHED_NXDOMAIN',
    ticketText:
      'Na cvičné stanici v učebně funguje ping na 198.51.100.25 bez ztráty paketů, ale po zadání bakalari.skola.cz prohlížeč hlásí neznámou doménu.',
    clueCommand: '$ ping -c 1 198.51.100.25  &&  dig bakalari.skola.cz',
    clueOutput: '1 packets transmitted, 1 received, 0% packet loss\n;; communications error to #53: connection refused',
    culpritPortId: 'dns-53',
    presetHealth: {
      'dhcp-67': 'ok',
      'dns-53': 'closed',
      'ntp-123': 'ok',
      'https-443': 'ok',
      'http-alt-8080': 'ok',
      'postgres-5432': 'ok',
    },
    explanation:
      'Přesně tak! Síťová konektivita i IP vrstva fungují, selhal pouze překlad jmen na IP adresu na portu 53 (DNS).',
  },
  {
    id: 'case-ntp-cert',
    title: 'Případ 3: „Certifikát nevypršel, ale prohlížeč křičí chybu data“',
    symptomCode: 'NET::ERR_CERT_DATE_INVALID',
    ticketText:
      'Počítači ve skladu se vybila CMOS baterie a systémový čas ukazuje rok 2019. Školní web má platný certifikát pro rok 2026, přesto ho prohlížeč odmítá otevřít.',
    clueCommand: '$ timedatectl status',
    clueOutput: 'Local time: Tue 2019-01-01 00:04:12 CET\nSystem clock synchronized: no (UDP :123 blokováno)',
    culpritPortId: 'ntp-123',
    presetHealth: {
      'dhcp-67': 'ok',
      'dns-53': 'ok',
      'ntp-123': 'filtered',
      'https-443': 'ok',
      'http-alt-8080': 'ok',
      'postgres-5432': 'ok',
    },
    explanation:
      'Výborný postřeh! Bez synchronizace přesného času přes NTP (port 123/udp) vyhodnotí prohlížeč platný TLS certifikát jako časově neplatný.',
  },
  {
    id: 'case-443-drop',
    title: 'Případ 4: „Stránka se 20 sekund jen točí a pak vyprší limit“',
    symptomCode: 'ERR_CONNECTION_TIMED_OUT',
    ticketText:
      'Doména se přeloží správně, ale prohlížeč po zadání https://bakalari.skola.cz dlouho čeká bez jakékoli odpovědi a nakonec spadne na timeout (nikoli Connection refused).',
    clueCommand: '$ curl -Iv --max-time 3 https://bakalari.skola.cz',
    clueOutput: '* Trying 198.51.100.25:443...\n* Connection timed out after 3001 milliseconds',
    culpritPortId: 'https-443',
    presetHealth: {
      'dhcp-67': 'ok',
      'dns-53': 'ok',
      'ntp-123': 'ok',
      'https-443': 'filtered',
      'http-alt-8080': 'ok',
      'postgres-5432': 'ok',
    },
    explanation:
      'Přesně! Zatímco zavřený port vrátí okamžitý RST (Connection refused), tichý firewall DROP na portu 443 způsobí dlouhé čekání a timeout.',
  },
]
