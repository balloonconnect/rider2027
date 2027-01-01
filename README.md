# rider2027: RideSafe

QR stickers for helmet, bike and car. Anyone can scan one to call 112 and the rider's family. No app needed.

| Who | Where |
| --- | --- |
| Website | `/` |
| Sample emergency page | `/7K4P2M` |
| Find a sticker by code | `/find` |
| Biker sign-up | `/start` |
| Biker app | `/app` |
| Super admin (made-up data) | `/admin` |

## Run it

```
npm install
npm run dev
```

## This is a test version

- There is no database. Everything is saved in the browser through `lib/store.tsx`. To add a database, replace `read()` and `write()` there, and look up codes in `components/Emergency.tsx`.
- Printed short links (`/CODE`) open a rider's page only on the phone where it was made. The test QR carries the details inside the link, so it opens on any phone.
- No sign-in, payment, delivery, or alerts sent by a server. `/admin` has no sign-in and must never show real riders until it does.
- Prices are samples, in `lib/data.ts`.
- Check the first-aid text, legal text and Tamil wording before launch.
