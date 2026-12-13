"""
Who is in each hand-picked pool, and where the list comes from. build_pools.py reads this;
the pool files are only its output.

Names are Basketball-Reference's (accents optional). A name two players share takes the one
who fits (the film's or Olympics' years), else the better player; FAMILY pools take both.

Ranking lists are in lists/*.txt, one name per line, best first, with their source on top.
"""
import json, os

H = os.path.dirname(os.path.abspath(__file__))


def from_list(f, n=None):
    names = [l.strip() for l in open(os.path.join(H, "lists", f)) if l.strip() and not l.startswith("#")]
    return names[:n] if n else names


# ── Rankings (each from its published list) ──────────────────────────────────
RANKINGS = {
    "nba-75": from_list("espn-nba75-ranked-2022.txt"),
    "br-50": from_list("br-top-100-2025.txt", 50),
    "hoopshype-25": from_list("hoopshype-75.txt", 25),
    "cbs-50": from_list("cbs-50-2017.txt"),
    "nick-wright-50": from_list("nick-wright-50-2022.txt"),
    "athletic-75": from_list("athletic-75.txt"),
    "slam-75": from_list("slam-75-2003.txt"),
    "backpicks-goat": from_list("backpicks-40.txt"),
    "espn-100": from_list("espn-nbarank-alltime-2016.txt"),
    # These three ids once held lists with no source anyone could find; they now hold real
    # ones (the ids stay, since players have bought and played them).
    "fox-50": from_list("si-50-2016.txt"),
    "statmuse-40": from_list("espn-74-2020.txt"),
    "ringer-top-40": from_list("nba-50-greatest-1996.txt"),
}
# The consensus top 15: in the top 15 of the most ranked lists (ties: better average rank).
RANKED = ["br-top-100-2025.txt", "hoopshype-75.txt", "cbs-50-2017.txt", "nick-wright-50-2022.txt", "athletic-75.txt",
          "slam-75-2003.txt", "backpicks-40.txt", "espn-nbarank-alltime-2016.txt", "si-50-2016.txt", "espn-74-2020.txt",
          "espn-nba75-ranked-2022.txt"]

# ── Pop culture ──────────────────────────────────────────────────────────────
# Films: the NBA players who appear in them (as themselves or in a role), at the season the
# film came out (or their prime, when they had retired). Space Jam holds both films' players.
FILMS = {
    "space-jam": (1996, [
        # The five whose talent the Monstars stole; Jordan and Bird; the cameos (Wikipedia).
        "Michael Jordan", "Charles Barkley", "Patrick Ewing", "Larry Johnson", "Muggsy Bogues", "Shawn Bradley",
        "Larry Bird", "Danny Ainge", "Steve Kerr", "Alonzo Mourning", "Horace Grant", "A.C. Green", "Charles Oakley",
        "Luc Longley", "Cedric Ceballos", "Derek Harper", "Vlade Divac", "Brian Shaw", "Jeff Malone",
        "Bill Wennington", "Anthony Miller", "Sharone Wright", "Paul Westphal"]),
    "space-jam-a-new-legacy": (2021, [
        # Wikipedia's cast: the Goon Squad's real players and Draymond Green's cameo. (Chris Paul,
        # Kyle Kuzma and Kyrie Irving are only on a fan wiki.) Too few for a pool of their own:
        # they join the Space Jam pool.
        "LeBron James", "Anthony Davis", "Damian Lillard", "Klay Thompson", "Draymond Green"]),
    "uncle-drew": (2018, [
        "Kyrie Irving", "Shaquille O'Neal", "Chris Webber", "Reggie Miller", "Nate Robinson", "Aaron Gordon",
        "Earl Monroe", "Chris Mullin", "Bill Walton", "George Gervin", "Steve Nash", "David Robinson", "Jerry West",
        "Dikembe Mutombo", "Rick Barry"]),
    "like-mike": (2002, [
        "Chris Webber", "Gary Payton", "Allen Iverson", "Steve Nash", "Vince Carter", "David Robinson",
        "Alonzo Mourning", "Dirk Nowitzki", "Jason Kidd", "Michael Finley", "Rasheed Wallace", "Tracy McGrady",
        "Gerald Wallace", "Jason Richardson", "Steve Francis", "Desmond Mason", "Reggie Theus", "Tom Tolbert"]),
    "hustle": (2022, [
        "Juancho Hernangómez", "Anthony Edwards", "Kenny Smith", "Boban Marjanović", "Moritz Wagner",
        "Julius Erving", "Doc Rivers", "Dirk Nowitzki", "Shaquille O'Neal", "Tobias Harris", "Tyrese Maxey",
        "Matisse Thybulle", "Seth Curry", "Willy Hernangómez", "Luka Dončić", "Kyle Lowry", "Trae Young",
        "Aaron Gordon", "Jordan Clarkson", "Khris Middleton", "Álex Abrines", "Mike James", "Allen Iverson",
        "Charles Barkley", "Mark Jackson", "José Calderón", "Leandro Barbosa", "Maurice Cheeks", "Aaron McKie",
        "Emeka Okafor", "Dell Demps"]),
    "blue-chips": (1994, [
        # Wikipedia, Watchmode's credits and FanSided (the Indiana team: Cheaney, Smart, Anderson, Graham).
        "Shaquille O'Neal", "Anfernee Hardaway", "Larry Bird", "Bob Cousy", "Allan Houston", "Bobby Hurley",
        "Calbert Cheaney", "Keith Smart", "Eric Anderson", "Greg Graham", "Kevin Garnett", "Rick Fox",
        "Rodney Rogers", "Marques Johnson"]),
}
# Characters live in their own pools, apart from the players: Space Jam's toons (both films)
# in "space-jam-2", every other film's in Fictional Legends.
TOON_POOL = "space-jam-2"

# Movie characters, rated as the films show them. Where a character took a real player's
# talent or is his avatar, he has that player's rating, positions and number from that
# season ("as": name, season); the rest are rated by how they play on screen.
def character(pid, name, film, team, number, positions, rating, era, accolades, double_zero=False, as_=None):
    e = {"entryId": "", "playerId": pid, "name": name, "number": number, "positions": positions, "era": era,
         "team": team, "teams": [team], "rating": rating, "accolades": [film] + accolades, "country": "USA",
         "rings": 0, "draftYear": None}
    if double_zero: e["doubleZero"] = True
    if as_: e["as"] = as_
    return e

SJ, SJ2 = "Space Jam", "Space Jam: A New Legacy"
CHARACTERS = [
    # The Monstars, each with the talent (and so the rating, positions and number) of the player
    # he stole it from in 1996 (Space Jam fandom wikis: Pound-Barkley, Bang-Ewing, Bupkus-Larry
    # Johnson, Blanko-Bradley, Nawt-Bogues).
    character(90001, "Pound", SJ, "Monstars", 0, [], 0, "1990s", ["Monstars captain", "Charles Barkley's talent"], as_=("Charles Barkley", 1996)),
    character(90026, "Bang", SJ, "Monstars", 0, [], 0, "1990s", ["Patrick Ewing's talent"], as_=("Patrick Ewing", 1996)),
    character(90027, "Bupkus", SJ, "Monstars", 0, [], 0, "1990s", ["Larry Johnson's talent"], as_=("Larry Johnson", 1996)),
    character(90028, "Blanko", SJ, "Monstars", 0, [], 0, "1990s", ["Shawn Bradley's talent"], as_=("Shawn Bradley", 1996)),
    character(90029, "Nawt", SJ, "Monstars", 0, [], 0, "1990s", ["Muggsy Bogues' talent"], as_=("Muggsy Bogues", 1996)),
    # The Goon Squad: avatars of the players who voice them (Wikipedia's cast list), as those
    # players were that season. White Mamba and Arachnneka are WNBA stars' avatars.
    character(90019, "The Brow", SJ2, "Goon Squad", 0, [], 0, "2020s", ["Goon Squad", "Anthony Davis' avatar"], as_=("Anthony Davis", 2021)),
    character(90020, "Chronos", SJ2, "Goon Squad", 0, [], 0, "2020s", ["Goon Squad", "Damian Lillard's avatar"], as_=("Damian Lillard", 2021)),
    character(90021, "Wet-Fire", SJ2, "Goon Squad", 0, [], 0, "2020s", ["Goon Squad", "Klay Thompson's avatar"], as_=("Klay Thompson", 2019)),
    character(90022, "White Mamba", SJ2, "Goon Squad", 3, ["SG", "SF"], 86, "2020s", ["Goon Squad", "Diana Taurasi's avatar"]),
    character(90023, "Arachnneka", SJ2, "Goon Squad", 30, ["PF"], 85, "2020s", ["Goon Squad", "Nneka Ogwumike's avatar"]),
    # The Toon Squad: stand-ins for the cartoon team (not the studio's characters).
    character(90030, "Hops Hareford", "Toon Squad", "Toon Squad", 1, ["PG"], 80, "1990s", ["Toon Squad captain", "Wisecracking rabbit"]),
    character(90031, "Lulu Hareford", "Toon Squad", "Toon Squad", 10, ["SG"], 84, "1990s", ["Toon Squad's best shooter"]),
    character(90032, "Drake Mallard", "Toon Squad", "Toon Squad", 3, ["SF"], 60, "1990s", ["Hothead duck"]),
    character(90033, "The Whirlwind", "Toon Squad", "Toon Squad", 4, ["PF"], 79, "1990s", ["Spins through any defense"]),
    character(90034, "Pinky Hamhock", "Toon Squad", "Toon Squad", 5, ["C"], 56, "1990s", ["Stuttering pig"]),
    character(90035, "Chirp", "Toon Squad", "Toon Squad", 6, ["PG"], 58, "1990s", ["Tiny canary"]),
    character(90036, "Whiskers", "Toon Squad", "Toon Squad", 7, ["SF"], 62, "1990s", ["Always chasing Chirp"]),
    character(90037, "Big Red Rooster", "Toon Squad", "Toon Squad", 8, ["PF"], 64, "1990s", ["Loud rooster"]),
    character(90038, "Zip", "Toon Squad", "Toon Squad", 9, ["SG"], 82, "1990s", ["Fastest thing on the court"]),
    character(90039, "Gadget Coyote", "Toon Squad", "Toon Squad", 11, ["SF"], 60, "1990s", ["Mail-order schemes"]),
    # Everyone else's characters (Fictional Legends).
    character(90002, "Bo Cruz", "Hustle", "Celtics", 22, ["SF", "PF"], 76, "2020s", ["Discovered in Spain"]),
    character(90003, "Jesus Shuttlesworth", "He Got Game", "Big State", 34, ["SG", "SF"], 74, "1990s", ["Top recruit in the country"]),
    character(90004, "Neon Boudreaux", "Blue Chips", "Western University", 32, ["C"], 74, "1990s", ["Blue-chip recruit"]),
    character(90005, "Butch McRae", "Blue Chips", "Western University", 1, ["PG", "SG"], 70, "1990s", ["Blue-chip recruit"]),
    character(90006, "Calvin Cambridge", "Like Mike", "Knights", 3, ["PG"], 74, "2000s", ["Youngest player in the NBA", "Magic shoes"]),
    character(90007, "Jackie Moon", "Semi-Pro", "Flint Tropics", 33, ["SF", "PF"], 48, "1970s", ["Owner, coach and power forward"]),
    character(90008, "Uncle Drew", "Uncle Drew", "Harlem", 2, ["PG"], 78, "2010s", ["Streetball legend"]),
    character(90009, "Sidney Deane", "White Men Can't Jump", "Venice Beach", 21, ["SF", "SG"], 68, "1990s", ["Playground hustler"]),
    character(90010, "Billy Hoyle", "White Men Can't Jump", "Venice Beach", 15, ["SG"], 66, "1990s", ["Playground hustler"]),
    character(90011, "Kermit Wilts", "Hustle", "76ers", 1, ["SF", "PF"], 79, "2020s", ["Top draft prospect"]),
    character(90012, "Scott Howard", "Teen Wolf", "Beavers", 42, ["SF"], 60, "1980s", ["Werewolf dunker"]),
    character(90013, "Big Fella", "Uncle Drew", "Harlem", 32, ["C"], 74, "2010s", ["Streetball legend"]),
    character(90014, "Preacher", "Uncle Drew", "Harlem", 4, ["PF"], 72, "2010s", ["Streetball legend"]),
    character(90015, "Lights", "Uncle Drew", "Harlem", 31, ["SG"], 73, "2010s", ["Streetball legend"]),
    character(90016, "Boots", "Uncle Drew", "Harlem", 2, ["PG"], 66, "2010s", ["Streetball legend"]),
    character(90017, "Betty Lou", "Uncle Drew", "Harlem", 9, ["C", "PF"], 72, "2010s", ["Streetball legend"]),
    character(90018, "Casper", "Uncle Drew", "Harlem", 0, ["SF"], 70, "2010s", ["Streetball legend"], double_zero=True),
    character(90040, "Dax", "Uncle Drew", "Harlem", 5, ["PG"], 55, "2010s", ["Coach, once blocked into retirement"]),
    character(90041, "Mookie Bass", "Uncle Drew", "Harlem", 23, ["SG"], 42, "2010s", ["Rival coach"]),
    character(90024, "Ricky Roe", "Blue Chips", "Western University", 30, ["PF"], 68, "1990s", ["Blue-chip recruit"]),
    character(90025, "Jimmy Chitwood", "Hoosiers", "Hickory", 15, ["SG"], 70, "1950s", ["State champion"]),
]

# Rappers with real basketball on their record, rated by it: pro ball (J. Cole, Master P)
# first, then college (2 Chainz, Romeo Miller), then Celebrity Game MVPs, then players in the
# NBA All-Star Celebrity Game (Wikipedia, "NBA All-Star Celebrity Game": its rosters by year).
# Numbers are nods to their names (no source has them).
def rapper(pid, name, team, number, positions, rating, era, accolades, country="USA"):
    return {"entryId": "", "playerId": pid, "name": name, "number": number, "positions": positions, "era": era,
            "team": team, "teams": [team], "rating": rating, "accolades": accolades, "country": country, "rings": 0}

RAPPERS = [
    rapper(90101, "J. Cole", "Scarborough Shooting Stars", 15, ["SG", "SF"], 52, "2020s", ["Rwanda Patriots (BAL), 2021", "Scarborough Shooting Stars (CEBL), 2022", "Celebrity Game 2012"]),
    rapper(90103, "Master P", "Hornets", 15, ["SF"], 54, "1990s", ["Hornets and Raptors preseason", "Celebrity Game 2008, 2017"]),
    rapper(90102, "2 Chainz", "Alabama State", 2, ["PF"], 46, "2000s", ["Alabama State (D1)", "Celebrity Game 2025"]),
    rapper(90111, "Romeo Miller", "USC", 1, ["PG"], 45, "2010s", ["USC Trojans"]),
    rapper(90105, "Quavo", "Celebrity", 11, ["SG"], 45, "2020s", ["Celebrity Game MVP 2018"]),
    rapper(90112, "Nelly", "Celebrity", 1, ["SG"], 44, "2000s", ["Celebrity Game MVP 2006"]),
    rapper(90113, "Common", "Celebrity", 23, ["SF"], 44, "2010s", ["Celebrity Game MVP 2020", "Eight Celebrity Games"]),
    rapper(90107, "Bad Bunny", "Celebrity", 10, ["PG"], 40, "2020s", ["Celebrity Game 2019, 2020"], "Puerto Rico"),
    rapper(90114, "Bow Wow", "Celebrity", 6, ["PG"], 38, "2000s", ["Celebrity Game 2006, 2007"]),
    rapper(90109, "Offset", "Celebrity", 14, ["PF"], 38, "2020s", ["Celebrity Game 2018"]),
    rapper(90110, "Chance the Rapper", "Celebrity", 3, ["PG", "SG"], 38, "2020s", ["Celebrity Game 2020"]),
    rapper(90106, "Jack Harlow", "Celebrity", 5, ["SF"], 38, "2020s", ["Celebrity Game 2022"]),
    rapper(90115, "Machine Gun Kelly", "Celebrity", 4, ["SF"], 37, "2020s", ["Celebrity Game 2022"]),
    rapper(90116, "Cordae", "Celebrity", 7, ["SG"], 37, "2020s", ["Celebrity Game 2023"]),
    rapper(90104, "Drake", "Celebrity", 6, ["PG"], 36, "2010s", ["Celebrity Game 2010, 2016"], "Canada"),
    rapper(90117, "Ice Cube", "Celebrity", 3, ["SF"], 36, "2000s", ["Celebrity Game 2003, 2005", "BIG3 founder"]),
    rapper(90118, "Wale", "Celebrity", 8, ["SG"], 36, "2010s", ["Celebrity Game 2014"]),
    rapper(90119, "Taylor Bennett", "Celebrity", 9, ["SG"], 36, "2020s", ["Celebrity Game 2020"]),
    rapper(90120, "21 Savage", "Celebrity", 21, ["SG"], 36, "2020s", ["Celebrity Game 2023"]),
    rapper(90121, "Anuel AA", "Celebrity", 12, ["SF"], 36, "2020s", ["Celebrity Game 2022, 2024"], "Puerto Rico"),
    rapper(90122, "Jidenna", "Celebrity", 13, ["SF"], 35, "2020s", ["Celebrity Game 2020"]),
    rapper(90123, "50 Cent", "Celebrity", 50, ["PF"], 35, "2020s", ["Celebrity Game 2024"]),
    rapper(90124, "Nick Cannon", "Celebrity", 16, ["SF"], 34, "2000s", ["Celebrity Game 2006"]),
    rapper(90125, "Snoop Dogg", "Celebrity", 20, ["SF"], 34, "2010s", ["Celebrity Game 2014"]),
    rapper(90126, "GloRilla", "Celebrity", 17, ["PG"], 34, "2020s", ["Celebrity Game 2026"]),
    rapper(90127, "Rapsody", "Celebrity", 18, ["PG"], 33, "2010s", ["Celebrity Game 2019"]),
    rapper(90128, "Lil Wayne", "Celebrity", 24, ["PG"], 33, "2020s", ["Celebrity Game 2024"]),
    rapper(90129, "Jermaine Dupri", "Celebrity", 19, ["PG"], 32, "2000s", ["Celebrity Game 2005"]),
    rapper(90130, "Diddy", "Celebrity", 25, ["SG"], 32, "2000s", ["Celebrity Game 2004"]),
    rapper(90131, "Fat Joe", "Celebrity", 26, ["C"], 30, "2010s", ["Celebrity Game 2017, 2023"]),
]

POP = {
    # NBA 2K cover athletes (Wikipedia, "NBA 2K"): standard, special and regional editions.
    "2k-covers": [
        "Allen Iverson", "Ben Wallace", "Shaquille O'Neal", "Chris Paul", "Kevin Garnett", "Kobe Bryant",
        "Michael Jordan", "Larry Bird", "Magic Johnson", "Derrick Rose", "Blake Griffin", "Kevin Durant",
        "LeBron James", "Stephen Curry", "James Harden", "Anthony Davis", "Paul George", "Kyrie Irving",
        "Giannis Antetokounmpo", "Damian Lillard", "Zion Williamson", "Luka Dončić", "Devin Booker",
        "Jayson Tatum", "Shai Gilgeous-Alexander", "Victor Wembanyama", "Pau Gasol", "Marc Gasol",
        "Dennis Schröder", "Tony Parker", "Danilo Gallinari", "DeMar DeRozan", "Ben Simmons", "Dwyane Wade",
        "Dirk Nowitzki", "Kareem Abdul-Jabbar", "Rui Hachimura", "Vince Carter", "Carmelo Anthony"],
    # Every Slam Dunk Contest champion (Wikipedia), the ABA's 1976 one included.
    "dunk-contest": [
        "Julius Erving", "Darnell Hillman", "Larry Nance", "Dominique Wilkins", "Spud Webb", "Michael Jordan",
        "Kenny Walker", "Dee Brown", "Cedric Ceballos", "Harold Miner", "Isaiah Rider", "Brent Barry",
        "Kobe Bryant", "Vince Carter", "Desmond Mason", "Jason Richardson", "Fred Jones", "Josh Smith",
        "Nate Robinson", "Gerald Green", "Dwight Howard", "Blake Griffin", "Jeremy Evans", "Terrence Ross",
        "John Wall", "Zach LaVine", "Glenn Robinson III", "Donovan Mitchell", "Hamidou Diallo",
        "Derrick Jones Jr.", "Anfernee Simons", "Obi Toppin", "Mac McClung", "Keshad Johnson"],
    # Former players who worked as national TV analysts, from each network's page on Wikipedia:
    # "NBA on CBS", "NBA on ABC", "NBA on ESPN", "NBA Countdown", "NBA on TNT", "Inside the NBA",
    # "NBA on NBC", "NBA on Prime Video", "NBA TV". Names that never played in the NBA drop out.
    "the-analysts": [
        # CBS (1973-90)
        "Elgin Baylor", "Rick Barry", "Bill Russell", "Tom Heinsohn", "Doug Collins", "Steve Jones",
        "Oscar Robertson", "John Havlicek",
        # ABC (1965-73, 2002-) and ESPN
        "Jack Twyman", "Bob Cousy", "Doc Rivers", "Bill Walton", "Tom Tolbert", "Jon Barry", "Richard Jefferson",
        "Jay Williams", "Jalen Rose", "Paul Pierce", "Chauncey Billups", "JJ Redick", "Tim Legler",
        "Magic Johnson", "Sean Elliott", "Dan Majerle", "Mark Jackson", "Greg Anthony", "Bill Laimbeer",
        "Cory Alexander", "Chris Mullin", "Jamal Mashburn", "Kendrick Perkins",
        # TNT / Inside the NBA
        "Charles Barkley", "Shaquille O'Neal", "Kenny Smith", "Reggie Miller", "Chris Webber", "Dwyane Wade",
        "Jamal Crawford", "Kevin Garnett", "Isiah Thomas", "Chris Bosh", "Baron Davis", "Kevin McHale",
        "Vince Carter", "Grant Hill", "Jim Jackson", "Steve Kerr", "Danny Ainge", "Reggie Theus", "Rex Chapman",
        # NBC (1990-2002, 2025-)
        "Kevin Johnson", "Jayson Williams", "Carmelo Anthony", "Tracy McGrady", "Kelenna Azubuike",
        "Derek Fisher", "Brian Scalabrine", "Austin Rivers", "Brad Daugherty",
        # Prime Video
        "Brent Barry", "Dell Curry", "Steve Nash", "Blake Griffin", "Dirk Nowitzki", "Udonis Haslem", "John Wall",
        "Rudy Gay", "Kyle Lowry",
        # NBA TV
        "Vinny Del Negro", "Rick Fox", "Channing Frye", "Brendan Haywood", "Bernard King", "Brevin Knight",
        "Kyle Korver", "Sam Mitchell", "Morris Peterson", "Dennis Scott", "Steve Smith", "Derrick Coleman",
        "Antonio Davis", "LaPhonso Ellis", "Matt Harpring", "Lionel Hollins", "Gary Payton", "Scot Pollard",
        "Byron Scott", "Eric Snow", "Jerry Stackhouse"],
    # Signature shoes: ESPN/Andscape's guide to every signature sneaker, HoopsHype's ranking of
    # players with the most signature shoes (3+), ESPN's top 74 sneakers in NBA history (the ones
    # named for their player) and FOX Sports' "forgotten signature shoe lines".
    "sneaker-icons": [
        # ESPN/Andscape guide
        "James Harden", "Scoot Henderson", "Austin Reaves", "De'Aaron Fox", "Nikola Jokić", "Aaron Gordon",
        "Andrew Wiggins", "LeBron James", "Jaylen Brown", "Jayson Tatum", "Ja Morant", "LaMelo Ball",
        "Jimmy Butler", "Damian Lillard", "Giannis Antetokounmpo", "Stephen Curry", "Michael Jordan",
        "Anthony Edwards", "Luka Dončić", "Donovan Mitchell", "Klay Thompson", "Kevin Durant", "Gordon Hayward",
        "Kyrie Irving", "Devin Booker", "CJ McCollum", "Isaac Okoro", "Zion Williamson", "Russell Westbrook",
        "Dwyane Wade", "Kawhi Leonard", "Trae Young", "Derrick Rose", "Allen Iverson", "Langston Galloway",
        "Paul George", "Spencer Dinwiddie", "Kobe Bryant", "Lou Williams", "Chris Paul", "Joel Embiid",
        "Tony Parker", "Lonzo Ball", "Rajon Rondo", "Dwight Howard", "Carmelo Anthony", "Jimmer Fredette",
        # HoopsHype, most signature shoes
        "Kevin Garnett", "Shaquille O'Neal", "Shane Battier", "Metta World Peace", "Charles Barkley",
        "Scottie Pippen", "Vince Carter", "Tim Duncan", "Gary Payton", "Grant Hill", "Walt Frazier",
        "Hakeem Olajuwon", "Bob Cousy", "John Wall", "Chris Webber", "Dennis Rodman", "Shawn Kemp",
        "Patrick Ewing", "Julius Erving", "Kareem Abdul-Jabbar", "Xavier McDaniel", "Jamal Crawford",
        "Baron Davis", "Jason Kidd", "Latrell Sprewell", "Jerry Stackhouse", "Karl Malone", "Magic Johnson",
        # ESPN top 74 sneakers, and FOX Sports
        "Stephon Marbury", "Gilbert Arenas", "Dikembe Mutombo", "Tracy McGrady", "Anfernee Hardaway",
        # Uproxx
        "Kevin Love"],
    # Players who rap: a rap release (album, mixtape or song) named in at least one of Complex
    # ("The complete history of NBA rappers"; "Best NBA rappers ranked"; "The 25 best rap songs by
    # NBA players"), Revolt, Deadspin, ESPN Page 2, Okayplayer or ShamSports' guide to NBA player
    # music. (Master P and LiAngelo Ball never played an NBA regular-season game.)
    "players-who-rap": [
        "Shaquille O'Neal", "Kobe Bryant", "Allen Iverson", "Chris Webber", "Damian Lillard", "Tony Parker",
        "Lou Williams", "Lonzo Ball", "Iman Shumpert", "Marvin Bagley III", "Metta World Peace", "Stephen Jackson",
        "Troy Hudson", "Joe Smith", "Delonte West", "Steve Francis", "Kevin Durant", "LeBron James", "Gary Payton",
        "Dennis Scott", "Malik Sealy", "Isaiah Rider", "Brian Shaw", "Jason Kidd", "Dana Barros", "Cedric Ceballos",
        "Chris Mills", "Andre Drummond", "Miles Bridges", "Aaron Gordon", "JaVale McGee", "Lance Stephenson",
        "Marcus Smart", "Baron Davis", "Carlos Boozer", "Rashad McCants", "Tyrone Nesby", "Maurice Ager",
        "DerMarr Johnson", "Marquis Daniels", "Dee Brown@2008", "C.J. Miles"],
    # Yahoo Sports' 25 best left-handed players and its honorable mentions, and Jalen Brunson.
    "left-handed": [
        "Tayshaun Prince", "Derrick Coleman", "Dick Barnett", "Julius Randle", "Sam Perkins", "Domantas Sabonis",
        "DeAndre Jordan", "Lamar Odom", "Toni Kukoč", "Zach Randolph", "Mike Conley", "Chris Mullin",
        "Billy Cunningham", "Gail Goodrich", "Bob Lanier", "Manu Ginóbili", "Artis Gilmore", "Lenny Wilkens",
        "Dave Cowens", "Nate Archibald", "Chris Bosh", "Willis Reed", "James Harden", "David Robinson",
        "Bill Russell", "Zion Williamson", "Anthony Mason", "Ben Simmons", "Jalen Rose", "David Lee",
        "Nick Van Exel", "Thaddeus Young", "De'Aaron Fox", "Jalen Brunson"],
    # One-and-done lottery picks: a freshman taken in the top 14. Andscape's scorecard (2006-16),
    # RealGM's draft pages (2017-24) and Wikipedia's (2025-26).
    "one-and-done": [
        # Andscape, 2006-16
        "Ben Simmons", "Brandon Ingram", "Jaylen Brown", "Jamal Murray", "Marquese Chriss", "Karl-Anthony Towns",
        "D'Angelo Russell", "Jahlil Okafor", "Stanley Johnson", "Justise Winslow", "Myles Turner", "Trey Lyles",
        "Devin Booker", "Andrew Wiggins", "Jabari Parker", "Joel Embiid", "Aaron Gordon", "Julius Randle",
        "Noah Vonleh", "Zach LaVine", "Anthony Bennett", "Nerlens Noel", "Ben McLemore", "Steven Adams",
        "Shabazz Muhammad", "Anthony Davis", "Michael Kidd-Gilchrist", "Bradley Beal", "Andre Drummond",
        "Austin Rivers", "Kyrie Irving", "Enes Freedom", "Tristan Thompson", "Brandon Knight", "John Wall",
        "Derrick Favors", "DeMarcus Cousins", "Xavier Henry", "Tyreke Evans", "DeMar DeRozan", "Derrick Rose",
        "Michael Beasley", "O.J. Mayo", "Kevin Love", "Eric Gordon", "Jerryd Bayless", "Anthony Randolph",
        "Greg Oden", "Kevin Durant", "Mike Conley", "Brandan Wright", "Spencer Hawes", "Thaddeus Young",
        "Tyrus Thomas",
        # RealGM, 2017-24
        "Markelle Fultz", "Lonzo Ball", "Jayson Tatum", "Josh Jackson", "De'Aaron Fox", "Jonathan Isaac",
        "Lauri Markkanen", "Dennis Smith Jr.", "Zach Collins", "Malik Monk", "Bam Adebayo", "Deandre Ayton",
        "Marvin Bagley III", "Jaren Jackson Jr.", "Trae Young", "Mo Bamba", "Wendell Carter Jr.", "Collin Sexton",
        "Kevin Knox", "Shai Gilgeous-Alexander", "Michael Porter Jr.", "Zion Williamson", "RJ Barrett",
        "Darius Garland", "Coby White", "Jaxson Hayes", "Cam Reddish", "Tyler Herro", "Romeo Langford",
        "Anthony Edwards", "James Wiseman", "Patrick Williams", "Isaac Okoro", "Onyeka Okongwu",
        "Cade Cunningham", "Evan Mobley", "Scottie Barnes", "Jalen Suggs", "Ziaire Williams", "Joshua Primo",
        "Moses Moody", "Paolo Banchero", "Chet Holmgren", "Jabari Smith Jr.", "Shaedon Sharpe", "Jeremy Sochan",
        "Jalen Duren", "Brandon Miller", "Anthony Black", "Jarace Walker", "Taylor Hendricks", "Cason Wallace",
        "Jett Howard", "Dereck Lively II", "Gradey Dick", "Reed Sheppard", "Stephon Castle", "Rob Dillingham",
        "Cody Williams", "Bub Carrington",
        # Wikipedia, 2025-26
        "Cooper Flagg", "Dylan Harper", "VJ Edgecombe", "Kon Knueppel", "Ace Bailey", "Tre Johnson",
        "Jeremiah Fears", "Egor Dëmin", "Khaman Maluach", "Derik Queen", "Carter Bryant", "AJ Dybantsa",
        "Darryn Peterson", "Cameron Boozer", "Caleb Wilson", "Keaton Wagler", "Mikel Brown Jr.",
        "Darius Acuff Jr.", "Kingston Flemings", "Brayden Burries", "Nate Ament", "Hannes Steinbach"],
    # Two-sport athletes: NBA (or BAA) players who also played pro baseball (MLB.com, "Which MLB
    # players played in NFL or NBA?"; Michael Jordan in the minors) or pro football (Bud Grant,
    # FOX Sports).
    "two-sport": [
        "Danny Ainge", "Frankie Baumholtz", "Gene Conley", "Chuck Connors", "Dave DeBusschere", "Dick Groat",
        "Steve Hamilton", "Mark Hendrickson", "Cotton Nash", "Ron Reed", "Dick Ricketts", "Howie Schultz",
        "Michael Jordan", "Bud Grant"],
    # Player-coaches: coached their team while still playing (Wikipedia, "List of NBA player-coaches").
    "player-coaches": [
        "Richie Guerin", "Lenny Wilkens", "Paul Seymour", "Al Cervi", "Bill Russell", "Dave DeBusschere",
        "Buddy Jeannette", "Bobby Wanzer", "Carl Braun", "Al Attles", "Bob Cousy", "Dolph Schayes",
        "Andrew Levane", "Bob Feerick", "Dave Cowens", "Ed Macauley", "Jimmy Darden", "Grady Lewis",
        "Curly Armstrong", "Tom Marshall", "Mike Todorovich", "Slick Leonard", "Dick McGuire", "Fred Scolari",
        "Howie Schultz", "Bones McKinney", "Charley Shipp", "Alex Hannum", "Kevin Loughery", "Walt Budko",
        "Nat Hickey", "Jack Smiley", "Red Holzman", "Bruce Hale", "Ed Sadowski", "Slater Martin", "Bob Pettit",
        "John Logan", "Dick Fitzgerald", "Terry Dischinger"],
}

# Former NBA players in the BIG3 (Wikipedia, "BIG3": its rosters, champions and MVPs).
BIG3 = [
    "Mario Chalmers", "Michael Beasley", "Reggie Evans", "Sean Williams", "Jeff Teague", "Marquis Teague",
    "Greg Monroe", "Brandon Moss", "Jeremy Tyler", "Paul Millsap", "Al Jefferson", "Devin Ebanks", "Leandro Barbosa",
    "Jodie Meeks", "DaJuan Summers", "Larry Sanders", "Gerald Green", "Corey Brewer", "Kyle Wiltjer", "Jordan Crawford",
    "Quincy Miller", "Chris Johnson", "Darnell Jackson", "Stefhon Hannah", "Donté Greene", "Josh Powell",
    "Glen Rice Jr.", "Royce White", "Earl Clark", "Isaiah Briscoe", "Cady Lalanne", "James White", "Jason Richardson",
    "Amir Johnson", "Henry Sims", "Joe Johnson", "Jannero Pargo", "Jeremy Pargo", "Jeff Ayres", "Jamario Moon",
    "Montrezl Harrell", "Wesley Johnson", "Willie Reed", "James Johnson", "Jonathon Simmons", "Dwight Howard",
    "Kosta Koufos", "Patrick McCaw", "Lance Stephenson", "Joey Dorsey", "Al Harrington", "Kenyon Martin",
    "Dion Glover", "Rashad McCants", "Rashard Lewis", "Mahmoud Abdul-Rauf", "Kwame Brown", "Jason Williams",
    "Glen Davis", "Quentin Richardson", "Cuttino Mobley", "Chris Andersen", "Jerome Williams", "Corey Maggette",
    "Drew Gooden", "DerMarr Johnson", "Andre Emmett", "Baron Davis", "Dahntay Jones", "Jason Maxiell",
    "Alan Anderson", "Jarrett Jack", "Mamadou N'Diaye", "Nikoloz Tskitishvili", "Nick Young", "Eddy Curry",
    "C.J. Watson", "Stephen Jackson"]

# Celebrity Game MVPs (Wikipedia, "NBA All-Star Celebrity Game"), rated by how much basketball
# they have played: Arne Duncan played pro in Australia; Terrell Owens played college ball.
CELEBRITY_MVPS = [
    rapper(90140, "Arne Duncan", "Celebrity", 14, ["SF"], 56, "2010s", ["Celebrity Game MVP 2014", "Harvard; pro in Australia"]),
    rapper(90141, "Terrell Owens", "Celebrity", 81, ["SF"], 50, "2000s", ["Celebrity Game MVP 2008, 2009", "UT Chattanooga basketball"]),
    rapper(90142, "DK Metcalf", "Celebrity", 14, ["PF"], 47, "2020s", ["Celebrity Game MVP 2023"]),
    rapper(90143, "Micah Parsons", "Celebrity", 11, ["PF"], 47, "2020s", ["Celebrity Game MVP 2024"]),
    rapper(90144, "Rome Flynn", "Celebrity", 7, ["SG"], 46, "2020s", ["Celebrity Game MVP 2025, 2026"]),
    rapper(90105, "Quavo", "Celebrity", 11, ["SG"], 45, "2020s", ["Celebrity Game MVP 2018"]),
    rapper(90145, "Brandon Armstrong", "Celebrity", 23, ["SG"], 44, "2010s", ["Celebrity Game MVP 2017"]),
    rapper(90146, "Famous Los", "Celebrity", 32, ["PG"], 44, "2010s", ["Celebrity Game MVP 2019"]),
    rapper(90112, "Nelly", "Celebrity", 1, ["SG"], 44, "2000s", ["Celebrity Game MVP 2006"]),
    rapper(90113, "Common", "Celebrity", 23, ["SF"], 44, "2010s", ["Celebrity Game MVP 2020"]),
    rapper(90147, "Kevin Hart", "Celebrity", 3, ["PG"], 42, "2010s", ["Celebrity Game MVP 2012, 2013, 2014, 2015"]),
    rapper(90148, "Win Butler", "Celebrity", 10, ["SF"], 42, "2010s", ["Celebrity Game MVP 2016"], "USA"),
    rapper(90149, "Alex Toussaint", "Celebrity", 8, ["SG"], 42, "2020s", ["Celebrity Game MVP 2022"]),
    rapper(90150, "Brian McKnight", "Celebrity", 4, ["PG"], 40, "2000s", ["Celebrity Game MVP 2005"]),
    rapper(90151, "Justin Bieber", "Celebrity", 6, ["PG"], 38, "2010s", ["Celebrity Game MVP 2011"], "Canada"),
    rapper(90152, "Michael Rapaport", "Celebrity", 9, ["SG"], 36, "2010s", ["Celebrity Game MVP 2010"]),
    rapper(90153, "Tony Potts", "Celebrity", 5, ["SG"], 36, "2000s", ["Celebrity Game MVP 2007"]),
]

# Brothers who both (or all) played in the NBA (FanSided's full list).
BROTHERS = [
    ["Shandon Anderson", "Willie Anderson"], ["Giannis Antetokounmpo", "Kostas Antetokounmpo", "Thanasis Antetokounmpo", "Alex Antetokounmpo"],
    ["LaMelo Ball", "Lonzo Ball"], ["Brent Barry", "Drew Barry", "Jon Barry"], ["Charles Bradley", "Dudley Bradley"],
    ["Julian Champagnie", "Justin Champagnie"], ["Jarron Collins", "Jason Collins"], ["Seth Curry", "Stephen Curry"],
    ["Brad Davis", "Mickey Davis"], ["John Douglas", "Leon Douglas"], ["Goran Dragić", "Zoran Dragić"],
    ["Derek Fisher", "Duane Washington"], ["Bob Fitzgerald", "Dick Fitzgerald"], ["Marc Gasol", "Pau Gasol"],
    ["Derrick Gervin", "George Gervin"], ["Glen Gondrezick", "Grant Gondrezick"], ["Joey Graham", "Stephen Graham"],
    ["Harvey Grant", "Horace Grant"], ["Jerami Grant", "Jerian Grant"], ["Blake Griffin", "Taylor Griffin"],
    ["Al Guokas", "Matt Guokas"], ["Ben Hansbrough", "Tyler Hansbrough"], ["Juancho Hernangómez", "Willy Hernangómez"],
    ["Aaron Holiday", "Jrue Holiday", "Justin Holiday"], ["Eric Johnson", "Vinnie Johnson"],
    ["Caldwell Jones", "Charles Jones", "Major Jones", "Wil Jones"], ["Nick Jones", "Steve Jones"], ["Tre Jones", "Tyus Jones"],
    ["Albert King", "Bernard King"], ["Carl Landry", "Marcus Landry"], ["Ron Lee", "Russ Lee"], ["Brook Lopez", "Robin Lopez"],
    ["Caleb Martin", "Cody Martin"], ["Rodney McCray", "Scooter McCray"], ["Jaden McDaniels", "Jalen McDaniels"],
    ["Al McGuire", "Dick McGuire"], ["Bill Melchionni", "Gary Melchionni"], ["Ed Mikan", "George Mikan"],
    ["Evan Mobley", "Isaiah Mobley"], ["Marcus Morris", "Markieff Morris"], ["Keegan Murray", "Kris Murray"],
    ["Calvin Natt", "Kenny Natt"], ["Audie Norris", "Sylvester Norris"], ["Charles O'Bannon", "Ed O'Bannon"],
    ["Bud Ogden", "Ralph Ogden"], ["Don Otten", "Mac Otten"], ["Jannero Pargo", "Jeremy Pargo"], ["Jim Paxson", "John Paxson"],
    ["George Pearcy", "Henry Pearcy"], ["Chuck Person", "Wesley Person"], ["Mason Plumlee", "Miles Plumlee"],
    ["Brent Price", "Mark Price"], ["Jim Price", "Mike Price"], ["Kenny Rollins", "Phil Rollins"],
    ["Campy Russell", "Frank Russell", "Walker Russell"], ["Brandon Rush", "Kareem Rush"], ["Steve Scheffler", "Tom Scheffler"],
    ["Purvis Short", "Steve Short"], ["Connie Simmons", "Johnny Simmons"], ["Chris Smith", "J.R. Smith"],
    ["Mike Sojourner", "Willie Sojourner"], ["Sam Stith", "Tom Stith"], ["Jeff Teague", "Marquis Teague"],
    ["Carl Thomas", "Charles Thomas"], ["Amen Thompson", "Ausar Thompson"], ["Klay Thompson", "Mychel Thompson"],
    ["Dick Van Arsdale", "Tom Van Arsdale"], ["George Trapp", "John Trapp"], ["Jay Vincent", "Sam Vincent"],
    ["Franz Wagner", "Moritz Wagner"], ["Gus Williams", "Ray Williams"], ["Michael Wiley", "Morlon Wiley"],
    ["Dominique Wilkins", "Gerald Wilkins"], ["Delon Wright", "Dorell Wright"], ["Cody Zeller", "Luke Zeller", "Tyler Zeller"],
]

# Father and son both in the NBA or ABA (Wikipedia, "List of second-generation NBA players").
DADS_AND_SONS = [
    ("Greg Anthony", "Cole Anthony"), ("Rick Barry", "Jon Barry"), ("Rick Barry", "Brent Barry"), ("Rick Barry", "Drew Barry"),
    ("Henry Bibby", "Mike Bibby"), ("Manute Bol", "Bol Bol"), ("Melvin Booker", "Devin Booker"), ("Ron Brewer", "Ronnie Brewer"),
    ("Rick Brunson", "Jalen Brunson"), ("Joe Bryant", "Kobe Bryant"), ("Anthony Carter", "Devin Carter"),
    ("Wayne Chapman", "Rex Chapman"), ("Charles Claxton", "Nic Claxton"), ("Richard Coffey", "Amir Coffey"),
    ("Norm Cook", "Brian Cook"), ("Corey Crowder", "Jae Crowder"), ("Dell Curry", "Stephen Curry"), ("Dell Curry", "Seth Curry"),
    ("Dale Davis", "Trayce Jackson-Davis"), ("Mark Davis", "Johnny Davis"), ("Terry Davis", "Ed Davis"),
    ("Darren Daye", "Austin Daye"), ("Larry Drew", "Larry Drew II"), ("Rich Dumas", "Richard Dumas"),
    ("Mike Dunleavy", "Mike Dunleavy"), ("Bill Edwards", "Vince Edwards"), ("LeRoy Ellis", "LeRon Ellis"),
    ("Patrick Ewing", "Patrick Ewing Jr."), ("Bob Ferry", "Danny Ferry"), ("Winston Garland", "Darius Garland"),
    ("Dick Garrett", "Diante Garrett"), ("Harvey Grant", "Jerami Grant"), ("Harvey Grant", "Jerian Grant"),
    ("Sidney Green", "Taurean Green"), ("Adrian Griffin", "AJ Griffin"), ("Matt Guokas", "Matt Guokas"),
    ("Tim Hardaway", "Tim Hardaway Jr."), ("Ron Harper", "Ron Harper Jr."), ("Ron Harper", "Dylan Harper"),
    ("Gerald Henderson", "Gerald Henderson"), ("Carl Henry", "Xavier Henry"), ("Earle Higgins", "Sean Higgins"),
    ("Rod Higgins", "Cory Higgins"), ("Tito Horford", "Al Horford"), ("Juwan Howard", "Jett Howard"),
    ("Jaren Jackson", "Jaren Jackson Jr."), ("LeBron James", "Bronny James"), ("Wali Jones", "Askia Jones"),
    ("George Karl", "Coby Karl"), ("Frank Kornet", "Luke Kornet"), ("Stan Love", "Kevin Love"),
    ("John Lucas", "John Lucas III"), ("Ed Manning", "Danny Manning"), ("Pace Mannion", "Nico Mannion"),
    ("Press Maravich", "Pete Maravich"), ("Roy Marble", "Devyn Marble"), ("Kenyon Martin", "Kenyon Martin Jr."),
    ("Wes Matthews", "Wesley Matthews"), ("Scott May", "Sean May"), ("Al McGuire", "Allie McGuire"),
    ("George Mikan", "Larry Mikan"), ("Jay Murphy", "Erik Murphy"), ("Larry Nance", "Larry Nance Jr."),
    ("Larry Nance", "Pete Nance"), ("Ruben Nembhard", "R.J. Nembhard"), ("Sonny Parker", "Jabari Parker"),
    ("Jim Paxson", "Jim Paxson"), ("Jim Paxson", "John Paxson"), ("Gary Payton", "Gary Payton II"),
    ("Curtis Perry", "Byron Houston"), ("Scottie Pippen", "Scotty Pippen Jr."), ("Paul Pressey", "Phil Pressey"),
    ("Walt Piatkowski", "Eric Piatkowski"), ("Tony Price", "A.J. Price"), ("Leo Rautins", "Andy Rautins"),
    ("Glen Rice", "Glen Rice Jr."), ("Jason Richardson", "Jase Richardson"), ("Doc Rivers", "Austin Rivers"),
    ("Glenn Robinson", "Glenn Robinson III"), ("Walker Russell", "Walker Russell"), ("Arvydas Sabonis", "Domantas Sabonis"),
    ("Al Salvadori", "Kevin Salvadori"), ("Dolph Schayes", "Danny Schayes"), ("Jeff Sheppard", "Reed Sheppard"),
    ("James Silas", "Xavier Silas"), ("Derek Smith", "Nolan Smith"), ("Jabari Smith", "Jabari Smith Jr."),
    ("John Stockton", "David Stockton"), ("Walt Szczerbiak", "Wally Szczerbiak"), ("Jeff Taylor", "Jeffery Taylor"),
    ("Collis Temple", "Garrett Temple"), ("Mychal Thompson", "Mychel Thompson"), ("Mychal Thompson", "Klay Thompson"),
    ("Stephen Thompson", "Ethan Thompson"), ("Gary Trent", "Gary Trent Jr."), ("Butch van Breda Kolff", "Jan van Breda Kolff"),
    ("Ernie Vandeweghe", "Kiki Vandeweghe"), ("David Vaughn", "David Vaughn"), ("Brett Vroman", "Jackson Vroman"),
    ("Milt Wagner", "Dajuan Wagner"), ("Jimmy Walker", "Jalen Rose"), ("Samaki Walker", "Jabari Walker"),
    ("Bill Walton", "Luke Walton"), ("Chris Washburn", "Julian Washburn"), ("Duane Washington", "Duane Washington Jr."),
    ("Mitchell Wiggins", "Andrew Wiggins"), ("Gerald Wilkins", "Damien Wilkins"), ("Rickie Winslow", "Justise Winslow"),
    ("Michael Young", "Joe Young"),
]

# NBA players who played for the US at the Olympics (Wikipedia's medal rosters), with the year.
OLYMPICS = {
    1948: ["Don Barksdale", "Wah Wah Jones", "Ralph Beard", "Vince Boryla", "Alex Groza", "Ray Lumpp", "Kenny Rollins", "Gordon Carpenter", "Lew Beck", "Cliff Barker", "Jack Robinson"],
    1952: ["Clyde Lovellette", "Bob Kurland", "Frank McCabe", "Ron Bontemps", "Marc Freiberger", "Bob Kenney", "Howie Williams", "Dan Pippin"],
    1956: ["Bill Russell", "K.C. Jones", "Carl Cain", "Burdette Haldorson", "Gilbert Ford", "Dick Boushka", "Bob Jeangerard", "Jim Walsh", "Chuck Darling", "Bill Evans", "Ron Tomsic"],
    1960: ["Jay Arnette", "Walt Bellamy", "Bob Boozer", "Terry Dischinger", "Burdette Haldorson", "Darrall Imhoff", "Allen Kelley", "Lester Lane", "Jerry Lucas", "Oscar Robertson", "Adrian Smith", "Jerry West"],
    1964: ["Jim Barnes", "Bill Bradley", "Larry Brown", "Joe Caldwell", "Mel Counts", "Dick Davies", "Walt Hazzard", "Luke Jackson", "Pete McCaffrey", "Jeff Mullins", "Jerry Shipp", "George Wilson"],
    1968: ["Mike Barrett", "John Clawson", "Don Dee", "Calvin Fowler", "Spencer Haywood", "Bill Hosket", "Jim King", "Glynn Saulters", "Charlie Scott", "Mike Silliman", "Ken Spain", "Jo Jo White"],
    1972: ["Kenny Davis", "Doug Collins", "Tom Henderson", "Mike Bantom", "Bobby Jones", "Dwight Jones", "James Forbes", "Jim Brewer", "Tom Burleson", "Tom McMillen", "Kevin Joyce", "Ed Ratleff"],
    1976: ["Phil Ford", "Steve Sheppard", "Adrian Dantley", "Walter Davis", "Quinn Buckner", "Ernie Grunfeld", "Kenny Carr", "Scott May", "Tate Armstrong", "Tom LaGarde", "Phil Hubbard", "Mitch Kupchak"],
    1984: ["Steve Alford", "Leon Wood", "Patrick Ewing", "Vern Fleming", "Alvin Robertson", "Michael Jordan", "Joe Kleine", "Jon Koncak", "Wayman Tisdale", "Chris Mullin", "Sam Perkins", "Jeff Turner"],
    1988: ["Mitch Richmond", "Charles Smith", "Bimbo Coles", "Jeff Grayer", "Willie Anderson", "Stacey Augmon", "Dan Majerle", "Danny Manning", "J.R. Reid", "David Robinson", "Hersey Hawkins"],
    1992: ["Charles Barkley", "Larry Bird", "Clyde Drexler", "Patrick Ewing", "Magic Johnson", "Michael Jordan", "Christian Laettner", "Karl Malone", "Chris Mullin", "Scottie Pippen", "David Robinson", "John Stockton"],
    1996: ["Charles Barkley", "Grant Hill", "Anfernee Hardaway", "David Robinson", "Scottie Pippen", "Mitch Richmond", "Reggie Miller", "Karl Malone", "John Stockton", "Shaquille O'Neal", "Gary Payton", "Hakeem Olajuwon"],
    2000: ["Shareef Abdur-Rahim", "Ray Allen", "Vin Baker", "Vince Carter", "Kevin Garnett", "Tim Hardaway", "Allan Houston", "Jason Kidd", "Antonio McDyess", "Alonzo Mourning", "Gary Payton", "Steve Smith"],
    2004: ["Carmelo Anthony", "Carlos Boozer", "Tim Duncan", "Allen Iverson", "LeBron James", "Richard Jefferson", "Stephon Marbury", "Shawn Marion", "Lamar Odom", "Emeka Okafor", "Amar'e Stoudemire", "Dwyane Wade"],
    2008: ["Carlos Boozer", "Jason Kidd", "LeBron James", "Deron Williams", "Michael Redd", "Dwyane Wade", "Kobe Bryant", "Dwight Howard", "Chris Bosh", "Chris Paul", "Tayshaun Prince", "Carmelo Anthony"],
    2012: ["Tyson Chandler", "Kevin Durant", "LeBron James", "Russell Westbrook", "Deron Williams", "Andre Iguodala", "Kobe Bryant", "Kevin Love", "James Harden", "Chris Paul", "Anthony Davis", "Carmelo Anthony"],
    2016: ["Jimmy Butler", "Kevin Durant", "DeAndre Jordan", "Kyle Lowry", "Harrison Barnes", "DeMar DeRozan", "Kyrie Irving", "Klay Thompson", "DeMarcus Cousins", "Paul George", "Draymond Green", "Carmelo Anthony"],
    2020: ["Bam Adebayo", "Devin Booker", "Kevin Durant", "Jerami Grant", "Draymond Green", "Jrue Holiday", "Keldon Johnson", "Zach LaVine", "Damian Lillard", "JaVale McGee", "Khris Middleton", "Jayson Tatum"],
    2024: ["Bam Adebayo", "Devin Booker", "Stephen Curry", "Anthony Davis", "Kevin Durant", "Anthony Edwards", "Joel Embiid", "Tyrese Haliburton", "Jrue Holiday", "LeBron James", "Jayson Tatum", "Derrick White"],
}

# Players whose number an NBA team retired (Wikipedia, "List of NBA retired numbers").
RETIRED = [
    "Robert Parish", "Dennis Johnson", "Kevin Garnett", "Bill Russell", "Jo Jo White", "Bob Cousy", "Tom Heinsohn",
    "Tom Sanders", "John Havlicek", "Dave Cowens", "Don Nelson", "Bill Sharman", "Ed Macauley", "Frank Ramsey",
    "Sam Jones", "K.C. Jones", "Cedric Maxwell", "Kevin McHale", "Larry Bird", "Paul Pierce", "Reggie Lewis",
    "Bob Pettit", "Dominique Wilkins", "Lou Hudson", "Pete Maravich", "Dikembe Mutombo", "Dražen Petrović",
    "Jason Kidd", "Vince Carter", "John Williamson", "Bill Melchionni", "Julius Erving", "Buck Williams",
    "Bobby Phills", "Dell Curry", "Derrick Rose", "Jerry Sloan", "Bob Love", "Michael Jordan", "Scottie Pippen",
    "Bingo Smith", "Zydrunas Ilgauskas", "Larry Nance", "Mark Price", "Austin Carr", "Nate Thurmond",
    "Brad Daugherty", "Derek Harper", "Brad Davis", "Rolando Blackman", "Mark Aguirre", "Dirk Nowitzki",
    "Alex English", "Fat Lever", "David Thompson", "Byron Beck", "Dan Issel", "Chauncey Billups", "Ben Wallace",
    "Joe Dumars", "Dennis Rodman", "Isiah Thomas", "Vinnie Johnson", "Bob Lanier", "Dave Bing", "Richard Hamilton",
    "Bill Laimbeer", "Andre Iguodala", "Wilt Chamberlain", "Tom Meschery", "Al Attles", "Chris Mullin", "Rick Barry",
    "Yao Ming", "Clyde Drexler", "Calvin Murphy", "Moses Malone", "Hakeem Olajuwon", "Elvin Hayes",
    "Rudy Tomjanovich", "George McGinnis", "Reggie Miller", "Mel Daniels", "Roger Brown", "Kobe Bryant",
    "Pau Gasol", "Michael Cooper", "Elgin Baylor", "Gail Goodrich", "Magic Johnson", "Kareem Abdul-Jabbar",
    "Shaquille O'Neal", "James Worthy", "Jerry West", "Jamaal Wilkes", "George Mikan", "Tony Allen", "Marc Gasol",
    "Zach Randolph", "Chris Bosh", "Dwyane Wade", "Tim Hardaway", "Alonzo Mourning", "Udonis Haslem",
    "Oscar Robertson", "Junior Bridgeman", "Sidney Moncrief", "Marques Johnson", "Bob Dandridge", "Jon McGlocklin",
    "Brian Winters", "Malik Sealy", "Patrick Ewing", "Earl Monroe", "Dick McGuire", "Walt Frazier", "Dick Barnett",
    "Willis Reed", "Dave DeBusschere", "Bill Bradley", "Nick Collison", "Gus Williams", "Nate McMillan",
    "Lenny Wilkens", "Spencer Haywood", "Fred Brown", "Jack Sikma", "Allen Iverson", "Dolph Schayes",
    "Maurice Cheeks", "Hal Greer", "Bobby Jones", "Billy Cunningham", "Charles Barkley", "Dick Van Arsdale",
    "Walter Davis", "Kevin Johnson", "Dan Majerle", "Steve Nash", "Tom Chambers", "Shawn Marion", "Amar'e Stoudemire",
    "Alvan Adams", "Connie Hawkins", "Paul Westphal", "Dave Twardzik", "Lionel Hollins", "Larry Steele",
    "Maurice Lucas", "Terry Porter", "Bob Gross", "Bill Walton", "Lloyd Neal", "Geoff Petrie", "Nate Archibald",
    "Mitch Richmond", "Chris Webber", "Bob Davies", "Maurice Stokes", "Peja Stojaković", "Vlade Divac",
    "Jack Twyman", "Sam Lacey", "Johnny Moore", "Avery Johnson", "Tony Parker", "Bruce Bowen", "James Silas",
    "Manu Ginóbili", "Tim Duncan", "Sean Elliott", "George Gervin", "David Robinson", "Adrian Dantley",
    "John Stockton", "Jeff Hornacek", "Karl Malone", "Darrell Griffith", "Mark Eaton", "Gus Johnson", "Wes Unseld",
    "Phil Chenier"]

# Pools that were judgement calls, now from published lists.
SOURCED = {
    "simmons-pyramid": from_list("simmons-pyramid-2010.txt"),
    "clutch": from_list("clutch-25-2026.txt"),
    "trash-talkers": from_list("br-trash-talkers-2026.txt"),
    "athletic-freaks": from_list("br-athletic-50-2011.txt"),
    "highlight-reel": from_list("br-dunkers-50-2026.txt"),
}
# Fan Favorites: every player who led the All-Star fan vote, at the seasons he led it
# (Wikipedia, "List of NBA All-Star vote leaders"). Season = the All-Star Game's year.
VOTE_LEADERS = {
    1975: "Bob McAdoo", 1976: "Rick Barry", 1977: "David Thompson", 1978: "Julius Erving", 1979: "George Gervin",
    1980: "George Gervin", 1981: "Julius Erving", 1982: "Julius Erving", 1983: "Julius Erving", 1984: "Moses Malone",
    1985: "Magic Johnson", 1986: "Magic Johnson", 1987: "Michael Jordan", 1988: "Michael Jordan", 1989: "Michael Jordan",
    1990: "Michael Jordan", 1991: "Michael Jordan", 1992: "Michael Jordan", 1993: "Michael Jordan", 1994: "Charles Barkley",
    1995: "Grant Hill", 1996: "Grant Hill", 1997: "Michael Jordan", 1998: "Michael Jordan", 2000: "Vince Carter",
    2001: "Vince Carter", 2002: "Vince Carter", 2003: "Kobe Bryant", 2004: "Vince Carter", 2005: "Yao Ming",
    2006: "Yao Ming", 2007: "LeBron James", 2008: "Kevin Garnett", 2009: "Dwight Howard", 2010: "LeBron James",
    2011: "Kobe Bryant", 2012: "Dwight Howard", 2013: "Kobe Bryant", 2014: "LeBron James", 2015: "Stephen Curry",
    2016: "Kobe Bryant", 2017: "LeBron James", 2018: "LeBron James", 2019: "LeBron James", 2020: "LeBron James",
    2021: "LeBron James", 2022: "LeBron James", 2023: "LeBron James", 2024: "Giannis Antetokounmpo",
    2025: "Giannis Antetokounmpo", 2026: "Luka Dončić",
}
