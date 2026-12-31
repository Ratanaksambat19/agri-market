# Khmer for both apps

Nothing is left in English. The texts below are a **draft by Claude**. A native speaker still has to read them.

To change one, open `apps/<staff or buyer>/src/locales/km/<file>.json` and change the text. Keep every `{{…}}` and `**` as it is. `pnpm test` says if one is missing.

## Staff app

| File | Key | English | Khmer draft |
|---|---|---|---|
| `account` | `install` | Add to home screen | ដាក់លើអេក្រង់ដើម |
| `account` | `installSafari` | Open this page in **Safari**. | បើកទំព័រនេះក្នុង **Safari**។ |
| `account` | `installShare` | Tap **Share**. If you do not see it, tap **•••** first. | ចុច **Share**។ បើមិនឃើញ សូមចុច **•••** ជាមុន។ |
| `account` | `installAddApple` | Tap **Add to Home Screen**, then **Add**. | ចុច **Add to Home Screen** រួចចុច **Add**។ |
| `account` | `installSignIn` | Open the new app, and sign in once more. | បើកកម្មវិធីថ្មី រួចចូលប្រើម្ដងទៀត។ |
| `account` | `installChrome` | Open this page in **Chrome**. | បើកទំព័រនេះក្នុង **Chrome**។ |
| `account` | `installMenu` | Tap **⋮** at the top right. | ចុច **⋮** នៅខាងលើផ្នែកស្ដាំ។ |
| `account` | `installAdd` | Tap **Add to Home screen**, then **Install**. | ចុច **Add to Home screen** រួចចុច **Install**។ |
| `account` | `signOutTitle` | Sign out? | ចាកចេញមែនទេ? |
| `account` | `signOutText` | You need your username and password to come back. | អ្នកត្រូវការឈ្មោះអ្នកប្រើ និងពាក្យសម្ងាត់ ដើម្បីចូលវិញ។ |
| `account` | `stay` | Stay here | មិនចាកចេញទេ |
| `arrive` | `messaged_one` | Arrived. {{count}} buyer was messaged | ទំនិញមកដល់ហើយ។ បានផ្ញើសារទៅអ្នកទិញ {{count}} នាក់ |
| `arrive` | `messaged_other` | Arrived. {{count}} buyers were messaged | ទំនិញមកដល់ហើយ។ បានផ្ញើសារទៅអ្នកទិញ {{count}} នាក់ |
| `arrive` | `alreadyBy` | Already marked Arrived by {{name}} | {{name}} បានចុច «ទំនិញមកដល់» រួចហើយ |
| `arrive` | `savedBefore_one` | {{count}} pack was saved before. Your new count was not saved. | បានកត់ត្រា {{count}} កញ្ចប់ពីមុន។ ចំនួនថ្មីរបស់អ្នកមិនបានរក្សាទុកទេ។ |
| `arrive` | `savedBefore_other` | {{count}} packs were saved before. Your new count was not saved. | បានកត់ត្រា {{count}} កញ្ចប់ពីមុន។ ចំនួនថ្មីរបស់អ្នកមិនបានរក្សាទុកទេ។ |
| `arrive` | `notSaved` | Not saved yet | មិនទាន់បានរក្សាទុក |
| `arrive` | `notSavedText` | We got no answer. Check your connection and try again. No buyer gets the message twice. | យើងមិនទទួលបានចម្លើយទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចព្យាយាមម្ដងទៀត។ អ្នកទិញនឹងមិនទទួលសារពីរដងទេ។ |
| `arrive` | `failed` | The goods could not be marked Arrived. Check your count and try again. | មិនអាចកត់ត្រាថាទំនិញមកដល់បានទេ។ សូមពិនិត្យចំនួន រួចព្យាយាមម្ដងទៀត។ |
| `arrive` | `nothing` | If no packs have come, do not press Arrived. The buyers would get a message that their goods are here. | បើមិនទាន់មានកញ្ចប់មកដល់ សូមកុំចុច «ទំនិញមកដល់»។ អ្នកទិញនឹងទទួលសារថា ទំនិញមកដល់ហើយ។ |
| `closing` | `times` | New time | ម៉ោងថ្មី |
| `closing` | `noOther` | There is no other time left today. | ថ្ងៃនេះគ្មានម៉ោងផ្សេងទៀតទេ។ |
| `closing` | `saved` | The sale now closes at {{time}} | ការលក់នឹងបិទនៅម៉ោង {{time}} |
| `closing` | `justClosed` | This sale has just closed | ការលក់នេះទើបតែបិទ |
| `closing` | `passed` | This time has passed. Choose a later one. | ម៉ោងនេះហួសហើយ។ សូមជ្រើសម៉ោងក្រោយ។ |
| `deliveries` | `otherPoints` | Other drop-off points | ចំណុចទទួលទំនិញផ្សេងទៀត |
| `deliveries` | `details` | {{number}}, pickup {{day}} | {{number}}, មកទទួល {{day}} |
| `deliveries` | `collectedBar` | Orders collected | ការបញ្ជាទិញដែលបានមកទទួល |
| `draftCheck` | `warning` | After it opens, this sale cannot be deleted. | ពេលបើកលក់ហើយ មិនអាចលុបការលក់នេះបានទេ។ |
| `draftCheck` | `askTitle` | Open this sale now? | បើកលក់ឥឡូវនេះមែនទេ? |
| `draftCheck` | `askText` | It will be posted to Telegram, and buyers can order at once. After that, it cannot be deleted. | ការលក់នឹងផុសលើ Telegram ហើយអ្នកទិញអាចបញ្ជាទិញបានភ្លាម។ បន្ទាប់មក មិនអាចលុបបានទេ។ |
| `draftCheck` | `confirm` | Yes, open the sale | បាទ/ចាស បើកលក់ |
| `draftCheck` | `cancel` | Not yet | មិនទាន់ទេ |
| `draftCheck` | `opened` | The sale is open | ការលក់បានបើកហើយ |
| `draftCheck` | `notToday` | You can open this sale on {{day}}. | អ្នកអាចបើកការលក់នេះនៅ{{day}}។ |
| `draftCheck` | `dayPassed` | The selling day has passed. | ថ្ងៃលក់ហួសហើយ។ |
| `draftCheck` | `timePassed` | The closing time has passed. | ម៉ោងបិទហួសហើយ។ |
| `draftCheck` | `itemsProblem` | One of the items is hidden, so this sale cannot be opened. | ទំនិញមួយត្រូវបានលាក់ ដូច្នេះមិនអាចបើកការលក់នេះបានទេ។ |
| `draftCheck` | `detailsProblem` | Something in the sale details is missing or not right. | ព័ត៌មានការលក់មិនគ្រប់ ឬមិនត្រឹមត្រូវ។ |
| `draftCheck` | `toItems` | Change the items | កែទំនិញ |
| `draftCheck` | `toDetails` | Change the sale details | កែព័ត៌មានការលក់ |
| `draftCheck` | `changed` | Someone changed this sale. Check it again. | មានគេបានកែការលក់នេះ។ សូមពិនិត្យម្ដងទៀត។ |
| `draftCheck` | `alreadyOpen` | This sale is already open. | ការលក់នេះបានបើករួចហើយ។ |
| `draftCheck` | `deleted` | This draft was deleted. | សេចក្ដីព្រាងនេះត្រូវបានលុបហើយ។ |
| `draftDetails` | `saved` | Draft saved | បានរក្សាទុកសេចក្ដីព្រាង |
| `draftDetails` | `nameMissing` | Enter a name | សូមបញ្ចូលឈ្មោះ |
| `draftDetails` | `nameLong` | This name is too long. Use at most {{most}} letters. | ឈ្មោះនេះវែងពេក។ អាចមានយ៉ាងច្រើន {{most}} តួអក្សរ។ |
| `draftDetails` | `provinceMissing` | Choose a province | សូមជ្រើសខេត្ត |
| `draftDetails` | `dayMissing` | Choose a day | សូមជ្រើសថ្ងៃ |
| `draftDetails` | `dayPassed` | This day has passed. Choose another day. | ថ្ងៃនេះហួសហើយ។ សូមជ្រើសថ្ងៃផ្សេង។ |
| `draftDetails` | `timePassed` | This time has passed. Choose a later time or another day. | ម៉ោងនេះហួសហើយ។ សូមជ្រើសម៉ោងក្រោយ ឬថ្ងៃផ្សេង។ |
| `draftDetails` | `changed` | Someone else changed this draft. This is the new version. Check it again. | មានគេបានកែសេចក្ដីព្រាងនេះ។ នេះជាព័ត៌មានថ្មី។ សូមពិនិត្យម្ដងទៀត។ |
| `draftDetails` | `itemsInvalid` | One of the items can no longer be sold. | ទំនិញមួយមិនអាចលក់បានទៀតទេ។ |
| `draftDetails` | `chooseItems` | Choose items again | ជ្រើសទំនិញម្ដងទៀត |
| `draftDetails` | `looking` | We did not get an answer. Checking if your draft was saved. | យើងមិនទទួលបានចម្លើយទេ។ កំពុងពិនិត្យថា សេចក្ដីព្រាងបានរក្សាទុកឬនៅ។ |
| `draftDetails` | `unsure` | We did not get an answer, so your draft may already be saved. Check your connection and try again. | យើងមិនទទួលបានចម្លើយទេ ដូច្នេះសេចក្ដីព្រាងអាចរក្សាទុករួចហើយ។ សូមពិនិត្យអ៊ីនធឺណិត រួចព្យាយាមម្ដងទៀត។ |
| `draftDetails` | `wasSaved` | Your draft is already saved: {{number}}. | សេចក្ដីព្រាងបានរក្សាទុករួចហើយ៖ {{number}}។ |
| `draftDetails` | `notSaved` | We did not get an answer, and your draft is not in the list. You can save it again. | យើងមិនទទួលបានចម្លើយទេ ហើយសេចក្ដីព្រាងមិនមានក្នុងបញ្ជីទេ។ អ្នកអាចរក្សាទុកម្ដងទៀត។ |
| `draftDetails` | `alreadyOpen` | This sale is already open. | ការលក់នេះបានបើករួចហើយ។ |
| `draftDetails` | `deleted` | This draft was deleted. | សេចក្ដីព្រាងនេះត្រូវបានលុបហើយ។ |
| `draftItems` | `priceOf` | {{name}} price per kg | តម្លៃ{{name}} ក្នុង 1 គីឡូ |
| `draftItems` | `usualPrice` | Usually {{price}} | ធម្មតា {{price}} |
| `draftItems` | `priceMissing` | Enter a price | សូមបញ្ចូលតម្លៃ |
| `draftItems` | `pricesMissing` | Enter every price | សូមបញ្ចូលតម្លៃទាំងអស់ |
| `draftItems` | `empty` | No items yet | មិនទាន់មានទំនិញ |
| `draftItems` | `emptyText` | Add the items you sell. Then you can choose them here. | សូមបន្ថែមទំនិញដែលអ្នកលក់ រួចអ្នកអាចជ្រើសនៅទីនេះ។ |
| `draftItems` | `hidden` | Hidden from the list | បានលាក់ពីបញ្ជី |
| `draftItems` | `hiddenNotice` | A ticked item is hidden. Untick it, or this sale cannot be opened. | ទំនិញដែលបានធីកមួយត្រូវបានលាក់។ សូមដោះធីកចេញ បើមិនដូច្នេះទេ មិនអាចបើកការលក់នេះបានទេ។ |
| `draftItems` | `changed` | Someone else changed this draft. This is the new version. Check it again. | មានគេបានកែសេចក្ដីព្រាងនេះ។ នេះជាព័ត៌មានថ្មី។ សូមពិនិត្យម្ដងទៀត។ |
| `draftItems` | `invalid` | One of these items can no longer be sold. Check them again. | ទំនិញមួយក្នុងចំណោមនេះ មិនអាចលក់បានទៀតទេ។ សូមពិនិត្យម្ដងទៀត។ |
| `draftItems` | `alreadyOpen` | This sale is already open. | ការលក់នេះបានបើករួចហើយ។ |
| `draftItems` | `deleted` | This draft was deleted. | សេចក្ដីព្រាងនេះត្រូវបានលុបហើយ។ |
| `draftItems` | `help` | Tick the items you want to sell, then enter the quantity and the price for this sale. 1 kg is 1 pack. | ធីកទំនិញដែលត្រូវលក់ រួចបំពេញបរិមាណ និងតម្លៃសម្រាប់ការលក់នេះ។ 1 គីឡូ ស្មើ 1 កញ្ចប់។ |
| `draftMenu` | `delete` | Delete this draft | លុបសេចក្ដីព្រាងនេះ |
| `draftMenu` | `askTitle` | Delete this draft? | លុបសេចក្ដីព្រាងនេះមែនទេ? |
| `draftMenu` | `askText` | It cannot be brought back. | លុបហើយ មិនអាចយកមកវិញបានទេ។ |
| `draftMenu` | `confirm` | Yes, delete it | បាទ/ចាស លុប |
| `draftMenu` | `cancel` | Keep the draft | ទុកសេចក្ដីព្រាង |
| `draftMenu` | `deleted` | Draft deleted | បានលុបសេចក្ដីព្រាង |
| `draftMenu` | `lost` | We did not get an answer. Check your connection and try again. | យើងមិនទទួលបានចម្លើយទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចព្យាយាមម្ដងទៀត។ |
| `draftMenu` | `changed` | Someone else changed this draft. Check it before you delete it. | មានគេបានកែសេចក្ដីព្រាងនេះ។ សូមពិនិត្យមុនពេលលុប។ |
| `draftMenu` | `alreadyOpen` | This sale is already open. | ការលក់នេះបានបើករួចហើយ។ |
| `finish` | `callName` | Call the buyer, {{order}} {{name}} | ទូរស័ព្ទទៅអ្នកទិញ {{order}} {{name}} |
| `finish` | `loadTitle` | The numbers did not load | មិនអាចបង្ហាញចំនួនបានទេ |
| `finish` | `loadText` | Check your connection and try again. | សូមពិនិត្យអ៊ីនធឺណិត រួចព្យាយាមម្ដងទៀត។ |
| `finish` | `askTitle` | Finish pickup? | បញ្ចប់ការប្រគល់មែនទេ? |
| `finish` | `askLeft_one` | {{count}} order is left. It will be saved as “Not collected”. | នៅសល់ {{count}} ការបញ្ជាទិញ។ វានឹងកត់ត្រាថា «មិនបានមកទទួល»។ |
| `finish` | `askLeft_other` | {{count}} orders are left. They will be saved as “Not collected”. | នៅសល់ {{count}} ការបញ្ជាទិញ។ វានឹងកត់ត្រាថា «មិនបានមកទទួល»។ |
| `finish` | `askNoneLeft` | All orders are collected. | អ្នកទិញបានមកទទួលទាំងអស់ហើយ។ |
| `finish` | `askText` | This cannot be undone. | បញ្ចប់ហើយ មិនអាចត្រឡប់ក្រោយបានទេ។ |
| `finish` | `confirm` | Yes, finish pickup | បាទ/ចាស បញ្ចប់ |
| `finish` | `cancel` | Not yet | មិនទាន់ទេ |
| `finish` | `done` | Pickup finished | ការប្រគល់បានបញ្ចប់ |
| `finish` | `alreadyDone` | This pickup is already finished | ការប្រគល់នេះបានបញ្ចប់រួចហើយ |
| `finish` | `toDeliveries` | Go to deliveries | ទៅការដឹកជញ្ជូន |
| `handover` | `later` | Not here yet. Paid for later. | មិនទាន់មកដល់។ បង់ប្រាក់ពេលក្រោយ។ |
| `handover` | `saving` | Saving. Do not hand over yet | កំពុងរក្សាទុក។ សូមកុំទាន់ប្រគល់ទំនិញ |
| `handover` | `leftEarly` | {{order}} is still being saved. Hand over the goods only when the list says that it is paid. | {{order}} កំពុងរក្សាទុកនៅឡើយ។ សូមប្រគល់ទំនិញ តែពេលបញ្ជីបង្ហាញថាបានបង់ប្រាក់។ |
| `handover` | `paidCash` | {{order}} paid, {{amount}}, cash | {{order}} បានបង់ {{amount}}, សាច់ប្រាក់ |
| `handover` | `paidKhqr` | {{order}} paid, {{amount}}, KHQR | {{order}} បានបង់ {{amount}}, KHQR |
| `handover` | `savedAsCash` | {{order}} was already saved as cash, {{amount}} | {{order}} បានកត់ត្រាជាសាច់ប្រាក់រួចហើយ {{amount}} |
| `handover` | `savedAsKhqr` | {{order}} was already saved as KHQR, {{amount}} | {{order}} បានកត់ត្រាជា KHQR រួចហើយ {{amount}} |
| `handover` | `amountChanged` | The amount has changed | ចំនួនប្រាក់បានប្ដូរ |
| `handover` | `amountChangedText` | Tell the buyer the new amount, then choose how they paid. | សូមប្រាប់អ្នកទិញពីចំនួនថ្មី រួចជ្រើសរបៀបបង់ប្រាក់។ |
| `handover` | `alreadyTakenCash` | {{amount}} was already taken in cash | បានទទួល {{amount}} ជាសាច់ប្រាក់រួចហើយ |
| `handover` | `alreadyTakenKhqr` | {{amount}} was already taken with KHQR | បានទទួល {{amount}} តាម KHQR រួចហើយ |
| `handover` | `alreadyTakenText` | The new amount is only for the new goods. The buyer pays it on top. | ចំនួនថ្មីសម្រាប់តែទំនិញថ្មីប៉ុណ្ណោះ។ អ្នកទិញត្រូវបង់បន្ថែម។ |
| `handover` | `oldAmount` | The new amount could not be loaded. Do not take money yet. | មិនអាចបង្ហាញចំនួនថ្មីបានទេ។ សូមកុំទាន់ទទួលប្រាក់។ |
| `handover` | `notSaved` | Not saved yet. Do not hand over the goods. | មិនទាន់បានរក្សាទុក។ សូមកុំប្រគល់ទំនិញ។ |
| `handover` | `notYet` | Not saved yet | មិនទាន់បានរក្សាទុក |
| `handover` | `noAnswer` | Try again, or look in the pickup list. If it was saved, the order is paid there. | សូមព្យាយាមម្ដងទៀត ឬមើលក្នុងបញ្ជីប្រគល់ទំនិញ។ បើបានរក្សាទុកហើយ បញ្ជីនឹងបង្ហាញថាបានបង់ប្រាក់។ |
| `handover` | `notLoaded` | This order did not load | មិនអាចបង្ហាញការបញ្ជាទិញនេះបានទេ |
| `handover` | `notLoadedText` | Do not hand over the goods yet. Check your connection and try again. | សូមកុំទាន់ប្រគល់ទំនិញ។ សូមពិនិត្យអ៊ីនធឺណិត រួចព្យាយាមម្ដងទៀត។ |
| `handover` | `alreadyPaid` | Already paid and collected | បានបង់ប្រាក់ និងមកទទួលរួចហើយ |
| `handover` | `takenBy` | Payment taken by {{name}} | អ្នកទទួលប្រាក់៖ {{name}} |
| `handover` | `moreToCome` | The rest of this order has not arrived yet. The buyer pays for it later. | ទំនិញដែលនៅសល់មិនទាន់មកដល់ទេ។ អ្នកទិញនឹងបង់ប្រាក់ពេលក្រោយ។ |
| `handover` | `otherPoint` | This order is for another drop-off point | ការបញ្ជាទិញនេះសម្រាប់ចំណុចទទួលទំនិញផ្សេង |
| `handover` | `toList` | Go to the pickup list | ទៅបញ្ជីប្រគល់ទំនិញ |
| `handover` | `toDeliveries` | Go to deliveries | ទៅការដឹកជញ្ជូន |
| `itemForm` | `nameKm` | Name in Khmer | ឈ្មោះទំនិញជាភាសាខ្មែរ |
| `itemForm` | `nameEn` | Name in English (optional) | ឈ្មោះជាភាសាអង់គ្លេស (មិនចាំបាច់) |
| `itemForm` | `nameEnExample` | Example: Morning glory | ឧទាហរណ៍៖ Morning glory |
| `itemForm` | `saved` | {{name}} is saved | បានរក្សាទុក {{name}} ហើយ |
| `itemForm` | `savedNoPhoto` | {{name}} is saved, but without the new photo | បានរក្សាទុក {{name}} ហើយ ប៉ុន្តែគ្មានរូបភាពថ្មីទេ |
| `itemForm` | `needName` | Enter a name | សូមបំពេញឈ្មោះទំនិញ |
| `itemForm` | `tooLong` | This name is too long | ឈ្មោះវែងពេក |
| `itemForm` | `needNumber` | Enter a number above 0 | សូមបំពេញលេខធំជាង 0 |
| `itemForm` | `leaveTitle` | Leave without saving? | ចាកចេញដោយមិនរក្សាទុក? |
| `itemForm` | `leaveText` | What you filled in will be lost. | អ្វីដែលអ្នកបានបំពេញនឹងបាត់។ |
| `itemForm` | `leave` | Leave | ចាកចេញ |
| `itemForm` | `stay` | Stay here | នៅទីនេះ |
| `itemList` | `hidden` | Hidden | បានលាក់ |
| `itemList` | `empty` | No items yet | មិនទាន់មានទំនិញ |
| `itemList` | `noMatch` | No items match your search | រកមិនឃើញទំនិញដែលអ្នកស្វែងរក |
| `orders` | `emptyClosedText` | Nobody ordered in this sale. | គ្មានអ្នកបញ្ជាទិញក្នុងការលក់នេះទេ។ |
| `orders` | `emptyOpen` | No orders yet | មិនទាន់មានការបញ្ជាទិញ |
| `orders` | `emptyOpenText` | New orders show here by themselves. | ការបញ្ជាទិញថ្មីនឹងបង្ហាញនៅទីនេះដោយខ្លួនឯង។ |
| `parts` | `exportFailed` | The file could not be downloaded. Check your connection and try again. | មិនអាចទាញយកឯកសារបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចព្យាយាមម្ដងទៀត។ |
| `parts` | `moreFailed` | The rest of the list could not be loaded. | មិនអាចបង្ហាញបញ្ជីដែលនៅសល់បានទេ។ |
| `pickup` | `messageFailed` | Message not delivered | ផ្ញើសារមិនបាន |
| `pickup` | `call` | Call | ទូរស័ព្ទ |
| `pickup` | `noMatch` | No orders match your search | រកមិនឃើញការបញ្ជាទិញដែលអ្នកស្វែងរក |
| `progress` | `subtitle` | {{number}}, pickup {{day}} | {{number}}, មកទទួល {{day}} |
| `progress` | `finished` | Pickup finished | ការប្រគល់បានបញ្ចប់ |
| `progress` | `finishedBy` | Finished by | អ្នកបញ្ចប់ |
| `saleClosed` | `totalKg` | Total weight | បរិមាណសរុប |
| `saleClosed` | `noOrdersText` | Nobody ordered in this sale. | គ្មានអ្នកបញ្ជាទិញក្នុងការលក់នេះទេ។ |
| `saleOpen` | `posting` | Posting on Telegram | កំពុងផុសលើ Telegram |
| `saleOpen` | `postFailed` | The Telegram post did not go out. The system is trying again. | ផុសលើ Telegram មិនបានទេ។ ប្រព័ន្ធកំពុងព្យាយាមម្ដងទៀត។ |
| `saleOpen` | `orderedBar` | Kg ordered | ចំនួនគីឡូដែលបានបញ្ជាទិញ |
| `saleOpen` | `closing` | Closing now | កំពុងបិទ |
| `saleOpen` | `noOrders` | No orders yet | មិនទាន់មានការបញ្ជាទិញ |
| `sales` | `openBar` | Kg ordered | បរិមាណបានបញ្ជាទិញ |
| `sales` | `readyBar` | Orders collected | ការបញ្ជាទិញបានមកទទួល |
| `sales` | `noOrders` | No orders | គ្មានការបញ្ជាទិញ |
| `sales` | `empty` | No sales yet | មិនទាន់មានការលក់ទេ |
| `sales` | `emptyText` | Press “Create a sale” to start. | ចុច «បង្កើតការលក់» ដើម្បីចាប់ផ្ដើម។ |
| `sales` | `emptyCompleted` | No completed sales yet | មិនទាន់មានការលក់ដែលបានបញ្ចប់ទេ |
| `scan` | `type` | Or type the order number | ឬវាយលេខបញ្ជាទិញ |
| `scan` | `open` | Open order | បើកការបញ្ជាទិញ |
| `scan` | `again` | Scan again | ស្កេនម្ដងទៀត |
| `scan` | `checking` | Checking the code | កំពុងពិនិត្យកូដ |
| `scan` | `noCamera` | The camera is not available. Type the order number. | មិនអាចប្រើកាមេរ៉ាបានទេ។ សូមវាយលេខបញ្ជាទិញ។ |
| `scan` | `notChecked` | The code was not checked. Check your connection, then scan again. | មិនទាន់បានពិនិត្យកូដទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចស្កេនម្ដងទៀត។ |
| `scan` | `failed` | The code could not be checked. Scan again, or type the order number. | មិនអាចពិនិត្យកូដបានទេ។ សូមស្កេនម្ដងទៀត ឬវាយលេខបញ្ជាទិញ។ |
| `sorting` | `emptyText` | Nobody ordered in this sale. | គ្មានអ្នកបញ្ជាទិញក្នុងការលក់នេះទេ។ |

## Buyer app

| File | Key | English | Khmer draft |
|---|---|---|---|
| `basketGoods` | `closesOn` | Closes {{time}} | បិទ {{time}} |
| `basketGoods` | `changedTitle` | Your basket has changed | កន្ត្រករបស់អ្នកបានប្ដូរ |
| `basketGoods` | `closedKept` | The goods from “{{sale}}” can no longer be ordered. | ទំនិញពី «{{sale}}» មិនអាចបញ្ជាទិញបានទៀតទេ។ |
| `basketGoods` | `unknown` | Some goods are no longer sold, so we took them out of your basket. | ទំនិញខ្លះលែងលក់ហើយ ដូច្នេះយើងបានដកចេញពីកន្ត្រករបស់អ្នក។ |
| `basketGoods` | `removeSale` | Remove these goods | ដកទំនិញទាំងនេះចេញ |
| `basketGoods` | `onlyLeft` | Only {{kg}} left | នៅសល់ {{kg}} |
| `basketGoods` | `ranOut` | {{product}} from “{{sale}}” is sold out, so we took it out of your basket. | {{product}}ពី «{{sale}}» អស់ហើយ ដូច្នេះយើងបានដកវាចេញ។ |
| `basketGoods` | `lowered` | {{product}} from “{{sale}}”: only {{left}} left. We lowered your choice from {{wanted}}. | {{product}}ពី «{{sale}}» ឥឡូវនៅសល់ {{left}}។ អ្នកបានជ្រើស {{wanted}} ដូច្នេះយើងបានបន្ថយ។ |
| `checkout` | `nameError` | Enter your name | សូមបញ្ចូលឈ្មោះ |
| `checkout` | `noMessage` | Check your order history to see when your goods are ready. | សូមមើលក្នុង «ប្រវត្តិនៃការបញ្ជាទិញ» ដើម្បីដឹងថាទំនិញអាចមកទទួលបានឬនៅ។ |
| `checkout` | `network` | No answer from the server. Check your signal, then press Order again. You will not get two orders. | យើងមិនទទួលបានចម្លើយទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចចុច «បញ្ជាទិញ» ម្ដងទៀត។ អ្នកនឹងមិនបញ្ជាទិញពីរដងទេ។ |
| `checkout` | `wait` | Too many tries. Wait a minute, then press Order again. | អ្នកបានព្យាយាមច្រើនដងពេក។ សូមរង់ចាំមួយនាទី រួចចុច «បញ្ជាទិញ» ម្ដងទៀត។ |
| `checkout` | `refused` | Your order was not placed. Check your basket, then press Order again. | ការបញ្ជាទិញមិនបានសម្រេចទេ។ សូមពិនិត្យកន្ត្រក រួចចុច «បញ្ជាទិញ» ម្ដងទៀត។ |
| `order` | `somePaid` | {{count}} of {{all}} sales paid | បានបង់ប្រាក់ {{count}} ក្នុង {{all}} ការលក់ |
| `order` | `notCollected` | Not collected | មិនបានមកទទួល |
| `order` | `placedEarlier` | You already placed this order at {{time}}. | អ្នកបានបញ្ជាទិញនេះរួចហើយ នៅ{{time}}។ |
| `order` | `goodsNotSent` | The goods you changed after that were not ordered. | ទំនិញដែលអ្នកបានប្ដូរក្រោយមក មិនបានបញ្ជាទិញទេ។ |
| `order` | `pointNotSent` | It has the pickup point you chose before. | ការបញ្ជាទិញនេះប្រើចំណុចទទួលទំនិញដែលអ្នកបានជ្រើសពីមុន។ |
| `order` | `phoneNotSent` | It has the phone number you entered before. | ការបញ្ជាទិញនេះប្រើលេខទូរស័ព្ទដែលអ្នកបានបញ្ចូលពីមុន។ |
| `ordersList` | `moreFailed` | Older orders did not load. | មិនអាចបង្ហាញការបញ្ជាទិញចាស់ៗបានទេ។ |
| `pickup` | `payNow` | Pay now | បង់ប្រាក់ឥឡូវ |
| `pickup` | `howToPay` | Cash or KHQR | សាច់ប្រាក់ ឬ KHQR |
| `pickup` | `later` | Not here yet: {{sales}}. You pay for that when it arrives. | មិនទាន់មកដល់៖ {{sales}}។ អ្នកនឹងបង់ប្រាក់ពេលទំនិញមកដល់។ |
| `pickup` | `paidTitle` | Paid | បានបង់ប្រាក់ |
| `pickup` | `paidText` | You paid {{total}} for {{kg}}. | អ្នកបានបង់ {{total}} សម្រាប់ {{kg}}។ |
| `pickup` | `paidMore` | We are still waiting for your other goods. | ទំនិញផ្សេងទៀតរបស់អ្នកមិនទាន់មកដល់ទេ។ |
| `profile` | `messagesOn` | Turn on messages | បើកការទទួលសារ |
| `profile` | `messagesWhy` | We tell you when your goods are ready | យើងនឹងប្រាប់អ្នក ពេលទំនិញអាចមកទទួលបាន |
| `profile` | `phoneNotSaved` | Your phone number was not saved. Check your signal, then try again. | លេខទូរស័ព្ទមិនបានរក្សាទុកទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចព្យាយាមម្ដងទៀត។ |
| `profile` | `pointNotSaved` | Your pickup point was not saved. Check your signal, then try again. | ចំណុចទទួលទំនិញមិនបានរក្សាទុកទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចព្យាយាមម្ដងទៀត។ |
| `profile` | `messagesNotSaved` | Messages are not on yet. Check your signal, then try again. | មិនទាន់បានបើកការទទួលសារទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចព្យាយាមម្ដងទៀត។ |
| `profile` | `languageNotSaved` | The language was not changed. Check your signal, then try again. | មិនបានប្ដូរភាសាទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចព្យាយាមម្ដងទៀត។ |
| `profile` | `saved` | Changes are saved and filled in on your next order. If you change them in the basket, they change here too. | ការកែប្រែត្រូវបានរក្សាទុក ហើយបំពេញជូនក្នុងការបញ្ជាទិញបន្ទាប់។ បើអ្នកប្ដូរក្នុងកន្ត្រក វានឹងប្ដូរនៅទីនេះដែរ។ |
| `sale` | `update` | Update basket, {{kg}}, {{total}} | កែកន្ត្រក {{kg}} {{total}} |
| `sale` | `remove` | Remove from basket | ដកចេញពីកន្ត្រក |
| `sale` | `removed` | Removed from basket | បានដកចេញពីកន្ត្រក |
| `sale` | `notAdded` | The goods you chose here were not added to your basket. | ទំនិញដែលអ្នកបានជ្រើសនៅទីនេះ មិនបានដាក់ក្នុងកន្ត្រកទេ។ |
| `sale` | `basketClosed` | The goods from this sale in your basket can no longer be ordered. | ទំនិញពីការលក់នេះក្នុងកន្ត្រករបស់អ្នក មិនអាចបញ្ជាទិញបានទៀតទេ។ |
| `sale` | `lowered` | {{product}}: only {{left}} left. We lowered your choice from {{wanted}}. | {{product}}ឥឡូវនៅសល់ {{left}}។ អ្នកបានជ្រើស {{wanted}} ដូច្នេះយើងបានបន្ថយ។ |
| `session` | `messagesNotSaved` | Messages are not on yet. Turn them on in your profile. | មិនទាន់បានបើកការទទួលសារទេ។ សូមបើកក្នុងប្រវត្តិរូបរបស់អ្នក។ |
| `session` | `failed` | We could not sign you in | មិនអាចចូលប្រើបានទេ |
| `session` | `title` | Natural vegetables from the community | បន្លែធម្មជាតិពីសហគមន៍ |
