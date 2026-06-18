(function () {
  "use strict";

  const FRAME_COUNT = 153;
  const FRAME_SPEED = 2.0;
  const IMAGE_SCALE = 0.88;
  const FRAME_PATH = "frames/frame_";

  const body = document.body;
  const loader = document.getElementById("loader");
  const loaderBar = document.getElementById("loader-bar");
  const loaderPercent = document.getElementById("loader-percent");
  const canvasWrap = document.querySelector(".canvas-wrap");
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const scrollContainer = document.getElementById("scroll-container");
  const hero = document.querySelector(".hero-standalone");
  const smokeLayer = document.querySelector(".smoke-layer");
  const particleField = document.querySelector(".particle-field");
  const speedLines = document.querySelector(".speed-lines");
  const marqueeWrap = document.querySelector(".marquee-wrap");
  const darkOverlay = document.getElementById("dark-overlay");

  const frames = new Array(FRAME_COUNT);
  let loadedCount = 0;
  let currentFrame = 0;
  let bgColor = "#000000";
  let lastSampledFrame = -1;
  let rafPending = false;

  body.classList.add("is-loading");

  function frameUrl(index) {
    return `${FRAME_PATH}${String(index + 1).padStart(4, "0")}.webp`;
  }

  function updateLoader() {
    const progress = Math.round((loadedCount / FRAME_COUNT) * 100);
    loaderBar.style.width = `${progress}%`;
    loaderPercent.textContent = `${progress}%`;
    if (progress >= 100) {
      hideLoader();
    }
  }

  function loadFrame(index) {
    return new Promise((resolve) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        frames[index] = image;
        loadedCount += 1;
        updateLoader();
        if (index === 0) {
          resizeCanvas();
          drawFrame(0);
        }
        resolve(image);
      };
      image.onerror = () => {
        loadedCount += 1;
        updateLoader();
        resolve(null);
      };
      image.src = frameUrl(index);
    });
  }

  async function preloadFrames() {
    const firstBatch = Array.from({ length: Math.min(10, FRAME_COUNT) }, (_, index) => index);
    await Promise.all(firstBatch.map(loadFrame));

    const remaining = Array.from(
      { length: FRAME_COUNT - firstBatch.length },
      (_, index) => index + firstBatch.length
    );

    const queue = remaining.slice();
    const workers = Array.from({ length: 8 }, async () => {
      while (queue.length) {
        const index = queue.shift();
        await loadFrame(index);
      }
    });

    await Promise.all(workers);
    hideLoader();
  }

  function hideLoader() {
    if (loader.classList.contains("is-hidden")) {
      return;
    }
    loader.classList.add("is-hidden");
    loader.style.opacity = "0";
    loader.style.visibility = "hidden";
    loader.style.pointerEvents = "none";
    loader.style.display = "none";
    body.classList.remove("is-loading");
    if (window.ScrollTrigger) {
      ScrollTrigger.refresh();
    }
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawFrame(currentFrame);
  }

  function sampleBgColor(image, index) {
    if (!image || Math.abs(index - lastSampledFrame) < 20) {
      return bgColor;
    }

    try {
      const scratch = document.createElement("canvas");
      const scratchCtx = scratch.getContext("2d", { willReadFrequently: true });
      scratch.width = 12;
      scratch.height = 12;
      scratchCtx.drawImage(image, 0, 0, 12, 12);
      const points = [
        [0, 0],
        [11, 0],
        [0, 11],
        [11, 11],
        [6, 0],
        [6, 11]
      ];
      const channels = points.reduce(
        (acc, point) => {
          const pixel = scratchCtx.getImageData(point[0], point[1], 1, 1).data;
          acc[0] += pixel[0];
          acc[1] += pixel[1];
          acc[2] += pixel[2];
          return acc;
        },
        [0, 0, 0]
      );
      bgColor = `rgb(${Math.round(channels[0] / points.length)}, ${Math.round(
        channels[1] / points.length
      )}, ${Math.round(channels[2] / points.length)})`;
      lastSampledFrame = index;
    } catch (error) {
      bgColor = "#000000";
    }

    return bgColor;
  }

  function drawFrame(index) {
    const image = frames[index];
    if (!image) {
      return;
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    const imageWidth = image.naturalWidth;
    const imageHeight = image.naturalHeight;
    const scale = Math.max(width / imageWidth, height / imageHeight) * IMAGE_SCALE;
    const drawWidth = imageWidth * scale;
    const drawHeight = imageHeight * scale;
    const x = (width - drawWidth) / 2;
    const y = (height - drawHeight) / 2;

    sampleBgColor(image, index);
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(image, x, y, drawWidth, drawHeight);

    const edgeWidth = Math.max(width * 0.18, 180);
    const edgeHeight = Math.max(height * 0.18, 140);
    const leftGradient = ctx.createLinearGradient(0, 0, edgeWidth, 0);
    leftGradient.addColorStop(0, "#000000");
    leftGradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = leftGradient;
    ctx.fillRect(0, 0, edgeWidth, height);

    const rightGradient = ctx.createLinearGradient(width, 0, width - edgeWidth, 0);
    rightGradient.addColorStop(0, "#000000");
    rightGradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rightGradient;
    ctx.fillRect(width - edgeWidth, 0, edgeWidth, height);

    const topGradient = ctx.createLinearGradient(0, 0, 0, edgeHeight);
    topGradient.addColorStop(0, "#000000");
    topGradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = topGradient;
    ctx.fillRect(0, 0, width, edgeHeight);

    const bottomGradient = ctx.createLinearGradient(0, height, 0, height - edgeHeight);
    bottomGradient.addColorStop(0, "#000000");
    bottomGradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bottomGradient;
    ctx.fillRect(0, height - edgeHeight, width, edgeHeight);

    const gradient = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.2,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    gradient.addColorStop(0, "rgba(0,0,0,0)");
    gradient.addColorStop(1, "rgba(0,0,0,0.42)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }

  function requestDraw(index) {
    currentFrame = index;
    if (rafPending) {
      return;
    }
    rafPending = true;
    requestAnimationFrame(() => {
      drawFrame(currentFrame);
      rafPending = false;
    });
  }

  function setSectionPositions() {
    document.querySelectorAll(".scroll-section").forEach((section) => {
      const enter = parseFloat(section.dataset.enter || "0");
      const leave = parseFloat(section.dataset.leave || "100");
      section.style.top = `${(enter + leave) / 2}%`;
    });
  }

  function setupLenis() {
    if (!window.Lenis || !window.ScrollTrigger || !window.gsap) {
      return null;
    }

    const lenis = new Lenis({
      duration: 1.18,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true
    });

    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    return lenis;
  }

  function initHeroTransition() {
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const progress = self.progress;
        const wipeProgress = Math.min(1, Math.max(0, (progress - 0.005) / 0.075));
        const radius = 76 * wipeProgress;
        hero.style.opacity = Math.max(0, 1 - progress * 16);
        canvasWrap.style.clipPath = `circle(${radius}% at 50% 50%)`;
      }
    });
  }

  function initFrameScrub() {
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const accelerated = Math.min(self.progress * FRAME_SPEED, 1);
        const index = Math.min(Math.floor(accelerated * FRAME_COUNT), FRAME_COUNT - 1);
        if (index !== currentFrame) {
          requestDraw(index);
        }
      }
    });
  }

  function initAtmosphere() {
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const progress = self.progress;
        const engineIntensity = range(progress, 0.0, 0.18);
        const nightIntensity = range(progress, 0.66, 0.86);
        smokeLayer.style.opacity = Math.max(engineIntensity * 0.75, range(progress, 0.2, 0.36) * 0.32);
        smokeLayer.style.transform = `translate3d(${progress * -3}vw, ${progress * -6}vh, 0)`;
        particleField.style.opacity = engineIntensity;
        speedLines.style.opacity = nightIntensity * 0.92;
        speedLines.style.backgroundPosition = `${-60 + progress * 220}vw 26vh, ${-70 + progress * 260}vw 68vh`;
      }
    });
  }

  function initDarkOverlay(enterPercent, leavePercent) {
    const enter = enterPercent / 100;
    const leave = leavePercent / 100;
    const fadeRange = 0.035;

    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const progress = self.progress;
        let opacity = 0;

        if (progress >= enter - fadeRange && progress <= enter) {
          opacity = ((progress - (enter - fadeRange)) / fadeRange) * 0.9;
        } else if (progress > enter && progress < leave) {
          opacity = 0.9;
        } else if (progress >= leave && progress <= leave + fadeRange) {
          opacity = 0.9 * (1 - (progress - leave) / fadeRange);
        }

        darkOverlay.style.opacity = opacity.toFixed(3);
      }
    });
  }

  function setupSectionAnimation(section) {
    const type = section.dataset.animation;
    const persist = section.dataset.persist === "true";
    const enter = parseFloat(section.dataset.enter) / 100;
    const leave = parseFloat(section.dataset.leave) / 100;
    const children = section.querySelectorAll(
      ".section-label, .section-heading, .section-body, .cta-button, .stat, .power-metric, .final-heading"
    );

    gsap.set(section, { autoAlpha: 0 });
    gsap.set(children, { clearProps: "all" });

    const tl = gsap.timeline({
      paused: true,
      defaults: { ease: "power3.out" },
      onStart: () => gsap.set(section, { autoAlpha: 1 }),
      onReverseComplete: () => gsap.set(section, { autoAlpha: 0 })
    });

    switch (type) {
      case "slide-left":
        tl.from(children, { x: -90, opacity: 0, stagger: 0.14, duration: 0.9 });
        break;
      case "slide-right":
        tl.from(children, { x: 90, opacity: 0, stagger: 0.14, duration: 0.9 });
        break;
      case "scale-up":
        tl.from(children, { scale: 0.82, opacity: 0, stagger: 0.12, duration: 1.0, ease: "power2.out" });
        break;
      case "rotate-in":
        tl.from(children, { y: 44, rotation: 3, opacity: 0, stagger: 0.1, duration: 0.9 });
        break;
      case "stagger-up":
        tl.from(children, { y: 64, opacity: 0, stagger: 0.15, duration: 0.86 });
        break;
      case "clip-reveal":
        tl.from(children, {
          clipPath: "inset(100% 0 0 0)",
          y: 16,
          opacity: 0,
          stagger: 0.15,
          duration: 1.1,
          ease: "power4.inOut"
        });
        break;
      case "fade-in":
        tl.from(children, { opacity: 0, filter: "blur(12px)", stagger: 0.12, duration: 1.0 });
        break;
      case "fade-up":
      default:
        tl.from(children, { y: 54, opacity: 0, stagger: 0.12, duration: 0.9 });
        break;
    }

    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const progress = self.progress;
        const isActive = progress >= enter && progress <= leave;

        if (isActive || (persist && progress > enter)) {
          gsap.set(section, { autoAlpha: 1 });
          if (tl.progress() < 1) {
            tl.play();
          }
          return;
        }

        if (progress < enter || (!persist && progress > leave)) {
          tl.reverse();
        }
      }
    });
  }

  function initCounters() {
    document.querySelectorAll(".stat-number").forEach((element) => {
      const target = parseFloat(element.dataset.value || "0");
      const decimals = parseInt(element.dataset.decimals || "0", 10);
      const section = element.closest(".scroll-section");
      const value = { number: 0 };

      gsap.to(value, {
        number: target,
        duration: 1.65,
        paused: true,
        ease: "power1.out",
        onUpdate: () => {
          element.textContent = value.number.toFixed(decimals);
        },
        scrollTrigger: {
          trigger: section,
          start: "top 72%",
          toggleActions: "play none none reverse",
          onEnter: (trigger) => trigger.animation.play(0),
          onEnterBack: (trigger) => trigger.animation.play(0)
        }
      });
    });
  }

  function initMarquee() {
    const marqueeText = marqueeWrap.querySelector(".marquee-text");
    const speed = parseFloat(marqueeWrap.dataset.scrollSpeed || "-30");

    gsap.to(marqueeText, {
      xPercent: speed,
      ease: "none",
      scrollTrigger: {
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        scrub: true
      }
    });

    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const progress = self.progress;
        const opacity = Math.max(range(progress, 0.27, 0.4), range(progress, 0.66, 0.78));
        marqueeWrap.style.opacity = Math.min(opacity, 0.92).toFixed(3);
      }
    });
  }

  function range(value, start, end) {
    if (value <= start) {
      return 0;
    }
    if (value >= end) {
      return 1;
    }
    return (value - start) / (end - start);
  }

  function initFallback() {
    setSectionPositions();
    document.querySelectorAll(".scroll-section").forEach((section) => {
      section.style.opacity = "1";
      section.style.visibility = "visible";
    });
    canvasWrap.style.clipPath = "circle(76% at 50% 50%)";
  }

  function initExperience() {
    setSectionPositions();
    resizeCanvas();

    if (!window.gsap || !window.ScrollTrigger) {
      initFallback();
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    setupLenis();
    initHeroTransition();
    initFrameScrub();
    initAtmosphere();
    initDarkOverlay(57, 72);
    document.querySelectorAll(".scroll-section").forEach(setupSectionAnimation);
    initCounters();
    initMarquee();
    ScrollTrigger.refresh();
  }

  window.addEventListener("resize", resizeCanvas);
  preloadFrames().then(initExperience);
})();
