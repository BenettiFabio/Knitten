# Maglia ai ferri: simboli, lavorazioni, schemi di base

Fonte principale: [Craft Yarn Council](https://www.craftyarncouncil.com/standards/knit-chart-symbols) (CYC). Le voci con \* vengono da altre fonti o dalla legenda in `personal-src/`.
I nomi italiani sono proposte per l'interfaccia, da far rivedere alla destinataria: in Italia le abbreviazioni variano da autore ad autore.

`Prende` e `crea` sono `consumes` e `produces` del modello. "Sul rovescio" è ciò che si lavora nei ferri di ritorno per ottenere lo stesso aspetto sul diritto.

## Punti singoli

| Sigla      | Nome italiano                 | Sul rovescio | Prende | Crea | v1  |
| ---------- | ----------------------------- | ------------ | ------ | ---- | --- |
| k          | Diritto                       | p            | 1      | 1    | sì  |
| p          | Rovescio                      | k            | 1      | 1    | sì  |
| yo         | Gettato                       | yo           | 0      | 1    | sì  |
| k1 tbl     | Diritto ritorto               | p1 tbl       | 1      | 1    | sì  |
| p1 tbl     | Rovescio ritorto              | k1 tbl       | 1      | 1    | sì  |
| sl wyb     | Passata, filo dietro          | sl wyf       | 1      | 1    | sì  |
| sl wyf     | Passata, filo davanti         | sl wyb       | 1      | 1    | sì  |
| k1 wrap x2 | Maglia allungata, filo doppio | p1 wrap x2   | 1      | 1    | sì  |
| k1b \*     | Diritto nella maglia sotto    | p1b          | 1      | 1    | sì  |
| bobble     | Nocciolina                    |              | 1      | 1    | sì  |
| bead \*    | Perlina                       | bead         | 1      | 1    | sì  |
| no stitch  | Nessuna maglia                |              | 0      | 0    | sì  |

## Diminuzioni

| Sigla       | Nome italiano                               | Pende a                  | Sul rovescio | Prende | Crea | v1  |
| ----------- | ------------------------------------------- | ------------------------ | ------------ | ------ | ---- | --- |
| k2tog       | 2 insieme a diritto                         | destra                   | p2tog        | 2      | 1    | sì  |
| ssk         | Accavallata semplice (2 insieme a sinistra) | sinistra                 | ssp          | 2      | 1    | sì  |
| p2tog       | 2 insieme a rovescio                        | destra                   | k2tog        | 2      | 1    | sì  |
| ssp         | 2 insieme a rovescio ritorto                | sinistra                 | ssk          | 2      | 1    | sì  |
| k3tog       | 3 insieme a diritto                         | destra                   | p3tog        | 3      | 1    | sì  |
| sk2p / sssk | Accavallata doppia                          | sinistra                 | sssp         | 3      | 1    | sì  |
| s2kp2       | Accavallata doppia centrale                 | centro                   | sspp2        | 3      | 1    | sì  |
| p3tog       | 3 insieme a rovescio                        | destra                   | k3tog        | 3      | 1    | sì  |
| sssp        | 3 insieme a rovescio, a sinistra            | sinistra                 | sssk         | 3      | 1    | sì  |
| dec 4-to-1  | 4 in 1                                      | destra, sinistra, centro |              | 4      | 1    |     |
| dec 5-to-1  | 5 in 1                                      |                          |              | 5      | 1    |     |

## Aumenti

| Sigla                      | Nome italiano                        | Prende      | Crea        | v1  |
| -------------------------- | ------------------------------------ | ----------- | ----------- | --- |
| k1fb                       | Diritto davanti e dietro             | 1           | 2           | sì  |
| p1fb \*                    | Rovescio davanti e dietro            | 1           | 2           | sì  |
| k1-yo-k1 (1-to-3)          | Aumento doppio                       | 1           | 3           | sì  |
| M1R, M1L                   | Aumento intercalare destro, sinistro | 0           | 1           | sì  |
| M1 purlwise                | Aumento intercalare a rovescio       | 0           | 1           | sì  |
| lifted inc R, L            | Aumento sollevato destro, sinistro   | da definire | da definire |     |
| inc 1-to-4, 1-to-5         | Da 1 maglia 4, 5                     | 1           | 4, 5        |     |

Per gli aumenti sollevati va deciso se il simbolo comprende la maglia di base.

## Trecce

Nome `A/B` più direzione. Le maglie totali non cambiano.

- **RC** (incrocio a destra): maglie in sospeso **dietro**, la corda davanti pende a destra.
- **LC** (incrocio a sinistra): maglie in sospeso **davanti**, la corda davanti pende a sinistra.
- **RPC / LPC**: come sopra, ma le maglie che passano dietro sono lavorate a rovescio.

| Celle | Incroci CYC          | v1  |
| ----- | -------------------- | --- |
| 2     | 1/1 RC, LC, RPC, LPC | sì  |
| 3     | 2/1 RC, LC, RPC, LPC | sì  |
| 4     | 2/2 RC, LC, RPC, LPC | sì  |
| 4 \*  | 3/1 RC, LC, RPC, LPC | sì  |
| 5     | 2/1/2 RPC, LPC       |     |
| 6 \*  | 3/3 RC, LC, RPC, LPC | sì  |
| 8 \*  | 4/4 RC, LC           | sì  |

Il motore deve generare gli incroci da parametri (corda davanti, corda dietro, direzione, rovescio), non da un elenco fisso. In piano gli incroci si lavorano di norma sui ferri diritti: segnalare quelli sui ferri di ritorno.

## Altri simboli

Avvio, chiusura e maglia rimasta dopo la chiusura (CYC). Rimandati \*: nupp, maglia pescata sotto, smock, brioche, ferri accorciati.

## Convenzioni grafiche

| Punto    | CYC         | Alternativa                  |
| -------- | ----------- | ---------------------------- |
| Diritto  | Cella vuota | Linea verticale (giapponese) |
| Rovescio | Punto       | Trattino (giapponese)        |

I simboli non sono universali: ogni schema esportato deve avere la propria legenda.

## Istruzioni scritte

- Si scrive ciò che fanno le mani: in piano i ferri di ritorno usano la colonna "Sul rovescio".
- `*...* per n volte` è una sequenza ripetuta nel ferro; `[...]` è il riquadro di ripetizione.
- L'accavallata semplice è spiegata come passa 1, lavora 1, accavalla. Il simbolo CYC è ssk: stessa inclinazione, aspetto quasi uguale.
- La nocciolina ha molte varianti: ne è spiegata una comune.
- Le spiegazioni sono in `HOW`, in `src/core/instructions.ts`, e vanno riviste da chi lavora a maglia.

## Tipi di lavorazione

| Tipo                                   | Contenuto                                      | Fase        |
| -------------------------------------- | ---------------------------------------------- | ----------- |
| Diritto e rovescio                     | Coste, grane, cesti, motivi a rilievo          | v1          |
| Trina                                  | Gettati e diminuzioni                          | v1          |
| Trecce e aran                          | Incroci, corde in movimento                    | v1          |
| Punti ritorti                          | Maglie ritorte, spesso con incroci 1/1         | v1          |
| Punti passati e texture                | Maglie passate, noccioline                     | v1 parziale |
| Colore                                 | Jacquard, fair isle, intarsio                  | v2          |
| Brioche, double face, ferri accorciati | Tecniche che richiedono estensioni del modello | da valutare |

## Schemi fondamentali da includere

Selezione editoriale di classici: nessuna fonte trovata li classifica per popolarità. Le ripetizioni sono indicative e di alcuni punti esistono varianti. Ogni schema va controllato con una fonte e superare il test di lavorabilità prima di entrare nell'app.

| Schema                            | Tipo    | Maglie x ferri |
| --------------------------------- | ------- | -------------- |
| Maglia rasata                     | Base    | 1 x 2          |
| Rasata rovescia                   | Base    | 1 x 2          |
| Legaccio                          | Base    | 1 x 2          |
| Coste 1/1                         | Coste   | 2 x 2          |
| Coste 2/2                         | Coste   | 4 x 2          |
| Coste ritorte 1/1                 | Coste   | 2 x 2          |
| Grana di riso                     | Texture | 2 x 2          |
| Grana di riso doppia              | Texture | 2 x 4          |
| Punto cesto                       | Texture | 8 x 8          |
| Rombi a rilievo                   | Texture | da definire    |
| Trina a fori semplici             | Trina   | da definire    |
| Feather and fan (onde)            | Trina   | 18 x 4         |
| Zigzag traforato                  | Trina   | da definire    |
| Rombi traforati                   | Trina   | da definire    |
| Foglie traforate                  | Trina   | da definire    |
| Treccia 2/2 a destra e a sinistra | Trecce  | 4 + bordi      |
| Treccia 3/3 a destra e a sinistra | Trecce  | 6 + bordi      |
| Treccia a onda                    | Trecce  | da definire    |
| Treccia intrecciata a tre corde   | Trecce  | da definire    |
| Ferro di cavallo                  | Trecce  | da definire    |
| Nido d'ape                        | Trecce  | da definire    |
| Rombo aran                        | Trecce  | da definire    |

Jacquard inclusi dalla v0.2, disegnati per l'app: gattini, musetti e zampette, cuori, stella nordica, abeti, zigzag a tre colori. Dalla v0.3 anche cuori in fila e onde a due fili.

Dalla v1.3 anche: coste spezzate e diagonali; zigzag, triangoli, cuori e zampette a rilievo; traliccio, ferro di cavallo, foglie, tralcio e coste traforati; onda grande, treccina, OXO e gufetti; jacquard con ranocchie, topolini, lumache, pesciolini, pied de poule e scacchi. Ricostruiti a memoria dalle strutture classiche: i test ne controllano conteggio e ripetizione, non la fedeltà a una fonte. Le foglie traforate sono una versione dell'app, da ferro di cavallo sfalsato.

Dalla v2.1 anche: coste 3/3, coste sfalsate ([mistake rib](https://www.edieeckman.com/2017/09/26/tip-tuesday-mistake-stitch-rib/)), mezza costa inglese (variante con la maglia sotto sul diritto, come su [Knitty](https://knitty.com/ISSUEdf23/PATTlinger/TEMPLATEpattern.html)), rasata con righe a rovescio, punto andaluso, punto lino, punto tallone, trecce 4/4. Andaluso, lino e tallone sono a memoria: da confrontare con una fonte. Per il quarto ferro dell'andaluso le fonti non concordano; qui è a rovescio.

Nel jacquard i fili non usati passano sul retro. Il lavoro classico (fair isle) usa due colori per ferro. I passaggi lunghi vanno fermati sul retro; per grandi zone di colore si usa l'intarsio. L'app segnala i passaggi oltre 5 maglie e i ferri con più di due fili, senza bloccare.

I nomi delle grane sono ambigui: "moss" e "seed" indicano punti diversi o lo stesso punto a seconda della fonte.

## Cerchi piatti

Stessa formula dell'uncinetto: `2π × maglie ÷ ferri` in 10 cm dice quante maglie aggiungere a ogni giro. Ai ferri si aumenta a giri alterni, quindi il doppio ogni 2 giri.

| Lavoro | Maglie in più | Nota |
| --- | --- | --- |
| Maglia rasata, rasata rovescia, rasata ritorta | 8 ogni 2 giri | 4 a giro in media |
| Legaccio | 6 ogni 2 giri | stima: con 2 giri alti come 1 maglia larga la formula dà 6,3; la regola generica dei 4 a giro darebbe 8 |
| Altro punto | dal campione | arrotondato, tra 3 e 24 ogni 2 giri |

- Si avviano le maglie di un paio di giri (8 o 6). Giri dispari senza aumenti, giri pari con aumenti davanti e dietro.
- In un cerchio misto, al giro di aumento si sommano i numeri dei giri passati. Da una maglia ne escono al massimo 2: ciò che non ci sta passa al giro di aumento dopo.
- Legaccio in tondo: giri dispari a rovescio, giri di aumento a diritto.
- Trecce, trine, coste e maglie passate cambiano troppo le proporzioni: serve il campione.

Fonti: [Medallion knitting](https://en.wikipedia.org/wiki/Medallion_knitting) (4 aumenti a giro in media, con un giro semplice in mezzo), [la formula](https://www.inspirepoint.com/yarn/knitting-a-flat-circle-the-math-27090-.htm), [cerchi a legaccio](https://static1.squarespace.com/static/5aa59f63aa49a1e31007d0a7/t/66353119c763ba61b6df48a5/1714762009708/Better+math+for+knitting+garter+stitch+circles.pdf) (proporzione 1:2, aumenti sui giri a diritto). Da far controllare a chi lavora a maglia.

## Altre fonti

- [Elenco esteso di simboli](https://knittingchart.com/knitting-chart-symbols)
- [Glossario italiano](https://ferricorti.com/glossario/) e [simboli in italiano](https://knittle.app/it/journal/simboli-schema-maglia)
- [Punti base di Vogue Knitting](https://www.vogueknitting.com/pattern-help/how-to/techniques-abbreviations/basic-knitting-stitches/) e [raccolta di Sarah Maker](https://sarahmaker.com/knitting-stitches/)
- [Teoria della trina, TKGA](https://tkga.org/article/lace-theory-by-mary-e-jacobs/)
