"""Runs each sample answer against the seed data and writes questions.js."""
import sqlite3, json, pathlib
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE guilds(id INT, name TEXT, city TEXT);
CREATE TABLE players(id INT, name TEXT, guild_id INT, coins INT);
CREATE TABLE games(id INT, title TEXT, genre TEXT, price INT);
CREATE TABLE plays(id INT, player_id INT, game_id INT, score INT, day INT);
INSERT INTO guilds VALUES (1,'Root Access','Bangkok'),(2,'Null Pointers','Khon Kaen'),(3,'Index Riders','Chiang Mai'),(4,'Deadlock','Phuket');
INSERT INTO players VALUES (1,'Mali',1,820),(2,'Ton',1,340),(3,'Pim',2,1250),(4,'Beam',2,90),(5,'Nok',3,610),(6,'Arthit',NULL,475),(7,'Fah',3,700),(8,'Krit',NULL,150);
INSERT INTO games VALUES (1,'Lava Leap','platform',40),(2,'Block Panic','puzzle',20),(3,'Star Drift','shooter',35),(4,'Tile Thief','puzzle',45),(5,'Moon Miner','platform',25),(6,'Rune Sort','puzzle',15);
INSERT INTO plays VALUES (1,1,1,900,1),(2,1,2,450,2),(3,1,3,1200,3),(4,2,1,650,1),(5,2,1,720,4),(6,3,2,980,2),(7,3,4,1100,3),(8,3,6,870,4),(9,3,1,1010,5),(10,4,3,300,2),(11,5,2,760,1),(12,5,5,840,3),(13,6,3,1350,5),(14,6,1,880,6),(15,7,2,990,2),(16,7,3,1150,3),(17,7,5,930,7),(18,1,5,1020,6);
""")
Q = [
# easy
("Roll call","ORDER BY","List every player's name and coins, richest first.","players","SELECT name, coins\nFROM players\nORDER BY coins DESC;"),
("Big wallets","WHERE","List the name and coins of players holding more than 500 coins, sorted by name.","players","SELECT name, coins\nFROM players\nWHERE coins > 500\nORDER BY name;"),
("Cheap puzzles","AND","Find puzzle games that cost less than 30. Show title and price, cheapest first.","games","SELECT title, price\nFROM games\nWHERE genre = 'puzzle' AND price < 30\nORDER BY price;"),
("Podium","LIMIT","Show the player_id and score of the three highest scores ever, best first.","plays","SELECT player_id, score\nFROM plays\nORDER BY score DESC\nLIMIT 3;"),
("Lone wolves","IS NULL","List the names of players who belong to no guild, sorted by name.","players","SELECT name\nFROM players\nWHERE guild_id IS NULL\nORDER BY name;"),
# medium
("Guild tags","JOIN","Show each player's name beside their guild's name as guild. Skip players without a guild. Sort by player name.","players guilds","SELECT p.name, g.name AS guild\nFROM players p\nJOIN guilds g ON g.id = p.guild_id\nORDER BY p.name;"),
("Shelf prices","GROUP BY","For each genre, show the number of games as games and the highest price as top_price. Sort by genre.","games","SELECT genre, COUNT(*) AS games, MAX(price) AS top_price\nFROM games\nGROUP BY genre\nORDER BY genre;"),
("Crowded cabinets","HAVING","Find games played at least 4 times. Show title and the play count as plays, busiest first, then by title.","games plays","SELECT g.title, COUNT(*) AS plays\nFROM games g\nJOIN plays p ON p.game_id = g.id\nGROUP BY g.id, g.title\nHAVING COUNT(*) >= 4\nORDER BY plays DESC, g.title;"),
("Everyone counts","LEFT JOIN","Show every player's name and how many times they played as plays. Include players with zero. Most active first, then by name.","players plays","SELECT p.name, COUNT(s.id) AS plays\nFROM players p\nLEFT JOIN plays s ON s.player_id = p.id\nGROUP BY p.id, p.name\nORDER BY plays DESC, p.name;"),
("Ghost guild","Anti join","Find the name and city of every guild that has no players.","guilds players","SELECT g.name, g.city\nFROM guilds g\nLEFT JOIN players p ON p.guild_id = g.id\nWHERE p.id IS NULL;"),
# hard
("Above average","Subquery","List the name and coins of players who hold more than the average number of coins, richest first.","players","SELECT name, coins\nFROM players\nWHERE coins > (SELECT AVG(coins) FROM players)\nORDER BY coins DESC;"),
("Record holders","Derived table","For each game, show title, the record holder's name and their score. Sort by score, highest first.","games plays players","SELECT g.title, p.name, s.score\nFROM plays s\nJOIN (SELECT game_id, MAX(score) AS best FROM plays GROUP BY game_id) b\n  ON b.game_id = s.game_id AND b.best = s.score\nJOIN games g ON g.id = s.game_id\nJOIN players p ON p.id = s.player_id\nORDER BY s.score DESC;"),
("Puzzle dodgers","NOT EXISTS","List the names of players who have never played a puzzle game, sorted by name.","players plays games","SELECT p.name\nFROM players p\nWHERE NOT EXISTS (\n  SELECT 1 FROM plays s JOIN games g ON g.id = s.game_id\n  WHERE s.player_id = p.id AND g.genre = 'puzzle')\nORDER BY p.name;"),
("Score bands","CASE","Label each play gold (1000 or more), silver (800 to 999) or bronze. Show band and the number of plays as plays, most first.","plays","SELECT CASE WHEN score >= 1000 THEN 'gold'\n            WHEN score >= 800 THEN 'silver'\n            ELSE 'bronze' END AS band,\n       COUNT(*) AS plays\nFROM plays\nGROUP BY band\nORDER BY plays DESC;"),
("Guild war","CTE","Add up each guild's scores as total. Show the name and total of guilds above the average guild total, highest first. Ignore guilds with no plays.","guilds players plays","WITH t AS (\n  SELECT g.name, SUM(s.score) AS total\n  FROM guilds g\n  JOIN players p ON p.guild_id = g.id\n  JOIN plays s ON s.player_id = p.id\n  GROUP BY g.id, g.name)\nSELECT name, total\nFROM t\nWHERE total > (SELECT AVG(total) FROM t)\nORDER BY total DESC;"),
# boss
("Coin stack","SUM OVER","Show each player's name, coins and a running total of coins as running, adding players in id order.","players","SELECT name, coins, SUM(coins) OVER (ORDER BY id) AS running\nFROM players\nORDER BY id;"),
("Top two","DENSE_RANK","For each game, show the two best scores: title, score and place (1 or 2). Sort by title, then place.","games plays","SELECT title, score, place\nFROM (\n  SELECT g.title, s.score,\n         DENSE_RANK() OVER (PARTITION BY g.id ORDER BY s.score DESC) AS place\n  FROM plays s JOIN games g ON g.id = s.game_id) r\nWHERE place <= 2\nORDER BY title, place;"),
("Level up","LAG","Find plays where a player beat the score of their own previous play. Show name, day and the improvement as gain, biggest gain first.","players plays","SELECT name, day, gain\nFROM (\n  SELECT p.name, s.day,\n         s.score - LAG(s.score) OVER (PARTITION BY p.id ORDER BY s.day) AS gain\n  FROM plays s JOIN players p ON p.id = s.player_id) d\nWHERE gain > 0\nORDER BY gain DESC;"),
("Completionist","Division","Find the names of players who have played every puzzle game.","players plays games","SELECT p.name\nFROM players p\nJOIN plays s ON s.player_id = p.id\nJOIN games g ON g.id = s.game_id AND g.genre = 'puzzle'\nGROUP BY p.id, p.name\nHAVING COUNT(DISTINCT g.id) = (SELECT COUNT(*) FROM games WHERE genre = 'puzzle');"),
("Hot streak","Gaps and islands","Find each player's longest run of consecutive days played, as streak. Show name and streak for runs of 2 or more, longest first, then by name.","players plays","WITH d AS (\n  SELECT player_id, day - ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY day) AS grp\n  FROM plays),\nr AS (\n  SELECT player_id, COUNT(*) AS len FROM d GROUP BY player_id, grp)\nSELECT p.name, MAX(r.len) AS streak\nFROM r JOIN players p ON p.id = r.player_id\nGROUP BY p.id, p.name\nHAVING MAX(r.len) >= 2\nORDER BY streak DESC, p.name;"),
]
assert len(Q) == 20
out = []
for t, skill, text, tables, sql in Q:
    c = db.execute(sql); rows = c.fetchall(); cols = [d[0] for d in c.description]
    assert rows, t
    print(f"{t:18} {cols} {rows}")
    out.append(dict(t=t, skill=skill, text=text, tables=tables.split(), sql=sql, cols=cols, rows=rows))
schema = {n: [[c[1], c[2]] for c in db.execute(f"PRAGMA table_info({n})")] for n in ("players","guilds","games","plays")}
data = {n: db.execute(f"SELECT * FROM {n}").fetchall() for n in schema}
pathlib.Path("questions.js").write_text("const DATA = " + json.dumps(data) + ";\nconst SCHEMA = " + json.dumps(schema) + ";\nconst QUESTIONS = [\n" + ",\n".join(json.dumps(o) for o in out) + "\n];\n")
