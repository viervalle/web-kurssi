// API:n osoite ja asiakasnumero
const API = "https://vectorsigma.org/briefer/api/v1";
const CUSTOMER = 9;

// Testaamista varten: aseta esim. 3, niin sivutus (cursor) näkyy helposti.
// Lopullisessa versiossa tämän pitää olla null, jolloin limit-parametria ei lähetetä.
const TESTI_LIMIT = null;

// Kerrotaan CSS:lle, että JavaScript toimii (ilman JS:ää valikko ja sisältö näkyvät aina)
document.documentElement.classList.add("js");

// Odotetaan, että HTML-sivu on latautunut
document.addEventListener("DOMContentLoaded", () => {
    kasitteleValikko();
    taytaVuosi();
    lataaKurssit();
    lataaAsiakastiedot();
    kasitteleKurssihaku();
    kasitteleLomake();
    kasittelePopover();
});


// 0. APUFUNKTIOT

// Rakentaa osoitteen URL-olion ja URLSearchParamsin avulla (ei merkkijonojen yhdistelyä)
function rakennaOsoite(polku, parametrit = {}) {
    const url = new URL(`${API}/${polku}`);

    Object.entries(parametrit).forEach(([avain, arvo]) => {
        if (arvo !== null && arvo !== undefined && arvo !== "") {
            url.searchParams.set(avain, arvo);
        }
    });

    return url;
}

// Mobiilivalikon avaus ja sulkeminen
function kasitteleValikko() {
    const painike = document.querySelector(".menu-toggle");
    const valikko = document.querySelector("#site-navigation");

    if (!painike || !valikko) return;

    function aseta(auki) {
        valikko.classList.toggle("is-open", auki);
        painike.setAttribute("aria-expanded", String(auki));
        painike.setAttribute("aria-label", auki ? "Sulje valikko" : "Avaa valikko");
    }

    painike.addEventListener("click", () => {
        aseta(!valikko.classList.contains("is-open"));
    });

    document.addEventListener("keydown", tapahtuma => {
        if (tapahtuma.key === "Escape" && valikko.classList.contains("is-open")) {
            aseta(false);
            painike.focus();
        }
    });
}

// Varasisältö: näytetään, jos kursseja ei saatu haettua
function naytaVarasisalto(nayta) {
    const laatikko = document.querySelector("#kurssi-varasisalto");
    if (laatikko) laatikko.hidden = !nayta;
}

function taytaVuosi() {
    document.querySelectorAll("[data-year]").forEach(paikka => {
        paikka.textContent = new Date().getFullYear();
    });
}


// 1. HAETAAN TIETOA API:STA

const MAX_YRITYKSET = 4;      // yhteensä enintään 4 pyyntöä
const ODOTUS_OLETUS = 2000;   // ms, jos Retry-After puuttuu
const ODOTUS_MAX = 8000;      // ms, ettei odotus veny liian pitkäksi

function odota(ms) {
    return new Promise(valmis => setTimeout(valmis, ms));
}

// Lukee Retry-After-otsikon (sekunteja tai päivämäärä) millisekunteina
function lueOdotusaika(vastaus) {
    const otsikko = vastaus.headers.get("Retry-After");
    let ms = ODOTUS_OLETUS;

    if (otsikko) {
        const sekunnit = Number(otsikko);

        if (!Number.isNaN(sekunnit)) {
            ms = sekunnit * 1000;
        } else {
            const paivays = Date.parse(otsikko);
            if (!Number.isNaN(paivays)) ms = paivays - Date.now();
        }
    }

    return Math.min(Math.max(ms, 500), ODOTUS_MAX);
}

// ilmoita = funktio, jolla näytetään käyttäjälle tilaviesti odotuksen aikana
async function haeData(osoite, ilmoita = () => {}) {
    for (let yritys = 1; yritys <= MAX_YRITYKSET; yritys++) {
        const vastaus = await fetch(osoite);

        // Palvelin pyytää odottamaan: odotetaan ja yritetään uudelleen
        if (vastaus.status === 429) {
            if (yritys === MAX_YRITYKSET) break;

            const ms = lueOdotusaika(vastaus);
            ilmoita(
                `Palvelin on ruuhkainen. Yritetään uudelleen ${Math.ceil(ms / 1000)} s kuluttua...`
            );
            await odota(ms);
            ilmoita("Ladataan...");
            continue;
        }

        if (!vastaus.ok) {
            throw new Error("Tietojen hakeminen epäonnistui.");
        }

        return await vastaus.json();
    }

    throw new Error("Palvelin on ruuhkainen. Yritä myöhemmin uudelleen.");
}


// 2. HAETAAN JA NÄYTETÄÄN KURSSIT

let seuraavaKursori = null;   // API:n antama cursor seuraavaa sivua varten
let ladattuYhteensa = 0;
let latausKaynnissa = false;
let latausVirhe = false;
let paivitaHaku = null;       // asetetaan kasitteleKurssihaku-funktiossa

function asetaKurssiTila(teksti) {
    const tila = document.querySelector("#kurssi-tila");
    if (tila) tila.textContent = teksti;
}

// Etsii vastauksesta seuraavan sivun cursorin
function haeSeuraavaKursori(data) {
    const arvo =
        data.next_cursor ??
        data.nextCursor ??
        data.next ??
        data.paging?.next ??
        data.meta?.next_cursor ??
        null;

    if (!arvo) return null;

    let kursori = String(arvo);

    // Jos "next" on kokonainen osoite, otetaan siitä cursor-parametri
    if (kursori.includes("cursor=")) {
        try {
            kursori = new URL(kursori, API).searchParams.get("cursor");
        } catch {
            return null;
        }
    }

    // Ei jäädä silmukkaan, jos sama cursor tulee uudelleen
    return kursori && kursori !== seuraavaKursori ? kursori : null;
}

async function lataaKurssit() {
    // Ladataan kursseja vain sivulla, jossa kurssilista on
    if (!document.querySelector("#kurssit")) return;
    if (latausKaynnissa) return;

    const painike = document.querySelector("#lisaa-kursseja");

    latausKaynnissa = true;
    latausVirhe = false;
    if (painike) painike.disabled = true;
    asetaKurssiTila("Ladataan kursseja...");

    try {
        const osoite = rakennaOsoite("items", {
            customer: CUSTOMER,
            limit: TESTI_LIMIT,
            cursor: seuraavaKursori
        });

        const data = await haeData(osoite, asetaKurssiTila);

        // API voi palauttaa kurssit eri rakenteissa
        const kurssit = Array.isArray(data)
            ? data
            : data.items || data.data || [];

        kurssit.forEach(kurssi => {
            naytaKurssi(kurssi);
        });

        ladattuYhteensa += kurssit.length;
        seuraavaKursori = kurssit.length ? haeSeuraavaKursori(data) : null;
        latausKaynnissa = false;

        // Painike näkyy vain, jos lisää kursseja on
        if (painike) painike.hidden = !seuraavaKursori;

        naytaVarasisalto(ladattuYhteensa === 0);

        if (ladattuYhteensa === 0) {
            asetaKurssiTila("Kursseja ei löytynyt.");
        } else if (paivitaHaku) {
            paivitaHaku();   // päivittää myös tilaviestin
        } else {
            asetaKurssiTila("Kurssit ladattu.");
        }

    } catch (virhe) {
        latausVirhe = true;
        asetaKurssiTila(virhe.message);
        naytaVarasisalto(ladattuYhteensa === 0);
    } finally {
        latausKaynnissa = false;
        if (painike) painike.disabled = false;
    }
}


// Yhden kurssin lisääminen sivulle
function naytaKurssi(kurssi) {
    const nimi = kurssi.name || kurssi.title || "Ajokorttikurssi";
    const kuvaus = kurssi.description || "";
    const hinta = kurssi.price || "";

    const teksti = `${nimi} ${kurssi.category || ""}`;
    const kirjain = teksti.match(/\b(A|B|T)\b/i);
    const luokka = kirjain ? kirjain[0].toLowerCase() : "b";

    const ryhma = document.querySelector(`#${luokka}-kurssi`);

    if (!ryhma) return;

    const kortti = document.createElement("article");
    kortti.className = "course-card";

    const otsikko = document.createElement("h3");
    otsikko.textContent = nimi;

    const kuvausTeksti = document.createElement("p");
    kuvausTeksti.textContent = kuvaus;

    const hintaTeksti = document.createElement("p");
    hintaTeksti.textContent = hinta ? `Hinta: ${hinta} €` : "";

    kortti.append(otsikko, kuvausTeksti, hintaTeksti);
    ryhma.appendChild(kortti);
}


// Lisää kursseja -painike
const lisaaPainike = document.querySelector("#lisaa-kursseja");

if (lisaaPainike) {
    lisaaPainike.addEventListener("click", lataaKurssit);
}


// 3. HAETAAN ASIAKKAAN TIEDOT

// Muuttaa merkkijonon, listan tai olion luettavaksi tekstiksi
function muotoile(arvo) {
    if (arvo === null || arvo === undefined) return "";
    if (Array.isArray(arvo)) return arvo.map(muotoile).filter(Boolean).join(", ");
    if (typeof arvo === "object") return Object.values(arvo).map(muotoile).filter(Boolean).join(" ");
    return String(arvo);
}

async function lataaAsiakastiedot() {
    const paikka = document.querySelector("#customer-info");
    if (!paikka) return;

    try {
        const osoite = rakennaOsoite("customer", {
            customer: CUSTOMER,
            lang: "fi"
        });
        const data = await haeData(osoite);

        const tiedot = data.customer || data;

        paikka.textContent = muotoile(
            tiedot.opening_hours || tiedot.hours
        );

    } catch (virhe) {
        paikka.textContent = virhe.message;
    }
}


// 4. KURSSIEN HAKU JA SUODATUS

function kasitteleKurssihaku() {
    const haku = document.querySelector("#Kurssi-haku");
    const suodatus = document.querySelector("#Kurssi-suodatus");
    const ryhmat = document.querySelectorAll(".course-group");

    if (!haku || !suodatus) return;

    // Palautetaan aiemmin tallennetut hakuehdot
    haku.value = localStorage.getItem("ajokaista-haku") || "";
    suodatus.value = localStorage.getItem("ajokaista-suodatus") || "Kaikki";

    function paivitaKurssit() {
        const hakusana = haku.value.toLowerCase();
        const valinta = suodatus.value;
        let naytettavia = 0;

        ryhmat.forEach(ryhma => {
            const teksti = ryhma.textContent.toLowerCase();
            const oikeaHakusana = teksti.includes(hakusana);
            const oikeaLuokka =
                valinta === "Kaikki" || ryhma.id.startsWith(valinta);

            ryhma.hidden = !(oikeaHakusana && oikeaLuokka);

            if (!ryhma.hidden) naytettavia++;
        });

        // Ei ylikirjoiteta "Ladataan..."- tai virheviestiä
        if (!latausKaynnissa && !latausVirhe) {
            asetaKurssiTila(
                naytettavia
                    ? `Näytetään ${naytettavia} kurssiryhmää.`
                    : "Hakua vastaavia kursseja ei löytynyt."
            );
        }

        // Tallennetaan hakuehdot
        localStorage.setItem("ajokaista-haku", haku.value);
        localStorage.setItem("ajokaista-suodatus", valinta);
    }

    paivitaHaku = paivitaKurssit;

    haku.addEventListener("input", paivitaKurssit);
    suodatus.addEventListener("change", paivitaKurssit);

    paivitaKurssit();
}


// 5. YHTEYDENOTTOLOMAKKEEN TARKISTUS

function kasitteleLomake() {
    const lomake = document.querySelector("#lomake-form");
    const tila = document.querySelector("#lomake-tila");

    if (!lomake) return;

    lomake.addEventListener("submit", tapahtuma => {
        tapahtuma.preventDefault();

        let ensimmainenVirhe = null;
        const kentat = lomake.querySelectorAll(
            "input, select, textarea"
        );

        kentat.forEach(kentta => {
            if (kentta.type === "submit" || kentta.type === "button") {
                return;
            }

            const virheellinen =
                !kentta.checkValidity() ||
                (kentta.type === "checkbox" && !kentta.checked);

            let virhe = kentta.dataset.errorId
                ? document.getElementById(kentta.dataset.errorId)
                : null;

            if (!virhe) {
                virhe = document.createElement("span");
                virhe.id = `virhe-${kentta.name}`;
                virhe.className = "field-error";
                kentta.after(virhe);
                kentta.dataset.errorId = virhe.id;
            }

            if (virheellinen) {
                virhe.textContent = kentta.validationMessage ||
                    "Tämä kohta pitää täyttää.";

                kentta.setAttribute("aria-invalid", "true");
                kentta.setAttribute("aria-describedby", virhe.id);

                if (!ensimmainenVirhe) {
                    ensimmainenVirhe = kentta;
                }
            } else {
                virhe.textContent = "";
                kentta.removeAttribute("aria-invalid");
                kentta.removeAttribute("aria-describedby");
            }
        });

        // Jos lomakkeessa on virheitä, siirrytään ensimmäiseen
        if (ensimmainenVirhe) {
            tila.textContent = "Tarkista lomakkeen virheet.";
            ensimmainenVirhe.focus();
            return;
        }

        // Onnistumisviesti
        const nimi = lomake.querySelector('[name="nimi"]');

        tila.textContent = nimi
            ? `Kiitos ${nimi.value}! Lomake on täytetty oikein.`
            : "Lomake on täytetty oikein.";
    });
}


// 6. POPOVER-VALIKKO

function kasittelePopover() {
    const painike = document.querySelector("#popover-button");
    const valikko = document.querySelector("#course-help-popover");

    if (!painike || !valikko) return;

    // Selain hoitaa avaamisen popovertarget-attribuutin avulla.
    // Tämä varmistaa toiminnan myös ilman selaimen popover-tukea.
    if (!("showPopover" in valikko)) {
        painike.addEventListener("click", () => {
            valikko.hidden = !valikko.hidden;
        });
    }
}
