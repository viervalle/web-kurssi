Suorituskyky: ennen ja jälkeen
Mittausympäristö
Työkalu: Lighthouse (Chrome DevTools, välilehti Lighthouse)
Asetukset: Mobile, Performance + Accessibility + SEO, uusi incognito-ikkuna ilman selainlaajennuksia
Verkko: GitHub Pages -osoite (ei localhost)
"Ennen"-versio: commit/tagi e4
"Jälkeen"-versio: commit _täytä_
Mittauspäivä: täytä
Tulokset (etusivu)
Mittari	Ennen	Jälkeen
Lighthouse Performance	täytä	täytä
Lighthouse Accessibility	täytä	täytä
Lighthouse SEO	täytä	täytä
Siirretty data yhteensä (Network)	täytä	täytä
Pyyntöjen määrä	täytä	täytä
Largest Contentful Paint (LCP)	täytä	täytä
Cumulative Layout Shift (CLS)	täytä	täytä
Total Blocking Time (TBT)	täytä	täytä

Tavoite: etusivu alle 1 Mt (Network-välilehti, "Disable cache" päällä, sivu ladattu uudelleen).

Tehdyt muutokset
Sisältö ilman JavaScriptiä: valikko näkyy aina, jos JS ei toimi (js-luokka lisätään vasta, kun skripti latautuu). Haku ja suodatus piilotetaan ilman JS:ää, koska ne eivät toimi. Kurssiryhmien perustiedot ovat HTML:ssä, ja <noscript>-viesti kertoo tilanteen.
API-listauksen varasisältö: jos kursseja ei saada haettua tai tulos on tyhjä, sivulle ilmestyy ilmoitus, ja HTML:n kurssiryhmät toimivat varasisältönä.
Kuvat: täytä: jokaiselle kuvalle width ja height, koko ennen/jälkeen, formaatti (esim. WebP), loading="lazy" ruudun alapuolisille kuville
prefers-reduced-motion: liike (pehmeä vieritys, hover-siirtymät) on vain, jos käyttäjä ei ole pyytänyt vähemmän liikettä. Jos pyyntö on päällä, animaatiot ja siirtymät lähes poistetaan.
Fontit: ei ladattavia fontteja, käytössä järjestelmän Arial.
Yksi jaettu tyylitiedosto ja yksi skripti (defer), ei kirjastoja eikä frameworkeja.
Kuvat
Tiedosto	Ennen (koko, formaatti)	Jälkeen (koko, formaatti)	width × height	lazy
täytä	täytä	täytä	täytä	täytä
Havainnot
täytä: mikä paransi eniten, mikä jäi vielä tekemättä