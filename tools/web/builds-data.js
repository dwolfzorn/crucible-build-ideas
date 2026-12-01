// The builds in the Character builder. Unlike the other data files, this one is edited by hand.
// After making changes, run npm run check, then npm run build.

/**
 * Signature builds, one per signature talent. Each is a short, legal path to one signature that a
 * hero can take as soon as they can have a signature.
 */
window.SIGNATURE_BUILDS = [
  {
    name: "Acrobat",
    summary: "A Dexterity/Strength polearm vaulter who avoids Reactive Strikes while moving, leaps into groups of enemies, and bats aside ranged attacks.",
    talentIds: ["legsweep00000000", "cleave0000000000", "counterriposte00", "sunderingstrike0", "acrobat000000000"]
  },
  {
    name: "Arcane Archer",
    summary: "A Dexterity/Wisdom archer who can follow a bow Strike with a cheaper spell.",
    talentIds: ["quickDraw0000000", "twinnedshot00000", "evasiveshot00000", "flamingArrow0000", "runeFrost0000000", "arcanearcher0000"]
  },
  {
    name: "Artificer",
    summary: "A Presence/Intellect inventor who adds or strengthens equipment enchantments during a Rest.",
    talentIds: ["runeStorm0000000", "gesturearrow0000", "coldwork00000000", "surgeweaver00000", "artificer0000000"]
  },
  {
    name: "Assassin",
    summary: "An Intellect/Dexterity killer who deals far more damage with strong hits on Unaware targets and keeps them from raising the alarm.",
    talentIds: ["sneak00000000000", "weakpoints000000", "slipstep00000000", "flashOfSteel0000", "assassin00000000"]
  },
  {
    name: "Bard",
    summary: "A Dexterity/Presence performer who restores allies' Morale with Soul magic and mocks enemies whose attacks fail.",
    talentIds: ["runeSoul00000000", "gestureSense0000", "extolldeeds00000", "inspirator000000", "bard000000000000"]
  },
  {
    name: "Bastion",
    summary: "A Toughness/Strength defender who can't be moved or knocked Prone while Guarded, and can use Armor and Block to resist Reflex attacks.",
    talentIds: ["bulwark000000000", "testudo000000000", "shieldward000000", "unshakeablestanc", "bastion000000000"]
  },
  {
    name: "Beastmaster",
    summary: "A Toughness/Wisdom hunter who fights alongside a bonded animal companion.",
    talentIds: ["camaraderie00000", "wildspeaker00000", "conserveeffort00", "stilllake0000000", "beastmaster00000"]
  },
  {
    name: "Berserker",
    summary: "A Toughness/Strength fighter who can still spend Focus on non-spell actions while Enraged.",
    talentIds: ["heavyStrike00000", "swipe00000000000", "cadence000000000", "berserkStrike000", "berserker0000000"]
  },
  {
    name: "Champion",
    summary: "A Presence/Strength duelist who Challenges one rival and can make Reactive Strikes against them for Focus instead of an Action.",
    talentIds: ["uppercut00000000", "disarmingstrike0", "counterriposte00", "berserkStrike000", "champion00000000"]
  },
  {
    name: "Chirurgeon",
    summary: "A Dexterity/Wisdom field medic who gains 1 Boon on Medicine checks during combat.",
    talentIds: ["preparedness0000", "assessResolve000", "irrepressiblespi", "patientdeflectio", "chirurgeon000000"]
  },
  {
    name: "Conjurer",
    summary: "A Wisdom/Presence summoner who maintains up to three conjured creations at once instead of one.",
    talentIds: ["runeEarth0000000", "gesturecreate000", "unshakeablePoise", "dustbinder000000", "conjurer00000000"]
  },
  {
    name: "Demolitionist",
    summary: "A Dexterity/Toughness bomb-thrower whose first bomb each turn is cheaper, and who isn't targeted by their own bombs.",
    talentIds: ["hamstring0000000", "backstab00000000", "counterevade0000", "saboteur00000000", "skirmisher000000", "demolitionist000"]
  },
  {
    name: "Dervish",
    summary: "A Dexterity/Strength dual-wielder who can strike every enemy in range with both weapons.",
    talentIds: ["dualWield0000000", "flurry0000000000", "counterevade0000", "artfulparry00000", "dervish000000000"]
  },
  {
    name: "Dread Lord",
    summary: "A Presence/Toughness terror who damages nearby enemies' Morale and frightens them.",
    talentIds: ["intimidator00000", "arcingBolt000000", "exploitDespair00", "scornfulResistan", "dreadlord0000000"]
  },
  {
    name: "Duelist",
    summary: "A Dexterity/Strength fencer who keeps one hand free to improve their Parry and uses Estocade against impaired foes.",
    talentIds: ["lunge00000000000", "flourish00000000", "counterevade0000", "artfulparry00000", "duelist000000000"]
  },
  {
    name: "Fulcrum",
    summary: "A Toughness/Intellect defender who redirects a missed melee Strike into another adjacent enemy.",
    talentIds: ["bulwark000000000", "testudo000000000", "counterstrike000", "armoredShell0000", "fulcrum000000000"]
  },
  {
    name: "Gambit",
    summary: "An Intellect/Strength gambler who can use Intellect for Dodge, reroll a 1 each round, and take Banes to earn charges for a perfect roll.",
    talentIds: ["runeIllusion0000", "gesturefan000000", "coldwork00000000", "mesmer0000000000", "gambit0000000000"]
  },
  {
    name: "Gladiator",
    summary: "A Dexterity/Toughness arena duelist who gets a free Reaction Strike every round at no Focus cost.",
    talentIds: ["dualWield0000000", "flurry0000000000", "counterevade0000", "artfulparry00000", "gladiator0000000"]
  },
  {
    name: "Healer",
    summary: "A Wisdom/Presence healer who gains 2 Boons when healing allies with the Rune of Life and can surround them with a healing aura.",
    talentIds: ["runeLife00000000", "gesturecreate000", "combatmedicine00", "mender0000000000", "healer0000000000"]
  },
  {
    name: "Inquisitor",
    summary: "A Presence/Strength mage hunter whose Reactive Strikes drain Focus from spellcasters and can interrupt their spells.",
    talentIds: ["heavyStrike00000", "cleave0000000000", "counterriposte00", "sunderingstrike0", "inquisitor000000"]
  },
  {
    name: "Juggernaut",
    summary: "A Toughness/Strength grappler who isn't Restrained by their own grapples and can throw the creatures they hold.",
    talentIds: ["wildStrike000000", "secondwind000000", "lastStand0000000", "thickskin0000000", "grapple000000000", "juggernaut000000"]
  },
  {
    name: "Justiciar",
    summary: "A Strength/Wisdom fighter whose critical Strikes also deal their Overflow damage to Morale.",
    talentIds: ["legsweep00000000", "cleave0000000000", "gesturestrike000", "powerfulThrow000", "justiciar0000000"]
  },
  {
    name: "Monk",
    summary: "A Dexterity/Wisdom martial artist whose unarmed Strikes scale with both stats and who can make two punches with one action.",
    talentIds: ["perspicacity0000", "assessResolve000", "conserveeffort00", "patientdeflectio", "monk000000000000"]
  },
  {
    name: "Nosferatu",
    summary: "A Dexterity/Toughness vampire who heals by biting living targets, at the cost of Radiant vulnerability.",
    talentIds: ["unarmedblocking0", "feralBrawler0000", "headbutt00000000", "ironResolve00000", "nosferatu0000000"]
  },
  {
    name: "Operator",
    summary: "A Toughness/Presence fighter who gains Boons as their Health drops.",
    talentIds: ["shieldBash000000", "secondwind000000", "lastStand0000000", "thickskin0000000", "operator00000000"]
  },
  {
    name: "Overwatch",
    summary: "An Intellect/Dexterity sharpshooter who can shoot enemies that cast spells or target someone else.",
    talentIds: ["quickDraw0000000", "markprey00000000", "evasiveshot00000", "pinningshot00000", "overwatch0000000"]
  },
  {
    name: "Peltast",
    summary: "A Strength/Intellect fighter who can throw any melee weapon or shield and have it return to their hand.",
    talentIds: ["heavyStrike00000", "disarmingstrike0", "cadence000000000", "berserkStrike000", "peltast000000000"]
  },
  {
    name: "Pistoleer",
    summary: "An Intellect/Dexterity gunslinger who reloads for free once per round and fires three-shot Salvos.",
    talentIds: ["rapidReload00000", "weakpoints000000", "evasiveshot00000", "pinningshot00000", "pistoleer0000000"]
  },
  {
    name: "Poisoner",
    summary: "A Toughness/Intellect fighter whose poison attacks deal extra damage, and whose poisoned blades can cause the Poisoned condition on critical hits.",
    talentIds: ["diversionist0000", "versatileTransla", "alchemicalresolv", "anticipateharm00", "poisoner00000000"]
  },
  {
    name: "Primalist",
    summary: "A Strength/Wisdom warrior who channels an elemental Rune through a combat Stance.",
    talentIds: ["heavyStrike00000", "cleave0000000000", "gesturestrike000", "penetratingThrow", "runeFrost0000000", "primalist0000000"]
  },
  {
    name: "Runewarden",
    summary: "A Toughness/Wisdom defender who resists damage types matching the elemental and spiritual Runes they know.",
    talentIds: ["bulwark000000000", "testudo000000000", "shieldward000000", "armoredShell0000", "runewarden000000"]
  },
  {
    name: "Sage",
    summary: "An Intellect/Wisdom scholar who can gain extra Knowledge when they need it.",
    talentIds: ["mnemonicrealizat", "intuitweakness00", "decisiveAction00", "strategicreposit", "sage000000000000"]
  },
  {
    name: "Shapeshifter",
    summary: "A Toughness/Wisdom druid who can take the form of a familiar beast.",
    talentIds: ["preparedness0000", "wildspeaker00000", "conserveeffort00", "digIn00000000000", "shapeshifter0000"]
  },
  {
    name: "Sorcerer",
    summary: "A Presence/Intellect caster who gives up Iconic Spells so their spells with Inflections deal more damage.",
    talentIds: ["runeStorm0000000", "gesturefan000000", "coldwork00000000", "inflectionquicke", "surgeweaver00000", "sorcerer00000000"]
  },
  {
    name: "Spellblade",
    summary: "An Intellect/Strength swordmage who can follow a melee Strike with a cheaper spell.",
    talentIds: ["runeFlame0000000", "gesturefan000000", "opportunisticspe", "pyromancer000000", "spellblade000000"]
  },
  {
    name: "Spiritbreaker",
    summary: "An Intellect/Wisdom fighter whose attacks on Morale are more likely to critically hit, and who Stuns enemies when they break them.",
    talentIds: ["perspicacity0000", "assessResolve000", "chasteningBlow00", "conserveeffort00", "composedResistan", "spiritbreaker000"]
  },
  {
    name: "Swashbuckler",
    summary: "A Presence/Dexterity blade-dancer whose Dodges and Parries drain attackers' Morale, and whose critical hits restore allies' Morale.",
    talentIds: ["lunge00000000000", "flourish00000000", "counterevade0000", "artfulparry00000", "swashbuckler0000"]
  },
  {
    name: "Tactician",
    summary: "A Presence/Intellect commander who gives an ally a plan and grants Boons if they carry it out.",
    talentIds: ["runeSoul00000000", "gestureinfluence", "extolldeeds00000", "inspirator000000", "tactician0000000"]
  },
  {
    name: "Telekinetic",
    summary: "A Wisdom/Presence caster who can use Push or Pull without its Focus cost once per turn, and who can fly.",
    talentIds: ["runeKinesis00000", "gestureinfluence", "channelersGrip00", "orbitingAegis000", "inflectionpush00", "telekinetic00000"]
  },
  {
    name: "Warchanter",
    summary: "A Presence/Strength battle-singer who extends their chants with successful melee attacks.",
    talentIds: ["uppercut00000000", "disarmingstrike0", "cadence000000000", "sunderingstrike0", "warchanter000000"]
  },
  {
    name: "Warden",
    summary: "A Strength/Wisdom battle-druid who summons an ancestral guardian to protect allies and turn weapon hits into healing.",
    talentIds: ["armoredefficienc", "powerfulphysique", "ferociousleap000", "penetratingThrow", "warden0000000000"]
  },
  {
    name: "Wizard",
    summary: "An Intellect/Wisdom scholar who can reduce the Focus cost of a follow-up spell once per turn.",
    talentIds: ["runeOblivion0000", "gesturearrow0000", "eldritchBargain0", "voidcaller000000", "wizard0000000000"]
  }
];

/**
 * Example builds: complete characters themed around two or three signature talents, spread evenly
 * across the main stats. Each spends every talent point available at its level.
 * - primary: the main stat, which must be one of the anchor's stats
 * - anchor: the signature talent that defines the build
 */
window.EXAMPLE_BUILDS = [
  {
    name: "Stormstring Sentinel",
    primary: "dexterity",
    anchor: "arcanearcher0000",
    summary: "A storm archer who turns every shot into an opening. On their turn, each bow Strike makes the next spell cheaper. Between turns, they use Covering Fire on enemies who cast spells or go after allies.",
    talentIds: ["arcanearcher0000", "overwatch0000000", "quickDraw0000000", "markprey00000000", "twinnedshot00000", "evasiveshot00000", "threadtheneedle0", "flamingArrow0000", "deadeyeShot00000", "fanofarrows00000", "runeStorm0000000", "gesturearrow0000", "gatheringStorm00", "recognizespellcr", "strikefirst00000", "intellectualsupe", "focusedanticipat", "preternaturalins", "impetus000000000", "composedResistan", "conserveeffort00"]
  },
  {
    name: "Velvet Scimitar",
    primary: "dexterity",
    anchor: "duelist000000000",
    summary: "A theatrical scimitar duelist who fights one rival at a time. They Challenge a foe, and each Dodge or Parry drains the attacker's Morale. Trips, disarms, and crippling cuts set up a finishing Estocade.",
    talentIds: ["duelist000000000", "swashbuckler0000", "champion00000000", "lunge00000000000", "hamstring0000000", "flourish00000000", "weakpoints000000", "slipstep00000000", "counterevade0000", "artfulparry00000", "skirmisher000000", "bloodletter00000", "panickedOpening0", "harrier000000000", "legsweep00000000", "disarmingstrike0", "cadence000000000", "counterriposte00", "sunderingstrike0", "disarmingriposte", "provocateur00000", "intimidator00000", "scornfulResistan", "mentalfortress00", "carefree00000000", "exploitDespair00", "rout000000000000"]
  },
  {
    name: "Nightshade",
    primary: "dexterity",
    anchor: "assassin00000000",
    summary: "A patient killer who strikes from hiding with poisoned blades. Catching a target Unaware greatly increases the damage from a strong hit, and critical hits leave poison to finish the job.",
    talentIds: ["assassin00000000", "poisoner00000000", "sneak00000000000", "hide000000000000", "subtleextricatio", "strikefirst00000", "weakpoints000000", "backstab00000000", "slipstep00000000", "knockoutBlow0000", "safecracker00000", "flashOfSteel0000", "infiltrator00000", "chameleon0000000", "preternaturalins", "bloodletter00000", "diversionist0000", "intuitweakness00", "duplicitousResis", "intellectualsupe", "snakeblood000000"]
  },
  {
    name: "Razor Cyclone",
    primary: "dexterity",
    anchor: "dervish000000000",
    summary: "A two-weapon fighter who wants to be surrounded. They cut through groups with Crosscut and Whirlwind. When enemies miss, they counterattack, and one reaction Strike each round costs no Focus.",
    talentIds: ["dervish000000000", "gladiator0000000", "dualWield0000000", "hamstring0000000", "flurry0000000000", "weakpoints000000", "tumblethrough000", "defensiveroll000", "counterevade0000", "artfulparry00000", "skirmisher000000", "crosscut00000000", "harrier000000000", "bloodletter00000", "cadence000000000", "counterriposte00", "sunderingstrike0", "disarmingriposte", "bloodfrenzy00000", "adrenaline000000", "evasiveArmor0000"]
  },
  {
    name: "Runestone Rampart",
    primary: "toughness",
    anchor: "bastion000000000",
    summary: "A shield-bearer who turns one patch of ground into a fortress. Bastion makes them immovable while Guarded, runic Wards block magic, and an ancestral guardian protects nearby allies.",
    talentIds: ["bastion000000000", "runewarden000000", "warden0000000000", "bulwark000000000", "holdfast00000000", "shieldBash000000", "testudo000000000", "shieldcharge0000", "secondwind000000", "counterstrike000", "gestureward00000", "shieldward000000", "lastStand0000000", "truegrit00000000", "bodyblock0000000", "armoredShell0000", "intercept0000000", "ironResolve00000", "thickskin0000000", "impenetrableGuar", "repercussiveBloc", "armoredefficienc", "powerfulphysique", "runeEarth0000000", "runeFrost0000000", "runeControl00000", "digIn00000000000"]
  },
  {
    name: "Bloodfang Reaver",
    primary: "toughness",
    anchor: "juggernaut000000",
    summary: "A bare-handed predator who grabs prey and feeds on it. They can grapple without restraining themselves, bite to heal, silence captives with a Chokehold, and use them as Living Shields.",
    talentIds: ["juggernaut000000", "nosferatu0000000", "unarmedblocking0", "wildStrike000000", "feralBrawler0000", "secondwind000000", "headbutt00000000", "lesserregenerati", "ironResolve00000", "thickskin0000000", "neverYield000000", "adrenaline000000", "grapple000000000", "wrestler00000000", "ferociousleap000", "brutalDisplay000", "chokehold0000000", "livingShield0000", "bloodfrenzy00000", "hulkingphysique0", "armorCrusher0000"]
  },
  {
    name: "Redline Berserker",
    primary: "toughness",
    anchor: "berserker0000000",
    summary: "A two-handed fighter who is deadliest near death. Taking damage lets them rage and restores Focus. As their Health drops, Berserk Strike hits harder and Operator adds Boons to their checks.",
    talentIds: ["berserker0000000", "operator00000000", "heavyStrike00000", "uppercut00000000", "cleave0000000000", "bullrush00000000", "secondwind000000", "battleWorn000000", "lastStand0000000", "resilient0000000", "truegrit00000000", "berserkStrike000", "thickskin0000000", "defiantWill00000", "neverYield000000", "adrenaline000000", "bloodfrenzy00000", "executionersstri", "intimidator00000", "scornfulResistan", "mentalfortress00"]
  },
  {
    name: "Powderkeg Grenadier",
    primary: "toughness",
    anchor: "demolitionist000",
    summary: "A hardy demolitions expert with a pistol in one hand and a bomb in the other. Pinning Shot holds a target in place for the blast. Their first bomb each turn costs less, and one reload each round is free, leaving more actions for both.",
    talentIds: ["demolitionist000", "pistoleer0000000", "rapidReload00000", "penetratingshot0", "weakpoints000000", "evasiveshot00000", "pinningshot00000", "backstab00000000", "counterevade0000", "saboteur00000000", "distancerunner00", "skirmisher000000", "ironResolve00000", "adrenaline000000", "strikefirst00000", "intuitweakness00", "volatileAccelera", "decisiveAction00", "anticipateharm00", "focusedanticipat", "impetus000000000"]
  },
  {
    name: "Magebane Oathsworn",
    primary: "strength",
    anchor: "inquisitor000000",
    summary: "A relentless mage hunter who Challenges one spellcaster and stays on them. Reactive Strikes against the target's spells drain Focus and can interrupt them, while a Chokehold prevents Inflections.",
    talentIds: ["inquisitor000000", "champion00000000", "heavyStrike00000", "legsweep00000000", "grapple000000000", "disarmingstrike0", "wrestler00000000", "zealoussmite0000", "ferociousleap000", "vowofanimus00000", "battlefocus00000", "sunderingstrike0", "brutalDisplay000", "chokehold0000000", "executionersstri", "bloodfrenzy00000", "sentinel00000000", "intimidator00000", "exploitDespair00", "scornfulResistan", "mentalfortress00"]
  },
  {
    name: "Stormvault Dancer",
    primary: "strength",
    anchor: "acrobat000000000",
    summary: "An elemental polearm fighter who vaults into groups of enemies. Storm Stance adds Stride for longer vaults, and Cinder Stance adds Fire damage to every target Vaulting Sweep hits.",
    talentIds: ["acrobat000000000", "primalist0000000", "legsweep00000000", "cleave0000000000", "swipe00000000000", "stronggrip000000", "ferociousleap000", "gesturestrike000", "battlefocus00000", "brutalDisplay000", "executionersstri", "bloodfrenzy00000", "lunge00000000000", "breakfall0000000", "bloodletter00000", "runeStorm0000000", "runeFlame0000000", "runeFrost0000000", "irrepressiblespi", "composedResistan", "rimecaller000000"]
  },
  {
    name: "Wardrum Reveler",
    primary: "strength",
    anchor: "warchanter000000",
    summary: "A battle-singer who keeps the beat with two weapons. Successful melee attacks extend their chants, so a flurry of blows can keep several going. Critical hits restore allies' Morale.",
    talentIds: ["warchanter000000", "dervish000000000", "swashbuckler0000", "legsweep00000000", "disarmingstrike0", "cadence000000000", "counterriposte00", "sunderingstrike0", "brutalDisplay000", "disarmingriposte", "bloodfrenzy00000", "dualWield0000000", "lunge00000000000", "flurry0000000000", "flourish00000000", "counterevade0000", "artfulparry00000", "skirmisher000000", "bloodletter00000", "crosscut00000000", "panickedOpening0", "inspireheroism00", "provocateur00000", "rallyingCry00000", "exploitDespair00", "carefree00000000", "rout000000000000"]
  },
  {
    name: "Hammer of Verdicts",
    primary: "strength",
    anchor: "justiciar0000000",
    summary: "A grim judge whose thrown hammer always returns. Ricochet and Penetrating Throw hit several enemies, and each critical hit can also damage the target's Morale.",
    talentIds: ["justiciar0000000", "peltast000000000", "heavyStrike00000", "legsweep00000000", "disarmingstrike0", "powerfulphysique", "zealoussmite0000", "chasteningBlow00", "ferociousleap000", "vowofanimus00000", "battlefocus00000", "sunderingstrike0", "powerfulThrow000", "penetratingThrow", "brutalDisplay000", "bloodfrenzy00000", "concussiveblows0", "composedResistan", "mercilessInsight", "strategicreposit", "intellectualsupe"]
  },
  {
    name: "Packbound Shifter",
    primary: "wisdom",
    anchor: "shapeshifter0000",
    summary: "A wild shapeshifter who hunts alongside a bonded beast. In beast form, they work with their companion to surround prey. Back in their own body, they use Exploit Opening on enemies their companion has helped flank.",
    talentIds: ["shapeshifter0000", "beastmaster00000", "preparedness0000", "wildspeaker00000", "conserveeffort00", "unshakeablePoise", "irrepressiblespi", "steadfast0000000", "digIn00000000000", "patientdeflectio", "unarmoredDiscip0", "unarmedblocking0", "wildStrike000000", "feralBrawler0000", "secondwind000000", "battleWorn000000", "lesserregenerati", "resilient0000000", "thickskin0000000", "defiantWill00000", "adrenaline000000"]
  },
  {
    name: "Grove Hearthkeeper",
    primary: "wisdom",
    anchor: "warden0000000000",
    summary: "A battle-druid who creates a safe place to fight and heal. Their weapon hits in the ancestral grove heal the ally with the lowest Health, while Font of Life and the Rune of Life keep the group standing.",
    talentIds: ["warden0000000000", "healer0000000000", "healersVigil0000", "camaraderie00000", "runeLife00000000", "gestureray000000", "combatmedicine00", "hearthwork000000", "irrepressiblespi", "steadfast0000000", "digIn00000000000", "mender0000000000", "gestureSurge0000", "armoredefficienc", "zealoussmite0000", "clarifyintent000", "inflectionextend", "inflectioncompos", "inflectionReshap", "inspireheroism00", "rallyingCry00000"]
  },
  {
    name: "Stillwater Breaker",
    primary: "wisdom",
    anchor: "monk000000000000",
    summary: "A calm martial artist who defeats the mind before the body. Chastening Blow damages Morale and is more likely to critically hit because of Spiritbreaker. When they break an enemy's Morale, that enemy is Stunned.",
    talentIds: ["monk000000000000", "spiritbreaker000", "perspicacity0000", "assessResolve000", "chasteningBlow00", "stunningstrike00", "planneddefense00", "conserveeffort00", "undaunted0000000", "composedResistan", "patientdeflectio", "stilllake0000000", "mercilessInsight", "unarmoredDiscip0", "martialartist000", "lunge00000000000", "flyingkick000000", "counterevade0000", "skirmisher000000", "panickedOpening0", "duplicitousResis"]
  },
  {
    name: "Menagerie Caller",
    primary: "wisdom",
    anchor: "conjurer00000000",
    summary: "A summoner who fights beside a bonded beast and up to three conjured creatures. Their allies help surround enemies, which can set up Exploit Opening. Channeler's Grip lets them cast two-handed spells with a one-handed Talisman.",
    talentIds: ["conjurer00000000", "beastmaster00000", "preparedness0000", "wildspeaker00000", "runeEarth0000000", "runeFrost0000000", "gesturecreate000", "gestureConjure00", "conserveeffort00", "unshakeablePoise", "dustbinder000000", "digIn00000000000", "inflectioncompos", "inflectionextend", "inspireheroism00", "refocus000000000", "chargedBolt00000", "channelersGrip00", "dependableRefocu", "orbitingAegis000", "sentinelBolts000"]
  },
  {
    name: "Gallows Surgeon",
    primary: "presence",
    anchor: "bard000000000000",
    summary: "A darkly funny field surgeon who treats wounds and fear together. They use jokes, songs, and Soul magic to restore Morale, and Combat Medicine to restore Health. Medicinal Compound restores both.",
    talentIds: ["bard000000000000", "chirurgeon000000", "provocateur00000", "inspireheroism00", "clarifyintent000", "runeSoul00000000", "gestureinfluence", "gallowsHumor0000", "extolldeeds00000", "soothe0000000000", "rallyingCry00000", "inspirator000000", "gestureAura00000", "carefree00000000", "inflectioncompos", "combatmedicine00", "healersVigil0000", "camaraderie00000", "lunge00000000000", "flourish00000000", "artfulparry00000"]
  },
  {
    name: "Dirge Tyrant",
    primary: "presence",
    anchor: "dreadlord0000000",
    summary: "A terrifying warlord who weakens nearby enemies, then breaks their will. Melee hits extend their dirges, and Formidable Presence damages Morale and frightens enemies. Rout spreads panic when one breaks.",
    talentIds: ["dreadlord0000000", "warchanter000000", "intimidator00000", "chasteningBlow00", "exploitDespair00", "scornfulResistan", "mentalfortress00", "rout000000000000", "heavyStrike00000", "cleave0000000000", "swipe00000000000", "bullrush00000000", "armoredefficienc", "powerfulphysique", "ruthlessmomentum", "truegrit00000000", "sunderingstrike0", "brutalDisplay000", "bloodfrenzy00000", "ironResolve00000", "thickskin0000000"]
  },
  {
    name: "Gravity Heretic",
    primary: "presence",
    anchor: "sorcerer00000000",
    summary: "A self-taught mage who bends gravity instead of learning Iconic Spells. Telekinetic and their many Inflections grant 11 Iconic Spell slots, and Sorcerer adds one more. Each slot adds 1 damage to inflected spells. Once per turn, Push or Pull costs no Focus.",
    talentIds: ["sorcerer00000000", "telekinetic00000", "runeKinesis00000", "refocus000000000", "gestureinfluence", "channelersGrip00", "dependableRefocu", "kineturge0000000", "orbitingAegis000", "gesturepulse0000", "gestureCone00000", "gestureSurge0000", "inflectionpush00", "inflectionpull00", "inflectionextend", "inflectioncompos", "inflectionquicke", "inflectiondeterm", "inflectionReact0", "inflectionReach0", "inflectionReshap"]
  },
  {
    name: "Vanguard Marshal",
    primary: "presence",
    anchor: "tactician0000000",
    summary: "A sharpshooting commander who acts early and directs the team. Tactical Plan helps an ally who acts later that round, and Covering Fire punishes enemies who attack the team.",
    talentIds: ["tactician0000000", "overwatch0000000", "inspireheroism00", "runeSoul00000000", "gestureinfluence", "extolldeeds00000", "soothe0000000000", "gallowsHumor0000", "inspirator000000", "gestureAura00000", "quickDraw0000000", "markprey00000000", "evasiveshot00000", "pinningshot00000", "threadtheneedle0", "strikefirst00000", "recognizespellcr", "strategicreposit", "focusedanticipat", "preternaturalins", "impetus000000000"]
  },
  {
    name: "Crooked Odds",
    primary: "intellect",
    anchor: "gambit0000000000",
    summary: "A cunning brawler who makes enemies' misses work in their favor. Gambit can use Intellect for Dodge, and Conserve Momentum redirects missed melee Strikes into other enemies. Their own risky Strikes earn charges for a perfect All-In roll.",
    talentIds: ["gambit0000000000", "fulcrum000000000", "diversionist0000", "intuitweakness00", "decisiveAction00", "comfortingLie000", "duplicitousResis", "anticipateharm00", "intellectualsupe", "focusedanticipat", "legsweep00000000", "disarmingstrike0", "cadence000000000", "counterriposte00", "sunderingstrike0", "disarmingriposte", "bloodfrenzy00000", "truegrit00000000", "dirtytricks00000", "ironResolve00000", "impenetrableGuar"]
  },
  {
    name: "Living Archive",
    primary: "intellect",
    anchor: "wizard0000000000",
    summary: "A scholar-mage with a spell for every problem. Sage provides the Knowledge to study a foe, Intuit Weakness can reveal its greatest weakness, and four elemental Runes offer ways to exploit it. Wizard makes a follow-up spell cheaper.",
    talentIds: ["wizard0000000000", "sage000000000000", "runeFlame0000000", "runeStorm0000000", "runeFrost0000000", "runeEarth0000000", "gesturearrow0000", "gesturefan000000", "gestureBlast0000", "recognizespellcr", "mnemonicrealizat", "intuitweakness00", "versatileTransla", "eldritchBargain0", "counterspell0000", "warmage000000000", "pyromancer000000", "surgeweaver00000", "flashFrost000000", "acridEarth000000", "inflectionquicke"]
  },
  {
    name: "Emberchain Adept",
    primary: "intellect",
    anchor: "spellblade000000",
    summary: "A fire-wielding swordmage who chains steel and spells together. A melee Strike lowers the next spell's Action cost, then that spell can lower the Focus cost of another cast right after it.",
    talentIds: ["spellblade000000", "wizard0000000000", "runeFlame0000000", "gesturefan000000", "gestureCone00000", "gesturestrike000", "opportunisticspe", "pyromancer000000", "inflectionquicke", "recognizespellcr", "intuitweakness00", "counterspell0000", "heavyStrike00000", "uppercut00000000", "cleave0000000000", "stronggrip000000", "sunderingstrike0", "bloodfrenzy00000", "battlefocus00000", "undaunted0000000", "digIn00000000000"]
  },
  {
    name: "Runelock Gunsmith",
    primary: "intellect",
    anchor: "artificer0000000",
    summary: "An inventor who builds a better gun between fights. Artificer imbues the weapon or strengthens its enchantments during a Rest. In combat, Pistoleer fires it in three-shot Salvos and reloads for free once per round.",
    talentIds: ["artificer0000000", "pistoleer0000000", "runeStorm0000000", "gesturearrow0000", "coldwork00000000", "surgeweaver00000", "openVessel000000", "intuitweakness00", "volatileAccelera", "decisiveAction00", "strikefirst00000", "focusedanticipat", "intellectualsupe", "impetus000000000", "preternaturalins", "rapidReload00000", "precisionshot000", "penetratingshot0", "weakpoints000000", "evasiveshot00000", "pinningshot00000"]
  }
];
