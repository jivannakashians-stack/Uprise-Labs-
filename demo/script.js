// Uprise Labs — demo site behavior

(function verificationGate() {
  var html = document.documentElement;
  if (sessionStorage.getItem('uprise_verified') === '1') {
    html.classList.add('verified');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var ageCheck = document.getElementById('age-check');
    var researcherCheck = document.getElementById('researcher-check');
    var enterBtn = document.getElementById('enter-site-btn');
    var declineBtn = document.getElementById('decline-btn');
    var card = document.getElementById('verify-card');
    var decline = document.getElementById('verify-decline');

    if (!enterBtn) return;

    function updateEnterState() {
      var ok = ageCheck.checked && researcherCheck.checked;
      enterBtn.disabled = !ok;
    }

    ageCheck.addEventListener('change', updateEnterState);
    researcherCheck.addEventListener('change', updateEnterState);
    updateEnterState();

    enterBtn.addEventListener('click', function () {
      if (enterBtn.disabled) return;
      sessionStorage.setItem('uprise_verified', '1');
      html.classList.add('verified');
    });

    declineBtn.addEventListener('click', function () {
      card.classList.add('declined');
      decline.classList.add('visible');
    });
  });
})();

document.addEventListener('DOMContentLoaded', function () {
  // Mobile nav toggle
  var navTrigger = document.querySelector('.nav-trigger');
  var navRow = document.querySelector('.nav-row');
  if (navTrigger && navRow) {
    navTrigger.addEventListener('click', function () {
      navRow.classList.toggle('open');
    });
  }

  // FAQ accordion
  document.querySelectorAll('.faq-item').forEach(function (item) {
    var question = item.querySelector('.faq-question');
    question.addEventListener('click', function () {
      var wasOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach(function (openItem) {
        openItem.classList.remove('open');
      });
      if (!wasOpen) item.classList.add('open');
    });
  });

  // Catalog category filter
  var pills = document.querySelectorAll('.filter-pill');
  var cards = document.querySelectorAll('[data-category]');
  if (pills.length && cards.length) {
    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        pills.forEach(function (p) { p.classList.remove('active'); });
        pill.classList.add('active');
        var category = pill.getAttribute('data-filter');
        cards.forEach(function (card) {
          var show = category === 'all' || card.getAttribute('data-category') === category;
          card.style.display = show ? '' : 'none';
        });
      });
    });
  }

  // Mockup forms: prevent real submission, show a note instead
  document.querySelectorAll('form[data-mockup]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var note = form.querySelector('.form-note');
      if (note) note.classList.add('visible');
    });
  });

  // COA lookup mockup
  var coaForm = document.getElementById('coa-lookup-form');
  if (coaForm) {
    coaForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = document.getElementById('coa-lookup-input');
      var rows = document.querySelectorAll('[data-lot]');
      var query = input.value.trim().toUpperCase();
      var matched = false;
      rows.forEach(function (row) {
        var isMatch = query === '' || row.getAttribute('data-lot').toUpperCase().indexOf(query) !== -1;
        row.style.display = isMatch ? '' : 'none';
        if (isMatch && query !== '') matched = true;
      });
      var note = document.getElementById('coa-lookup-note');
      if (note) {
        note.textContent = query === '' ? '' : (matched ? 'Showing results for "' + input.value.trim() + '".' : 'No certificate found for that lot number.');
      }
    });
  }
});
