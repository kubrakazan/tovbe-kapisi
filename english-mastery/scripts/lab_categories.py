"""Kalıp laboratuvarı kategorileri: eski kategori adları ve tek tek kalıplar 25+ laboratuvar kategorisine eşlenir."""
DUSUN = 'Düşünme ve zaman kazanma'; SORU = 'Soru sorma'; IZIN = 'İzin isteme'; RICA = 'Rica etme'
YARDIM = 'Yardım isteme'; FIKIR = 'Fikir belirtme'; DUYGU = 'Duyguları ifade etme'; RUTIN = 'Günlük rutinler'
GECMIS = 'Geçmiş olayları anlatma'; GELECEK = 'Gelecek planları'; HEDEF = 'İstekler ve hedefler'
ONERI = 'Öneride bulunma'; KATIL = 'Katılma ve katılmama'; SEBEP = 'Sebep ve sonuç bildirme'
KARSI = 'Karşılaştırma'; PROBLEM = 'Problem çözme'; TELEFON = 'Telefon görüşmeleri'; SEYAHAT = 'Seyahat'
ALIS = 'Alışveriş'; REST = 'Restoran'; OGRETMEN = 'Öğretmenlik'; AKADEMIK = 'Akademik İngilizce'
YZ = 'Yapay zekâ ve teknoloji'; IS = 'İş görüşmeleri'; KONF = 'Konferans ve sunumlar'
TANIS = 'Tanışma ve günlük sohbet'; SAGLIK = 'Sağlık'

BY_TOPIC = {
    'Soru': SORU, 'Akademik': AKADEMIK, 'Alışveriş': ALIS, 'Yön': SEYAHAT, 'Present Perfect': GECMIS, 'Gelecek': GELECEK,
    'Konuşma stratejisi': DUSUN, 'Edilgen': AKADEMIK, 'Rica': RICA, 'Zaman': RUTIN, 'Tartışma': KATIL, 'Tanışma': TANIS,
    'Sağlık': SAGLIK, 'Görüş': FIKIR, 'Öğretmenlik': OGRETMEN, 'Öneri': ONERI, 'Araştırma': AKADEMIK, 'Poster': KONF,
    'Yönerge': RICA, 'Bağlama': SEBEP, 'Duygu': DUYGU, 'Sorun': PROBLEM, 'Gelişim': HEDEF, 'Veri': AKADEMIK,
    'İstek ve plan': HEDEF, 'Tavsiye': ONERI, 'Karşılaştırma': KARSI, 'Ulaşım': SEYAHAT, 'Geçmiş zaman': GECMIS,
    'Sohbet': TANIS, 'Geçmiş': GECMIS, 'Teknoloji': YZ, 'Yapay zekâ': YZ, 'Akademik yazı': AKADEMIK,
    'Aile ve sahiplik': TANIS, 'Teklif': ONERI, 'Miktar': ALIS, 'Sınıf': OGRETMEN, 'Koşul': SEBEP, 'Otel': SEYAHAT,
    'Anlatı': GECMIS, 'Hedef': HEDEF, 'Destek': DUYGU, 'Özetleme': KONF, 'Ağ kurma': KONF, 'Beğeni': DUYGU,
    'Geniş zaman': RUTIN, 'Yer': SEYAHAT, 'Betimleme': TANIS, 'Tercih': FIKIR, 'Şimdiki zaman': RUTIN, 'Plan': GELECEK,
    'Seyahat': SEYAHAT, 'Restoran': REST, 'Gerekçe': SEBEP, 'Medya': FIKIR, 'Alışkanlık': RUTIN,
    'Geri bildirim': OGRETMEN, 'Bağlaç': SEBEP, 'Etik': YZ, 'Bulgular': AKADEMIK, 'Soru-cevap': KONF, 'Ev': RUTIN,
    'Yetenek': TANIS, 'Kibarlık': RICA, 'Gereklilik': HEDEF, 'Yakın geçmiş': GECMIS, 'Sıklık': RUTIN, 'Anı': GECMIS,
    'E-posta': AKADEMIK, 'Olasılık': GELECEK, 'Dilek': HEDEF, 'Öğrenme': HEDEF, 'Yansıtma': GECMIS,
    'Kültür': OGRETMEN, 'Vurgu': AKADEMIK, 'Güvenlik': YZ, 'Eleştiri': KATIL, 'Kural': RICA, 'Yorum': AKADEMIK,
    'Açıklama': DUSUN, 'Atıf': AKADEMIK, 'Yapı': KONF,
}
# tek tek kalıp düzeltmeleri (1'den başlayan kalıp numarası)
BY_ID = {
    10: YARDIM, 27: IZIN, 61: IZIN, 70: YARDIM, 76: IZIN, 80: YARDIM, 12: REST, 32: REST, 35: REST, 37: REST,
    55: SAGLIK, 116: REST, 118: REST, 161: PROBLEM, 211: IS,
}
# gün ayrılmamış yeni kalıplar kategorisini kendi taşır
ALL = [TANIS, DUSUN, SORU, IZIN, RICA, YARDIM, FIKIR, DUYGU, RUTIN, GECMIS, GELECEK, HEDEF, ONERI, KATIL, SEBEP, KARSI,
       PROBLEM, TELEFON, SEYAHAT, ALIS, REST, SAGLIK, OGRETMEN, AKADEMIK, YZ, IS, KONF]
