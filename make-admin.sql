-- Run after creating your user in Authentication > Users. Replace the email.
insert into public.admins (user_id) select id from auth.users where email = 'YOUR-EMAIL@example.com';
-- It should report 1 row. 0 rows means the email does not match.
