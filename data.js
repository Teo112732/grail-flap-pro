const GAME_DATA = {
  themes: {
    pokemon: {
      name: "Pocket Monsters",
      skyTop: "#1e1b4b",
      skyBottom: "#0f172a",
      pipeBody: "#78350f",
      pipeEdge: "#f59e0b",
      pipeLabel: "BULK",
      accent: "#facc15",
      grailColor: "#f43f5e",
      characters: [
        { id: "pika", name: "Bolt Mouse", color: "#facc15", accent: "#ef4444", lift: -7.8, gravity: 0.40, trait: "Balanced & snappy" },
        { id: "zard", name: "Flame Drake", color: "#f97316", accent: "#fef08a", lift: -8.3, gravity: 0.43, trait: "Strong lift, heavier drop" },
        { id: "geng", name: "Shadow Grin", color: "#7c3aed", accent: "#f472b6", lift: -7.3, gravity: 0.35, trait: "Floaty glide control" },
        { id: "mew",  name: "Mythic Float", color: "#f9a8d4", accent: "#38bdf8", lift: -7.5, gravity: 0.37, trait: "+15% Grail Meter gain" }
      ],
      cards: [
        { id: "pk1", name: "Route 1 Bug", rarity: "Common", value: 2, pts: 10, charge: 6, color: "#94a3b8" },
        { id: "pk2", name: "Spark Rodent", rarity: "Common", value: 4, pts: 12, charge: 7, color: "#94a3b8" },
        { id: "pk3", name: "Potion Reverse", rarity: "Uncommon", value: 8, pts: 20, charge: 9, color: "#34d399" },
        { id: "pk4", name: "Eevee Holo", rarity: "Rare", value: 22, pts: 35, charge: 12, color: "#60a5fa" },
        { id: "pk5", name: "Gengar VMAX Alt", rarity: "Ultra", value: 280, pts: 60, charge: 16, color: "#38bdf8" },
        { id: "pk6", name: "Rayquaza Gold Star", rarity: "Secret", value: 950, pts: 90, charge: 22, color: "#c084fc" },
        { id: "pk7", name: "1st Ed Charizard 10/10", rarity: "Grail", value: 4500, pts: 500, charge: 0, color: "#facc15" },
        { id: "pk8", name: "Felt Hat Pika 10/10", rarity: "Grail", value: 1800, pts: 400, charge: 0, color: "#facc15" }
      ]
    },
    onepiece: {
      name: "Grand Line",
      skyTop: "#0c4a6e",
      skyBottom: "#082f49",
      pipeBody: "#7c2d12",
      pipeEdge: "#fb923c",
      pipeLabel: "CRATE",
      accent: "#fb923c",
      grailColor: "#22d3ee",
      characters: [
        { id: "luffy", name: "Straw Captain", color: "#ef4444", accent: "#facc15", lift: -7.9, gravity: 0.40, trait: "Balanced rubber bounce" },
        { id: "zoro",  name: "Three-Blade", color: "#22c55e", accent: "#bbf7d0", lift: -8.4, gravity: 0.43, trait: "Sharp fast climb" },
        { id: "nami",  name: "Sky Navigator", color: "#fb923c", accent: "#38bdf8", lift: -7.4, gravity: 0.36, trait: "Smooth wind glide" },
        { id: "law",   name: "Room Surgeon", color: "#1e293b", accent: "#facc15", lift: -7.6, gravity: 0.38, trait: "+15% Grail Meter gain" }
      ],
      cards: [
        { id: "op1", name: "Barrel Rookie", rarity: "Common", value: 2, pts: 10, charge: 6, color: "#94a3b8" },
        { id: "op2", name: "Log Pose", rarity: "Common", value: 4, pts: 12, charge: 7, color: "#94a3b8" },
        { id: "op3", name: "Going Merry SR", rarity: "Uncommon", value: 9, pts: 20, charge: 9, color: "#34d399" },
        { id: "op4", name: "Zoro Parallel", rarity: "Rare", value: 28, pts: 35, charge: 12, color: "#60a5fa" },
        { id: "op5", name: "Shanks Leader Alt", rarity: "Ultra", value: 310, pts: 60, charge: 16, color: "#38bdf8" },
        { id: "op6", name: "Ace Manga Secret", rarity: "Secret", value: 1100, pts: 90, charge: 22, color: "#c084fc" },
        { id: "op7", name: "Gear 5 Luffy Manga 10/10", rarity: "Grail", value: 4200, pts: 500, charge: 0, color: "#facc15" },
        { id: "op8", name: "Gold Roger Signed 10/10", rarity: "Grail", value: 5000, pts: 600, charge: 0, color: "#facc15" }
      ]
    }
  },
  upgrades: [
    { id: "magnet", name: "Card Magnet", desc: "Pulls nearby cards & shards closer.", baseCost: 60, max: 5 },
    { id: "shield", name: "Top-Loader Shield", desc: "Start each run with 1 hit shield.", baseCost: 120, max: 3 },
    { id: "combo",  name: "Combo Window", desc: "Longer timer to keep your multiplier alive.", baseCost: 80, max: 4 },
    { id: "luck",   name: "Pack Luck", desc: "Faster Pity & higher Ultra/Secret odds.", baseCost: 100, max: 5 }
  ],
  ranks: [
    { xp: 0, name: "Rookie Ripper" },
    { xp: 200, name: "Binder Builder" },
    { xp: 600, name: "Holo Hunter" },
    { xp: 1400, name: "Slab Chaser" },
    { xp: 2800, name: "Vault Legend" }
  ]
};
