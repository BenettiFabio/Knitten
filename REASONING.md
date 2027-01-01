# Decisioni

Una voce per decisione. Per cambiarne una, aggiungi una voce nuova e segna la vecchia come sostituita.

## D1. PWA, non APK nativo (2026-12-25)

**Scelta:** una sola web app installabile su Android e utilizzabile da laptop.
**Perché:** serve su entrambi. Una PWA si installa dalla schermata Home, funziona offline e si aggiorna da sola; un APK andrebbe distribuito e aggiornato a mano.
**Riapri se:** serve il Play Store o una funzione che il browser non offre. Lo stesso codice si può impacchettare (Capacitor o TWA).

## D2. Niente Neon e Render, solo GitHub Pages (2026-12-25)

**Scelta:** sito statico, dati sul dispositivo.
**Perché:** disegno, conversione ed export girano tutti nel browser. Fabio ha confermato che telefono e PC possono restare indipendenti e scambiarsi file. Un server aggiungerebbe login, manutenzione e, sul piano gratuito di Render, un'attesa al risveglio dopo 15 minuti di inattività (30-60 secondi secondo le fonti).
**Limite noto:** con GitHub Free, Pages richiede un repository pubblico.
**Riapri se:** servono sincronizzazione automatica, più utenti o condivisione. In quel caso Neon va bene per il database; valutare per l'API anche alternative serverless a Render.

## D3. Ricetta in JSON (2026-12-25)

**Scelta:** file `nome.knit.json`, leggibile, con `schemaVersion`.
**Perché:** passa da Telegram come documento e resta apribile tra anni. L'estensione finale `.json` evita problemi con i selettori di file Android.
**Da verificare:** se il menu Condividi di Chrome Android accetta file JSON. Il download resta sempre disponibile.

## D4. I dati locali possono sparire (2026-12-25)

**Scelta:** richiedere storage persistente e ricordare di scaricare una copia dei progetti.
**Perché:** cancellare i dati del sito in Chrome svuota anche l'app installata, e il browser può liberare spazio se il disco è pieno.

## D5. Un modello, due modi di disegnare (2026-12-25)

**Scelta:** prima i simboli su griglia, poi il disegno sul tessuto. Entrambi modificano lo stesso `Chart`.
**Perché:** richiesta di Fabio: un misto dei due, con priorità al primo. Il tessuto si ricava sempre dallo schema; il contrario è ambiguo. Per questo gli strumenti sul tessuto sono gesti con un significato preciso, non disegno libero da interpretare:

| Gesto | Conversione |
| --- | --- |
| Rilievo diritto/rovescio | Diretta, sempre possibile |
| Foro | Gettato più diminuzione vicina; impossibile se manca spazio |
| Corda di treccia | Sequenza di incroci; impossibile se troppo ripida o sovrapposta |

Dove non c'è soluzione la zona viene evidenziata e lo schema resta invariato.

## D6. React, TypeScript, Vite e canvas (2026-12-25)

**Scelta:** React per l'interfaccia, canvas per griglia e tessuto, logica in TypeScript puro.
**Perché:** ecosistema maturo e ben coperto dagli strumenti di design. Il canvas regge griglie grandi e lo stesso disegno serve per lo schermo e per il PNG.

## D7. Tessuto disegnato dall'app, per livelli (2026-12-25)

**Scelta:** disegno procedurale delle maglie, senza foto né generazione di immagini con AI.
**Perché:** deve corrispondere esattamente allo schema. Livello 1: maglie su griglia. Livello 2: spostamento delle maglie attorno a gettati e diminuzioni, ispirato alla prima fase di [Stitch Meshes](https://www.cemyuksel.com/research/stitchmeshes/). La simulazione fisica completa del filo è esclusa: troppo pesante su smartphone.

## D8. Glifi propri, significati standard (2026-12-25)

**Scelta:** disegnare i nostri SVG seguendo i significati del Craft Yarn Council, con stili alternativi (rovescio a punto o a trattino).
**Perché:** gli esempi forniti usano convenzioni diverse tra loro. Glifi propri evitano dubbi di licenza e sono coerenti. L'export include sempre la legenda.
**Riferimento tecnico:** [cyc-svgs](https://github.com/leifrogers/cyc-svgs), script MIT, simboli da usare con attribuzione al CYC.

## D9. Differenza da Purlgrid (2026-12-25)

[Purlgrid](https://purlgrid.com/it/tools/knitting-chart-maker/) è un editor di soli colori: niente simboli, trine o trecce. Esporta PNG del tessuto, CSV e testo, ma non PDF. Il nostro valore sta in simboli, tessuto a rilievo e schema scaricabile, quindi i colori aspettano. Il modello prevede comunque un colore facoltativo per cella.

## D10. `personal-src/` fuori da git (2026-12-25)

**Perché:** contiene immagini di altri autori e il repository sarà probabilmente pubblico.

## D11. Il controllo confronta solo ferri consecutivi (2026-12-25)

**Scelta:** `validate` verifica che ogni ferro usi le maglie del precedente, non che l'ultimo si riagganci al primo.
**Perché:** un pezzo sagomato è valido anche se non si ripete. Per la libreria i test provano la ripetizione affiancando più copie.

## D12. PDF come immagine su A4 (2026-12-25)

**Scelta:** il PDF contiene lo stesso foglio del PNG.
**Perché:** un solo disegno da mantenere. Riapri se le stampe di schemi grandi risultano poco nitide.

## D13. Avvisi di `npm audit` su glob e minimatch (2026-12-25)

Quattro avvisi moderati arrivano da `vite-plugin-pwa` (workbox-build). Riguardano solo la compilazione, non l'app pubblicata. La correzione proposta retrocede il plugin: si aspetta un aggiornamento.

## D14. Jacquard anticipato alla v0.2 (2026-12-25)

**Sostituisce** la parte di D9 che rimandava i colori: li ha chiesti la destinataria.
**Scelta:** fino a 12 fili, uno per cella, combinabili con qualsiasi punto. Le celle mostrano il colore solo quando lo schema usa più di un filo, altrimenti restano bianche.
**Figure:** timbri disegnati da noi. L'immagine di esempio di Fabio è un riferimento d'uso, non materiale da copiare.

## D15. Ricetta versione 2 solo se servono i colori (2026-12-25)

Le ricette a un colore restano in versione 1; quelle con più fili aggiungono `accents` e `colors`. Le versioni 1 si aprono sempre.

## D16. Temi generati da una tinta (2026-12-25)

**Scelta:** ogni tema definisce solo tinta e intensità; le luminosità sono comuni.
**Perché:** un tema nuovo è una riga di CSS e il contrasto resta leggibile. Un test controlla almeno 4,5:1 in ogni tema, chiaro e scuro.

## D17. Una versione per volta (2026-12-25)

Richiesta di Fabio: `LISTS.md` è diviso per versioni e si lavora a una sola alla volta.

## D18. Avvisi jacquard come consigli (2026-12-25)

**Scelta:** si segnalano passaggi oltre 5 maglie e ferri con più di due fili, in un riepilogo, separati dagli errori di conteggio.
**Perché:** lo schema resta lavorabile (fili fermati o intarsio). La soglia di 5 è una convenzione comune e approssimativa: dipende da filato e tensione. Sta in `LOOSE_FLOAT`.

## D19. Specchiare inverte anche i punti (2026-12-25)

Una diminuzione a destra diventa a sinistra, un incrocio cambia verso. Per avere una coppia per ogni punto è stato aggiunto `sssp`. Un test controlla che ogni punto abbia il suo opposto.

## D20. Figure personali a un colore, sul dispositivo (2026-12-25)

**Scelta:** le celle colorate dell'area diventano una sagoma, timbrata con il filo scelto. Sono salvate nel database locale (versione 2, i progetti esistenti restano).
**Limite:** non viaggiano con la ricetta; ciò che è già timbrato sullo schema sì. Per i motivi a più colori si usa copia e incolla.

## D21. Nome Knitten (2026-12-25)

**Scelta:** *knit* + *kitten*. Scartato "Knitty", già usato da una nota rivista online di maglia.
**Attenzione:** gli identificativi interni `knitting-project` (database, formato ricetta) non cambiano. I dati nel browser sono legati al dominio `account.github.io`: rinominare il repository li conserva, passare a un altro account no.

## D22. Un dito disegna, due dita spostano (2026-12-25)

**Scelta:** vale sempre, senza opzione da attivare. Al tocco il segno parte solo dopo 8 px di movimento o quando si alza il dito, così il secondo dito fa in tempo ad arrivare; se arriva dopo, il tratto in corso viene annullato. Lo strumento Sposta resta per chi usa un dito solo.
**Nota tecnica:** due dita mandano due eventi per fotogramma: ogni modifica della vista deve partire dall'ultima vista, non da quella disegnata.

## D23. Vista a tutto schermo (2026-12-25)

**Scelta:** un tasto nasconde testata e tessuto. Sotto i 900 px anche i punti si chiudono in un cassetto, che si richiude dopo la scelta. Annulla e ripristina restano a portata. Non viene ricordata alla riapertura, per non nascondere i menu a chi torna.

## D24. Il tessuto si disegna nel riquadro grande (2026-12-25)

**Scelta:** un pulsante alterna schema e tessuto nello stesso riquadro; zoom, gesti, colori, figure e selezione sono gli stessi. L'anteprima ripetuta resta a parte.
**Perché:** un solo editor da imparare e da mantenere.

## D25. Come i gesti diventano punti (2026-12-25)

**Regola:** nessun gesto cambia il conteggio delle maglie. Un test lo prova su tutti gli schemi pronti.
- **Foro:** gettato e diminuzione accanto. Due fori vicini condividono un'accavallata doppia. In piano va sul ferro di andata, anche se si tocca quello di ritorno. Chiuderlo toglie anche la diminuzione.
- **Corda:** 2 maglie a diritto con un rovescio ai lati, altrimenti sul diritto non si vedrebbe. Si sposta al massimo di 2 maglie ogni 2 ferri.
- **Treccia:** 4 maglie, incrocio 2/2 ogni 4 ferri.

**Precisa D5:** dove un gesto non è lavorabile restano invariate solo le celle in conflitto, segnate in rosso con il motivo; il resto viene disegnato.

## D26. Istruzioni ricavate dallo schema (2026-12-26)

**Scelta:** le istruzioni non si modificano a mano: si calcolano sempre dallo schema. Un test le rilegge al contrario e ritrova ogni schema pronto.
**Perché:** due versioni modificabili dello stesso schema finirebbero per contraddirsi.

## D27. Contaferri (2026-12-26)

**Scelta:** mentre si lavora lo schema si sposta ma non si modifica. Il punto raggiunto si salva con il progetto sul dispositivo e non entra nella ricetta: chi la riceve parte dall'inizio. Lo schermo resta acceso dove il browser lo permette.
**Attenzione:** se in piano si ripete un numero dispari di ferri, a ogni ripetizione il diritto e il rovescio del lavoro si scambiano. Il contaferri ne tiene conto; il testo scritto lo segnala.

## D28. Campione (2026-12-26)

Vale per progetto e viaggia nella ricetta come campo facoltativo, senza cambiare `schemaVersion`: le versioni precedenti lo ignorano. Le maglie da avviare sono arrotondate a ripetizioni intere, con i bordi contati una volta.

## D29. Esporta tutto non sovrascrive mai (2026-12-26)

**Scelta:** formato separato (`knitting-project-backup`). Riaprendolo, i progetti già presenti e uguali si saltano; quelli modificati dopo si affiancano come "(copia)".
**Perché:** mai perdere lavoro.

## D30. Figure con i propri colori (2026-12-26)

**Sostituisce** D20 per le figure a più colori. Con un solo filo la figura resta una sagoma, colorata con il filo scelto; con più fili porta i suoi colori, riusando quelli già nello schema. Se i 12 fili sono finiti usa il più simile.
**Scambio:** una figura si scarica nello stesso formato di Esporta tutto, senza progetti: un solo tipo di file da aprire.

## D31. Da foto a schema, tutto sul dispositivo (2026-12-26)

**Scelta:** la foto non viene caricata da nessuna parte. I colori si raggruppano per somiglianza percepita (OKLab, k-means con partenza fissa: stessa foto, stessi fili); ogni maglia prende il colore più presente nella sua area, poi si tolgono le maglie isolate.
**Proporzioni:** dal campione del progetto se c'è, altrimenti da quelle del tessuto disegnato.
**Aggiunta a uno schema:** passa dal normale incolla. Il colore più presente diventa il filo di base dello schema aperto.

## D32. Figure ridisegnate, foto mai pubblicate (2026-12-26)

**Scelta:** i mici sono disegnati a mano dalle foto private, la ranocchia è una versione nostra di quella vista su un altro sito. Le immagini di partenza restano in `personal-src/`, fuori da git.

## D33. Il PDF fa parte del file principale (2026-12-26)

**Problema:** jsPDF si caricava solo al momento del download. Dopo una pubblicazione, chi aveva l'app aperta cercava un file non più sul sito e il PDF falliva fino alla riapertura. Riprodotto.
**Scelta:** è incluso nel file principale: circa 130 KB in più, già scaricati comunque per l'uso offline. Un test scarica tutto con la rete spenta.
**Memoria:** il foglio ha un massimo di 10 milioni di pixel (`SHEET_PIXELS`), è lo stesso per anteprima e file, e se il telefono lo rifiuta si riprova con un quarto. Nel PDF entra come JPEG, perché un PNG verrebbe decompresso in memoria.

## D34. Sfondo tolto a tocchi, senza intelligenza artificiale (2026-12-26)

**Scelta:** un tocco toglie la zona collegata di colore simile, più quello che sta sotto il dito; la soglia si regola. Lo sfondo diventa il filo di base.
**Perché:** funziona offline, senza scaricare modelli, ed è correggibile a mano.
**Colori presi:** restano identici, contano doppio nella scelta della maglia e non vengono tolti come maglie isolate. Si sommano a quelli trovati, fino a 12 fili.

## D35. Lana stimata dal peso del campione (2026-12-26)

**Scelta:** peso per maglia dal campione, più il 10%. Nei ferri a più colori il filo portato dietro conta 0,3 maglie per maglia (`FLOAT`): è una nostra approssimazione, da verificare con un lavoro vero.
**Scartato:** ricavarla dai metri in etichetta, perché dipende troppo dal punto e dalla mano.

## D36. Capi semplici, ricalcolati dallo schema (2026-12-26)

**Scelta:** rettangolo, cappello a 8 spicchi, maglione a spalla scesa in quattro pezzi. Si salvano solo le misure; maglie e istruzioni si ricalcolano sempre.
**Ripetizioni:** se con meno di 2 cm di differenza ci sta un numero intero di motivi si arrotonda, altrimenti si centra il motivo.
**Misure proposte:** indicative e scritte da noi, non prese da una tabella ufficiale.
**Dove:** nella finestra Misure, insieme a campione, lana e note, che prima stava in Imposta. Nella ricetta sono campi facoltativi: `schemaVersion` non cambia.

## D37. Una sola guida (2026-12-26)

**Scelta:** il testo sta nel `README.md`, tra due segnaposto, e l'app lo include quando viene compilata. Un test controlla che ogni pulsante citato in grassetto esista ancora.
**Perché:** due guide separate finirebbero per dire cose diverse.

## D38. Lo schema viaggia dentro il link (2026-12-26)

**Scelta:** la ricetta compressa sta nell'indirizzo dopo `#`, parte che il browser non manda al server: nessun backend e niente da cancellare. È dato non fidato come un file: stessi controlli, più un limite alla dimensione.
**Due link:** per sé porta identità del progetto, note e punto raggiunto; per altri solo lo schema.
**Conflitti:** se il progetto c'è già si mostrano le due date e si propone la copia più recente. Niente viene sostituito senza conferma.
**Limiti:** il QR compare fino a 1500 caratteri. Su iPhone i link si aprono in Safari, che ha dati separati dall'app installata: per questo c'è "Apri un link".

## D39. Calze e scialle (2026-12-26)

**Calze:** dall'alto, in tondo, tallone a paletta con ferri accorciati; le maglie dopo il tallone sono confrontate con valori noti. **Scialle:** triangolo dall'alto, 4 aumenti ogni 2 ferri; le misure valgono dopo averlo steso ad asciugare.
**Nome:** il pulsante "Misure" è diventato "Capi", con la scelta del capo in cima: Fabio non lo trovava.

## D40. Menu su telefono (2026-12-26)

**Scelta:** sotto i 1240 px un solo pulsante apre le voci, grandi e spiegate. **Perché:** sei voci in riga si sovrapponevano sul telefono di Fabio, e con il testo ingrandito non c'è larghezza che basti.

**Anche:** su telefono la barra di colori, Ripeti motivo e zoom sta sopra il tessuto: tra tessuto e schema si premeva per sbaglio disegnando. Su laptop resta sotto.

## D41. L'uncinetto è una proprietà del progetto (2026-12-26)

**Scelta:** `Chart.craft` decide punti, simboli, parole e disegno; stesso editor, stesse foto, link e contatore. **Scartato:** una finestra separata, che avrebbe duplicato tutto. Chi lavora ai ferri non vede differenze, salvo la scelta in Schemi pronti e Progetti.
**Formato:** ricetta `schemaVersion` 3 solo per l'uncinetto, così le versioni vecchie avvisano di aggiornare; quelle ai ferri restano 1 e 2.
**Salita:** le catenelle non contano come maglia (vedi `docs/CROCHET.md`).
**Tra i due:** incollando da ferri a uncinetto passano solo i colori.
**Limiti:** niente disegno sul tessuto e niente capi sagomati a uncinetto.

## D42. Dalle ricette di Fabio agli schemi pronti (2026-12-26)

**Scelta:** gli schemi disegnati da Fabio sono riscritti in `core/library.ts`; i file ricetta restano in `personal-src/`, fuori da git. **Ripetizione:** di "Incrocio di trecce" si tengono 8 ferri su 12: gli ultimi 4 ricominciavano il motivo e, ripetendolo, avrebbero messo due incroci uguali di seguito.

## D43. Spostare un'area (2026-12-26)

**Scelta:** ogni spostamento è ricalcolato dallo schema di partenza, finché non si cambia selezione o si spegne il pulsante: ciò su cui l'area passa torna com'era, e basta un Annulla. L'area si ferma ai bordi e si allarga per non tagliare le trecce.
**Nome:** "Sposta area", perché "Sposta" muove già la vista.

## D44. Schemi propri (2026-12-26)

**Scelta:** una copia separata dai progetti (database versione 3): eliminare o modificare il progetto non la tocca. **Copia di sicurezza:** diventa versione 3 solo se contiene schemi propri, così senza si apre ancora nelle versioni vecchie, e con non si perdono in silenzio.

## D45. Il retro del jacquard (2026-12-26)

**Scelte di Fabio:** lavoro girato (destra e sinistra scambiate), fili liberi con quelli oltre 5 maglie evidenziati, ogni filo solo dalla prima all'ultima maglia del suo colore, solo a schermo.
**Con "Ripeti motivo"** i fili arrivano alla ripetizione accanto: si possono vedere fili lunghi che l'avviso sotto lo schema non conta, perché guarda un pezzo solo.
**Semplificazione:** niente fili fermati, code o passaggi in verticale tra un ferro e l'altro. A uncinetto non c'è: i fili restano dentro le maglie.

## D46. Quali punti aggiungere (2026-12-26)

**Scelta:** solo punti che stanno in una cella o in un incrocio e si spiegano da entrambi i lati. **Esclusi:** nupp, brioche, ferri accorciati (servono più ferri o un altro modello); 4 e 5 in 1, rari. **Compatibilità:** una ricetta con i punti nuovi non si apre in una versione vecchia, che lo dice.
**Figure:** disegnate da noi. Con 36 la striscia era troppo lunga: si filtrano per tipo, e "Tutte" comprende quelle personali.

## D47. Cerchi piatti, fuori dall'editor (2027-01-01)

**Scelta:** un calcolatore con disegno, separato dalla griglia e dal progetto: una griglia non può mostrare un cerchio, e così la ricetta non cambia. Le ultime scelte restano in `localStorage`; senza scelte valgono tipo di lavoro e campione del progetto aperto, che non viene mai modificato. Solo cerchi piatti, per scelta di Fabio.
**Numeri:** quelli convenzionali (6, 8, 12), non le altezze usate per il disegno, che sono approssimate e darebbero 9 per la mezza maglia alta. Per la maglia alta doppia 16, a metà tra 14 e 18. Per il legaccio 6 ogni 2 giri, dalla geometria, e non 8 come nella regola generica dei 4 a giro. Dove le fonti non concordano l'app scrive "circa".
**Semplificazione:** le maglie sono considerate tutte larghe uguali, così un giro ha la somma dei numeri di tutti i giri fino a lì. Chi ha una mano diversa usa il proprio campione; numeri che non danno un cerchio vengono rifiutati con una spiegazione.
**Sfalsamento:** un giro di aumenti sì e uno no gli aumenti si spostano a metà del tratto semplice, per non fare angoli.
**Punti nuovi:** un test obbliga a dare a ogni punto un numero o un motivo.
