
const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".site-nav");

toggle?.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("is-open");
  toggle.setAttribute("aria-expanded", String(isOpen));
});

nav?.addEventListener("click", (event) => {
  if (event.target instanceof HTMLAnchorElement) {
    nav.classList.remove("is-open");
    toggle?.setAttribute("aria-expanded", "false");
  }
});

// Carrossel contínuo ultra-fluido de especialistas (rolagem suave linear) e Modal/Lightbox com WhatsApp
(() => {
  const track = document.querySelector(".specialist-track");
  const btnPrev = document.querySelector(".carousel-btn.prev");
  const btnNext = document.querySelector(".carousel-btn.next");
  const btnTogglePlay = document.querySelector(".carousel-btn.toggle-play");

  const modal = document.getElementById("specialistModal");
  const modalImg = document.getElementById("specialistModalImg");
  const modalClose = document.getElementById("specialistModalClose");
  const modalWhatsappBtn = document.getElementById("specialistWhatsappBtn");

  if (!track) return;

  // Duplica os cards para criar o loop contínuo infinito e perfeitamente uniforme
  const initialCards = Array.from(track.children);
  initialCards.forEach((card) => {
    const clone = card.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    track.appendChild(clone);
  });

  let isManualPaused = false;
  let isHovered = false;
  let isDragging = false;
  let hasMoved = false;
  let isModalOpen = false;
  let startX = 0;
  let startScroll = 0;

  // Acumulador de scroll em float para garantir rolagem contínua fluida a 60fps sem truncamento de pixel
  let currentScroll = track.scrollLeft || 0;
  let lastTime = performance.now();
  const speed = 28; // Velocidade linear em px/s: fluida, suave e perfeita para leitura

  function tick(currentTime) {
    const delta = Math.min((currentTime - lastTime) / 1000, 0.1);
    lastTime = currentTime;

    if (!isManualPaused && !isHovered && !isDragging && !isModalOpen) {
      currentScroll += speed * delta;
      const halfWidth = track.scrollWidth / 2;
      if (halfWidth > 0 && currentScroll >= halfWidth) {
        currentScroll -= halfWidth;
      }
      track.scrollLeft = currentScroll;
    } else if (isDragging) {
      // Quando o usuário está arrastando, o scrollLeft é comandado pelo mouse/touch
      currentScroll = track.scrollLeft;
    }

    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  const getStep = () => {
    const card = track.querySelector(".specialist-card");
    return card ? card.offsetWidth + 20 : 280;
  };

  // Botão Pause / Play
  btnTogglePlay?.addEventListener("click", () => {
    isManualPaused = !isManualPaused;
    btnTogglePlay.classList.toggle("is-paused", isManualPaused);
    btnTogglePlay.setAttribute("aria-label", isManualPaused ? "Reproduzir carrossel" : "Pausar carrossel");
    btnTogglePlay.setAttribute("title", isManualPaused ? "Reproduzir" : "Pausar");
    if (!isManualPaused) {
      currentScroll = track.scrollLeft;
    }
  });

  // Botões de navegação lateral (Avanço/Retrocesso suave com transição)
  let navTimeout = null;
  btnNext?.addEventListener("click", () => {
    isHovered = true;
    const step = getStep();
    const halfWidth = track.scrollWidth / 2;
    currentScroll += step;
    if (halfWidth > 0 && currentScroll >= halfWidth) {
      currentScroll -= halfWidth;
    }
    track.scrollTo({ left: currentScroll, behavior: "smooth" });
    clearTimeout(navTimeout);
    navTimeout = setTimeout(() => {
      currentScroll = track.scrollLeft;
      isHovered = false;
    }, 700);
  });

  btnPrev?.addEventListener("click", () => {
    isHovered = true;
    const step = getStep();
    const halfWidth = track.scrollWidth / 2;
    currentScroll -= step;
    if (halfWidth > 0 && currentScroll < 0) {
      currentScroll += halfWidth;
    }
    track.scrollTo({ left: currentScroll, behavior: "smooth" });
    clearTimeout(navTimeout);
    navTimeout = setTimeout(() => {
      currentScroll = track.scrollLeft;
      isHovered = false;
    }, 700);
  });

  // Pausa ao passar o mouse por cima para permitir leitura tranquila
  track.addEventListener("mouseenter", () => {
    isHovered = true;
    currentScroll = track.scrollLeft;
  });

  track.addEventListener("mouseleave", () => {
    isHovered = false;
    currentScroll = track.scrollLeft;
  });

  // Arrastar com mouse (Desktop)
  track.addEventListener("mousedown", (e) => {
    isDragging = true;
    hasMoved = false;
    startX = e.pageX - track.offsetLeft;
    startScroll = track.scrollLeft;
  });

  window.addEventListener("mousemove", (e) => {
    if (!isDragging) return;
    const x = e.pageX - track.offsetLeft;
    const walk = (x - startX) * 1.25;
    if (Math.abs(walk) > 5) {
      hasMoved = true;
    }
    track.scrollLeft = startScroll - walk;
    currentScroll = track.scrollLeft;
  });

  window.addEventListener("mouseup", () => {
    if (isDragging) {
      isDragging = false;
      currentScroll = track.scrollLeft;
    }
  });

  // Toque em dispositivos móveis (Touch)
  track.addEventListener("touchstart", (e) => {
    isDragging = true;
    hasMoved = false;
    startX = e.touches[0].pageX - track.offsetLeft;
    startScroll = track.scrollLeft;
  }, { passive: true });

  track.addEventListener("touchmove", (e) => {
    if (!isDragging) return;
    const x = e.touches[0].pageX - track.offsetLeft;
    const walk = (x - startX) * 1.25;
    if (Math.abs(walk) > 5) {
      hasMoved = true;
    }
    track.scrollLeft = startScroll - walk;
    currentScroll = track.scrollLeft;
  }, { passive: true });

  track.addEventListener("touchend", () => {
    isDragging = false;
    currentScroll = track.scrollLeft;
  });

  // Modal / Lightbox ao clicar no card do especialista
  function openSpecialistModal(card) {
    if (!modal || !modalImg) return;
    const img = card.querySelector("img");
    if (!img) return;

    modalImg.src = img.src;
    modalImg.alt = img.alt || "Especialista do Centro Clínico Conrado Almeida";

    // Mensagem amigável para o WhatsApp da clínica
    let messageText = "Olá! Gostaria de agendar uma consulta com um especialista no Centro Clínico Conrado Almeida.";
    if (img.alt && !img.alt.includes("Especialista do Centro")) {
      messageText = `Olá! Gostaria de agendar uma consulta com ${img.alt} no Centro Clínico Conrado Almeida.`;
    }
    if (modalWhatsappBtn) {
      modalWhatsappBtn.href = `https://wa.me/5562999098070?text=${encodeURIComponent(messageText)}`;
    }

    modal.style.display = "flex";
    document.body.style.overflow = "hidden";
    isModalOpen = true;
  }

  function closeSpecialistModal() {
    if (!modal) return;
    modal.style.display = "none";
    document.body.style.overflow = "";
    isModalOpen = false;
    currentScroll = track.scrollLeft;
  }

  track.addEventListener("click", (e) => {
    if (hasMoved) {
      return;
    }
    const card = e.target.closest(".specialist-card");
    if (card) {
      openSpecialistModal(card);
    }
  });

  modalClose?.addEventListener("click", closeSpecialistModal);

  modal?.addEventListener("click", (e) => {
    if (e.target === modal) {
      closeSpecialistModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isModalOpen) {
      closeSpecialistModal();
    }
  });
})();

// Galeria Interativa da Clínica (Slider com miniaturas em linha única)
(() => {
  const mainImg = document.getElementById("galleryMainImg");
  const btnPrev = document.querySelector(".gallery-nav-btn.prev");
  const btnNext = document.querySelector(".gallery-nav-btn.next");
  const thumbBtns = Array.from(document.querySelectorAll(".thumb-btn"));

  if (!mainImg || thumbBtns.length === 0) return;

  let currentIndex = 0;

  function setActivePhoto(index) {
    if (index < 0) index = thumbBtns.length - 1;
    if (index >= thumbBtns.length) index = 0;

    currentIndex = index;
    const activeBtn = thumbBtns[currentIndex];
    const fullSrc = activeBtn.dataset.full;
    const caption = activeBtn.dataset.caption || "";

    // Atualiza classes ativas
    thumbBtns.forEach((btn, i) => {
      btn.classList.toggle("is-active", i === currentIndex);
      btn.setAttribute("aria-selected", String(i === currentIndex));
    });

    // Transição suave na imagem principal
    mainImg.style.opacity = "0.2";
    setTimeout(() => {
      mainImg.src = fullSrc;
      mainImg.alt = caption;
      mainImg.style.opacity = "1";
    }, 120);

    // Garante visibilidade da miniatura em telas menores
    activeBtn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }

  thumbBtns.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      setActivePhoto(idx);
    });
  });

  btnNext?.addEventListener("click", () => {
    setActivePhoto(currentIndex + 1);
  });

  btnPrev?.addEventListener("click", () => {
    setActivePhoto(currentIndex - 1);
  });
})();


