# YOLK

App per seguire la dieta dall'iPhone: i pasti di ogni giorno, la spesa di ogni settimana e le cose da preparare. Fa parte di **STORMO**, con IRON (palestra) e Tartan (corsa).

Funziona senza rete e senza account. I dati restano sul telefono.

## Cosa fa

- **Oggi**: il pasto di adesso con le quantità, come cucinarlo perché sia pronto tutto insieme, cosa scongelare o cuocere in anticipo, acqua, fuori programma, com'è andata.
- **Settimana**: un pasto si può cambiare, scambiare, ripetere, saltare o segnare come "mangio fuori"; una giornata intera si scambia con un'altra. Il menu si manda a chi cucina.
- **Spesa**: una lista per settimana, in confezioni vere, con il costo. Quello che dura non torna in lista finché non è finito. «In casa» dice cosa c'è e cosa usare prima.
- **Peso**: la pesata del mattino, la media di 7 giorni, il grafico, l'obiettivo. Può essere in comune con IRON.
- **Dieta**: andamento, valori, sostituzioni equivalenti, pause, settimane alternate, promemoria nel calendario, importazione ed esportazione.

## Mettere una dieta

La dieta si incolla come testo da «Carica la dieta»; il formato è in `js/data/example-diet.js`. Per un PDF o una foto c'è una richiesta già pronta da mandare a Claude.

Se i pasti cambiano di settimana in settimana, si scrive `SETTIMANA A`, `SETTIMANA B` sopra i giorni di ognuna.

Il repository è pubblico: le diete personali non vanno messe qui. `js/data/starter-diet.js` resta vuoto.

## Installarla

Dopo aver attivato GitHub Pages (Settings → Pages → Branch `main`), apri l'indirizzo con Safari, tocca Condividi e «Aggiungi alla schermata Home».

## Lavorarci

```bash
npm install
npm start       # http://localhost:8000
npm test
npm run lint
npm run format
```

Non c'è compilazione: i file pubblicati sono quelli del repository.

| Cartella | Contenuto |
|---|---|
| `js/data` | Catalogo degli alimenti, valori nutrizionali, cotture, icone, esempi |
| `js/domain` | Le regole: dieta, pasti, spesa, scorte, valori, cucina. Non toccano la pagina |
| `js/views` | Le schermate |
| `js/ui` | Pezzi comuni: finestra dal basso, navigazione, moduli |
| `js/device` | Condivisione, file, funzionamento senza rete |
| `js/stormo` | Il peso in comune con IRON: cartella identica nelle due app |
| `intro` | Il video di apertura, la sua prima immagine e l'uovo che vola nella Home |
| `docs/dati.md` | Formato dei dati salvati |

Le dipendenze vanno in una direzione sola: `views` → `ui`, `device` → `domain` → `state`, `data`.

## Da dove vengono i numeri

- Calorie e macronutrienti: valori medi, da tabelle e etichette comuni. Sono stime.
- Peso da crudo a cotto: tabella di conversione di ATS Brescia per la ristorazione scolastica.
- Giorni in frigo: Ministero della Salute e FoodSafety.gov.

## Pubblicare una versione

1. Aumenta `VERSION` in `sw.js` e `APP_VERSION` e `APP_DATE` in `js/config.js`.
2. Se hai aggiunto file, mettili nell'elenco di `sw.js`.
3. `npm test`, poi carica su `main`.
