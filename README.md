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
cp .env.example .env.local   # then fill in the Supabase URL and publishable key
npm run dev
```

## How data is kept

- Supabase holds riders and orders. The SQL is in `supabase/migrations`. Tables are in a private schema, and the app can only call the functions in `lib/db.ts`.
- `scan(code)` returns only what the rider chose to show. Hiding happens in the database.
- A rider's account is opened by a random private key kept on their phone. Only its hash is stored. Losing the phone without saving the key means losing the account, until SMS sign-in is added.

## Before launch

- `/admin` shows made-up riders and has no sign-in. Add sign-in before it shows real ones.
- No payment or delivery. `renew_plan_test` renews for free and must be replaced.
- Prices are samples, in `lib/data.ts`.
- Check the first-aid text, legal text and Tamil wording.
