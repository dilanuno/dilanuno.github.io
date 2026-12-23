export interface RuleSection {
  icon: 'target' | 'layers' | 'sparkles' | 'clock' | 'ban' | 'key' | 'castle' | 'dobby' | 'voldemort' | 'repeat' | 'users';
  title: string;
  text: string;
}

export const RULE_SECTIONS: RuleSection[] = [
  {
    icon: 'target',
    title: 'Amaç',
    text: 'Elindeki tüm kartlardan ilk kurtulan oyuncu eli kazanır. Oda 2–4 oyuncuyla oynanır.',
  },
  {
    icon: 'layers',
    title: 'Hangi kart oynanabilir?',
    text: 'Masadaki üst kartla aynı renkte ya da aynı sayı/sembolde bir kart oynayabilirsin. Joker, +4, Anahtar ve Hogwarts her zaman oynanabilir; oynadığında yeni rengi seçersin.',
  },
  {
    icon: 'sparkles',
    title: 'Otomatik kart çekme',
    text: 'Sıra sana geldiğinde oynayabileceğin hiçbir kart yoksa desteden otomatik olarak yalnızca 1 kart çekersin; çekilen kart renge uygun olsa da olmasa da sıra bir sonraki oyuncuya geçer. Her oyuncunun turda tek hamlesi vardır: bir kart oynar ya da desteden 1 kart çekip pas geçer.',
  },
  {
    icon: 'clock',
    title: '15 saniye kuralı',
    text: 'Her oyuncunun hamlesi için 15 saniyelik bir süre barı vardır. Süre dolarsa sistem senin için otomatik hamle yapar: uygun bir kart oynar, yoksa kart çekip pas geçer.',
  },
  {
    icon: 'ban',
    title: 'Atla, Yön Değiştir, +2 ve +4',
    text: 'Atla sıradaki oyuncuyu atlar. Yön Değiştir sıra yönünü tersine çevirir. +2 ve +4 sıradaki oyuncuya ceza kartı verir ve onu atlar. İki kişilik oyunda bu kartlar sırayı tekrar sana verir.',
  },
  {
    icon: 'key',
    title: 'Anahtar Kartı (+4) & Sandık',
    text: 'Sol alttaki sandık yalnızca Anahtar Kartı ile açılır. Kartı oynayan oyuncu 4 ceza kartı verir, rengi seçer; sandıktan asa yükselir ve 10 saniye boyunca tüm rakiplerin ellerini görür. İkinci anahtar da asayı yeniden uyandırır.',
  },
  {
    icon: 'castle',
    title: 'Hogwarts Kartı',
    text: 'Bir rakip seç (2 kişilik oyunda otomatik) ve yeni rengi belirle. Senin elindeki tüm kartlarla rakibin elindeki tüm kartlar büyülü bir fırtınayla havada uçarak yer değiştirir. Sıra normal yönde devam eder. Bu kartı son kartın olarak oynarsan el değişimi yine yapılır; elin boşalmadığı için oyun hemen bitmez.',
  },
  {
    icon: 'dobby',
    title: 'Dobby Kartı',
    text: 'Her zaman oynanabilir ve aktif rengi değiştirmez. Kartı atan oyuncu bir renk seçer; kendi elindeki tüm renkli sayı ve aksiyon kartları o renge dönüşür. Joker, +4, Anahtar, Hogwarts ve Dobby gibi renksiz kartlar etkilenmez. Dobby parmak şıklatır, ışınlanır ve büyü efektiyle elindeki kartların rengini değiştirir. Aktif renkle aynı rengi seçmek kalan renkli kartları aktif renge uygun hale getirir.',
  },
  {
    icon: 'voldemort',
    title: 'Voldemort Kartı — Avada Kedavra',
    text: 'Destede yalnızca 1 adet bulunur ve el başlangıcında kimseye dağıtılmaz; sadece desteden kart çekilerek ele gelir. Her zaman oynanabilir ve renk seçimi gerektirmez. Oynandığı anda Avada Kedavra büyüsü yapılır: tüm rakiplerin ellerindeki kartlar tek tek toz olup uçar ve kartı atan oyuncu, elinde başka kartlar kalsa bile oyunu anında kazanır.',
  },
  {
    icon: 'repeat',
    title: 'Deste bittiğinde',
    text: 'Destede kart kalmazsa atılan kartlar (en üstteki kart hariç) karıştırılıp yeni deste olarak kullanılır.',
  },
  {
    icon: 'users',
    title: 'Oda & bağlantı',
    text: 'Oyun tarayıcılar arasında doğrudan bağlanır; oda oda sahibinin sekmesi açık kaldığı sürece yaşar. Bağlantın koparsa otomatik olarak yeniden bağlanmayı denersin. Her yeni elde sandık ve eller sıfırlanır, puanlar korunur.',
  },
];

export interface FeatureItem {
  badge: string;
  title: string;
  text: string;
  tone: 'rose' | 'gold' | 'violet' | 'green';
}

export const HOME_FEATURES: FeatureItem[] = [
  {
    badge: '♥ DİLAN ♥',
    title: 'Kalpli kapalı kartlar',
    text: 'Bütün kapalı kartların ve destenin sırtında ♥DİLAN♥ yazıyor.',
    tone: 'rose',
  },
  {
    badge: '🔑 +4',
    title: 'Anahtar Kartı & Sandık',
    text: 'Sol alttaki sandığı yalnızca Anahtar Kartı açar. İçinden çıkan asa 10 saniye boyunca rakiplerin elini gösterir.',
    tone: 'gold',
  },
  {
    badge: '🏰 ⇄',
    title: 'Hogwarts Değişimi',
    text: 'Hogwarts kartıyla tüm elin rakibinle havada uçarak yer değiştirir. Büyü fırtınasına hazır ol.',
    tone: 'violet',
  },
  {
    badge: '⏱ 15 sn',
    title: 'Otomatik hamle & tek kart çekme',
    text: 'Elinde oynanacak kart kalmadığında desteden otomatik 1 kart çekilir ve sıra diğer oyuncuya geçer. Süre dolarsa sistem senin yerine oynar.',
    tone: 'green',
  },
];
