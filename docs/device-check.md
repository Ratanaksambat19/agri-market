# Check on real phones (QA-3)

A person has to do this. Fill in ✔, or write what is wrong. Use an iPhone with Safari, an Android phone with Chrome, and Telegram on both once the bot is there.

**Before you start:** the camera only works on an `https://` address, so scanning needs a test server. Everything else works on `http://`.

## On every screen

| # | Do this | It should |
|---|---|---|
| 1 | Tap a field | Not zoom in |
| 2 | Tap twice quickly, and pinch | Not zoom |
| 3 | Type in the lowest field | Keep the field and the button above the keyboard |
| 4 | Scroll past the end | Move only the middle, not the header or buttons |
| 5 | Open a sheet and scroll in it | Not move the page behind it |
| 6 | Swipe from the left edge | Go back once |
| 7 | Press the phone's own back button with a sheet open (Android) | Close the sheet, not the page |
| 8 | Look at Khmer letters such as ្រ, ូ, ុ | Show them whole, also in fields |
| 9 | Look at the top and bottom of the screen | Not hide anything behind the clock or the home bar |

## Staff app

| Screen | iPhone, Safari | Android, Chrome |
|---|---|---|
| Sign in | | |
| Sales, both tabs | | |
| New sale, steps 1 to 3 | | |
| Open sale, change closing time | | |
| Closed sale, orders, sorting | | |
| Excel and PDF: the file opens, and the Khmer is right | | |
| Items, new item with a photo from the camera | | |
| Delivery, receive goods | | |
| Scan a code (needs `https://`) | | |
| Pickup list, hand over, finish | | |
| Account, add to home screen | | |

## Buyer app

| Screen | iPhone, Safari | Android, Chrome | iPhone, Telegram | Android, Telegram |
|---|---|---|---|---|
| Sign in | | | | |
| Open sales, one sale, + and − | | | | |
| Basket, phone number, order | | | | |
| My orders, order page | | | | |
| Pickup code: staff phone scans it, screen stays on, turns to Paid | | | | |
| Menu, profile, language | | | | |

## With a screen reader

Do one order with VoiceOver (iPhone), and one handover with TalkBack (Android). Every button must say what it does. Also set the phone's text to its largest size once. The computer already checked both, but only a person can hear whether it makes sense.

| | Name | Date | Problems |
|---|---|---|---|
| Order with VoiceOver | | | |
| Handover with TalkBack | | | |
| Khmer read by a native speaker (`khmer-to-do.md`) | | | |
| Speed on a mid-range Android phone (`performance.md`) | | | |
