# Hejo – test verzija

Društvena mreža koja ima kraj. Ovo je prva radna verzija: prava baza, pravi nalozi, slike, čet u realnom vremenu.
Isti kod radi u browseru (i kao aplikacija instalirana sa početnog ekrana), a kasnije se pakuje u Android i iOS aplikaciju.

**Tehnologije:** React + TypeScript (Vite), Supabase (baza, nalozi, slike, realtime), Capacitor (Android/iOS).

---

## 1. Napravi Supabase projekat (jednom)

1. Otvori https://supabase.com → **New project**. Region: **Central EU (Frankfurt)**.
2. Kad se projekat napravi: **SQL Editor → New query**, nalepi ceo sadržaj fajla
   `supabase/migrations/0001_init.sql` i klikni **Run**. To pravi sve tabele, pravila pristupa, skladište slika i realtime.
   Zatim isto tako, redom, i ostale fajlove iz tog foldera (`0002_…`, `0003_…`). Svaki se pokreće samo jednom.
3. **Authentication → URL Configuration**:
   - *Site URL*: `http://localhost:5173` (kasnije adresa sajta, npr. `https://hejo.dscode.rs`)
   - *Redirect URLs*: dodaj i `http://localhost:5173` i buduću adresu sajta.
4. **Project Settings → API**: kopiraj *Project URL* i *anon public* ključ.

> Opciono: **Database → Extensions → pg_cron** i pokreni komandu sa kraja SQL fajla,
> da se objave od 24 sata i fizički brišu svakog sata (bez toga se samo ne prikazuju).

## 2. Pokreni na računaru

Treba ti Node.js 20 ili noviji.

```bash
cd hejo
copy .env.example .env      # na Windows-u; na Mac/Linux: cp .env.example .env
# otvori .env i upiši URL i anon ključ iz koraka 1.4
npm install
npm run dev
```

Otvori http://localhost:5173. Napravi nalog, potvrdi email i prijavi se.
Sa telefona u istoj mreži otvori adresu koju `npm run dev` ispiše kao *Network*.

## 3. Šta radi u ovoj verziji

- Nalozi: email + lozinka, provera korisničkog imena dok kucaš, zaboravljena lozinka
- Feed: tvoje objave i objave ljudi koje si dodao/la, hronološki, "Danas" pa "Učitaj ranije"
- Objave: tekst i do 4 slike, ko vidi (Prijatelji/Svi), trajanje (24 sata/Uvek), lajk, komentari, brisanje, prijava
- Slike se pre slanja smanjuju i **brišu im se GPS i ostali metapodaci**
- Profil: naslovna slika, profilna, ime, @korisničko ime, grad (nije obavezan), opis, Fotografije/Tekstovi
- Tuđi profil: dodaj prijatelja, poruka, blokiraj, prijavi
- Poruke: 1 na 1, grupe sa pozivima (prihvati/odbij), slike, ankete, pozadina po četu, broj nepročitanih
- Obaveštenja: lajkovi, komentari, pozivi u grupe
- Podešavanja: jezik (srpski/engleski), ko može da ti piše, privatan nalog, prikaz lajkova, odjava, **brisanje naloga**

## 4. Objavi na internet (za testere)

### GitHub Pages (bez dodatnih naloga)

Fajl `.github/workflows/pages.yml` sam izgradi i objavi aplikaciju posle svakog push-a na `main`.

1. **Settings → Pages → Build and deployment → Source: GitHub Actions**
2. **Settings → Secrets and variables → Actions → New repository secret**, dodaj dva:
   `VITE_SUPABASE_URL` (samo `https://xxxx.supabase.co`, bez `/rest/v1`) i `VITE_SUPABASE_ANON_KEY` (**Publishable** ključ `sb_publishable_…`, nikako Secret)
3. **Actions → Objavi na GitHub Pages → Run workflow** (ili samo push bilo koje izmene)
4. Link: `https://damjan1319.github.io/Hejo/` (tačan link piše u Actions posle objave)
5. Taj link dodaj u Supabase *Site URL* i *Redirect URLs*

GitHub Pages je besplatan za **javne** repozitorijume. Za privatan repozitorijum treba GitHub Pro.
Ključevi nisu u kodu nego u Secrets, a anon ključ je ionako javni ključ (zaštitu rade RLS pravila u bazi).

### Vercel (alternativa)

1. Postavi kod na GitHub (privatan repo).
2. Vercel → **Add New → Project** → izaberi repo. Framework: *Vite*.
3. U **Environment Variables** dodaj `VITE_SUPABASE_URL` i `VITE_SUPABASE_ANON_KEY`.
4. Deploy. Fajl `vercel.json` već rešava da linkovi poput `/profil` rade.
5. Dodaj novu adresu u Supabase *Site URL* i *Redirect URLs* (korak 1.3).

Može i poddomen, npr. `hejo.dscode.rs` → Vercel → Settings → Domains.

## 5. Android i iOS aplikacija (kad web verzija bude stabilna)

```bash
npm run build
npx cap add android        # treba Android Studio
npx cap add ios            # treba Mac sa Xcode-om
npm run cap:sync           # posle svake izmene koda
npm run cap:android        # otvara projekat u Android Studiju
```

- `appId` u `capacitor.config.ts` je `rs.dscode.hejo`. Promeni ga **pre prve objave** ako želiš drugi – posle se ne menja.
- Za Google Play sa ličnim nalogom: zatvoreni test sa **najmanje 12 testera, 14 dana bez prekida**, pa tek onda produkcija.
- Za App Store treba Apple Developer nalog (oko 99 $ godišnje) i Mac.

Sledeći korak za prave aplikacije: push notifikacije (Firebase Cloud Messaging + APNs), ikonice i splash ekran.

## 6. Bezbednost – šta je već urađeno

- Svaka tabela ima **RLS pravila**: niko ne može da čita tuđe privatne poruke, menja tuđ profil ili vidi objave koje nisu za njega.
- Slike iz četa su u **privatnom** skladištu i otvaraju se samo preko privremenih linkova za članove.
- Blokiran korisnik ne može da ti piše ni da vidi tvoje objave.
- Prijave (objave, profili) stižu u tabelu `reports` – u Supabase **Table Editor → reports** vidiš ih i rešavaš.

## 7. Pre javnog puštanja (nije u ovoj verziji)

- Politika privatnosti i Uslovi korišćenja (pravnik da pogleda)
- Moderatorski panel (za sada: Supabase Table Editor)
- Automatska provera slika (nelegalan i AI sadržaj)
- Push notifikacije na telefonu
- Prijava preko Google/Apple naloga
- Brisanje slika iz skladišta pri brisanju naloga (sada se brišu podaci iz baze)
- Prekidač "Sakrij političke teme" postoji u bazi, ali još nije uključen u aplikaciju

## Struktura

```
supabase/migrations/0001_init.sql   baza, pravila, skladište, realtime
src/lib/                            supabase klijent, jezici, slike, upiti
src/components/                     ikonice, avatar, kartica objave
src/screens/                        ekrani (Feed, Profil, Poruke, Čet, Obaveštenja…)
src/styles.css                      ceo izgled
capacitor.config.ts                 podešavanje za Android/iOS
```

## Prijava kodom iz emaila i preko Google-a

Hejo nema lozinke. Korisnik upiše email, stigne mu kod, upiše ga i unutra je (isto za nov i postojeći nalog). Može i dugmetom „Nastavi preko Google-a“.

**1. Kod u emailu** – Supabase → Authentication → Emails (Templates):
- u šablonima **Magic Link** i **Confirm signup** stavi kod umesto linka, npr.
  `<h2>Tvoj Hejo kod</h2><p style="font-size:28px;letter-spacing:6px"><b>{{ .Token }}</b></p><p>Kod važi 1 sat.</p>`
- Authentication → Sign In / Providers → Email: uključeno, „Confirm email“ može da ostane uključeno.

**2. Da kod uvek stigne (SMTP)** – ugrađeni Supabase email šalje samo nekoliko poruka na sat. Authentication → Emails → SMTP Settings: unesi podatke svog email servisa (npr. Resend ili Brevo, oba imaju besplatan paket), pošiljalac npr. `Hejo <no-reply@dscode.rs>`.

**3. Google** – u Google Cloud Console → APIs & Services → Credentials napravi „OAuth client ID“ (Web application). Pod „Authorized redirect URIs“ stavi `https://TVOJ-PROJEKAT.supabase.co/auth/v1/callback`. Client ID i Client Secret upiši u Supabase → Authentication → Sign In / Providers → Google i uključi ga.

**4. Povratna adresa** – Authentication → URL Configuration: Site URL `https://damjan1319.github.io/Hejo/`, isto i u Redirect URLs.
