# Lista lavori

Aggiornata: 2026-12-25. **Prossimo passo: push su GitHub, poi prova sul telefono con la destinataria.**

## Da confermare con Fabio

- [ ] Nome dell'app (provvisorio: Knitting Project)
- [x] Repository GitHub pubblico; quando è stabile passa all'account della sua ragazza
- [x] Rovescio a trattino o punto: selezionabile, insieme allo stile a lettere
- [ ] Email nei commit prima del push pubblico: Gmail attuale o indirizzo noreply di GitHub

## Fase 0: fondamenta

- [x] Analisi degli esempi e di Purlgrid
- [x] Ricerca su simboli e tipi di lavorazione (`docs/KNITTING.md`)
- [x] Scelta dell'architettura (`REASONING.md`)
- [x] `CLAUDE.md`, agente `senior-fullstack`, repository git locale
- [x] Installare i plugin scelti
- [ ] Creare il repository su GitHub e fare il primo push

## Fase 1: editor a simboli (v1.0, priorità)

- [x] Creare il progetto Vite, React, TypeScript con lint, test e build
- [x] Direzione grafica e design token
- [x] Modello `Chart`, formato ricetta v1 e validazione dei file
- [x] Catalogo simboli con glifi SVG originali
- [x] Controllo di lavorabilità riga per riga
- [x] Griglia: pennello, gomma, riempi area, annulla/ripristina
- [ ] Griglia: selezione, copia/incolla, specchio
- [x] Zoom e spostamento con tocco, mouse e tastiera
- [x] Trecce su più celle e celle "nessuna maglia"
- [x] Lavoro in piano e in tondo, numerazione
- [ ] Riquadro di ripetizione sullo schema
- [x] Anteprima tessuto, livello 1: diritto, rovescio, fori e incroci
- [x] Anteprima tessuto, livello 2: inclinazione e deformazione delle trine
- [x] Libreria: 23 schemi, lavorabilità verificata dai test
- [ ] Libreria: far controllare gli schemi a chi lavora a maglia; aggiungere foglie traforate
- [x] Progetti salvati sul dispositivo con salvataggio automatico
- [x] Export PNG e PDF: tessuto, schema, legenda
- [x] Export e import della ricetta `.knit.json`
- [x] PWA installabile e offline
- [ ] Pubblicazione automatica su GitHub Pages (workflow pronto, da provare al primo push)
- [ ] Provare con le dita su telefono reale: disegno, pizzico, download
- [ ] Prova su telefono reale con la destinataria dell'app

## Fase 2: disegno sul tessuto (v1.x)

- [ ] Pennello rilievo: diritto/rovescio direttamente sul tessuto
- [ ] Strumento foro: gettato con diminuzione abbinata
- [ ] Strumento treccia: trascinare una corda e ricavare gli incroci
- [ ] Evidenziare le zone non convertibili, con il motivo
- [ ] Istruzioni scritte riga per riga

## Dopo (v2.0)

- [ ] Uncinetto a righe orizzontali (esclusi granny square e centrini)
- [ ] Colori e jacquard
- [ ] Modalità lavoro: contaferri e riga corrente evidenziata
- [ ] Calcolo misure dal campione
- [ ] APK Android, se la PWA non basta
