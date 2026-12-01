// Film catalogue for LATE FEE VIDEO. Everything here is invented: titles, people, copy.
//
// Module boundary (kept stable for whoever deepens the catalogue):
//   SECTIONS        genre sections in shelf order: { id, label, band, bandDark, ink }
//   FILMS           array of film objects, alphabetical inside each section:
//                   { id, index, section, title, year, runtime ("1:47"), genres [..], director,
//                     cast [3], tagline, synopsis, code ("8FF-0GZ"), rented ("19 JUL 1998"),
//                     letter (shelving initial, articles ignored),
//                     crew [2], age ("12+"),
//                     art: { layout, motif, sticker, palette: [bg, bg2, accent, title, ink] } }
//   filmsOf(id)     films of one section
//   sectionById(id)
// coverart.js reads only `title`, `director`, `cast`, `year`, `tagline`, `synopsis`, `genres`,
// `code`, `section` and `art` from a film.

import { makeRng } from './config.js';

export const SECTIONS = [
  { id: 'new', label: 'NEW RELEASES', band: '#c5202b', bandDark: '#7d1019', ink: '#fff3c9' },
  { id: 'family', label: 'FAMILY', band: '#2b8f9c', bandDark: '#17525b', ink: '#fff7d6' },
  { id: 'comedy', label: 'COMEDY', band: '#e9c41c', bandDark: '#a8860a', ink: '#c5202b' },
  { id: 'action', label: 'ACTION', band: '#d6541c', bandDark: '#86300c', ink: '#ffd23a' },
  { id: 'horror', label: 'HORROR', band: '#4b2170', bandDark: '#241038', ink: '#9dff3a' },
  { id: 'scifi', label: 'SCI-FI', band: '#1f47b8', bandDark: '#0f2466', ink: '#5cf2ff' },
  { id: 'drama', label: 'DRAMA', band: '#7c1f3a', bandDark: '#45101f', ink: '#f1d9a0' },
  { id: 'thriller', label: 'THRILLER', band: '#2c7a4b', bandDark: '#143d25', ink: '#f4f4ee' },
];

// [section, title, year, minutes, genres, tagline, synopsis, layout, palette]
const ROWS = [
  ['new', 'Chrome Sundae', 1998, 104, 'ACTION · COMEDY', 'Two scoops of trouble. Extra nuts.', 'A getaway driver hides out as an ice-cream man and accidentally becomes the most popular person in a town full of witnesses.', 'sunburst', ['#f25c9a', '#ffd23a', '#2de0d0', '#ffffff', '#27103a']],
  ['new', 'Desert Glasshouse', 1999, 118, 'THRILLER · MYSTERY', 'Every room has a view. Every view has a price.', 'A night clerk at a desert motel built entirely of windows starts keeping notes on the guests who never check out.', 'night', ['#0c1a2e', '#1f6f8a', '#ffb347', '#f4f4ee', '#05080f']],
  ['new', 'High Tide Heist', 1998, 97, 'ACTION · CRIME', 'The vault opens twice a day.', 'Five surfers with a tide table plan to rob an island bank that is only reachable for forty minutes at a time.', 'blocks', ['#0e7c86', '#f4a340', '#f2e6c4', '#ffffff', '#0b2530']],
  ['new', 'Parole Summer', 1999, 101, 'COMEDY · DRAMA', 'Ninety days. One ankle monitor. Zero chill.', 'Fresh out and stuck at his aunt’s lake house, a small-time forger tries to stay inside a two-hundred-foot radius of good behaviour.', 'stripes', ['#ff7a2f', '#ffe08a', '#1b4f72', '#1b2a3a', '#1b2a3a']],
  ['new', 'Sidecar West', 1997, 126, 'DRAMA · WESTERN', 'Some debts are paid in miles.', 'A retired stunt rider hauls her late partner’s motorcycle across three states to a race neither of them ever finished.', 'frame', ['#e9dcc0', '#b5542a', '#3a2a22', '#3a2a22', '#3a2a22']],
  ['new', "Saturday's Robot", 1999, 92, 'FAMILY · SCI-FI', 'He only works weekends.', 'A lonely kid wins a factory robot in a raffle and has exactly one day a week to teach it how to have fun.', 'cartoon', ['#59c3ff', '#ffe45c', '#ff5c5c', '#ffffff', '#16325c']],
  ['new', 'Velvet Intercept', 1998, 111, 'ACTION · SPY', 'She never misses a signal.', 'A nightclub singer moonlighting as a codebreaker has one set to decode a message hidden in her own encore.', 'silhouette', ['#5b1a6e', '#e0218a', '#ffd23a', '#ffffff', '#1a0822']],

  ['family', 'Captain Waffle', 1994, 88, 'FAMILY · ADVENTURE', 'Breakfast is served. Evil is toast.', 'A diner cook’s griddle is struck by lightning and the short stack becomes the city’s crispiest crime fighter.', 'sunburst', ['#ffb62e', '#ff6b3d', '#7a3b12', '#ffffff', '#4a2208']],
  ['family', "Grandma's Jetpack", 1996, 91, 'FAMILY · COMEDY', 'Bingo night just got airborne.', 'Two cousins discover what Grandma really built in the garage during her years at the aerospace plant.', 'cartoon', ['#8fd3ff', '#b8f28a', '#ff7ab0', '#ffffff', '#234a7a']],
  ['family', 'The Moon Is a Trampoline', 1992, 84, 'FAMILY · FANTASY', 'Bounce higher than bedtime.', 'When a girl can’t sleep, the night sky lowers a ladder and invites her up for one enormous jump.', 'night', ['#1b2a6b', '#5c4fd6', '#fff2a8', '#fff7d6', '#0c1233']],
  ['family', 'My Babysitter Is a Lighthouse', 1995, 93, 'FAMILY · COMEDY', 'She’s tall. She’s bright. She’s in charge.', 'Three siblings on a foggy island are left in the care of the only thing that never blinks.', 'blocks', ['#f2f0e6', '#e84a3c', '#2b8f9c', '#1e3d59', '#1e3d59']],
  ['family', 'Otters in Orbit', 1997, 86, 'FAMILY · SCI-FI', 'One small splash for otterkind.', 'A river family stows away on a weather satellite and has to hold paws all the way home.', 'grid', ['#0d2b52', '#19b5c8', '#ffd23a', '#ffffff', '#07162b']],
  ['family', "Pickle and the Wizard's Sock", 1993, 90, 'FAMILY · FANTASY', 'Magic comes in pairs. Mostly.', 'A dachshund swallows half of a wizard’s enchanted laundry and starts granting very small wishes.', 'stripes', ['#7bd66b', '#f7f39a', '#8a4fff', '#3b1d6e', '#3b1d6e']],
  ['family', 'Turbo Tortoise', 1991, 82, 'FAMILY · SPORTS', 'Slow and steady had a tune-up.', 'A tortoise with a go-kart engine and a nervous hare for a pit crew enters the county fair derby.', 'silhouette', ['#2fa84f', '#f7e03c', '#e8452c', '#ffffff', '#0f3d1e']],

  ['comedy', 'Assistant to the Best Man', 1996, 99, 'COMEDY · ROMANCE', 'Always a groomsman’s helper. Never a groomsman.', 'A professional wedding fixer has forty-eight hours to hide a missing ring, a goat and his own feelings.', 'blocks', ['#f6d32d', '#ffffff', '#e23b3b', '#1f1f1f', '#1f1f1f']],
  ['comedy', 'The Alimony League', 1993, 95, 'COMEDY · SPORTS', 'He’s one strike from solvent.', 'A washed-up league champ enters a televised tournament to pay off three ex-wives who are all on the rival team.', 'sunburst', ['#e23b3b', '#f6d32d', '#ffffff', '#ffffff', '#3a0d0d']],
  ['comedy', 'Cubicle Safari', 1997, 94, 'COMEDY · WORKPLACE', 'It’s a jungle on the fourth floor.', 'A wildlife documentarian loses his funding and starts narrating the mating rituals of a paper company.', 'stripes', ['#f29a2e', '#fff1c9', '#2f6b3a', '#2a2118', '#2a2118']],
  ['comedy', 'Double Coupon Day', 1990, 89, 'COMEDY · CAPER', 'The savings are criminal.', 'Four retirees plan the perfect supermarket heist using nothing but expired coupons and a mobility scooter.', 'frame', ['#fff6dc', '#e23b3b', '#1d5fa8', '#e23b3b', '#1d2a44']],
  ['comedy', 'Food Court Royale', 1995, 97, 'ACTION · COMEDY', 'Licence to grill.', 'A mall security trainee and a pretzel vendor uncover an international smuggling ring behind the smoothie stand.', 'silhouette', ['#ffd91a', '#ff8a1a', '#1f1f1f', '#1f1f1f', '#1f1f1f']],
  ['comedy', 'The Leaf Blower Incident', 1998, 92, 'COMEDY · SUBURBAN', 'One cul-de-sac. One extension cord. Total war.', 'A feud over yard work escalates until the entire homeowners’ association has chosen a side and a power tool.', 'cartoon', ['#9be15d', '#fdf7b2', '#ff6f3c', '#ffffff', '#255c2b']],
  ['comedy', 'My Dentist the Spy', 1992, 96, 'COMEDY · SPY', 'Open wide. Say nothing.', 'A hypochondriac suspects his new dentist is hiding microfilm in his molars and is, annoyingly, correct.', 'grid', ['#19a7a0', '#f4f4ee', '#ffcf33', '#ffffff', '#0c3b3a']],

  ['action', 'Bullet Tax', 1989, 103, 'ACTION · CRIME', 'Everybody pays.', 'A burned auditor with a grudge and a grenade launcher collects on every dirty ledger in the city.', 'stripes', ['#16161a', '#e2371f', '#ffd23a', '#ffd23a', '#000000']],
  ['action', 'Concrete Falcon', 1991, 108, 'ACTION · THRILLER', 'He doesn’t land. He impacts.', 'A demolition expert falsely blamed for a tower collapse hunts the developers who wired it to fall.', 'silhouette', ['#d6541c', '#2b2b30', '#f4f4ee', '#ffffff', '#141416']],
  ['action', 'Detonation Avenue', 1994, 112, 'ACTION · DISASTER', 'Next stop: everything.', 'A bus driver on her last shift learns that every traffic light on her route is a trigger.', 'sunburst', ['#ff5a1f', '#ffd23a', '#16161a', '#ffffff', '#16161a']],
  ['action', 'Fury Clearance', 1987, 98, 'ACTION · MARTIAL ARTS', 'Everything must go.', 'A warehouse night guard defends a going-out-of-business sale from a syndicate that wants what’s in aisle nine.', 'blocks', ['#ffcb1f', '#e2371f', '#16161a', '#16161a', '#16161a']],
  ['action', 'Overpass Reckoning', 1996, 115, 'ACTION · ROAD', 'Four lanes. No mercy.', 'Two rival tow-truck crews are forced to convoy a witness across a city that has been paid to stop them.', 'grid', ['#231942', '#ff6b1f', '#ffd23a', '#ffffff', '#0e0a1c']],
  ['action', 'Red Harbor Protocol', 1990, 121, 'ACTION · SPY', 'The cold war just docked.', 'A dockworker finds a submarine captain’s codebook in a shipping crate and both navies want it back by dawn.', 'night', ['#1a0c0c', '#b3261e', '#f2c14e', '#f4f4ee', '#0a0404']],
  ['action', 'Steel Monsoon', 1993, 106, 'ACTION · WAR', 'When it rains, it rounds.', 'A helicopter mechanic and a river pilot run a one-boat blockade through the worst storm of the decade.', 'frame', ['#2b3a2e', '#d6a21c', '#e2371f', '#f2e6c4', '#111a12']],

  ['horror', 'Basement Choir', 1986, 91, 'HORROR · SUPERNATURAL', 'They rehearse every night. Nobody taught them the words.', 'A church organist follows the harmonies under the floorboards and finds a congregation that never left.', 'night', ['#120a1c', '#5e1c8a', '#9dff3a', '#e8ffd0', '#06030a']],
  ['horror', 'The Crawling Hour', 1984, 87, 'HORROR · CREATURE', '3:07 a.m. Don’t look at the ceiling.', 'Every night at the same minute, something in a seaside boarding house moves one room closer.', 'silhouette', ['#0f1a14', '#b3261e', '#e8e2c8', '#e8e2c8', '#050806']],
  ['horror', "Don't Feed the Attic", 1988, 93, 'HORROR · COMEDY', 'It’s been hungry since the last owners.', 'A newlywed couple ignores one handwritten rule taped inside the hallway cupboard.', 'stripes', ['#1c0d0d', '#8a1414', '#f2c14e', '#f2c14e', '#000000']],
  ['horror', 'Grave Shift at Pump 9', 1989, 90, 'HORROR · SLASHER', 'Pay inside. Stay inside.', 'The overnight attendant at a highway gas station notices the same car pulling in again and again, emptier each time.', 'grid', ['#0a1420', '#16c26b', '#ff3b3b', '#eafff2', '#04080d']],
  ['horror', 'Harvest of Teeth', 1982, 89, 'HORROR · FOLK', 'The corn is counting.', 'A travelling dentist arrives in a farming town where no one over forty has ever smiled.', 'sunburst', ['#d6861c', '#3a1408', '#f2e2b0', '#f2e2b0', '#1c0a04']],
  ['horror', 'Night Nursery', 1991, 95, 'HORROR · PSYCHOLOGICAL', 'Something else is on the monitor.', 'A sleep-deprived father hears a second lullaby coming through the baby monitor, sung slightly behind his own.', 'frame', ['#101018', '#6f6aa8', '#ffb3c7', '#e9e6ff', '#07070c']],
  ['horror', 'What the Lake Kept', 1987, 97, 'HORROR · MYSTERY', 'It gives everything back. Eventually.', 'A drought lowers a mountain reservoir far enough to show the roofs of the town beneath, and the lights still on.', 'blocks', ['#0d2a33', '#0a0f14', '#7fe0d0', '#dff7f2', '#04090c']],

  ['scifi', 'Andromeda FM', 1985, 100, 'SCI-FI · COMEDY', 'All requests. All galaxies.', 'A late-night radio host starts taking calls from a listener whose signal left home two million years ago.', 'grid', ['#12063a', '#ff2fa0', '#3df2ff', '#ffffff', '#07021a']],
  ['scifi', 'Colony Zero-Nine', 1989, 117, 'SCI-FI · THRILLER', 'Population: recounting.', 'The census computer on a mining moon insists there is one more colonist than there are beds.', 'blocks', ['#c9d6df', '#1f47b8', '#ff5a1f', '#0f1a33', '#0f1a33']],
  ['scifi', 'The Europa Mixtape', 1994, 105, 'SCI-FI · ROMANCE', 'Side A: goodbye. Side B: hello.', 'An ice-drill engineer falls for the voice on a cassette that keeps arriving from a ship that hasn’t launched yet.', 'sunburst', ['#1b2d6b', '#3df2ff', '#ff8ad1', '#ffffff', '#0a1233']],
  ['scifi', 'Ghost Orbit', 1991, 109, 'SCI-FI · HORROR', 'Something is still up there.', 'A salvage crew boards a station that was decommissioned thirty years ago and finds the coffee still warm.', 'night', ['#05070f', '#27408b', '#9fe8ff', '#dff4ff', '#020308']],
  ['scifi', 'Laser Monk', 1983, 94, 'SCI-FI · MARTIAL ARTS', 'Enlightenment at 600 nanometres.', 'The last disciple of a mountaintop observatory must defend its lens from a warlord who wants to weaponise the sunrise.', 'silhouette', ['#ff3d2e', '#ffb400', '#1a1a2e', '#ffffff', '#1a1a2e']],
  ['scifi', 'The Photocopy Dimension', 1996, 96, 'SCI-FI · SATIRE', 'Please collate.', 'An office temp steps through a jammed copier and into a world where everyone is slightly lighter than the original.', 'stripes', ['#e9eef2', '#1f47b8', '#111111', '#111111', '#111111']],
  ['scifi', 'Tomorrow Was Cancelled', 1998, 113, 'SCI-FI · MYSTERY', 'Refunds available yesterday.', 'A train conductor is the only person who notices that the same Thursday has been rescheduled eleven times.', 'frame', ['#101820', '#2de0d0', '#ff5a8a', '#eafcff', '#080c10']],

  ['drama', 'A Field of Small Fires', 1990, 129, 'DRAMA · PERIOD', 'They burned the stubble. The rest caught later.', 'Three sisters bring in their father’s final harvest while deciding which of them will sell the land.', 'frame', ['#efe3c8', '#a3401f', '#2d2a26', '#2d2a26', '#2d2a26']],
  ['drama', 'Ferrymen of March', 1987, 122, 'DRAMA · HISTORY', 'The river froze. The work did not.', 'Two brothers run the last cable ferry on a northern river through the winter that ends the trade.', 'blocks', ['#3a5a78', '#d9e2e8', '#b3261e', '#ffffff', '#16222e']],
  ['drama', 'Letters from a Closed Hotel', 1993, 116, 'DRAMA · ROMANCE', 'Room 214 is still receiving mail.', 'A caretaker answers decades of love letters addressed to guests of a grand hotel that shut before she was born.', 'night', ['#2a1a2e', '#7c1f3a', '#f1d9a0', '#f1d9a0', '#120a14']],
  ['drama', 'Nine Winters in Omaha', 1995, 134, 'DRAMA · FAMILY', 'Home is the place you keep leaving.', 'A long-haul trucker measures his daughter’s childhood by the snow on the same driveway.', 'stripes', ['#dfe6ea', '#7d93a6', '#7c1f3a', '#1c2733', '#1c2733']],
  ['drama', 'Paper Lanterns, Iron Rain', 1989, 124, 'DRAMA · WAR', 'A festival. A front line. One night.', 'A field nurse and a village lantern-maker keep a blackout town lit for the children who refuse to sleep.', 'sunburst', ['#7c1f3a', '#f2a03d', '#fff0c9', '#fff0c9', '#2a0a14']],
  ['drama', 'Rounding Down', 1997, 110, 'DRAMA · CRIME', 'He kept everyone’s books but his own.', 'A small-town bookkeeper realises the church, the mill and the mayor have all been rounding in the same direction.', 'silhouette', ['#22313f', '#c9b037', '#e8e2c8', '#e8e2c8', '#0f171e']],
  ['drama', 'What the River Owes', 1992, 119, 'DRAMA · LEGAL', 'The flood took the town. The town took it to court.', 'A retired schoolteacher becomes the unlikely lead plaintiff against the company that moved the levee.', 'grid', ['#3b2f2a', '#c96f2e', '#f2e6c4', '#f2e6c4', '#1a1411']],

  ['thriller', 'Alibi for a Stranger', 1988, 107, 'THRILLER · NOIR', 'She swore he was with her. She’d never seen him before.', 'A court stenographer lies on the stand for a man she doesn’t know and spends the week finding out why.', 'silhouette', ['#0f2a1e', '#2c7a4b', '#f4f4ee', '#f4f4ee', '#06120c']],
  ['thriller', 'Dead Air at 3 A.M.', 1990, 99, 'THRILLER · MYSTERY', 'Caller, you’re on the air. Caller?', 'A graveyard-shift DJ recognises the background noise on a prank call as the inside of her own apartment.', 'grid', ['#111316', '#e23b3b', '#f4f4ee', '#ffffff', '#000000']],
  ['thriller', 'Knife in the Rolodex', 1986, 102, 'THRILLER · CORPORATE', 'Someone is working late. Permanently.', 'An executive assistant notices that every contact filed under one letter has stopped answering the phone.', 'stripes', ['#f4f4ee', '#111316', '#e23b3b', '#111316', '#111316']],
  ['thriller', 'The Embassy Piano', 1994, 114, 'THRILLER · ESPIONAGE', 'The walls don’t have ears. The floor does.', 'A piano tuner hired by an embassy realises the instrument has been strung to record every conversation in the hall.', 'frame', ['#1b1f2a', '#2c7a4b', '#d9c27a', '#e9e2c8', '#0c0e14']],
  ['thriller', 'The Reykjavik Ledger', 1992, 123, 'THRILLER · SPY', 'Twelve names. Eleven still breathing.', 'A translator at a trade summit is handed the wrong briefcase and four days to give it back to the right side.', 'blocks', ['#dfe9ee', '#1d3f5e', '#e23b3b', '#10202e', '#10202e']],
  ['thriller', 'Static on Line Two', 1997, 96, 'THRILLER · TECH', 'Please hold. Someone is listening.', 'A telephone repairman traces a hum on a suburban exchange to a switchboard that was never installed.', 'night', ['#081418', '#19b5c8', '#f7e03c', '#eafcff', '#03080a']],
  ['thriller', 'Zero Visibility Blues', 1991, 105, 'THRILLER · ROAD', 'Fog rolled in. One car rolled out.', 'A saxophonist driving a borrowed sedan through a mountain pass discovers what the last driver left in the trunk.', 'sunburst', ['#243b55', '#8fa9c2', '#f2c14e', '#ffffff', '#0e1924']],
  ['new', 'Algorithm & Blues', 1999, 98, 'COMEDY · MUSIC', 'He can’t sing. The machine can’t stop.', 'A karaoke-bar owner reprograms a scoring machine to flatter the regulars and accidentally creates the town’s harshest critic.', 'grid', ['#2a0f3d', '#ff5fa2', '#fff06a', '#ffffff', '#12061c']],
  ['new', 'Exact Change Only', 1998, 103, 'THRILLER · ROAD', 'Lane four never closes.', 'A bridge toll collector on the night shift keeps a tally of one sedan that crosses over and over without ever coming back.', 'night', ['#0a1626', '#c9502a', '#ffd76a', '#fff3d6', '#04090f']],
  ['new', 'Rink Rats Forever', 1997, 95, 'COMEDY · SPORTS', 'They peaked in the second period.', 'A beer-league hockey team reunites to save their rink from becoming a parking structure, one bad knee at a time.', 'stripes', ['#dff1ff', '#2f6fd6', '#e23b3b', '#12305c', '#12305c']],

  ['family', 'Admiral Noodle and the Soup Fleet', 1996, 85, 'FAMILY · ADVENTURE', 'Anchors aweigh. Spoons at the ready.', 'A bathtub navy of kitchen utensils sets sail to rescue a rubber duck from the far side of the drain.', 'blocks', ['#ffd76a', '#2b8f9c', '#e84a3c', '#1e3d59', '#1e3d59']],
  ['family', 'The Hiccup That Ate Tuesday', 1994, 81, 'FAMILY · COMEDY', 'Hold your breath. Count to fun.', 'One enormous hiccup bounces a whole second-grade class clean out of the calendar.', 'cartoon', ['#ff9ecb', '#c9f27a', '#5c6cff', '#ffffff', '#5a1e4a']],
  ['family', 'Zip, Zap & Zucchini', 1998, 88, 'FAMILY · MYSTERY', 'Three detectives. Two are vegetables.', 'A kid sleuth and her garden-grown partners investigate who has been eating the school science fair.', 'sunburst', ['#3fbf6a', '#fff06a', '#ff7a2f', '#ffffff', '#12401f']],

  ['comedy', "Honk If You're Married", 1994, 93, 'COMEDY · ROAD', 'Just hitched. Mostly lost.', 'Two strangers who wake up wed in a rental car drive it back across four states to return the deposit and each other.', 'stripes', ['#ff6fae', '#fff3f8', '#2bb3c0', '#3a1030', '#3a1030']],
  ['comedy', 'Night School for Mimes', 1991, 90, 'COMEDY · SLAPSTICK', 'Nobody talks. Everybody graduates.', 'A disbarred lawyer hides out in the only evening class with open seats and learns to argue without a word.', 'silhouette', ['#f4f4ee', '#c9c9c0', '#e23b3b', '#111111', '#111111']],
  ['comedy', 'Wedding DJ of the Year', 1999, 96, 'COMEDY · MUSIC', 'He takes requests. He takes it personally.', 'A small-town disc jockey must win a regional battle of the wedding DJs using only his late uncle’s polka collection.', 'grid', ['#3a1466', '#ff3fa0', '#ffe14a', '#ffffff', '#16062b']],

  ['action', 'Avalanche Clause', 1995, 109, 'ACTION · ADVENTURE', 'Read the fine print. Then run.', 'An insurance investigator trapped at a ski resort discovers the policy pays out only if the whole mountain comes down.', 'blocks', ['#e8f3fa', '#2a6fb5', '#e2371f', '#102a44', '#102a44']],
  ['action', 'Hard Hat Vendetta', 1992, 101, 'ACTION · REVENGE', 'He builds. He breaks.', 'A crane operator framed for a site accident takes the long way down through forty storeys of corrupt management.', 'silhouette', ['#ffcf1f', '#ff8a1c', '#1c1c1e', '#1c1c1e', '#1c1c1e']],
  ['action', 'Zero Hour Ferry', 1997, 104, 'ACTION · THRILLER', 'Nine miles of water. No way off.', 'An off-duty harbour pilot is the only passenger who notices the evening ferry has changed course.', 'night', ['#06202b', '#0e6f86', '#ff6b1f', '#f2f7f9', '#020b0f']],

  ['horror', "The Babysitter's Answering Machine", 1990, 92, 'HORROR · THRILLER', 'You have nine new messages. They’re all from upstairs.', 'A college student house-sits for a weekend and plays back a tape that seems to be recording tomorrow night.', 'grid', ['#12060a', '#c21f3a', '#ffe14a', '#fff0f0', '#060203']],
  ['horror', 'Mildew', 1985, 86, 'HORROR · BODY', 'It’s in the walls. It’s in the lungs.', 'New tenants scrub a stain off a bathroom ceiling and spend the summer watching it come back shaped like them.', 'blocks', ['#2f3a1c', '#0c0f08', '#b7e04a', '#e6f5b8', '#070905']],
  ['horror', 'Vespers for the Drowned', 1983, 98, 'HORROR · GOTHIC', 'The tide comes in singing.', 'A young priest sent to close a cliffside chapel finds the evening service already under way below the waterline.', 'frame', ['#0c1418', '#3d5a64', '#c9d6c0', '#dfe9e2', '#05090b']],

  ['scifi', 'Battery Low on Mars', 1997, 102, 'SCI-FI · SURVIVAL', 'Seven percent. Forty million miles.', 'A rover technician stranded at an outpost has to choose which of her three machines gets the last charge.', 'stripes', ['#c9502a', '#f2a65a', '#2de0d0', '#ffffff', '#3a1408']],
  ['scifi', 'The Quantum Laundromat', 1993, 97, 'SCI-FI · COMEDY', 'Every sock goes somewhere.', 'A physics dropout running a coin-op discovers dryer nine returns clothes from a slightly better version of town.', 'blocks', ['#9fe3ff', '#ffffff', '#ff5fa2', '#16325c', '#16325c']],
  ['scifi', 'Zenith Minus One', 1987, 111, 'SCI-FI · ADVENTURE', 'One second before the top of the sky.', 'A test pilot who blacked out at the edge of space returns with sixty minutes of memory that never happened on the ground.', 'grid', ['#0b1038', '#7a3cff', '#ffb62e', '#ffffff', '#04061c']],

  ['drama', "Bridges We Didn't Burn", 1996, 121, 'DRAMA · FAMILY', 'Some crossings stay open.', 'Estranged twins inherit a failing toll bridge and have one season to agree on anything at all.', 'blocks', ['#d9c8a8', '#5a6e7a', '#b3412a', '#2a2f33', '#2a2f33']],
  ['drama', 'Half a Piano', 1991, 113, 'DRAMA · MUSIC', 'He left her the low notes.', 'A divorce settlement splits a concert grand down the middle and two stubborn musicians keep practising their halves.', 'frame', ['#1c1a1a', '#b08a3c', '#efe6d2', '#efe6d2', '#0c0b0b']],
  ['drama', 'The Year We Sold the Boat', 1998, 127, 'DRAMA · COMING OF AGE', 'Summer ended. Nobody told the dock.', 'A fishing family’s youngest keeps a ledger of everything that leaves the harbour the year the cannery shuts.', 'stripes', ['#f2e8d0', '#3f7f93', '#c9502a', '#1f3640', '#1f3640']],

  ['thriller', 'Blackout on Mercer Street', 1989, 100, 'THRILLER · CRIME', 'Forty minutes of dark. One open window.', 'During a city-wide power cut, a locksmith realises every job he did that week was on the same block.', 'night', ['#0b0b12', '#3a2f6b', '#ffcf5a', '#fff6dc', '#040407']],
  ['thriller', 'Fingerprints in the Frost', 1993, 108, 'THRILLER · MYSTERY', 'Evidence melts by noon.', 'A small-town deputy has until sunrise to photograph the only clue on a greenhouse full of prize orchids.', 'blocks', ['#eaf4f7', '#3c6e7d', '#111d22', '#0e1a1f', '#0e1a1f']],
  ['thriller', "The Seventh Floor Isn't There", 1995, 106, 'THRILLER · PARANOIA', 'The elevator skips it. The stairs don’t.', 'A night-shift courier keeps being handed packages addressed to a level her building swears was never built.', 'grid', ['#101418', '#2c7a4b', '#e2e23b', '#f4f4ee', '#06080a']],
];

// Art direction: which key-art layout (and motif) each title gets. Titles not listed keep the layout
// from their row above. Layouts live in layouts-a/b/c.js.
const ART = {
  'Desert Glasshouse': 'blinds', 'High Tide Heist': 'heads:3', 'Parole Summer': 'polaroids', 'Sidecar West': 'profile',
  "Saturday's Robot": 'critter:robot', 'Algorithm & Blues': 'bigtype', 'Exact Change Only': 'road', 'Rink Rats Forever': 'buddy',
  'Otters in Orbit': 'cosmos', "Pickle and the Wizard's Sock": 'critter:dog', 'Turbo Tortoise': 'critter:frog',
  'Admiral Noodle and the Soup Fleet': 'bigtype', 'Zip, Zap & Zucchini': 'polaroids', "Grandma's Jetpack": 'cosmos:rocket',
  'Captain Waffle': 'critter:bear',
  'Assistant to the Best Man': 'buddy', 'Cubicle Safari': 'bigtype', 'Double Coupon Day': 'heads:3', 'Food Court Royale': 'blast',
  'My Dentist the Spy': 'heads:2', "Honk If You're Married": 'road', 'The Leaf Blower Incident': 'polaroids',
  'Bullet Tax': 'heads:1', 'Concrete Falcon': 'blast', 'Detonation Avenue': 'road', 'Fury Clearance': 'buddy',
  'Steel Monsoon': 'heads:2', 'Zero Hour Ferry': 'bigtype', 'Red Harbor Protocol': 'blinds',
  'Basement Choir': 'door', 'The Crawling Hour': 'hand', "Don't Feed the Attic": 'eye', 'Grave Shift at Pump 9': 'road',
  "The Babysitter's Answering Machine": 'blinds', 'Mildew': 'hand', 'Harvest of Teeth': 'critter:cat',
  'Colony Zero-Nine': 'cosmos', 'The Europa Mixtape': 'heads:2', 'Ghost Orbit': 'eye', 'The Photocopy Dimension': 'bigtype',
  'Tomorrow Was Cancelled': 'door', 'The Quantum Laundromat': 'blast', 'Zenith Minus One': 'cosmos:rocket',
  'A Field of Small Fires': 'profile', 'Ferrymen of March': 'heads:2', 'Letters from a Closed Hotel': 'door',
  'Nine Winters in Omaha': 'road', 'Rounding Down': 'blinds', "Bridges We Didn't Burn": 'polaroids', 'Half a Piano': 'bigtype',
  'Alibi for a Stranger': 'blinds', 'Dead Air at 3 A.M.': 'eye', 'Knife in the Rolodex': 'bigtype', 'The Reykjavik Ledger': 'heads:2',
  'Zero Visibility Blues': 'road', 'Fingerprints in the Frost': 'profile', "The Seventh Floor Isn't There": 'door',
};

const FIRST = ['Dex', 'Marla', 'Bruno', 'Tansy', 'Rocco', 'Odette', 'Chip', 'Ludo', 'Minka', 'Vance', 'Perla', 'Gus', 'Zadie', 'Orsino', 'Fenna', 'Rex', 'Lottie', 'Hank', 'Inez', 'Barnaby', 'Coral', 'Duke', 'Wilma', 'Sly', 'Petra', 'Monty', 'Juno', 'Ace', 'Nell', 'Biff', 'Darla', 'Otis'];
const LAST = ['Quillfeather', 'Vandersnoot', 'Brickwater', 'Thunderbuck', 'Marmalane', 'Sprocketti', 'Okonblitz', 'McRibbon', 'Tumblewick', 'Granitski', 'Voltanen', 'Picklesworth', 'Falkenrath', 'Moonvale', 'Dashfield', 'Crumbleton', 'Zamboro', 'Featherlight', 'Hexworth', 'Lamplighter', 'Rocketson', 'Velour', 'Pemberfax', 'Winterpane', 'Gravelle', 'Bombardo', 'Snarewell', 'Kettlebaum', 'Oddfellow-Chase', 'Stormcellar'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const CODE = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
// The shop's own age guide, printed in a box on every sleeve.
const AGE = { new: ['12+', '16+'], family: ['ALL', '6+'], comedy: ['12+', '8+'], action: ['16+'], horror: ['18+', '16+'], scifi: ['12+', '8+'], drama: ['12+', '16+'], thriller: ['16+'] };

function buildFilms() {
  const rng = makeRng(19960704);
  const used = new Set();
  const person = () => {
    for (let guard = 0; guard < 50; guard++) {
      const n = `${rng.pick(FIRST)} ${rng.pick(LAST)}`;
      if (!used.has(n)) { used.add(n); return n; }
    }
    return `${rng.pick(FIRST)} ${rng.pick(LAST)}`;
  };
  const code = () => {
    let c = '';
    for (let i = 0; i < 6; i++) c += CODE[rng.int(0, CODE.length - 1)] + (i === 2 ? '-' : '');
    return c;
  };
  const films = ROWS.map((r) => {
    const [section, title, year, minutes, genres, tagline, synopsis, layout, palette] = r;
    const rentedYear = Math.max(year + 1, rng.int(1996, 2003));
    return {
      section, title, year,
      runtime: `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`,
      genres: genres.split(' · '),
      director: person(),
      cast: [person(), person(), person()],
      tagline, synopsis,
      code: code(),
      rented: `${String(rng.int(1, 28)).padStart(2, '0')} ${rng.pick(MONTHS)} ${rentedYear}`,
      art: { layout, palette },
    };
  });
  const sortKey = (t) => t.replace(/^(The|A|An) /i, '').toUpperCase();
  const order = SECTIONS.map((s) => s.id);
  films.sort((a, b) => order.indexOf(a.section) - order.indexOf(b.section) || sortKey(a.title).localeCompare(sortKey(b.title)));
  const counter = makeRng(8675309);
  films.forEach((f, i) => {
    f.index = i;
    f.id = f.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    f.letter = sortKey(f.title)[0];
    f.crew = [person(), person()];
    f.age = AGE[f.section][i % AGE[f.section].length];
    // what the staff stuck on the box: 'pick' (staff pick), 'two' (2-night rental), 'rewind', or nothing
    const [layout, motif] = (ART[f.title] || f.art.layout).split(':');
    f.art.layout = layout; f.art.motif = motif;
    const roll = counter();
    f.art.sticker = roll < 0.15 ? 'pick' : roll < 0.27 ? 'two' : roll < 0.37 ? 'rewind' : null;
  });
  return films;
}

export const FILMS = buildFilms();
export const filmsOf = (sectionId) => FILMS.filter((f) => f.section === sectionId);
export const sectionById = (id) => SECTIONS.find((s) => s.id === id);
