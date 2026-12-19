# AsiecApp

<p align="left">
  <a href="./README.md"><img alt="English" src="https://img.shields.io/badge/English-README.md-555555?style=flat-square" /></a>
  <img alt="Русский" src="https://img.shields.io/badge/Русский-актуально-1B6EF3?style=flat-square" />
</p>

Мобильное Android-приложение для просмотра расписания колледжа и учёта учебных задач в стиле **Material Design 3**.

<p align="left">
  <img alt="Platform" src="https://img.shields.io/badge/Android-APK-3DDC84?style=flat-square&logo=android&logoColor=white" />
  <img alt="Version" src="https://img.shields.io/badge/release-v0.2.2-1B6EF3?style=flat-square" />
  <img alt="Expo" src="https://img.shields.io/badge/Expo-SDK%2058-000020?style=flat-square&logo=expo&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white" />
</p>

## Скачать

1. Перейдите на страницу релиза: **[v0.2.2 на GitHub Releases](https://github.com/uasoro/asiecapp/releases/tag/v0.2.2)**.
2. Скачайте файл **`.apk`**.
3. Откройте его на Android-устройстве и подтвердите установку.

## Возможности

### Расписание
- **Режимы «Сегодня» и «Неделя»** (Пн–Сб) с плавными свайпами и кнопками переключения дат.
- **Офлайн-кэш:** при первом запуске загружает диапазон от −30 до +60 дней, затем обновляет только текущий и будущие дни, сохраняя архив прошедших.
- **Карточки пар:** табличное отображение времени, номер пары, преподаватель, кабинет и корпус, индикатор привязанных заметок.
- **Bottom Sheet по тапу на пару:** отметка *«Важная пара»* (выделяется цветом `errorContainer` и точкой в режиме «Неделя»), просмотр и добавление заметок/долгов.
- **Кнопка «К сегодня»** при переходе на другую дату и ручное обновление по иконке в шапке.

### Задачи
- Создание записей через **`+`**: название, описание, категория (`Долг`, `Д/З`, `План`), дата сдачи и привязка к предмету.
- **Фильтры:** `Все`, `Долги`, `Д/З`, `Важные пары`.
- **3 режима отображения:**
  - **По датам** — заголовки-пилюли со сгруппированными задачами;
  - **Календарь** — сетка месяца с точками на датах задач и важных пар;
  - **Список** — чекбоксы выполнения и изменение порядка стрелками вверх/вниз.

### Настройки
- **Темы:** светлая, тёмная (OLED `#000000`) и системная.
- **5 палитр Material You:** `Океан`, `Шалфей`, `Лаванда`, `Янтарь`, `Графит`.
- **Уведомления:** напоминания о парах на день (один или два раза с выбором времени) и за 5/10/15/20 минут до каждой пары.
- **Данные и бэкап:** принудительное обновление расписания, экспорт и импорт задач, важных пар и настроек в **JSON**.

## Стек

Expo (SDK 58) · React Native · Expo Router · TypeScript · React Native Paper (MD3) · Reanimated · Gesture Handler · AsyncStorage · Cheerio