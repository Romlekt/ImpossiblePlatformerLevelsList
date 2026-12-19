# Welcome to the Geometry Dash Shitty List template!

# FAQ

---

### Website FAQ

Can I use the Shitty List template?

- Sure. Credits to the shitty list are embedded onto this template so keep that in.

The website isn't loading! What can I do?

- Since no webhost is perfect, downtime is expected. You can either wait till the
  website is back online or you can do some behind the scene stuff and run it
  locally.

---

### Usage FAQ

How do I add levels to the list?

- Use one of the provided template json files and modify the details to fill in the details
  accordingly. If there are any errors, the site will not load, or you will get a pop up
  saying which level isn't loading.

How do I add records to the list?

- Add a record to the level's `records` array with `user`, `link`, and `time`.
  Times use `[hours, minutes, seconds, milliseconds]` and display as `hh:mm:ss.xxx` (for
  example, `00:03:02.387`). Set `"type": "TAS"` for tool-assisted
  records or `"type": "RTA"` for real-time records (the default if omitted). Existing
  names ending in `{TAS}`, `[TAS]`, or `(TAS)` are also supported; the suffix is displayed
  as the category, not as part of the username. `WR` marks the fastest record in each
  category; tied fastest times are also marked. Use `"wr": true` to mark an explicit
  world record if needed. For mobile records, add `"mobile": true`. The Records section
  lets visitors switch between TAS and RTA; it opens the category with records when only
  one category has entries.
- To mark a level as not accepting RTA records (for example, a verified benchmark), add
  `"acceptingRTARecords": false` to the level. The level will show **Not Accepting RTA
  Records**, including while viewing TAS records. RTA records are accepted by default if
  the field is omitted or set to `true`. The setting does not hide or remove any existing
  records and does not affect TAS records or leaderboard scoring.
- The leaderboard has separate RTA and TAS rankings and shows both point totals for each
  player. Its player details are grouped by category. The fastest time in each category
  earns full points; slower times are scored relative to that category's fastest time.

What are some common reasons for the website not loading?

- The most common cause is missing commas and inverted commas, or extra commas at the end of
  the last lines within list entries. A good way to find the error-causing lines can be found
  by using `Inspect Element` and going to the `Console` tab.

Run locally with `python -m http.server 8000`, then open `http://localhost:8000`.
Run the record and leaderboard tests with `node --test tests/records.test.js`.

---

## More Coming Soon!

## Repo Maintainers:

- Prometheus
- Emonadeo
