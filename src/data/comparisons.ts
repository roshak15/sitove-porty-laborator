import type { ComparisonPair } from '../types/port'

export const COMPARISON_PAIRS: ComparisonPair[] = [
  {
    id: 'telnet-vs-ssh',
    title: '23 Telnet ↔ 22 SSH',
    subtitle: 'Vzdálený terminál: nebezpečný plain text vs. šifrovaný standard',
    leftPortId: 'telnet-23',
    rightPortId: 'ssh-22',
    keyDifference:
      'Telnet posílá jméno, heslo i každý stisk klávesy v čitelném prostém textu. SSH naváže šifrovaný tunel pomocí výměny klíčů, ověří identitu serveru (known_hosts) a ochrání celou relaci.',
    studentTakeaway:
      'Telnet na portu 23 v produkční síti nikdy nenechávejte zapnutý — pro vzdálenou správu vždy používejte SSH (port 22) s ověřením klíčem.',
  },
  {
    id: 'http-vs-https',
    title: '80 HTTP ↔ 443 HTTPS',
    subtitle: 'Webový přenos: otevřený text vs. šifrované TLS spojení',
    leftPortId: 'http-80',
    rightPortId: 'https-443',
    keyDifference:
      'HTTP na portu 80 začíná přenos dat hned po TCP handshaku, ale bez šifrování ani ověření serveru. HTTPS (443) přidává 1–2 RTT na TLS 1.3 handshake a drobnou režii šifry, díky čemuž chrání URL, cookies i hesla.',
    studentTakeaway:
      'Port 80 dnes používejte jen k okamžitému přesměrování na HTTPS (port 443) — rychlostní rozdíl TLS je u moderního hardwaru zanedbatelný.',
  },
  {
    id: 'ftp-vs-ssh-sftp',
    title: '21 FTP ↔ 22 SSH (SFTP)',
    subtitle: 'Přenos souborů: dva nešifrované kanály vs. jediný šifrovaný tunel',
    leftPortId: 'ftp-21',
    rightPortId: 'ssh-22',
    keyDifference:
      'Klasické FTP používá port 21 pro nešifrované příkazy (USER/PASS) a otevírá další dynamické porty pro data, což ztěžuje nastavení firewallu. SFTP běží celé uvnitř jediného šifrovaného spojení na portu 22.',
    studentTakeaway:
      'Pokud potřebujete bezpečně nahrávat soubory na server a nechcete řešit komplikovaný firewall pro pasivní porty, zvolte SFTP přes port 22.',
  },
  {
    id: 'smtp-vs-submission',
    title: '25 SMTP ↔ 587 SMTP Submission',
    subtitle: 'Doručování mezi servery vs. podání pošty z klientské aplikace',
    leftPortId: 'smtp-25',
    rightPortId: 'smtp-submission-587',
    keyDifference:
      'Port 25 slouží k předávání pošty mezi cizími poštovními servery podle MX záznamu (bez uživatelského přihlášení). Port 587 je určen pro poštovní programy a aplikace, které se musí ověřit (AUTH) a přejít na STARTTLS.',
    studentTakeaway:
      'Do Thunderbirdu ani webového backendu pro odesílání pošty nepatří port 25 (často ho blokují i poskytovatelé internetu proti spamu) — vždy nastavte port 587 se STARTTLS.',
  },
  {
    id: 'imap-vs-imaps',
    title: '143 IMAP ↔ 993 IMAPS',
    subtitle: 'Podmíněný STARTTLS vs. povinné TLS od prvního bajtu',
    leftPortId: 'imap-143',
    rightPortId: 'imaps-993',
    keyDifference:
      'IMAP na portu 143 otevírá nešifrované spojení a teprve následně žádá o přechod přes STARTTLS, což může selhat při chybné konfiguraci nebo útoku. IMAPS (993) naváže šifrovaný TLS tunel ihned před jakýmkoli IMAP příkazem.',
    studentTakeaway:
      'Při nastavování příchozí pošty dejte vždy přednost portu 993 (IMAPS) před portem 143 — zaručíte, že heslo ani e-maily nikdy nepůjdou bez šifrování.',
  },
  {
    id: 'rdp-vs-wireguard',
    title: '3389 RDP ↔ 51820 WireGuard',
    subtitle: 'Vystavená vzdálená plocha vs. neviditelný UDP VPN tunel',
    leftPortId: 'rdp-3389',
    rightPortId: 'wireguard-51820',
    keyDifference:
      'Ačkoli RDP šifruje obraz TLS vrstvou, otevřený port 3389 odpovídá každému skeneru a láká útoky hrubou silou na hesla. WireGuard na portu UDP 51820 neautentizované pakety tiše zahazuje, takže není zvenčí vidět, a RDP bezpečně zpřístupní až uvnitř VPN tunelu.',
    studentTakeaway:
      'Nikdy nevystavujte RDP (3389) napřímo do internetu — nejprve se připojte do sítě přes VPN (např. WireGuard 51820) a teprve pak otevřete vzdálenou plochu.',
  },
  {
    id: 'mysql-vs-redis',
    title: '3306 MySQL ↔ 6379 Redis',
    subtitle: 'Relační databáze vs. paměťová cache s minimální režií',
    leftPortId: 'mysql-3306',
    rightPortId: 'redis-6379',
    keyDifference:
      'MySQL vyjednává relaci s možností TLS a ověření pro komplexní SQL dotazy nad daty na disku. Redis používá ultralehký textový protokol RESP nad RAM — v základu bez hesla a TLS, což přináší špičkovou rychlost, ale fatální riziko v otevřené síti.',
    studentTakeaway:
      'Oba porty (3306 i 6379) patří přísně do izolované interní sítě nebo na localhost — veřejně otevřený Redis bez ACL a TLS vede téměř okamžitě ke kompromitaci.',
  },
]
