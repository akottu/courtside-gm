import type { Coach } from "@/domain/modes/franchiseCoach";

/**
 * Franchise of the Month's head coaches (src/domain/modes/franchiseCoach): a
 * rating, the team he's best known for (his colors on the board), and one
 * style, the part of a roster he lifts. Ratings are the game's own call.
 */
export const COACHES: readonly Coach[] = [
  { id: "phil-jackson", name: "Phil Jackson", rating: 99, style: "triangle", team: "Bulls" },
  { id: "gregg-popovich", name: "Gregg Popovich", rating: 98, style: "motion", team: "Spurs" },
  { id: "red-auerbach", name: "Red Auerbach", rating: 97, style: "defense", team: "Celtics" },
  { id: "pat-riley", name: "Pat Riley", rating: 96, style: "star", team: "Lakers" },
  { id: "steve-kerr", name: "Steve Kerr", rating: 94, style: "pace", team: "Warriors" },
  { id: "erik-spoelstra", name: "Erik Spoelstra", rating: 93, style: "development", team: "Heat" },
  { id: "chuck-daly", name: "Chuck Daly", rating: 92, style: "defense", team: "Pistons" },
  { id: "jerry-sloan", name: "Jerry Sloan", rating: 91, style: "motion", team: "Jazz" },
  { id: "red-holzman", name: "Red Holzman", rating: 90, style: "motion", team: "Knicks" },
  { id: "larry-brown", name: "Larry Brown", rating: 90, style: "defense", team: "Pistons" },
  { id: "doc-rivers", name: "Doc Rivers", rating: 89, style: "star", team: "Celtics" },
  { id: "rick-carlisle", name: "Rick Carlisle", rating: 89, style: "motion", team: "Mavericks" },
  { id: "k-c-jones", name: "K.C. Jones", rating: 89, style: "triangle", team: "Celtics" },
  { id: "mike-dantoni", name: "Mike D'Antoni", rating: 88, style: "pace", team: "Suns" },
  { id: "rudy-tomjanovich", name: "Rudy Tomjanovich", rating: 88, style: "star", team: "Rockets" },
  { id: "don-nelson", name: "Don Nelson", rating: 88, style: "pace", team: "Warriors" },
  { id: "lenny-wilkens", name: "Lenny Wilkens", rating: 88, style: "development", team: "SuperSonics" },
  { id: "joe-mazzulla", name: "Joe Mazzulla", rating: 87, style: "pace", team: "Celtics" },
  { id: "tom-thibodeau", name: "Tom Thibodeau", rating: 86, style: "defense", team: "Bulls" },
  { id: "tyronn-lue", name: "Tyronn Lue", rating: 86, style: "star", team: "Cavaliers" },
  { id: "michael-malone", name: "Michael Malone", rating: 86, style: "triangle", team: "Nuggets" },
  { id: "mike-budenholzer", name: "Mike Budenholzer", rating: 86, style: "development", team: "Bucks" },
  { id: "nick-nurse", name: "Nick Nurse", rating: 85, style: "defense", team: "Raptors" },
  { id: "george-karl", name: "George Karl", rating: 85, style: "pace", team: "SuperSonics" },
  { id: "frank-vogel", name: "Frank Vogel", rating: 84, style: "defense", team: "Lakers" },
  { id: "hubie-brown", name: "Hubie Brown", rating: 82, style: "development", team: "Grizzlies" },
];
