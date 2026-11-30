// Website logic for MacroBoiler.
// Loads menus.json (made by the daily pipeline), lets the user pick a meal,
// goal and dietary restrictions, and ranks the dining courts.

// Each goal's score is calculated by the pipeline. "explain" is what we show
// next to each item so the ranking makes sense to the user.
const GOALS = {
  highProtein: {
    label: "High protein",
    note: "Score = grams of protein per 100 calories.",
    explain: (item) => `${item.protein} g protein, ${item.calories} cal`,
  },
  lowCalorie: {
    label: "Low calorie",
    note: "Score = 1000 / calories, so fewer calories means a higher score.",
    explain: (item) => `${item.calories} cal`,
  },
  lowCarb: {
    label: "Low carb",
    note: "Score = percent of calories that don't come from carbs.",
    explain: (item) => `${item.carbs} g carbs, ${item.calories} cal`,
  },
};

// A court's score is the average of its best 5 items. Averaging all items
// would reward courts for having lots of food instead of good options.
const TOP_N = 5;

// "Vegetarian" and "Vegan" mean the item MUST have that tag.
// Allergens mean the item must NOT have that tag.
const DIET_TAGS = ["Vegetarian", "Vegan"];
const ALLERGENS = [
  "Gluten", "Wheat", "Milk", "Eggs", "Soy", "Peanuts",
  "Tree Nuts", "Fish", "Shellfish", "Sesame", "Coconut",
];

const MEAL_ORDER = ["Breakfast", "Brunch", "Lunch", "Late Lunch", "Dinner"];

// The browser remembers the user's goal and restrictions under this key, so
// they don't have to re-pick them every visit (and no login is needed).
const SAVE_KEY = "macroboiler-preferences";

const statusBox = document.getElementById("status");
const controls = document.getElementById("controls");
const mealSelect = document.getElementById("meal");
const goalSelect = document.getElementById("goal");
const restrictionBox = document.getElementById("restrictions");
const goalNote = document.getElementById("goal-note");
const results = document.getElementById("results");
const footer = document.getElementById("footer");

let menus = null;

// Same rule as the pipeline: "today" means today in Indiana.
function todayInIndiana() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Indiana/Indianapolis",
  });
}

function showOnlyMessage(text) {
  statusBox.textContent = text;
  statusBox.hidden = false;
  controls.hidden = true;
  results.replaceChildren();
}

async function start() {
  try {
    const response = await fetch("menus.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    menus = await response.json();
  } catch (error) {
    // No file at all is treated the same as an old file.
    showOnlyMessage("Dining menu not updated yet for today.");
    return;
  }

  if (menus.date !== todayInIndiana()) {
    showOnlyMessage("Dining menu not updated yet for today.");
    return;
  }

  buildControls();
  loadPreferences();
  controls.hidden = false;
  footer.textContent = `Menu data for ${menus.date} from Purdue Dining.`;
  footer.hidden = false;
  render();
}

function buildControls() {
  // Only offer meals that at least one court is serving today.
  const mealsToday = new Set();
  for (const court of menus.courts) {
    for (const meal of court.meals) mealsToday.add(meal.name);
  }
  for (const name of MEAL_ORDER) {
    if (mealsToday.has(name)) mealSelect.add(new Option(name, name));
  }

  for (const [key, goal] of Object.entries(GOALS)) {
    goalSelect.add(new Option(goal.label, key));
  }

  for (const tag of DIET_TAGS) addCheckbox(tag, tag);
  for (const allergen of ALLERGENS) addCheckbox(allergen, `No ${allergen.toLowerCase()}`);

  mealSelect.addEventListener("change", render);
  goalSelect.addEventListener("change", render);
  restrictionBox.addEventListener("change", render);
}

function addCheckbox(value, text) {
  const label = document.createElement("label");
  const box = document.createElement("input");
  box.type = "checkbox";
  box.value = value;
  label.append(box, text);
  restrictionBox.append(label);
}

function getRestrictions() {
  return [...restrictionBox.querySelectorAll("input:checked")].map((box) => box.value);
}

// The meal isn't saved on purpose: it depends on the time of day, and
// the meals offered change from day to day.
function savePreferences() {
  const prefs = { goal: goalSelect.value, restrictions: getRestrictions() };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(prefs));
  } catch (error) {
    // Some private-browsing modes block storage. The site still works, it
    // just won't remember choices.
  }
}

function loadPreferences() {
  try {
    const prefs = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!prefs) return;
    if (GOALS[prefs.goal]) goalSelect.value = prefs.goal;
    const saved = prefs.restrictions || [];
    for (const box of restrictionBox.querySelectorAll("input")) {
      box.checked = saved.includes(box.value);
    }
  } catch (error) {
    // Storage blocked or saved data unreadable: start with the defaults.
  }
}

function fitsRestrictions(item, restrictions) {
  if (restrictions.length === 0) return true;
  // If we don't know what's in it, don't recommend it to someone with restrictions.
  if (!item.hasAllergenInfo) return false;

  return restrictions.every((tag) =>
    DIET_TAGS.includes(tag) ? item.tags.includes(tag) : !item.tags.includes(tag)
  );
}

// Best items first, skipping repeats (the same dish can be at two stations).
function topItems(items, goal) {
  const sorted = [...items].sort((a, b) => b.scores[goal] - a.scores[goal]);
  const picked = [];
  for (const item of sorted) {
    if (!picked.some((p) => p.name === item.name)) picked.push(item);
    if (picked.length === TOP_N) break;
  }
  return picked;
}

function rankCourts(mealName, goal, restrictions) {
  const ranked = [];
  for (const court of menus.courts) {
    const meal = court.meals.find((m) => m.name === mealName);
    if (!meal) continue; // this court isn't serving that meal today

    const allowed = meal.items.filter((item) => fitsRestrictions(item, restrictions));
    if (allowed.length === 0) continue;

    const best = topItems(allowed, goal);
    const average = best.reduce((sum, item) => sum + item.scores[goal], 0) / best.length;
    ranked.push({ name: court.name, average, best });
  }
  return ranked.sort((a, b) => b.average - a.average);
}

function render() {
  savePreferences();
  const goal = goalSelect.value;
  goalNote.textContent = `${GOALS[goal].note} Each court is ranked by the average score of its top ${TOP_N} items.`;

  const ranked = rankCourts(mealSelect.value, goal, getRestrictions());
  results.replaceChildren();

  if (ranked.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No options match your restrictions for this meal.";
    results.append(empty);
    return;
  }

  ranked.forEach((court, index) => results.append(courtCard(court, index + 1, goal)));
}

// Builds one result card. We use textContent (not innerHTML) so menu text is
// always shown as plain text.
function courtCard(court, rank, goal) {
  const card = document.createElement("article");
  card.className = "court";

  const heading = document.createElement("h2");
  const title = document.createElement("span");
  const rankLabel = document.createElement("span");
  rankLabel.className = "rank";
  rankLabel.textContent = `#${rank}`;
  title.append(rankLabel, court.name);
  const score = document.createElement("span");
  score.className = "score";
  score.textContent = `score ${court.average.toFixed(1)}`;
  heading.append(title, score);

  const list = document.createElement("ol");
  for (const item of court.best) {
    const li = document.createElement("li");
    const detail = document.createElement("span");
    detail.className = "detail";
    detail.textContent = ` (${GOALS[goal].explain(item)})`;
    li.append(item.name, detail);
    list.append(li);
  }

  card.append(heading, list);
  return card;
}

start();
