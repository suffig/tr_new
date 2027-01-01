#!/usr/bin/env bash
# Legt die Datenbank `vorlage` an, aus der jeder Test eine frische Kopie zieht.
# Verbindung ueber die ueblichen Variablen: PGHOST, PGPORT, PGUSER.
set -euo pipefail
cd "$(dirname "$0")/../.."
createdb vorlage
lauf() { psql -q -v ON_ERROR_STOP=1 -d vorlage -f "$1" >/dev/null; }
lauf tests/datenbank/vor.sql
# Ohne Abbruch: das alte Schema endet mit einem Insert, der eine Eindeutigkeit
# voraussetzt, die es dort nie gab. daten.sql fuellt die Tabelle.
psql -q -d vorlage -f database_schema.sql >/dev/null 2>&1 || true
lauf supabase_migrations/001_team_collection.sql
lauf supabase_migrations/003_team_pull_triggers.sql
lauf db/fifa_versions.sql
lauf tests/datenbank/daten.sql
for datei in 09_abende 18_draft 19_bierboerse 21_bierboerse_kategorien 25_spieler_wechsel 28_bier_kategorien 29_bierboerse_listen \
             32_rls_nur_admin_schreibt 35_buchungen_am_stueck 36_push 37_sicherung_einspielen 38_automatische_sicherung 39_uhrzeit_und_live; do
  lauf "db/$datei.sql"
done
