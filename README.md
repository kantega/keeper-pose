# Pose-analyse for keepere

En nettside som legger et skjelett over deg i sanntid og måler reaksjonstid i
en serie: en ball lyser opp til venstre eller høyre, og du strekker hånden mot
den. Testen tas sittende foran PC-en. Laget for workshopen «KI i
keepertreningen» på Cupfinaleseminaret 11.12.2026, og for at keepertrenere
skal kunne bruke den selv etterpå.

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
2. Sitt foran kameraet med hendene foran brystet, synlige i bildet.
3. Velg antall reaksjoner (3, 5 eller 10) og hvor mange sekunder det minst
   skal gå mellom ballene (3–60, standard 10). Trykk «Start reaksjonstest».
4. Første ball lyser opp etter 3–5 sekunder, på venstre eller høyre side.
   Deretter kommer neste ball etter tiden du valgte, pluss opptil 3 sekunder
   tilfeldig, så den ikke kan forutses.
5. Strekk hånden ut mot ballen. Tiden for hvert forsøk kommer i listen
   «Forsøk» etter to sekunder, sammen med snittet så langt.
6. «Stopp» avslutter serien. Tidene står til du starter en ny.

Kamerabildet er speilvendt, som et speil. Venstre og høyre gjelder slik
bildet vises på skjermen.

## Slik regner siden

Modellen finner skuldrene og armene i hvert bilde, og siden tegner bare dem.
Alt måles fra bildet i det øyeblikket ballen lyser.

| Tall | Regel |
| --- | --- |
| Reaksjonstid | Fra ballen lyser til et håndledd krysser en oransje strek |
| Snitt | Gjennomsnittet av reaksjonstidene i serien, uten tjuvstart og bom |
| Tjuvstart | Reaksjonstid under 0,1 sekund, samme grense som i friidrett |

De oransje strekene står en halv skulderbredde ut til hver side fra der
håndleddet var da ballen lyste. Før ballen lyser, følger strekene hendene.

## Begrensninger

- Kameraet har 50–100 ms forsinkelse. Reaksjonstiden blir derfor litt for
  lang. Bruk tallet til å sammenligne forsøk, ikke som fasit.
- Én person om gangen. Står flere i bildet, velger modellen én av dem.
- Dårlig lys og hender utenfor bildet gir hoppende punkter.

## For utviklere

| Fil | Innhold |
| --- | --- |
| `web/index.html`, `web/styles.css` | Side og stil |
| `web/app.js` | Kamera, MediaPipe-løkke, reaksjonstest |
| `web/metrics.js` | Regelen som rene funksjoner |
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
