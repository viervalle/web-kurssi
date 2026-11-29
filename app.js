// Ajokaistan JavaScript

document.addEventListener("DOMContentLoaded", function () {

  // MOBIILIVALIKKO

  const menuButton = document.querySelector(".menu-toggle");
  const navigation = document.querySelector("#site-navigation");

  if (menuButton && navigation) {
    menuButton.addEventListener("click", function () {
      const open = menuButton.getAttribute("aria-expanded") === "true";

      menuButton.setAttribute("aria-expanded", String(!open));
      navigation.classList.toggle("is-open", !open);
    });
  }


  // ALATUNNISTEEN VUOSILUKU

  document.querySelectorAll("[data-year]").forEach(function (element) {
    element.textContent = new Date().getFullYear();
  });


  // KURSSIEN HAKU JA SUODATUS

  const search = document.querySelector("#Kurssi-haku");
  const filter = document.querySelector("#Kurssi-suodatus");
  const groups = document.querySelectorAll(".course-group");

  let status = document.querySelector("#kurssi-tila");

  // Luodaan tilateksti, jos sitä ei löydy HTML-tiedostosta.
  if (!status && groups.length > 0 && filter) {
    status = document.createElement("p");
    status.id = "kurssi-tila";
    status.setAttribute("role", "status");
    filter.parentElement.appendChild(status);
  }

  // Suodatetaan kursseja hakusanan ja ajokorttiluokan mukaan.
  function filterCourses() {
    if (!search || !filter) return;

    const word = search.value.toLowerCase().trim();
    const type = filter.value.toLowerCase();

    let count = 0;

    groups.forEach(function (group) {
      const text = group.textContent.toLowerCase();
      const groupType = group.id.charAt(0);

      const matchesWord = text.includes(word);
      const matchesType = type === "kaikki" || type === groupType;

      group.hidden = !(matchesWord && matchesType);

      if (!group.hidden) {
        count++;
      }
    });

    if (status) {
      if (count > 0) {
        status.textContent = "Näytetään " + count + " kurssia.";
      } else {
        status.textContent = "Hakua vastaavia kursseja ei löytynyt.";
      }
    }
  }

  if (search && filter) {
    search.addEventListener("input", filterCourses);
    filter.addEventListener("change", filterCourses);

    filterCourses();
  }


  // API-ASETUKSET

  const API = "https://vectorsigma.org/briefer/api/v1";
  const CUSTOMER = 10;


  // TIETOJEN HAKEMINEN

  // Jos palvelu palauttaa virheen 429, odotetaan ja yritetään uudelleen.
  async function getData(url) {

    for (let attempt = 0; attempt < 3; attempt++) {

      const response = await fetch(url);

      if (response.status === 429) {

        if (attempt === 2) {
          throw new Error(
            "Palvelu on ruuhkautunut. Yritä myöhemmin uudelleen."
          );
        }

        await new Promise(function (resolve) {
          setTimeout(resolve, 2000);
        });

      } else if (!response.ok) {

        throw new Error("Tietojen hakeminen epäonnistui.");

      } else {

        return await response.json();

      }
    }
  }
  // TUOTTEIDEN LISTA

  function getItems(data) {

    if (Array.isArray(data)) {
      return data;
    }

    if (data && Array.isArray(data.items)) {
      return data.items;
    }

    if (data && Array.isArray(data.data)) {
      return data.data;
    }

    return [];
  }

  // AJOKORTTILUOKAN TUNNISTAMINEN

  function getClass(item) {

    const text = (
      (item.name || "") + " " +
      (item.title || "") + " " +
      (item.category || "") + " " +
      (item.code || "")
    ).toUpperCase();

    if (text.includes("B")) {
      return "b";
    }

    if (text.includes("A")) {
      return "a";
    }

    if (text.includes("T")) {
      return "t";
    }

    return "";
  }


  // KURSSIN LISÄÄMINEN SIVULLE

  function addCourse(item) {

    const licenseClass = getClass(item);
    const group = document.querySelector("#" + licenseClass + "-kurssi");

    if (!group) {
      return;
    }

    const row = document.createElement("article");
    row.className = "course-row api-course";

    const name = document.createElement("strong");
    name.textContent = item.name || item.title || "Ajokorttikurssi";

    row.appendChild(name);

    if (item.description) {
      const description = document.createElement("p");
      description.textContent = item.description;
      row.appendChild(description);
    }

    if (item.price !== undefined && item.price !== null) {
      const price = document.createElement("p");
      price.textContent = "Hinta: " + item.price + " €";
      row.appendChild(price);
    }

    group.appendChild(row);
  }


  // KURSSIEN LATAAMINEN SIVU KERRALLAAN

  let offset = 0;
  const pageSize = 20;

  let moreButton = null;

  async function loadCourses() {

    const section = document.querySelector(".course-section");

    if (!section) {
      return;
    }

    // Luodaan Näytä lisää -painike.
    if (!moreButton) {

      moreButton = document.createElement("button");
      moreButton.type = "button";
      moreButton.className = "button button-dark";
      moreButton.textContent = "Näytä lisää kursseja";
      moreButton.hidden = true;

      moreButton.addEventListener("click", loadCourses);

      section.appendChild(moreButton);
    }

    if (status) {
      status.textContent = "Ladataan kursseja...";
    }

    moreButton.disabled = true;

    try {

      const url = API + "/items?customer=" + CUSTOMER +
        "&limit=" + pageSize + "&offset=" + offset;

      const data = await getData(url);
      const items = getItems(data);

      if (items.length === 0 && offset === 0) {

        if (status) {
          status.textContent = "Kursseja ei löytynyt.";
        }

        moreButton.hidden = true;
        return;
      }

      // Lisätään haetut kurssit sivulle.
      items.forEach(addCourse);

      offset += items.length;

      // Näytetään painike, jos seuraava sivu voi sisältää kursseja.
      moreButton.hidden = items.length < pageSize;

      if (status) {

        if (items.length > 0) {
          status.textContent = "Kursseja ladattu: " + offset + ".";
        } else {
          status.textContent = "Kaikki kurssit on ladattu.";
        }
      }

    } catch (error) {

      if (status) {
        status.textContent = error.message;
      }

      moreButton.hidden = false;

    } finally {

      moreButton.disabled = false;

    }
  }


  // AUTOKOULUN TIETOJEN LATAAMINEN

  async function loadCustomer() {

    const section = document.querySelector(".course-section");

    if (!section) {
      return;
    }

    const info = document.createElement("p");
    info.className = "customer-info";
    info.textContent = "Ladataan autokoulun tietoja...";

    section.insertBefore(info, section.firstChild);

    try {

      const url = API + "/customer?customer=" + CUSTOMER + "&lang=fi";

      const data = await getData(url);

      const customer = data.customer || data.data || data;

      const name = customer.name || customer.customer_name || "";
      const hours = customer.opening_hours || customer.hours || "";

      info.textContent = name;

      if (hours) {
        info.textContent += (name ? " – " : "") +
          "Aukioloajat: " + hours;
      }

      if (!name && !hours) {
        info.textContent = "Autokoulun tietoja ei ole saatavilla.";
      }

    } catch (error) {

      info.textContent =
        "Autokoulun tietojen lataaminen epäonnistui.";

    }
  }


  // KÄYNNISTETÄÄN TIETOJEN LATAUS

  loadCourses();
  loadCustomer();


  // LOMAKKEEN TARKISTUS

  const form = document.querySelector("#lomake-form");
  const formStatus = document.querySelector("#lomake-tila");

  if (form) {

    form.addEventListener("submit", function (event) {

      event.preventDefault();

      if (!form.checkValidity()) {

        form.reportValidity();

        if (formStatus) {
          formStatus.textContent = "Tarkista pakolliset kentät.";
        }

        return;
      }

      if (formStatus) {
        formStatus.textContent =
          "Tiedot on tarkistettu. Lomaketta ei vielä lähetetä palvelimelle.";
      }

    });
  }

});