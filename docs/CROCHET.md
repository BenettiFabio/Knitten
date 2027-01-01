# Uncinetto: regole usate dall'app

Lo schema copre solo lavori a righe o in tondo su griglia. I cerchi piatti si calcolano a parte, senza griglia (vedi sotto). Esclusi per ora granny square e centrini.

## Punti

`Altezza` serve al disegno (1 = maglia bassa) ed è approssimata; `Salita` sono le catenelle a inizio riga.

| Id | Nome | Sigla | Altezza | Salita |
| --- | --- | --- | --- | --- |
| `sl` | Maglia bassissima | mbss | 0,5 | 1 |
| `ch` | Catenella | cat | come la riga | 1 |
| `sc`, `scblo`, `scflo` | Maglia bassa, nel filo dietro, nel filo davanti | mb, mbd, mbf | 1 | 1 |
| `hdc` | Mezza maglia alta | mma | 1,5 | 2 |
| `dc`, `fpdc`, `bpdc` | Maglia alta, in rilievo davanti, in rilievo dietro | ma, rd, rt | 2 | 3 |
| `tr` | Maglia alta doppia | mad | 3 | 4 |

- Gli id seguono le sigle americane. Attenzione: in inglese britannico `dc` è la maglia bassa.
- Le sigle italiane cambiano da un autore all'altro: fa fede la legenda dello schema.
- La salita è quella della maglia più alta della riga.

## Convenzioni

- Lo schema mostra il lavoro visto dal diritto. In piano si gira a ogni riga: i punti in rilievo e quelli in un filo solo si scambiano (davanti diventa dietro).
- Le catenelle di salita **non contano come maglia**: così le celle dello schema sono tutte e sole le maglie. Molti modelli contano invece le 3 catenelle come prima maglia alta.
- Avvio: maglie + salita. La prima maglia va nella catenella `salita + 1` dall'uncinetto.
- `ch` nella griglia vuol dire una catenella che salta una maglia: la maglia sopra si lavora nello spazio.
- Le noccioline sporgono dal lato opposto a chi lavora: negli schemi pronti stanno sulle righe di ritorno.
- Cambio colore: i fili non usati si lavorano dentro le maglie, quindi niente avviso sui fili lunghi.

## Cerchi piatti

Un giro alto `h` allunga il bordo di `2πh`: con maglie larghe `w` servono `2π·h/w` maglie in più a ogni giro. L'app usa i numeri convenzionali, non l'`Altezza` della tabella sopra, che serve al disegno.

| Punto | Maglie in più a giro | Nota |
| --- | --- | --- |
| `sc`, `scblo`, `scflo` | 6 | fonti: 6-7 |
| `hdc` | 8 | fonti: 8-10 |
| `dc` | 12 | fonti: 10-12 |
| `fpdc`, `bpdc` | 12 | stima: come `dc` |
| `tr` | 16 | stima: fonti 14-18 |
| `cbobble` | 6 | stima: come `sc`, di cui ha l'altezza |
| Altro punto | `2π × maglie ÷ giri`, in 10 cm | arrotondato, tra 3 e 24 |

- Si comincia con quelle maglie nell'anello magico. In un cerchio misto ogni giro aggiunge il numero del proprio punto: 3 giri a maglia bassa e 2 a maglia alta danno 6, 12, 18, 30, 42. Vale se le maglie sono larghe uguali.
- Gli aumenti si distribuiscono e si sfalsano a giri alterni, altrimenti il cerchio diventa un esagono.
- Gli altri punti non hanno un numero: il motivo è in `NOT_A_ROUND`, in `src/core/circle.ts`.

## Fonti

- [Craft Yarn Council, simboli](https://www.craftyarncouncil.com/standards/crochet-chart-symbols): elenco dei punti e regola "visto dal diritto".
- [Creativa In](https://www.creativain.it/punti-base-uncinetto/), [Uncinettoland](http://uncinettoland.blogspot.com/2012/09/uncinetto-abbreviazioni-italianeinglesi.html): nomi e sigle italiane.
- [Yoncrochet](https://yoncrochet.com/blogs/technique/crochet-turning-chains-explained), [Purl & Hook](https://purlandhook.com/posts/how-to-turn-your-work-and-make-turning-chains), [Joanna's Crochet](https://www.joannascrochet.com/2025/11/crochet-stitch-height-guide-comparison.html): catenelle di salita e altezze.
- [Doradoes](https://doradoes.co.uk/2020/12/12/how-to-crochet-a-flat-circle/): maglie a giro per punto. [Knittle](https://knittle.app/it/journal/aumenti-e-diminuzioni-uncinetto), in italiano: 6 a maglia bassa, 12 a maglia alta.
- [FiberTools](https://fibertools.app/blog/crochet-circle-guide): i valori 6, 8, 12 e 16 come punto di partenza, con l'avviso che non sono uno standard per i singoli punti e vanno provati.
- [Knitting a flat circle, the math](https://www.inspirepoint.com/yarn/knitting-a-flat-circle-the-math-27090-.htm): la formula dal campione.

Da far controllare a chi lavora a uncinetto: spiegazioni dei punti, noccioline e scambio dei rilievi sulle righe di ritorno.
