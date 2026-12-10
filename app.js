(function () {
  'use strict';

  const STORAGE_KEY = 'booking';

  const DESTINATION_CODES = {
    Denver: 'DEN',
    Chicago: 'ORD',
    'New York': 'JFK',
    Paris: 'CDG',
    Tokyo: 'HND',
    London: 'LHR',
  };

  const INTERNATIONAL_DESTINATIONS = new Set(['Paris', 'Tokyo', 'London']);

  const PASSPORT_FIELDS = ['passportNumber', 'passportExpiration', 'passportCountry'];

  const DOB_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;

  function isInternational(destination) {
    return INTERNATIONAL_DESTINATIONS.has(destination);
  }

  function showsInsuranceOffer(loyaltyNumber) {
    return /[13579]$/.test((loyaltyNumber || '').trim());
  }

  function toIsoDate(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  // Both sides are YYYY-MM-DD, so string order is date order.
  function isPastDate(isoDate, now = new Date()) {
    return isoDate < toIsoDate(now);
  }

  function formatIsoDate(isoDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || '');
    return match ? `${match[2]}/${match[3]}/${match[1]}` : isoDate || '';
  }

  function confirmationCode({ lastName, dateOfBirth, destination }) {
    const dob = DOB_PATTERN.exec(dateOfBirth || '');
    const destinationCode = DESTINATION_CODES[destination];
    if (!dob || !destinationCode || !lastName) {
      throw new Error('Booking is missing the last name, date of birth or destination');
    }
    const last3 = lastName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
    return `TRV-${last3}-${dob[1]}${dob[2]}-${destinationCode}`;
  }

  const helpers = {
    DESTINATION_CODES,
    isInternational,
    showsInsuranceOffer,
    isPastDate,
    formatIsoDate,
    confirmationCode,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = helpers;
  }

  if (typeof document === 'undefined') {
    return;
  }

  function loadBooking() {
    try {
      return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  }

  function updateBooking(patch) {
    const booking = { ...loadBooking(), ...patch };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
    return booking;
  }

  function go(page) {
    window.location.href = page;
  }

  function requireTraveler(booking) {
    if (!booking.lastName || !DOB_PATTERN.test(booking.dateOfBirth || '')) {
      window.location.replace('index.html');
      return false;
    }
    return true;
  }

  function bindForm(form) {
    const booking = loadBooking();
    for (const field of form.elements) {
      if (!field.name) continue;
      const saved = booking[field.name];
      if (field.type === 'radio') {
        field.checked = saved === field.value;
      } else if (saved !== undefined) {
        field.value = saved;
      }
      const save = () => {
        if (field.type === 'radio' && !field.checked) return;
        updateBooking({ [field.name]: field.value });
        setFieldError(field, '');
      };
      field.addEventListener('input', save);
      field.addEventListener('change', save);
    }
  }

  function setFieldError(field, message) {
    const container = field.closest('.field');
    const error = container && container.querySelector('.field-error');
    if (!error) return;
    error.textContent = message;
    error.hidden = !message;
    const inputs = field.type === 'radio' ? container.querySelectorAll('input') : [field];
    for (const input of inputs) {
      if (message) {
        input.setAttribute('aria-invalid', 'true');
      } else {
        input.removeAttribute('aria-invalid');
      }
    }
  }

  function validateRequired(form) {
    let firstInvalid = null;
    const checkedGroups = new Set();
    for (const field of form.querySelectorAll('[required]')) {
      let empty;
      if (field.type === 'radio') {
        if (checkedGroups.has(field.name)) continue;
        checkedGroups.add(field.name);
        empty = !form.querySelector(`input[name="${field.name}"]:checked`);
      } else {
        empty = field.value.trim() === '';
      }
      setFieldError(field, empty ? 'This field is required' : '');
      if (empty && !firstInvalid) firstInvalid = field;
    }
    return firstInvalid;
  }

  function onSubmit(form, handler) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const firstInvalid = validateRequired(form);
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }
      handler();
    });
  }

  const pages = {
    start() {
      document.getElementById('book-trip').addEventListener('click', () => {
        sessionStorage.clear();
        go('traveler.html');
      });
    },

    traveler(form) {
      bindForm(form);
      onSubmit(form, () => {
        const dob = form.elements.dateOfBirth;
        if (!DOB_PATTERN.test(dob.value.trim())) {
          setFieldError(dob, 'Enter the date as MM/DD/YYYY');
          dob.focus();
          return;
        }
        updateBooking({ dateOfBirth: dob.value.trim() });
        go('trip.html');
      });
    },

    trip(form) {
      if (!requireTraveler(loadBooking())) return;
      bindForm(form);
      const overlay = document.getElementById('searching-overlay');
      const modal = document.getElementById('insurance-modal');
      const continueBooking = (insurance) => {
        const booking = updateBooking({ insurance });
        modal.hidden = true;
        go(isInternational(booking.destination) ? 'passport.html' : 'review.html');
      };
      document.getElementById('add-insurance').addEventListener('click', () => continueBooking(true));
      document.getElementById('decline-insurance').addEventListener('click', () => continueBooking(false));
      onSubmit(form, () => {
        if (!isInternational(form.elements.destination.value)) {
          updateBooking(
            Object.fromEntries([...PASSPORT_FIELDS, 'assistance'].map((key) => [key, ''])),
          );
        }
        form.querySelector('button[type="submit"]').disabled = true;
        overlay.hidden = false;
        setTimeout(() => {
          overlay.hidden = true;
          if (showsInsuranceOffer(loadBooking().loyaltyNumber)) {
            modal.hidden = false;
            document.getElementById('add-insurance').focus();
          } else {
            continueBooking(false);
          }
        }, 2000);
      });
    },

    passport(form) {
      const booking = loadBooking();
      if (!requireTraveler(booking)) return;
      if (!isInternational(booking.destination)) {
        window.location.replace('review.html');
        return;
      }
      bindForm(form);
      onSubmit(form, () => go('assistance.html'));
    },

    assistance(form) {
      const booking = loadBooking();
      if (!requireTraveler(booking)) return;
      if (!isInternational(booking.destination)) {
        window.location.replace('review.html');
        return;
      }
      bindForm(form);
      onSubmit(form, () => go('review.html'));
    },

    review(form) {
      const booking = loadBooking();
      if (!requireTraveler(booking)) return;
      const rows = [
        ['First name', booking.firstName],
        ['Last name', booking.lastName],
        ['Date of birth', booking.dateOfBirth],
        ['Phone number', booking.phoneNumber],
        ['Destination', booking.destination],
        ['Departure date', formatIsoDate(booking.departureDate)],
        ['Cabin class', booking.cabinClass],
        ['Loyalty number', booking.loyaltyNumber],
      ];
      if (isInternational(booking.destination)) {
        rows.push(
          ['Passport number', booking.passportNumber],
          ['Passport expiration date', formatIsoDate(booking.passportExpiration)],
          ['Country of issue', booking.passportCountry],
          ['Special assistance', booking.assistance],
        );
      }
      rows.push(['Travel insurance', booking.insurance ? 'Yes' : 'No']);
      const list = document.getElementById('summary');
      for (const [label, value] of rows) {
        const term = document.createElement('dt');
        term.textContent = label;
        const detail = document.createElement('dd');
        detail.textContent = value || 'Not provided';
        list.append(term, detail);
      }
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        go(isPastDate(booking.departureDate || '') ? 'unable.html' : 'confirmed.html');
      });
    },

    confirmed() {
      const booking = loadBooking();
      if (!requireTraveler(booking) || !DESTINATION_CODES[booking.destination]) {
        window.location.replace('index.html');
        return;
      }
      document.getElementById('confirmation-code').textContent = confirmationCode(booking);
      document.getElementById('traveler-name').textContent =
        `${booking.firstName} ${booking.lastName}`;
      document.getElementById('trip-destination').textContent = booking.destination;
      document.getElementById('trip-date').textContent = formatIsoDate(booking.departureDate);
    },

    unable() {},
  };

  document.addEventListener('DOMContentLoaded', () => {
    const page = pages[document.body.dataset.page];
    if (page) page(document.querySelector('form'));
  });
})();
