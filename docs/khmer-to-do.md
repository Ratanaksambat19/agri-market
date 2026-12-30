# Khmer for the staff app

The texts are in `apps/staff/src/locales/km/<file>.json`. Keep every `{{…}}` as it is.

## Still in English

| File | Key | English | Khmer |
|---|---|---|---|
| `account` | `signOutTitle` | Sign out? | |
| `account` | `signOutText` | You need your username and password to come back. | |
| `account` | `stay` | Stay here | |
| `closing` | `times` | New time | |
| `closing` | `noOther` | There is no other time left today. | |
| `closing` | `saved` | The sale now closes at {{time}} | |
| `closing` | `justClosed` | This sale has just closed | |
| `closing` | `passed` | This time has passed. Choose a later one. | |
| `draftCheck` | `askTitle` | Open this sale now? | |
| `draftCheck` | `askText` | It will be posted to Telegram, and buyers can order at once. After that, it cannot be deleted. | |
| `draftCheck` | `confirm` | Yes, open the sale | |
| `draftCheck` | `cancel` | Not yet | |
| `draftCheck` | `opened` | The sale is open | |
| `draftCheck` | `notToday` | You can open this sale on {{day}}. | |
| `draftCheck` | `dayPassed` | The selling day has passed. | |
| `draftCheck` | `timePassed` | The closing time has passed. | |
| `draftCheck` | `itemsProblem` | One of the items is hidden, so this sale cannot be opened. | |
| `draftCheck` | `detailsProblem` | Something in the sale details is missing or not right. | |
| `draftCheck` | `toItems` | Change the items | |
| `draftCheck` | `toDetails` | Change the sale details | |
| `draftCheck` | `changed` | Someone changed this sale. Check it again. | |
| `draftCheck` | `alreadyOpen` | This sale is already open. | |
| `draftCheck` | `deleted` | This draft was deleted. | |
| `draftDetails` | `saved` | Draft saved | |
| `draftDetails` | `nameMissing` | Enter a name | |
| `draftDetails` | `nameLong` | This name is too long. Use at most {{most}} letters. | |
| `draftDetails` | `provinceMissing` | Choose a province | |
| `draftDetails` | `dayMissing` | Choose a day | |
| `draftDetails` | `dayPassed` | This day has passed. Choose another day. | |
| `draftDetails` | `timePassed` | This time has passed. Choose a later time or another day. | |
| `draftDetails` | `changed` | Someone else changed this draft. This is the new version. Check it again. | |
| `draftDetails` | `itemsInvalid` | One of the items can no longer be sold. | |
| `draftDetails` | `chooseItems` | Choose items again | |
| `draftDetails` | `looking` | We did not get an answer. Checking if your draft was saved. | |
| `draftDetails` | `unsure` | We did not get an answer, so your draft may already be saved. Check your connection and try again. | |
| `draftDetails` | `wasSaved` | Your draft is already saved: {{number}}. | |
| `draftDetails` | `notSaved` | We did not get an answer, and your draft is not in the list. You can save it again. | |
| `draftDetails` | `alreadyOpen` | This sale is already open. | |
| `draftDetails` | `deleted` | This draft was deleted. | |
| `draftItems` | `priceOf` | {{name}} price per kg | |
| `draftItems` | `usualPrice` | Usually {{price}} | |
| `draftItems` | `priceMissing` | Enter a price | |
| `draftItems` | `pricesMissing` | Enter every price | |
| `draftItems` | `help` | Tick the items you want to sell, then enter the quantity and the price for this sale. 1 kg is 1 pack. | The Khmer does not mention the price yet |
| `draftItems` | `empty` | No items yet | |
| `draftItems` | `emptyText` | Add the items you sell. Then you can choose them here. | |
| `draftItems` | `hidden` | Hidden from the list | |
| `draftItems` | `hiddenNotice` | A ticked item is hidden. Untick it, or this sale cannot be opened. | |
| `draftItems` | `changed` | Someone else changed this draft. This is the new version. Check it again. | |
| `draftItems` | `invalid` | One of these items can no longer be sold. Check them again. | |
| `draftItems` | `alreadyOpen` | This sale is already open. | |
| `draftItems` | `deleted` | This draft was deleted. | |
| `draftMenu` | `delete` | Delete this draft | |
| `draftMenu` | `askTitle` | Delete this draft? | |
| `draftMenu` | `askText` | It cannot be brought back. | |
| `draftMenu` | `confirm` | Yes, delete it | |
| `draftMenu` | `cancel` | Keep the draft | |
| `draftMenu` | `deleted` | Draft deleted | |
| `draftMenu` | `lost` | We did not get an answer. Check your connection and try again. | |
| `draftMenu` | `changed` | Someone else changed this draft. Check it before you delete it. | |
| `draftMenu` | `alreadyOpen` | This sale is already open. | |
| `itemList` | `hidden` | Hidden | |
| `itemList` | `empty` | No items yet | |
| `itemList` | `noMatch` | No items match your search | |
| `orders` | `emptyOpen` | No orders yet | |
| `orders` | `emptyOpenText` | New orders show here by themselves. | |
| `parts` | `moreFailed` | The rest of the list could not be loaded. | |
| `saleOpen` | `posting` | Posting on Telegram | |
| `saleOpen` | `postFailed` | The Telegram post did not go out. The system is trying again. | |
| `saleOpen` | `orderedBar` | Kg ordered | |
| `saleOpen` | `closing` | Closing now | |
| `saleOpen` | `noOrders` | No orders yet | |
| `packages/shared/locales/km/common.json` | `photoNotSent` | The photo was not sent. Check your connection. | |
| `packages/shared/locales/km/common.json` | `photoUnreadable` | This file is not a photo that can be used. Choose another one. | |

## Written by Claude, for a native speaker to check

| File | Key | English | Khmer now |
|---|---|---|---|
| `draftCheck` | `warning` | After it opens, this sale cannot be deleted. | ពេលបើកលក់ហើយ មិនអាចលុបការលក់នេះបានទេ។ |
| `itemForm` | `nameKm` | Name in Khmer | ឈ្មោះទំនិញជាភាសាខ្មែរ |
| `itemForm` | `nameEn` | Name in English (optional) | ឈ្មោះជាភាសាអង់គ្លេស (មិនចាំបាច់) |
| `itemForm` | `nameEnExample` | Example: Morning glory | ឧទាហរណ៍៖ Morning glory |
| `itemForm` | `saved` | {{name}} is saved | បានរក្សាទុក {{name}} ហើយ |
| `itemForm` | `savedNoPhoto` | {{name}} is saved, but without the new photo | បានរក្សាទុក {{name}} ហើយ ប៉ុន្តែគ្មានរូបភាពថ្មីទេ |
| `itemForm` | `needName` | Enter the name | សូមបំពេញឈ្មោះទំនិញ |
| `itemForm` | `tooLong` | This name is too long | ឈ្មោះវែងពេក |
| `itemForm` | `needNumber` | Enter a number above 0 | សូមបំពេញលេខធំជាង 0 |
| `itemForm` | `leaveTitle` | Leave without saving? | ចាកចេញដោយមិនរក្សាទុក? |
| `itemForm` | `leaveText` | What you filled in will be lost. | អ្វីដែលអ្នកបានបំពេញនឹងបាត់។ |
| `itemForm` | `leave` | Leave | ចាកចេញ |
| `itemForm` | `stay` | Stay here | នៅទីនេះ |
| `orders` | `emptyClosedText` | Nobody ordered in this sale. | គ្មានអ្នកបញ្ជាទិញក្នុងការលក់នេះទេ។ |
| `parts` | `exportFailed` | The file could not be downloaded. Check your connection and try again. | មិនអាចទាញយកឯកសារបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចព្យាយាមម្ដងទៀត។ |
| `saleClosed` | `totalKg` | Total weight | បរិមាណសរុប |
| `saleClosed` | `noOrdersText` | Nobody ordered in this sale. | គ្មានអ្នកបញ្ជាទិញក្នុងការលក់នេះទេ។ |
| `sales` | `openBar` | Kg ordered | បរិមាណបានបញ្ជាទិញ |
| `sales` | `readyBar` | Orders collected | ការបញ្ជាទិញបានមកយក |
| `sales` | `noOrders` | No orders | គ្មានការបញ្ជាទិញ |
| `sales` | `empty` | No sales yet | មិនទាន់មានការលក់ទេ |
| `sales` | `emptyText` | Press “Create a sale” to start. | ចុច «បង្កើតការលក់» ដើម្បីចាប់ផ្ដើម។ |
| `sales` | `emptyCompleted` | No completed sales yet | មិនទាន់មានការលក់ដែលបានបញ្ចប់ទេ |
| `sorting` | `emptyText` | Nobody ordered in this sale. | គ្មានអ្នកបញ្ជាទិញក្នុងការលក់នេះទេ។ |
