<p align="center">
  <img src="icons/128.png" width="80" height="80" alt="HourTuck clock">
</p>

<h1 align="center">HourTuck</h1>

<p align="center"><strong>Your Calendar. Your Hours. Your Privacy.</strong></p>

<p align="center">Start your Google Calendar view at 7 AM, or whenever your day begins.</p>

<p align="center">
  <a href="https://github.com/adeltalebi/HourTuck/releases/tag/v1.1.0"><strong>Try the pre-release</strong></a> &nbsp;·&nbsp;
  <a href="PRIVACY.md">Privacy</a> &nbsp;·&nbsp;
  <a href="LICENSE">MIT license</a> &nbsp;·&nbsp;
  <a href="https://opdm.ca/">Optimum DM Corp.</a>
</p>

The first shift starts at 7. A supplier calls at 10:30. See both at a glance in Google Calendar’s **Day** or **Week** view in desktop Chrome. Need to check the overnight test? Choose **All 24 hours**. Your events, reminders and time zones stay the same.

- **Free and open source.** No extra account, ads, analytics or tracking.
- **You decide when to start.** No mandatory permissions at install. Preview the controls without tab access.
- **Your settings stay in your browser.** HourTuck sends no calendar data to Optimum DM Corp. or anyone else.
- **Four languages.** English, French, Persian and Arabic.

[![A simulated week moves from midnight to the 07:00 shift handover and back. The 02:00 test reappears.](media/HourTuck-Demo.gif)](media/HourTuck-Demo.mp4)

[20-second video](media/HourTuck-Demo.mp4) · [Still image](media/HourTuck-Poster.png) · [Text version](media/README.md) · Fictional schedule

If HourTuck helps you see your day more clearly, **★ Star** this repository so you can find it again.

## Try it in Chrome

1. Open [HourTuck 1.1.0 on GitHub](https://github.com/adeltalebi/HourTuck/releases/tag/v1.1.0). Download **HourTuck-1.1.0.zip** under **Assets** and extract it to a folder you will keep.
2. In Chrome, open `chrome://extensions`, turn on **Developer mode** and choose **Load unpacked**. Select the folder containing `manifest.json`.
3. Open Google Calendar in **Day** or **Week** view. Click the HourTuck icon. Select **Custom hours** and choose one range within a day in half-hour steps. The default is **07:00–23:00**.
4. On first use, choose **Allow temporary access** to apply your hours. Click the icon again if prompted. After a full page reload, click it again to reapply your saved choice.

**Working overnight?** A range cannot cross midnight. Use **All 24 hours** to check both dates. Hiding hours on your screen does not block bookings or change the times others can invite you.

You can open `popup.html` locally to preview the controls without installing the extension. This preview cannot change a calendar.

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

While active in the tab, HourTuck watches for changes to the time grid, even after you close the popup. It does not extract event titles, descriptions, guest lists or meeting links. **Turn off access** removes the permissions. Reload any other tabs you previously adjusted to restore them. See the [privacy policy](PRIVACY.md) for details on local preferences and page access.

## Development

The repository root can be loaded as an unpacked extension. The release ZIP omits the demo media and tests. There is no build step or package installation. To run the checks with Node.js 20 or newer, use the following commands from the root.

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
