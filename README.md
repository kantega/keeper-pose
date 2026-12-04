# Pose-analyse for keepere

En nettside som legger et skjelett over en keeper i sanntid og måler
kneknekk, reaksjonstid, retning og når tyngdepunktet er lavest. Laget for
workshopen «KI i keepertreningen» på Cupfinaleseminaret 11.12.2026, og for at
keepertrenere skal kunne bruke den selv etterpå.

Alt kjører i nettleseren med MediaPipe Pose (Apache 2.0). Modellen og koden
ligger i `web/vendor/`, så siden virker uten nett. Bildet forlater aldri
maskinen.

## Kom i gang

Krav: Python 3 (for en enkel webserver) og Chrome, Edge eller Safari.

```bash
npm start
```

Åpne <http://localhost:8000>. Kameraet krever `localhost` eller HTTPS.

## Brukerveiledning

### Med kamera (reaksjonstest)

1. Trykk «Bruk kamera» og gi nettleseren tilgang.
2. Still keeperen 2–3 meter fra kameraet, slik at hele kroppen er med.
3. Trykk «Reaksjonstest». Etter 2–4 sekunder lyser en ball opp på venstre
   eller høyre side.
4. Keeperen stuper mot ballen. Siden viser reaksjonstiden, om keeperen gikk
   til riktig side, og når hoftene var lavest.

Kamerabildet er speilvendt, som et speil. Venstre og høyre gjelder slik
bildet vises på skjermen.

### Med video fra mobilen

1. Film keeperen fra siden eller forfra, med hele kroppen i bildet.
2. Trykk «Last opp video». Videoen spilles av i halv fart.
3. Spill av til skuddet går, pause, og trykk «Marker skudd». Modellen må ha
   sett omtrent et sekund før skuddet for å kjenne grunnstillingen.
4. Spill av videre. Siden viser tiden fra skuddet til første bevegelse.

### Hva tallene betyr

| Mål | Hvordan det regnes |
| --- | --- |
| Kneknekk | Vinkelen hofte–kne–ankel, snitt av beina som synes. 180° er strakt bein |
| Reaksjonstid | Tid fra signal eller skudd til overkroppen har flyttet seg mer enn 8 % av lengden fra skulder til hofte |
| Retning | Hvilken vei overkroppen flyttet seg først |
| Tjuvstart | Overkroppen beveget seg før signalet, eller under 100 ms etter. Samme grense som i friidrett |
| Lavest tyngdepunkt | Når midten av hoftene var lavest i bildet de to første sekundene etter signalet |

### Begrensninger

- Kameraet har 50–100 ms forsinkelse. Reaksjonstiden i kameramodus blir
  derfor litt for lang. Bruk tallet til å sammenligne forsøk, ikke som
  fasit.
- Én person om gangen. Står flere i bildet, velger modellen én av dem.
- Dårlig lys, løse klær og kropp delvis utenfor bildet gir hoppende punkter.
- Midten av hoftene er et grovt anslag for tyngdepunktet.

## For utviklere

| Fil | Innhold |
| --- | --- |
| `web/index.html`, `web/styles.css` | Side og stil |
| `web/app.js` | Kamera, video, MediaPipe-løkke, reaksjonstest |
| `web/metrics.js` | Rene målefunksjoner (vinkler, start på bevegelse, laveste punkt) |
| `web/skeleton.js` | Tegner skjelettet i fargestilen kjent fra OpenPose, og hoftekurven |
| `web/vendor/mediapipe/` | MediaPipe 1.2.3 og `pose_landmarker_full.task`, se `NOTICE.md` |
| `tests/` | Enhetstester for `metrics.js` |

```bash
npm test                       # enhetstester med node:test
npx markdownlint-cli2 "*.md"   # markdown
pre-commit run --all-files
```

Siden er statisk og har ikke byggesteg. Ved push til `main` kjører
`.github/workflows/pages.yml` testene og publiserer `web/` på
<https://kantega.github.io/keeper-pose/>. Terskelen for bevegelse står i
`movementOnset` i `metrics.js`.
