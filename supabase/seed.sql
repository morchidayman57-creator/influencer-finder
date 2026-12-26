-- DEMONSTRATION DATA. Local development only.
--
-- Loaded by `supabase db reset`. `supabase db push` does NOT load it, so production stays empty.
-- Every person here is invented. Each profile has is_demo = true and shows a "Demo" badge, every
-- number is stored as self-reported, links go to example.com, and nobody can log in to these accounts.
-- Remove them at any time:
--   delete from auth.users where email like '%@demo.invalid';

create temporary table demo (
  n int, username text, name text, country char(2), languages text[], categories text[],
  price_min numeric, price_max numeric, currency char(3), bio text, accounts jsonb
);

insert into demo values
(1,'demo.maya','Maya Lindqvist','SE','{sv,en}','{fitness,lifestyle}',350,900,'EUR','Strength training for people who hate gyms. Short home workouts, filmed in one take, with the bad reps left in.','[["tiktok",84200,41000,7.4],["instagram",31500,9800,4.1]]'),
(2,'demo.karim','Karim Benhaddou','MA','{ar,fr}','{food,travel}',200,600,'EUR','Street food in Casablanca, Fès and beyond. I talk to the cook before I talk about the dish.','[["tiktok",212000,96000,8.9],["youtube",48300,22000,5.2]]'),
(3,'demo.ayo','Ayo Akinwale','NG','{en,yo}','{comedy,lifestyle}',300,1200,'USD','Sketches about Lagos offices, family group chats and generators. New episode every Thursday.','[["tiktok",1240000,430000,10.2],["instagram",386000,120000,6.8]]'),
(4,'demo.lucie','Lucie Marchetti','FR','{fr,en}','{beauty,fashion}',450,1500,'EUR','Maquillage pour peaux sensibles, testé une semaine avant chaque avis. Je dis aussi ce qui ne marche pas.','[["instagram",126000,38000,4.7],["tiktok",67400,29000,6.3]]'),
(5,'demo.jun','Jun Takeda','JP','{ja,en}','{technology,gaming}',800,2500,'USD','Handheld consoles, taken apart and put back together. Calm voice, close camera, no hype.','[["youtube",534000,187000,5.9]]'),
(6,'demo.sofia','Sofia Ferraz','BR','{pt,en}','{travel,lifestyle}',250,800,'USD','Slow travel by bus through Brazil with one backpack. Routes, prices and the wrong turns.','[["instagram",58700,17400,5.5],["youtube",19800,8200,6.1]]'),
(7,'demo.noah','Noah Whitcombe','GB','{en}','{education,technology}',600,1800,'GBP','Physics explained with kitchen objects. Made for teachers, watched by everyone else.','[["youtube",912000,265000,6.6],["tiktok",143000,61000,9.1]]'),
(8,'demo.priya','Priya Raghavan','IN','{en,ta,hi}','{business,education}',150,500,'USD','Personal finance for first salaries in India. Spreadsheets included, stock tips never.','[["instagram",274000,82000,5.8],["youtube",96500,31000,4.9]]'),
(9,'demo.mateo','Mateo Quiroga','AR','{es}','{sports,comedy}',180,650,'USD','Fútbol de barrio: canchas de tierra, camisetas viejas y las historias de quienes juegan ahí.','[["tiktok",45600,23500,11.3]]'),
(10,'demo.hana','Hana Kowalczyk','PL','{pl,en}','{food,lifestyle}',NULL,NULL,'EUR','Baking from my grandmother''s notebook, one stained page at a time. Prices depend on the recipe.','[["instagram",22900,7100,6.9]]'),
(11,'demo.dylan','Dylan Oyelaran','US','{en}','{gaming,comedy}',1500,5000,'USD','Cozy games and bad farming decisions, live twice a week. My viewers name all the chickens.','[["youtube",1870000,512000,4.4],["tiktok",640000,208000,7.7]]'),
(12,'demo.clara','Clara Nuñez','ES','{es,en}','{fashion,beauty}',300,950,'EUR','Ropa de segunda mano arreglada en casa. Enseño cada costura, incluidas las torcidas.','[["instagram",88300,26000,5.1],["tiktok",119000,52000,8.2]]'),
(13,'demo.elif','Elif Aydın','TR','{tr,en}','{beauty,lifestyle}',120,400,'EUR','Skincare routines for students on a budget. Five products at most, all bought by me.','[["tiktok",9400,6200,12.6]]'),
(14,'demo.tom','Tom Verhaegen','BE','{nl,fr,en}','{technology,business}',500,1400,'EUR','I set up tools for small shops and show what broke. Reviews after a month of real use.','[["youtube",37200,12800,5.3]]'),
(15,'demo.zanele','Zanele Mokoena','ZA','{en,zu}','{fitness,sports}',220,700,'USD','Trail running around Durban, from first 5K to first ultra. Training plans are free.','[["instagram",64100,18900,6.2],["tiktok",28800,14100,7.9]]'),
(16,'demo.minji','Minji Seo','KR','{ko,en}','{fashion,lifestyle}',700,2200,'USD','One coat, seven days. Outfits for small wardrobes and long commutes in Seoul.','[["instagram",417000,133000,4.8]]'),
(17,'demo.oskar','Oskar Brandt','DE','{de,en}','{food,education}',280,800,'EUR','Sourdough science. I change one thing per loaf and publish the results, also the bricks.','[["youtube",15700,6900,7.2],["instagram",11200,3900,5.6]]'),
(18,'demo.amira','Amira Haddad','AE','{ar,en}','{travel,fashion}',1200,3500,'USD','Weekend trips from Dubai that do not need a five-star budget. Modest outfits for every climate.','[["instagram",738000,214000,3.9],["tiktok",295000,101000,6.4]]'),
(19,'demo.leo','Léo Tremblay','CA','{fr,en}','{sports,travel}',400,1100,'CAD','Canot-camping au Québec, quatre saisons. Cartes, menus et erreurs de débutant.','[["youtube",52600,19500,6.7]]'),
(20,'demo.giulia','Giulia Serafini','IT','{it,en}','{food,travel}',350,1000,'EUR','Regional pasta shapes and the people who still make them by hand.','[["instagram",153000,47000,5.4],["tiktok",201000,88000,8.6]]'),
(21,'demo.wanjiru','Wanjiru Kamau','KE','{en,sw}','{business,technology}',160,550,'USD','Interviews with market traders and app founders in Nairobi. Same questions, very different answers.','[["youtube",7300,3100,8.1]]'),
(22,'demo.ben','Ben Castellane','FR','{fr}','{gaming}',250,750,'EUR','Jeux indépendants français, joués avec celles et ceux qui les ont faits.','[["youtube",29400,11600,6.0],["tiktok",16800,9300,9.4]]'),
(23,'demo.ines','Inês Carvalhal','PT','{pt,en}','{education,lifestyle}',130,420,'EUR','European Portuguese in sixty seconds, for people who just moved here.','[["tiktok",73900,35800,9.8],["instagram",24600,8800,5.9]]'),
(24,'demo.marcus','Marcus Oduya','US','{en}','{fitness,food}',900,2800,'USD','High-protein cooking for shift workers. If it takes more than twenty minutes, it is out.','[["instagram",562000,171000,4.5],["youtube",238000,79000,5.0]]');

create function pg_temp.demo_id(n int) returns uuid language sql immutable as
  $$ select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000', pg_temp.demo_id(n), 'authenticated', 'authenticated',
  replace(username, 'demo.', '') || '@demo.invalid',
  extensions.crypt(gen_random_uuid()::text || gen_random_uuid()::text, extensions.gen_salt('bf', 4)), now(),
  '{"provider":"email","providers":["email"]}',
  jsonb_build_object('account_type', 'creator', 'first_name', split_part(name, ' ', 1),
    'last_name', split_part(name, ' ', 2), 'country', country, 'date_of_birth', '1994-05-12',
    'terms_accepted', 'true', 'locale', 'en'),
  now() - make_interval(days => 70 - n * 2), now(), '', '', '', ''
from demo;

update public.creator_profiles p set username = d.username, display_name = d.name, bio = d.bio,
  languages = d.languages, price_min = d.price_min, price_max = d.price_max, currency = d.currency,
  is_demo = true, created_at = now() - make_interval(days => 70 - d.n * 2)
from demo d where p.user_id = pg_temp.demo_id(d.n);

insert into public.creator_categories (creator_id, category_id)
select pg_temp.demo_id(d.n), c.id from demo d join public.categories c on c.slug = any (d.categories);

insert into public.social_accounts (creator_id, platform, handle, url, followers, avg_views, engagement_rate, verification_status, stats_updated_at)
select pg_temp.demo_id(d.n), (a ->> 0)::public.social_platform, d.username,
  'https://example.com/demo/' || (a ->> 0) || '/' || d.username,
  (a ->> 1)::bigint, (a ->> 2)::bigint, (a ->> 3)::numeric, 'self_reported', now() - interval '3 days'
from demo d cross join jsonb_array_elements(d.accounts) a;

update public.creator_profiles set is_published = true where is_demo;
drop table demo;
