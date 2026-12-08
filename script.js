(() => {
  document.documentElement.classList.add('js');

  // Footer year
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  // Sticky header border on scroll
  const header = document.querySelector('.site-header');
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Mobile nav
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('site-nav');
  const closeNav = () => {
    toggle.setAttribute('aria-expanded', 'false');
    nav.classList.remove('open');
  };
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!open));
    nav.classList.toggle('open', !open);
  });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) closeNav(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { closeNav(); toggle.focus(); }
  });

  // Highlight the nav link for the section in view
  const links = [...nav.querySelectorAll('a[href^="#"]:not(.btn)')];
  const sections = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((a) => {
          if (a.getAttribute('href') === '#' + entry.target.id) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => spy.observe(s));

    // Gentle reveal on scroll (skipped entirely with reduced motion via CSS)
    const reveal = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add('in'); obs.unobserve(entry.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.reveal').forEach((el, i) => {
      el.style.transitionDelay = (i % 4) * 50 + 'ms';
      reveal.observe(el);
    });
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
  }

  // "Ask about a date" links preselect the service in the form
  const serviceSelect = document.getElementById('f-service');
  document.querySelectorAll('[data-service]').forEach((a) => {
    a.addEventListener('click', () => { serviceSelect.value = a.dataset.service; });
  });

  // Inquiry form: validate, then send via FormSubmit (delivers to Nenna's email)
  const form = document.getElementById('inquiry-form');
  const summary = document.getElementById('error-summary');
  const status = document.getElementById('form-status');
  const submitBtn = form.querySelector('button[type="submit"]');
  const btnLabel = submitBtn.querySelector('.btn-label');

  const rules = {
    'f-name': (v) => v.trim() ? '' : 'Please enter your name.',
    'f-email': (v) => !v.trim() ? 'Please enter your email so I can reply.'
      : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'That email looks incomplete. Check for a typo, e.g. name@example.com.',
    'f-service': (v) => v ? '' : 'Please choose a service, or pick "Not sure yet".',
  };

  const validateField = (id) => {
    const input = document.getElementById(id);
    const msg = rules[id](input.value);
    const err = document.getElementById(id + '-err');
    err.textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return msg;
  };

  Object.keys(rules).forEach((id) => {
    const input = document.getElementById(id);
    input.addEventListener('blur', () => { if (input.value || input.getAttribute('aria-invalid')) validateField(id); });
    input.addEventListener('input', () => { if (input.getAttribute('aria-invalid') === 'true') validateField(id); });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    status.className = 'form-status';

    const errors = Object.keys(rules).map((id) => [id, validateField(id)]).filter(([, m]) => m);
    if (errors.length) {
      summary.hidden = false;
      summary.innerHTML = '<p style="margin:0 0 .4rem">Please fix the following:</p><ul style="list-style:disc;padding-left:1.2rem;margin:0">' +
        errors.map(([id, m]) => `<li><a href="#${id}">${m}</a></li>`).join('') + '</ul>';
      summary.focus();
      return;
    }
    summary.hidden = true;

    submitBtn.disabled = true;
    btnLabel.textContent = 'Sending…';
    try {
      const res = await fetch(form.action.replace('formsubmit.co/', 'formsubmit.co/ajax/'), {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new FormData(form),
      });
      const data = await res.json().catch(() => ({}));
      // First-ever submission: FormSubmit emails an activation link instead of delivering
      if (/activat/i.test(data.message || '')) {
        status.textContent = 'Almost there: FormSubmit has emailed an activation link to nfestavan@yahoo.com. Click it to start receiving inquiries.';
        status.classList.add('ok');
        return;
      }
      if (!res.ok || data.success === 'false' || data.success === false) throw new Error(data.message || 'Send failed');
      form.reset();
      status.textContent = 'Thank you! Your inquiry is on its way. I’ll be in touch within two days.';
      status.classList.add('ok');
    } catch (err) {
      // Form service unreachable (outage or a content blocker): keep what the
      // visitor typed and offer to send it by email instead.
      const fd = new FormData(form);
      const lines = [
        ['Name', 'name'], ['Email', 'email'], ['Phone', 'phone'], ['Service', 'service'],
        ['Preferred date', 'date'], ['Guests', 'guests'], ['Dietary needs', 'dietary'], ['Message', 'message'],
      ].map(([label, key]) => [label, (fd.get(key) || '').toString().trim()])
        .filter(([, v]) => v).map(([label, v]) => `${label}: ${v}`);
      const mailto = 'mailto:nfestavan@yahoo.com?subject=' + encodeURIComponent('Inquiry from your website') +
        '&body=' + encodeURIComponent(lines.join('\n'));
      status.innerHTML = 'The form couldn’t send right now, but your details are saved. ' +
        'Tap below to send them by email instead, or call <a href="tel:+14356555455">435-655-5455</a>.' +
        `<br><a class="btn btn-primary" href="${mailto}">Email my inquiry</a>`;
      status.classList.add('err');
    } finally {
      submitBtn.disabled = false;
      btnLabel.textContent = 'Send inquiry';
    }
  });

  // Returning from FormSubmit after a regular submission
  if (new URLSearchParams(location.search).get('sent') === '1') {
    status.textContent = 'Thank you! Your inquiry is on its way. I’ll be in touch within two days.';
    status.classList.add('ok');
    history.replaceState(null, '', location.pathname + '#inquire');
  }
})();

// Thanksgiving before/after slider
(() => {
  document.querySelectorAll('.ba-frame').forEach((frame) => {
    const range = frame.querySelector('.ba-range');
    const before = frame.querySelector('.ba-label-before');
    const after = frame.querySelector('.ba-label-after');
    const update = () => {
      const v = Number(range.value);
      frame.style.setProperty('--pos', v + '%');
      range.setAttribute('aria-valuetext', v <= 2 ? 'Showing the finished buffet'
        : v >= 98 ? 'Showing the empty table' : v + '% empty table, ' + (100 - v) + '% finished buffet');
      before.style.opacity = v < 12 ? 0 : 1;
      after.style.opacity = v > 88 ? 0 : 1;
    };
    range.addEventListener('input', update);
    update();
  });
})();
