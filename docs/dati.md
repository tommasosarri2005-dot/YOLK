# I dati salvati

L'app salva tutto in un solo oggetto nel `localStorage`, con la chiave `yolk-v1`. Lo legge e lo scrive solo `js/state.js`.

Le date sono testo `AAAA-MM-GG`. La giornata cambia alle 4 del mattino, così lo spuntino di mezzanotte resta nel giorno giusto. I pasti sono `breakfast`, `lunch`, `snack`, `dinner`, `night`.

| Campo | Contenuto |
|---|---|
| `diet` | La dieta in uso, oppure `null` |
| `previousDiet` | Quella di prima, per tornare indietro |
| `done` | Pasti spuntati: `{ data: ["breakfast", "lunch"] }` |
| `prepared` | Cose preparate: `{ data: ["thaw", "eggs"] }` |
| `changes` | Pasti cambiati per un giorno solo: `{ data: { dinner: pasto } }` |
| `movedDays` | Giornate scambiate: `{ data: data da cui prende pasti e allenamento }` |
| `pauses` | Pause: `[{ start, end, reason, added }]`; `added` sono i giorni aggiunti alla fine |
| `eaten` | Fuori programma: `{ data: [{ id, text, meal }] }` |
| `diary` | Com'è andata: `{ data: { hunger, energy, note } }`, da 1 a 5 |
| `water` | Bicchieri d'acqua: `{ data: 6 }` |
| `weights` | Pesate: `{ data: kg }`, una al giorno |
| `savedMeals` | Pasti salvati: `[{ id, name, meal }]` |
| `bought` | Spesa fatta: `{ lunedì: { chicken: { amount, label, cost } } }` |
| `stock` | Scorte contate prima della prima settimana: `{ chicken: { monday, amount } }` |
| `cooking` | Il pasto sul fuoco, vuoto se non si cucina: `{ meal, portions, startedAt }` |
| `counts` | Scorte contate durante la dieta: `{ chicken: { date, amount, slots, bought } }` |
| `prices` | Prezzi: `{ chicken: { value, amount } }`, euro per quella quantità |
| `extras` | Aggiunte alla lista: `[{ id, week, name, isDone }]` |
| `foods` | Alimenti nuovi e modifiche al catalogo `js/data/foods.js` |
| `avoided` | Alimenti che non si mangiano: `["cod"]` |
| `settings` | Giorno e ora della spesa, orari dei pasti, acqua, peso obiettivo (`weightGoal`, 0 se non c'è), ordine dei reparti, ultimo backup |

In `counts`, `slots` sono i pasti di quel giorno già mangiati al momento del conto e `bought` quanto era già stato comprato: così dopo si aggiunge e si toglie solo quello che è successo dopo.

## La dieta

```js
{
  name: 'La mia dieta',
  start: '2027-01-04',
  end: '2027-02-04',
  weeks: [ /* di solito una; se sono di più si alternano */
    [ /* 7 giorni, da lunedì a domenica */
      { training: 'Palestra', kcal: 1800, protein: 140, meals: { lunch: pasto } },
    ],
  ],
}
```

`kcal` e `protein` sono quelli scritti nella dieta, oppure `null`: allora l'app li stima dai valori in `js/data/nutrition.js` e li mostra con "≈". Cambiando un pasto della settimana tipo tornano `null`; cambiandolo per un giorno solo si aggiunge o si toglie la differenza stimata.

Fino alla versione 4 c'era una settimana sola, in `week`: `js/state.js` la converte all'apertura.

## Un pasto

```js
{
  label: 'Pre-palestra', // facoltativo
  dish: 'Frittata',      // facoltativo
  items: [
    { food: 'chicken', amount: 200 },
    { food: 'eggs', amount: 2, how: 'sode' },
    { food: 'apple', amount: 1, grams: 200 }, // solo se diverso dal peso solito
    { food: 'salad', amount: null },          // a piacere
  ],
}
```

I pasti senza quantità hanno `kind` (`note`, `free` per lo sgarro, `out` per "fuori casa", `skip` se saltato), il loro `text` e `items` vuoto.

## Quantità

`amount` è sempre nell'unità dell'alimento (`g`, `ml`, `pz`) e al netto degli scarti. In `bought` è quanto se ne ricava, non il peso comprato: 550 g di finocchi valgono 300 g.

## Backup

Il file esportato contiene gli stessi campi più `app`, `version` e `at`. I dati di versioni vecchie si completano da soli all'apertura.

## Il peso in comune tra IRON e YOLK

Due app della schermata Home non possono leggere i dati l'una dell'altra. Il punto d'incontro è `peso.json` in un repository **privato** di GitHub, con `{ count, days: { data: kg }, goal }`. Il codice è in `js/stormo`, identico nelle due app: se si cambia in una va copiato nell'altra, insieme a `tests/stormo.test.js`.

Repository, chiave e ultima versione concordata stanno nel `localStorage` con la chiave `yolk-link`, fuori dai dati: così la chiave non finisce nei backup. Confrontando la versione concordata con le due copie si capisce chi ha cambiato cosa. Chi perde i dati o ripristina un backup vecchio non cancella le pesate dell'altra app.
