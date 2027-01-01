# rider2027: RideSafe

QR stickers for helmet, bike and car. Anyone can scan one to call 112 and the rider's family. No app needed.

| Who | Where |
| --- | --- |
| Website | `/` |
| Sample emergency page | `/7K4P2M` |
| Find a sticker by code | `/find` |
| Biker sign-up | `/start` |
| Biker app | `/app` |
| Super admin (password) | `/admin` |

## Database

Everything is saved in Supabase. To set up a new, empty project:

1. Run `supabase/setup.sql` once in the SQL editor.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_KEY` (the publishable key, never a secret key) in Vercel, for Production and Preview. Then redeploy.
3. Run `select rs.setup_link()` and open `/admin#setup=THE_CODE` to choose the admin password. The code works once, for 2 days.

How it is protected:

- Tables are in a private schema. The website can only call the `rs_*` functions.
- Bikers have no login. Their private link (`/app#k=...`) opens and edits their details, so it must stay secret. Only a hash of it is stored, so a lost link cannot be recovered.
- A scan gets only what the rider allows. Hidden details never leave the database.
- Scan notes hold no location and nothing about the person who scanned. They are removed after 90 days.

## Run it

```
npm install
npm run dev
```

Put the two settings in `.env.local` first.

## Still a test version

- No payment, delivery, or alerts sent by a server. `rs_renew` adds a year without payment, and order totals come from the phone. Change both before selling.
- Company orders, coupons and team in `/admin` are examples.
- Decide the final web address before printing stickers. It is inside every QR.
- Prices are samples, in `lib/data.ts`.
- Check the first-aid text, legal text and Tamil wording before launch.
