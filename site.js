"use strict";

const menuLinks = [...document.querySelectorAll("nav a[href*='#']")];
const menuSections = menuLinks.map(link => document.getElementById(link.hash.slice(1)));
if (menuSections.every(Boolean) && menuSections.length) {
  const header = document.querySelector("header");
  function updateMenu() {
    const top = header.offsetHeight + 24;
    let current = 0;
    menuSections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= top) current = index;
    });
    menuLinks.forEach((link, index) => {
      if (index === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  window.addEventListener("scroll", updateMenu, { passive: true });
  window.addEventListener("resize", updateMenu);
  updateMenu();
}

const contactDialog = document.getElementById("contact");
document.querySelectorAll(".contact-action").forEach(button => {
  button.addEventListener("click", () => contactDialog.showModal());
});
document.getElementById("close-contact").addEventListener("click", () => contactDialog.close());

const filters = document.querySelectorAll("[data-filter]");
filters.forEach(button => {
  button.addEventListener("click", () => {
    const selected = button.dataset.filter;
    filters.forEach(filter => filter.setAttribute("aria-pressed", String(filter === button)));
    document.querySelectorAll(".card").forEach(card => {
      card.hidden = selected !== "전체" && selected !== card.dataset.kind;
    });
  });
});

const search = document.getElementById("search");
if (search) {
  const category = document.getElementById("category");
  function filterQuestions() {
    const query = search.value.toLocaleLowerCase().trim();
    let count = 0;
    for (const group of document.querySelectorAll(".faqgroup")) {
      const categoryMatches = !category.value || group.dataset.category === category.value;
      let groupCount = 0;
      for (const item of group.querySelectorAll("details")) {
        item.hidden = !categoryMatches || !item.textContent.toLocaleLowerCase().includes(query);
        if (!item.hidden) groupCount++;
      }
      group.hidden = groupCount === 0;
      count += groupCount;
    }
    document.getElementById("count").textContent = count ? count + "개 질문" : "검색 결과가 없습니다. 다른 검색어나 분야를 선택해 주세요.";
  }
  search.addEventListener("input", filterQuestions);
  category.addEventListener("change", filterQuestions);
}
