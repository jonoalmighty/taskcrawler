# TaskCrawler: Android app + home-screen widget

This folder wraps the web app in `..\quest-log` into a real Android app,
so it can have a home-screen widget (next 3 quests + the weekly boss).

You never edit the web files here: they are copied in from `..\quest-log`.

## Opening it in Android Studio
Open the **`android`** folder inside this one
(`quest-log-android\android`), NOT this outer folder.
The window title should say **android**.

## Everyday workflow
1. Change things in `..\quest-log` as usual (and drag it to Netlify for the web version).
2. In Android Studio pick **app** + your phone at the top and press the green **Run** button.
   Every build first copies the latest `..\quest-log` files in automatically
   (the `copyWebAssets` step in `android/app/build.gradle`), then reinstalls the app.
   Your hero and quests stay.

(`update-android.bat` still works if you ever want to copy the files without building.)

## Where the widget code lives
| File | What it does |
|---|---|
| `android/app/src/main/java/com/questlog/app/QuestWidgetProvider.java` | Draws the widget, works out due times and threat colors |
| `android/app/src/main/java/com/questlog/app/QuestWidgetPlugin.java` | Receives the quest data from app.js |
| `android/app/src/main/res/layout/quest_widget.xml` | The widget's layout (colors, sizes, sample preview text) |
| `android/app/src/main/res/xml/quest_widget_info.xml` | Widget size and refresh rate |
| `android/app/src/main/res/drawable/widget_bg.xml` | Widget background card |
| `android/app/src/main/res/drawable/widget_hp.xml` | Boss HP bar colors |

On the web side, `pushWidget()` and `widgetData()` in `..\quest-log\app.js`
send the data. In a normal browser they do nothing.

## App icon
Made from `..\quest-log\icon-512.png`. If you change that picture, ask Claude
to regenerate the Android icons (or use Android Studio: right-click `res` →
New → Image Asset).
