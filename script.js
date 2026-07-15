(() => {
  "use strict";

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointerQuery = window.matchMedia("(pointer: fine)");
  const reduceMotion = () => motionQuery.matches;

  const body = document.body;
  const header = document.getElementById("siteHeader");
  const burger = document.getElementById("burger");
  const mobileMenu = document.getElementById("mobileMenu");
  const scrollProgress = document.getElementById("scrollProgress");
  const backToTop = document.getElementById("backToTop");
  const mobileSticky = document.getElementById("mobileSticky");
  const formSection = document.getElementById("formulario");

  let formIsVisible = false;
  let lastFocusedBeforeMenu = null;
  let scrollTicking = false;

  const getFocusableMenuItems = () => {
    if (!mobileMenu) return [];
    return [...mobileMenu.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter((element) => !element.hidden && element.getClientRects().length > 0);
  };

  const setMenuState = (isOpen, { restoreFocus = false } = {}) => {
    if (!burger || !mobileMenu) return;

    if (isOpen) lastFocusedBeforeMenu = document.activeElement;

    burger.classList.toggle("is-open", isOpen);
    mobileMenu.classList.toggle("open", isOpen);
    burger.setAttribute("aria-expanded", String(isOpen));
    burger.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
    mobileMenu.setAttribute("aria-hidden", String(!isOpen));
    body.classList.toggle("menu-open", isOpen);

    if (isOpen) {
      window.requestAnimationFrame(() => getFocusableMenuItems()[0]?.focus());
    } else if (restoreFocus) {
      const focusTarget = lastFocusedBeforeMenu instanceof HTMLElement ? lastFocusedBeforeMenu : burger;
      focusTarget?.focus({ preventScroll: true });
    }
  };

  if (burger && mobileMenu) {
    burger.addEventListener("click", () => {
      setMenuState(!mobileMenu.classList.contains("open"));
    });

    mobileMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setMenuState(false));
    });

    document.addEventListener("keydown", (event) => {
      if (!mobileMenu.classList.contains("open")) return;

      if (event.key === "Escape") {
        event.preventDefault();
        setMenuState(false, { restoreFocus: true });
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = getFocusableMenuItems();
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    document.addEventListener("pointerdown", (event) => {
      if (!mobileMenu.classList.contains("open")) return;
      if (!mobileMenu.contains(event.target) && !burger.contains(event.target)) {
        setMenuState(false);
      }
    });
  }

  const scrollToTarget = (target) => {
    target.scrollIntoView({
      behavior: reduceMotion() ? "auto" : "smooth",
      block: "start"
    });
  };

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (event) => {
      const targetId = anchor.getAttribute("href");
      if (!targetId || targetId === "#") return;

      let target;
      try {
        target = document.querySelector(targetId);
      } catch {
        return;
      }

      if (!target) return;
      event.preventDefault();
      scrollToTarget(target);
    });
  });

  const calculateFormVisibility = () => {
    if (!formSection) return false;
    const rect = formSection.getBoundingClientRect();
    return rect.top < window.innerHeight * 0.92 && rect.bottom > window.innerHeight * 0.08;
  };

  const updateScrollUI = () => {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 0);
    const progress = maxScroll > 0 ? Math.min((scrollTop / maxScroll) * 100, 100) : 0;

    if (scrollProgress) scrollProgress.style.width = `${progress}%`;
    if (header) header.classList.toggle("is-scrolled", scrollTop > 18);
    if (backToTop) backToTop.classList.toggle("is-visible", scrollTop > 650);

    if (mobileSticky) {
      if (!("IntersectionObserver" in window)) formIsVisible = calculateFormVisibility();
      mobileSticky.classList.toggle(
        "is-visible",
        scrollTop > 420 && !formIsVisible && !body.classList.contains("menu-open")
      );
    }
  };

  const requestScrollUIUpdate = () => {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(() => {
      updateScrollUI();
      scrollTicking = false;
    });
  };

  window.addEventListener("scroll", requestScrollUIUpdate, { passive: true });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 920 && mobileMenu?.classList.contains("open")) {
      setMenuState(false);
    }
    requestScrollUIUpdate();
  }, { passive: true });
  window.addEventListener("orientationchange", requestScrollUIUpdate, { passive: true });
  window.addEventListener("pageshow", requestScrollUIUpdate);

  if (formSection && mobileSticky && "IntersectionObserver" in window) {
    const formVisibilityObserver = new IntersectionObserver((entries) => {
      formIsVisible = entries.some((entry) => entry.isIntersecting);
      requestScrollUIUpdate();
    }, { threshold: [0, 0.08, 0.3] });

    formVisibilityObserver.observe(formSection);
  }

  updateScrollUI();

  if (backToTop) {
    backToTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" });
    });
  }

  const pendingRevealItems = new Set(document.querySelectorAll("[data-reveal]"));

  const finalizeReveal = (item) => {
    if (!item || !pendingRevealItems.has(item)) return;
    pendingRevealItems.delete(item);
    item.classList.remove("is-visible");
    item.removeAttribute("data-reveal");
    item.removeAttribute("data-delay");
    item.style.removeProperty("--rk-reveal-delay");
  };

  pendingRevealItems.forEach((item) => {
    const delay = Math.max(0, Number(item.dataset.delay || 0));
    item.style.setProperty("--rk-reveal-delay", `${delay}ms`);
  });

  if (reduceMotion() || !("IntersectionObserver" in window)) {
    [...pendingRevealItems].forEach(finalizeReveal);
  } else {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;

        const item = entry.target;
        const delay = Math.max(0, Number(item.dataset.delay || 0));
        const finish = (event) => {
          if (event && (event.target !== item || event.animationName !== "rk-reveal")) return;
          item.removeEventListener("animationend", finish);
          finalizeReveal(item);
        };

        item.addEventListener("animationend", finish);
        item.classList.add("is-visible");
        window.setTimeout(() => finish(), delay + 950);
        observer.unobserve(item);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -36px" });

    pendingRevealItems.forEach((item) => revealObserver.observe(item));
  }

  if (window.__rkRevealFallback) {
    window.clearTimeout(window.__rkRevealFallback);
    window.__rkRevealFallback = null;
  }

  const navLinks = [...document.querySelectorAll('.rk-nav a[href^="#"]')];
  const navSections = navLinks
    .map((link) => {
      try {
        return document.querySelector(link.getAttribute("href"));
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  if ("IntersectionObserver" in window && navSections.length) {
    const visibleSections = new Map();
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) visibleSections.set(entry.target, entry.intersectionRatio);
        else visibleSections.delete(entry.target);
      });

      const active = [...visibleSections.entries()]
        .sort((a, b) => b[1] - a[1])[0]?.[0];

      if (!active) return;
      navLinks.forEach((link) => {
        const isActive = link.getAttribute("href") === `#${active.id}`;
        link.classList.toggle("is-active", isActive);
        if (isActive) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    }, {
      rootMargin: "-28% 0px -58% 0px",
      threshold: [0.01, 0.15, 0.35]
    });

    navSections.forEach((section) => navObserver.observe(section));
  }

  const heroCard = document.getElementById("heroCard");
  let tiltFrame = 0;
  let tiltX = 0;
  let tiltY = 0;

  const renderTilt = () => {
    tiltFrame = 0;
    if (!heroCard) return;
    heroCard.style.setProperty("--rk-tilt-x", `${tiltX.toFixed(2)}deg`);
    heroCard.style.setProperty("--rk-tilt-y", `${tiltY.toFixed(2)}deg`);
  };

  const resetTilt = () => {
    if (!heroCard) return;
    if (tiltFrame) window.cancelAnimationFrame(tiltFrame);
    tiltFrame = 0;
    heroCard.classList.remove("is-tilting");
    heroCard.style.setProperty("--rk-tilt-x", "0deg");
    heroCard.style.setProperty("--rk-tilt-y", "0deg");
  };

  if (heroCard && !reduceMotion() && finePointerQuery.matches) {
    heroCard.addEventListener("pointerenter", () => heroCard.classList.add("is-tilting"));
    heroCard.addEventListener("pointermove", (event) => {
      const rect = heroCard.getBoundingClientRect();
      const relativeX = Math.max(-0.5, Math.min(0.5, (event.clientX - rect.left) / rect.width - 0.5));
      const relativeY = Math.max(-0.5, Math.min(0.5, (event.clientY - rect.top) / rect.height - 0.5));
      tiltX = relativeY * -5;
      tiltY = relativeX * 6;

      if (!tiltFrame) tiltFrame = window.requestAnimationFrame(renderTilt);
    });
    heroCard.addEventListener("pointerleave", resetTilt);
    heroCard.addEventListener("pointercancel", resetTilt);
  }

  document.addEventListener("visibilitychange", () => {
    body.classList.toggle("page-is-hidden", document.hidden);
    if (document.hidden) resetTilt();
  });

  motionQuery.addEventListener?.("change", () => {
    if (reduceMotion()) {
      [...pendingRevealItems].forEach(finalizeReveal);
      resetTilt();
    }
  });

  document.querySelectorAll(".js-open-form").forEach((button) => {
    button.addEventListener("click", () => {
      if (!formSection) return;
      scrollToTarget(formSection);
      window.setTimeout(
        () => document.getElementById("empresa")?.focus({ preventScroll: true }),
        reduceMotion() ? 0 : 520
      );
    });
  });

  const faqItems = [...document.querySelectorAll(".rk-faq-item")];

  const setFaqState = (item, shouldOpen) => {
    const button = item.querySelector(".rk-faq-question");
    const answer = item.querySelector(".rk-faq-answer");
    if (!button || !answer) return;

    if (item._faqAnimation) {
      item._faqAnimation.onfinish = null;
      item._faqAnimation.cancel();
      item._faqAnimation = null;
    }

    if (shouldOpen) {
      faqItems.forEach((other) => {
        if (other !== item && other.classList.contains("is-open")) setFaqState(other, false);
      });
      answer.hidden = false;
    }

    const startHeight = answer.getBoundingClientRect().height;
    const startOpacity = Number.parseFloat(getComputedStyle(answer).opacity) || (shouldOpen ? 0 : 1);
    const endHeight = shouldOpen ? answer.scrollHeight : 0;

    button.setAttribute("aria-expanded", String(shouldOpen));
    item.classList.toggle("is-open", shouldOpen);

    if (reduceMotion() || typeof answer.animate !== "function") {
      answer.style.removeProperty("height");
      answer.style.removeProperty("opacity");
      answer.hidden = !shouldOpen;
      return;
    }

    answer.style.height = `${startHeight}px`;
    answer.style.opacity = String(startOpacity);

    const animation = answer.animate([
      { height: `${startHeight}px`, opacity: startOpacity },
      { height: `${endHeight}px`, opacity: shouldOpen ? 1 : 0 }
    ], {
      duration: 320,
      easing: "cubic-bezier(.22,.61,.36,1)",
      fill: "both"
    });

    item._faqAnimation = animation;
    animation.onfinish = () => {
      answer.style.height = shouldOpen ? "auto" : "0px";
      answer.style.opacity = shouldOpen ? "1" : "0";
      animation.cancel();
      item._faqAnimation = null;

      if (!shouldOpen) {
        answer.hidden = true;
        answer.style.removeProperty("height");
        answer.style.removeProperty("opacity");
      }
    };
  };

  faqItems.forEach((item) => {
    const button = item.querySelector(".rk-faq-question");
    if (!button) return;

    button.addEventListener("click", () => {
      setFaqState(item, button.getAttribute("aria-expanded") !== "true");
    });
  });

  const form = document.getElementById("leadForm");
  const cnpjInput = document.getElementById("cnpj");
  const whatsappInput = document.getElementById("whatsapp");
  const valueInput = document.getElementById("valor");
  const formProgress = document.getElementById("formProgress");
  const formProgressText = document.getElementById("formProgressText");
  const formStatus = document.getElementById("formStatus");
  const submitButton = document.getElementById("submitButton");

  const onlyDigits = (value) => String(value || "").replace(/\D/g, "");

  const formatCnpj = (value) => {
    const digits = onlyDigits(value).slice(0, 14);
    return digits
      .replace(/^(\d{2})(\d)/, "$1.$2")
      .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1/$2")
      .replace(/(\d{4})(\d)/, "$1-$2");
  };

  const formatPhone = (value) => {
    const digits = onlyDigits(value).slice(0, 11);
    if (digits.length <= 10) {
      return digits
        .replace(/^(\d{2})(\d)/, "($1) $2")
        .replace(/(\d{4})(\d)/, "$1-$2");
    }
    return digits
      .replace(/^(\d{2})(\d)/, "($1) $2")
      .replace(/(\d{5})(\d)/, "$1-$2");
  };

  const formatCurrency = (value) => {
    const digits = onlyDigits(value).slice(0, 14);
    if (!digits) return "";
    const amount = Number(digits) / 100;
    return amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  };

  const isValidCnpj = (value) => {
    const cnpj = onlyDigits(value);
    if (cnpj.length !== 14 || /^(\d)\1+$/.test(cnpj)) return false;

    const calculateDigit = (base, weights) => {
      const sum = base.split("").reduce(
        (total, digit, index) => total + Number(digit) * weights[index],
        0
      );
      const result = sum % 11;
      return result < 2 ? 0 : 11 - result;
    };

    const first = calculateDigit(cnpj.slice(0, 12), [5,4,3,2,9,8,7,6,5,4,3,2]);
    const second = calculateDigit(cnpj.slice(0, 12) + first, [6,5,4,3,2,9,8,7,6,5,4,3,2]);
    return cnpj.endsWith(`${first}${second}`);
  };

  const clearFormStatus = () => {
    if (!formStatus) return;
    formStatus.textContent = "";
    formStatus.removeAttribute("data-state");
  };

  cnpjInput?.addEventListener("input", () => {
    cnpjInput.value = formatCnpj(cnpjInput.value);
    cnpjInput.setCustomValidity("");
    clearFormStatus();
  });

  cnpjInput?.addEventListener("blur", () => {
    cnpjInput.setCustomValidity(
      cnpjInput.value && !isValidCnpj(cnpjInput.value) ? "Informe um CNPJ válido." : ""
    );
  });

  whatsappInput?.addEventListener("input", () => {
    whatsappInput.value = formatPhone(whatsappInput.value);
    clearFormStatus();
  });

  valueInput?.addEventListener("input", () => {
    valueInput.value = formatCurrency(valueInput.value);
    clearFormStatus();
  });

  const updateFormProgress = () => {
    if (!form) return;
    const requiredFields = [...form.querySelectorAll("[required]")];
    const completed = requiredFields.filter((field) => {
      if (field.type === "checkbox") return field.checked;
      return String(field.value || "").trim().length > 0;
    }).length;
    const percentage = requiredFields.length
      ? Math.round((completed / requiredFields.length) * 100)
      : 0;

    if (formProgress) formProgress.style.width = `${percentage}%`;
    if (formProgressText) formProgressText.textContent = `${percentage}% preenchido`;
  };

  form?.addEventListener("input", () => {
    updateFormProgress();
    clearFormStatus();
  });
  form?.addEventListener("change", updateFormProgress);
  updateFormProgress();

  const resetSubmitState = () => {
    if (submitButton) {
      submitButton.classList.remove("is-loading");
      submitButton.disabled = false;
      submitButton.removeAttribute("aria-busy");
    }
  };

  window.addEventListener("pageshow", resetSubmitState);

  form?.addEventListener("submit", (event) => {
    event.preventDefault();

    if (cnpjInput?.value && !isValidCnpj(cnpjInput.value)) {
      cnpjInput.setCustomValidity("Informe um CNPJ válido.");
    }

    if (!form.reportValidity()) {
      if (formStatus) {
        formStatus.textContent = "Revise os campos obrigatórios antes de continuar.";
        formStatus.dataset.state = "error";
      }
      return;
    }

    const data = new FormData(form);
    const empresa = String(data.get("empresa") || "").trim();
    const cnpj = String(data.get("cnpj") || "").trim();
    const segmento = String(data.get("segmento") || "").trim();
    const valor = String(data.get("valor") || "").trim();
    const prazo = String(data.get("prazo") || "").trim();
    const responsavel = String(data.get("responsavel") || "").trim();
    const whatsapp = String(data.get("whatsapp") || "").trim();
    const email = String(data.get("email") || "").trim();

    const message = [
      "Olá, gostaria de solicitar uma análise de antecipação de nota fiscal com a RK Factoring.",
      "",
      `Empresa: ${empresa}`,
      `CNPJ: ${cnpj}`,
      `Segmento: ${segmento}`,
      `Valor aproximado: ${valor}`,
      `Prazo para recebimento: ${prazo}`,
      `Responsável: ${responsavel}`,
      `WhatsApp: ${whatsapp}`,
      email ? `E-mail: ${email}` : null
    ].filter(Boolean).join("\n");

    const url = `https://wa.me/5511941512192?text=${encodeURIComponent(message)}`;

    if (submitButton) {
      submitButton.classList.add("is-loading");
      submitButton.disabled = true;
      submitButton.setAttribute("aria-busy", "true");
    }
    if (formStatus) {
      formStatus.textContent = "Preparando sua mensagem para o WhatsApp...";
      formStatus.dataset.state = "success";
    }

    window.setTimeout(() => {
      window.location.assign(url);
    }, reduceMotion() ? 0 : 350);
  });

  const year = document.getElementById("currentYear");
  if (year) year.textContent = String(new Date().getFullYear());
})();
