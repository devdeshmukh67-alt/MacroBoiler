// Daily data pipeline for MacroBoiler.
// Fetches today's menu for every Purdue dining court, looks up nutrition for
// each item, scores each item for every health goal, and writes the result to
// site/menus.json so the website never has to call the dining API itself.
//
// Run it with:  node pipeline/fetchMenus.js

const fs = require("fs");
const path = require("path");

const API = "https://api.hfs.purdue.edu/menus/v2";
const DINING_COURTS = ["Earhart", "Ford", "Hillenbrand", "Wiley", "Windsor"];
const OUTPUT_FILE = path.join(__dirname, "..", "site", "menus.json");

// If the API is down, try again later instead of giving up right away:
// 1 first try + 3 retries, 30 minutes apart.
const MAX_ATTEMPTS = 4;
const WAIT_MINUTES = 30;

// Items under 50 calories are mostly sauces, drinks and toppings. Without this
// cutoff, ketchup would "win" low calorie and low carb every time.
const MIN_CALORIES = 50;

// Today's date in Indiana time (YYYY-MM-DD). The job runs on a server in UTC,
// so we can't rely on the server's own clock for "today".
function todayInIndiana() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Indiana/Indianapolis",
  });
}

// The API sends XML by default, so we ask for JSON explicitly.
async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}): ${url}`);
  }
  return response.json();
}

// Pulls the numbers we need out of the API's nutrition list.
function readNutrition(nutritionList) {
  const find = (name) => {
    const entry = nutritionList.find((n) => n.Name === name);
    return entry && entry.Value != null ? entry.Value : 0;
  };
  return {
    calories: Math.round(find("Calories")),
    protein: Math.round(find("Protein")),
    carbs: Math.round(find("Total Carbohydrate")),
    fat: Math.round(find("Total fat")),
  };
}

// One score per goal. Higher is always better, so the website can rank every
// goal the same way.
function scoreItem(n) {
  return {
    // grams of protein per 100 calories
    highProtein: round1((n.protein / n.calories) * 100),
    // fewer calories -> higher score
    lowCalorie: round1(1000 / n.calories),
    // percent of calories that do NOT come from carbs (1 g carbs = 4 calories)
    lowCarb: round1(Math.max(0, 100 - ((n.carbs * 4) / n.calories) * 100)),
  };
}

function round1(x) {
  return Math.round(x * 10) / 10;
}

async function buildMenus(date) {
  // The same dish shows up at several courts and meals, so we only look up
  // each item's nutrition once.
  const nutritionCache = {};
  const courts = [];

  for (const court of DINING_COURTS) {
    const menu = await getJson(`${API}/locations/${court}/${date}`);
    const meals = [];

    for (const meal of menu.Meals || []) {
      if (meal.Status !== "Open") continue;
      const items = [];

      for (const station of meal.Stations || []) {
        for (const item of station.Items || []) {
          if (!item.NutritionReady) continue;

          if (!nutritionCache[item.ID]) {
            const details = await getJson(`${API}/items/${item.ID}`);
            nutritionCache[item.ID] = readNutrition(details.Nutrition || []);
          }
          const nutrition = nutritionCache[item.ID];
          if (nutrition.calories < MIN_CALORIES) continue;

          // Allergens is a list like { Name: "Milk", Value: true }. We keep
          // only the names that are true (e.g. "Milk", "Vegetarian").
          const tags = (item.Allergens || [])
            .filter((a) => a.Value)
            .map((a) => a.Name);

          items.push({
            name: item.Name,
            station: station.Name,
            ...nutrition,
            hasAllergenInfo: Array.isArray(item.Allergens),
            tags,
            scores: scoreItem(nutrition),
          });
        }
      }

      if (items.length > 0) meals.push({ name: meal.Name, items });
    }

    courts.push({ name: court, meals });
  }

  return { date, courts };
}

function wait(minutes) {
  return new Promise((resolve) => setTimeout(resolve, minutes * 60 * 1000));
}

async function main() {
  const date = todayInIndiana();

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      console.log(`Attempt ${attempt} of ${MAX_ATTEMPTS}: fetching menus for ${date}`);
      const data = await buildMenus(date);
      fs.writeFileSync(OUTPUT_FILE, JSON.stringify(data));
      const itemCount = data.courts.reduce(
        (sum, c) => sum + c.meals.reduce((s, m) => s + m.items.length, 0),
        0
      );
      console.log(`Saved ${itemCount} items to ${OUTPUT_FILE}`);
      return;
    } catch (error) {
      console.error(`Attempt ${attempt} failed: ${error.message}`);
      if (attempt < MAX_ATTEMPTS) {
        console.log(`Trying again in ${WAIT_MINUTES} minutes...`);
        await wait(WAIT_MINUTES);
      }
    }
  }

  // Exiting with an error marks the GitHub Actions run as failed, which
  // emails the repo owner. Nothing new gets published, so the live site keeps
  // yesterday's menus.json and shows "not updated yet" because its date
  // won't match today.
  console.error("All attempts failed. Menu was not updated.");
  process.exit(1);
}

main();
