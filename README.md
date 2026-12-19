# AsiecApp

<p align="left">
  <img alt="English" src="https://img.shields.io/badge/English-current-1B6EF3?style=flat-square" />
  <a href="./READMEru.md"><img alt="Русский" src="https://img.shields.io/badge/Русский-READMEru.md-555555?style=flat-square" /></a>
</p>

An Android app for viewing college class schedules and tracking coursework tasks, designed with **Material Design 3**.

<p align="left">
  <img alt="Platform" src="https://img.shields.io/badge/Android-APK-3DDC84?style=flat-square&logo=android&logoColor=white" />
  <img alt="Version" src="https://img.shields.io/badge/release-v0.2.2-1B6EF3?style=flat-square" />
  <img alt="Expo" src="https://img.shields.io/badge/Expo-SDK%2058-000020?style=flat-square&logo=expo&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white" />
</p>

## Download

1. Go to the release page: **[v0.2.2 on GitHub Releases](https://github.com/uasoro/asiecapp/releases/tag/v0.2.2)**.
2. Download the **`.apk`** file.
3. Open it on your Android device and confirm installation.

## Features

### Schedule
- **Today & Week views** (Mon–Sat) with smooth swipe gestures and date navigation arrows.
- **Rolling offline cache:** fetches −30 to +60 days on first launch, then refreshes only today and upcoming days while keeping past days archived locally.
- **Clean class cards:** tabular start/end times, pair number, teacher name, room & building badge, and linked-notes indicator.
- **Interactive Bottom Sheet:** tap any class to mark it as *Important* (highlighted with `errorContainer` and a dot in Week view), review attached notes, or add a new task/debt.
- **"Back to Today" FAB** when browsing other dates, plus a manual refresh button in the header.

### Tasks
- Create items via **`+`**: title, optional description, category (`Debt`, `Homework`, `Plan`), optional due date, and optional subject link.
- **Filters:** `All`, `Debts`, `Homework`, `Important classes`.
- **3 view modes:**
  - **By date** — pill headers grouping tasks chronologically;
  - **Calendar** — monthly grid with dot markers for tasks and important classes;
  - **List** — completion checkboxes and up/down reordering.

### Settings
- **Themes:** Light, Dark (OLED `#000000`), and System.
- **5 Material You color presets:** `Ocean`, `Sage`, `Lavender`, `Amber`, `Graphite`.
- **Notifications:** daily schedule reminders (once or twice a day with custom times) and pre-class alerts (5/10/15/20 min before).
- **Data & Backup:** force schedule refresh, plus **JSON** export and import for tasks, important classes, and settings.

## Tech Stack

Expo (SDK 58) · React Native · Expo Router · TypeScript · React Native Paper (MD3) · Reanimated · Gesture Handler · AsyncStorage · Cheerio