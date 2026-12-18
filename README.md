# Οργάνωση Έργων

Εφαρμογή για τεχνικά έργα και ανακαινίσεις. Καλύπτει εργασίες με ζωντανή πρόοδο, κατάλογο εργασιών ανακαίνισης με κόστος και υλικά, αγορές, προϋπολογισμό, αναθέσεις, χρονοδιάγραμμα, συσκέψεις με Google Calendar και πρόσβαση για συνεργάτες.

*A construction and renovation project organizer (Greek UI). React + TypeScript + Vite frontend, Supabase backend, deployable to Vercel.*

## Τεχνολογίες

| Μέρος | Τεχνολογία | Πού βρίσκεται |
|---|---|---|
| Frontend | React 19, TypeScript, Vite | `src/` |
| Βάση δεδομένων | PostgreSQL (Supabase) | `supabase/migrations/0001_init.sql` |
| Σύνδεση χρηστών | Supabase Auth (Google ή σύνδεσμος στο email) | `src/views/Login.tsx` |
| Ζωντανές ενημερώσεις | Supabase Realtime | `src/lib/store.ts` |
| Δικαιώματα | Row Level Security ανά έργο (ιδιοκτήτης, συντάκτης, θεατής) | στο SQL |
| Ημερολόγιο | Google Calendar API | `src/lib/gcal.ts` |
| Φιλοξενία | Vercel (στατικό site) | `vercel.json` |

Η εφαρμογή δεν έχει δικό της server. Ο browser μιλά απευθείας με το Supabase, και οι κανόνες ασφαλείας (RLS) εφαρμόζονται μέσα στη βάση. Έτσι κανείς δεν βλέπει έργα στα οποία δεν είναι μέλος.

### Δομή κώδικα

```
src/
  main.tsx              εκκίνηση
  App.tsx               κεφαλίδα, πλαϊνό μενού, μενού κινητού, διαδρομές
  styles.css            όλη η εμφάνιση (και για κινητό)
  lib/
    types.ts            τύποι δεδομένων (ίδιοι με τους πίνακες)
    store.ts            δεδομένα, εγγραφές, realtime, λειτουργία επίδειξης
    supabase.ts         σύνδεση με Supabase
    catalog.ts          κατάλογος εργασιών και ενδεικτικές τιμές
    calc.ts             κόστος, πρόοδος, προϋπολογισμός
    gcal.ts             Google Calendar
    format.ts, i18n.ts  ημερομηνίες, ποσά, ελληνικά κείμενα
    route.ts            διαδρομές (#/p/<έργο>/<καρτέλα>)
  components/           κοινά κομμάτια (φόρμες, παράθυρα, μπάρες)
  views/                οθόνες: Αρχική, Αναθέσεις, Έργο και οι καρτέλες του, Κατάλογος
supabase/migrations/    η βάση δεδομένων σε SQL
```

## Γρήγορη δοκιμή χωρίς backend

```bash
npm install
npm run dev
```

Χωρίς ρυθμίσεις Supabase η εφαρμογή ανοίγει σε **λειτουργία επίδειξης**. Τα δεδομένα μένουν μόνο στον browser, και είναι χρήσιμη για να δοκιμάσετε τις οθόνες.

## Εγκατάσταση με Supabase και Vercel (δωρεάν πλάνα)

### 1. Supabase: βάση δεδομένων

1. Φτιάξτε λογαριασμό στο [supabase.com](https://supabase.com) και ένα νέο project. Προτιμήστε περιοχή στην Ευρώπη, π.χ. Frankfurt.
2. Ανοίξτε **SQL Editor → New query**, επικολλήστε όλο το `supabase/migrations/0001_init.sql` και πατήστε **Run**.
3. Από **Project Settings → API** κρατήστε το **Project URL** και το **anon public key**.

### 2. Supabase: σύνδεση χρηστών

1. Στο **Authentication → URL Configuration**:
   - **Site URL**: η διεύθυνση της εφαρμογής, π.χ. `https://organosi-ergon.vercel.app`.
   - **Redirect URLs**: προσθέστε αυτή τη διεύθυνση και το `http://localhost:5173` για τοπική δοκιμή.
2. Η σύνδεση με email (σύνδεσμος χωρίς κωδικό) είναι ενεργή από προεπιλογή. Το δωρεάν πλάνο στέλνει λίγα email την ώρα. Για κανονική χρήση ορίστε δικό σας SMTP στο **Authentication → Emails → SMTP Settings**.

### 3. Google: σύνδεση και ημερολόγιο (προαιρετικό, αλλά χρειάζεται για το Google Calendar)

1. Στο [Google Cloud Console](https://console.cloud.google.com) φτιάξτε ένα project.
2. Στο **APIs & Services → Library** ενεργοποιήστε το **Google Calendar API**.
3. Στο **OAuth consent screen**:
   - επιλέξτε **External**,
   - συμπληρώστε όνομα εφαρμογής και email,
   - στα **Scopes** προσθέστε `.../auth/calendar.events`,
   - όσο η εφαρμογή είναι σε **Testing**, προσθέστε στους **Test users** τα email όσων θα τη χρησιμοποιούν.
4. Στο **Credentials → Create credentials → OAuth client ID** επιλέξτε **Web application**:
   - **Authorized JavaScript origins**: η διεύθυνση της εφαρμογής στο Vercel.
   - **Authorized redirect URIs**: `https://<το-project-σας>.supabase.co/auth/v1/callback`
5. Αντιγράψτε το **Client ID** και το **Client secret** στο Supabase: **Authentication → Sign In / Providers → Google**, και ενεργοποιήστε τον provider.

### 4. Vercel: δημοσίευση

1. Ανεβάστε τον κώδικα σε ένα repository στο GitHub.
2. Στο [vercel.com](https://vercel.com) πατήστε **Add New → Project** και κάντε **Import** το repository. Το Vercel αναγνωρίζει μόνο του το Vite.
3. Στα **Environment Variables** προσθέστε:
   - `VITE_SUPABASE_URL` = το Project URL
   - `VITE_SUPABASE_ANON_KEY` = το anon public key
4. Πατήστε **Deploy**. Μετά βάλτε τη διεύθυνση που σας δίνει το Vercel στα βήματα 2 και 3.

Τοπικά, αντιγράψτε το `.env.example` σε `.env` και συμπληρώστε τις ίδιες τιμές.

> Το Hobby plan του Vercel είναι για προσωπική, μη εμπορική χρήση. Για χρήση από εταιρεία οι όροι του Vercel ζητούν το Pro plan. Εναλλακτικά υπάρχουν τα Netlify και Cloudflare Pages, που φιλοξενούν το ίδιο build (`npm run build`, φάκελος `dist`).

## Πώς δουλεύει η πρόσβαση

- Όποιος φτιάχνει ένα έργο γίνεται **ιδιοκτήτης** του.
- Στην καρτέλα **Ομάδα → Πρόσβαση στο έργο** ο ιδιοκτήτης προσκαλεί άλλους με email:
  - ως **Συντάκτη**, που αλλάζει εργασίες, υλικά και κόστος,
  - ή ως **Θεατή**, που βλέπει και σχολιάζει, κάτι που ταιριάζει σε εξωτερικούς συνεργάτες και πελάτες.
- Ο προσκεκλημένος ανοίγει το link της εφαρμογής και συνδέεται με το ίδιο email. Το έργο εμφανίζεται αυτόματα.
- Η **Ομάδα και συνεργάτες** είναι ξεχωριστός κατάλογος ατόμων (τεχνίτες, προμηθευτές), για αναθέσεις και προσκλήσεις συσκέψεων. Αυτά τα άτομα δεν χρειάζεται να έχουν λογαριασμό.

## Google Calendar

- Όσοι συνδέονται με Google βλέπουν στην καρτέλα **Συσκέψεις** τις εκδηλώσεις των επόμενων 30 ημερών και μπορούν να τις φέρουν στο έργο.
- Όταν δημιουργείτε σύσκεψη, η εφαρμογή μπορεί να τη γράψει στο ημερολόγιό σας. Το Google στέλνει τότε πρόσκληση σε όλα τα email της ομάδας του έργου.
- Η άδεια του Google διαρκεί περίπου μία ώρα ανά σύνδεση. Όταν λήξει, η εφαρμογή σας ζητά να ξανασυνδεθείτε.

## Κατάλογος εργασιών

Οι εργασίες και οι τιμές βρίσκονται στο `src/lib/catalog.ts`. Οι τιμές είναι **ενδεικτικές**. Ο κάθε χρήστης τις αλλάζει όταν διαλέγει εργασίες, και η εφαρμογή θυμάται τις δικές του τιμές στον πίνακα `price_overrides`. Μπορεί επίσης να προσθέσει δικές του εργασίες, που αποθηκεύονται στον πίνακα `custom_works`.

## Εντολές

```bash
npm run dev        # τοπικός server στο http://localhost:5173
npm run build      # έλεγχος τύπων και build στον φάκελο dist
npm run preview    # προβολή του build
```
