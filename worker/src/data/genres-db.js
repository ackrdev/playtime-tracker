// Base de genres maintenue à la main : jeux et séries parmi les plus joués, toutes plateformes.
// Format : « Nom : Genre, Genre » (1 à 2 genres, pris dans GENRES ci-dessous).
// Un nom de série (ex. « Call of Duty ») couvre aussi tous ses épisodes : le nom du jeu joué
// est comparé par préfixe, le plus long l'emporte. Les noms très courts (≤ 3 lettres) ne
// couvrent que les variantes numérotées (« GTA V », « NHL 24 »).
// Pour corriger ou ajouter un jeu : modifier ce fichier, le déploiement est automatique.

export const GENRES = [
  "Tir", "Battle royale", "Action", "Aventure", "RPG", "MMO", "MOBA", "Stratégie", "Gestion",
  "Simulation", "Sport", "Course", "Combat", "Plateforme", "Réflexion", "Horreur", "Survie",
  "Bac à sable", "Party game", "Rythme", "Roguelike", "Cartes",
];

export const DB = `
# --- Tir ---
Call of Duty : Tir
Battlefield : Tir
Halo : Tir
Halo Infinite : Tir
Halo: Reach : Tir
Halo: The Master Chief Collection : Tir
Gears of War : Tir, Action
Gears 5 : Tir, Action
Destiny : Tir, MMO
Overwatch : Tir
Valorant : Tir
Counter-Strike : Tir
Rainbow Six : Tir
Tom Clancy's Rainbow Six : Tir
Tom Clancy's The Division : Tir, RPG
Tom Clancy's Ghost Recon : Tir
Ghost Recon : Tir
Far Cry : Tir, Aventure
Borderlands : Tir, RPG
Tiny Tina's Wonderlands : Tir, RPG
Doom : Tir
Doom Eternal : Tir
Wolfenstein : Tir
Titanfall : Tir
BioShock : Tir, Aventure
Team Fortress : Tir
Left 4 Dead : Tir, Horreur
Back 4 Blood : Tir, Horreur
Payday : Tir
Escape from Tarkov : Tir, Survie
Hunt: Showdown : Tir, Survie
Arma : Tir, Simulation
Squad : Tir, Simulation
Hell Let Loose : Tir
Insurgency : Tir
Ready or Not : Tir
Sniper Elite : Tir
Sniper Ghost Warrior : Tir
Deep Rock Galactic : Tir
Helldivers : Tir, Action
Warframe : Tir, Action
The Finals : Tir
XDefiant : Tir
Splitgate : Tir
Marvel Rivals : Tir
Paladins : Tir
Rogue Company : Tir
Splatoon : Tir
Metro : Tir, Horreur
Crysis : Tir
Half-Life : Tir, Aventure
Portal : Réflexion
Bulletstorm : Tir
Outriders : Tir, RPG
Remnant : Tir, Action
Returnal : Tir, Roguelike
Warhammer 40,000: Darktide : Tir, Action
Warhammer: Vermintide : Action
Warhammer 40,000: Space Marine : Action, Tir
Ratchet & Clank : Action, Plateforme
Ratchet and Clank : Action, Plateforme
Killzone : Tir
Resistance : Tir
Star Wars Battlefront : Tir
Spec Ops : Tir
Max Payne : Tir, Action
Uncharted : Action, Aventure
Control : Action, Aventure
Severed Steel : Tir
Superhot : Tir, Réflexion
ULTRAKILL : Tir
Valheim : Survie, Bac à sable
# --- Battle royale ---
Fortnite : Battle royale, Tir
Apex Legends : Battle royale, Tir
PUBG : Battle royale, Tir
PUBG: BATTLEGROUNDS : Battle royale, Tir
PLAYERUNKNOWN'S BATTLEGROUNDS : Battle royale, Tir
Call of Duty: Warzone : Battle royale, Tir
Fall Guys : Party game, Battle royale
Naraka: Bladepoint : Battle royale, Action
Super People : Battle royale, Tir
Realm Royale : Battle royale, Tir
Spellbreak : Battle royale
Tetris 99 : Réflexion, Battle royale
# --- Action / aventure ---
Grand Theft Auto : Action, Aventure
GTA : Action, Aventure
Red Dead Redemption : Action, Aventure
Red Dead Online : Action, Aventure
Cyberpunk 2077 : RPG, Action
Watch Dogs : Action, Aventure
Saints Row : Action, Aventure
Mafia : Action, Aventure
Sleeping Dogs : Action, Aventure
Hitman : Action, Réflexion
Metal Gear : Action, Aventure
Tomb Raider : Action, Aventure
Rise of the Tomb Raider : Action, Aventure
Shadow of the Tomb Raider : Action, Aventure
Batman: Arkham : Action, Aventure
Batman™: Arkham : Action, Aventure
Star Wars Jedi : Action, Aventure
Star Wars Outlaws : Action, Aventure
Assassin's Creed : Action, Aventure
God of War : Action, Aventure
The Last of Us : Action, Aventure
Horizon Zero Dawn : Action, RPG
Horizon Forbidden West : Action, RPG
Ghost of Tsushima : Action, Aventure
Ghost of Yōtei : Action, Aventure
Marvel's Spider-Man : Action, Aventure
Spider-Man : Action, Aventure
Marvel's Guardians of the Galaxy : Action, Aventure
Marvel's Wolverine : Action, Aventure
Days Gone : Action, Survie
Death Stranding : Aventure, Action
Detroit: Become Human : Aventure
Heavy Rain : Aventure
Beyond: Two Souls : Aventure
Until Dawn : Horreur, Aventure
The Quarry : Horreur, Aventure
Infamous : Action, Aventure
inFAMOUS : Action, Aventure
Sekiro : Action
Devil May Cry : Action
Bayonetta : Action
Ninja Gaiden : Action
Nier : Action, RPG
NieR:Automata : Action, RPG
Stellar Blade : Action
Rise of the Ronin : Action, RPG
Wo Long : Action, RPG
Black Myth: Wukong : Action, RPG
Lies of P : Action, RPG
Hogwarts Legacy : RPG, Aventure
Lego : Aventure, Plateforme
LEGO : Aventure, Plateforme
Just Cause : Action, Aventure
Dying Light : Action, Survie
Dead Island : Action, Horreur
Sea of Thieves : Aventure, Action
Stray : Aventure
It Takes Two : Plateforme, Aventure
Split Fiction : Action, Aventure
A Way Out : Aventure, Action
Life is Strange : Aventure
The Walking Dead : Aventure
Firewatch : Aventure
Outer Wilds : Aventure, Réflexion
Journey : Aventure
A Plague Tale : Aventure, Action
Alan Wake : Horreur, Aventure
Quantum Break : Action, Tir
Sifu : Combat, Action
Kena: Bridge of Spirits : Action, Aventure
Bugsnax : Aventure
Death's Door : Action, Aventure
Tunic : Action, Aventure
The Legend of Zelda : Action, Aventure
Zelda : Action, Aventure
Okami : Action, Aventure
Yakuza : Action, RPG
Like a Dragon : RPG, Action
Judgment : Action, Aventure
Shenmue : Aventure
# --- RPG ---
Elden Ring : RPG, Action
Dark Souls : RPG, Action
DARK SOULS : RPG, Action
Demon's Souls : RPG, Action
Bloodborne : RPG, Action
Nioh : RPG, Action
The Elder Scrolls : RPG
Elder Scrolls : RPG
Skyrim : RPG
Fallout : RPG, Tir
Starfield : RPG
The Witcher : RPG, Action
Mass Effect : RPG, Tir
Dragon Age : RPG
Baldur's Gate : RPG
Divinity: Original Sin : RPG
Pillars of Eternity : RPG
Pathfinder : RPG
Disco Elysium : RPG
Kingdom Come: Deliverance : RPG
Diablo : RPG, Action
Path of Exile : RPG, Action
Grim Dawn : RPG, Action
Torchlight : RPG, Action
Lost Ark : MMO, RPG
Final Fantasy : RPG
FINAL FANTASY : RPG
Dragon Quest : RPG
DRAGON QUEST : RPG
Persona : RPG
Shin Megami Tensei : RPG
Metaphor: ReFantazio : RPG
Kingdom Hearts : RPG, Action
KINGDOM HEARTS : RPG, Action
Tales of : RPG
Monster Hunter : Action, RPG
Xenoblade : RPG
Fire Emblem : Stratégie, RPG
Pokémon : RPG
Octopath Traveler : RPG
Ni no Kuni : RPG
Atelier : RPG
Trails : RPG
The Legend of Heroes : RPG
Genshin Impact : RPG, Action
Honkai: Star Rail : RPG
Honkai Impact : Action, RPG
Wuthering Waves : RPG, Action
Zenless Zone Zero : Action
Undertale : RPG
Deltarune : RPG
Dragon's Dogma : RPG, Action
Outward : RPG, Survie
Kingdoms of Amalur : RPG, Action
Avowed : RPG
The Outer Worlds : RPG, Tir
Clair Obscur: Expedition 33 : RPG
Expedition 33 : RPG
Sea of Stars : RPG
Chained Echoes : RPG
# --- MMO ---
World of Warcraft : MMO, RPG
Final Fantasy XIV : MMO, RPG
FINAL FANTASY XIV : MMO, RPG
The Elder Scrolls Online : MMO, RPG
Guild Wars : MMO, RPG
Black Desert : MMO, RPG
New World : MMO, RPG
Star Wars: The Old Republic : MMO, RPG
Lord of the Rings Online : MMO, RPG
The Lord of the Rings Online : MMO, RPG
Albion Online : MMO, RPG
RuneScape : MMO, RPG
Old School RuneScape : MMO, RPG
EVE Online : MMO, Simulation
Throne and Liberty : MMO, RPG
Blue Protocol : MMO, RPG
MapleStory : MMO, RPG
Dofus : MMO, Stratégie
Wakfu : MMO, Stratégie
Neverwinter : MMO, RPG
Star Citizen : Simulation, MMO
# --- MOBA / cartes ---
League of Legends : MOBA
Dota : MOBA
Dota 2 : MOBA
Smite : MOBA
Heroes of the Storm : MOBA
Pokémon Unite : MOBA
Arena of Valor : MOBA
Deadlock : MOBA, Tir
Predecessor : MOBA
Hearthstone : Cartes, Stratégie
Magic: The Gathering : Cartes, Stratégie
Legends of Runeterra : Cartes, Stratégie
Marvel Snap : Cartes, Stratégie
Yu-Gi-Oh! : Cartes, Stratégie
Gwent : Cartes, Stratégie
Slay the Spire : Cartes, Roguelike
Balatro : Cartes, Roguelike
Inscryption : Cartes, Horreur
# --- Stratégie / gestion ---
Sid Meier's Civilization : Stratégie
Civilization : Stratégie
Total War : Stratégie
Age of Empires : Stratégie
Age of Mythology : Stratégie
StarCraft : Stratégie
Warcraft : Stratégie
Company of Heroes : Stratégie
Command & Conquer : Stratégie
Crusader Kings : Stratégie
Europa Universalis : Stratégie
Hearts of Iron : Stratégie
Stellaris : Stratégie
Victoria : Stratégie
XCOM : Stratégie
Into the Breach : Stratégie, Roguelike
Northgard : Stratégie
Manor Lords : Stratégie, Gestion
Anno : Gestion, Stratégie
Frostpunk : Gestion, Survie
Cities: Skylines : Gestion, Simulation
SimCity : Gestion, Simulation
Tropico : Gestion
Planet Coaster : Gestion
Planet Zoo : Gestion
Jurassic World Evolution : Gestion
Two Point Hospital : Gestion
Two Point Campus : Gestion
Parkitect : Gestion
RimWorld : Gestion, Survie
Oxygen Not Included : Gestion, Survie
Dwarf Fortress : Gestion
Factorio : Gestion, Stratégie
Satisfactory : Gestion, Bac à sable
Dyson Sphere Program : Gestion
Shapez : Réflexion, Gestion
Football Manager : Gestion, Sport
F1 Manager : Gestion, Sport
Motorsport Manager : Gestion, Sport
Prison Architect : Gestion
Surviving Mars : Gestion
Against the Storm : Gestion, Roguelike
Plants vs. Zombies : Stratégie
Bloons TD : Stratégie
Clash Royale : Stratégie
Clash of Clans : Stratégie
Advance Wars : Stratégie
Mario + Rabbids : Stratégie
# --- Simulation / bac à sable ---
The Sims : Simulation
Les Sims : Simulation
Minecraft : Bac à sable, Survie
Roblox : Bac à sable
Terraria : Bac à sable, Aventure
Stardew Valley : Simulation, RPG
Animal Crossing : Simulation
Harvest Moon : Simulation
Story of Seasons : Simulation
Coral Island : Simulation
Disney Dreamlight Valley : Simulation, Aventure
Palia : Simulation, MMO
Euro Truck Simulator : Simulation
American Truck Simulator : Simulation
Microsoft Flight Simulator : Simulation
Farming Simulator : Simulation
Kerbal Space Program : Simulation
PowerWash Simulator : Simulation
House Flipper : Simulation
Goat Simulator : Simulation, Party game
Garry's Mod : Bac à sable
Teardown : Bac à sable
BeamNG.drive : Simulation, Course
No Man's Sky : Aventure, Survie
Elite Dangerous : Simulation
Space Engineers : Bac à sable, Simulation
Dreams : Bac à sable
LittleBigPlanet : Plateforme, Bac à sable
Tabletop Simulator : Simulation
VRChat : Bac à sable
Unturned : Survie
# --- Survie / horreur ---
Rust : Survie
ARK : Survie
ARK: Survival Evolved : Survie
ARK: Survival Ascended : Survie
DayZ : Survie
7 Days to Die : Survie, Horreur
The Forest : Survie, Horreur
Sons of the Forest : Survie, Horreur
Subnautica : Survie, Aventure
Don't Starve : Survie
Grounded : Survie
Raft : Survie
Green Hell : Survie
The Long Dark : Survie
Project Zomboid : Survie
Conan Exiles : Survie
Palworld : Survie, Bac à sable
Enshrouded : Survie, RPG
V Rising : Survie, Action
State of Decay : Survie, Action
Lethal Company : Horreur, Party game
Phasmophobia : Horreur
Dead by Daylight : Horreur
Resident Evil : Horreur, Action
Silent Hill : Horreur
Dead Space : Horreur, Tir
Outlast : Horreur
Amnesia : Horreur
Alien: Isolation : Horreur
The Evil Within : Horreur
Little Nightmares : Horreur, Plateforme
Five Nights at Freddy's : Horreur
Layers of Fear : Horreur
Visage : Horreur
The Callisto Protocol : Horreur
Content Warning : Horreur, Party game
R.E.P.O. : Horreur, Party game
Among Us : Party game
# --- Plateforme / indé ---
Super Mario : Plateforme
Mario : Plateforme
Donkey Kong : Plateforme
Kirby : Plateforme
Metroid : Plateforme, Action
Sonic : Plateforme
Crash Bandicoot : Plateforme
Crash Team : Course
Spyro : Plateforme
Sackboy : Plateforme
Astro Bot : Plateforme
ASTRO's PLAYROOM : Plateforme
Rayman : Plateforme
Hollow Knight : Plateforme, Action
Celeste : Plateforme
Ori and the : Plateforme, Aventure
Cuphead : Plateforme, Action
Dead Cells : Roguelike, Action
Hades : Roguelike, Action
The Binding of Isaac : Roguelike, Action
Enter the Gungeon : Roguelike, Tir
Risk of Rain : Roguelike, Tir
Vampire Survivors : Roguelike, Action
Brotato : Roguelike, Action
Spelunky : Roguelike, Plateforme
Rogue Legacy : Roguelike, Plateforme
Hotline Miami : Action
Shovel Knight : Plateforme
Ori : Plateforme, Aventure
Limbo : Plateforme, Réflexion
Inside : Plateforme, Réflexion
Geometry Dash : Plateforme, Rythme
Super Meat Boy : Plateforme
Blasphemous : Plateforme, Action
Katana ZERO : Action, Plateforme
Pizza Tower : Plateforme
Prince of Persia : Plateforme, Action
Psychonauts : Plateforme, Aventure
Banjo-Kazooie : Plateforme
Yooka-Laylee : Plateforme
A Hat in Time : Plateforme
Human: Fall Flat : Réflexion, Party game
# --- Course / sport ---
Gran Turismo : Course, Simulation
Forza Horizon : Course
Forza Motorsport : Course, Simulation
Need for Speed : Course
The Crew : Course
Mario Kart : Course, Party game
F1 : Course, Sport
DiRT : Course
WRC : Course
EA SPORTS WRC : Course
Assetto Corsa : Course, Simulation
iRacing : Course, Simulation
Project CARS : Course, Simulation
MotoGP : Course, Sport
Trackmania : Course
Burnout : Course
Rocket League : Sport, Course
EA SPORTS FC : Sport
EA Sports FC : Sport
FIFA : Sport
eFootball : Sport
Pro Evolution Soccer : Sport
NBA 2K : Sport
NBA Live : Sport
Madden NFL : Sport
NHL : Sport
MLB The Show : Sport
WWE 2K : Combat, Sport
Tony Hawk's : Sport
Skate : Sport
Riders Republic : Sport
Steep : Sport
Golf With Your Friends : Sport, Party game
PGA TOUR 2K : Sport
EA SPORTS FC™ : Sport
Wii Sports : Sport, Party game
Nintendo Switch Sports : Sport, Party game
# --- Combat ---
Street Fighter : Combat
Tekken : Combat
TEKKEN : Combat
Mortal Kombat : Combat
Super Smash Bros : Combat, Party game
Dragon Ball : Combat
DRAGON BALL : Combat
Naruto : Combat
NARUTO : Combat
Soulcalibur : Combat
SOULCALIBUR : Combat
Guilty Gear : Combat
Injustice : Combat
Brawlhalla : Combat
MultiVersus : Combat
For Honor : Combat, Action
Mordhau : Combat, Action
Chivalry : Combat, Action
Absolver : Combat
UFC : Combat, Sport
EA SPORTS UFC : Combat, Sport
Fight Night : Combat, Sport
# --- Réflexion / party / rythme ---
Tetris : Réflexion
The Witness : Réflexion
The Talos Principle : Réflexion
Baba Is You : Réflexion
Overcooked : Party game
Mario Party : Party game
Jackbox : Party game
The Jackbox : Party game
Gang Beasts : Party game
Pummel Party : Party game
Ultimate Chicken Horse : Party game, Plateforme
Just Dance : Rythme, Party game
Beat Saber : Rythme
Guitar Hero : Rythme
Rock Band : Rythme
Osu! : Rythme
Hi-Fi Rush : Action, Rythme
Crypt of the NecroDancer : Rythme, Roguelike
Sayonara Wild Hearts : Rythme
Thumper : Rythme
Rhythm Heaven : Rythme
Tetris Effect : Réflexion, Rythme
`;
