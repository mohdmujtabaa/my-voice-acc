// Future-proof AAC Data Model (Phase 1.1 Core MVP)
// Designed so Phase 2 (photos/voice clips/IndexedDB), Phase 3 (Parent CRUD),
// and Phase 4 (multi-language, visual schedules, First/Then, profiles) plug in cleanly.

window.AAC_DATA = {
  schemaVersion: 1,
  profileId: "child-default",
  language: "en-US",
  defaultSettings: {
    gridSize: "3x2",      // "2x2" | "3x2" | "3x3"
    tapGuardMs: 400,      // 0.4s default repeat-tap guard
    ttsRate: 0.9,         // gentle slightly slower pace for comprehension
    ttsVoiceName: "",     // auto-select warm/neutral English voice
    pinCode: "1234"
  },

  // Fixed Sentence Starters row
  starters: [
    { id: "st_want",    emoji: "👉", label: { "en-US": "I want" },       speakText: { "en-US": "I want" },       kind: "starter", starterKey: "want" },
    { id: "st_need",    emoji: "🙋", label: { "en-US": "I need" },       speakText: { "en-US": "I need" },       kind: "starter", starterKey: "need" },
    { id: "st_am",      emoji: "🙂", label: { "en-US": "I am" },         speakText: { "en-US": "I am" },         kind: "starter", starterKey: "am" },
    { id: "st_dont",    emoji: "🙅", label: { "en-US": "I don't want" }, speakText: { "en-US": "I don't want" }, kind: "starter", starterKey: "dont_want" },
    { id: "st_more",    emoji: "➕", label: { "en-US": "More" },         speakText: { "en-US": "more" },         kind: "word",    grammar: "noun_bare" },
    { id: "st_help",    emoji: "🤝", label: { "en-US": "Help" },         speakText: { "en-US": "help" },         kind: "word",    grammar: "noun_bare" }
  ],

  categories: [
    { id: "home",       emoji: "⭐", label: { "en-US": "Home" },        order: 0 },
    { id: "food",       emoji: "🍎", label: { "en-US": "Food" },        order: 1 },
    { id: "drinks",     emoji: "🥤", label: { "en-US": "Drinks" },      order: 2 },
    { id: "bathroom",   emoji: "🚽", label: { "en-US": "Bathroom" },    order: 3 },
    { id: "bedroom",    emoji: "🛏️", label: { "en-US": "Bedroom" },     order: 4 },
    { id: "toys",       emoji: "🧸", label: { "en-US": "Toys" },        order: 5 },
    { id: "activities", emoji: "🌳", label: { "en-US": "Activities" },  order: 6 },
    { id: "feelings",   emoji: "😊", label: { "en-US": "Feelings" },    order: 7 },
    { id: "needs",      emoji: "💬", label: { "en-US": "Basic Needs" }, order: 8 },
    { id: "extras",     emoji: "🏠", label: { "en-US": "Home Extras" }, order: 9 },
    { id: "phrases",    emoji: "🗣️", label: { "en-US": "Phrases" },     order: 10 }
  ],

  // Pinned fixed slots on Home / Favorites (never auto-rearranges!)
  homeCardIds: [
    "food_banana",
    "drink_water",
    "food_cookies",
    "bath_toilet",
    "act_play",
    "act_outside"
  ],

  // grammar types:
  // "count"     -> "a banana" / "an apple"
  // "mass"      -> "water" / "rice" / "cookies" (no article)
  // "the_noun"  -> "the bathroom"
  // "verb"      -> "to play" / "to go outside"
  // "adj"       -> "happy" / "hungry"
  // "person"    -> "Mom" / "Dad"
  // "noun_bare" -> direct word
  // "phrase"    -> ready-to-speak full phrase
  cards: [
    // FOOD (10)
    { id: "food_banana",  categoryId: "food", slot: 0, emoji: "🍌", label: { "en-US": "Banana" },   speakText: { "en-US": "banana" },   grammar: "count",   article: "a" },
    { id: "food_apple",   categoryId: "food", slot: 1, emoji: "🍎", label: { "en-US": "Apple" },    speakText: { "en-US": "apple" },    grammar: "count",   article: "an" },
    { id: "food_rice",    categoryId: "food", slot: 2, emoji: "🍚", label: { "en-US": "Rice" },     speakText: { "en-US": "rice" },     grammar: "mass" },
    { id: "food_bread",   categoryId: "food", slot: 3, emoji: "🍞", label: { "en-US": "Bread" },    speakText: { "en-US": "bread" },    grammar: "mass" },
    { id: "food_pizza",   categoryId: "food", slot: 4, emoji: "🍕", label: { "en-US": "Pizza" },    speakText: { "en-US": "pizza" },    grammar: "mass" },
    { id: "food_cookies", categoryId: "food", slot: 5, emoji: "🍪", label: { "en-US": "Cookies" },  speakText: { "en-US": "cookies" },  grammar: "mass" },
    { id: "food_eggs",    categoryId: "food", slot: 6, emoji: "🥚", label: { "en-US": "Eggs" },     speakText: { "en-US": "eggs" },     grammar: "mass" },
    { id: "food_chicken", categoryId: "food", slot: 7, emoji: "🍗", label: { "en-US": "Chicken" },  speakText: { "en-US": "chicken" },  grammar: "mass" },
    { id: "food_yogurt",  categoryId: "food", slot: 8, emoji: "🥣", label: { "en-US": "Yogurt" },   speakText: { "en-US": "yogurt" },   grammar: "mass" },
    { id: "food_snacks",  categoryId: "food", slot: 9, emoji: "🥨", label: { "en-US": "Snacks" },   speakText: { "en-US": "snacks" },   grammar: "mass" },

    // DRINKS (4)
    { id: "drink_water",    categoryId: "drinks", slot: 0, emoji: "💧", label: { "en-US": "Water" },    speakText: { "en-US": "water" },      grammar: "mass" },
    { id: "drink_milk",     categoryId: "drinks", slot: 1, emoji: "🥛", label: { "en-US": "Milk" },     speakText: { "en-US": "milk" },       grammar: "mass" },
    { id: "drink_juice",    categoryId: "drinks", slot: 2, emoji: "🧃", label: { "en-US": "Juice" },    speakText: { "en-US": "juice" },      grammar: "mass" },
    { id: "drink_smoothie", categoryId: "drinks", slot: 3, emoji: "🥤", label: { "en-US": "Smoothie" }, speakText: { "en-US": "smoothie" },   grammar: "count", article: "a" },

    // BATHROOM (6)
    { id: "bath_toilet",  categoryId: "bathroom", slot: 0, emoji: "🚽", label: { "en-US": "Toilet" },      speakText: { "en-US": "the bathroom" },  grammar: "the_noun", singleText: { "en-US": "Toilet" } },
    { id: "bath_hands",   categoryId: "bathroom", slot: 1, emoji: "🧼", label: { "en-US": "Wash hands" },  speakText: { "en-US": "wash my hands" }, grammar: "verb" },
    { id: "bath_teeth",   categoryId: "bathroom", slot: 2, emoji: "🪥", label: { "en-US": "Brush teeth" }, speakText: { "en-US": "brush my teeth" },grammar: "verb" },
    { id: "bath_bath",    categoryId: "bathroom", slot: 3, emoji: "🛁", label: { "en-US": "Take a bath" }, speakText: { "en-US": "take a bath" },   grammar: "verb" },
    { id: "bath_diaper",  categoryId: "bathroom", slot: 4, emoji: "👶", label: { "en-US": "Diaper" },      speakText: { "en-US": "a diaper change" },grammar: "mass", singleText: { "en-US": "Diaper" } },
    { id: "bath_soap",    categoryId: "bathroom", slot: 5, emoji: "🧴", label: { "en-US": "Soap" },        speakText: { "en-US": "soap" },          grammar: "mass" },

    // BEDROOM (5)
    { id: "bed_bed",     categoryId: "bedroom", slot: 0, emoji: "🛏️", label: { "en-US": "Bed" },     speakText: { "en-US": "bed" },     grammar: "mass" },
    { id: "bed_pillow",  categoryId: "bedroom", slot: 1, emoji: "🛌", label: { "en-US": "Pillow" },  speakText: { "en-US": "pillow" },  grammar: "count", article: "a" },
    { id: "bed_blanket", categoryId: "bedroom", slot: 2, emoji: "🧣", label: { "en-US": "Blanket" }, speakText: { "en-US": "blanket" }, grammar: "count", article: "a" },
    { id: "bed_sleep",   categoryId: "bedroom", slot: 3, emoji: "😴", label: { "en-US": "Sleep" },   speakText: { "en-US": "sleep" },   grammar: "verb" },
    { id: "bed_clothes", categoryId: "bedroom", slot: 4, emoji: "👕", label: { "en-US": "Clothes" }, speakText: { "en-US": "clothes" }, grammar: "mass" },

    // TOYS (6)
    { id: "toy_ball",    categoryId: "toys", slot: 0, emoji: "⚽", label: { "en-US": "Ball" },    speakText: { "en-US": "ball" },    grammar: "count", article: "a" },
    { id: "toy_cars",    categoryId: "toys", slot: 1, emoji: "🚗", label: { "en-US": "Cars" },    speakText: { "en-US": "cars" },    grammar: "mass" },
    { id: "toy_blocks",  categoryId: "toys", slot: 2, emoji: "🧱", label: { "en-US": "Blocks" },  speakText: { "en-US": "blocks" },  grammar: "mass" },
    { id: "toy_books",   categoryId: "toys", slot: 3, emoji: "📚", label: { "en-US": "Books" },   speakText: { "en-US": "books" },   grammar: "mass" },
    { id: "toy_puzzles", categoryId: "toys", slot: 4, emoji: "🧩", label: { "en-US": "Puzzles" }, speakText: { "en-US": "puzzles" }, grammar: "mass" },
    { id: "toy_tablet",  categoryId: "toys", slot: 5, emoji: "📱", label: { "en-US": "Tablet" },  speakText: { "en-US": "tablet" },  grammar: "count", article: "the" },

    // ACTIVITIES (6)
    { id: "act_play",    categoryId: "activities", slot: 0, emoji: "🎮", label: { "en-US": "Play" },           speakText: { "en-US": "play" },           grammar: "verb" },
    { id: "act_outside", categoryId: "activities", slot: 1, emoji: "🌳", label: { "en-US": "Go outside" },     speakText: { "en-US": "go outside" },     grammar: "verb" },
    { id: "act_tv",      categoryId: "activities", slot: 2, emoji: "📺", label: { "en-US": "Watch TV" },       speakText: { "en-US": "watch TV" },       grammar: "verb" },
    { id: "act_park",    categoryId: "activities", slot: 3, emoji: "🛝", label: { "en-US": "Go to the park" }, speakText: { "en-US": "go to the park" }, grammar: "verb" },
    { id: "act_swim",    categoryId: "activities", slot: 4, emoji: "🏊", label: { "en-US": "Swimming" },       speakText: { "en-US": "go swimming" },    grammar: "verb", singleText: { "en-US": "Swimming" } },
    { id: "act_walk",    categoryId: "activities", slot: 5, emoji: "🚶", label: { "en-US": "Walking" },        speakText: { "en-US": "go for a walk" },  grammar: "verb", singleText: { "en-US": "Walking" } },

    // FEELINGS (6)
    { id: "feel_happy",  categoryId: "feelings", slot: 0, emoji: "😊", label: { "en-US": "Happy" },  speakText: { "en-US": "happy" },  grammar: "adj" },
    { id: "feel_sad",    categoryId: "feelings", slot: 1, emoji: "😢", label: { "en-US": "Sad" },    speakText: { "en-US": "sad" },    grammar: "adj" },
    { id: "feel_angry",  categoryId: "feelings", slot: 2, emoji: "😠", label: { "en-US": "Angry" },  speakText: { "en-US": "angry" },  grammar: "adj" },
    { id: "feel_scared", categoryId: "feelings", slot: 3, emoji: "😨", label: { "en-US": "Scared" }, speakText: { "en-US": "scared" }, grammar: "adj" },
    { id: "feel_tired",  categoryId: "feelings", slot: 4, emoji: "🥱", label: { "en-US": "Tired" },  speakText: { "en-US": "tired" },  grammar: "adj" },
    { id: "feel_hurt",   categoryId: "feelings", slot: 5, emoji: "🤕", label: { "en-US": "Hurt" },   speakText: { "en-US": "hurt" },   grammar: "adj" },

    // BASIC NEEDS (9)
    { id: "need_hungry",   categoryId: "needs", slot: 0, emoji: "🍽️", label: { "en-US": "Hungry" },   speakText: { "en-US": "hungry" },   grammar: "adj" },
    { id: "need_thirsty",  categoryId: "needs", slot: 1, emoji: "🥤", label: { "en-US": "Thirsty" },  speakText: { "en-US": "thirsty" },  grammar: "adj" },
    { id: "need_help",     categoryId: "needs", slot: 2, emoji: "🆘", label: { "en-US": "Help" },     speakText: { "en-US": "help" },     grammar: "mass" },
    { id: "need_more",     categoryId: "needs", slot: 3, emoji: "➕", label: { "en-US": "More" },     speakText: { "en-US": "more" },     grammar: "mass" },
    { id: "need_stop",     categoryId: "needs", slot: 4, emoji: "🛑", label: { "en-US": "Stop" },     speakText: { "en-US": "stop" },     grammar: "noun_bare" },
    { id: "need_finished", categoryId: "needs", slot: 5, emoji: "✅", label: { "en-US": "Finished" }, speakText: { "en-US": "finished" }, grammar: "adj" },
    { id: "need_break",    categoryId: "needs", slot: 6, emoji: "⏸️", label: { "en-US": "Break" },    speakText: { "en-US": "break" },    grammar: "count", article: "a" },
    { id: "need_yes",      categoryId: "needs", slot: 7, emoji: "👍", label: { "en-US": "Yes" },      speakText: { "en-US": "yes" },      grammar: "noun_bare" },
    { id: "need_no",       categoryId: "needs", slot: 8, emoji: "👎", label: { "en-US": "No" },       speakText: { "en-US": "no" },       grammar: "noun_bare" },

    // HOME EXTRAS (6)
    { id: "ext_shoes",  categoryId: "extras", slot: 0, emoji: "👟", label: { "en-US": "Shoes" },  speakText: { "en-US": "shoes" },  grammar: "mass" },
    { id: "ext_jacket", categoryId: "extras", slot: 1, emoji: "🧥", label: { "en-US": "Jacket" }, speakText: { "en-US": "jacket" }, grammar: "count", article: "a" },
    { id: "ext_car",    categoryId: "extras", slot: 2, emoji: "🚙", label: { "en-US": "Car" },    speakText: { "en-US": "car" },    grammar: "count", article: "the" },
    { id: "ext_mom",    categoryId: "extras", slot: 3, emoji: "👩", label: { "en-US": "Mom" },    speakText: { "en-US": "Mom" },    grammar: "person" },
    { id: "ext_dad",    categoryId: "extras", slot: 4, emoji: "👨", label: { "en-US": "Dad" },    speakText: { "en-US": "Dad" },    grammar: "person" },
    { id: "ext_music",  categoryId: "extras", slot: 5, emoji: "🎵", label: { "en-US": "Music" },  speakText: { "en-US": "music" },  grammar: "mass" },

    // PHRASES / DAILY ROUTINES (6 ready-to-speak single-tap phrases)
    { id: "phr_bed",     categoryId: "phrases", slot: 0, emoji: "🛏️", label: { "en-US": "Go to bed" },         speakText: { "en-US": "Go to bed." },         singleText: { "en-US": "Go to bed" },         grammar: "phrase" },
    { id: "phr_hands",   categoryId: "phrases", slot: 1, emoji: "🧼", label: { "en-US": "Wash your hands" },   speakText: { "en-US": "Wash your hands." },   singleText: { "en-US": "Wash your hands" },   grammar: "phrase" },
    { id: "phr_teeth",   categoryId: "phrases", slot: 2, emoji: "🪥", label: { "en-US": "Brush your teeth" },  speakText: { "en-US": "Brush your teeth." },  singleText: { "en-US": "Brush your teeth" },  grammar: "phrase" },
    { id: "phr_clothes", categoryId: "phrases", slot: 3, emoji: "👕", label: { "en-US": "Change my clothes" }, speakText: { "en-US": "Change my clothes." }, singleText: { "en-US": "Change my clothes" }, grammar: "phrase" },
    { id: "phr_tired",   categoryId: "phrases", slot: 4, emoji: "🥱", label: { "en-US": "I am tired" },        speakText: { "en-US": "I am tired." },        singleText: { "en-US": "I am tired" },        grammar: "phrase" },
    { id: "phr_phone",   categoryId: "phrases", slot: 5, emoji: "📱", label: { "en-US": "Give me phone" },     speakText: { "en-US": "Give me phone." },     singleText: { "en-US": "Give me phone" },     grammar: "phrase" }
  ],

  // Reserved for Phase 4 extensions
  scheduleItems: [],
  firstThen: { firstCardId: null, thenCardId: null }
};
