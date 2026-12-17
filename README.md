# Drugger Records website

All files sit at one level. Keep it that way: do not put any of them in folders.

## 1. Upload to GitHub
1. Unzip. On github.com create a new repository.
2. Choose "uploading an existing file", select ALL the files, and press "Commit changes".
   index.html must be visible on the repository's first page.

## 2. Deploy on Vercel
1. vercel.com > Add New > Project > import the repository.
2. Framework Preset: Other. Leave Root Directory and build settings alone. Press Deploy.
3. Every later change you commit on GitHub redeploys the site.

Vercel's free Hobby plan is for personal or non-commercial use only. A shop needs Pro.

Until step 3 is done the site is a showcase: sample prices, no admin login.

## 3. Switch on admin and product uploads (Supabase)
1. Create a free project at supabase.com.
2. SQL Editor: paste all of setup.sql and press Run (once only).
3. Authentication > Users > Add user > Create new user. Enter your email and starting
   password, and tick "Auto Confirm User".
4. SQL Editor: paste make-admin.sql, replace the email with yours, Run.
5. Authentication settings: turn OFF "Allow new users to sign up".
6. On GitHub, edit config.js: add the Project URL, the publishable (anon) key and your
   admin email, then commit. Never put the secret / service_role key or a password in it.
7. On the live site press Login, change your password, then set each product's real
   price, tick "Available" and save.

## Test before sharing
Add a test product with a photo, refresh, open the shop on your phone, send a test
order to WhatsApp, then delete the product.
