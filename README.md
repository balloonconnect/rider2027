# rider2027: RideSafe

QR stickers for helmet, bike and car. Anyone can scan one to call 112 and the rider's family. No app needed.

| Who | Where |
| --- | --- |
| Website | `/` |
| Sample emergency page | `/7K4P2M` |
| Find a sticker by code | `/find` |
| Biker sign-up | `/start` |
| Biker app | `/app` |
| Super admin (Google sign-in) | `/admin` |

## Run it

```
npm install
cp .env.example .env.local   # then fill in the Supabase URL and publishable key
npm run dev
```

## How data is kept

- Supabase holds riders and orders. The SQL is in `supabase/migrations`. Tables are in a private schema, and the app can only call the functions in `lib/db.ts`.
- `scan(code)` returns only what the rider chose to show. Hiding happens in the database.
- A rider's account is opened by a random private key kept on their phone. Only its hash is stored. Losing the phone without saving the key means losing the account, until SMS sign-in is added.

## Admin sign-in

- `/admin` uses Google through Supabase Auth. Only emails in the `ridesafe.admins` table can load anything, and the database checks this on every request.
- To add an admin: `insert into ridesafe.admins (email) values ('name@gmail.com');`
- The page uses Google's own button and sends the signed token to Supabase, so no client secret is needed. A new web address must be added to **Authorised JavaScript origins** in the Google client.

## Before launch

- No payment or delivery. `renew_plan_test` renews for free and must be replaced.
- Prices are samples, in `lib/data.ts`.
- Check the first-aid text, legal text and Tamil wording.
