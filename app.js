
// API:n osoite ja asiakasnumero
const API = "https://vectorsigma.org/briefer/api/v1";
const CUSTOMER = 9;

// Odotetaan, että HTML-sivu on latautunut
document.addEventListener("DOMContentLoaded", () => {
    lataaKurssit();
    lataaAsiakastiedot();
    kasitteleKurssihaku();
    kasitteleLomake();
    kasittelePopover();
});


// 1. HAETAAN TIETOA API:STA

async function haeData(osoite) {
    const vastaus = await fetch(osoite);

    // Jos palvelin pyytää odottamaan
    if (vastaus.status === 429) {
        throw new Error("Palvelin on ruuhkainen. Yritä myöhemmin uudelleen.");
    }

    if (!vastaus.ok) {
        throw new Error("Tietojen hakeminen epäonnistui.");
    }

    return await vastaus.json();
}


// 2. HAETAAN JA NÄYTETÄÄN KURSSIT

let offset = 0;
const sivunKoko = 20;

async function lataaKurssit() {
    const tila = document.querySelector("#kurssi-tila");
    const painike = document.querySelector("#lisaa-kursseja");

    if (tila) tila.textContent = "Ladataan kursseja...";

    try {
        const osoite = `${API}/items?customer=${CUSTOMER}&limit=${sivunKoko}&offset=${offset}`;
        const data = await haeData(osoite);

        // API voi palauttaa kurssit eri rakenteissa
        const kurssit = Array.isArray(data)
            ? data
            : data.items || data.data || [];

        kurssit.forEach(kurssi => {
            naytaKurssi(kurssi);
        });

        offset += kurssit.length;

        if (tila) {
            tila.textContent = kurssit.length
                ? "Kurssit ladattu."
                : "Kursseja ei löytynyt.";
        }

        // Piilotetaan painike, jos lisää kursseja ei ole
        if (painike && kurssit.length < sivunKoko) {
            painike.hidden = true;
        }

    } catch (virhe) {
        if (tila) tila.textContent = virhe.message;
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

async function lataaAsiakastiedot() {
    try {
        const osoite = `${API}/customer?customer=${CUSTOMER}&lang=fi`;
        const data = await haeData(osoite);

        const tiedot = data.customer || data;
        const paikka = document.querySelector("#customer-info");

        if (paikka) {
            paikka.textContent =
                tiedot.opening_hours || tiedot.hours || "";
        }

    } catch (virhe) {
        const paikka = document.querySelector("#customer-info");

        if (paikka) paikka.textContent = virhe.message;
    }
}


// 4. KURSSIEN HAKU JA SUODATUS

function kasitteleKurssihaku() {
    const haku = document.querySelector("#Kurssi-haku");
    const suodatus = document.querySelector("#Kurssi-suodatus");
    const ryhmat = document.querySelectorAll(".course-group");
    const tila = document.querySelector("#kurssi-tila");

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

        if (tila) {
            tila.textContent = naytettavia
                ? `Näytetään ${naytettavia} kurssiryhmää.`
                : "Hakua vastaavia kursseja ei löytynyt.";
        }

        // Tallennetaan hakuehdot
        localStorage.setItem("ajokaista-haku", haku.value);
        localStorage.setItem("ajokaista-suodatus", valinta);
    }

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

            let virhe = document.querySelector(
                `#${kentta.dataset.errorId}`
            );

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
