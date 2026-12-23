# Changing a price or status

One page for whoever keeps the flats up to date. Everything is in one file: **`data/units.json`**. Open it with Notepad.

Each flat is one line:

```
{ "id": "7C", ... "carpetArea": 576, "verandahArea": 40, "price": "rate", "status": "available" },
```

## Mark a flat sold, on hold or available

Find the flat, for example `"id": "7C"`. At the end of its line change the status to one of these three:

`"available"`   `"on-hold"`   `"sold"`

## Change prices

| To do this | Change this |
|---|---|
| Change the rate for all flats | `"pricePerSqft": 3200` at the top of the file |
| Give one flat its own price | `"price": "rate"` becomes `"price": 2400000` (rupees, no commas) |
| Show "Price on request" for one flat | `"price": null` |
| Show or hide all prices | in `data/project.json`, `"pricing": { "show": true` or `false` |

"rate" means the super built-up area (3 BHK 1,220 sq ft, 2 BHK 899 sq ft, also at the top of the file) × the rate.

## Put the change online

1. Save the file.
2. In the project folder run `npm run validate`. It names the flat if something is mistyped.
3. Run `npm run publish-site`. The site changes within a minute or two.

## Please remember

- Keep the quotation marks and the comma at the end of each line.
- **Never write a buyer's name or phone number in these files.** Anyone can read what is on the site.
- Before a launch or an advertisement, run `npm run launch-check`. It lists what is still missing.
