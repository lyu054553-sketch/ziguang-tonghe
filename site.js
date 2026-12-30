(() => {
  const one = selector => document.querySelector(selector);
  const header = one("header");
  const menu = one("#menu");
  const hero = one(".hero");
  const nav = [...document.querySelectorAll("nav a")];
  const sections = nav.map(a => one(a.hash));
  const slides = [...document.querySelectorAll(".slide")];
  const pages = [...document.querySelectorAll(".track button")];
  let page = 0;

  function show(index) {
    page = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      const active = page === i;
      slide.classList.toggle("active", active);
      slide.inert = !active;
      slide.setAttribute("aria-hidden", String(!active));
      if (active) pages[i].setAttribute("aria-current", "true");
      else pages[i].removeAttribute("aria-current");
    });
    one(".pager strong").textContent = String(page + 1).padStart(2, "0");
    hero.classList.toggle("alt", page !== 0);
  }
  one("#prev").onclick = () => show(page - 1);
  one("#next").onclick = () => show(page + 1);
  pages.forEach((button, i) => button.onclick = () => show(i));
  hero.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    const focusPage = event.target.closest(".slide");
    show(page + (event.key === "ArrowRight" ? 1 : -1));
    if (focusPage) one(".active .explore").focus({preventScroll:true});
  });
  let start;
  hero.addEventListener("touchstart", e => start = e.touches.length === 1 && e.touches[0], {passive:true});
  hero.addEventListener("touchend", e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(55, Math.abs(dy) * 1.6)) show(page - Math.sign(dx));
    start = null;
  }, {passive:true});

  function toggleMenu(open) {
    header.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "关闭导航" : "打开导航");
    if (open) nav[0].focus({preventScroll:true});
  }
  menu.onclick = () => toggleMenu(!header.classList.contains("open"));
  document.addEventListener("click", event => {
    if (!event.target.closest("#menu")) toggleMenu(false);
    if (event.target.closest('a[href="#home"]')) show(0);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && header.classList.contains("open")) {
      toggleMenu(false);
      menu.focus();
    }
  });
  header.addEventListener("focusout", e => {
    if (!header.contains(e.relatedTarget)) toggleMenu(false);
  });
  matchMedia("(min-width:901px)").onchange = () => toggleMenu(false);
  document.querySelectorAll("[data-dialog]").forEach(button => {
    button.onclick = () => document.getElementById(button.dataset.dialog).showModal();
  });
  document.querySelectorAll("dialog").forEach(dialog => {
    dialog.onclick = e => {
      const bounds = dialog.getBoundingClientRect();
      const outside = e.clientX < bounds.left || e.clientX > bounds.right ||
        e.clientY < bounds.top || e.clientY > bounds.bottom;
      if (e.target.closest(".close, a") || (e.target === dialog && outside)) dialog.close();
    };
  });

  let current = 0;
  function sync() {
    const bottom = document.documentElement.scrollHeight - innerHeight - scrollY < 3;
    let index = bottom ? nav.length - 1 : sections.findLastIndex(section => section.getBoundingClientRect().top < innerHeight * .36);
    index = Math.max(0, index);
    if (index !== current) {
      nav[current].removeAttribute("aria-current");
      nav[index].setAttribute("aria-current", "location");
      current = index;
    }
    header.classList.toggle("scrolled", scrollY > 20);
  }
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {sync(); queued = false});
  }
  document.addEventListener("scroll", schedule, {passive:true});
  new ResizeObserver(schedule).observe(document.body);
  const watcher = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.remove("waiting");
        watcher.unobserve(entry.target);
      }
    }
  }, {rootMargin:"0px 0px 5% 0px"});
  document.querySelectorAll(".reveal").forEach(el => {
    if (el.getBoundingClientRect().top >= innerHeight) el.classList.add("waiting");
    watcher.observe(el);
  });
})();
