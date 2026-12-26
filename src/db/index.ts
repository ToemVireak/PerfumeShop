import fs from 'node:fs/promises';
import path from 'node:path';
import type { ProductImageRow, ProductRow, ShopSettingsRow, UserRow } from './schema.ts';

export interface LocalStoreData {
  counters: {
    userId: number;
    productId: number;
    imageId: number;
  };
  users: UserRow[];
  products: ProductRow[];
  images: ProductImageRow[];
  settings: ShopSettingsRow;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'shop.json');
export const IMAGES_DIR = path.join(DATA_DIR, 'images');

const DEFAULT_SETTINGS: ShopSettingsRow = {
  id: 1,
  shopName: 'Perfume Shop',
  tagline: 'Small-batch fine fragrances crafted in balanced black, amber, and botanical accords.',
  whatsappNumber: '15551234567',
  telegramUsername: 'perfumeshop_concierge',
  currencySymbol: '$',
  updatedAt: new Date().toISOString(),
};

function createSeedProducts(nowIso: string): ProductRow[] {
  const seeds: Array<Omit<ProductRow, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      name: 'JPG Divine',
      category: 'Floral',
      concentration: 'Eau de Parfum',
      volumeMl: 100,
      notes: 'Sea salt, white lily, meringue, bergamot, musk',
      shortDescription: 'Radiant salty-sweet white floral wrapped in airy meringue warmth.',
      description: 'A luminous marine floral that contrasts crisp sea salt and bergamot with creamy white lily and softly spun meringue. Sculpted for confident daytime elegance that lingers smoothly into evening.',
      price: '128.00',
      stockQuantity: 12,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_divine_gold_1798269190064.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Burberry Her',
      category: 'Floral',
      concentration: 'Eau de Parfum',
      volumeMl: 100,
      notes: 'Strawberry, raspberry, violet, jasmine, warm amber',
      shortDescription: 'Bright crushed berries softened by jasmine and creamy dry woods.',
      description: 'Juicy dark and red berries open effortlessly over a delicate heart of violet and jasmine, settling into a cozy musk and amber veil with a clean modern finish.',
      price: '115.00',
      stockQuantity: 14,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_blush_rectangle_1798269190213.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Chance Chanel',
      category: 'Fresh',
      concentration: 'Eau de Toilette',
      volumeMl: 100,
      notes: 'Pink pepper, jasmine, iris, white musk, patchouli',
      shortDescription: 'Sparkling floral-fresh veil balanced with crisp iris and soft musk.',
      description: 'Playful pink pepper lifts a classic heart of jasmine and powdery iris, resting on a refined base of white musk and clean patchouli for effortless everyday wear.',
      price: '142.00',
      stockQuantity: 9,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_lilac_round_1798269190989.jpg',
      imagePosition: 'center',
    },
    {
      name: 'YSL Mon Paris',
      category: 'Floral',
      concentration: 'Eau de Parfum',
      volumeMl: 90,
      notes: 'Raspberry, pear, peony, white musk, patchouli',
      shortDescription: 'Sweet romantic berry chypre layered over airy white florals.',
      description: 'Sunlit pear and ripe raspberry brighten a lush bouquet of peony and orange blossom, grounded by crisp patchouli and soft white musk for a lasting signature.',
      price: '132.00',
      stockQuantity: 8,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_mon_paris_bow_1798269559956.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Scandal',
      category: 'Oriental',
      concentration: 'Eau de Parfum',
      volumeMl: 80,
      notes: 'Blood orange, honey, gardenia, beeswax, patchouli',
      shortDescription: 'Golden honeyed floral softened with bright citrus and warm woods.',
      description: 'Crisp blood orange opens into a rich heart of gardenia and wildflower honey, tapering into velvety beeswax and earthy patchouli for dramatic evening sillage.',
      price: '118.00',
      stockQuantity: 10,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_scandal_pink_1798269719306.jpg',
      imagePosition: 'center',
    },
    {
      name: 'LV Dancing Blossom',
      category: 'Floral',
      concentration: 'Extrait de Parfum',
      volumeMl: 100,
      notes: 'May rose, jasmine sambac, tuberose, osmanthus',
      shortDescription: 'Pure silky petal bouquet with apricot-soft osmanthus depth.',
      description: 'An airy floral extrait celebrating freshly picked May rose, luminous jasmine, and creamy tuberose warmed by golden osmanthus tea facets.',
      price: '295.00',
      stockQuantity: 4,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_dancing_blossom_1798269721273.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Versace Bright Crystal',
      category: 'Fresh',
      concentration: 'Eau de Toilette',
      volumeMl: 90,
      notes: 'Yuzu, pomegranate, peony, lotus, mahogany',
      shortDescription: 'Crisp frosted yuzu and peony over sheer crystalline musk.',
      description: 'Vibrant chilled yuzu and sparkling pomegranate melt into translucent peony, magnolia, and lotus petals resting lightly on soft amber and musk.',
      price: '92.00',
      stockQuantity: 18,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_bright_crystal_1798269560605.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Gucci Flora Gorgeous',
      category: 'Floral',
      concentration: 'Eau de Parfum',
      volumeMl: 100,
      notes: 'Pear blossom, white gardenia, jasmine, brown sugar',
      shortDescription: 'Lush sunlit gardenia softened by delicate brown sugar sweetness.',
      description: 'A joyful floral built around creamy white gardenia and jasmine grandiflorum, brightened with crisp pear blossom and a subtle golden sugar dry-down.',
      price: '134.00',
      stockQuantity: 11,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_flora_gorgeous_1798269561671.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Valentino Donna',
      category: 'Oriental',
      concentration: 'Eau de Parfum',
      volumeMl: 100,
      notes: 'Blackcurrant, jasmine sambac, bourbon vanilla, cashmere wood',
      shortDescription: 'Velvety bourbon vanilla elevated by sparkling dark berries and woods.',
      description: 'Crisp blackcurrant and bright bergamot illuminate three facets of jasmine before melting into smooth bourbon vanilla and smoky cashmere woods.',
      price: '148.00',
      stockQuantity: 7,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_valentino_stud_1798269559792.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Good Girl',
      category: 'Oriental',
      concentration: 'Eau de Parfum',
      volumeMl: 80,
      notes: 'Almond, coffee, tuberose, tonka bean, cacao',
      shortDescription: 'Warm roasted tonka and cacao layered over bright white tuberose.',
      description: 'A bold contrast of sunlit jasmine and tuberose against dark roasted coffee, toasted almond, smooth tonka bean, and velvety cacao.',
      price: '126.00',
      stockQuantity: 9,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_heel_noir_gold_1798269192596.jpg',
      imagePosition: 'center',
    },
    {
      name: 'YSL Libre',
      category: 'Unisex',
      concentration: 'Eau de Parfum',
      volumeMl: 90,
      notes: 'Lavender, orange blossom, mandarin, Madagascar vanilla',
      shortDescription: 'Tailored French lavender balanced with luminous orange blossom.',
      description: 'Crisp aromatic lavender meets warm Moroccan orange blossom and creamy vanilla for a crisp, architectural fragrance suited to any season.',
      price: '138.00',
      stockQuantity: 13,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_libre_gold_1798269191169.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Miss Dior Essence',
      category: 'Floral',
      concentration: 'Eau de Parfum',
      volumeMl: 100,
      notes: 'Blackberry, jasmine sambac, rose, warm oakwood',
      shortDescription: 'Rich jammy floral grounded in soft woody warmth.',
      description: 'Vibrant blackberry and elderflower open onto lush velvety jasmine and rose petals framed by warm polished oakwood for poised, lasting wear.',
      price: '146.00',
      stockQuantity: 10,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_miss_dior_bow_1798269562267.jpg',
      imagePosition: 'center',
    },
    {
      name: "J'adore Dior",
      category: 'Floral',
      concentration: 'Eau de Parfum',
      volumeMl: 100,
      notes: 'Ylang-ylang, Damascus rose, jasmine, soft pear',
      shortDescription: 'Iconic golden floral harmony with silky sunlit radiance.',
      description: 'An exquisitely balanced bouquet of luminous ylang-ylang, smooth Damascus rose, and delicate jasmine brightened by crisp pear and warm musk.',
      price: '152.00',
      stockQuantity: 8,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_jadore_gold_1798269722267.jpg',
      imagePosition: 'center',
    },
    {
      name: "J'adore Parfum d'Eau",
      category: 'Fresh',
      concentration: 'Eau de Parfum',
      volumeMl: 100,
      notes: 'Neroli, Chinese magnolia, jasmine sambac, honeysuckle',
      shortDescription: 'Pure alcohol-free floral mist with luminous neroli freshness.',
      description: 'Freshly bloomed neroli and velvety Chinese magnolia mingle with soft jasmine sambac and honeysuckle for an airy, skin-hugging finish.',
      price: '158.00',
      stockQuantity: 6,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_jadore_white_1798269722944.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Prada Paradoxe',
      category: 'Oriental',
      concentration: 'Eau de Parfum',
      volumeMl: 90,
      notes: 'Neroli bud, amber, white musk, benzoin, pear',
      shortDescription: 'Crisp floral freshness melted into cozy modern amber and musk.',
      description: 'Bright Calabrian bergamot and pear brighten extracted neroli bud before giving way to warm bio-converted amber and second-skin white musk.',
      price: '144.00',
      stockQuantity: 11,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_prada_triangle_1798269560299.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Dior Addict Rosy Glow',
      category: 'Fresh',
      concentration: 'Eau de Parfum',
      volumeMl: 100,
      notes: 'Rose petal, lychee, bergamot, soft vanilla, musk',
      shortDescription: 'Dewy rose and sparkling lychee over sheer powdery warmth.',
      description: 'Airy rose petals kissed with bright lychee and crisp citrus settle smoothly into clean skin musk and delicate whisper-soft vanilla.',
      price: '136.00',
      stockQuantity: 10,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_addict_rosy_1798269722311.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Dior Addict Peachy Glow',
      category: 'Fresh',
      concentration: 'Eau de Parfum',
      volumeMl: 100,
      notes: 'White peach, jasmine, apricot blossom, vanilla musk',
      shortDescription: 'Sun-ripened white peach softened with airy jasmine petals.',
      description: 'Juicy peach and tender apricot blossom illuminate creamy jasmine and sheer white musk for a cheerful, polished everyday fragrance.',
      price: '136.00',
      stockQuantity: 9,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_addict_peachy_1798269722905.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Sì Passione',
      category: 'Floral',
      concentration: 'Eau de Parfum',
      volumeMl: 100,
      notes: 'Blackcurrant, pear, red rose, vanilla, cedarwood',
      shortDescription: 'Vibrant ruby fruit and rose grounded by warm cedar and vanilla.',
      description: 'Crisp blackcurrant nectar and sparkling pear open onto a confident heart of rose and jasmine, resting smoothly over creamy vanilla and dry cedarwood.',
      price: '129.00',
      stockQuantity: 12,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_crimson_passion_1798269192489.jpg',
      imagePosition: 'center',
    },
    {
      name: 'My Way Intense',
      category: 'Floral',
      concentration: 'Eau de Parfum',
      volumeMl: 90,
      notes: 'Orange blossom, Indian tuberose, sandalwood, vanilla',
      shortDescription: 'Creamy sunlit tuberose warmed by smooth sandalwood and vanilla.',
      description: 'Luminous orange blossom brightens a velvety heart of tuberose before warming smoothly into sustainable New Caledonian sandalwood and Madagascar vanilla.',
      price: '139.00',
      stockQuantity: 7,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_my_way_intense_1798269863945.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Scandal Le Parfum',
      category: 'Oriental',
      concentration: 'Extrait de Parfum',
      volumeMl: 80,
      notes: 'Jasmine, salted caramel, black vanilla, tonka',
      shortDescription: 'Rich salted caramel and black vanilla over luminous jasmine.',
      description: 'An intense amber-floral trail fusing radiant jasmine petals with velvety salted caramel and dark smoky vanilla bean for cooler evenings.',
      price: '134.00',
      stockQuantity: 5,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_scandal_crimson_1798269864317.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Sugar Kiss (Collection KS Scents)',
      category: 'Oriental',
      concentration: 'Eau de Parfum',
      volumeMl: 30,
      notes: 'Spun sugar, warm vanilla, amber, soft berry musk',
      shortDescription: 'Travel-ready duo blending sweet spun sugar with warm amber musk.',
      description: 'From Collection KS Scents, this sleek travel spray duo layers delicate berry brightness over toasted vanilla sugar and lingering amber warmth.',
      price: '48.00',
      stockQuantity: 22,
      isAvailable: true,
      imageUrl: '/src/assets/images/studio_sugar_kiss_duo_1798269864962.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Amber Velvet',
      category: 'Oriental',
      concentration: 'Extrait de Parfum',
      volumeMl: 50,
      notes: 'Golden amber, labdanum, saffron, sandalwood, benzoin',
      shortDescription: 'Warm resinous amber softened with golden spice and dry woods.',
      description: 'A deeply comforting amber composition blending warm labdanum resin, delicate saffron threads, velvety benzoin, and smooth aged sandalwood.',
      price: '165.00',
      stockQuantity: 6,
      isAvailable: true,
      imageUrl: '/src/assets/images/perfume_amber_velvet_1798267406777.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Citrus Blanc',
      category: 'Fresh',
      concentration: 'Eau de Parfum',
      volumeMl: 50,
      notes: 'Bergamot, petitgrain, neroli, white tea, cedar',
      shortDescription: 'Crisp sunlit bergamot and white tea resting on sheer cedar.',
      description: 'Bright Italian bergamot and bitter orange leaf melt into serene white tea and neroli blossom, anchored by crisp pale cedarwood.',
      price: '124.00',
      stockQuantity: 15,
      isAvailable: true,
      imageUrl: '/src/assets/images/perfume_citrus_blanc_1798267407372.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Ivory Iris',
      category: 'Woody',
      concentration: 'Eau de Parfum',
      volumeMl: 50,
      notes: 'Florentine iris, ambrette seed, suede, pale cedar, musk',
      shortDescription: 'Powdery iris and soft suede draped over refined pale woods.',
      description: 'Silky Florentine orris butter meets musky ambrette seed and delicate white suede before fading into serene pale cedarwood.',
      price: '154.00',
      stockQuantity: 8,
      isAvailable: true,
      imageUrl: '/src/assets/images/perfume_ivory_iris_1798267405461.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Noir Oud',
      category: 'Oud',
      concentration: 'Extrait de Parfum',
      volumeMl: 50,
      notes: 'Smoked oud, cardamom, leather, black amber, vetiver',
      shortDescription: 'Smoky resinous oud refined with spiced cardamom and vetiver.',
      description: 'Deep charred agarwood softened with aromatic cardamom, dark supple leather, and dry vetiver root for a commanding evening aura.',
      price: '185.00',
      stockQuantity: 5,
      isAvailable: true,
      imageUrl: '/src/assets/images/perfume_noir_oud_1798267405389.jpg',
      imagePosition: 'center',
    },
    {
      name: 'Santal Silk',
      category: 'Woody',
      concentration: 'Eau de Parfum',
      volumeMl: 50,
      notes: 'Australian sandalwood, fig leaf, violet leaf, dry cedar',
      shortDescription: 'Creamy sandalwood smoothed with green fig leaf and dry cedar.',
      description: 'A quiet, meditative woody scent uniting velvety sandalwood heartwood, crisp fig leaf, subtle violet, and airy cedar shavings.',
      price: '148.00',
      stockQuantity: 11,
      isAvailable: true,
      imageUrl: '/src/assets/images/perfume_santal_silk_1798267407352.jpg',
      imagePosition: 'center',
    },
  ];

  return seeds.map((item, idx) => ({
    ...item,
    id: idx + 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
}

function createInitialStore(): LocalStoreData {
  const nowIso = new Date().toISOString();
  const products = createSeedProducts(nowIso);
  return {
    counters: {
      userId: 1,
      productId: products.length + 1,
      imageId: 1,
    },
    users: [],
    products,
    images: [],
    settings: { ...DEFAULT_SETTINGS, updatedAt: nowIso },
  };
}

let cachedStore: LocalStoreData | null = null;
let writeQueue: Promise<void> = Promise.resolve();
let readQueue: Promise<LocalStoreData> = Promise.resolve(null as any);

async function ensureDirs(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(IMAGES_DIR, { recursive: true });
}

async function persistStore(data: LocalStoreData): Promise<void> {
  await ensureDirs();
  const tempPath = `${STORE_FILE}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  try {
    await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tempPath, STORE_FILE);
  } catch (err) {
    await ensureDirs();
    await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tempPath, STORE_FILE);
  }
}

export async function readStore(): Promise<LocalStoreData> {
  if (cachedStore) return cachedStore;

  const run = async (): Promise<LocalStoreData> => {
    if (cachedStore) return cachedStore;

    await ensureDirs();
    try {
      const raw = await fs.readFile(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
      if (
        parsed &&
        parsed.counters &&
        Array.isArray(parsed.products) &&
        Array.isArray(parsed.users) &&
        Array.isArray(parsed.images) &&
        parsed.settings
      ) {
        cachedStore = parsed as LocalStoreData;
        return cachedStore;
      }
    } catch (err) {
      const code = (err as NodeJS.ErrnoException | undefined)?.code;
      if (code !== 'ENOENT') {
        console.error('Local store file could not be read; re-initializing seed catalog:', err);
      }
    }

    const seeded = createInitialStore();
    cachedStore = seeded;
    await persistStore(seeded);
    return seeded;
  };

  const next = readQueue.then(run, run);
  readQueue = next.catch(() => cachedStore || createInitialStore());
  return next;
}

export async function mutateStore<T>(
  fn: (store: LocalStoreData) => T | Promise<T>,
): Promise<T> {
  let result!: T;
  const run = async () => {
    const store = await readStore();
    result = await fn(store);
    await persistStore(store);
  };
  const next = writeQueue.then(run, run);
  writeQueue = next.catch(() => undefined);
  await next;
  return result;
}

export function resolveSafeImagePath(imageId: number): string {
  const filename = `${imageId}.bin`;
  const resolved = path.resolve(IMAGES_DIR, filename);
  if (!resolved.startsWith(IMAGES_DIR + path.sep)) {
    throw new Error('Invalid image storage path.');
  }
  return resolved;
}

