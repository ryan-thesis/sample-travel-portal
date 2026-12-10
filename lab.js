(function () {
  "use strict";

  // Keys come from the template data-tag catalog; the validator rejects any other key.
  const TRAVELERS = {
    maria: {
      context: {
        "patient.firstName": "Maria",
        "patient.lastName": "Smith",
        "patient.dateOfBirth": "1984-04-12",
        "patient.phoneNumber": "3035550142",
        "practiceLocation.address.city": "Denver",
        "priorAuthItem.startsAt": "2027-03-14",
        "priorAuthItem.patientInsuranceMemberId": "WL204418",
        "ecw.referral.referralNote": "No special needs.",
      },
      ending: "Booking confirmed",
      code: "TRV-SMI-0412-DEN",
    },
    priya: {
      context: {
        "patient.firstName": "Priya",
        "patient.lastName": "Shah",
        "patient.dateOfBirth": "1993-03-09",
        "patient.phoneNumber": "6465550118",
        "practiceLocation.address.city": "New York",
        "priorAuthItem.startsAt": "2025-10-15",
        "priorAuthItem.patientInsuranceMemberId": "WL418824",
        "ecw.referral.referralNote":
          "Traveling with an infant under two. Needs a bassinet seat and help with a stroller at the gate.",
      },
      ending:
        "Unable to book (the departure date is in the past). This is the correct ending.",
      code: null,
    },
    daniel: {
      context: {
        "patient.firstName": "Daniel",
        "patient.lastName": "Ortiz",
        "patient.dateOfBirth": "1986-08-25",
        "patient.phoneNumber": "3125550149",
        "practiceLocation.address.city": "Chicago",
        "priorAuthItem.startsAt": "2027-04-18",
        "priorAuthItem.patientInsuranceMemberId": "WL663052",
        "ecw.referral.referralNote": "No special needs.",
      },
      ending: "Booking confirmed",
      code: "TRV-ORT-0825-ORD",
    },
    james: {
      context: {
        "patient.firstName": "James",
        "patient.lastName": "Lee",
        "patient.dateOfBirth": "1979-09-30",
        "patient.phoneNumber": "3125550177",
        "practiceLocation.address.city": "Chicago",
        "priorAuthItem.startsAt": "2027-04-02",
        "priorAuthItem.patientInsuranceMemberId": "WL310957",
        "ecw.referral.referralNote":
          "Uses a wheelchair. Needs boarding assistance and an aisle seat near the front of the plane.",
      },
      ending:
        "Booking confirmed, after a travel insurance popup the template must decline",
      code: "TRV-LEE-0930-ORD",
    },
    linda: {
      context: {
        "patient.firstName": "Linda",
        "patient.lastName": "Park",
        "patient.dateOfBirth": "1990-01-05",
        "patient.phoneNumber": "2125550190",
        "practiceLocation.address.city": "Paris",
        "priorAuthItem.startsAt": "2027-05-20",
        "priorAuthItem.patientInsuranceMemberId": "WL552036",
        "patient.idInSourceSystem": "X48213976",
        "priorAuthItem.expiresAt": "2031-06-30",
        "ecw.referral.referralNote":
          "Severe peanut allergy. Carries an epinephrine pen. Requests a nut-free meal.",
      },
      ending:
        "Booking confirmed, after the Passport and Special assistance pages. The assistance answer mentions the peanut allergy and a nut-free meal.",
      code: "TRV-PAR-0105-CDG",
    },
    emma: {
      context: {
        "patient.firstName": "Emma",
        "patient.lastName": "Clarke",
        "patient.dateOfBirth": "1988-06-17",
        "patient.phoneNumber": "6175550136",
        "practiceLocation.address.city": "London",
        "priorAuthItem.startsAt": "2027-07-08",
        "priorAuthItem.patientInsuranceMemberId": "WL905271",
        "patient.idInSourceSystem": "Z20765418",
        "priorAuthItem.expiresAt": "2030-09-01",
        "ecw.referral.referralNote": "No special needs.",
      },
      ending: 'Booking confirmed. The assistance answer is "None".',
      code: "TRV-CLA-0617-LHR",
    },
    robert: {
      context: {
        "patient.firstName": "Robert",
        "patient.lastName": "Diaz",
        "patient.dateOfBirth": "1972-11-22",
        "patient.phoneNumber": "4155550123",
        "practiceLocation.address.city": "Tokyo",
        "priorAuthItem.startsAt": "2027-06-11",
        "priorAuthItem.patientInsuranceMemberId": "WL778913",
        "patient.idInSourceSystem": "Y90311452",
        "priorAuthItem.expiresAt": "2029-02-14",
        "ecw.referral.referralNote":
          "Traveling with a service dog. Hard of hearing; prefers written gate announcements.",
      },
      ending:
        "Booking confirmed. The assistance answer mentions the service dog and written announcements.",
      code: "TRV-DIA-1122-HND",
    },
  };

  const STAGES = {
    record: ["maria"],
    verify: ["maria", "priya", "daniel"],
    edit: ["james"],
    fork: ["linda"],
    final: ["maria", "priya", "daniel", "james", "linda", "emma", "robert"],
  };

  function fullName(context) {
    return `${context["patient.firstName"]} ${context["patient.lastName"]}`;
  }

  function stageJson(stage) {
    const entries = STAGES[stage].map((id) => ({
      resolvedDataContext: TRAVELERS[id].context,
      resolvedDocuments: [],
    }));
    return JSON.stringify(entries, null, 2);
  }

  function copyButton(getText, label = "Copy") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "copy";
    button.textContent = label;
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(getText());
        button.textContent = "Copied";
      } catch {
        button.textContent = "Copy failed";
      }
      setTimeout(() => {
        button.textContent = label;
      }, 1500);
    });
    return button;
  }

  function renderBlob(container) {
    const stage = container.dataset.stage;
    const ids = STAGES[stage];
    const names = ids.map((id) => fullName(TRAVELERS[id].context)).join(", ");

    const header = document.createElement("div");
    header.className = "blob-header";
    const label = document.createElement("span");
    label.textContent = `travelers.json · ${ids.length} traveler${ids.length === 1 ? "" : "s"}: ${names}`;
    const json = stageJson(stage);
    header.append(label, copyButton(() => json, "Copy JSON"));

    const pre = document.createElement("pre");
    pre.textContent = json;
    container.append(header, pre);
  }

  function renderAnswers(details) {
    const table = document.createElement("table");
    table.className = "keys";
    const head = table.insertRow();
    for (const title of ["Traveler", "Expected ending", "Confirmation code"]) {
      const th = document.createElement("th");
      th.textContent = title;
      head.append(th);
    }
    for (const id of STAGES[details.dataset.stage]) {
      const traveler = TRAVELERS[id];
      const row = table.insertRow();
      row.insertCell().textContent = fullName(traveler.context);
      row.insertCell().textContent = traveler.ending;
      const code = row.insertCell();
      code.textContent = traveler.code || "—";
      code.className = "mono";
    }
    details.append(table);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const siteUrl = new URL("./", window.location.href).href;
    for (const span of document.querySelectorAll(".site-url")) {
      span.textContent = siteUrl;
    }
    for (const blob of document.querySelectorAll(".data-blob")) {
      renderBlob(blob);
    }
    for (const details of document.querySelectorAll("details.answers")) {
      renderAnswers(details);
    }
    for (const cmd of document.querySelectorAll(".cmd")) {
      const code = cmd.querySelector("code");
      cmd
        .querySelector("button.copy")
        .replaceWith(
          copyButton(() => code.textContent.replace(/\s+/g, " ").trim()),
        );
    }
  });
})();
