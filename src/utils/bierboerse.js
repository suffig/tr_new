/**
 * Bierbörsen — Datenzugriff und Auswertung.
 *
 * Drei Ebenen (siehe db/19_bierboerse.sql):
 *   bier_katalog       das Bier an sich
 *   bierboersen        die Veranstaltung
 *   bier_verkostungen  was ihr dort davon getrunken und vergeben habt
 *
 * Alexander = AEK, Philip = Real — dieselbe Zuordnung wie im Rest der App,
 * damit Farben und Namen ueberall zusammenpassen.
 */

export * from './bierboerse/daten';
export * from './bierboerse/abrechnung';
export * from './bierboerse/bewertung';
export * from './bierboerse/kategorien';
export * from './bierboerse/geschmack';
export * from './bierboerse/bilanz';
export * from './bierboerse/listen';
export * from './bierboerse/dubletten';
