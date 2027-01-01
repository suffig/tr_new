-- Spalten, die in Supabase von Hand dazukamen, und ein kleiner Bestand.
alter table players add if not exists fifa_version text;
alter table matches add if not exists fifa_version text;
alter table transactions add if not exists fifa_version text;
alter table finances add if not exists fifa_version text;
alter table bans add if not exists fifa_version text;
alter table spieler_des_spiels add if not exists fifa_version text;
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into finances(team,balance,debt,fifa_version) values('AEK',200000,0,'FC27'),('Real',1000000,4,'FC27');
insert into players(name,team,goals,value,fifa_version) values('Anton','AEK',5,2.5,'FC27'),('Bruno','Real',5,3,'FC27');
insert into bans(player_id,team,type,totalgames,fifa_version) values(1,'AEK','Rote Karte',3,'FC27');
