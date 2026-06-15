-- Seed data for demo clubs

-- Users
INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) VALUES
('00000000-0000-0000-0000-000000000000', '1a09417b-320c-4978-a5f2-b5801c2b8242', 'authenticated', 'authenticated', 'owner@demo.test', crypt('password123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"name":"Owner User"}', now(), now()),
('00000000-0000-0000-0000-000000000000', '7c10223c-5106-48f3-ad16-c4eb18aed5c3', 'authenticated', 'authenticated', 'admin@demo.test', crypt('password123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"name":"Admin User"}', now(), now()),
('00000000-0000-0000-0000-000000000000', 'e078424c-d34f-44ba-add3-7c313a836f8d', 'authenticated', 'authenticated', 'coach@demo.test', crypt('password123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"name":"Coach User"}', now(), now()),
('00000000-0000-0000-0000-000000000000', '6790ccd9-c850-4a6b-a7a3-7b6d2b6b8dc4', 'authenticated', 'authenticated', 'member@demo.test', crypt('password123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"name":"Member User"}', now(), now()),
('00000000-0000-0000-0000-000000000000', '4f0f0096-44d6-4011-addb-4dd72195bcc5', 'authenticated', 'authenticated', 'parent@demo.test', crypt('password123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"name":"Parent User"}', now(), now())
ON CONFLICT (id) DO NOTHING;

-- Clubs
INSERT INTO public.clubs (id, subdomain, name) VALUES
('9093b60f-b027-44a0-a737-69b033762077', 'demo-fc', 'Demo FC'),
('6cf797bb-79c1-4843-ab3c-7352bc861fbb', 'tennis-club', 'Tennis Club')
ON CONFLICT (id) DO NOTHING;

-- Club Memberships
INSERT INTO public.club_memberships (id, user_id, club_id, role) VALUES
('3b26126f-7f82-415d-a36e-846174eef46e', '1a09417b-320c-4978-a5f2-b5801c2b8242', '9093b60f-b027-44a0-a737-69b033762077', 'owner'),
('93db331d-56fa-408d-aa07-23d6598a2d42', '7c10223c-5106-48f3-ad16-c4eb18aed5c3', '9093b60f-b027-44a0-a737-69b033762077', 'admin'),
('d910cfd0-a1b7-467b-a5e7-21e2ae7481f6', 'e078424c-d34f-44ba-add3-7c313a836f8d', '9093b60f-b027-44a0-a737-69b033762077', 'coach'),
('3f063993-099e-4d73-a1c1-d4d9dfde8e0e', '6790ccd9-c850-4a6b-a7a3-7b6d2b6b8dc4', '9093b60f-b027-44a0-a737-69b033762077', 'member'),
('7e2a0b72-fa77-4729-a589-bb79f2db5bdf', '4f0f0096-44d6-4011-addb-4dd72195bcc5', '9093b60f-b027-44a0-a737-69b033762077', 'parent'),
('7200b2f2-4579-44a4-ac17-4095ef95c926', '1a09417b-320c-4978-a5f2-b5801c2b8242', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', 'owner'),
('6e001464-53fa-4661-a085-f8f024626692', '7c10223c-5106-48f3-ad16-c4eb18aed5c3', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', 'admin'),
('61ac9483-23f6-429f-a32c-e5eaf9bbf249', 'e078424c-d34f-44ba-add3-7c313a836f8d', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', 'coach'),
('76a5e220-d0c3-4eb4-a258-61cb839740bc', '6790ccd9-c850-4a6b-a7a3-7b6d2b6b8dc4', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', 'member'),
('4ad628a7-2c89-47ad-ad19-a54262d1413c', '4f0f0096-44d6-4011-addb-4dd72195bcc5', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', 'parent')
ON CONFLICT (id) DO NOTHING;

-- Teams
INSERT INTO public.teams_groups (id, club_id, name, type) VALUES
('20e11ec1-2e63-47de-aae0-2580042fdb6e', '9093b60f-b027-44a0-a737-69b033762077', 'U12', 'team'),
('704931de-d0d9-41a3-a948-dc9fd9be0629', '9093b60f-b027-44a0-a737-69b033762077', 'U14', 'team'),
('7a045772-694c-4df1-a47b-636eaa4b2e11', '9093b60f-b027-44a0-a737-69b033762077', 'U18', 'team'),
('5394f7a8-c1ce-43b8-a880-51c546cdca55', '9093b60f-b027-44a0-a737-69b033762077', 'Seniors', 'team'),
('1b0fdd76-8958-49ef-a8f6-e51715ad40cd', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', 'Juniors', 'team'),
('6bb19d5e-ec27-458b-adc9-fe1e2099ba9a', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', 'Adults', 'team')
ON CONFLICT (id) DO NOTHING;

-- Members
INSERT INTO public.members (id, club_id, user_id, first_name, last_name, email, status) VALUES
('2813b76e-0524-4796-a3e3-e932938a427b', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player1', 'DemoFC', 'player1@demofc.test', 'active'),
('c10848b5-350b-4d31-a488-ff03cd9c579b', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player2', 'DemoFC', 'player2@demofc.test', 'active'),
('84ffef3a-40bf-4339-a405-b9d27b8e8d30', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player3', 'DemoFC', 'player3@demofc.test', 'active'),
('a0c7822e-27b8-4861-a657-88e90e6af31d', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player4', 'DemoFC', 'player4@demofc.test', 'active'),
('a891fe10-a0e5-4177-acbe-5f5ae6ac2e66', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player5', 'DemoFC', 'player5@demofc.test', 'active'),
('a1d6b7f5-9ce6-4506-a42e-edce9bd70bdd', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player6', 'DemoFC', 'player6@demofc.test', 'active'),
('f7927898-0d4b-4c94-a71b-72e10e3075f5', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player7', 'DemoFC', 'player7@demofc.test', 'active'),
('bbdafc81-9546-4565-a835-c91171ff1c15', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player8', 'DemoFC', 'player8@demofc.test', 'active'),
('441dd17a-b738-4d69-a521-a5247c331ca3', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player9', 'DemoFC', 'player9@demofc.test', 'active'),
('2a7c4dd0-0169-408c-a1f1-2ed6bf9a0820', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player10', 'DemoFC', 'player10@demofc.test', 'active'),
('51afd7a2-b268-47a6-a3bc-820a7f78c75b', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player11', 'DemoFC', 'player11@demofc.test', 'active'),
('9c2943e9-42e1-4ff7-aee1-86955988eb35', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player12', 'DemoFC', 'player12@demofc.test', 'active'),
('471c36d3-de53-4648-af87-7788fc1f4cde', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player13', 'DemoFC', 'player13@demofc.test', 'active'),
('4e327a5d-1370-45d7-a9da-d197be84fe54', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player14', 'DemoFC', 'player14@demofc.test', 'active'),
('b92bebc4-afe3-4019-a47b-1c95d3ad26cd', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player15', 'DemoFC', 'player15@demofc.test', 'active'),
('91a5ade0-aefe-4f64-ae07-5d28749020cb', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player16', 'DemoFC', 'player16@demofc.test', 'active'),
('d843d098-d314-4973-a964-c03d74f089a6', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player17', 'DemoFC', 'player17@demofc.test', 'active'),
('f104233b-f80f-41fb-afeb-235000703a13', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player18', 'DemoFC', 'player18@demofc.test', 'active'),
('6cdefb78-059f-4938-aa45-d8a26f2265a2', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player19', 'DemoFC', 'player19@demofc.test', 'active'),
('01b32572-22b7-4e20-a00d-cc424b9610ee', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player20', 'DemoFC', 'player20@demofc.test', 'active'),
('a8e5637c-128c-4fb7-a1ff-0ff925f5d056', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player21', 'DemoFC', 'player21@demofc.test', 'active'),
('7b566ed0-ef8b-48af-a3fb-81da2c48df8c', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player22', 'DemoFC', 'player22@demofc.test', 'active'),
('2eb0b575-5fb0-4121-a8cf-387f47cfdeed', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player23', 'DemoFC', 'player23@demofc.test', 'active'),
('8adcecc6-0273-4be6-ae8f-ecdce72d0a93', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player24', 'DemoFC', 'player24@demofc.test', 'active'),
('08a93be1-fb7e-49c5-a94a-5ffe2e0b1b33', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player25', 'DemoFC', 'player25@demofc.test', 'active'),
('e3ed3d14-f7a2-4c75-a2e7-08602e96e925', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player26', 'DemoFC', 'player26@demofc.test', 'active'),
('bb257d8e-9521-448e-ae5b-0d4c58155196', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player27', 'DemoFC', 'player27@demofc.test', 'active'),
('076955d7-f73d-4696-a5cd-3bc156f7455e', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player28', 'DemoFC', 'player28@demofc.test', 'active'),
('b98b0096-4402-485e-adfa-5dfd1dc58fcf', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player29', 'DemoFC', 'player29@demofc.test', 'active'),
('88d40507-b260-4610-a75e-7d80c79206ea', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player30', 'DemoFC', 'player30@demofc.test', 'active'),
('c72f04e7-559c-4285-a13d-723af054bf52', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player31', 'DemoFC', 'player31@demofc.test', 'active'),
('a7456390-e33b-4756-abf7-f3b85dc5405c', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player32', 'DemoFC', 'player32@demofc.test', 'active'),
('7f06d39e-85fa-4eab-a680-24ac5bdd3f3e', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player33', 'DemoFC', 'player33@demofc.test', 'active'),
('696494d7-2102-485b-a9fb-0faf8ee568f7', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player34', 'DemoFC', 'player34@demofc.test', 'active'),
('a72154fc-b3c0-4344-af71-1930736b2aba', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player35', 'DemoFC', 'player35@demofc.test', 'active'),
('63b5ddd7-59c1-4b5c-a399-b66841816009', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player36', 'DemoFC', 'player36@demofc.test', 'active'),
('548d0077-0813-4130-a097-964b0295a71e', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player37', 'DemoFC', 'player37@demofc.test', 'active'),
('02142c80-c82d-4dbd-ac31-7551235ed69a', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player38', 'DemoFC', 'player38@demofc.test', 'active'),
('d33f1a5e-0502-45b6-adaa-6425173a27fe', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player39', 'DemoFC', 'player39@demofc.test', 'active'),
('ea379dee-8bd7-44f0-a899-2c5cd19e36f5', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player40', 'DemoFC', 'player40@demofc.test', 'active'),
('56eb51a9-eea6-4aff-a31f-85c78dd77a1a', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player41', 'DemoFC', 'player41@demofc.test', 'active'),
('f047bb64-4e53-4831-a684-41ea8121c1b7', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player42', 'DemoFC', 'player42@demofc.test', 'active'),
('c014ce79-2e88-46d8-ac37-dad7394c55f4', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player43', 'DemoFC', 'player43@demofc.test', 'active'),
('51bc737a-9e0f-4185-a997-a57ca012223a', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player44', 'DemoFC', 'player44@demofc.test', 'active'),
('13872ad8-95b5-46e8-a9d3-f09356282085', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player45', 'DemoFC', 'player45@demofc.test', 'active'),
('5847596e-dbc6-4f84-aa71-6faf57a5c890', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player46', 'DemoFC', 'player46@demofc.test', 'active'),
('a011151e-7072-44f5-a24c-7c2e13a4b55f', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player47', 'DemoFC', 'player47@demofc.test', 'active'),
('8b0c0280-54a4-431a-a1a2-9fe32761a591', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player48', 'DemoFC', 'player48@demofc.test', 'active'),
('ba46c8c1-111f-4de1-a99e-fdb36073f4a6', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player49', 'DemoFC', 'player49@demofc.test', 'active'),
('108fe048-ffe3-47e8-a83f-f7b3d39335ad', '9093b60f-b027-44a0-a737-69b033762077', NULL, 'Player50', 'DemoFC', 'player50@demofc.test', 'active'),
('f0575a96-db75-42fd-a7eb-55e31d524dde', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player1', 'Tennis', 'player1@tennis.test', 'active'),
('653eaa8f-6ecd-4049-a5fc-f8260e0009ee', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player2', 'Tennis', 'player2@tennis.test', 'active'),
('c2bc3422-9875-466c-a2db-31e57f19ce13', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player3', 'Tennis', 'player3@tennis.test', 'active'),
('df2c2e65-85dc-41f2-ad07-be7cef401338', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player4', 'Tennis', 'player4@tennis.test', 'active'),
('8d0aecf3-33f9-4d15-a9c0-2c65e4914abd', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player5', 'Tennis', 'player5@tennis.test', 'active'),
('3ea97cd0-03fa-42e3-afc8-2c206abd29e1', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player6', 'Tennis', 'player6@tennis.test', 'active'),
('4e5e8149-851e-474c-af4d-b40c93510aeb', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player7', 'Tennis', 'player7@tennis.test', 'active'),
('abc38c75-8afa-42ca-a905-c51d1b6f8d95', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player8', 'Tennis', 'player8@tennis.test', 'active'),
('c9830939-ea4b-4efa-acc2-28bb7b94f667', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player9', 'Tennis', 'player9@tennis.test', 'active'),
('830997a6-de2b-44e4-adb3-879ca4ae1655', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player10', 'Tennis', 'player10@tennis.test', 'active'),
('a27464fe-ba53-4da2-a537-0dbc9a770df9', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player11', 'Tennis', 'player11@tennis.test', 'active'),
('9c02c843-c9ca-4c0f-ab55-baac2acd632a', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player12', 'Tennis', 'player12@tennis.test', 'active'),
('61163edc-b60f-403c-a856-30838420fb30', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player13', 'Tennis', 'player13@tennis.test', 'active'),
('896aeddf-78f9-4b5b-a98b-90ca35a1152c', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player14', 'Tennis', 'player14@tennis.test', 'active'),
('a0940b32-0f0d-4db3-a00e-6f72a553f5b1', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player15', 'Tennis', 'player15@tennis.test', 'active'),
('b8652192-918c-4419-a3f5-5b197dc2fa86', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player16', 'Tennis', 'player16@tennis.test', 'active'),
('5f51433b-5192-4297-ad66-3336d8b59d36', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player17', 'Tennis', 'player17@tennis.test', 'active'),
('ce2c4481-8d8b-4cc7-ad7b-2ed975b33dd2', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player18', 'Tennis', 'player18@tennis.test', 'active'),
('c9d305c3-7e66-45e3-aad8-54fb8f4a5737', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player19', 'Tennis', 'player19@tennis.test', 'active'),
('8e50321e-15b4-48da-a1ae-40c73452f41d', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player20', 'Tennis', 'player20@tennis.test', 'active'),
('09669816-1f86-48b7-a0aa-1b4133d267f9', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player21', 'Tennis', 'player21@tennis.test', 'active'),
('f4b1028b-236c-4982-a039-fd4a2dd1e085', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player22', 'Tennis', 'player22@tennis.test', 'active'),
('0a03e2fb-3b41-467d-a9a9-f51bc6f4b3b3', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player23', 'Tennis', 'player23@tennis.test', 'active'),
('aa25a8c6-99e3-4a9b-a740-b639ec6969a3', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player24', 'Tennis', 'player24@tennis.test', 'active'),
('da8236d5-8560-4038-a6be-b11a89e822c2', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player25', 'Tennis', 'player25@tennis.test', 'active'),
('cf16faa0-0d10-48b2-a38c-a0d265afd70a', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player26', 'Tennis', 'player26@tennis.test', 'active'),
('655d8ceb-b388-4a62-a58b-fadb38bd94a8', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player27', 'Tennis', 'player27@tennis.test', 'active'),
('e2304783-8e79-4fb7-a15b-dc88a5383a45', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player28', 'Tennis', 'player28@tennis.test', 'active'),
('c45fd370-3f3b-4571-a3ca-e6477b2c1d94', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player29', 'Tennis', 'player29@tennis.test', 'active'),
('a0630b39-5e29-4b9d-a44c-c7c9ef5a7c90', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', NULL, 'Player30', 'Tennis', 'player30@tennis.test', 'active'),
('e4fffeb0-5b11-4217-aeed-9139ddd865b0', '9093b60f-b027-44a0-a737-69b033762077', '6790ccd9-c850-4a6b-a7a3-7b6d2b6b8dc4', 'Member', 'User', 'member@demo.test', 'active'),
('85cadc82-33d1-4bc5-a368-1428f8c832d4', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', '6790ccd9-c850-4a6b-a7a3-7b6d2b6b8dc4', 'Member', 'User', 'member@demo.test', 'active')
ON CONFLICT (id) DO NOTHING;

-- Courses
INSERT INTO public.courses (id, club_id, name, fee) VALUES
('d827fb94-ef57-4694-ad64-b9560ce02b1e', '9093b60f-b027-44a0-a737-69b033762077', 'Beginner Soccer', 5000),
('43d8482e-83e6-4f96-a8e0-36ada06aa01c', '9093b60f-b027-44a0-a737-69b033762077', 'Advanced Tactics', 7500),
('9eceb078-7d90-4c54-a3a9-d157651bd752', '9093b60f-b027-44a0-a737-69b033762077', 'Goalkeeper Training', 6000),
('33da1cf7-5e25-455f-a0a7-20f6f1771769', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', 'Tennis 101', 8000),
('1efcfd4d-9260-48ca-ae09-76c721a38884', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', 'Pro Serve Clinic', 10000)
ON CONFLICT (id) DO NOTHING;

-- Events
INSERT INTO public.events (id, club_id, course_id, name, start_date, end_date) VALUES
('bacc49de-ed60-4f52-a774-1f2088032a4f', '9093b60f-b027-44a0-a737-69b033762077', '43d8482e-83e6-4f96-a8e0-36ada06aa01c', 'Training Session 1', now() + interval '1 days', now() + interval '1 days' + interval '2 hours'),
('8246e1de-cd7d-48f4-a9d0-4412db6ca115', '9093b60f-b027-44a0-a737-69b033762077', '9eceb078-7d90-4c54-a3a9-d157651bd752', 'Training Session 2', now() + interval '2 days', now() + interval '2 days' + interval '2 hours'),
('404dd9cd-1ead-4c3c-a442-ee5cfdc4fa2e', '9093b60f-b027-44a0-a737-69b033762077', 'd827fb94-ef57-4694-ad64-b9560ce02b1e', 'Training Session 3', now() + interval '3 days', now() + interval '3 days' + interval '2 hours'),
('5f3d6873-8413-4135-a34a-e110c2528665', '9093b60f-b027-44a0-a737-69b033762077', '43d8482e-83e6-4f96-a8e0-36ada06aa01c', 'Training Session 4', now() + interval '4 days', now() + interval '4 days' + interval '2 hours'),
('27ce1ebc-1339-4c7f-aef3-54e42be4032d', '9093b60f-b027-44a0-a737-69b033762077', '9eceb078-7d90-4c54-a3a9-d157651bd752', 'Training Session 5', now() + interval '5 days', now() + interval '5 days' + interval '2 hours'),
('f80280d7-f5cd-4370-a8ff-958d11bedec0', '9093b60f-b027-44a0-a737-69b033762077', 'd827fb94-ef57-4694-ad64-b9560ce02b1e', 'Training Session 6', now() + interval '6 days', now() + interval '6 days' + interval '2 hours'),
('a46f60a6-35d1-4461-a6b8-3724939654bc', '9093b60f-b027-44a0-a737-69b033762077', '43d8482e-83e6-4f96-a8e0-36ada06aa01c', 'Training Session 7', now() + interval '7 days', now() + interval '7 days' + interval '2 hours'),
('1882f4eb-5cd5-47ad-a952-5d1efeb77e73', '9093b60f-b027-44a0-a737-69b033762077', '9eceb078-7d90-4c54-a3a9-d157651bd752', 'Training Session 8', now() + interval '8 days', now() + interval '8 days' + interval '2 hours'),
('83a4ba15-92c1-41ee-af1a-fdf59b3e5ae4', '9093b60f-b027-44a0-a737-69b033762077', 'd827fb94-ef57-4694-ad64-b9560ce02b1e', 'Training Session 9', now() + interval '9 days', now() + interval '9 days' + interval '2 hours'),
('8befd72f-44f1-42e6-acd0-ac35af8202ca', '9093b60f-b027-44a0-a737-69b033762077', '43d8482e-83e6-4f96-a8e0-36ada06aa01c', 'Training Session 10', now() + interval '10 days', now() + interval '10 days' + interval '2 hours'),
('1f741c42-d678-4b74-af70-33691f6f593a', '9093b60f-b027-44a0-a737-69b033762077', '9eceb078-7d90-4c54-a3a9-d157651bd752', 'Training Session 11', now() + interval '11 days', now() + interval '11 days' + interval '2 hours'),
('8cea0cf8-de80-4ba0-a949-ab0ca67d7d34', '9093b60f-b027-44a0-a737-69b033762077', 'd827fb94-ef57-4694-ad64-b9560ce02b1e', 'Training Session 12', now() + interval '12 days', now() + interval '12 days' + interval '2 hours'),
('7fffe779-f1c7-4bfc-ad0f-e848ef0c963f', '9093b60f-b027-44a0-a737-69b033762077', '43d8482e-83e6-4f96-a8e0-36ada06aa01c', 'Training Session 13', now() + interval '13 days', now() + interval '13 days' + interval '2 hours'),
('3cd17681-c7bb-4e9b-ac55-7d276419e1f4', '9093b60f-b027-44a0-a737-69b033762077', '9eceb078-7d90-4c54-a3a9-d157651bd752', 'Training Session 14', now() + interval '14 days', now() + interval '14 days' + interval '2 hours'),
('1c57f84a-2682-44dd-ac1a-cb1731671c60', '9093b60f-b027-44a0-a737-69b033762077', 'd827fb94-ef57-4694-ad64-b9560ce02b1e', 'Training Session 15', now() + interval '15 days', now() + interval '15 days' + interval '2 hours'),
('24b54913-b8ba-40d0-a74b-10575971d41b', '9093b60f-b027-44a0-a737-69b033762077', '43d8482e-83e6-4f96-a8e0-36ada06aa01c', 'Training Session 16', now() + interval '16 days', now() + interval '16 days' + interval '2 hours'),
('4cbfee2d-c05d-43c6-aed8-6c82edf9d089', '9093b60f-b027-44a0-a737-69b033762077', '9eceb078-7d90-4c54-a3a9-d157651bd752', 'Training Session 17', now() + interval '17 days', now() + interval '17 days' + interval '2 hours'),
('3086096a-c81d-4da9-abf4-9586562e73bc', '9093b60f-b027-44a0-a737-69b033762077', 'd827fb94-ef57-4694-ad64-b9560ce02b1e', 'Training Session 18', now() + interval '18 days', now() + interval '18 days' + interval '2 hours'),
('b49b7c86-df54-4244-a5ae-c1ce9b8b33da', '9093b60f-b027-44a0-a737-69b033762077', '43d8482e-83e6-4f96-a8e0-36ada06aa01c', 'Training Session 19', now() + interval '19 days', now() + interval '19 days' + interval '2 hours'),
('f9e48f11-0727-4e1d-acf5-134369ec0b9e', '9093b60f-b027-44a0-a737-69b033762077', '9eceb078-7d90-4c54-a3a9-d157651bd752', 'Training Session 20', now() + interval '20 days', now() + interval '20 days' + interval '2 hours'),
('feae5067-0f3f-4894-a0b2-49461dc582b1', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', '1efcfd4d-9260-48ca-ae09-76c721a38884', 'Clinic Session 1', now() + interval '1 days', now() + interval '1 days' + interval '2 hours'),
('db209ee8-73d8-4d81-a283-28f2804357f3', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', '33da1cf7-5e25-455f-a0a7-20f6f1771769', 'Clinic Session 2', now() + interval '2 days', now() + interval '2 days' + interval '2 hours'),
('fa1f2b27-7c67-4e0c-ac16-32a7731bfe72', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', '1efcfd4d-9260-48ca-ae09-76c721a38884', 'Clinic Session 3', now() + interval '3 days', now() + interval '3 days' + interval '2 hours'),
('34bddb20-0da3-4490-a675-abcd865c8ac8', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', '33da1cf7-5e25-455f-a0a7-20f6f1771769', 'Clinic Session 4', now() + interval '4 days', now() + interval '4 days' + interval '2 hours'),
('d0fca80e-3fa2-45e9-a69f-ecc95ff1c52f', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', '1efcfd4d-9260-48ca-ae09-76c721a38884', 'Clinic Session 5', now() + interval '5 days', now() + interval '5 days' + interval '2 hours'),
('3f407b6e-0ee4-431b-a966-f7e7e442e1f6', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', '33da1cf7-5e25-455f-a0a7-20f6f1771769', 'Clinic Session 6', now() + interval '6 days', now() + interval '6 days' + interval '2 hours'),
('fd76a79a-8abd-4fb7-acdd-d3ad4e0b7076', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', '1efcfd4d-9260-48ca-ae09-76c721a38884', 'Clinic Session 7', now() + interval '7 days', now() + interval '7 days' + interval '2 hours'),
('548708cd-f538-456d-a126-c59136104948', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', '33da1cf7-5e25-455f-a0a7-20f6f1771769', 'Clinic Session 8', now() + interval '8 days', now() + interval '8 days' + interval '2 hours'),
('4b82833b-662b-43bb-ad22-9b6edb0416b2', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', '1efcfd4d-9260-48ca-ae09-76c721a38884', 'Clinic Session 9', now() + interval '9 days', now() + interval '9 days' + interval '2 hours'),
('bba563a4-cad6-416a-a8d2-9ea0de2b27c7', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', '33da1cf7-5e25-455f-a0a7-20f6f1771769', 'Clinic Session 10', now() + interval '10 days', now() + interval '10 days' + interval '2 hours')
ON CONFLICT (id) DO NOTHING;

-- Registrations
INSERT INTO public.registrations (id, event_id, member_id) VALUES
('0e75e75e-85ca-4f37-ac27-a635ed3e703c', 'bacc49de-ed60-4f52-a774-1f2088032a4f', '2813b76e-0524-4796-a3e3-e932938a427b'),
('e7a0290b-9a43-4c0c-afdb-52e34fec4d4a', 'bacc49de-ed60-4f52-a774-1f2088032a4f', 'c10848b5-350b-4d31-a488-ff03cd9c579b'),
('f882b350-5472-42b4-af62-457d577e13e6', 'bacc49de-ed60-4f52-a774-1f2088032a4f', '84ffef3a-40bf-4339-a405-b9d27b8e8d30'),
('6324a2c9-e698-4027-afa9-84bfe25f2347', 'bacc49de-ed60-4f52-a774-1f2088032a4f', 'a0c7822e-27b8-4861-a657-88e90e6af31d'),
('8b971b94-5332-47ac-aded-3e12003c0535', 'bacc49de-ed60-4f52-a774-1f2088032a4f', 'a891fe10-a0e5-4177-acbe-5f5ae6ac2e66'),
('da1f55b5-c71a-4dc1-aa76-02c6dfc0111b', 'bacc49de-ed60-4f52-a774-1f2088032a4f', 'a1d6b7f5-9ce6-4506-a42e-edce9bd70bdd'),
('c88679c8-d775-4bb8-af1a-c8d08dc1591f', 'bacc49de-ed60-4f52-a774-1f2088032a4f', 'f7927898-0d4b-4c94-a71b-72e10e3075f5'),
('3e3e72a0-6d2e-46e8-a8cc-043dcf0ea8c6', 'bacc49de-ed60-4f52-a774-1f2088032a4f', 'bbdafc81-9546-4565-a835-c91171ff1c15'),
('f49bb999-436d-4b4a-aecf-9e711713208a', 'bacc49de-ed60-4f52-a774-1f2088032a4f', '441dd17a-b738-4d69-a521-a5247c331ca3'),
('319da65c-754a-4700-a35c-3912f39bf020', 'bacc49de-ed60-4f52-a774-1f2088032a4f', '2a7c4dd0-0169-408c-a1f1-2ed6bf9a0820')
ON CONFLICT (id) DO NOTHING;

-- Invoices
INSERT INTO public.invoices (id, club_id, member_id, reference_number, amount, status) VALUES
('bd6940e5-df44-4ab9-a6cd-4914acf85411', '9093b60f-b027-44a0-a737-69b033762077', '2813b76e-0524-4796-a3e3-e932938a427b', 'INV-DFC-1000', 5000, 'paid'),
('4b0a2e1d-8b93-48e9-a500-1a12fba94393', '9093b60f-b027-44a0-a737-69b033762077', 'c10848b5-350b-4d31-a488-ff03cd9c579b', 'INV-DFC-1001', 5000, 'sent'),
('b6bcea04-4e22-471d-a991-847618f58ade', '9093b60f-b027-44a0-a737-69b033762077', '84ffef3a-40bf-4339-a405-b9d27b8e8d30', 'INV-DFC-1002', 5000, 'paid'),
('9be2b50d-37b2-4e6d-a90c-129b780052e7', '9093b60f-b027-44a0-a737-69b033762077', 'a0c7822e-27b8-4861-a657-88e90e6af31d', 'INV-DFC-1003', 5000, 'sent'),
('a2f31017-a65f-4be5-af23-672a1dd1cf28', '9093b60f-b027-44a0-a737-69b033762077', 'a891fe10-a0e5-4177-acbe-5f5ae6ac2e66', 'INV-DFC-1004', 5000, 'paid')
ON CONFLICT (id) DO NOTHING;

-- Invoice Items
INSERT INTO public.invoice_items (id, invoice_id, description, quantity, unit_price) VALUES
('37b4e27a-8857-4c93-aa0c-327545341e1f', 'bd6940e5-df44-4ab9-a6cd-4914acf85411', 'Monthly Membership', 1, 5000),
('3cd7fa4f-5c34-48e7-ac7b-94647c0bbd3b', '4b0a2e1d-8b93-48e9-a500-1a12fba94393', 'Monthly Membership', 1, 5000),
('51eb00bc-47d8-4cc1-abc7-965e548ea5f9', 'b6bcea04-4e22-471d-a991-847618f58ade', 'Monthly Membership', 1, 5000),
('3a289c58-60da-417b-ab0d-85c4a23cb51c', '9be2b50d-37b2-4e6d-a90c-129b780052e7', 'Monthly Membership', 1, 5000),
('0e99cd74-c0dd-4b0a-adb5-1d5a7244dd27', 'a2f31017-a65f-4be5-af23-672a1dd1cf28', 'Monthly Membership', 1, 5000)
ON CONFLICT (id) DO NOTHING;

-- Payments
INSERT INTO public.payments (id, invoice_id, amount, method) VALUES
('1a461e46-4ac4-4f90-a425-156d5c4080ef', 'bd6940e5-df44-4ab9-a6cd-4914acf85411', 5000, 'stripe'),
('786c5635-083a-43ab-a000-8f75e6629abe', 'b6bcea04-4e22-471d-a991-847618f58ade', 5000, 'stripe'),
('c1193ccb-4def-405f-a8c4-35eee2c762d4', 'a2f31017-a65f-4be5-af23-672a1dd1cf28', 5000, 'stripe')
ON CONFLICT (id) DO NOTHING;

-- Attendance Sessions
INSERT INTO public.attendance_sessions (id, event_id, club_id, date, status) VALUES
('b8849dad-8886-42fa-a6ee-e0d601ca1663', 'bacc49de-ed60-4f52-a774-1f2088032a4f', '9093b60f-b027-44a0-a737-69b033762077', current_date + interval '0 days', 'completed'),
('c897c7a2-97c0-4853-ad55-b2bfcc3bcffc', '8246e1de-cd7d-48f4-a9d0-4412db6ca115', '9093b60f-b027-44a0-a737-69b033762077', current_date + interval '1 days', 'completed'),
('b2b9c79c-0216-402b-a6cc-e8c73f8aed78', '404dd9cd-1ead-4c3c-a442-ee5cfdc4fa2e', '9093b60f-b027-44a0-a737-69b033762077', current_date + interval '2 days', 'completed'),
('ab16b543-e307-407a-ae3e-00f1b5bbca3b', '5f3d6873-8413-4135-a34a-e110c2528665', '9093b60f-b027-44a0-a737-69b033762077', current_date + interval '3 days', 'completed'),
('d73ff82d-e1c8-4a63-add5-68387c2e89ef', '27ce1ebc-1339-4c7f-aef3-54e42be4032d', '9093b60f-b027-44a0-a737-69b033762077', current_date + interval '4 days', 'completed')
ON CONFLICT (id) DO NOTHING;

-- Attendance Records
INSERT INTO public.attendance_records (id, session_id, member_id, status) VALUES
('0c1bfbef-14f2-45fe-ab8c-be84683341d7', 'b8849dad-8886-42fa-a6ee-e0d601ca1663', '2813b76e-0524-4796-a3e3-e932938a427b', 'present'),
('8f41fe0c-c493-4d78-adec-cbfaf87e51c4', 'b8849dad-8886-42fa-a6ee-e0d601ca1663', 'c10848b5-350b-4d31-a488-ff03cd9c579b', 'absent'),
('5d575e92-3342-4ee6-a125-2db4e66fb7c5', 'b8849dad-8886-42fa-a6ee-e0d601ca1663', '84ffef3a-40bf-4339-a405-b9d27b8e8d30', 'present'),
('a61b9786-990b-4c95-a186-1597bf12e54c', 'b8849dad-8886-42fa-a6ee-e0d601ca1663', 'a0c7822e-27b8-4861-a657-88e90e6af31d', 'absent'),
('77731882-875b-4d71-aecf-7aaa930138e6', 'b8849dad-8886-42fa-a6ee-e0d601ca1663', 'a891fe10-a0e5-4177-acbe-5f5ae6ac2e66', 'present'),
('7bffb712-8a69-411b-abed-3a6bd6180cf0', 'c897c7a2-97c0-4853-ad55-b2bfcc3bcffc', '2813b76e-0524-4796-a3e3-e932938a427b', 'present'),
('3256b7e4-323e-4588-a00f-4e011cb9875d', 'c897c7a2-97c0-4853-ad55-b2bfcc3bcffc', 'c10848b5-350b-4d31-a488-ff03cd9c579b', 'absent'),
('f46c0afc-bc9b-4411-aecf-b605adac7ff8', 'c897c7a2-97c0-4853-ad55-b2bfcc3bcffc', '84ffef3a-40bf-4339-a405-b9d27b8e8d30', 'present'),
('9c7294d6-49bb-40d2-aa06-4f952708c351', 'c897c7a2-97c0-4853-ad55-b2bfcc3bcffc', 'a0c7822e-27b8-4861-a657-88e90e6af31d', 'absent'),
('c61ab548-1b31-403d-a1e0-1385b3f22a3d', 'c897c7a2-97c0-4853-ad55-b2bfcc3bcffc', 'a891fe10-a0e5-4177-acbe-5f5ae6ac2e66', 'present'),
('2ce4e019-7b42-43a6-a124-dd7b8bae1cc1', 'b2b9c79c-0216-402b-a6cc-e8c73f8aed78', '2813b76e-0524-4796-a3e3-e932938a427b', 'present'),
('c0461078-db12-43c2-a6ec-f0e3c3894568', 'b2b9c79c-0216-402b-a6cc-e8c73f8aed78', 'c10848b5-350b-4d31-a488-ff03cd9c579b', 'absent'),
('2d891ecf-8703-4bb2-a4b1-814c6f53cf59', 'b2b9c79c-0216-402b-a6cc-e8c73f8aed78', '84ffef3a-40bf-4339-a405-b9d27b8e8d30', 'present'),
('c3165543-70a2-4a66-aa99-0280f9e0cb35', 'b2b9c79c-0216-402b-a6cc-e8c73f8aed78', 'a0c7822e-27b8-4861-a657-88e90e6af31d', 'absent'),
('ee86bd76-8dae-4f42-a737-a410dcf0b690', 'b2b9c79c-0216-402b-a6cc-e8c73f8aed78', 'a891fe10-a0e5-4177-acbe-5f5ae6ac2e66', 'present'),
('28fc5cc3-221f-4f18-a095-6f81389fac20', 'ab16b543-e307-407a-ae3e-00f1b5bbca3b', '2813b76e-0524-4796-a3e3-e932938a427b', 'present'),
('9b573094-81a6-4b1c-a99e-866f03dfadb5', 'ab16b543-e307-407a-ae3e-00f1b5bbca3b', 'c10848b5-350b-4d31-a488-ff03cd9c579b', 'absent'),
('9892a7d5-614b-40da-a41d-a47320392d1c', 'ab16b543-e307-407a-ae3e-00f1b5bbca3b', '84ffef3a-40bf-4339-a405-b9d27b8e8d30', 'present'),
('1108b7ee-dd67-4547-af56-c002c200211b', 'ab16b543-e307-407a-ae3e-00f1b5bbca3b', 'a0c7822e-27b8-4861-a657-88e90e6af31d', 'absent'),
('af21a05d-42a3-45f3-aeaa-2a52bab77e28', 'ab16b543-e307-407a-ae3e-00f1b5bbca3b', 'a891fe10-a0e5-4177-acbe-5f5ae6ac2e66', 'present'),
('732ac2a6-cbb2-44ab-a396-719e66ad8afd', 'd73ff82d-e1c8-4a63-add5-68387c2e89ef', '2813b76e-0524-4796-a3e3-e932938a427b', 'present'),
('557c300b-28f5-473d-aa52-013003dbc22a', 'd73ff82d-e1c8-4a63-add5-68387c2e89ef', 'c10848b5-350b-4d31-a488-ff03cd9c579b', 'absent'),
('121ad6c0-5786-4bb7-af49-0b870f0b593e', 'd73ff82d-e1c8-4a63-add5-68387c2e89ef', '84ffef3a-40bf-4339-a405-b9d27b8e8d30', 'present'),
('07e9874f-3e33-4239-ad72-fa53fe0eecea', 'd73ff82d-e1c8-4a63-add5-68387c2e89ef', 'a0c7822e-27b8-4861-a657-88e90e6af31d', 'absent'),
('4e0510b2-9ca1-4367-afe9-c3dc9dcb8b20', 'd73ff82d-e1c8-4a63-add5-68387c2e89ef', 'a891fe10-a0e5-4177-acbe-5f5ae6ac2e66', 'present')
ON CONFLICT (id) DO NOTHING;

-- Announcements
INSERT INTO public.announcements (id, club_id, author_id, title, body) VALUES
('4164ba47-1528-4e3a-a85c-521744722d96', '9093b60f-b027-44a0-a737-69b033762077', '1a09417b-320c-4978-a5f2-b5801c2b8242', 'Welcome to Demo FC', 'We are glad to have you here.'),
('e48c5913-57de-4b9b-a1df-9c6f49a2b317', '6cf797bb-79c1-4843-ab3c-7352bc861fbb', '1a09417b-320c-4978-a5f2-b5801c2b8242', 'Welcome to Tennis Club', 'Enjoy your time on the court.')
ON CONFLICT (id) DO NOTHING;

