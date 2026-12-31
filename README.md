<img src="icons/128.png" width="76" height="76" alt="HourTuck clock">

# HourTuck

**Start your Google Calendar view at the hour you choose.** If you start at 07:00, the first seven hours of the day can stay out of the way. Switch to **All 24 hours** whenever you need to check an early flight or a late meeting.

HourTuck is a Chrome extension by [Optimum DM Corp.](https://opdm.ca/). It adjusts the scrollable time grid in Day and Week views. Your events, reminders and time zones stay unchanged.

## Try it

1. Download the extension ZIP from [Releases](https://github.com/adeltalebi/HourTuck/releases) or download the repository as a ZIP from **Code**. Extract the ZIP into a folder you will keep.
2. In Chrome, open `chrome://extensions`, turn on **Developer mode** and choose **Load unpacked**. Select the folder that contains `manifest.json`.
3. In Google Calendar, switch to **Day** or **Week** and click the HourTuck icon. Choose your hours in 30-minute steps. The default is **07:00–23:00**.
4. Choose **Allow temporary access** to apply the range. If prompted, click the extension icon again in the calendar tab. After a full page reload, click the icon to reapply your hours.

You can open `popup.html` locally to preview the controls without installing the extension. The preview cannot change a calendar.

## Languages

English is the default. Use the language menu in the popup to switch at any time.

| Language | Quick start |
| --- | --- |
| English | Select your start and end times. Choose **All 24 hours** to see the full day. |
| Français | Choisissez les heures de début et de fin. Sélectionnez **Journée de 24 h** pour afficher toute la journée. |
| فارسی | ساعت شروع و پایان را انتخاب کنید. برای دیدن کل روز، **تمام ۲۴ ساعت** را بزنید. |
| العربية | اختر وقت البداية والنهاية. اختر **اليوم كاملًا** لعرض جميع الساعات. |

## Privacy and controls

Installation requests no mandatory permissions. Previewing hours works without tab access. When you opt in, Chrome remembers your choice of two optional permissions.

| Permission | What the code does |
| --- | --- |
| `activeTab` | Checks the current tab’s address locally when you invoke HourTuck. Temporary access to a tab can continue across same-origin navigation. |
| `scripting` | Runs the bundled display code in the top frame only on supported paths at `https://calendar.google.com`. |

**Turn off access** removes the permissions. Reload any other tabs you previously adjusted to restore them. See the [privacy policy](PRIVACY.md) for details on local preferences and page access.

## Development

The repository root is the unpacked extension. There is no build step or package installation. To run the checks with Node.js 20 or newer, use the following commands from the root.

```sh
node check.test.cjs
node integration.test.cjs
```

The first suite covers the manifest, translations, icons and 21,168 combinations of time ranges and layout measurements. The second uses a simulated time grid and Chrome APIs to exercise permissions, localization and scrolling.

**Testing status for 1.1.0:** automated checks pass. Live testing in Google Calendar is still pending. Calendar layout changes may affect grid detection. If the grid is missing, reload the page and try Day or Week view again.

For a manual check, use a test calendar with sample events inside and outside the chosen range. Try 06:30–23:00, change the date, switch to Month and back, then restore all 24 hours. Confirm your original events remain in place.

[Report an issue](https://github.com/adeltalebi/HourTuck/issues) with your Chrome version, view and steps to reproduce. Please leave out personal event details.

## License

[MIT](LICENSE) · Copyright © 2026 [Optimum DM Corp.](https://opdm.ca/)

HourTuck is an independent project and is not affiliated with Google.
