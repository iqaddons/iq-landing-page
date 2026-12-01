/*
  Feature list shown in the "Features" section of the site.
  Edit freely: each entry becomes one tile.

  name        - tile title
  category    - supplies | build | boss | trackers | general | supporter
  description - one short line (~6 words), shown on hover / focus / tap
  icon        - lucide icon name (https://lucide.dev). It must exist as a
                <symbol id="li-NAME"> in the icon sprite at the top of index.html
  isSupporter - true = Supporter exclusive (gold badge)
  isNew       - true = green "NEW" badge
*/
window.IQ_FEATURES = [
  // Supplies
  { name: "Pearl Waypoints", category: "supplies", description: "Where to stand and when to throw", icon: "map-pin" },
  { name: "Supply Waypoints", category: "supplies", description: "Beacons on every supply spot", icon: "package" },
  { name: "Pile Waypoints", category: "supplies", description: "Beacons on every crate pile", icon: "boxes" },
  { name: "Etherwarp Waypoints", category: "supplies", description: "Etherwarp spots for your pre", icon: "zap", isNew: true },
  { name: "Crate Priority", category: "supplies", description: "Where to go after your first supply", icon: "list-ordered", isNew: true },
  { name: "Supply Timers", category: "supplies", description: "Pickup times and placement rating", icon: "timer" },
  { name: "Supply Alerts", category: "supplies", description: "Second supply, dropped and no pre", icon: "bell-ring" },
  { name: "Giant Hitbox", category: "supplies", description: "Shows giant hitboxes while picking", icon: "scan" },
  { name: "Custom Supply Message", category: "supplies", description: "Your own supply recover message", icon: "message-square-text" },

  // Build
  { name: "Build Helper", category: "build", description: "Helpful holograms during build", icon: "hammer" },
  { name: "Lucky Build", category: "build", description: "Better odds on your build", icon: "clover" },
  { name: "Fresh Alerts", category: "build", description: "Fresh times, countdown and highlight", icon: "flame" },
  { name: "Team & Elle Highlight", category: "build", description: "Never lose your team or Elle", icon: "users" },

  // Boss
  { name: "Boss Waypoints", category: "boss", description: "DPS, stun, skip and ichor spots", icon: "crosshair" },
  { name: "Kuudra Info", category: "boss", description: "Real HP, distance and hitbox", icon: "heart-pulse" },
  { name: "Tentacle & Cannon", category: "boss", description: "Tentacle spawns and cannon hitboxes", icon: "target" },
  { name: "Boss Alerts", category: "boss", description: "Backbone, danger, rend, ice spray, mana", icon: "octagon-alert" },
  { name: "Phase Alerts", category: "boss", description: "Know when each phase starts", icon: "flag" },
  { name: "Ability Announce", category: "boss", description: "Posts your abilities in party chat", icon: "megaphone" },
  { name: "Fire Veil Overlay", category: "build", description: "Fire Veil radius and recast timer", icon: "waves" },

  // Trackers
  { name: "Profit Tracker", category: "trackers", description: "Profit per run and session", icon: "trending-up" },
  { name: "Personal Best", category: "trackers", description: "Tracks and beats your best time", icon: "trophy" },
  { name: "Phase Splits", category: "trackers", description: "Every phase vs your PB", icon: "gauge" },
  { name: "Chest Counter", category: "trackers", description: "Counts chests up to 60/60", icon: "archive" },
  { name: "Croesus Helper", category: "trackers", description: "Marks chests you already opened", icon: "coins" },

  // General
  { name: "Custom Waypoints", category: "general", description: "Place and edit your own", icon: "map-pinned" },
  { name: "Arrow Tracker", category: "general", description: "Arrow count with low warning", icon: "crosshair" },
  { name: "Loadouts & Wardrobe", category: "general", description: "Swap sets with one key", icon: "shirt" },
  { name: "Party Commands", category: "general", description: "Warp, transfer, kick and more", icon: "terminal" },
  { name: "Party Join Sound", category: "general", description: "Ping when someone joins", icon: "volume-2" },
  { name: "Limbo Alert", category: "general", description: "Warns when you get sent to limbo", icon: "cloud-off" },
  { name: "Discord Rich Presence", category: "general", description: "Shows your run on Discord", icon: "gamepad-2" },
  { name: "Auto Requeue", category: "general", description: "Queues the next run for you", icon: "repeat" },
  { name: "Hide Clutter", category: "general", description: "Hide boss bar, titles, nametags", icon: "eye-off" },
  { name: "Block Misclicks", category: "general", description: "Blocks useless perks and Pickobulus", icon: "ban" },

  // Supporter exclusives
  { name: "Auto Croesus", category: "supporter", description: "Opens and buys chests for you", icon: "crown", isSupporter: true },
  { name: "Auto Direction", category: "supporter", description: "Turns you toward Kuudra's spawn", icon: "compass", isSupporter: true },
  { name: "Auto Cannon Close", category: "supporter", description: "Closes perk menu after cannonball", icon: "rotate-cw", isSupporter: true },
  { name: "Lava to Water", category: "supporter", description: "Makes lava look like water", icon: "droplets", isSupporter: true },
  { name: "Block Etherwarp in Lava", category: "supporter", description: "No more etherwarps inside lava", icon: "lock-keyhole", isSupporter: true },
  { name: "Block SkyBlock Menu", category: "supporter", description: "No accidental menu in Kuudra", icon: "layout-grid", isSupporter: true },
  { name: "Supply Rod Helper", category: "supporter", description: "Pulls and recasts your rod", icon: "fish", isSupporter: true },
  { name: "Pearl Helpers", category: "supporter", description: "Aim, throw and swap pearls", icon: "map-pin", isSupporter: true },
  { name: "Bone Throw Helper", category: "supporter", description: "Throws your Bonemerang at range", icon: "bone", isSupporter: true },
  { name: "Swap Helpers", category: "supporter", description: "Rend and Reaper swaps, done for you", icon: "shuffle", isSupporter: true },
  { name: "Hollow Wand Helper", category: "supporter", description: "Hollow Wand clicks on boss teleport", icon: "wand-sparkles", isSupporter: true },
  { name: "Auto Fire Veil", category: "supporter", description: "Casts Fire Veil during build", icon: "flame", isSupporter: true },
  { name: "Auto Sneak in Build", category: "supporter", description: "Holds sneak for the whole build", icon: "footprints", isSupporter: true },
  { name: "Ankylosaurus Pet Swap", category: "supporter", description: "Swaps to Ankylosaurus at the right time", icon: "paw-print", isSupporter: true },
  { name: "Auto Refill", category: "supporter", description: "Refills arrows and pearls with /gfs", icon: "package-plus", isSupporter: true }
];
