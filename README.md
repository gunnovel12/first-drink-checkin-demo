# First Drink · Event check-in (portfolio demo)

A real-time check-in web app I built for **First Drink**, a university freshmen event with 120+ participants.
Staff on several phones tick people in and out, and every device sees the change instantly, so no one leaves
the event unaccounted for and people who need extra care are easy to spot.

**This repository is a portfolio demo.** Everyone in it is fictional, and the database is simulated in the
browser. The real site used Firebase and was locked and wiped automatically the night after the event.

## Try it

Open the live demo, press **Sign in (demo account)**, tick a few boxes, and open the page in a second tab to
watch the changes sync. Use the **ไทย / EN** switch in the top right for Thai or English. **Reset demo** puts
everything back.

## What it does

- Live list shared by all staff devices: arrived / on the way home / home
- Search and filters by drink level, allergy or watch list, where they stay, gender and status
- A colour-coded ID per person, e.g. `AR1M-007` (allergy · drink level · stay zone · gender · number)
- Dorm names sorted into zones around the campus from a map boundary, with staff overrides
- Live counters, pie charts and a user manual in Thai and English
- One-click export to a formatted Google Sheet as an offline backup (a CSV download in this demo)
- Import from the Google Forms .xlsx, read in the browser

## Privacy and security in the real app

- Google Sign-In; only emails approved by the admin can read anything
- Firestore security rules check roles, allowed fields and data types on the server
- All personal data is locked and deleted automatically after the event
- The Sheets export asks only for the narrow `drive.file` permission

## Built with

JavaScript (ES modules, no framework) · HTML / CSS · Firebase Auth · Cloud Firestore · Google Sheets API · Netlify · GitHub

## Files

| File | What it is |
|---|---|
| `index.html`, `style.css` | Page and styles |
| `app.js` | The app: list, filters, ticks, charts, staff, import |
| `zones.js` | Stay zones and the ID code |
| `sheets-export.js` | Google Sheet export (CSV in the demo) |
| `xlsx.js` | Reads the Google Forms .xlsx |
| `i18n.js` | Thai / English switch (demo only) |
| `fake/` | Stand-ins for Firebase and the made-up people (demo only) |
