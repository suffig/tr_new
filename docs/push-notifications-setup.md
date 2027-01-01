# Push-Benachrichtigungen einrichten

Ohne diese Einrichtung kommen Meldungen nur, solange die App offen ist oder im
Hintergrund läuft. Danach auch bei geschlossener App: bei neuen Spielen, beim
Anpfiff im Live-Modus, bei Buchungen und entschiedenen Spielduellen.

Am einfachsten geht es in der App: **Verwaltung → Push einrichten** zeigt, was
noch fehlt, kopiert die Texte und schickt am Ende eine Testmeldung. Hier
dasselbe zum Nachlesen.

## 1. Tabellen anlegen

Im Supabase-Dashboard unter **SQL Editor** den Inhalt von `db/36_push.sql`
einfügen und ausführen.

## 2. Function anlegen

1. Im Dashboard **Edge Functions** öffnen und eine neue Function im Editor anlegen.
2. Name genau: `push`
3. Den vorhandenen Text durch den Inhalt von `supabase/functions/push/index.ts`
   ersetzen und veröffentlichen.
4. In den Einstellungen der Function **Verify JWT** ausschalten. Die Function
   prüft selbst, ob der Aufrufer angemeldet ist.

Schlüssel müssen nicht eingetragen werden. Den Signaturschlüssel erzeugt die
Function beim ersten Aufruf und legt ihn in `push_schluessel` ab.

## 3. Auf jedem Handy einschalten

iPhone: Die App muss auf dem Home-Bildschirm liegen (ab iOS 16.4, Safari →
Teilen → „Zum Home-Bildschirm“) und von dort gestartet sein.

Profil → **Push-Benachrichtigungen** einschalten. Steht darunter „Auch bei
geschlossener App“, ist alles eingerichtet. Steht dort „Nur, solange die App
offen ist“, war Schritt 1 oder 2 nicht erfolgreich.

## Wenn nichts ankommt

- Man bekommt nie eine Meldung über eigene Einträge. Zum Testen gibt es unter
  Verwaltung → Push einrichten den Knopf „Testmeldung an mich“.
- `select id, user_id, am from public.push_abos;` zeigt, welche Geräte
  angemeldet sind.
- Fehler stehen im Dashboard unter Edge Functions → `push` → Logs.

## Meldungen bei geöffneter App

Dafür muss Realtime für die Tabellen an sein:

```sql
alter publication supabase_realtime add table public.matches;
alter publication supabase_realtime add table public.transactions;
```
