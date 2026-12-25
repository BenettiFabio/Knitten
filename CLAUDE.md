# Knitting Project

Web app (PWA) per creare schemi di maglia ai ferri: si disegna, si vede il tessuto, si scarica lo schema.
Utente finale: una magliaia, non una tecnica. Usa sia smartphone Android sia laptop.

## Inizio e fine sessione

1. Leggi `LISTS.md` (cosa fare) e `REASONING.md` (cosa è già deciso e perché).
2. Non ridiscutere una decisione registrata, a meno che siano cambiati i fatti: in quel caso aggiungi una nuova voce che sostituisce la vecchia.
3. Prima di chiudere aggiorna `LISTS.md` e registra in `REASONING.md` le nuove decisioni non ovvie.

Per implementare funzionalità usa l'agente `senior-fullstack` (`.claude/agents/senior-fullstack.md`).
Per simboli, regole diritto/rovescio e schemi di base la fonte è `docs/KNITTING.md`.

## Stato

Solo documentazione: il codice non esiste ancora. I comandi vanno aggiunti qui quando il progetto viene creato.

## Architettura

- React + TypeScript strict + Vite, sito statico su GitHub Pages. Nessun backend, nessun login.
- Dati in IndexedDB sul dispositivo; passaggio telefono/PC tramite file ricetta `.knit.json`.
- Un solo modello dati (`Chart`). Editor a simboli, disegno sul tessuto, anteprima ed export leggono e modificano sempre quello.

```
src/
  core/      logica pura: modello, simboli, validazione, istruzioni, conversione. Niente React né DOM
  render/    disegno di schema e tessuto, usato sia a schermo sia nell'export
  storage/   IndexedDB, import/export ricetta, migrazioni
  features/  editor, libreria, progetti, export
  ui/        componenti condivisi e design token
```

## Regole di dominio da non sbagliare

- Lo schema mostra il lavoro **visto dal diritto**. Riga 1 in basso, maglia 1 a destra.
- In piano, i ferri sul rovescio si leggono da sinistra a destra e i punti si invertono (diritto diventa rovescio). In tondo ogni giro si legge da destra a sinistra, senza inversioni.
- Ogni simbolo dichiara `width` (celle), `consumes` (maglie prese dal ferro sotto) e `produces` (maglie create). Sono tre valori diversi: non dedurre l'uno dall'altro.
- Una riga è lavorabile se il totale `consumes` è uguale al totale `produces` della riga sotto.
- Le celle "nessuna maglia" occupano spazio ma non contano come maglie.
- Uno schema non valido si può salvare. Va segnalato dove e perché, mai corretto di nascosto.

## Convenzioni

- Interfaccia e documenti in italiano; codice, identificatori e commit in inglese.
- Testi dell'interfaccia centralizzati, non sparsi nei componenti.
- Ogni file ricetta ha `schemaVersion`; i file importati sono input non fidato e vanno validati.
- Mai perdere lavoro: salvataggio automatico, annulla/ripristina per ogni modifica.
- Progetta prima per 360 px e tocco, poi laptop con mouse e tastiera. Obiettivo accessibilità: WCAG 2.2 AA.
- Le funzioni in `core/` hanno test unitari; i percorsi disegna, salva, esporta e importa hanno test end-to-end.

## Git

- `main` deve restare pubblicabile. Lavora su branch `feat/...` o `fix/...`, commit in stile Conventional Commits.
- `personal-src/` è escluso da git: contiene immagini di terzi. Non copiarle nell'app né nel repository.
