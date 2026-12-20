(() => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Prevent spurious micro-scroll offset (e.g. font swap / scroll anchoring) on reload at top
  if (!window.location.hash) {
    const resetTopJitter = () => {
      if (window.scrollY > 0 && window.scrollY < 100) {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    };
    resetTopJitter();
    window.addEventListener('load', resetTopJitter, { once: true });
  }

  // 1. Header hairline once the page scrolls
  const header = document.querySelector('.site-header');
  if (header) {
    const syncHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', syncHeader, { passive: true });
    syncHeader();
  }

  // 1b. Story progress: current chapter in the header, a reading bar, and
  // aria-current on the nav link of the section being read
  const sections = Array.from(document.querySelectorAll('main section[data-chapter]'));
  const chapterNum = document.querySelector('.chapter-now-num');
  const chapterName = document.querySelector('.chapter-now-name');
  const progressBar = document.querySelector('.read-progress-bar');
  const navLinks = Array.from(document.querySelectorAll('.primary-nav a, .mobile-drawer a'));
  if (sections.length) {
    let lastId = '';
    let queued = false;
    const syncStory = () => {
      queued = false;
      const line = window.innerHeight * 0.35;
      let current = sections[0];
      for (const sec of sections) {
        if (sec.getBoundingClientRect().top <= line) current = sec;
      }
      // At the very bottom the last section may never cross the line
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        current = sections[sections.length - 1];
      }
      if (current.id !== lastId) {
        lastId = current.id;
        if (chapterNum) chapterNum.textContent = current.dataset.chapter;
        if (chapterName) chapterName.textContent = current.dataset.chapterName;
        // Replay a short swap animation (CSS skips it under reduced motion)
        const now = chapterNum && chapterNum.parentElement;
        if (now) {
          now.classList.remove('is-swapping');
          void now.offsetWidth;
          now.classList.add('is-swapping');
        }
        for (const a of navLinks) {
          if (a.getAttribute('href') === `#${current.id}`) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        }
      }
      if (progressBar) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const p = max > 0 ? Math.min(Math.max(window.scrollY / max, 0), 1) : 0;
        progressBar.style.transform = `scaleX(${p.toFixed(4)})`;
      }
    };
    const queue = () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(syncStory);
      }
    };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    syncStory();
  }

  // 2. Mobile navigation drawer
  const menuBtn = document.getElementById('menu-toggle');
  const mobileDrawer = document.getElementById('mobile-nav');
  if (menuBtn && mobileDrawer) {
    const setDrawer = (open) => {
      menuBtn.setAttribute('aria-expanded', String(open));
      mobileDrawer.hidden = !open;
    };

    menuBtn.addEventListener('click', () => {
      const isOpen = menuBtn.getAttribute('aria-expanded') === 'true';
      setDrawer(!isOpen);
    });

    mobileDrawer.addEventListener('click', (e) => {
      if (e.target.closest('a')) setDrawer(false);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !mobileDrawer.hidden) {
        setDrawer(false);
        menuBtn.focus();
      }
    });
  }

  // 3. Progressive-enhancement scroll reveal
  const revealEls = document.querySelectorAll('[data-reveal]');
  if (revealEls.length && !prefersReducedMotion && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js-motion');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    revealEls.forEach((el) => {
      // Siblings in one row get a small stagger
      const index = Array.prototype.indexOf.call(el.parentElement.children, el);
      el.style.setProperty('--reveal-delay', `${Math.min(index, 4) * 70}ms`);
      if (el.getBoundingClientRect().top < window.innerHeight * 0.95) {
        el.classList.add('is-visible');
      } else {
        observer.observe(el);
      }
    });
  }

  // 4. Hero mascot (eye tracking + click reactions)
  const mascotBtn = document.getElementById('mascot-btn');
  const pupils = document.querySelectorAll('.mascot-pupil');
  if (mascotBtn && pupils.length && !prefersReducedMotion) {
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let rafId = null;

    const tickPupils = () => {
      curX += (targetX - curX) * 0.18;
      curY += (targetY - curY) * 0.18;
      pupils.forEach((p) => {
        p.style.transform = `translate(${curX.toFixed(2)}px, ${curY.toFixed(2)}px)`;
      });
      if (Math.abs(targetX - curX) > 0.05 || Math.abs(targetY - curY) > 0.05) {
        rafId = requestAnimationFrame(tickPupils);
      } else {
        rafId = null;
      }
    };

    window.addEventListener(
      'pointermove',
      (e) => {
        const rect = mascotBtn.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > window.innerHeight) return;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height * 0.45;
        targetX = Math.max(-4, Math.min(4, (e.clientX - cx) / 55));
        targetY = Math.max(-3, Math.min(3, (e.clientY - cy) / 55));
        if (!rafId) rafId = requestAnimationFrame(tickPupils);
      },
      { passive: true }
    );
  }

  if (mascotBtn) {
    const bubble = mascotBtn.querySelector('.mascot-bubble');
    const confettiLayer = mascotBtn.querySelector('.confetti-layer');
    const mouth = document.getElementById('mascot-mouth');
    const laptopLed = document.getElementById('mascot-laptop-led');
    const defaultMouth = 'M162 154 C172 166, 188 166, 198 154';
    const confettiColors = ['#e11d74', '#3fb8cc', '#f2b98d', '#4cc38a', '#efe9de'];
    const reactions = [
      { text: 'shipping…', eyes: 'wink', mouth: 'M162 156 C174 168, 188 162, 198 150', led: '#4cc38a' },
      { text: 'mIRC mode', eyes: 'star', mouth: 'M172 154 A8 8 0 1 0 188 154 A8 8 0 1 0 172 154', led: '#e11d74' },
      { text: '100% coffee', eyes: 'happy', mouth: 'M160 152 Q180 170 200 152 Z', led: '#c9a26b' },
      { text: '0 bugs (probably)', eyes: 'normal', mouth: 'M166 156 Q180 150 194 156', led: '#3fb8cc' },
      { text: "console.log('yo')", eyes: 'happy', mouth: 'M164 154 C174 166, 186 166, 196 154', led: '#3fb8cc' },
      { text: 'hey there', eyes: 'normal', mouth: defaultMouth, led: '#4cc38a' },
    ];

    const spawnMascotConfetti = () => {
      if (prefersReducedMotion || !confettiLayer) return;
      for (let i = 0; i < 12; i += 1) {
        const spark = document.createElement('span');
        spark.className = 'confetti-spark';
        const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.35;
        const dist = 56 + Math.random() * 56;
        spark.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
        spark.style.setProperty('--dy', `${Math.sin(angle) * dist - 28}px`);
        spark.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 420)}deg`);
        spark.style.background = confettiColors[i % confettiColors.length];
        confettiLayer.appendChild(spark);
        spark.addEventListener('animationend', () => spark.remove(), { once: true });
      }
    };

    let lastIdx = -1;
    let clickCount = 0;
    let bubbleTimer;

    mascotBtn.addEventListener('click', () => {
      clickCount += 1;
      const isParty = clickCount % 5 === 0;
      let nextIdx = Math.floor(Math.random() * reactions.length);
      if (nextIdx === lastIdx) nextIdx = (nextIdx + 1) % reactions.length;
      lastIdx = nextIdx;

      const reaction = reactions[nextIdx];
      if (bubble) bubble.textContent = isParty ? 'overclocked' : reaction.text;
      mascotBtn.dataset.eyes = isParty ? 'star' : reaction.eyes;
      if (mouth) mouth.setAttribute('d', isParty ? 'M160 150 Q180 174 200 150 Z' : reaction.mouth);
      if (laptopLed) laptopLed.setAttribute('fill', isParty ? '#e11d74' : reaction.led);

      mascotBtn.classList.add('is-booped', 'show-bubble');
      mascotBtn.classList.toggle('is-party', isParty);
      spawnMascotConfetti();
      setTimeout(() => mascotBtn.classList.remove('is-booped'), 160);

      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => {
        mascotBtn.classList.remove('show-bubble', 'is-party');
        mascotBtn.dataset.eyes = 'normal';
        if (mouth) mouth.setAttribute('d', defaultMouth);
      }, 2200);
    });
  }

  // 5. Before / after craft slider
  const craftCompare = document.getElementById('craft-compare');
  const craftSlider = document.getElementById('craft-slider');
  if (craftCompare && craftSlider) {
    const syncCompare = () => {
      const val = Number(craftSlider.value);
      craftCompare.style.setProperty('--compare', `${val}%`);
      craftSlider.setAttribute('aria-valuetext', `${val} percent final page`);
    };
    craftSlider.addEventListener('input', syncCompare);
    syncCompare();
  }

  // 6. Live Trenggalek clock (WIB / Asia/Jakarta)
  const clockEl = document.getElementById('local-clock');
  if (clockEl) {
    const wibFormatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const updateClock = () => {
      clockEl.textContent = `${wibFormatter.format(new Date())} WIB`;
    };
    updateClock();
    let clockInterval = setInterval(updateClock, 1000);
    document.addEventListener('visibilitychange', () => {
      clearInterval(clockInterval);
      if (!document.hidden) {
        updateClock();
        clockInterval = setInterval(updateClock, 1000);
      }
    });
  }

  // 7. mIRC window in the hero (type commands, or /mirc anywhere to jump to it)
  const mircWindow = document.getElementById('mirc');
  const mircLog = document.getElementById('mirc-log');
  const mircForm = document.getElementById('mirc-cmd-form');
  const mircInput = document.getElementById('mirc-cmd-input');

  if (mircWindow && mircLog && mircForm && mircInput) {
    const wibTime = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    const appendLog = (text, cls = 'mirc-sys') => {
      const p = document.createElement('p');
      const tsSpan = document.createElement('span');
      tsSpan.className = 'mirc-ts';
      tsSpan.textContent = `[${wibTime.format(new Date())}] `;
      const bodySpan = document.createElement('span');
      bodySpan.className = cls;
      bodySpan.textContent = text;
      p.append(tsSpan, bodySpan);
      mircLog.appendChild(p);
      mircLog.scrollTop = mircLog.scrollHeight;
    };

    mircLog.addEventListener('click', () => {
      if (!window.getSelection().toString()) mircInput.focus({ preventScroll: true });
    });

    mircForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = mircInput.value.trim();
      if (!raw) return;
      mircInput.value = '';
      const cmd = raw.toLowerCase();

      if (cmd === '/help') {
        appendLog('* Commands: /stack, /slap, /theme, /clear, /quit');
      } else if (cmd === '/stack') {
        appendLog('<@bagas> SIMRS/EMR · TypeScript · React Native · Next.js · GraphQL · Modern CSS', 'mirc-nick');
      } else if (cmd === '/slap') {
        appendLog('* bagas slaps a glowing gradient around a bit with a large trout', 'mirc-action');
      } else if (cmd === '/theme' || cmd === '/pink') {
        appendLog('* Theme: warm paper, night ink, one #e11d74 accent. Bricolage Grotesque + JetBrains Mono', 'mirc-join');
      } else if (cmd === '/clear') {
        mircLog.textContent = '';
        appendLog('* Channel buffer cleared');
      } else if (cmd === '/quit' || cmd === '/exit') {
        appendLog('* No quitting the hero. Scroll down for the work instead');
      } else if (cmd === '/mirc') {
        appendLog('* Already here');
      } else {
        appendLog(`<guest> ${raw}`, 'mirc-join');
      }
    });

    // Typing /mirc anywhere jumps to the window and focuses the input
    let keyBuffer = '';
    document.addEventListener('keydown', (e) => {
      const target = e.target;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        keyBuffer = (keyBuffer + e.key.toLowerCase()).slice(-5);
        if (keyBuffer === '/mirc') {
          keyBuffer = '';
          mircWindow.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'center' });
          mircInput.focus({ preventScroll: true });
          appendLog('* Welcome back to #craft', 'mirc-join');
        }
      }
    });
  }

  // 8. Copy email
  const copyBtn = document.getElementById('copy-email-btn');
  const copyFeedback = document.getElementById('copy-feedback');
  const contactEmail = (copyBtn && copyBtn.dataset.email) || 'bagasaditiya11@gmail.com';
  if (copyBtn && copyFeedback) {
    let copyTimer;
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(contactEmail);
        copyFeedback.textContent = 'Copied';
      } catch {
        copyFeedback.textContent = 'Select and copy the email';
      }
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copyFeedback.textContent = '';
      }, 2600);
    });
  }

  // 9. Contact form: validate, then hand the note to the visitor's mail app
  const form = document.getElementById('contact-form');
  const emailInput = document.getElementById('contact-email');
  const msgInput = document.getElementById('contact-message');
  const formStatus = document.getElementById('form-status');

  if (form && emailInput && msgInput && formStatus) {
    const validateField = (field) => {
      const errorEl = document.getElementById(field.getAttribute('aria-describedby'));
      if (!errorEl) return field.checkValidity();

      let msg = '';
      if (field.validity.valueMissing) {
        msg = field === emailInput ? 'Enter your email address' : 'Write a short note';
      } else if (field.validity.typeMismatch) {
        msg = 'Enter a valid email, like name@domain.com';
      } else if (field.validity.tooShort) {
        msg = `Write at least ${field.minLength} characters`;
      }

      if (msg) {
        field.setAttribute('aria-invalid', 'true');
        errorEl.textContent = msg;
        errorEl.hidden = false;
        return false;
      }

      field.removeAttribute('aria-invalid');
      errorEl.textContent = '';
      errorEl.hidden = true;
      return true;
    };

    [emailInput, msgInput].forEach((field) => {
      let touched = false;
      field.addEventListener('blur', () => {
        if (field.value.trim() !== '' || touched) {
          touched = true;
          validateField(field);
        }
      });
      field.addEventListener('input', () => {
        touched = true;
        if (field.getAttribute('aria-invalid') === 'true') validateField(field);
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const emailOk = validateField(emailInput);
      const msgOk = validateField(msgInput);

      if (!emailOk || !msgOk) {
        (emailOk ? msgInput : emailInput).focus();
        return;
      }

      const subject = encodeURIComponent(`Note from ${emailInput.value.trim()}`);
      const body = encodeURIComponent(`${msgInput.value.trim()}\n\nReply to: ${emailInput.value.trim()}`);
      window.location.href = `mailto:${contactEmail}?subject=${subject}&body=${body}`;

      formStatus.hidden = false;
      formStatus.textContent = 'Your mail app should open with the note. If it does not, copy the email above';
    });
  }
})();
