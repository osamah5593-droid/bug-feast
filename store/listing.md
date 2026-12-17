# Google Play listing – Bug Feast

Files in this folder: `icon-512.png` (app icon), `feature-graphic.png` (1024×500),
`screenshots/` (6 phone screenshots, 1080×1920).

Privacy policy URL: https://osamah5593-droid.github.io/bug-feast/privacy.html

## English (default)

**App name** (30 max): Bug Feast

**Short description** (80 max):
Send hungry bugs to eat pixel pictures. 100 colour puzzles, play offline.

**Full description**:
Feed the bugs and clear the picture!

Every level is a pixel picture: a donut, a fox, a castle, a rocket and many more. Tap a box of coloured bugs and they march out of the anthill to eat every pixel of their colour they can reach. But you only have 3 slots, and a colour hidden in the middle can't be reached until the outside is eaten. Choose your order well or the bugs get stuck!

• 100 hand-made pixel puzzles across 5 worlds: forest, desert, candy town, deep sea and space
• Every level is solvable, and later levels have fewer winning orders – real brain teasers
• Earn stars, coins and keys; open treasure chests
• Power-ups: magnet, shield and double coins
• Collect bug heroes and picture frames in the shop
• Daily gifts
• Plays offline, no account needed
• Optional: watch a short video for a bonus, or remove ads with one purchase
• English and Arabic

**Category**: Game → Puzzle
**Tags**: puzzle, logic, pixel art, casual

## العربية (ar)

**اسم التطبيق**: وليمة الخنافس

**الوصف القصير**:
أطلق الخنافس الجائعة تاكل صور البكسل. 100 لغز ألوان، وتلعبها بدون إنترنت.

**الوصف الكامل**:
أطعم الخنافس ونظّف الصورة!

كل مرحلة صورة بكسل: دونات، ثعلب، قلعة، صاروخ، وغيرها كثير. اضغط على صندوق خنافس ملوّنة، وتطلع من بيت النمل تاكل كل بكسل من لونها توصل له. بس عندك 3 خانات بس، واللون اللي في النص ما توصل له الخنافس لين تاكل اللي حوله. رتّب صح وإلا تعلق الخنافس!

• 100 لغز بكسل في 5 عوالم: الغابة، الصحراء، مدينة الحلوى، أعماق البحر، والفضاء
• كل مرحلة لها حل، والمراحل المتقدمة طرق الفوز فيها أقل – تحدي حقيقي للعقل
• اجمع النجوم والعملات والمفاتيح وافتح صناديق الكنز
• مساعدات: المغناطيس، الدرع، ومضاعفة العملات
• اجمع أبطال الخنافس وإطارات الصور من المتجر
• هدية يومية
• تشتغل بدون إنترنت وبدون حساب
• اختياري: شاهد فيديو قصير لجائزة، أو أزل الإعلانات بشراء واحد
• إنجليزي وعربي

## Play Console answers (App content)

- **Privacy policy**: the URL above.
- **Ads**: Yes, the app contains ads (AdMob).
- **App access**: All functionality is available without special access.
- **Content rating** (IARC questionnaire): category "Game"; no violence, no fear, no sexual content, no language, no drugs, no gambling, no user interaction or chat, no sharing of location. Answer **Yes** to "the app contains ads" and **Yes** to "digital purchases". Expected rating: Everyone / PEGI 3 with "In-app purchases".
- **Target audience**: 13–15, 16–17 and 18+ only (do NOT include under-13: ads would then need Google's Families rules and certified ad networks only).
- **Data safety** (from the AdMob SDK; the game itself sends nothing):
  - Data collected: **Yes**. Data shared: **Yes** (with Google, for advertising).
  - Device or other IDs → collected and shared; purposes: Advertising or marketing, Analytics, Fraud prevention/security.
  - Location → Approximate location (from IP) → collected and shared; purposes: Advertising, Analytics, Fraud prevention.
  - App activity → App interactions (ad interactions) → collected and shared; purposes: Advertising, Analytics.
  - App info and performance → Crash logs and Diagnostics → collected; purposes: Analytics, Fraud prevention.
  - Purchase history → collected (Google Play billing); purpose: App functionality.
  - Is data encrypted in transit? **Yes**. Can users request deletion? Choose **No** (we store no data ourselves; ad data is handled by Google, and the advertising ID can be reset in phone settings).
  - Collection required? Device IDs etc. are **required** for ads (users can limit personalisation via the consent form / Privacy options).
- **Advertising ID** declaration: **Yes**, the app uses the advertising ID, purpose: Advertising or marketing (and Analytics).
- **Government app**: No. **Financial features**: None. **Health**: No.
- **Price**: Free, with in-app purchases.

## In-app products (Monetize → Products → In-app products)

Create these **after** the build with billing is uploaded to a testing track. IDs must match exactly.

| Product ID | Name | Price (USD base) | Type in game |
|---|---|---|---|
| `remove_ads` | Remove ads | 2.99 | one-time, kept forever |
| `coins_500` | 500 coins | 0.99 | consumable |
| `coins_3000` | 3000 coins | 3.99 | consumable |
| `powerups_pack` | Power-up pack (5 of each) | 1.99 | consumable |

Let Play convert the USD price to other countries (it shows local prices in the game automatically).

## Ads placement (Android app only)

- Rewarded: "Add an extra slot" when stuck (free for Remove-ads buyers), "+coins" doubling after a win, one free power-up a day in the shop.
- Interstitial: after a win, from level 10, every 3 wins, at most once every 90 seconds; never for Remove-ads buyers.
- Interstitial on "Try again" / "Restart level": from level 3, at most once a minute; never for Remove-ads buyers.
- AdMob IDs: put the app ID in `android/app/src/main/res/values/strings.xml` (`admob_app_id`) and the two ad unit IDs in `index.html` (`const ADS`), then set `test:false`.
