const KEYS = {
    dishes: "amma.dishes",
    history: "amma.history",
    today: "amma.today",
    recent: "amma.recent"
};

const MAX_ACTIVE_DAYS = 7;
const PROBABLY_FINISHED_DAYS = 3;

const state = {
    catalogue: [],
    dishes: [],
    history: [],
    today: null,
    recent: [],
    meal: "LUNCH",
    effort: null,
    currentPicks: [],
    ateChickenThisWeek: null,
    hasChickenToday: null,
    pendingRawName: "",
    pendingSuggestedName: ""
};

const shellEl = document.querySelector(".shell");
const navButtons = document.querySelectorAll(".nav-item");
const railDateEl = document.getElementById("railDate");
const railCountLineEl = document.getElementById("railCountLine");
const railCookedLineEl = document.getElementById("railCookedLine");
const railLastAddedLineEl = document.getElementById("railLastAddedLine");
const historyRowsEl = document.getElementById("historyRows");
const inlineHistoryRowsEl = document.getElementById("inlineHistoryRows");
const dishListEl = document.getElementById("dishList");
const dishCountEl = document.getElementById("dishCount");
const dishEmptyStateEl = document.getElementById("dishEmptyState");
const probablyFinishedWrapEl = document.getElementById("probablyFinishedWrap");
const probablyFinishedListEl = document.getElementById("probablyFinishedList");
const addFormEl = document.getElementById("addForm");
const dishInputEl = document.getElementById("dishInput");
const suggestionsListEl = document.getElementById("suggestionsList");
const quickAddWrapEl = document.getElementById("quickAddWrap");
const quickAddRowEl = document.getElementById("quickAddRow");
const commonFoodToggleBtn = document.getElementById("commonFoodToggle");
const commonFoodCountEl = document.getElementById("commonFoodCount");
const commonFoodListEl = document.getElementById("commonFoodList");

let commonFoodOpen = false;
const didYouMeanBoxEl = document.getElementById("didYouMeanBox");
const didYouMeanTextEl = document.getElementById("didYouMeanText");
const confirmYesBtn = document.getElementById("confirmYesBtn");
const confirmNoBtn = document.getElementById("confirmNoBtn");
const addFeedbackEl = document.getElementById("addFeedback");

const mealButtons = document.querySelectorAll(".meal-btn");
const effortButtons = document.querySelectorAll(".effort-btn");
const sundayCardEl = document.getElementById("sundayCard");
const sundayContentEl = document.getElementById("sundayContent");

const pickBtn = document.getElementById("pickBtn");
const pickIdleTextEl = document.getElementById("pickIdleText");
const goToKitchenBtn = document.getElementById("goToKitchenBtn");
const pickedAreaEl = document.getElementById("pickedArea");
const pickedNamesEl = document.getElementById("pickedNames");
const pickMessageEl = document.getElementById("pickMessage");
const nonVegOffersEl = document.getElementById("nonVegOffers");
const pickAgainBtn = document.getElementById("pickAgainBtn");
const madeThisBtn = document.getElementById("madeThisBtn");
const pickEmptyMessageEl = document.getElementById("pickEmptyMessage");
const cookConfirmationEl = document.getElementById("cookConfirmation");

let flickerTimer = null;

function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function createCloseIcon() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", "M4 4l8 8M12 4l-8 8");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    svg.appendChild(path);
    return svg;
}

function todayIST() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
}

function yesterdayIST() {
    const now = new Date();
    const y = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(y);
}

function daysSince(isoDate) {
    if (!isoDate) {
        return 0;
    }
    const start = new Date(isoDate + "T00:00:00Z");
    const end = new Date(todayIST() + "T00:00:00Z");
    const diff = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
    return Math.max(0, diff);
}

function formatDaysAgo(days) {
    if (days <= 0) {
        return "Added today";
    }
    if (days === 1) {
        return "Added 1 day ago";
    }
    return "Added " + days + " days ago";
}

function readJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
        return fallback;
    }
}

function saveDishes() {
    localStorage.setItem(KEYS.dishes, JSON.stringify(state.dishes));
}

function saveHistory() {
    localStorage.setItem(KEYS.history, JSON.stringify(state.history));
}

function saveToday() {
    localStorage.setItem(KEYS.today, JSON.stringify(state.today));
}

function saveRecent() {
    localStorage.setItem(KEYS.recent, JSON.stringify(state.recent));
}

function reconcileDishAges() {
    const today = todayIST();
    let changed = false;
    const next = [];

    for (const dish of state.dishes) {
        const age = daysSince(dish.addedAt);
        if (age > MAX_ACTIVE_DAYS) {
            if (!dish.probablyFinishedAt) {
                dish.probablyFinishedAt = today;
                changed = true;
                next.push(dish);
            } else if (daysSince(dish.probablyFinishedAt) >= PROBABLY_FINISHED_DAYS) {
                changed = true;
                // Sat in Probably finished for 3 more days; delete automatically.
            } else {
                next.push(dish);
            }
        } else {
            if (dish.probablyFinishedAt) {
                delete dish.probablyFinishedAt;
                changed = true;
            }
            next.push(dish);
        }
    }

    if (changed) {
        state.dishes = next;
        saveDishes();
    }
}

function getActiveDishes() {
    return state.dishes.filter((d) => !d.probablyFinishedAt);
}

function getProbablyFinishedDishes() {
    return state.dishes.filter((d) => Boolean(d.probablyFinishedAt));
}

function getCookedYesterday() {
    const y = yesterdayIST();
    const names = [];
    for (const entry of state.history) {
        if (entry.date === y && Array.isArray(entry.dishes)) {
            for (const name of entry.dishes) {
                names.push(name);
            }
        }
    }
    return names;
}

function getPickedToday() {
    const today = todayIST();
    if (!state.today || state.today.date !== today || !Array.isArray(state.today.picked)) {
        return [];
    }
    const names = [];
    for (const entry of state.today.picked) {
        if (Array.isArray(entry.dishes)) {
            for (const name of entry.dishes) {
                names.push(name);
            }
        }
    }
    return names;
}

function recordTodayPick(meal, dishNames) {
    const today = todayIST();
    if (!state.today || state.today.date !== today) {
        state.today = { date: today, picked: [] };
    }
    const existing = new Set(getPickedToday().map((n) => n.toLowerCase()));
    const toAdd = dishNames.filter((n) => !existing.has(n.toLowerCase()));
    if (toAdd.length === 0) {
        return;
    }
    state.today.picked.push({ meal: meal, dishes: toAdd });
    saveToday();
}

function moveToRecent(name) {
    const lower = name.toLowerCase();
    const today = todayIST();
    state.recent = state.recent.filter((item) => item.name.toLowerCase() !== lower);
    state.recent.unshift({ name: name, lastAddedAt: today });
    saveRecent();
}

function findCatalogueEntry(name) {
    const lower = name.trim().toLowerCase();
    return state.catalogue.find((e) => e.name.toLowerCase() === lower) || null;
}

function addDishToLiveList(name) {
    const trimmed = name.trim();
    if (!trimmed) {
        return false;
    }
    const lower = trimmed.toLowerCase();
    const existing = state.dishes.find((d) => d.name.toLowerCase() === lower);
    moveToRecent(trimmed);
    if (existing) {
        if (existing.probablyFinishedAt) {
            existing.addedAt = todayIST();
            delete existing.probablyFinishedAt;
            saveDishes();
            renderDishes();
            renderQuickAdd();
            showAddFeedback("Moved " + existing.name + " back to your list.");
            return true;
        }
        renderQuickAdd();
        showAddFeedback(existing.name + " is already in your list.");
        return false;
    }
    const cat = findCatalogueEntry(trimmed);
    state.dishes.push({
        name: cat ? cat.name : trimmed,
        effort: cat ? cat.effort : "MEDIUM",
        addedAt: todayIST()
    });
    saveDishes();
    renderDishes();
    renderQuickAdd();
    showAddFeedback("Added " + (cat ? cat.name : trimmed) + ".");
    return true;
}

function showAddFeedback(text) {
    addFeedbackEl.textContent = text || "";
}

function hideDidYouMean() {
    didYouMeanBoxEl.classList.add("hidden");
    didYouMeanTextEl.textContent = "";
    state.pendingRawName = "";
    state.pendingSuggestedName = "";
}

function renderDishes() {
    reconcileDishAges();

    dishListEl.innerHTML = "";
    const active = getActiveDishes().slice().sort((a, b) => a.name.localeCompare(b.name));

    if (active.length === 0) {
        dishCountEl.textContent = "";
        dishEmptyStateEl.classList.remove("hidden");
        pickBtn.disabled = true;
        pickAgainBtn.disabled = true;
    } else {
        dishEmptyStateEl.classList.add("hidden");
        dishCountEl.textContent = String(active.length);
        pickBtn.disabled = false;
        pickAgainBtn.disabled = false;
        for (const dish of active) {
            const chip = document.createElement("div");
            chip.className = "dish-chip";

            const textWrap = document.createElement("div");
            textWrap.className = "chip-text";

            const nameEl = document.createElement("span");
            nameEl.className = "chip-name";
            nameEl.textContent = dish.name;

            const daysEl = document.createElement("span");
            daysEl.className = "chip-days";
            daysEl.textContent = formatDaysAgo(daysSince(dish.addedAt));

            textWrap.appendChild(nameEl);
            textWrap.appendChild(daysEl);

            const removeBtn = document.createElement("button");
            removeBtn.type = "button";
            removeBtn.className = "chip-remove";
            removeBtn.setAttribute("aria-label", "Remove " + dish.name);
            removeBtn.appendChild(createCloseIcon());
            removeBtn.addEventListener("click", () => {
                state.dishes = state.dishes.filter((d) => d.name.toLowerCase() !== dish.name.toLowerCase());
                saveDishes();
                renderDishes();
                renderQuickAdd();
                showAddFeedback("Removed " + dish.name + ".");
            });

            chip.appendChild(textWrap);
            chip.appendChild(removeBtn);
            dishListEl.appendChild(chip);
        }

        dishCountEl.textContent = String(active.length);
    }

    renderProbablyFinished();
    renderCommonFood();
    renderRailSummary();
}

function renderRailSummary() {
    if (!railCountLineEl || !railCookedLineEl || !railLastAddedLineEl) {
        return;
    }

    const active = getActiveDishes();
    const count = active.length;
    railCountLineEl.textContent = count === 1 ? "1 dish at home" : count + " dishes at home";

    const today = todayIST();
    const cookedToday = [];
    for (const entry of state.history) {
        if (entry && entry.date === today && Array.isArray(entry.dishes)) {
            for (const name of entry.dishes) {
                if (!cookedToday.includes(name)) {
                    cookedToday.push(name);
                }
            }
        }
    }
    if (cookedToday.length === 0) {
        railCookedLineEl.textContent = "Nothing cooked today";
    } else if (cookedToday.length === 1) {
        railCookedLineEl.textContent = "Cooked today: " + cookedToday[0];
    } else {
        const last = cookedToday[cookedToday.length - 1];
        const rest = cookedToday.slice(0, -1).join(", ");
        railCookedLineEl.textContent = "Cooked today: " + rest + " and " + last;
    }

    if (active.length === 0) {
        railLastAddedLineEl.textContent = "";
        railLastAddedLineEl.classList.add("hidden");
    } else {
        let newest = active[0];
        for (const dish of active) {
            if ((dish.addedAt || "") >= (newest.addedAt || "")) {
                newest = dish;
            }
        }
        railLastAddedLineEl.textContent = "Last added: " + newest.name;
        railLastAddedLineEl.classList.remove("hidden");
    }
}

function renderCommonFood() {
    if (!commonFoodListEl || !commonFoodCountEl) {
        return;
    }

    const liveSet = new Set(state.dishes.map((d) => d.name.toLowerCase()));
    const items = state.catalogue
        .filter((dish) => !liveSet.has(dish.name.toLowerCase()))
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name));

    commonFoodCountEl.textContent = String(items.length);
    commonFoodListEl.innerHTML = "";

    for (const dish of items) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "catalogue-chip";
        btn.setAttribute("aria-label", "Add " + dish.name + " (" + dish.effort.toLowerCase() + ")");

        const nameEl = document.createElement("span");
        nameEl.className = "catalogue-name";
        nameEl.textContent = dish.name;

        const effortEl = document.createElement("span");
        effortEl.className = "catalogue-effort";
        effortEl.textContent = (dish.effort || "MEDIUM").toLowerCase();

        btn.appendChild(nameEl);
        btn.appendChild(effortEl);
        btn.addEventListener("click", () => {
            addDishToLiveList(dish.name);
        });
        commonFoodListEl.appendChild(btn);
    }
}

function renderProbablyFinished() {
    const stale = getProbablyFinishedDishes().slice().sort((a, b) => a.name.localeCompare(b.name));
    probablyFinishedListEl.innerHTML = "";

    if (stale.length === 0) {
        probablyFinishedWrapEl.classList.add("hidden");
        return;
    }

    for (const dish of stale) {
        const chip = document.createElement("div");
        chip.className = "probably-chip";

        const textWrap = document.createElement("div");
        textWrap.className = "chip-text";

        const nameEl = document.createElement("span");
        nameEl.className = "chip-name";
        nameEl.textContent = dish.name;

        const daysEl = document.createElement("span");
        daysEl.className = "chip-days";
        daysEl.textContent = formatDaysAgo(daysSince(dish.addedAt));

        textWrap.appendChild(nameEl);
        textWrap.appendChild(daysEl);

        const actions = document.createElement("div");
        actions.className = "probably-actions";

        const keepBtn = document.createElement("button");
        keepBtn.type = "button";
        keepBtn.className = "btn btn-primary";
        keepBtn.textContent = "Still have it";
        keepBtn.addEventListener("click", () => {
            dish.addedAt = todayIST();
            delete dish.probablyFinishedAt;
            saveDishes();
            renderDishes();
            renderQuickAdd();
            showAddFeedback("Moved " + dish.name + " back to Still at home.");
        });

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "btn btn-secondary";
        removeBtn.textContent = "Remove";
        removeBtn.addEventListener("click", () => {
            state.dishes = state.dishes.filter((d) => d.name.toLowerCase() !== dish.name.toLowerCase());
            saveDishes();
            renderDishes();
            renderQuickAdd();
            showAddFeedback("Removed " + dish.name + ".");
        });

        actions.appendChild(keepBtn);
        actions.appendChild(removeBtn);

        chip.appendChild(textWrap);
        chip.appendChild(actions);
        probablyFinishedListEl.appendChild(chip);
    }

    probablyFinishedWrapEl.classList.remove("hidden");
}

function renderQuickAdd() {
    const liveSet = new Set(state.dishes.map((d) => d.name.toLowerCase()));
    const yesterdaySet = new Set(getCookedYesterday().map((n) => n.toLowerCase()));

    const items = state.recent
        .filter((item) => {
            const lower = item.name.toLowerCase();
            return !liveSet.has(lower) && !yesterdaySet.has(lower);
        })
        .slice(0, 12);

    quickAddRowEl.innerHTML = "";
    if (items.length === 0) {
        quickAddWrapEl.classList.add("hidden");
        return;
    }

    for (const item of items) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quick-chip";
        btn.textContent = item.name;
        btn.addEventListener("click", () => {
            addDishToLiveList(item.name);
        });
        quickAddRowEl.appendChild(btn);
    }

    quickAddWrapEl.classList.remove("hidden");
}

function updateSuggestions() {
    const query = dishInputEl.value.trim().toLowerCase();
    suggestionsListEl.innerHTML = "";

    if (query.length < 1) {
        suggestionsListEl.classList.add("hidden");
        return;
    }

    const matches = state.catalogue.filter((dish) => {
        const nameMatch = dish.name.toLowerCase().includes(query);
        const aliasMatch = (dish.aliases || "")
            .split(",")
            .map((a) => a.trim().toLowerCase())
            .some((a) => a.includes(query));
        return nameMatch || aliasMatch;
    }).slice(0, 6);

    if (matches.length === 0) {
        suggestionsListEl.classList.add("hidden");
        return;
    }

    for (const dish of matches) {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "suggestion-btn";
        btn.textContent = dish.aliases ? dish.name + " (" + dish.aliases + ")" : dish.name;
        btn.addEventListener("click", () => {
            dishInputEl.value = "";
            suggestionsListEl.classList.add("hidden");
            addDishToLiveList(dish.name);
        });
        li.appendChild(btn);
        suggestionsListEl.appendChild(li);
    }

    suggestionsListEl.classList.remove("hidden");
}

async function handleAddSubmit(event) {
    event.preventDefault();
    const trimmed = dishInputEl.value.trim();
    if (!trimmed) {
        return;
    }

    suggestionsListEl.classList.add("hidden");
    showAddFeedback("");

    const response = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed })
    });

    if (!response.ok) {
        showAddFeedback("Could not check that name right now.");
        return;
    }

    const result = await response.json();
    if (result.status === "SUGGESTION") {
        state.pendingRawName = trimmed;
        state.pendingSuggestedName = result.name;
        didYouMeanTextEl.textContent = "Did you mean " + result.name + "?";
        didYouMeanBoxEl.classList.remove("hidden");
        return;
    }

    dishInputEl.value = "";
    hideDidYouMean();
    addDishToLiveList(result.name);
}

function renderSundayPrompt(askType) {
    sundayContentEl.innerHTML = "";

    const q = document.createElement("p");
    q.className = "sunday-question";

    const actions = document.createElement("div");
    actions.className = "sunday-actions";

    if (askType === "CHICKEN_THIS_WEEK") {
        q.textContent = "Did we eat chicken earlier this week?";
        actions.appendChild(makeSundayBtn("Yes", true, () => {
            state.ateChickenThisWeek = true;
            state.hasChickenToday = null;
            sundayCardEl.classList.add("hidden");
            requestPick(false);
        }));
        actions.appendChild(makeSundayBtn("No", false, () => {
            state.ateChickenThisWeek = false;
            state.hasChickenToday = null;
            requestPick(false);
        }));
    } else if (askType === "CHICKEN_TODAY") {
        q.textContent = "Do we have chicken or mutton today?";
        actions.appendChild(makeSundayBtn("Yes", true, () => {
            state.hasChickenToday = true;
            sundayCardEl.classList.add("hidden");
            requestPick(false);
        }));
        actions.appendChild(makeSundayBtn("No, veg only", false, () => {
            state.hasChickenToday = false;
            sundayCardEl.classList.add("hidden");
            requestPick(false);
        }));
    }

    sundayContentEl.appendChild(q);
    sundayContentEl.appendChild(actions);
    sundayCardEl.classList.remove("hidden");
}

function makeSundayBtn(label, primary, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = primary ? "btn btn-primary" : "btn btn-secondary";
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    return btn;
}

function showPickResult(data, animatePop) {
    cookConfirmationEl.classList.add("hidden");
    pickIdleTextEl.classList.add("hidden");

    if (data.ask) {
        state.currentPicks = [];
        renderSundayPrompt(data.ask);
        pickedAreaEl.classList.add("hidden");
        pickEmptyMessageEl.classList.add("hidden");
        pickIdleTextEl.classList.remove("hidden");
        return;
    }

    sundayCardEl.classList.add("hidden");
    const dishes = Array.isArray(data.dishes) ? data.dishes : [];
    const nonVegOptions = Array.isArray(data.nonVegOptions) ? data.nonVegOptions : [];

    state.currentPicks = [];
    state.currentPicks = dishes.slice();

    if (dishes.length > 0) {
        recordTodayPick(state.meal, dishes);
    }

    nonVegOffersEl.innerHTML = "";
    if (nonVegOptions.length > 0) {
        for (const opt of nonVegOptions) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn btn-secondary";
            btn.textContent = opt;
            btn.addEventListener("click", () => {
                state.currentPicks = [opt];
                recordTodayPick(state.meal, [opt]);
                pickedNamesEl.innerHTML = "";
                const p = document.createElement("p");
                p.className = prefersReducedMotion() ? "picked-dish-name" : "picked-dish-name pop";
                p.textContent = opt;
                pickedNamesEl.appendChild(p);
                pickMessageEl.textContent = "Sunday special selected.";
                nonVegOffersEl.classList.add("hidden");
                pickEmptyMessageEl.classList.add("hidden");
                pickedAreaEl.classList.remove("hidden");
            });
            nonVegOffersEl.appendChild(btn);
        }
        nonVegOffersEl.classList.remove("hidden");
    } else {
        nonVegOffersEl.classList.add("hidden");
    }

    if (dishes.length === 0 && nonVegOptions.length === 0) {
        pickedAreaEl.classList.add("hidden");
        pickedNamesEl.innerHTML = "";
        pickMessageEl.textContent = "";
        pickEmptyMessageEl.textContent = data.message || "Try another effort level or add a vegetable.";
        pickEmptyMessageEl.classList.remove("hidden");
        return;
    }

    pickEmptyMessageEl.classList.add("hidden");
    pickedNamesEl.innerHTML = "";
    for (const name of dishes) {
        const p = document.createElement("p");
        p.className = animatePop && !prefersReducedMotion() ? "picked-dish-name pop" : "picked-dish-name";
        p.textContent = name;
        pickedNamesEl.appendChild(p);
    }

    pickMessageEl.textContent = data.message || "";
    pickedAreaEl.classList.remove("hidden");
}

function runFlickerThenShow(data) {
    if (flickerTimer) {
        clearInterval(flickerTimer);
        flickerTimer = null;
    }

    const pool = getActiveDishes()
        .filter((d) => state.effort === null || d.effort === state.effort)
        .map((d) => d.name);
    const shouldFlicker = !prefersReducedMotion() && !data.ask && data.dishes && data.dishes.length > 0 && pool.length > 1;

    if (!shouldFlicker) {
        showPickResult(data, true);
        return;
    }

    pickIdleTextEl.classList.add("hidden");
    pickEmptyMessageEl.classList.add("hidden");
    cookConfirmationEl.classList.add("hidden");
    nonVegOffersEl.classList.add("hidden");
    pickMessageEl.textContent = "";
    pickedAreaEl.classList.remove("hidden");

    const count = data.dishes.length;
    const renderNames = () => {
        pickedNamesEl.innerHTML = "";
        for (let i = 0; i < count; i++) {
            const p = document.createElement("p");
            p.className = "picked-dish-name";
            p.textContent = pool[Math.floor(Math.random() * pool.length)];
            pickedNamesEl.appendChild(p);
        }
    };

    renderNames();
    flickerTimer = setInterval(renderNames, 70);

    setTimeout(() => {
        if (flickerTimer) {
            clearInterval(flickerTimer);
            flickerTimer = null;
        }
        showPickResult(data, true);
    }, 400);
}

async function requestPick(excludeCurrent) {
    reconcileDishAges();

    const pickedToday = getPickedToday();
    if (excludeCurrent) {
        for (const name of state.currentPicks) {
            if (!pickedToday.includes(name)) {
                pickedToday.push(name);
            }
        }
    }

    const payload = {
        available: getActiveDishes().map((d) => d.name),
        meal: state.meal,
        effort: state.effort,
        cookedYesterday: getCookedYesterday(),
        pickedToday: pickedToday,
        ateChickenThisWeek: state.ateChickenThisWeek,
        hasChickenToday: state.hasChickenToday
    };

    const response = await fetch("/api/pick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        showPickResult({ ask: null, dishes: [], nonVegOptions: [], message: "Could not pick a dish right now." }, false);
        return;
    }

    const data = await response.json();
    runFlickerThenShow(data);
}

function markCooked() {
    if (state.currentPicks.length === 0) {
        return;
    }

    const today = todayIST();
    const cooked = state.currentPicks.slice();
    const cookedSet = new Set(cooked.map((n) => n.toLowerCase()));

    state.history.push({ date: today, meal: state.meal, dishes: cooked });
    saveHistory();

    recordTodayPick(state.meal, cooked);

    state.dishes = state.dishes.filter((d) => !cookedSet.has(d.name.toLowerCase()));
    saveDishes();

    state.currentPicks = [];
    pickedAreaEl.classList.add("hidden");
    pickedNamesEl.innerHTML = "";
    nonVegOffersEl.classList.add("hidden");
    pickEmptyMessageEl.classList.add("hidden");
    pickIdleTextEl.classList.add("hidden");

    cookConfirmationEl.textContent = "Saved " + cooked.join(" and ") + " for " + state.meal.toLowerCase() + ".";
    cookConfirmationEl.classList.remove("hidden");

    renderDishes();
    renderQuickAdd();
    renderHistory();
}

function formatRailDate() {
    const now = new Date();
    const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", weekday: "long" }).format(now);
    const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "numeric" }).format(now);
    const month = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", month: "long" }).format(now);
    return weekday + ", " + day + " " + month;
}

function formatShortDate(isoDate) {
    if (!isoDate) {
        return "";
    }
    const d = new Date(isoDate + "T00:00:00Z");
    return new Intl.DateTimeFormat("en-GB", {
        timeZone: "UTC",
        weekday: "short",
        day: "numeric",
        month: "short"
    }).format(d);
}

function renderHistoryInto(container, emptyText) {
    if (!container) {
        return;
    }
    container.innerHTML = "";

    const cutoffDate = new Date(todayIST() + "T00:00:00Z");
    cutoffDate.setUTCDate(cutoffDate.getUTCDate() - 6);
    const cutoffIso = cutoffDate.toISOString().slice(0, 10);

    const recent = state.history
        .filter((entry) => entry && entry.date && entry.date >= cutoffIso)
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date));

    if (recent.length === 0) {
        const empty = document.createElement("p");
        empty.className = "history-empty";
        empty.textContent = emptyText;
        container.appendChild(empty);
        return;
    }

    for (const entry of recent) {
        const row = document.createElement("div");
        row.className = "history-row";

        const dateEl = document.createElement("span");
        dateEl.className = "history-date";
        dateEl.textContent = formatShortDate(entry.date);

        const mealEl = document.createElement("span");
        mealEl.className = "history-meal";
        mealEl.textContent = (entry.meal || "").toLowerCase();

        const dishesEl = document.createElement("span");
        dishesEl.className = "history-dishes";
        dishesEl.textContent = Array.isArray(entry.dishes) ? entry.dishes.join(", ") : "";

        row.appendChild(dateEl);
        row.appendChild(mealEl);
        row.appendChild(dishesEl);
        container.appendChild(row);
    }
}

function renderHistory() {
    renderHistoryInto(historyRowsEl, "Nothing cooked in the last 7 days yet.");
    renderHistoryInto(inlineHistoryRowsEl, "Nothing cooked yet.");
}

function setActiveView(view) {
    navButtons.forEach((b) => {
        b.classList.toggle("active", b.dataset.nav === view);
    });
    if (shellEl) {
        shellEl.dataset.view = view;
    }
    if (view === "history") {
        renderHistory();
    }
}

async function init() {
    if (railDateEl) {
        railDateEl.textContent = formatRailDate();
    }

    navButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            setActiveView(btn.dataset.nav);
        });
    });

    if (goToKitchenBtn) {
        goToKitchenBtn.addEventListener("click", () => {
            setActiveView("kitchen");
        });
    }

    if (commonFoodToggleBtn && commonFoodListEl) {
        commonFoodToggleBtn.addEventListener("click", () => {
            commonFoodOpen = !commonFoodOpen;
            commonFoodToggleBtn.setAttribute("aria-expanded", String(commonFoodOpen));
            commonFoodListEl.classList.toggle("hidden", !commonFoodOpen);
        });
    }

    const response = await fetch("/api/dishes");
    if (response.ok) {
        state.catalogue = await response.json();
    }

    state.history = readJson(KEYS.history, []);
    state.today = readJson(KEYS.today, { date: todayIST(), picked: [] });
    state.recent = readJson(KEYS.recent, []);

    const storedDishes = localStorage.getItem(KEYS.dishes);
    if (storedDishes === null) {
        state.dishes = [];
        saveDishes();
    } else {
        state.dishes = readJson(KEYS.dishes, []);
    }

    renderDishes();
    renderQuickAdd();
    renderHistory();

    if (getActiveDishes().length === 0) {
        setActiveView("kitchen");
    }
}

dishInputEl.addEventListener("input", () => {
    hideDidYouMean();
    updateSuggestions();
});

addFormEl.addEventListener("submit", handleAddSubmit);

confirmYesBtn.addEventListener("click", () => {
    const suggested = state.pendingSuggestedName;
    hideDidYouMean();
    dishInputEl.value = "";
    addDishToLiveList(suggested);
});

confirmNoBtn.addEventListener("click", () => {
    const raw = state.pendingRawName;
    hideDidYouMean();
    dishInputEl.value = "";
    addDishToLiveList(raw);
});

mealButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        mealButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.meal = btn.dataset.meal;
        state.ateChickenThisWeek = null;
        state.hasChickenToday = null;
        sundayCardEl.classList.add("hidden");
    });
});

effortButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        effortButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const val = btn.dataset.effort;
        state.effort = val === "ANY" ? null : val;
    });
});

pickBtn.addEventListener("click", () => requestPick(false));
pickAgainBtn.addEventListener("click", () => requestPick(true));
madeThisBtn.addEventListener("click", markCooked);

init();
