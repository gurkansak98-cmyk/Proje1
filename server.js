const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 5500; // Portu 5500 olarak sabitledik
const DATA_FILE = path.join(__dirname, 'linkler.json');

// İlk başta JSON dosyası yoksa boş bir obje oluştur
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({}));
}

// Rastgele 5 karakterli benzersiz kod üreten fonksiyon
function kodUret(mevcutLinkler) {
    const karakterler = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let kod;
    do {
        kod = '';
        for (let i = 0; i < 5; i++) {
            kod += karakterler.charAt(Math.floor(Math.random() * karakterler.length));
        }
    } while (mevcutLinkler[kod]); // Eğer bu kod daha önce üretildiyse tekrar üret
    return kod;
}

const server = http.createServer((req, res) => {
    let veritabanı = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));

    // 1. Arayüzü Gösterme (HTML sayfasını yükle)
    if (req.url === '/' && req.method === 'GET') {
        fs.readFile(path.join(__dirname, 'index.html'), (err, data) => {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(data);
        });
    }
    
    // 2. Link Kısaltma İsteyi (POST)
    else if (req.url === '/kisalt' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk.toString());
        req.on('end', () => {
            const { uzunUrl } = JSON.parse(body);
            
            if (!uzunUrl) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                return res.end(JSON.stringify({ hata: 'Geçersiz URL' }));
            }

            // --- YENİ DÜZELTME KONTROLÜ ---
            // Gelen linkin başında http:// veya https:// yoksa otomatik ekliyoruz
            let guvenliUrl = uzunUrl;
            if (!uzunUrl.startsWith('http://') && !uzunUrl.startsWith('https://')) {
                guvenliUrl = 'https://' + uzunUrl;
            }
            // ------------------------------

            const yeniKod = kodUret(veritabanı);
            
            // Artık veritabanına doğrudan gelen 'uzunUrl' yerine kontrol ettiğimiz 'guvenliUrl' kaydoluyor
            veritabanı[yeniKod] = {
                uzunUrl: guvenliUrl,
                tiklama: 0
            };
            fs.writeFileSync(DATA_FILE, JSON.stringify(veritabanı, null, 2));

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ kisaKod: yeniKod }));
        });
    }

    // 3. Analiz Verilerini Çekme (GET)
    else if (req.url === '/analiz' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(veritabanı));
    }

    // 4. Yönlendirme ve Sayaç Mantığı
    else {
        const kod = req.url.substring(1);
        
        if (veritabanı[kod]) {
            veritabanı[kod].tiklama += 1;
            fs.writeFileSync(DATA_FILE, JSON.stringify(veritabanı, null, 2));

            res.writeHead(302, { 'Location': veritabanı[kod].uzunUrl });
            res.end();
        } else {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Kısaltılmış link bulunamadı!');
        }
    }
});

server.listen(PORT, () => {
    console.log(`Sistem hazır: http://localhost:${PORT}`);
});