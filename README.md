# Pose-analyse for keepere

En nettside som legger et skjelett over en keeper i sanntid og måler tre ting
i en reaksjonstest: reaksjonstid, side og hvor mye hoftene sank. I modusen
«Hånd» kan testen tas sittende foran PC-en. Laget for
workshopen «KI i keepertreningen» på Cupfinaleseminaret 11.12.2026, og for at
keepertrenere skal kunne bruke den selv etterpå.

Alt kjører i nettleseren med MediaPipe Pose (Apache 2.0). Modellen og koden
ligger i `web/vendor/`, så siden virker uten nett. Bildet forlater aldri
maskinen.

Siden ligger på <https://kantega.github.io/keeper-pose/>.

## Kom i gang lokalt

Krav: Python 3 (for en enkel webserver) og Chrome, Edge eller Safari.

```bash
npm start
```

Åpne <http://localhost:8000>. Kameraet krever `localhost` eller HTTPS.

## Brukerveiledning

1. Trykk «Bruk kamera» og gi nettleseren tilgang.
2. Still keeperen 2–3 meter fra kameraet, med ansiktet mot det og hele
   kroppen i bildet.
3. Velg «Stup» eller «Hånd». I «Hånd» sitter du foran kameraet med hendene
   foran brystet og strekker hånden mot ballen. Da måles bare reaksjonstid og
   side.
4. Velg antall reaksjoner (3, 5 eller 10) og trykk «Start reaksjonstest».
5. Første ball lyser opp etter 3–5 sekunder, på venstre eller høyre side.
   Deretter går det minst 10 sekunder mellom hver ball.
6. Keeperen stuper mot ballen. Tallene for hvert forsøk kommer i listen
   «Forsøk» etter to sekunder, sammen med snittet så langt.
7. «Stopp» avslutter serien. Tidene står til du starter en ny.

Kamerabildet er speilvendt, som et speil. Venstre og høyre gjelder slik
bildet vises på skjermen.

## Slik regner siden

Modellen finner skuldrene, hoftene og anklene i hvert bilde. Siden bruker
bare to punkter: den turkise prikken midt mellom skuldrene og den røde prikken
midt mellom hoftene. Alt måles fra bildet i det øyeblikket ballen lyser.

| Tall | Regel |
| --- | --- |
| Reaksjonstid | Fra ballen lyser til den turkise prikken krysser en oransje strek |
| Hånd | Samme regel på håndleddene: første håndledd som krysser sin oransje strek |
| Side | Riktig når prikken krysser streken på samme side som ballen |
| Hoftene sank | Hvor mye lavere den røde prikken kom de to første sekundene |
| Snitt | Gjennomsnittet av reaksjonstidene i serien, uten tjuvstart og bom |
| Tjuvstart | Reaksjonstid under 0,1 sekund, samme grense som i friidrett |

De oransje strekene står en halv skulderbredde ut til hver side fra der
prikken sto da ballen lyste. Før ballen lyser, følger strekene keeperen.

Hoftene sank regnes slik:

```text
hoftene sank = (laveste hoftehøyde − hoftehøyde da ballen lyste)
               / (anklenes høyde − hoftehøyde da ballen lyste)
```

Hoftehøydene måles i bildet. Nevneren er hvor høyt hoftene var over anklene
da ballen lyste. 0 % betyr at hoftene ikke sank, 100 % betyr at de kom helt
ned til der anklene var.

## Begrensninger

- Kameraet har 50–100 ms forsinkelse. Reaksjonstiden blir derfor litt for
  lang. Bruk tallet til å sammenligne forsøk, ikke som fasit.
- Én person om gangen. Står flere i bildet, velger modellen én av dem.
- Dårlig lys, løse klær og kropp delvis utenfor bildet gir hoppende punkter.

## For utviklere

| Fil | Innhold |
| --- | --- |
| `web/index.html`, `web/styles.css` | Side og stil |
| `web/app.js` | Kamera, MediaPipe-løkke, reaksjonstest |
| `web/metrics.js` | De tre reglene som rene funksjoner |
| `web/skeleton.js` | Skjelettet i OpenPose-farger, strekene og prikkene |
| `web/vendor/mediapipe/` | MediaPipe 1.2.3 og modellen, se `NOTICE.md` |
| `tests/` | Enhetstester for `metrics.js` |

```bash
npm test                       # enhetstester med node:test
npx markdownlint-cli2 "*.md"   # markdown
pre-commit run --all-files
```

Siden er statisk og har ikke byggesteg. Ved push til `main` kjører
`.github/workflows/pages.yml` testene og publiserer `web/` på GitHub Pages.
