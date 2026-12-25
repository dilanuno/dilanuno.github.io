# ♥ Dilan'ın Büyülü UNO'su ♥

Sevgili Dilan için hazırlanmış, Harry Potter esintili romantik bir UNO oyunu. Arkadaşlarınla aynı bağlantıyı paylaşarak 2–4 kişi online oynayabilirsin; kurulum, hesap açma veya sunucu yönetimi yok.

**Canlı site:** https://dilanuno.github.io/
**GitHub deposu:** https://github.com/dilanuno/dilanuno.github.io

[![Testler](https://img.shields.io/badge/testler-58%20test%20%2B%203%20E2E-56d69a)](https://github.com/dilanuno/dilanuno.github.io/actions)
[![React](https://img.shields.io/badge/React-19-61dafb)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646cff)](https://vite.dev/)
[![WebRTC](https://img.shields.io/badge/online-PeerJS%20WebRTC-ff93b8)](https://peerjs.com/)

![Ana sayfa](docs/preview-home.jpg)

## ✨ Neler var?

- **♥DİLAN♥ kapalı kartlar** — deste, rakip elleri ve masadaki tüm kapalı kartların sırtında altın işlemeli `♥ DİLAN ♥` yazısı var.
- **🏰 Hogwarts haneleri** — Girişte emoji ya da renk seçimi yok; yerine dört hane var: **Gryffindor (Aslan)**, **Slytherin (Yılan)**, **Hufflepuff (Porsuk)** ve **Ravenclaw (Kartal)**. Her hane kendi çizilmiş arması, adı ve hayvanıyla listelenir; seçilen hane renklenip parlar, arması süzülür ve oyuncunun masa rengini belirler. Seçim lobide, oyun masasında ve kazanan ekranında aynı armayla görünür.
- **🎨 Hane süslemeli renkli kartlar** — Renkli UNO kartları ait oldukları hanenin tam heraldigiyle gelir: **kırmızı = Gryffindor**, **yeşil = Slytherin**, **sarı = Hufflepuff**, **mavi = Ravenclaw**. Her kartta o haneye özel kabartma desen (Gryffindor dokuma tartanı, Slytherin yılan pulları, Hufflepuff altıgen peteği, Ravenclaw yıldızlı kafes), köşe oymalı çift filigran çerçeve ve inci taşları, ayrıca sağ üst ile sol altta iki büyük **hane madalyonu** bulunur: parlayan ışık halkası, yavaşça dönen güneş ışınları, taç mücevheri, simetrik akant yaprağı kıvrımları, kurdele şerit ve dört parıldayan yıldızın ortasında hane kalkanı. Üzerinden belirli aralıklarla ince bir ışık süzmesi geçer; kartın üstüne gelince süsler parlar. Renk, sayı/sembol ve köşe işaretleri net okunur kalır; 54px'ten küçük minik kartlarda (gizli deste seçici, rakip yığınları) süsler tam görünür ama sürekli animasyonlar kapanır. Joker, +4 ve özel kartlar kendi tasarımlarını korur.
- **Romantik büyücülük dünyası** — tamamen SVG/CSS ile çizilmiş yıldızlı gökyüzü, ay, yüzen mumlar, göl, şato, pembe nebula ve kalp/petal parçacıkları. Harici görsel dosyası yoktur; site tek başına çalışır.
- **115 kartlık özel deste** — 4 renk klasik UNO kartları (0–9, Atla, Yön Değiştir, +2), 4 Joker, 4 +4, **2 Anahtar Kartı**, **2 Hogwarts Kartı**, **2 Dobby Kartı** ve destede yalnızca **1 adet Voldemort Kartı**.
- **🔑 Anahtar Kartı & Sandık** — Sol alttaki sandık yalnızca Anahtar Kartı ile açılır. Kartı oynayan oyuncu +4 cezası verir, rengi seçer; sandıktan asa yükselir, büyü patlaması yaşanır ve **10 saniye boyunca tüm rakiplerin kartlarını görür**. Gösterge çubuğu ve geri sayım eşlik eder; süre bitince kartlar yeniden gizlenir. İkinci anahtar asayı yeniden uyandırır ve sandığı ilk açanın adı korunur.
- **🏰 Hogwarts Kartı** — Rakibini (2 kişilikte otomatik) ve yeni rengi seçersin. Senin elindeki tüm kartlarla rakibin elindeki tüm kartlar **havada uçarak** yer değiştirir: büyü çemberi, dönen işaretler, ışık hüzmeleri, kart uçuşları ve merkezî patlama. Sıra normal yönde devam eder.
- **🧦 Dobby Kartı** — Üzerinde özel çizilmiş Dobby illüstrasyonu bulunan bu kart her zaman oynanabilir ve **aktif rengi değiştirmez**. Kartı atan oyuncu bir renk seçer; **kendi elindeki** tüm renkli sayı ve aksiyon kartları seçilen renge dönüşür (joker, +4, Anahtar, Hogwarts ve Dobby gibi renksiz kartlar etkilenmez). Aktif renkle aynı rengi seçmek kalan renkli kartları aktif renge uygun hale getirir. Efekt sırasında Dobby parmak şıklatır, “ŞAK!” yazısı ve şıklatma halkaları patlar, ışınlanma dumanı ve yıldız/spor çorapları eşliğinde gözden kaybolur; renklenen kartlar oyuncunun kendi eline doğru uçup patlama yaratır.
- **☠️ Voldemort Kartı — Avada Kedavra** — Üzerinde özel çizilmiş Voldemort illüstrasyonu olan bu kart destede **yalnızca 1 tanedir** ve **el başlangıcında asla kimseye dağıtılmaz**; sadece desteden kart çekilerek ele gelir (bu yüzden oldukça şans işidir). Her zaman oynanabilir, renk seçimi gerektirmez. Oynandığı anda Voldemort asasını kaldırır, yeşil Avada Kedavra şimşekleri ve büyü çemberi belirir; rakiplerin tüm kartları **tek tek** yeşil ışıkla vurulup toz zerreciklerine ve yıldızlara dönüşerek uçar. Kartı atan oyuncu, elinde başka kartlar kalsa bile **oyunu anında kazanır**.
- **Kart uçuş animasyonları** — Oynanan her normal kart kaynağından ortadaki ıskarta yığınına kavis çizerek uçar; desteden çekilen her kart (manuel veya otomatik) destenin üzerinden oyuncuya doğru uçar. Böylece hangi kartın nereden geldiği ve kime gittiği kolayca takip edilir.
- **Otomatik tek kart çekme** — Sıra sana geldiğinde oynayabileceğin hiçbir kart yoksa desteden otomatik olarak yalnızca **1 kart** çekersin; çekilen kart renge uygun olsa da olmasa da sıra bir sonraki oyuncuya geçer. Her oyuncunun turda tek hamlesi vardır: bir kart oynar ya da desteden 1 kart çekip pas geçer.
- **15 saniyelik hamle barı** — Her oyuncunun hamlesi için 15 saniyelik renkli bir süre barı vardır. Süre dolarsa sistem otomatik hamle yapar: uygun bir kart oynar (öncelikle Atla/Yön, sonra eşleşen sayı, sonra ceza kartları), yoksa kart çekip pas geçer.
- **2–4 kişilik online oda** — Oda kodu veya davet bağlantısıyla anında katılım. Puanlar yeni ellere taşınır, oda sahibi "Yeni El Başlat" ile rövanş başlatır.
- **Kopmayan bağlantı** — Misafir oyuncu sayfayı yenilerse otomatik olarak aynı koltuğa ve aynı ele geri döner. Oda sahibi sekmesini kapatmadan önce tarayıcı uyarır.
- **Ses, mobil uyum ve erişilebilirlik** — Web Audio ile sentezlenen kart/büyü sesleri (kapatılabilir), 360px'e kadar mobil düzen, klavye odakları, `aria` etiketleri ve `prefers-reduced-motion` desteği.
- **✨ Gizli dokunuş** — Yalnızca adı tam **Mancho** olan oyuncunun kendi ekranında beliren küçük bir ✦ düğmesiyle açılan gizli kontroller vardır: destedeki istediği kartı seçip çekme, sırasındayken süreyi dondurma ve zamanı ×1/×2/×3 hızlandırma. Ayrıca **Kart Değiştir** sekmesiyle elindeki herhangi bir kartı destedeki istediği kartla **anında yer değiştirebilir**: bunun için sıra beklemez, sıra harcamaz; el ve deste sayıları, ıskarta, sıra, süre, oyun günlüğü ve son hamle hiç değişmez. Gizli paneldeki kart listesi asla karışık gelmez: **Desteden Çek** ve **Kart Değiştir** sekmelerinde deste; sayılar 0→9 sırasıyla (aynı sayılar ve renkler yan yana), ardından tüm Atla kartları, tüm Yön Değiştir kartları, tüm +2'ler, tüm Jokerler ve özel kartlar (Anahtar, Hogwarts, Dobby, Voldemort) yan yana gelecek şekilde sıralanır ve **Sayılar / Aksiyonlar / Jokerler / Özel Kartlar** başlıklarıyla sayılarıyla birlikte gruplanır. Kart Değiştir'de elindeki kartlar da aynı düzende sıralanır. Bu kontroller yalnızca Mancho'nun tarayıcısına gönderilir; rakiplerin ekranında, oyun günlüğünde, bildirimlerde ve süre barında hiçbir iz ya da anormallik görünmez. (Oda sahibi ya da misafir olması fark etmez.) Tek istisna: bir rakip Anahtar Kartı ile Mancho'nun elini gerçekten görüyorsa, kartların değiştiği fark edilmesin diye takas o 10 saniyelik süre boyunca bekletilir ve bunu yalnızca Mancho'nun paneli söyler.

| Anahtar Kartı & Sandık | Hogwarts Değişimi |
| --- | --- |
| ![Anahtar kartı overlays](docs/preview-key.jpg) | ![Hogwarts değişimi](docs/preview-hogwarts.jpg) |

| Oyun masası | Kazanan ekranı |
| --- | --- |
| ![Oyun masası](docs/preview-game.jpg) | ![Kazanan ekranı](docs/preview-win.jpg) |

| 🧦 Dobby Kartı | Kart uçuş animasyonları |
| --- | --- |
| ![Dobby kartı](docs/preview-dobby.jpg) | ![Kart uçuşları](docs/preview-flights.jpg) |

| ☠️ Voldemort — Avada Kedavra | |
| --- | --- |
| ![Avada Kedavra](docs/preview-avada.jpg) | Voldemort kartı destede tek olarak bulunur; oynandığında rakip kartları tek tek toz olup uçar ve oyunu anında kazandırır. |

## 🎮 Nasıl oynanır?

1. Siteyi aç, adını yaz ve Hogwarts haneni seç (Gryffindor, Slytherin, Hufflepuff ya da Ravenclaw).
2. **Yeni Oda Kur**'a bas. Lobide çıkan davet bağlantısını veya 6 haneli oda kodunu arkadaşlarına gönder.
3. Arkadaşların bağlantıya tıklayıp adlarını yazsın. En az 2, en fazla 4 oyuncu.
4. Oda sahibi **Oyunu Başlat**'a bassın. Sıra saat yönünde ilerler; ilk el oda sahibinde başlar, sonraki ellerde başlangıç sırası döner.

### Kartlar

| Kart | Etkisi |
| --- | --- |
| Sayı kartları (0–9) | Aynı renk ya da üstteki sayıyla aynı sayı oynanabilir. |
| Atla | Sıradaki oyuncuyu atlar. İki kişilik oyunda sıra tekrar sana gelir. |
| Yön Değiştir | Sıra yönünü çevirir. İki kişilik oyunda sıra tekrar sana gelir. |
| +2 | Sıradaki oyuncuya 2 kart verir ve onu atlar. |
| Joker | Her zaman oynanır; yeni aktif rengi seçersin. |
| +4 Joker | Her zaman oynanır; renk seçersin, sıradaki oyuncu 4 kart çeker ve atlanır. |
| 🔑 Anahtar Kartı | +4 gibi çalışır; ayrıca sandığı açar ve 10 saniye rakip ellerini gösterir. |
| 🏰 Hogwarts Kartı | Her zaman oynanır; seçtiğin rakiple tüm eller yer değiştirir, sonra sıra normal yönde ilerler. |
| 🧦 Dobby Kartı | Her zaman oynanır, aktif rengi değiştirmez. Seçtiğin renge göre kendi elindeki tüm renkli kartlar o renge dönüşür; sıra normal yönde ilerler. |
| ☠️ Voldemort Kartı | Destede yalnızca 1 tane, el başlangıcında dağıtılmaz. Her zaman oynanır; Avada Kedavra ile rakiplerin tüm kartlarını toz eder ve oyunu anında kazandırır. |

### Ev kuralları (bu oyuna özel)

- **Otomatik tek kart çekme:** Sıra sana geldiğinde oynayabileceğin hiçbir kart yoksa desteden otomatik olarak yalnızca **1 kart** çekilir. Çekilen kart aktif renge uygun gelse bile otomatik oynanmaz; sıra hemen bir sonraki oyuncuya geçer. Elinde oynanabilecek bir kart (aktif renk, aynı sayı/sembol veya joker) varsa kart çekilmez ve sıra sende kalır.
- **Tek hamle hakkı:** Her oyuncu turunda ya bir kart oynar ya da "Kart Çek & Pas" ile desteden 1 kart çekip sırayı devreder. Otomatik çekme de yalnızca 1 kart çeker ve turu bitirir; renk gelene kadar peş peşe kart çekilmez.
- **İki kişilik ek turlar:** Atla, Yön Değiştir, +2, +4 ve Anahtar iki kişilik oyunda sırayı tekrar sana verir. Bu ek turda oynayabileceğin kart yoksa otomatik olarak 1 kart çekip sırayı rakibe devredersin.
- **Hogwarts'ı son kart olarak oynamak:** El değişimi yine yapılır. Rakibin eli sana geçtiği için elin boşalmaz ve oyun hemen bitmez; bu yüzden Hogwarts'ı son kartın yapmamaya çalış.
- **Dobby Kartı:** Aktif renk olduğu gibi kalır. Dobby'yi atan oyuncu bir renk seçer ve **kendi elindeki** tüm renkli (sayı ve aksiyon) kartlar o renge boyanır; rakiplerin elleri değişmez. Renksiz özel kartlar etkilenmez. Aktif renkle aynı rengi seçmek kalan renkli kartları aktif renge uygun hale getirir; farklı bir renk seçmek ise onları aktif renk değişene kadar oynanamaz yapabilir. Dobby'yi son kartın olarak oynarsan elin boşaldığı için normal şekilde kazanırsın.
- **Voldemort Kartı:** Destede yalnızca 1 adet bulunur; başlangıç elleri ve ilk tur otomatik çekimleri tamamlandıktan sonra desteye rastgele bir noktaya karıştırılır. Yani el başlangıcında kimsede olmaz, sadece desteden çekilerek ele gelir. Çekildiği tur otomatik oynanmaz (tek kart çekme kuralı); oyuncu bir sonraki turunda (veya süre dolarsa otomatik hamlede) oynadığında tüm rakiplerin kartları toz olur ve oyunu anında kazanır. Elinde başka kartlar kalması önemli değildir.
- **Deste biterse:** En üstteki kart hariç atılan kartlar karıştırılıp yeni deste olur.
- **Oyunun sahibi:** Oda, oda sahibinin sekmesi açık olduğu sürece yaşar. Oda sahibi çıkarsa oda kapanır; diğer oyuncular ana sayfaya döner.

## 🧠 Mimari

Bu proje bilinçli olarak **tamamen statik** tutuldu; böylece GitHub Pages üzerinden ek bir sunucu ücreti olmadan yayınlanabilir. Çok oyunculu bağlantı tarayıcılar arasında doğrudan WebRTC ile kurulur.

```
                PeerJS bulut sinyalleşmesi (yalnızca tanışma için)
                                   │
                         ┌─────────┴─────────┐
                         ▼                   ▼
  Oda sahibinin tarayıcısı ◄── WebRTC ──► Misafir 1
  (oyunun tek yetkili kaynağı)  DataChannel  Misafir 2
                         ▲                   Misafir 3
                         └───────────────────────┘
```

- **Host-authoritative motor:** `src/game/engine.ts` saf TypeScript ile yazılmış, zamandan bağımsız (test edilebilir) oyun motorudur. Deste, eller, sıra, süre, sandık, asa ve büyüler yalnızca oda sahibinin tarayıcısında tutulur.
- **Kişiselleştirilmiş durum:** `getPublicState(room, viewerId, now)` her oyuncuya yalnızca görmesi gerekeni gönderir. Rakip elleri normalde yalnızca kart sayısı olarak görünür; Anahtar Kartı'nı oynayan oyuncuya 10 saniye boyunca tam el gönderilir. Token'lar hiçbir zaman yayınlanmaz. Gizli Mancho kontrolleri (`godMode`, `godDeck`, `godTime`) yalnızca Mancho'nun kendi durum kopyasına eklenir; sunucu tarafında süre dondurma/hızlandırma `HostRoomSession` içinde tutulur, rakiplere giden süre bitişi normal görünen bir sayaçla maskelenir ve Mancho'nun çektiği kart normal "1 kart çekti ve pas geçti" günlüğüyle ilerler. El↔deste takası (`swapHandCard`) günlük, sıra, süre, ıskarta ve son hamleye hiç dokunmaz; rakiplere giden durumun görünen her alanı takas öncesiyle birebir aynıdır (aynı el sayısı, aynı deste sayısı, aynı kart sayacı).
- **Bağlantı katmanı:** `src/net/session.ts` PeerJS üzerinden host ve misafir oturumlarını yönetir: oda oluşturma, katılma, aksiyon gönderme, bağlantı kopunca yeniden bağlanma ve oda kapanışı.
- **Arayüz:** React 19 + TypeScript. Kartlar `container-type: size` ve `cqw` birimleriyle 34px'ten 104px'e kadar aynı bileşenden ölçeklenir. Animasyonların tamamı CSS ve Web Animations API ile yapılır.
- **Sunucu yok:** Oyun durumu veritabanında saklanmaz. Oda kapanınca oda kaybolur; bu bilinçli bir tercihtir.

### Klasör yapısı

```
src/
  game/
    types.ts         # Kart, oyuncu, oda, animasyon tipleri
    constants.ts     # Renkler, haneler, süreler, oda kodu/token üretimi, gizli isim tetikleyicisi
    deck.ts          # 115 kartlık deste, etiketler, sıralama
    engine.ts        # Tüm oyun kuralları, otomatik hamle politikası, seçili kart çekme ve el↔deste takası
    engine.test.ts   # 58 birim + simülasyon testi
  net/session.ts     # PeerJS host/misafir oturumları, protokol, yeniden bağlanma, gizli süre kontrolleri
  components/
    Art.tsx          # Gökyüzü, şato, sandık, asa, anahtar, Hogwarts, Dobby; 4 hane arması, madalyonu, çerçevesi ve deseni
    UnoCard.tsx      # Hane süslemeli kart yüzleri, ♥DİLAN♥ sırt ve özel kartlar
    HomeScreen.tsx   # Ana sayfa + hane seçici + oda kurma/katılma
    LobbyScreen.tsx  # Davet linki, oda kodu, oyuncu koltukları
    GameScreen.tsx   # Masa, el, rakipler, süre barı, kart uçuşları, kart seçim modali, gizli Mancho kontrolleri
    Overlays.tsx     # Anahtar, Hogwarts, Dobby büyüleri ve kazanan ekranı
    Common.tsx       # Modal, kurallar, toast, onay penceresi
  styles/            # base / cards / screens / effects
  App.tsx            # Oturum yaşam döngüsü, davet linki, bildirimler
  sound.ts           # Web Audio ses efektleri
scripts/
  e2e-smoke.mjs      # 2 kişilik uçtan uca tarayıcı testi (76 kontrol)
  e2e-multi.mjs      # 4 kişilik + Dobby + yeniden bağlanma testi (34 kontrol)
  e2e-godmode.mjs    # Gizli Mancho kontrolleri: host ve misafir varyantı, sıralı/gruplu kart seçici, seçili çekme, dondurma, hızlandırma, el↔deste takası, rakip sızıntı kontrolü (66 kontrol)
```

## 🚀 Yerelde çalıştırma

Gereksinimler: **Node.js 22+** ve güncel bir tarayıcı (Chrome, Edge, Firefox, Safari).

```bash
npm install
npm run dev
```

Ardından http://localhost:5173 adresini aç. İki farklı sekme veya farklı tarayıcılar açarak hemen çok oyunculu deneyebilirsin.

```bash
npm run typecheck   # TypeScript denetimi
npm test            # 58 test: birim, kural ve tam oyun simülasyonu
npm run build       # dist/ üretir (tsc + vite build)
npm run preview     # üretilen statik siteyi önizler
```

### Uçtan uca tarayıcı testleri (isteğe bağlı)

Bu testler gerçek Chrome'u başlatır, PeerJS bulut sinyalleşmesini kullanır ve iki/ dört oyuncuyla gerçek odalar kurar.

```bash
# 1. terminal
npm run dev

# 2. terminal (Chrome varsayılan konumda değilse CHROME_PATH ayarla)
npm run test:e2e           # 2 kişilik: hane seçimi, detaylı hane süslemeli kartlar, anahtar, Hogwarts, Dobby, Voldemort/Avada Kedavra, kart uçuşları, tek kart çekme, süre aşımı, kazanma, mobil
npm run test:e2e:multi     # 4 kişilik: Hogwarts hedef seçimi, Dobby, misafir hamlesi, sayfa yenileme, ayrılma
npm run test:e2e:godmode   # Gizli Mancho kontrolleri: host/misafir varyantı, sıralı/gruplu kart seçici, seçili kart çekme, el↔deste takası (sıra beklemeden), dondurma, hızlandırma, rakip ekranı sızıntı kontrolü
```

Windows dışında Chrome yolu farklıysa: `CHROME_PATH=/usr/bin/google-chrome npm run test:e2e`.

## ☁️ GitHub Pages'e yayınlama

Depoda `.github/workflows/deploy.yml` hazır gelir:

1. Değişiklikleri `main` dalına gönder.
2. GitHub deposunda **Settings → Pages → Build and deployment → Source** olarak **GitHub Actions** seç.
3. Workflow testleri ve derlemeyi çalıştırır, ardından siteyi yayınlar. Depo `dilanuno.github.io` adıyla yayınlandığı için site doğrudan **https://dilanuno.github.io/** adresindedir. Başka bir hesap/kullanıcı sitesi için adres `https://<kullanıcı>.github.io/` olur.

Site statik olduğu için Netlify, Vercel veya Cloudflare Pages'te de aynı şekilde yayınlanabilir:

- Build komutu: `npm run build`
- Yayın dizini: `dist`

### Notlar ve sınırlar

- **Yerel klasör silinse bile site yayında kalır.** Projenin tamamı (tüm kaynak, testler, workflow ve bu README) GitHub deposunda tutulur; GitHub Pages son sürümü kendi sunucusundan yayınlar. Bilgisayardaki klasörü silmek canlı siteyi etkilemez. Kaynağı geri almak için `git clone https://github.com/dilanuno/dilanuno.github.io.git` yeterlidir; `npm ci && npm run build` ile her şey yeniden üretilebilir.
- **Oda sahibi sekmeyi kapatırsa oda kapanır.** Tarayıcı, yanlışlıkla kapatmamak için uyarı gösterir. Misafirler sayfayı yenilerse otomatik geri döner; oda sahibi yenilerse oda kapanır.
- **PeerJS genel bulut aracısı** (`0.peerjs.com`) yalnızca oyuncuların birbirini bulması için kullanılır. Oyun trafiği doğrudan WebRTC veri kanalından akar. Çok kısıtlı kurumsal ağlarda TURN sunucusu gerekebilir; ev/mobil ağlarda STUN yeterlidir.
- **Ses efektleri** tarayıcının otomatik oynatma kısıtlaması nedeniyle ilk tıklamadan sonra çalışır.
- Kart, masa ve sandık çizimleri özgün SVG/CSS çizimleridir; üçüncü taraf telifli görsel kullanılmamıştır. Harry Potter ve UNO yalnızca hayran işi bir esin kaynağıdır.
- Google Fonts bağlantısı çevrimdışıysa siteler yine de sistem yazı tipleriyle çalışır.

## 💌 Küçük bir not

Bu proje Dilan için, biraz büyüyle hazırlandı. Umarım her el sonunda `♥ DİLAN ♥` yazan kartlarınla dolu bir gece geçirirsin.

MIT lisansı — dilediğin gibi oyna, değiştir ve paylaş.
