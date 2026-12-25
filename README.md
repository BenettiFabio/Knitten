# Knitten 🐱🧶

**[Apri l'app](https://benettifabio.github.io/Knitten/)**

Web app per disegnare schemi di maglia ai ferri e vedere subito il tessuto. Funziona su telefono e computer, anche offline.

- Griglia con diritto, rovescio, gettati, diminuzioni, aumenti e trecce
- Tessuto disegnato in tempo reale
- Disegno direttamente sul tessuto: fori, corde e trecce diventano simboli dello schema
- Controllo delle maglie ferro per ferro
- Jacquard fino a 12 fili, con figure da timbrare (gatti, ranocchie, topolini, lumaca, cuori, stelle)
- Da una foto a uno schema jacquard: togli lo sfondo con un tocco, scegli maglie e colori. La foto resta sul dispositivo
- Copia, incolla e specchia, anche tra progetti diversi; figure personali
- Riquadro di ripetizione e avvisi sui fili lunghi del jacquard
- 55 schemi pronti
- Pensata per il telefono: un dito disegna, due dita spostano, schema a tutto schermo
- Sei temi colore, chiari e scuri
- Istruzioni scritte ferro per ferro, da copiare o stampare
- Contaferri che ricorda il punto raggiunto
- Dal campione alle misure: sciarpa, cappello o maglione in taglia, con le istruzioni
- Stima della lana per ogni colore, pesando il campione
- Esporta tutto: una copia di progetti e figure in un unico file
- Download di immagine, PDF e ricetta `.knit.json` da riaprire su un altro dispositivo

I progetti restano sul dispositivo: nessun account e nessun server.

## Sviluppo

Serve Node 22 o successivo.

```
npm install
npm run dev
```

## Pubblicazione

Ogni push su `main` esegue i controlli e pubblica su GitHub Pages. La prima volta, nel repository: Settings, Pages, Source, **GitHub Actions**.
Gli indirizzi sono relativi, quindi il progetto si può spostare su un altro account senza modifiche.
