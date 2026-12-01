# Macro Boiler

A website that ranks Purdue's dining courts each day by how well their food fits your health goal and dietary restrictions.

**Live site:** https://devdeshmukh67-alt.github.io/MacroBoiler/

## The Problem

Being health conscious while eating at the dining halls is hard. Tracking macros through the dining menu is tedious, and dietary restrictions make it even harder to figure out where to eat. I wanted one place that tells me, for each meal, which dining court has the best options for my goals.

## How It Works

The project has two parts that never talk to each other directly. They share one data file, `menus.json`.

**1. Daily data pipeline** (`pipeline/fetchMenus.js`, run by GitHub Actions)
- Runs automatically every night at 1:00 AM Indiana time
- Fetches today's menu for the 5 dining courts (Earhart, Ford, Hillenbrand, Wiley, Windsor) from Purdue Dining's API, then looks up nutrition for each item
- Skips items under 50 calories (sauces, drinks, toppings) so they don't win every ranking
- Keeps each item's dietary tags (vegetarian, vegan, allergens) and gives it a score for each goal:
  - **High protein:** grams of protein per 100 calories
  - **Low calorie:** 1000 / calories
  - **Low carb:** percent of calories that don't come from carbs
- Saves everything, plus the date, to `site/menus.json`, which is published with the website (never committed)
- If the API call fails, it retries up to 3 times, 30 minutes apart. If every attempt fails, the run is marked failed and GitHub emails me.

**2. Website** (`site/`, hosted on GitHub Pages)
- Loads `menus.json` and checks that it's from today. If not, it shows only *"Dining menu not updated yet for today."*
- The user picks a meal, a goal, and any dietary restrictions
- Items that don't fit the restrictions are removed, and each dining court is ranked by the **average score of its top 5 items**, so a court with lots of food doesn't beat a court with better food
- Remembers the user's goal and restrictions between visits, with no login

![System Diagram](System_Diagram.png)

Planning documents: [Eisenhower Matrix](Eisenhower_Matrix.pdf) · [System Diagram](System_Diagram.png) ([draw.io source](System_Diagram.drawio))

## Tech Stack

- **Language:** JavaScript (Node.js for the pipeline; plain HTML/CSS/JavaScript for the website)
- **Libraries:** none. The pipeline uses Node's built-in `fetch` and JSON support.
- **External tools:** GitHub Actions (nightly schedule), GitHub Pages (hosting)
- **Data storage:** one JSON file, `site/menus.json`, regenerated daily (no database)
- **Data source:** Purdue Dining menus API (`api.hfs.purdue.edu/menus/v2`)

## Project Structure

```
pipeline/fetchMenus.js          daily data pipeline
site/index.html                 the web page
site/app.js                     filtering, ranking, saved preferences
site/style.css                  styling
.github/workflows/daily-update.yml   runs the pipeline nightly and publishes the site
```

## Setup

You need [Node.js](https://nodejs.org) 18 or newer (check with `node -v`) and Python 3 (already on macOS) to serve the page locally.

```bash
git clone https://github.com/devdeshmukh67-alt/MacroBoiler
cd MacroBoiler

# 1. Fetch today's menus (takes about 30 seconds)
node pipeline/fetchMenus.js

# 2. Serve the website
cd site
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser.

The page has to be served (step 2). Opening `index.html` directly from Finder won't work, because browsers block pages opened as files from loading `menus.json`.

## Usage

Running the pipeline:

```
$ node pipeline/fetchMenus.js
Attempt 1 of 4: fetching menus for 2026-11-30
Saved 401 items to /Users/you/MacroBoiler/site/menus.json
```

Then on the website, pick **Breakfast** and **High protein** with no restrictions (results from Nov 30, 2026):

```
#1 Earhart    score 7.2
   1. Vegetarian Breakfast Patty (9 g protein, 70 cal)
   2. Hard Cooked Eggs (5 g protein, 62 cal)
   3. Scrambled Eggs (11 g protein, 155 cal)
   ...
#2 Ford       score 5.3
#3 Wiley      score 5.1
```

If no item at any court fits your restrictions, the page says *"No options match your restrictions for this meal."*

## Roadmap

MVP:
- [x] Fetch every dining court's menu and nutrition data once a day (with retries)
- [x] Choose a health goal from preset options
- [x] Filter menu items by dietary restrictions
- [x] Score and rank dining courts for the chosen goal
- [x] Switch between meals

Future plans (V2.0+):
- [x] Save preferences without needing a login
- [ ] "Build Your Plate": suggest a balanced meal at each dining court
- [ ] Highlight foods that are a substantial source of micronutrients
- [ ] Save favorite foods and get notified when one is being served

## Demo

Video walkthrough: https://youtu.be/LTogxoegmgg

## Author

Devednya Deshmukh, [GitHub](https://github.com/devdeshmukh67-alt)
