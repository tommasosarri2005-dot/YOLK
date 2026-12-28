/** Un esempio di come si scrive una dieta da importare. */
export const EXAMPLE_DIET = `La mia dieta
dal 04/01/2027 al 04/02/2027

LUNEDÌ (Palestra) 1800 kcal, 140 g proteine
Colazione: 170 g yogurt greco + 4 fette biscottate
Pranzo: 90 g penne + 200 g petto di pollo + 10 g olio
Spuntino: 1 mela (180 g)
Cena: 2 uova + 150 g insalata + 90 g pane integrale

MARTEDÌ (Riposo)
Colazione: 2 uova sode + 60 g pan bauletto
Pranzo: mensa
Cena: cena libera`;

/** Da incollare in Claude insieme al PDF o alla foto della dieta. */
export const CONVERT_PROMPT = `Trascrivi la dieta che ti allego in questo formato, solo testo, senza commenti:

NOME DELLA DIETA
dal GG/MM/AAAA al GG/MM/AAAA

LUNEDÌ (tipo di giornata) 1800 kcal, 140 g proteine
Colazione: quantità alimento + quantità alimento
Spuntino del mattino: …
Pranzo: …
Spuntino: …
Cena: …
Spuntino di mezzanotte: …

Regole: un blocco per ogni giorno, da lunedì a domenica. Scrivi le quantità sempre prima dell’alimento, per esempio "200 g petto di pollo", "2 uova sode", "1 mela (180 g)". Unisci gli alimenti con " + ". Se un pasto non c’è, salta la riga. Se le calorie o le proteine di un giorno non sono scritte, non inventarle. Se i pasti cambiano da una settimana all’altra, scrivi SETTIMANA A, SETTIMANA B e così via sopra i giorni di ognuna.`;
