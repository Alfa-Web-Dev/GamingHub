/* The linked game grid works even when JavaScript or tab storage is unavailable. */
(() => {
  "use strict";
  const controls = document.querySelector(".discovery");
  if (!controls) return;
  const search = controls.querySelector("#game-search");
  const menu = controls.querySelector(".category-picker");
  const status = controls.querySelector("#results");
  const reset = controls.querySelector("#reset");
  const cards = [...document.querySelectorAll(".grid a.card")];
  const read = key => {
    try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
  };
  const write = (key, value) => {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* optional */ }
  };
  const now = Date.now();
  const recent = visit => visit && now - visit.last < 1800000 &&
    new Date(visit.last).toISOString().slice(0, 10) === new Date(now).toISOString().slice(0, 10);
  const normalise = text => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const index = cards.map(card => {
    const title = normalise(card.querySelector("h2").textContent);
    const aliases = normalise(card.dataset.aliases || "");
    const words = normalise([title, card.querySelector("p").textContent, card.dataset.category,
      card.dataset.subject || "", aliases].join(" ")).split(" ");
    const phrases = (card.dataset.searchPhrases || "").split(",").map(normalise);
    return { card, title, aliases: " " + aliases + " ", phrases, words };
  });
  // An access-only games search applies to every game in the selected filter.
  const learningTopics = new Map([
    ["education", "Learning"], ["educational", "Learning"], ["learning", "Learning"],
    ["math", "Math"], ["maths", "Math"], ["reading", "Reading"],
    ["science", "Science"], ["logic", "Logic"],
  ]);
  // Match the recommendations in the existing guides. These are suggestions, not age limits.
  const six = [
    "whack-a-gnome", "creature-match", "egg-catch", "cake-stack", "garden-beat", "color-pour", "glow-garden", "bubble-berry-pop",
    "cloud-pony", "maze", "berry-slice", "echo-chimes", "leaf-leaper", "river-hop",
    "lily-hop", "letter-blaster", "sound-catch", "shape-shifter", "hungry-gator", "pattern-parade", "critter-sort", "weather-wardrobe",
  ];
  const eight = [
    "castle-cup", "berry-muncher", "drop-four", "gem-merge", "gem-swap", "block-garden", "sky-sweeper", "flutter-finch",
    "berry-serpent", "petal-sudoku", "mushroom-meadow", "puck-pals", "slide-puzzle", "acorn-push", "petal-pipes",
    "sum-slice", "astro-aim", "tens-tower", "spell-stack", "vowel-vault", "sight-word-pop", "planet-climb", "doubling-doors",
  ];
  // The free guide also has shorter lists for ages 5–7 and 8–10.
  const picks = {
    5: six.slice(0, 8), 6: six, 7: ["clock-around", "robot-run", "jigsaw-garden"],
    8: eight, 9: eight.slice(0, 8), 10: eight.slice(0, 8),
  };
  // The short free-guide lists for these ages contain only recreational games.
  // For learning searches use one age-appropriate choice per subject from the education guide.
  const olderLearning = ["pizza-fractions", "spell-stack", "planet-climb", "robot-run"];
  const learningPicks = {
    5: ["lily-hop", "sound-catch", "weather-wardrobe", "pattern-parade"],
    9: olderLearning, 10: olderLearning,
  };
  // Use the published learning-game ranges only for a named activity
  // missing from the short guide list. The catalogue test checks ageRangeOf.
  const agesFiveToSeven = new Set([
    "lily-hop", "letter-blaster", "rhyme-rapids", "critter-sort", "hungry-gator",
    "sound-catch", "pattern-parade", "weather-wardrobe", "dot-quest", "shape-shifter",
    "clock-around", "coin-quest", "opposite-day", "type-rocket", "alpha-order",
    "blend-buddies", "body-builder", "continent-hop",
  ]);
  const agesSixToTen = new Set([
    "bond-nest", "sum-slice", "sight-word-pop", "life-cycle-line", "astro-aim",
    "doubling-doors", "spell-stack", "vowel-vault", "tens-tower", "planet-climb",
    "pizza-fractions", "robot-run", "word-rescue",
  ]);
  function fitsLearningAge(game, age) {
    return (age >= 5 && age <= 7 && agesFiveToSeven.has(game)) ||
      (age >= 6 && age <= 10 && agesSixToTen.has(game));
  }
  // Fill only the subject gaps in the seven and eight year old guides.
  const subjectPicks = {
    7: { Reading: "sound-catch", Science: "weather-wardrobe" },
    8: { Logic: "robot-run" },
  };
  const learningFilters = new Set(["All learning", "Math", "Words & reading", "Science", "Logic"]);
  const ageWords = { five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  function ageQuery(query) {
    const match = /\b(?:for )?(?:an? )?(?:(?:age|aged) (10|[5-9])|(10|[5-9]|five|six|seven|eight|nine|ten) (?:years?|yrs?) olds?)\b/.exec(query);
    if (!match) return { query };
    const number = match[1] || match[2];
    // Use the same recommendations for every child. Keep activity and access constraints.
    const rest = query.replace(match[0], " ")
      .replace(/\b(?:(?:for )?(?:girls?|boys?)|best|for free)\b/g, " ")
      .replace(/\b(?:computer|pc) (games?)\b/g, "$1")
      .replace(/^play games?\b/, "games").replace(/\s+/g, " ").trim();
    return { age: ageWords[number] || Number(number), query: rest || "games" };
  }
  // Racing and sports share a card label, but the picker separates them.
  const sportTopics = new Map([
    ["racing", "Racing"], ["car racing", "Racing"],
    ["sports", "Sports"], ["sport", "Sports"],
  ]);
  function catalogueTopic(query, age) {
    // Subject-only age searches use the same short lists as “math games for age 5”.
    if (age && learningTopics.has(query)) return learningTopics.get(query);
    if (!/\bgames?\b/.test(query)) return sportTopics.get(query);
    const topic = query.replace(/\b(?:for (?:kids?|children)|children s|no sign up|no signup|no downloads?|without downloading|to play|(?:no|with no|without) (?:ads(?: or in (?:app|game) purchases)?|in (?:app|game) purchases)|ad free|free|online|browser|fun|kids?|children|childrens|games?)\b/g, " ").trim();
    // Accept generic requests to play. Keep activity names and arithmetic searches specific.
    if (age && topic === "interactive") return "All games";
    if (topic === "play" && query.startsWith("play ")) return "All games";
    if (query === "free games to not download" || /^add free (?:games for kids|kids games)$/.test(query)) return "All games";
    return topic ? sportTopics.get(topic) || learningTopics.get(topic) : "All games";
  }
  // These are additional ways into the same linked catalogue, including cross-listed games.
  const board = ["checker-champs", "berry-tac-toe", "drop-four", "garden-solitaire"];
  const genres = {
    "Action & jumping": card => card.dataset.category === "Action",
    "Racing": card => ["castle-cup", "formula-dash"].includes(slug(card)),
    "Sports": card => ["mini-putt", "puck-pals"].includes(slug(card)),
    "Puzzles": card => card.dataset.category === "Puzzles & board" && !board.includes(slug(card)),
    "Board & card": card => [...board, "spot-it", "creature-match"].includes(slug(card)),
    "Mazes": card => ["maze", "berry-muncher"].includes(slug(card)),
    "Build & create": card => card.dataset.category === "Build & create",
    "All learning": card => card.dataset.category === "Learning",
    "Math": card => card.dataset.subject === "Math",
    "Words & reading": card => card.dataset.subject === "Reading" || ["word-hunt", "daily-word-search"].includes(slug(card)),
    "Science": card => card.dataset.subject === "Science",
    "Logic": card => card.dataset.subject === "Logic",
  };
  function slug(card) { return card.pathname.split("/")[1]; }
  let category = "All games";
  const categoryList = menu.querySelector(".all-categories");
  for (const label of ["All games", ...Object.keys(genres)]) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.filter = label;
    button.textContent = label;
    categoryList.append(button);
  }
  const buttons = [...controls.querySelectorAll("[data-filter]")];

  function render(animateEntrance = false) {
    const { query, age } = ageQuery(normalise(search.value));
    const terms = query.split(" ").filter(Boolean);
    const topic = catalogueTopic(query, age);
    const sportFilter = topic === "Racing" || topic === "Sports" ? genres[topic] : null;
    const learning = learningFilters.has(category) || (topic && topic !== "All games" && !sportFilter);
    const recommendations = learning && learningPicks[age] || picks[age];
    // Match a named activity in phrases like “free word search games online”.
    // Keep ordinary card and category matching intact for searches like “board games”.
    const activity = query.replace(/^(?:(?:free|online) )+/, "").replace(/(?: (?:games?(?: for kids)?|online|free))+$/, "");
    const alternatives = [];
    let total = 0;
    for (const {card, title, words, aliases, phrases} of index) {
      // A curated phrase can also be the entire query, without “free” or “games”.
      const namedActivity = activity !== "" && (phrases.includes(query) || phrases.includes(activity) ||
        (activity !== query && (activity === title || aliases.includes(" " + activity + " "))));
      const inCategory = category === "All games" || genres[category](card);
      const matchesQuery = sportFilter ? sportFilter(card) : topic
        ? topic === "All games" || (card.dataset.category === "Learning" && (topic === "Learning" || card.dataset.subject === topic))
        : namedActivity || terms.every(term => words.some(word => word === term || (term !== "car" && word.startsWith(term))));
      const show = inCategory && matchesQuery && (!age || recommendations.includes(slug(card)));
      if (age && !show && inCategory && card.dataset.subject) {
        const game = slug(card);
        const exactActivity = !topic && activity &&
          (namedActivity || activity === title || aliases.includes(" " + activity + " "));
        if ((exactActivity || subjectPicks[age]?.[topic] === game) && fitsLearningAge(game, age)) {
          alternatives.push(card);
        }
      }
      // A newly revealed card would otherwise replay its original entrance delay of up to four seconds.
      if (!animateEntrance && !card.style.animationName) card.style.animationName = "none";
      card.hidden = !show;
      if (show) total++;
    }
    if (!total && alternatives.length) {
      for (const card of alternatives) card.hidden = false;
      total = alternatives.length;
    }
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.filter === category));
    const label = category === "All learning" ? "Learning" : category;
    status.textContent = total
      ? total + (total === 1 ? " game" : " games") + (label === "All games" ? "" : " · " + label)
      : "No games found. Try another word or category.";
    if (age && total) status.textContent += " · Picks for age " + age;
    reset.hidden = !search.value && category === "All games";
    return Boolean(topic && topic !== "All games");
  }
  function revealMatch(anchor, pointerSelection = false) {
    // Reveal the first match on short screens without scrolling past the count.
    const first = cards.find(card => !card.hidden);
    if (!first) return;
    const play = first.querySelector(".play-pill") || first;
    const missing = play.getBoundingClientRect().bottom - window.innerHeight;
    let room = anchor.getBoundingClientRect().top - 8;
    // Very short landscape views cannot fit both a filter and the first title.
    // For pointer selections, keep the count and Show all games in reach instead.
    const title = first.querySelector("h2");
    if (pointerSelection && title && title.getBoundingClientRect().bottom - window.innerHeight > room) {
      status.focus({ preventScroll: true });
      room = status.parentElement.getBoundingClientRect().top - 8;
    }
    if (missing > 0 && room > 0) {
      window.scrollBy({ top: Math.min(missing + 12, room), behavior: "instant" });
    }
  }
  function remember(position) {
    try { history.replaceState({ ...history.state, catalogue: position }, ""); } catch { /* storage is optional */ }
  }
  function updateResults() {
    const educational = render();
    // An edit after Back or Games supersedes the saved card, question and scroll position.
    if (state || history.state?.catalogue) remember({ category, query: search.value });
    return educational;
  }
  for (const button of buttons) {
    button.addEventListener("click", event => {
      category = button.dataset.filter;
      search.value = "";
      const anchor = menu.contains(button) ? menu.querySelector("summary") : button;
      if (anchor !== button) {
        menu.open = false;
        anchor.focus();
      }
      updateResults();
      if (category !== "All games") revealMatch(anchor, event.detail > 0);
    });
  }
  search.form.addEventListener("submit", event => {
    event.preventDefault();
    updateResults();
    status.focus();
    revealMatch(status.parentElement);
  });
  search.addEventListener("input", event => {
    const educational = updateResults();
    if (event.isTrusted && search.value.trim()) window.KiddoMetrics?.homeSearch?.(educational);
  });
  reset.addEventListener("click", () => {
    search.value = "";
    category = "All games";
    updateResults();
    status.focus();
  });
  document.addEventListener("click", event => {
    if (menu.open && (!menu.contains(event.target) || event.target.closest("a"))) menu.open = false;
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });

  // The browser's Back entry is specific to this catalogue. The Games link can
  // also restore it after a game, using only this tab and same-origin referrer.
  const key = "kiddo.catalogue.position.v1";
  const saved = read(key);
  const fromGame = saved && recent(saved) && document.referrer &&
    new URL(document.referrer).origin === location.origin && new URL(document.referrer).pathname === saved.game;
  const state = history.state?.catalogue || (fromGame && saved);
  if (state) {
    search.value = state.query || "";
    // Restore filters saved by the previous homepage where a matching category exists.
    const legacy = { Learning: "All learning", Reading: "Words & reading", Action: "Action & jumping" };
    const previous = state.category === "Learning" && state.subject ? state.subject : state.category;
    const restored = Object.hasOwn(legacy, previous) ? legacy[previous] : previous;
    if (Object.hasOwn(genres, restored)) category = restored;
  }
  render(!state && !search.value);
  controls.hidden = false;
  // Match the question as well as the game. Several answers can recommend the same game.
  const returning = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  const question = details => details.querySelector("summary")?.textContent.trim();
  const answer = returning && state?.faq && [...document.querySelectorAll(".faq details")]
    .find(details => question(details) === state.faq);
  const recommendation = answer && [...answer.querySelectorAll("a[href]")].find(a => a.pathname === state.game);
  if (recommendation) {
    answer.open = true;
    addEventListener("pageshow", event => {
      if (event.persisted) return;
      if (state.keyboardLink && document.activeElement === document.body) {
        recommendation.focus({ preventScroll: true });
      }
      // Font changes and a different screen width can move the link by many rows.
      requestAnimationFrame(() => {
        const top = recommendation.getBoundingClientRect().top;
        const desired = Math.max(24, Math.min(state.linkTop, innerHeight - 64));
        scrollBy({ top: top - desired, behavior: "instant" });
      });
    }, { once: true });
  } else if (Number.isFinite(state?.y) && !location.hash) {
    requestAnimationFrame(() => scrollTo(0, state.y));
  }
  // A rotated phone can switch the catalogue between one and two columns.
  // Wait for native history scrolling, including returns from the page cache.
  addEventListener("pageshow", event => {
    const previous = event.persisted ? history.state?.catalogue : state;
    if (location.hash || !previous?.catalogueWidth || previous.catalogueWidth === innerWidth) return;
    const card = cards.find(item => !item.hidden && item.pathname === previous.game);
    if (!card) return;
    requestAnimationFrame(() => {
      card.scrollIntoView({ block: "center", behavior: "instant" });
    });
  });
  // Return keyboard players to their card on Back or the in-game Games link.
  if (state?.keyboardCard && (returning || fromGame)) {
    addEventListener("pageshow", () => {
      if (document.activeElement === document.body) {
        cards.find(card => !card.hidden && card.pathname === state.game)?.focus({ preventScroll: true });
      }
    }, { once: true });
  }
  document.addEventListener("click", e => {
    const link = e.target.closest("a[href]");
    if (!link || link.origin !== location.origin || e.defaultPrevented || e.button !== 0 ||
        e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || (link.target && link.target !== "_self") ||
        link.hasAttribute("download")) return;
    const gameLink = link.matches("a.card, a[data-game-link]");
    const faq = link.closest(".faq details");
    if (!gameLink && !faq && !link.pathname.startsWith("/guides/")) return;
    const position = { category, query: search.value, y: scrollY, game: link.pathname, last: Date.now() };
    // Keep FAQ context on this history entry only, separate from the Games shortcut.
    if (faq) {
      position.faq = question(faq);
      position.linkTop = link.getBoundingClientRect().top;
      position.keyboardLink = e.detail === 0 && document.activeElement === link;
    }
    if (cards.includes(link)) {
      position.catalogueWidth = innerWidth;
      if (e.detail === 0 && document.activeElement === link) position.keyboardCard = true;
    }
    if (gameLink) write(key, position);
    remember(position);
  });
})();
