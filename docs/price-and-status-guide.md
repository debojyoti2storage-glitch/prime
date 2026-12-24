# Prices, bookings and enquiries

One page for whoever keeps the flats up to date. There are two passwords: the **staff password** shows prices, and the **booking password** changes bookings. Neither is written here, because anyone can read this page.

## See the prices

On the list page press **Staff** and type the staff password. Prices appear on every page until you press **Lock again**, or close or reload the page. Customers see a blur and "Ask us for the price".

## Mark a flat as booked or open

1. Press **Staff** on the list, or in a flat's details, and type the staff password.
2. Press **Booked** or **Open** next to the flat. The first time, type the booking password and press **Save**.
3. Wait for "Saved for everyone". Customers now see it as "Sold" or "Available". Pages that are already open follow within a minute or so of being opened again.

Every change is noted in the Google Sheet, on the tab "Changes". You can also change a status in the sheet itself, on the tab "Flats"; "On hold" can only be set there.

## Answer customers' enquiries

Customers press **Ask us** or **Enquire** and send their name, phone number and question. Each one becomes a new row in the Google Sheet, on the tab "Enquiries", with the flats they chose and the day they want to visit. Write your name under "Answered by" when you have called.

To get an email for each new enquiry: in the sheet choose **Tools > Notification settings > Edit notifications** and tick "Any changes are made".

The sheet holds customers' names and phone numbers, so share it only with staff who call them. The website can add rows but can never read them back.

## Connect the booking list and enquiries (once, about five minutes)

1. In the project folder run `npm run staff-setup`. It writes `private/Code.gs`.
2. Open <https://sheets.new> with the company's Google account and name the sheet, for example "Prime bookings".
3. Choose **Extensions > Apps Script**. Delete what is there, paste everything from `private/Code.gs`, type the booking password in the line `var PASSWORD`, and save.
4. Choose **Deploy > New deployment**, type **Web app**. Set "Execute as" to **Me** and "Who has access" to **Anyone**. Press Deploy and allow access when Google asks.
5. Copy the web app address. It ends in `/exec`.
6. In `data/project.json` put it in two places, `bookings` and `leads`: `{ "endpoint": "https://script.google.com/macros/s/.../exec" }`
7. Run `npm run publish-site`.

Do not share the sheet itself with customers.

## Change prices or a password

Both are in `private/staff.json`, which stays on the office computer.

| To do this | Change this |
|---|---|
| Change the rate for all flats | `"pricePerSqft"` (rupees per sq ft of super built-up area) |
| Give one flat its own price | `"flatPrices": { "7C": 2400000 }` (rupees, no commas) |
| Change the staff password | `"password"` |
| Show "Price on request" for one flat | in `data/units.json`, `"price": "rate"` becomes `"price": null` |

Then run `npm run staff-setup` and `npm run publish-site`.

The booking password is only in the Google script: in the sheet choose **Extensions > Apps Script**, change the line `var PASSWORD`, save, then choose **Deploy > Manage deployments > Edit > New version > Deploy**.

## Please remember

- **Never write a buyer's name or phone number in the project files.** Anyone can read what is on the site.
- Give the passwords to staff only, and change them when someone leaves. Use one that is hard to guess.
- Once the booking list is connected, it decides. The statuses in `data/units.json` are used only when the list cannot be reached.
- Before a launch or an advertisement, run `npm run launch-check`. It lists what is still missing.
