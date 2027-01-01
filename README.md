# rider2027: RideSafe

QR stickers for helmet, bike and car. Anyone can scan one to call 112 and the rider's family. No app needed.

| Page | Address |
| --- | --- |
| Landing page | `/` (buy at `/buy`) |
| Bike or car owner | `/owner` |
| QR scan page | `/scan` (every sticker has this QR, the helper types the number plate) |
| One owner's page | `/CODE`, for example `/7K4P2M` |
| Package page | `/owner/plan` |
| Contact requests and police report | `/owner/requests` |
| A family contact's private page | `/family/TOKEN` |
| Sales manager | `/sales` (selling link `/r/CODE`) |
| Admin | `/admin` (plans and offers at `/admin/plans`, income and expenses at `/admin/money`) |

## Run it

```
npm install
cp .env.example .env.local   # then fill in the Supabase URL and publishable key
npm run dev
```

## How data is kept

- Supabase holds riders and orders. The SQL is in `supabase/migrations`. Tables are in a private schema, and the app can only call the functions in `lib/db.ts`.
- `scan(code)` returns only what the rider chose to show. Hiding happens in the database.
- Owners log in with mobile number and a 6-digit PIN. Five wrong tries lock a number for 15 minutes. Each phone gets its own random key; only hashes are stored.
- Documents are Google Drive links. Each has two switches: anyone who scans, and police. Police type the owner's 6-digit police code, and each opening is recorded.
- Unfinished sign-ups keep name, mobile, plate and vehicle for 90 days.

## Admin sign-in

- `/admin` uses Google through Supabase Auth. Only emails in the `ridesafe.admins` table can load anything, and the database checks this on every request.
- To add an admin: `insert into ridesafe.admins (email) values ('name@gmail.com');`
- The page uses Google's own button and sends the signed token to Supabase, so no client secret is needed. A new web address must be added to **Authorised JavaScript origins** in the Google client.

## Orders and payment

- The owner sets the UPI ID, WhatsApp number and in **Admin, Shop settings**, prices and offers in **Plans and offers**, then opens orders. Orders are closed until then.
- Customers pay by UPI and type the reference. The owner checks it in their bank app and marks the order Paid. That starts or extends the plan by one year. There is no automatic payment check.
- Prices are worked out in the database, never on the phone.
- **Print stickers** on an order makes an A4 sheet at real size.

## Still to do

- Move Supabase and Vercel to paid plans before selling.
- Have the privacy policy, terms, first-aid tips and Tamil wording checked.
- Checking mobile numbers by SMS, automatic payment checks, family plans and company orders are not built.
