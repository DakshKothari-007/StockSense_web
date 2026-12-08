// Auto-generated from backend config/product_icon_catalog.json
import productIconRules from './productIconRules.json';
import productIconCatalogRaw from './productIconCatalogData.json';

export interface ProductIconCatalogItem {
    icon_key: string;
    name_en: string;
    department: string;
    keywords: string[];
}

export const PRODUCT_ICON_CATALOG: ProductIconCatalogItem[] = productIconCatalogRaw as ProductIconCatalogItem[];

export const PRODUCT_ICON_BY_KEY: Record<string, ProductIconCatalogItem> = Object.fromEntries(
    PRODUCT_ICON_CATALOG.map((item) => [item.icon_key, item])
);

export function getProductIconName(iconKey?: string | null): string | null {
    const clean = iconKey?.trim().toLowerCase();
    if (!clean) return null;
    return PRODUCT_ICON_BY_KEY[clean]?.name_en ?? null;
}

export const PRODUCT_ICON_DEPARTMENTS: Record<string, string> = {
    "apple": "fruits",
    "green_apple": "fruits",
    "banana": "fruits",
    "orange": "fruits",
    "lemon": "fruits",
    "watermelon": "fruits",
    "grapes": "fruits",
    "strawberry": "fruits",
    "melon": "fruits",
    "cherries": "fruits",
    "peach": "fruits",
    "mango": "fruits",
    "pineapple": "fruits",
    "coconut": "fruits",
    "kiwi": "fruits",
    "pear": "fruits",
    "avocado": "fruits",
    "tomato": "fruits",
    "blueberries": "fruits",
    "olive": "fruits",
    "chestnut": "fruits",
    "potato": "vegetables",
    "carrot": "vegetables",
    "onion": "vegetables",
    "garlic": "vegetables",
    "cucumber": "vegetables",
    "broccoli": "vegetables",
    "leafy_greens": "vegetables",
    "eggplant": "vegetables",
    "corn": "vegetables",
    "hot_pepper": "vegetables",
    "bell_pepper": "vegetables",
    "sweet_potato": "vegetables",
    "mushroom": "vegetables",
    "peanuts": "vegetables",
    "pumpkin": "vegetables",
    "herbs": "vegetables",
    "seedling": "vegetables",
    "potted_plant": "vegetables",
    "milk_bottle": "dairy",
    "cheese": "dairy",
    "butter": "dairy",
    "egg": "dairy",
    "ice_cream": "dairy",
    "soft_ice_cream": "dairy",
    "shaved_ice": "dairy",
    "baby_bottle": "dairy",
    "fondue": "dairy",
    "bread": "bakery",
    "croissant": "bakery",
    "baguette": "bakery",
    "flatbread": "bakery",
    "bagel": "bakery",
    "pretzel": "bakery",
    "pancake": "bakery",
    "waffle": "bakery",
    "sandwich": "bakery",
    "pie": "bakery",
    "burger_bun": "bakery",
    "hotdog_bun": "bakery",
    "cookie": "snacks",
    "cracker": "snacks",
    "popcorn": "snacks",
    "potato_chips": "snacks",
    "samosa": "snacks",
    "taco": "snacks",
    "burrito": "snacks",
    "stuffed_flatbread": "snacks",
    "falafel": "snacks",
    "sev_bhujia": "snacks",
    "chocolate": "sweets",
    "candy": "sweets",
    "lollipop": "sweets",
    "cupcake": "sweets",
    "birthday_cake": "sweets",
    "shortcake": "sweets",
    "pudding": "sweets",
    "donut": "sweets",
    "honey": "sweets",
    "ladoo": "sweets",
    "moon_cake": "sweets",
    "fortune_cookie": "sweets",
    "cooked_rice": "staples",
    "sheaf_of_rice": "staples",
    "bowl_flour": "staples",
    "noodles": "staples",
    "spaghetti": "staples",
    "canned_food": "staples",
    "takeout_box": "staples",
    "bento_box": "staples",
    "salt": "spices_oils",
    "oil_drop": "spices_oils",
    "water_drop": "spices_oils",
    "curry_rice": "spices_oils",
    "tea_cup": "beverages",
    "green_tea": "beverages",
    "teapot": "beverages",
    "mate_drink": "beverages",
    "bubble_tea": "beverages",
    "cup_with_straw": "beverages",
    "beer_mug": "beverages",
    "beer_bottles": "beverages",
    "wine_glass": "beverages",
    "champagne": "beverages",
    "cocktail": "beverages",
    "tropical_drink": "beverages",
    "ice_cube": "beverages",
    "poultry_leg": "meat_fish",
    "cut_of_meat": "meat_fish",
    "bacon": "meat_fish",
    "fish": "meat_fish",
    "fish_cake": "meat_fish",
    "shrimp": "meat_fish",
    "crab": "meat_fish",
    "lobster": "meat_fish",
    "squid": "meat_fish",
    "oyster": "meat_fish",
    "bone": "meat_fish",
    "chicken_whole": "meat_fish",
    "broom": "cleaning",
    "soap_bar": "cleaning",
    "lotion_bottle": "cleaning",
    "sponge": "cleaning",
    "bucket": "cleaning",
    "toilet_paper": "cleaning",
    "wastebasket": "cleaning",
    "plunger": "cleaning",
    "fire_extinguisher": "cleaning",
    "toothbrush": "personal_care",
    "razor": "personal_care",
    "comb": "personal_care",
    "lipstick": "personal_care",
    "nail_polish": "personal_care",
    "mirror": "personal_care",
    "scissors": "personal_care",
    "safety_pin": "personal_care",
    "bath_soap": "personal_care",
    "baby_face": "baby_care",
    "teddy_bear": "baby_care",
    "baby_crib": "baby_care",
    "dog": "pet_care",
    "cat": "pet_care",
    "dog_face": "pet_care",
    "cat_face": "pet_care",
    "paw_prints": "pet_care",
    "bird": "pet_care",
    "rabbit": "pet_care",
    "hamster": "pet_care",
    "ballpoint_pen": "stationery",
    "pencil": "stationery",
    "fountain_pen": "stationery",
    "marker": "stationery",
    "spiral_notebook": "stationery",
    "ruled_notebook": "stationery",
    "ledger": "stationery",
    "books": "stationery",
    "paperclip": "stationery",
    "straight_ruler": "stationery",
    "triangle_ruler": "stationery",
    "envelope": "stationery",
    "memo": "stationery",
    "pushpin": "stationery",
    "calendar": "stationery",
    "clipboard": "stationery",
    "file_folder": "stationery",
    "backpack": "stationery",
    "glue_tape": "stationery",
    "abacus": "stationery",
    "paintbrush": "stationery",
    "kitchen_knife": "kitchenware",
    "fork_and_knife": "kitchenware",
    "spoon": "kitchenware",
    "plate": "kitchenware",
    "cooking_pot": "kitchenware",
    "frying_pan": "kitchenware",
    "chopsticks": "kitchenware",
    "thermos": "kitchenware",
    "battery": "electronics",
    "electric_plug": "electronics",
    "light_bulb": "electronics",
    "flashlight": "electronics",
    "phone": "electronics",
    "headphones": "electronics",
    "laptop": "electronics",
    "tablet": "electronics",
    "alarm_clock": "electronics",
    "wrist_watch": "electronics",
    "lock": "electronics",
    "key": "electronics",
    "hammer": "electronics",
    "screwdriver": "electronics",
    "television": "electronics",
    "radio": "electronics",
    "camera": "electronics",
    "pill": "health",
    "bandage": "health",
    "syringe": "health",
    "stethoscope": "health",
    "thermometer": "health",
    "face_mask": "health",
    "first_aid": "health",
    "gift_box": "toys_gifts",
    "balloon": "toys_gifts",
    "party_popper": "toys_gifts",
    "ribbon": "toys_gifts",
    "confetti": "toys_gifts",
    "candle": "toys_gifts",
    "diya_lamp": "toys_gifts",
    "bell": "toys_gifts",
    "playing_cards": "toys_gifts",
    "dice": "toys_gifts",
    "chess_pawn": "toys_gifts",
    "puzzle": "toys_gifts",
    "video_game": "toys_gifts",
    "yo_yo": "toys_gifts",
    "kite": "toys_gifts",
    "nesting_dolls": "toys_gifts",
    "firecracker": "toys_gifts",
    "sparkler": "toys_gifts",
    "greeting_card": "toys_gifts",
    "t_shirt": "general",
    "jeans": "general",
    "dress": "general",
    "socks": "general",
    "shoe": "general",
    "sneaker": "general",
    "sandal": "general",
    "hat": "general",
    "sunglasses": "general",
    "glasses": "general",
    "umbrella": "general",
    "handbag": "general",
    "shopping_cart": "general",
    "shopping_bags": "general",
    "package": "general",
    "storefront": "general",
    "price_tag": "general",
    "receipt": "general",
    "coin": "general",
    "banknote": "general",
    "shopping_basket": "general",
    "delivery_truck": "general",
    "thread": "general",
    "yarn": "general",
    "wrench": "electronics",
    "nut_and_bolt": "electronics",
    "gear": "electronics",
    "mouse": "electronics",
    "printer": "electronics",
    "monitor": "electronics",
    "keyboard": "electronics",
    "satellite_antenna": "electronics",
    "document_page": "stationery",
    "bar_chart": "stationery",
    "bookmark": "stationery",
    "magnifying_glass": "stationery",
    "scroll": "stationery",
    "briefcase": "stationery",
    "postal_horn": "stationery",
    "incoming_envelope": "stationery",
    "outbox_tray": "stationery",
    "inbox_tray": "stationery",
    "matches_fire": "toys_gifts",
    "sparkles": "toys_gifts",
    "holiday_tree": "toys_gifts",
    "jack_o_lantern": "toys_gifts",
    "red_envelope": "toys_gifts",
    "firecracker_roll": "toys_gifts",
    "party_hat": "toys_gifts",
    "crystal_ball": "toys_gifts",
    "magic_wand": "toys_gifts",
    "teddy_toy": "toys_gifts",
    "kitchen_pot": "kitchenware",
    "frying_pan_shallow": "kitchenware",
    "tea_kettle": "kitchenware",
    "katori_bowl": "kitchenware",
    "cutlery_set": "kitchenware",
    "disposable_cup": "kitchenware",
    "shaving_blade": "personal_care",
    "cotton_swab": "personal_care",
    "perfume_drop": "personal_care",
    "eye_glasses": "personal_care",
    "sun_glasses": "personal_care",
    "footwear_chappal": "personal_care",
    "adhesive_tape": "health",
    "dropper": "health",
    "stethoscope_tool": "health",
    "fever_thermometer": "health",
    "blood_drop": "health",
    "tea_toast": "bakery",
    "pav_bun": "bakery",
    "paratha_bread": "bakery",
    "nacho_chips": "snacks",
    "kathi_roll": "snacks",
    "tea_biscuit": "snacks",
    "salted_peanuts": "snacks",
    "mango_frooti": "beverages",
    "cola_soft_drink": "beverages",
    "energy_drink_can": "beverages",
    "mineral_water_pack": "beverages",
    "badam_milk": "beverages",
    "chaas_buttermilk": "beverages",
    "paneer_pack": "dairy",
    "ghee_jar": "dairy",
    "jar": "dairy"
};

const UNIT_REGEX = /\b\d+(\.\d+)?\s*(g|gm|gms|gram|grams|kg|kgs|kilo|kilos|ml|l|ltr|ltrs|liter|liters|litre|litres|pc|pcs|piece|pieces|pack|packs|pk|pkt|pkts|bundle|combo|family\s*pack|super\s*saver|pouch|can|tin|bottle|box|sachet|unit|units|doz|dozen|bunch|meter|m|cm|mm|pages|page|w|watt|watts|v|volt|volts|mg|tablet|tablets|capsule|capsules)\b/gi;
const PACKAGING_WORDS_REGEX = /\b(family\s*pack|super\s*saver|pack|packs|pkt|pkts|combo|pouch|sachet|bottle|tin|can|box|bundle)\b/gi;
const SYMBOLS_REGEX = /[-_/\\·,.:;!|~`#'"()[\]{}+*?@$%^&<>=]/g;
const NUM_REGEX = /\b\d+\b/g;

function normalizeName(name?: string | null): string {
    if (!name) return '';
    return name
        .toLowerCase()
        .trim()
        .replace(UNIT_REGEX, ' ')
        .replace(PACKAGING_WORDS_REGEX, ' ')
        .replace(SYMBOLS_REGEX, ' ')
        .replace(NUM_REGEX, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function containsPhrase(norm: string, phrase: string): boolean {
    if (!norm || !phrase) return false;
    return norm === phrase || norm.includes(` ${phrase} `) || norm.startsWith(`${phrase} `) || norm.endsWith(` ${phrase}`);
}

function detectNonFoodDepartment(category?: string | null): 'CLEANING' | 'PERSONAL_CARE' | null {
    const clean = (category || '').trim().toLowerCase();
    if (!clean) return null;
    if (clean.includes('personal') || clean.includes('hygiene') || clean.includes('cosmetic') || clean.includes('toiletr')) {
        return 'PERSONAL_CARE';
    }
    if (clean.includes('clean') || clean.includes('house') || clean.includes('detergent')) {
        return 'CLEANING';
    }
    return null;
}

/**
 * Shared client-side icon matcher using productIconRules.json (synced with backend & Android).
 */
export function matchProductIconKey(name?: string | null, category?: string | null): string | null {
    const norm = normalizeName(name);
    if (!norm) return null;

    const nonFoodDept = detectNonFoodDepartment(category);

    for (const group of productIconRules.priority_groups) {
        if (nonFoodDept && group.department === 'FOOD_BEVERAGE') {
            continue;
        }
        const sortedRules = [...group.rules].sort((a, b) => b.phrase.length - a.phrase.length);
        for (const rule of sortedRules) {
            if (containsPhrase(norm, rule.phrase.toLowerCase()) && PRODUCT_ICON_DEPARTMENTS[rule.icon_key]) {
                return rule.icon_key;
            }
        }
    }

    const blocked = new Set(productIconRules.blocked_ambiguous_tokens);
    const milkWords = new Set((productIconRules.milk_required_words ?? ['milk', 'doodh', 'dudh', 'paal']).map((w) => w.toLowerCase()));
    const tokens = norm.split(' ').filter((t) => t.length > 1 && !blocked.has(t));
    const hasMilkWord = tokens.some((t) => milkWords.has(t));
    const foodDepts = new Set(productIconRules.food_departments.map((d) => d.toLowerCase()));

    for (const token of tokens) {
        const stem = token.length >= 4 && token.endsWith('s') && !token.endsWith('ss') ? token.slice(0, -1) : token;
        for (const candidate of [token, stem]) {
            if (candidate === 'milk_bottle' && !hasMilkWord) {
                continue;
            }
            const dept = PRODUCT_ICON_DEPARTMENTS[candidate];
            if (dept) {
                if (nonFoodDept && foodDepts.has(dept)) {
                    continue;
                }
                return candidate;
            }
        }
    }

    if (nonFoodDept) {
        const neutral = productIconRules.category_neutral_icons[nonFoodDept];
        if (neutral && PRODUCT_ICON_DEPARTMENTS[neutral]) {
            return neutral;
        }
    }

    return null;
}
