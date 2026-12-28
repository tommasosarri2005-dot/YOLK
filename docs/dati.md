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
| `bought` | Spesa fatta: `{ lunedì: { chicken: { amount, label } } }` |
| `stock` | Scorte scritte a mano: `{ chicken: { monday, amount } }` |
| `extras` | Aggiunte alla lista: `[{ id, week, name, isDone }]` |
| `foods` | Alimenti nuovi e modifiche al catalogo `js/data/foods.js` |
| `settings` | Giorno della spesa (domenica = 0), avvisi chiusi, ultimo backup |

## La dieta

```js
{
  name: 'La mia dieta',
  start: '2027-01-04',
  end: '2027-02-04',
  week: [ /* 7 giorni, da lunedì a domenica */
    { training: 'Palestra', kcal: 1800, protein: 140, meals: { lunch: pasto } },
  ],
}
```

`kcal` e `protein` sono quelli scritti nella dieta, oppure `null`. L'app non li calcola: se un pasto cambia, i valori di quel giorno spariscono.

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

I pasti senza quantità hanno `kind` (`note`, `free` per lo sgarro, `out` per "fuori casa"), il loro `text` e `items` vuoto.

## Quantità

`amount` è sempre nell'unità dell'alimento (`g`, `ml`, `pz`) e al netto degli scarti. In `bought` è quanto se ne ricava, non il peso comprato: 550 g di finocchi valgono 300 g.

## Backup

Il file esportato contiene gli stessi campi più `app`, `version` e `at`. I dati di versioni vecchie si completano da soli all'apertura.
