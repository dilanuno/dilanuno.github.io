export interface RuleSection {
  icon: 'target' | 'layers' | 'sparkles' | 'clock' | 'ban' | 'key' | 'castle' | 'repeat' | 'users';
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
    title: 'Otomatik renk çekme',
    text: 'Sıra sana geldiğinde aktif renkte kartın yoksa ve oynayabileceğin başka bir kart da yoksa (joker ya da aynı sayı/sembol), aktif renk eline gelene kadar desteden otomatik kart çekersin. Elinde joker veya eşleşen bir kart varsa onu oynayabilirsin.',
  },
  {
    icon: 'clock',
    title: '15 saniye kuralı',
    text: 'Her oyuncunun hamlesi için 15 saniyelik bir süre barı vardır. Süre dolarsa sistem senin için otomatik hamle yapar: uygun bir kart oynar, yoksa kart çekip pas geçer.',
  },
  {
    icon: 'ban',
    title: 'Atla, Yön Değiştir, +2 ve +4',
    text: 'Atla sıradaki oyuncuyu atlar. Yön Değiştir sıra yönünü tersine çevirir. +2 ve +4 sıradaki oyuncuya ceza kartı verir ve onu atlar. İki kişilik oyunda bu kartlar sırayı tekrar sana verir; bu ek tur otomatik renk çekmeyi yeniden tetiklemez, istersen elindeki başka bir kartı oynayabilir ya da desteden çekebilirsin.',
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
    title: 'Otomatik hamle & renk çekme',
    text: 'Aktif renk elinde yoksa ve oynayacak kartın kalmadıysa renk gelene kadar otomatik kart çekersin. Süre dolarsa sistem senin yerine oynar.',
    tone: 'green',
  },
];
