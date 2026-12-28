# YOLK

App per seguire la dieta dall'iPhone: i pasti di ogni giorno, la spesa di ogni settimana e le cose da preparare. Fa parte di **STORMO**, con IRON (palestra) e Tartan (corsa).

Funziona senza rete e senza account. I dati restano sul telefono.

## Cosa fa

- **Oggi**: il pasto di adesso con le quantità da pesare, il resto della giornata, cosa scongelare o cuocere in anticipo.
- **Settimana**: tutti i giorni; un pasto si può cambiare, scambiare con un altro giorno o segnare come "mangio fuori".
- **Spesa**: una lista per settimana, in confezioni vere. Quello che dura non torna in lista finché non è finito. Dice cosa congelare.
- **Dieta**: andamento, settimana tipo da correggere, importazione ed esportazione.

## Mettere una dieta

La dieta si incolla come testo da «Carica la dieta»; il formato è in `js/data/example-diet.js`. Per un PDF o una foto c'è una richiesta già pronta da mandare a Claude.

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
| `js/data` | Catalogo degli alimenti, icone, esempi |
| `js/domain` | Le regole: dieta, spesa, scorte, cucina. Non toccano la pagina |
| `js/views` | Le schermate |
| `js/ui` | Pezzi comuni: finestra dal basso, navigazione, moduli |
| `js/device` | Condivisione, file, funzionamento senza rete |
| `docs/dati.md` | Formato dei dati salvati |

Le dipendenze vanno in una direzione sola: `views` → `ui`, `device` → `domain` → `state`, `data`.

## Pubblicare una versione

1. Aumenta `VERSION` in `sw.js` e `APP_VERSION` e `APP_DATE` in `js/config.js`.
2. Se hai aggiunto file, mettili nell'elenco di `sw.js`.
3. `npm test`, poi carica su `main`.
