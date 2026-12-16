(() => {
  const $ = (selector, root = document) => root.querySelector(selector);

  const hdr = $('header');
  const menu = $('#menu');
  const nav = $('#nav');

  // Sticky header state
  const onScroll = () => {
    if (!hdr) return;
    hdr.classList.toggle('scrolled', window.scrollY > 8);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Mobile menu
  const setMenu = (isOpen) => {
    if (!menu || !nav) return;
    menu.setAttribute('aria-expanded', String(isOpen));
    nav.classList.toggle('open', isOpen);
  };

  if (menu) {
    menu.addEventListener('click', () => {
      const expanded = menu.getAttribute('aria-expanded') === 'true';
      setMenu(!expanded);
    });
  }

  if (nav) {
    nav.addEventListener('click', (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest('a')) {
        setMenu(false);
      }
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      setMenu(false);
    }
  });

  // Scroll reveal
  const reveals = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );
    for (const el of reveals) {
      observer.observe(el);
    }
  } else {
    for (const el of reveals) {
      el.classList.add('in');
    }
  }

  // Photos: reveal on load, remove cleanly on error so fallback background stays
  const images = document.querySelectorAll('.ph img');
  for (const img of images) {
    const markLoaded = () => img.classList.add('ok');
    if (img.complete && img.naturalWidth > 0) {
      markLoaded();
    }
    img.addEventListener('load', markLoaded);
    img.addEventListener('error', () => img.remove());
  }

  // FAQ accordion
  const faqButtons = document.querySelectorAll('.qa button');
  for (const btn of faqButtons) {
    btn.addEventListener('click', () => {
      const isOpen = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!isOpen));
      const controlsId = btn.getAttribute('aria-controls');
      const pane = controlsId ? document.getElementById(controlsId) : null;
      if (pane) {
        pane.classList.toggle('open', !isOpen);
      }
    });
  }

  // Form validation & submission
  const form = $('#form');
  const box = $('#formbox');

  const rules = {
    name: (value) => value.trim().length >= 2 || 'Please enter your name.',
    contact: (value) => {
      const trimmed = value.trim();
      if (!trimmed) return 'Enter a phone number or email.';
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
      const digitsOnly = trimmed.replace(/\D/g, '').length;
      const isPhone = digitsOnly >= 7 && /^[\d\s().+-]+$/.test(trimmed);
      return isEmail || isPhone || 'Enter a valid phone number or email.';
    },
    svc: (value) => Boolean(value) || 'Please choose a service.',
    zip: (value) => value.trim().length >= 3 || 'Enter a neighborhood or ZIP.'
  };

  const getFieldInput = (id) => {
    const el = document.getElementById(id);
    if (
      el instanceof HTMLInputElement ||
      el instanceof HTMLSelectElement ||
      el instanceof HTMLTextAreaElement
    ) {
      return el;
    }
    return null;
  };

  const checkField = (id) => {
    const el = getFieldInput(id);
    if (!el) return false;
    const result = rules[id](el.value);
    const isValid = result === true;
    const fieldWrap = el.closest('.f');
    const errEl = document.getElementById(`e-${id}`);

    if (fieldWrap) {
      fieldWrap.classList.toggle('bad', !isValid);
    }
    if (errEl) {
      errEl.textContent = isValid ? '' : result;
    }
    el.setAttribute('aria-invalid', String(!isValid));
    if (!isValid) {
      el.setAttribute('aria-describedby', `e-${id}`);
    } else {
      el.removeAttribute('aria-describedby');
    }
    return isValid;
  };

  for (const id of Object.keys(rules)) {
    const el = getFieldInput(id);
    if (!el) continue;
    el.addEventListener('blur', () => checkField(id));
    el.addEventListener('input', () => {
      if (el.closest('.f')?.classList.contains('bad')) {
        checkField(id);
      }
    });
  }

  if (form instanceof HTMLFormElement) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();

      const invalidIds = Object.keys(rules).filter((id) => !checkField(id));
      if (invalidIds.length > 0) {
        getFieldInput(invalidIds[0])?.focus();
        return;
      }

      // Replace YOUR_FORM_ID with your real Formspree endpoint when ready
      const ENDPOINT = 'https://formspree.io/f/YOUR_FORM_ID';
      const sendBtn = $('#send');
      const formErr = $('#formErr');
      const originalLabel = sendBtn instanceof HTMLElement ? sendBtn.textContent || 'Send request' : 'Send request';

      const showError = (message) => {
        if (formErr) {
          formErr.textContent = message;
          formErr.classList.add('show');
        }
      };

      if (formErr) {
        formErr.textContent = '';
        formErr.classList.remove('show');
      }

      if (ENDPOINT.includes('YOUR_FORM_ID')) {
        showError('The form isn’t connected yet. Add your Formspree endpoint in script.js.');
        return;
      }

      const payload = {};
      for (const [key, val] of new FormData(form).entries()) {
        payload[key] = String(val);
      }

      const nameInput = getFieldInput('name');
      const firstName = (nameInput?.value.trim().split(/\s+/)[0]) || 'there';

      const onSuccess = () => {
        const doneMsg = $('#doneMsg');
        const againBtn = $('#again');
        if (doneMsg) {
          doneMsg.textContent = `Thank you, ${firstName}. A dispatcher will be in touch shortly to confirm your window.`;
        }
        if (box) {
          box.classList.add('sent');
        }
        if (againBtn instanceof HTMLElement) {
          againBtn.focus({ preventScroll: true });
        }
      };

      if (payload._gotcha) {
        onSuccess();
        return;
      }

      if (sendBtn instanceof HTMLButtonElement) {
        sendBtn.disabled = true;
        sendBtn.textContent = 'Sending…';
      }

      fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(payload)
      })
        .then((response) =>
          response
            .json()
            .catch(() => ({}))
            .then((data) => {
              if (response.ok) {
                onSuccess();
              } else {
                const apiMsg = data?.errors?.[0]?.message;
                showError(apiMsg || 'Something went wrong. Please try again or call us.');
              }
            })
        )
        .catch(() => {
          showError('Network error. Please check your connection and try again, or call us.');
        })
        .finally(() => {
          if (sendBtn instanceof HTMLButtonElement) {
            sendBtn.disabled = false;
            sendBtn.textContent = originalLabel;
          }
        });
    });
  }

  const againBtn = $('#again');
  if (againBtn) {
    againBtn.addEventListener('click', () => {
      if (form instanceof HTMLFormElement) {
        form.reset();
        for (const badField of form.querySelectorAll('.bad')) {
          badField.classList.remove('bad');
        }
      }
      if (box) {
        box.classList.remove('sent');
      }
      const formErr = $('#formErr');
      if (formErr) {
        formErr.classList.remove('show');
      }
      getFieldInput('name')?.focus({ preventScroll: true });
    });
  }
})();
