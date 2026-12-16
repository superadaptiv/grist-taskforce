# TaskFlow für Grist (grist-taskforce)

Projektmanagement-Suite als Custom Widgets für [Grist](https://www.getgrist.com/):
Kanban, Gantt, Kalender, Dashboard, Auslastungsplan, Stundenzettel, Organigramm
(plus Whiteboard als Tab im Starter). Alle Widgets arbeiten auf denselben Tabellen
(`Tasks`, `Team`, `Projects`) eines Grist-Dokuments.

Abgeleitet von [nic01asfr/Widgets-Grist](https://github.com/nic01asfr/Widgets-Grist)
(MIT, siehe `LICENSE` und `CREDITS.md`). Dieses Repository enthält nur TaskFlow.

## Sprache

Die Oberfläche ist **standardmäßig Deutsch**. Französisch (Originalsprache) lässt sich
umschalten:

- im Menü **Darstellung → Sprache** jedes Widgets (gilt für alle Widgets im selben Browser), oder
- per URL-Parameter `?lang=fr` bzw. `?lang=de`.

Die Spalten-IDs in Grist (`titre`, `statut`, `dateEcheance` …) bleiben unverändert;
übersetzt wird nur, was angezeigt wird. Details: `projects/tasks_app/CLAUDE.md`,
Abschnitt « Langue de l'interface ».

## Aufbau

```
projects/tasks_app/          Quellcode der Widgets (kanban.html, gantt.html, …)
  core/taskflow-core.js      gemeinsamer Code (wird in jedes Widget eingebettet)
  core/taskflow-i18n.js      Übersetzung FR → DE
  core/taskflow-ui.css       gemeinsames CSS
  tests/                     Tests (node --test)
projects/whiteboard/         Whiteboard (Tab im Starter)
published/taskflow/          veröffentlichte Fassung (Stand vor der Übersetzung)
scripts/                     Build, Manifest, lokaler Entwicklungsserver
```

## Befehle

```bash
npm run build:taskflow   # Core + Übersetzung in alle Widgets einbetten
npm run check:taskflow   # prüfen, ob alles eingebettet ist
npm run test:taskflow    # Tests
npm run serve:dev        # lokaler Server für projects/ (zum Testen in Grist)
```

Ein Widget direkt im Browser öffnen startet den Demomodus mit Beispieldaten.

## Lizenz

MIT — siehe `LICENSE`.
