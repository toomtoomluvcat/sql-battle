CREATE TABLE guilds   (id int PRIMARY KEY, name text NOT NULL, town text NOT NULL);
CREATE TABLE heroes   (id int PRIMARY KEY, name text NOT NULL, class text NOT NULL, level int NOT NULL, gold int NOT NULL, guild_id int, home text NOT NULL);
CREATE TABLE items    (id int PRIMARY KEY, name text NOT NULL, kind text NOT NULL, price int NOT NULL, power int);
CREATE TABLE bags     (hero_id int NOT NULL, item_id int NOT NULL, qty int NOT NULL);
CREATE TABLE monsters (id int PRIMARY KEY, name text NOT NULL, species text NOT NULL, hp int NOT NULL, lair text NOT NULL, bounty int NOT NULL);
CREATE TABLE battles  (id int PRIMARY KEY, hero_id int NOT NULL, monster_id int NOT NULL, won boolean NOT NULL, damage int NOT NULL, day int NOT NULL);
