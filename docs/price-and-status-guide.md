# Prices and bookings

One page for whoever keeps the flats up to date. The staff password is not written here, because anyone can read this page.

## See the prices

On the list page press **Staff** and type the password. Prices appear on every page until you press **Lock again**, or close or reload the page. Customers see a blur and "Ask us for the price".

## Mark a flat as booked or open

1. Press **Staff** on the list, or in a flat's details, and type the password.
2. Press **Booked** or **Open** next to the flat.
3. Wait for "Saved for everyone". Customers now see it as "Sold" or "Available". Pages that are already open follow within a minute or so of being opened again.

Every change is noted in the Google Sheet, on the tab "Changes". You can also change a status in the sheet itself, on the tab "Flats"; "On hold" can only be set there.

## Connect the booking list (once, about five minutes)

1. In the project folder run `npm run staff-setup`. It writes `private/Code.gs`.
2. Open <https://sheets.new> with the company's Google account and name the sheet, for example "Prime bookings".
3. Choose **Extensions > Apps Script**. Delete what is there, paste everything from `private/Code.gs`, and save.
4. Choose **Deploy > New deployment**, type **Web app**. Set "Execute as" to **Me** and "Who has access" to **Anyone**. Press Deploy and allow access when Google asks.
5. Copy the web app address. It ends in `/exec`.
6. In `data/project.json` put it here: `"bookings": { "endpoint": "https://script.google.com/macros/s/.../exec" }`
7. Run `npm run publish-site`.

Do not share the sheet itself with customers.

## Change prices or the password

Both are in `private/staff.json`, which stays on the office computer.

| To do this | Change this |
|---|---|
| Change the rate for all flats | `"pricePerSqft"` (rupees per sq ft of super built-up area) |
| Give one flat its own price | `"flatPrices": { "7C": 2400000 }` (rupees, no commas) |
| Change the password | `"password"` |
| Show "Price on request" for one flat | in `data/units.json`, `"price": "rate"` becomes `"price": null` |

Then run `npm run staff-setup` and `npm run publish-site`. After a new password, also paste the new `private/Code.gs` into Apps Script and choose **Deploy > Manage deployments > Edit > New version**.

## Please remember

- **Never write a buyer's name or phone number in the project files.** Anyone can read what is on the site.
- Give the password to staff only, and change it when someone leaves. Use one that is hard to guess.
- Once the booking list is connected, it decides. The statuses in `data/units.json` are used only when the list cannot be reached.
- Before a launch or an advertisement, run `npm run launch-check`. It lists what is still missing.
