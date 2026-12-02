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
# film came out (or their prime, when they had retired), and the characters (CHARACTERS).
FILMS = {
    "space-jam": (1996, [
        # The five whose talent the Monstars stole; Jordan and Bird; the cameos (Wikipedia).
        "Michael Jordan", "Charles Barkley", "Patrick Ewing", "Larry Johnson", "Muggsy Bogues", "Shawn Bradley",
        "Larry Bird", "Danny Ainge", "Steve Kerr", "Alonzo Mourning", "Horace Grant", "A.C. Green", "Charles Oakley",
        "Luc Longley", "Cedric Ceballos", "Derek Harper", "Vlade Divac", "Brian Shaw", "Jeff Malone",
        "Bill Wennington", "Anthony Miller", "Sharone Wright", "Paul Westphal"]),
    "space-jam-2": (2021, [
        # Wikipedia's cast: the Goon Squad's real players and Draymond Green's cameo. (Chris Paul,
        # Kyle Kuzma and Kyrie Irving are only on a fan wiki.)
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
        "Shaquille O'Neal", "Anfernee Hardaway", "Larry Bird", "Bob Cousy", "Allan Houston", "Bobby Hurley",
        "Calbert Cheaney", "Keith Smart", "Eric Anderson", "Greg Graham"]),
}
FILM_CHARACTERS = {
    "space-jam": [90001],
    "space-jam-2": [90019, 90020, 90021, 90022, 90023],
    "uncle-drew": [90008, 90013, 90014, 90015, 90016, 90017, 90018],
    "like-mike": [90006],
    "hustle": [90002, 90011],
    "blue-chips": [90004, 90005, 90024],
}

# Movie characters, rated as the films show them (a top recruit, an NBA rookie, five stolen
# All-Stars), with the number the actor wore when he didn't wear one on screen.
def character(pid, name, film, team, number, positions, rating, era, accolades, double_zero=False):
    e = {"entryId": "", "playerId": pid, "name": name, "number": number, "positions": positions, "era": era,
         "team": team, "teams": [team], "rating": rating, "accolades": [film] + accolades, "country": "USA",
         "rings": 0, "draftYear": None}
    if double_zero: e["doubleZero"] = True
    return e

CHARACTERS = [
    character(90001, "The Monstars", "Space Jam", "Moron Mountain", 0, ["PF", "C"], 90, "1990s", ["Five NBA players' stolen talent"]),
    character(90002, "Bo Cruz", "Hustle", "76ers", 22, ["SF", "PF"], 76, "2020s", ["Discovered in Spain"]),
    character(90003, "Jesus Shuttlesworth", "He Got Game", "Big State", 34, ["SG", "SF"], 74, "1990s", ["Top recruit in the country"]),
    character(90004, "Neon Boudreaux", "Blue Chips", "Western University", 32, ["C"], 74, "1990s", ["Blue-chip recruit"]),
    character(90005, "Butch McRae", "Blue Chips", "Western University", 1, ["PG", "SG"], 70, "1990s", ["Blue-chip recruit"]),
    character(90006, "Calvin Cambridge", "Like Mike", "Knights", 3, ["PG"], 74, "2000s", ["Youngest player in the NBA", "Magic shoes"]),
    character(90007, "Jackie Moon", "Semi-Pro", "Flint Tropics", 33, ["SF", "PF"], 48, "1970s", ["Owner, coach and power forward"]),
    character(90008, "Uncle Drew", "Uncle Drew", "Harlem", 2, ["PG"], 78, "2010s", ["Streetball legend"]),
    character(90009, "Sidney Deane", "White Men Can't Jump", "Venice Beach", 21, ["SF", "SG"], 68, "1990s", ["Playground hustler"]),
    character(90010, "Billy Hoyle", "White Men Can't Jump", "Venice Beach", 15, ["SG"], 66, "1990s", ["Playground hustler"]),
    character(90011, "Kermit Wilts", "Hustle", "Celtics", 1, ["SF", "PF"], 79, "2020s", ["Top draft prospect"]),
    character(90012, "Scott Howard", "Teen Wolf", "Beavers", 42, ["SF"], 60, "1980s", ["Werewolf dunker"]),
    character(90013, "Big Fella", "Uncle Drew", "Harlem", 32, ["C"], 74, "2010s", ["Streetball legend"]),
    character(90014, "Preacher", "Uncle Drew", "Harlem", 4, ["PF"], 72, "2010s", ["Streetball legend"]),
    character(90015, "Lights", "Uncle Drew", "Harlem", 31, ["SG"], 73, "2010s", ["Streetball legend"]),
    character(90016, "Boots", "Uncle Drew", "Harlem", 2, ["PG"], 66, "2010s", ["Streetball legend"]),
    character(90017, "Betty Lou", "Uncle Drew", "Harlem", 9, ["C", "PF"], 72, "2010s", ["Streetball legend"]),
    character(90018, "Casper", "Uncle Drew", "Harlem", 0, ["SF"], 70, "2010s", ["Streetball legend"], double_zero=True),
    character(90019, "The Brow", "Space Jam: A New Legacy", "Goon Squad", 3, ["PF", "C"], 89, "2020s", ["Goon Squad"]),
    character(90020, "Chronos", "Space Jam: A New Legacy", "Goon Squad", 0, ["PG"], 88, "2020s", ["Goon Squad"]),
    character(90021, "Wet-Fire", "Space Jam: A New Legacy", "Goon Squad", 11, ["SG"], 87, "2020s", ["Goon Squad"]),
    character(90022, "White Mamba", "Space Jam: A New Legacy", "Goon Squad", 3, ["SG", "SF"], 84, "2020s", ["Goon Squad"]),
    character(90023, "Arachnneka", "Space Jam: A New Legacy", "Goon Squad", 30, ["PF"], 84, "2020s", ["Goon Squad"]),
    character(90024, "Ricky Roe", "Blue Chips", "Western University", 30, ["PF"], 68, "1990s", ["Blue-chip recruit"]),
    character(90025, "Jimmy Chitwood", "Hoosiers", "Hickory", 15, ["SG"], 70, "1950s", ["State champion"]),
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
    # Former players who became national or team TV analysts.
    "the-analysts": [
        "Charles Barkley", "Shaquille O'Neal", "Kenny Smith", "Chris Webber", "Grant Hill", "Reggie Miller",
        "Steve Smith", "Kevin Garnett", "Paul Pierce", "Vince Carter", "Dwyane Wade", "Jamal Crawford",
        "Robert Horry", "Gary Payton", "Jalen Rose", "Richard Jefferson", "JJ Redick", "Kendrick Perkins",
        "Isiah Thomas", "Magic Johnson", "Doug Collins", "Bill Walton", "Mark Jackson", "Brent Barry",
        "Greg Anthony", "Steve Kerr", "Chris Mullin", "Sean Elliott", "Antonio Davis", "Brian Scalabrine",
        "Rick Barry", "Bill Russell", "Tom Heinsohn", "Kevin McHale", "Dennis Scott", "Austin Rivers"],
    # Signature shoes: ESPN/Andscape's guide to every signature sneaker, and the classic ones.
    "sneaker-icons": [
        "James Harden", "Scoot Henderson", "Austin Reaves", "De'Aaron Fox", "Nikola Jokić", "Aaron Gordon",
        "Andrew Wiggins", "LeBron James", "Jaylen Brown", "Jayson Tatum", "Ja Morant", "LaMelo Ball",
        "Jimmy Butler", "Damian Lillard", "Giannis Antetokounmpo", "Stephen Curry", "Michael Jordan",
        "Anthony Edwards", "Luka Dončić", "Donovan Mitchell", "Klay Thompson", "Kevin Durant", "Gordon Hayward",
        "Kyrie Irving", "Devin Booker", "CJ McCollum", "Isaac Okoro", "Zion Williamson", "Russell Westbrook",
        "Dwyane Wade", "Kawhi Leonard", "Trae Young", "Derrick Rose", "Allen Iverson", "Langston Galloway",
        "Paul George", "Spencer Dinwiddie", "Kobe Bryant", "Lou Williams", "Chris Paul", "Joel Embiid",
        "Tony Parker", "Lonzo Ball", "Rajon Rondo", "Dwight Howard", "Carmelo Anthony", "Jimmer Fredette",
        "Walt Frazier", "Kareem Abdul-Jabbar", "Shaquille O'Neal", "Anfernee Hardaway", "Charles Barkley",
        "Scottie Pippen", "Patrick Ewing", "Gary Payton", "Grant Hill", "Tracy McGrady", "Kevin Garnett",
        "Vince Carter", "Stephon Marbury", "Alonzo Mourning", "Shawn Kemp", "Larry Johnson", "John Wall"],
    # Rap releases (Complex, "The complete history of NBA rappers"; Revolt).
    "players-who-rap": [
        "Shaquille O'Neal", "Kobe Bryant", "Allen Iverson", "Chris Webber", "Damian Lillard", "Tony Parker",
        "Lou Williams", "Lonzo Ball", "Iman Shumpert", "Marvin Bagley III", "Metta World Peace", "Stephen Jackson",
        "Troy Hudson", "Joe Smith", "Delonte West", "Steve Francis", "Kevin Durant", "Gary Payton",
        "Dennis Scott", "Malik Sealy", "Isaiah Rider", "Brian Shaw", "Jason Kidd", "Dana Barros", "Cedric Ceballos",
        "Andre Drummond", "Miles Bridges"],
    # Yahoo Sports' 25 best left-handed players and its honorable mentions, and Jalen Brunson.
    "left-handed": [
        "Tayshaun Prince", "Derrick Coleman", "Dick Barnett", "Julius Randle", "Sam Perkins", "Domantas Sabonis",
        "DeAndre Jordan", "Lamar Odom", "Toni Kukoč", "Zach Randolph", "Mike Conley", "Chris Mullin",
        "Billy Cunningham", "Gail Goodrich", "Bob Lanier", "Manu Ginóbili", "Artis Gilmore", "Lenny Wilkens",
        "Dave Cowens", "Nate Archibald", "Chris Bosh", "Willis Reed", "James Harden", "David Robinson",
        "Bill Russell", "Zion Williamson", "Anthony Mason", "Ben Simmons", "Jalen Rose", "David Lee",
        "Nick Van Exel", "Thaddeus Young", "De'Aaron Fox", "Jalen Brunson"],
    # One college season, then the NBA (the rule's era, 2006 on).
    "one-and-done": [
        "Kevin Durant", "Greg Oden", "Mike Conley", "Kevin Love", "Derrick Rose", "Michael Beasley", "O.J. Mayo",
        "Eric Gordon", "Jerryd Bayless", "DeMar DeRozan", "Tyreke Evans", "John Wall", "DeMarcus Cousins",
        "Derrick Favors", "Kyrie Irving", "Tobias Harris", "Brandon Knight", "Anthony Davis", "Bradley Beal",
        "Andre Drummond", "Austin Rivers", "Nerlens Noel", "Shabazz Muhammad", "Andrew Wiggins", "Jabari Parker",
        "Julius Randle", "Aaron Gordon", "Zach LaVine", "Joel Embiid", "Karl-Anthony Towns", "D'Angelo Russell",
        "Jahlil Okafor", "Myles Turner", "Kelly Oubre Jr.", "Devin Booker", "Ben Simmons", "Brandon Ingram",
        "Jaylen Brown", "Jamal Murray", "Markelle Fultz", "Lonzo Ball", "Jayson Tatum", "De'Aaron Fox",
        "Jonathan Isaac", "Bam Adebayo", "Malik Monk", "Deandre Ayton", "Marvin Bagley III", "Jaren Jackson Jr.",
        "Trae Young", "Wendell Carter Jr.", "Shai Gilgeous-Alexander", "Michael Porter Jr.", "Zion Williamson",
        "RJ Barrett", "Darius Garland", "Tyler Herro", "Anthony Edwards", "Tyrese Maxey", "Cade Cunningham",
        "Evan Mobley", "Scottie Barnes", "Paolo Banchero", "Jabari Smith Jr.", "Cooper Flagg"],
}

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

EDITORIAL = json.load(open(os.path.join(H, "editorial.json")))  # judgement pools, members as chosen
EDITORIAL["highlight-reel"] = [n for n in EDITORIAL["highlight-reel"] if n != "Desmond Bane"] + [
    "Shawn Kemp", "Jason Williams", "Pete Maravich", "Kyrie Irving"]
