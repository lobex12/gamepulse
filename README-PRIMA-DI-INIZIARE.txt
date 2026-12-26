GAMEPULSE — BACKEND 1.0

COSA CONTIENE
- index.html: la tua app GamePulse v3 originale.
- server.js: backend Node.js con gli endpoint che l'HTML già chiama.
- .env.example: modello delle impostazioni segrete.

COSA FUNZIONA NEL BACKEND
1) GET /health — verifica che il server sia online.
2) GET /api/brawl-stars/player/:tag — legge il profilo tramite API Supercell.
3) GET /api/geometry-dash/user/:username — cerca il profilo sui server Geometry Dash.

IMPORTANTE: questo è il pacchetto sorgente pronto per il deploy, NON un backend già pubblicato. Per collegare account reali serve ancora pubblicare il server e inserire la propria chiave API Brawl Stars.

CONFIGURAZIONE BRAWL STARS
- La chiave si crea sul portale ufficiale: https://developer.brawlstars.com
- Il backend usa il proxy Brawl Stars di RoyaleAPI (https://bsproxy.royaleapi.dev) per evitare di richiedere un IP statico al tuo hosting.
- Nella creazione della chiave Supercell bisogna autorizzare l'IP indicato dalla documentazione del proxy RoyaleAPI: 45.79.218.79. Verifica sempre le istruzioni aggiornate del proxy prima di salvare la chiave.
- Inserisci la chiave nel valore BRAWL_STARS_API_KEY nelle variabili ambiente del servizio hosting. NON incollarla in index.html, in chat o in un repository pubblico.

GEOMETRY DASH
- Il backend interroga l'endpoint di ricerca profili dei server di gioco, senza chiedere password o credenziali Geometry Dash.
- È un'interfaccia non ufficiale documentata dalla community; disponibilità e limiti dipendono dai server Geometry Dash.

AVVIO LOCALE (solo se hai Node.js su un computer)
1. Installa Node.js 20 o superiore.
2. Apri questa cartella nel terminale.
3. Esegui: npm install
4. Copia .env.example in .env e inserisci la chiave Brawl Stars.
5. Esegui: npm start
6. Il backend risponde su http://localhost:8787/health

PUBBLICAZIONE
Il server deve essere distribuito su un hosting che supporti Node.js e variabili ambiente. Dopo la pubblicazione, copia l'URL HTTPS del backend nel campo Backend URL di GamePulse.

MESSAGGI PREVISTI
- BRAWL_NOT_CONFIGURED: manca la chiave API.
- PLAYER_NOT_FOUND: tag Brawl Stars non trovato.
- BRAWL_FORBIDDEN: chiave o IP autorizzato non corretto.
- GD_USER_NOT_FOUND: username Geometry Dash non trovato.
- *_NETWORK_ERROR: servizio esterno non raggiungibile.

SICUREZZA
- Non condividere la chiave API.
- Non inserire password o credenziali di gioco.
- Il backend applica un limite base di richieste.
- Prima di un uso pubblico reale andranno aggiunti autenticazione, protezione anti-abuso e una policy privacy.
