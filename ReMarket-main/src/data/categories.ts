export interface ProductCategory {
  value: string;
  label: string;
  group: string;
  section: string;
  specificationLabel: string;
  specificationPlaceholder: string;
}

export interface CategorySpecificationField {
  name: string;
  label: string;
  type: 'text' | 'select';
  placeholder?: string;
  options?: string[];
}

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  {
    value: 'cpu',
    label: 'İşlemci (CPU)',
    group: 'Bilgisayar',
    section: 'Bileşenler',
    specificationLabel: 'Soket tipi',
    specificationPlaceholder: 'Örn: AM4, LGA1700'
  },
  {
    value: 'gpu',
    label: 'Ekran kartı (GPU)',
    group: 'Bilgisayar',
    section: 'Bileşenler',
    specificationLabel: 'Bellek ve model',
    specificationPlaceholder: 'Örn: 12 GB, RTX 4070'
  },
  {
    value: 'motherboard',
    label: 'Anakart',
    group: 'Bilgisayar',
    section: 'Bileşenler',
    specificationLabel: 'Soket ve form faktörü',
    specificationPlaceholder: 'Örn: AM5, ATX'
  },
  {
    value: 'ram',
    label: 'Bellek (RAM)',
    group: 'Bilgisayar',
    section: 'Bileşenler',
    specificationLabel: 'Tür, kapasite ve hız',
    specificationPlaceholder: 'Örn: DDR5, 32 GB, 6000 MHz'
  },
  {
    value: 'storage',
    label: 'Depolama (SSD / HDD)',
    group: 'Bilgisayar',
    section: 'Bileşenler',
    specificationLabel: 'Tür ve kapasite',
    specificationPlaceholder: 'Örn: NVMe SSD, 1 TB'
  },
  {
    value: 'psu',
    label: 'Güç kaynağı (PSU)',
    group: 'Bilgisayar',
    section: 'Bileşenler',
    specificationLabel: 'Güç ve verimlilik',
    specificationPlaceholder: 'Örn: 750 W, 80+ Gold'
  },
  {
    value: 'case',
    label: 'Bilgisayar kasası',
    group: 'Bilgisayar',
    section: 'Bileşenler',
    specificationLabel: 'Boyut ve form faktörü',
    specificationPlaceholder: 'Örn: Mid Tower, ATX'
  },
  {
    value: 'cooling',
    label: 'Soğutma',
    group: 'Bilgisayar',
    section: 'Bileşenler',
    specificationLabel: 'Soğutucu türü',
    specificationPlaceholder: 'Örn: 240 mm sıvı soğutma'
  },
  {
    value: 'laptop',
    label: 'Dizüstü bilgisayar',
    group: 'Bilgisayar',
    section: 'Bilgisayarlar',
    specificationLabel: 'İşlemci, RAM ve depolama',
    specificationPlaceholder: 'Örn: Core i7, 16 GB RAM, 512 GB SSD'
  },
  {
    value: 'desktop',
    label: 'Masaüstü bilgisayar',
    group: 'Bilgisayar',
    section: 'Bilgisayarlar',
    specificationLabel: 'Temel donanım özellikleri',
    specificationPlaceholder: 'Örn: Ryzen 5, RTX 4060, 32 GB RAM'
  },
  {
    value: 'monitor',
    label: 'Monitör',
    group: 'Bilgisayar',
    section: 'Çevre birimleri',
    specificationLabel: 'Boyut, çözünürlük ve yenileme hızı',
    specificationPlaceholder: 'Örn: 27 inç, 1440p, 165 Hz'
  },
  {
    value: 'keyboard',
    label: 'Klavye',
    group: 'Bilgisayar',
    section: 'Çevre birimleri',
    specificationLabel: 'Düzen ve bağlantı türü',
    specificationPlaceholder: 'Örn: Mekanik, Türkçe Q, kablosuz'
  },
  {
    value: 'mouse',
    label: 'Fare',
    group: 'Bilgisayar',
    section: 'Çevre birimleri',
    specificationLabel: 'DPI ve bağlantı türü',
    specificationPlaceholder: 'Örn: 26.000 DPI, kablosuz'
  },
  {
    value: 'headset',
    label: 'Kulaklık ve mikrofon',
    group: 'Bilgisayar',
    section: 'Çevre birimleri',
    specificationLabel: 'Bağlantı ve özellikler',
    specificationPlaceholder: 'Örn: Kablosuz, surround'
  },
  {
    value: 'network',
    label: 'Modem ve ağ ürünleri',
    group: 'Bilgisayar',
    section: 'Ağ ürünleri',
    specificationLabel: 'Standart ve bağlantı türü',
    specificationPlaceholder: 'Örn: Wi-Fi 6, fiber uyumlu'
  },
  {
    value: 'air-fryer',
    label: 'Air fryer',
    group: 'Küçük ev aletleri',
    section: 'Mutfak',
    specificationLabel: 'Kapasite ve güç',
    specificationPlaceholder: 'Örn: 5,5 L, 1700 W'
  },
  {
    value: 'coffee-machine',
    label: 'Kahve makinesi',
    group: 'Küçük ev aletleri',
    section: 'Mutfak',
    specificationLabel: 'Makine türü ve özellikler',
    specificationPlaceholder: 'Örn: Tam otomatik, süt köpürtücülü'
  },
  {
    value: 'blender',
    label: 'Blender ve mutfak robotu',
    group: 'Küçük ev aletleri',
    section: 'Mutfak',
    specificationLabel: 'Tür ve güç',
    specificationPlaceholder: 'Örn: El blenderı, 1000 W'
  },
  {
    value: 'kettle',
    label: 'Su ısıtıcı',
    group: 'Küçük ev aletleri',
    section: 'Mutfak',
    specificationLabel: 'Kapasite ve malzeme',
    specificationPlaceholder: 'Örn: 1,7 L, paslanmaz çelik'
  },
  {
    value: 'toaster',
    label: 'Tost makinesi',
    group: 'Küçük ev aletleri',
    section: 'Mutfak',
    specificationLabel: 'Güç ve plaka özelliği',
    specificationPlaceholder: 'Örn: 2000 W, çıkarılabilir plaka'
  },
  {
    value: 'vacuum',
    label: 'Elektrikli süpürge',
    group: 'Küçük ev aletleri',
    section: 'Temizlik ve bakım',
    specificationLabel: 'Süpürge türü ve güç',
    specificationPlaceholder: 'Örn: Dikey, kablosuz'
  },
  {
    value: 'iron',
    label: 'Ütü ve buhar makinesi',
    group: 'Küçük ev aletleri',
    section: 'Temizlik ve bakım',
    specificationLabel: 'Tür ve buhar gücü',
    specificationPlaceholder: 'Örn: Buhar kazanlı, 7 bar'
  },
  {
    value: 'hair-care',
    label: 'Saç bakım aletleri',
    group: 'Küçük ev aletleri',
    section: 'Kişisel bakım',
    specificationLabel: 'Ürün türü ve özellikler',
    specificationPlaceholder: 'Örn: Saç kurutma makinesi, iyonik'
  },
  {
    value: 'phone',
    label: 'Akıllı telefon',
    group: 'Elektronik',
    section: 'Mobil cihazlar',
    specificationLabel: 'Marka, model ve depolama',
    specificationPlaceholder: 'Örn: iPhone 13, 128 GB'
  },
  {
    value: 'tablet',
    label: 'Tablet',
    group: 'Elektronik',
    section: 'Mobil cihazlar',
    specificationLabel: 'Marka, model ve ekran',
    specificationPlaceholder: 'Örn: 10 inç, 256 GB'
  },
  {
    value: 'camera',
    label: 'Fotoğraf ve video kamera',
    group: 'Elektronik',
    section: 'Fotoğraf',
    specificationLabel: 'Marka, model ve lens',
    specificationPlaceholder: 'Örn: Aynasız, 18–55 mm lens'
  },
  {
    value: 'smartwatch',
    label: 'Akıllı saat',
    group: 'Elektronik',
    section: 'Giyilebilir',
    specificationLabel: 'Marka, model ve bağlantı',
    specificationPlaceholder: 'Örn: AMOLED, GPS, 44 mm'
  },
  {
    value: 'game-console',
    label: 'Oyun konsolu',
    group: 'Elektronik',
    section: 'Oyun',
    specificationLabel: 'Model ve depolama',
    specificationPlaceholder: 'Örn: PS5, 825 GB'
  },
  {
    value: 'printer',
    label: 'Yazıcı ve tarayıcı',
    group: 'Elektronik',
    section: 'Ofis',
    specificationLabel: 'Tür ve bağlantı',
    specificationPlaceholder: 'Örn: Lazer yazıcı, Wi-Fi'
  },
  {
    value: 'smart-home',
    label: 'Akıllı ev ürünleri',
    group: 'Elektronik',
    section: 'Akıllı ev',
    specificationLabel: 'Ürün türü ve bağlantı',
    specificationPlaceholder: 'Örn: Akıllı hoparlör, Wi-Fi'
  },
  {
    value: 'speaker',
    label: 'Hoparlör',
    group: 'Elektronik',
    section: 'Ses sistemleri',
    specificationLabel: 'Tür ve bağlantı',
    specificationPlaceholder: 'Örn: Bluetooth, taşınabilir'
  },
  {
    value: 'other-small-appliance',
    label: 'Diğer küçük ev aletleri',
    group: 'Küçük ev aletleri',
    section: 'Diğer',
    specificationLabel: 'Ürün özellikleri',
    specificationPlaceholder: 'Ürünün türünü ve özelliklerini yazın'
  }
];

const CATEGORY_BY_VALUE = new Map(
  PRODUCT_CATEGORIES.map((category) => [category.value, category])
);

const COMPUTER_BRANDS = ['Apple', 'Acer', 'ASUS', 'Dell', 'HP', 'Lenovo', 'MSI', 'Monster', 'Samsung', 'Huawei', 'Diğer'];
const APPLIANCE_BRANDS = ['Arçelik', 'Beko', 'Bosch', 'Dyson', 'Fakir', 'Karaca', 'Philips', 'Samsung', 'Tefal', 'Xiaomi', 'Diğer'];
const RAM_CAPACITIES = ['4 GB', '8 GB', '16 GB', '24 GB', '32 GB', '64 GB', '128 GB'];
const STORAGE_CAPACITIES = ['128 GB', '256 GB', '512 GB', '1 TB', '2 TB', '4 TB ve üzeri'];

const CATEGORY_SPECIFICATIONS: Record<string, CategorySpecificationField[]> = {
  phone: [
    { name: 'brand', label: 'Marka', type: 'text', placeholder: 'Örn: Apple, Samsung, Xiaomi' },
    { name: 'model', label: 'Model', type: 'text', placeholder: 'Ürün modelini yazın' },
    { name: 'storage', label: 'Depolama', type: 'select', options: ['64 GB', '128 GB', '256 GB', '512 GB', '1 TB'] }
  ],
  tablet: [
    { name: 'brand', label: 'Marka', type: 'text', placeholder: 'Örn: Apple, Samsung, Lenovo' },
    { name: 'model', label: 'Model', type: 'text', placeholder: 'Ürün modelini yazın' },
    { name: 'screen', label: 'Ekran boyutu', type: 'select', options: ['8 inç ve altı', '10 inç', '11–12 inç', '13 inç ve üzeri'] }
  ],
  camera: [
    { name: 'brand', label: 'Marka', type: 'text', placeholder: 'Örn: Canon, Nikon, Sony' },
    { name: 'cameraType', label: 'Kamera türü', type: 'select', options: ['Aynasız', 'DSLR', 'Kompakt', 'Video kamera'] },
    { name: 'lens', label: 'Lens', type: 'text', placeholder: 'Örn: 18–55 mm' }
  ],
  smartwatch: [
    { name: 'brand', label: 'Marka', type: 'text', placeholder: 'Örn: Apple, Samsung, Xiaomi' },
    { name: 'model', label: 'Model', type: 'text', placeholder: 'Ürün modelini yazın' },
    { name: 'connectivity', label: 'Bağlantı', type: 'select', options: ['Bluetooth', 'GPS', 'GPS + Hücresel'] }
  ],
  'game-console': [
    { name: 'brand', label: 'Marka', type: 'select', options: ['Sony', 'Microsoft', 'Nintendo', 'Diğer'] },
    { name: 'model', label: 'Model', type: 'text', placeholder: 'Örn: PlayStation 5, Xbox Series X' },
    { name: 'storage', label: 'Depolama', type: 'select', options: ['512 GB', '825 GB', '1 TB', 'Diğer'] }
  ],
  printer: [
    { name: 'brand', label: 'Marka', type: 'text', placeholder: 'Yazıcı markası' },
    { name: 'printerType', label: 'Yazıcı türü', type: 'select', options: ['Mürekkep püskürtmeli', 'Lazer', 'Çok fonksiyonlu', 'Fotoğraf yazıcısı'] },
    { name: 'connectivity', label: 'Bağlantı', type: 'select', options: ['USB', 'Wi-Fi', 'Ethernet', 'Wi-Fi + USB'] }
  ],
  'smart-home': [
    { name: 'brand', label: 'Marka', type: 'text', placeholder: 'Ürün markası' },
    { name: 'productType', label: 'Ürün türü', type: 'text', placeholder: 'Örn: Akıllı ampul, kamera, kilit' },
    { name: 'connectivity', label: 'Bağlantı', type: 'select', options: ['Wi-Fi', 'Bluetooth', 'Zigbee', 'Matter'] }
  ],
  speaker: [
    { name: 'brand', label: 'Marka', type: 'text', placeholder: 'Hoparlör markası' },
    { name: 'productType', label: 'Tür', type: 'select', options: ['Taşınabilir', 'Raf tipi', 'Ses çubuğu', 'Ev sinema sistemi'] },
    { name: 'connectivity', label: 'Bağlantı', type: 'select', options: ['Bluetooth', 'Wi-Fi', 'Aux', 'Bluetooth + Aux'] }
  ],
  laptop: [
    { name: 'brand', label: 'Marka', type: 'select', options: COMPUTER_BRANDS },
    { name: 'model', label: 'Model', type: 'text', placeholder: 'Örn: ThinkPad T14, MacBook Air M2' },
    { name: 'processor', label: 'İşlemci', type: 'text', placeholder: 'Örn: Intel Core i7-1360P, Ryzen 7 7840U' },
    { name: 'ram', label: 'RAM kapasitesi', type: 'select', options: RAM_CAPACITIES },
    { name: 'storage', label: 'Depolama kapasitesi', type: 'select', options: STORAGE_CAPACITIES },
    { name: 'graphics', label: 'Ekran kartı', type: 'text', placeholder: 'Örn: RTX 4050, Intel Iris Xe' },
    { name: 'screen', label: 'Ekran boyutu', type: 'select', options: ['13 inç', '14 inç', '15,6 inç', '16 inç', '17 inç ve üzeri'] }
  ],
  desktop: [
    { name: 'processor', label: 'İşlemci', type: 'text', placeholder: 'Örn: AMD Ryzen 5 7600' },
    { name: 'graphics', label: 'Ekran kartı', type: 'text', placeholder: 'Örn: GeForce RTX 4070' },
    { name: 'ram', label: 'RAM kapasitesi', type: 'select', options: RAM_CAPACITIES },
    { name: 'storage', label: 'Depolama kapasitesi', type: 'select', options: STORAGE_CAPACITIES }
  ],
  cpu: [
    { name: 'brand', label: 'Marka', type: 'select', options: ['AMD', 'Intel'] },
    { name: 'model', label: 'Model', type: 'text', placeholder: 'Örn: Ryzen 7 7800X3D' },
    { name: 'socket', label: 'Soket', type: 'select', options: ['AM4', 'AM5', 'LGA 1200', 'LGA 1700', 'Diğer'] }
  ],
  gpu: [
    { name: 'brand', label: 'Yonga üreticisi', type: 'select', options: ['NVIDIA', 'AMD', 'Intel'] },
    { name: 'model', label: 'Model', type: 'text', placeholder: 'Örn: GeForce RTX 4070 Super' },
    { name: 'memory', label: 'Bellek', type: 'select', options: ['4 GB', '6 GB', '8 GB', '12 GB', '16 GB', '24 GB'] }
  ],
  motherboard: [
    { name: 'brand', label: 'Marka', type: 'select', options: ['ASUS', 'MSI', 'Gigabyte', 'ASRock', 'Diğer'] },
    { name: 'socket', label: 'Soket', type: 'select', options: ['AM4', 'AM5', 'LGA 1200', 'LGA 1700', 'Diğer'] },
    { name: 'formFactor', label: 'Boyut', type: 'select', options: ['ATX', 'Micro-ATX', 'Mini-ITX', 'E-ATX'] }
  ],
  ram: [
    { name: 'generation', label: 'Bellek türü', type: 'select', options: ['DDR3', 'DDR4', 'DDR5'] },
    { name: 'capacity', label: 'Toplam kapasite', type: 'select', options: RAM_CAPACITIES },
    { name: 'speed', label: 'Hız', type: 'text', placeholder: 'Örn: 6000 MHz' }
  ],
  storage: [
    { name: 'storageType', label: 'Depolama türü', type: 'select', options: ['NVMe SSD', 'SATA SSD', 'HDD'] },
    { name: 'capacity', label: 'Kapasite', type: 'select', options: STORAGE_CAPACITIES },
    { name: 'brand', label: 'Marka', type: 'text', placeholder: 'Örn: Samsung, WD, Kingston' }
  ],
  monitor: [
    { name: 'brand', label: 'Marka', type: 'text', placeholder: 'Monitör markası' },
    { name: 'size', label: 'Ekran boyutu', type: 'select', options: ['22 inç ve altı', '24 inç', '27 inç', '32 inç', '34 inç ve üzeri'] },
    { name: 'resolution', label: 'Çözünürlük', type: 'select', options: ['Full HD', 'QHD / 2K', '4K UHD', 'Diğer'] },
    { name: 'refreshRate', label: 'Yenileme hızı', type: 'select', options: ['60 Hz', '75 Hz', '144 Hz', '165 Hz', '240 Hz ve üzeri'] }
  ],
  'air-fryer': [
    { name: 'brand', label: 'Marka', type: 'select', options: APPLIANCE_BRANDS },
    { name: 'capacity', label: 'Kapasite', type: 'select', options: ['2 L ve altı', '3–4 L', '5–6 L', '7 L ve üzeri'] },
    { name: 'model', label: 'Model', type: 'text', placeholder: 'Ürün modelini yazın' }
  ],
  'coffee-machine': [
    { name: 'brand', label: 'Marka', type: 'select', options: APPLIANCE_BRANDS },
    { name: 'machineType', label: 'Makine türü', type: 'select', options: ['Türk kahvesi', 'Filtre kahve', 'Espresso', 'Tam otomatik', 'Kapsüllü'] },
    { name: 'model', label: 'Model', type: 'text', placeholder: 'Ürün modelini yazın' }
  ],
  blender: [
    { name: 'brand', label: 'Marka', type: 'select', options: APPLIANCE_BRANDS },
    { name: 'productType', label: 'Ürün türü', type: 'select', options: ['El blenderı', 'Blender seti', 'Mutfak robotu', 'Smoothie blenderı'] },
    { name: 'power', label: 'Güç', type: 'text', placeholder: 'Örn: 1000 W' }
  ],
  kettle: [
    { name: 'brand', label: 'Marka', type: 'select', options: APPLIANCE_BRANDS },
    { name: 'capacity', label: 'Kapasite', type: 'select', options: ['1 L ve altı', '1,2–1,5 L', '1,7 L', '2 L ve üzeri'] },
    { name: 'material', label: 'Gövde malzemesi', type: 'select', options: ['Paslanmaz çelik', 'Cam', 'Plastik'] }
  ],
  toaster: [
    { name: 'brand', label: 'Marka', type: 'select', options: APPLIANCE_BRANDS },
    { name: 'plate', label: 'Plaka özelliği', type: 'select', options: ['Çıkarılabilir', 'Sabit'] },
    { name: 'power', label: 'Güç', type: 'text', placeholder: 'Örn: 2000 W' }
  ],
  vacuum: [
    { name: 'brand', label: 'Marka', type: 'select', options: APPLIANCE_BRANDS },
    { name: 'productType', label: 'Süpürge türü', type: 'select', options: ['Dikey', 'Robot', 'Toz torbalı', 'Toz torbasız', 'Şarjlı el süpürgesi'] },
    { name: 'model', label: 'Model', type: 'text', placeholder: 'Ürün modelini yazın' }
  ],
  iron: [
    { name: 'brand', label: 'Marka', type: 'select', options: APPLIANCE_BRANDS },
    { name: 'productType', label: 'Ütü türü', type: 'select', options: ['Buharlı ütü', 'Buhar kazanlı ütü', 'Dikey buharlı düzleştirici'] },
    { name: 'model', label: 'Model', type: 'text', placeholder: 'Ürün modelini yazın' }
  ],
  'hair-care': [
    { name: 'brand', label: 'Marka', type: 'select', options: APPLIANCE_BRANDS },
    { name: 'productType', label: 'Ürün türü', type: 'select', options: ['Saç kurutma makinesi', 'Saç düzleştirici', 'Saç maşası', 'Şekillendirici'] },
    { name: 'model', label: 'Model', type: 'text', placeholder: 'Ürün modelini yazın' }
  ],
  'other-small-appliance': [
    { name: 'brand', label: 'Marka', type: 'select', options: APPLIANCE_BRANDS },
    { name: 'model', label: 'Model / ürün adı', type: 'text', placeholder: 'Ürün modelini yazın' }
  ]
};

export function getCategorySpecifications(value: string): CategorySpecificationField[] {
  const category = CATEGORY_BY_VALUE.get(value);
  if (!category) return [];

  return CATEGORY_SPECIFICATIONS[value] ?? [
    {
      name: 'details',
      label: category.specificationLabel,
      type: 'text',
      placeholder: category.specificationPlaceholder
    }
  ];
}

export function getCategoryLabel(value: string): string {
  return CATEGORY_BY_VALUE.get(value)?.label
    ?? value.replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toLocaleUpperCase('tr-TR'));
}
