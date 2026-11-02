# Macro Boiler

A website that ranks Purdue's dining halls each day by how well their food fits your health goal and dietary restrictions.

## The Problem

Being health conscious while eating at the dining halls is hard. Tracking macros through the dining menu is tedious, and dietary restrictions make it even harder to figure out where to eat. I wanted one place that tells me, for each meal, which dining hall has the best options for my goals.

## How It Works (MVP)

The project has two parts that never talk to each other directly. They share one data file.

**1. Daily data pipeline (GitHub Actions)**
- Runs automatically every night at 1:00 AM ET
- Fetches today's menu and nutrition info for every Purdue dining hall
- Keeps only the fields the site needs, records each item's dietary info (vegetarian, vegan, gluten-free, allergens), and calculates each item's score for every preset health goal
- Saves everything, plus the date, to `menus.json` and deploys it with the website
- If the dining API call fails, it retries up to 3 times, 30 minutes apart. If it still fails, the job is marked failed and I get an email.

**2. Website (GitHub Pages)**
- Loads `menus.json` and checks that the data is from today. If not, it shows only *"Dining menu not updated yet for today."*
- The user picks a meal (breakfast, lunch, late lunch, dinner), a health goal from a few preset options, and any dietary restrictions
- Items that don't match the restrictions are removed, and dining halls are ranked by the average score of their top 5 remaining items for the chosen goal
- Displays the ranked list of dining halls for that meal

![System Diagram](System_Diagram.png)

The planning documents for this project are in the root of the repo:
- [Eisenhower Matrix](Eisenhower_Matrix.pdf)
- [System Diagram](System_Diagram.png) ([draw.io source](System_Diagram.drawio))

## Tech Stack

- **Language:** JavaScript (Node.js for the data pipeline; HTML/CSS/JavaScript for the website)
- **Libraries:** none. Uses Node's built-in `fetch` and JSON support.
- **External tools:** GitHub Actions (daily scheduling), GitHub Pages (hosting)
- **Data storage:** `menus.json`, regenerated daily (no database)
- **Data source:** Purdue Dining menu data, fetched once a day by the pipeline

## Setup

*Coming soon: setup instructions will be added as the project is built.*

## Usage

*Coming soon: examples of the site in use will be added once the MVP works.*

## Roadmap

MVP:
- [ ] Fetch every dining hall's menu and nutrition data once a day (with retries)
- [ ] Choose a health goal from preset options
- [ ] Filter menu items by dietary restrictions
- [ ] Score and rank dining halls for the chosen goal
- [ ] Switch between meals

Future plans (V2.0+):
- [ ] Save preferences without needing a login
- [ ] "Build Your Plate": suggest a balanced meal at each dining hall
- [ ] Highlight foods that are a substantial source of micronutrients
- [ ] Save favorite foods and get notified when one is being served

## Author

Devednya Deshmukh, [GitHub](https://github.com/devdeshmukh67-alt)
