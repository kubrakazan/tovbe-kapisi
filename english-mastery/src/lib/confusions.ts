/** Karıştırılan kelimeler: anlam farkı, kalıp, örnekler ve karşılaştırmalı alıştırma (elle yazıldı). */
export interface Confusion {
  id: string; title: string
  words: { w: string; icon: string; tr: string; use: string; ex: [string, string][] }[]
  quiz: [sentence: string, answer: string][]
}
const w = (word: string, icon: string, tr: string, use: string, ...ex: string[]) => ({ w: word, icon, tr, use, ex: ex.map((e) => e.split('=') as [string, string]) })
const q = (...items: string[]) => items.map((x) => x.split('=') as [string, string])

export const CONFUSIONS: Confusion[] = [
  { id: 'teach-learn-study', title: 'Teach / Learn / Study', words: [
    w('teach', '🧑‍🏫', 'öğretmek (bilgiyi veren sensin)', 'teach + kişi + konu', 'I teach English.=İngilizce öğretirim.', 'She taught me a song.=Bana bir şarkı öğretti.', 'Can you teach me to cook?=Bana yemek yapmayı öğretir misin?'),
    w('learn', '💡', 'öğrenmek (bilgiyi kazanan sensin)', 'learn + konu / learn to + fiil / learn from', 'I am learning English.=İngilizce öğreniyorum.', 'He learned to swim.=Yüzmeyi öğrendi.', 'I learn from my students.=Öğrencilerimden öğreniyorum.'),
    w('study', '📚', 'ders çalışmak, incelemek (çaba)', 'study + konu / study for', 'I study every evening.=Her akşam çalışırım.', 'We study for the exam.=Sınava çalışıyoruz.', 'They study student behaviour.=Öğrenci davranışını inceliyorlar.')],
    quiz: q('My sister ___ maths at a primary school.=teach', 'I want to ___ how to drive.=learn', 'I need to ___ for my test tonight.=study', 'Can you ___ me this game?=teach', 'Children ___ languages quickly.=learn', 'She has to ___ three hours a day before exams.=study') },
  { id: 'do-make', title: 'Do / Make', words: [
    w('do', '✅', 'yapmak (iş, görev, etkinlik)', 'do homework / do the dishes / do a job', 'I do my homework.=Ödevimi yaparım.', 'She does the housework.=Ev işlerini yapar.', 'We did some exercise.=Biraz egzersiz yaptık.'),
    w('make', '🛠️', 'yapmak (üretmek, ortaya çıkarmak)', 'make a cake / a mistake / a decision / a plan', 'I made a cake.=Kek yaptım.', 'Don\'t make a noise.=Gürültü yapma.', 'We made a plan.=Plan yaptık.')],
    quiz: q('Please ___ your homework.=do', 'Everyone can ___ a mistake.=make', 'I have to ___ the dishes.=do', 'Let\'s ___ a decision today.=make', 'Can you ___ me a favour?=do', 'I want to ___ a phone call.=make') },
  { id: 'say-tell-speak-talk', title: 'Say / Tell / Speak / Talk', words: [
    w('say', '💬', 'söylemek (sözün kendisi)', 'say something (to someone)', 'She said hello.=Merhaba dedi.', 'What did you say?=Ne dedin?', 'He said to me, "Wait."=Bana "Bekle" dedi.'),
    w('tell', '📣', 'anlatmak, birine bildirmek', 'tell + kişi + şey', 'Tell me the truth.=Bana doğruyu söyle.', 'I told him the news.=Haberi ona söyledim.', 'Tell us a story.=Bize bir hikâye anlat.'),
    w('speak', '🗣', 'konuşmak (dil, resmî konuşma)', 'speak English / speak to / speak at', 'I speak a little English.=Biraz İngilizce konuşurum.', 'May I speak to the manager?=Müdürle görüşebilir miyim?', 'She spoke at the conference.=Konferansta konuştu.'),
    w('talk', '👥', 'sohbet etmek, konuşmak', 'talk to / talk with / talk about', 'We talked about school.=Okul hakkında konuştuk.', 'I want to talk to you.=Seninle konuşmak istiyorum.', 'They talk for hours.=Saatlerce konuşurlar.')],
    quiz: q('Can you ___ me your name?=tell', 'Do you ___ Spanish?=speak', 'Please ___ thank you.=say', 'We need to ___ about your plans.=talk', 'Don\'t ___ lies.=tell', 'What did the doctor ___?=say') },
  { id: 'listen-hear', title: 'Listen / Hear', words: [
    w('listen', '🎧', 'dinlemek (bilerek)', 'listen to + şey', 'I listen to podcasts.=Podcast dinlerim.', 'Listen to me.=Beni dinle.', 'We are listening carefully.=Dikkatle dinliyoruz.'),
    w('hear', '👂', 'duymak (kulağa gelmek)', 'hear + şey', 'I heard a noise.=Bir ses duydum.', 'Can you hear me?=Beni duyuyor musun?', 'I hear you got a new job.=Yeni bir işe girdiğini duydum.')],
    quiz: q('I ___ to the radio every morning.=listen', 'Did you ___ that sound?=hear', 'Please ___ to the instructions.=listen', 'Sorry, I can\'t ___ you well.=hear', 'She likes to ___ to music.=listen', 'I didn\'t ___ the phone ring.=hear') },
  { id: 'look-see-watch', title: 'Look / See / Watch', words: [
    w('look', '👀', 'bakmak (gözü çevirmek)', 'look at + şey', 'Look at this photo.=Bu fotoğrafa bak.', 'I looked out of the window.=Pencereden dışarı baktım.', 'Why are you looking at me?=Neden bana bakıyorsun?'),
    w('see', '👁', 'görmek; (biriyle) görüşmek', 'see + şey/kişi', 'I can see the sea.=Denizi görebiliyorum.', 'I saw her yesterday.=Onu dün gördüm.', 'I need to see a doctor.=Doktora görünmeliyim.'),
    w('watch', '📺', 'izlemek (hareketi takip)', 'watch TV / a match / the children', 'We watch films.=Film izleriz.', 'Watch the children.=Çocuklara göz kulak ol.', 'I watched the match.=Maçı izledim.')],
    quiz: q('___ at the board, please.=look', 'I ___ television after dinner.=watch', 'Can you ___ the screen from there?=see', 'They ___ a series every night.=watch', 'Don\'t ___ at your phone.=look', 'Did you ___ my keys?=see') },
  { id: 'know-understand', title: 'Know / Understand', words: [
    w('know', '🧠', 'bilmek, tanımak', 'know + bilgi/kişi', 'I know the answer.=Cevabı biliyorum.', 'Do you know her?=Onu tanıyor musun?', 'I don\'t know.=Bilmiyorum.'),
    w('understand', '🔍', 'anlamak (kavramak)', 'understand + şey/kişi', 'I don\'t understand this sentence.=Bu cümleyi anlamıyorum.', 'She understands me.=Beni anlıyor.', 'Now I understand why.=Şimdi nedenini anlıyorum.')],
    quiz: q('Do you ___ his phone number?=know', 'Speak slowly so I can ___ you.=understand', 'I ___ a good restaurant near here.=know', 'I read it twice but I don\'t ___ it.=understand', 'How long did you ___ him?=know', 'Teachers should ___ how children feel.=understand') },
  { id: 'go-come', title: 'Go / Come', words: [
    w('go', '➡️', 'gitmek (konuşandan uzağa)', 'go to + yer', 'I go to work by bus.=İşe otobüsle giderim.', 'Let\'s go.=Gidelim.', 'She went to London.=Londra\'ya gitti.'),
    w('come', '⬅️', 'gelmek (konuşana/dinleyene doğru)', 'come to + yer / come from', 'Come here.=Buraya gel.', 'Can I come to your office?=Ofisine gelebilir miyim?', 'I come from Turkey.=Türkiye\'den geliyorum.')],
    quiz: q('Please ___ in and sit down.=come', 'I usually ___ to bed at eleven.=go', 'Will you ___ to my party at my house?=come', 'We ___ on holiday every August.=go', 'Where do you ___ from?=come', 'I have to ___ now; bye!=go') },
  { id: 'bring-take', title: 'Bring / Take', words: [
    w('bring', '📥', 'getirmek (buraya)', 'bring + şey + (to me)', 'Bring your book tomorrow.=Yarın kitabını getir.', 'Can you bring me some water?=Bana su getirir misin?', 'She brought a cake.=Kek getirdi.'),
    w('take', '📤', 'götürmek, almak (buradan)', 'take + şey + to + yer', 'Take an umbrella.=Yanına şemsiye al.', 'I take my daughter to school.=Kızımı okula götürürüm.', 'Please take this to the office.=Lütfen bunu ofise götür.')],
    quiz: q('When you visit us, ___ your photos.=bring', 'Don\'t forget to ___ your passport when you leave.=take', 'Waiter, could you ___ us the menu?=bring', 'I will ___ these files home tonight.=take', 'Did you ___ me a present from your trip?=bring', 'Can you ___ me to the station?=take') },
  { id: 'in-on-at', title: 'In / On / At', words: [
    w('in', '📦', 'içinde; ay, yıl, şehir', 'in May / in 2027 / in Toronto', 'I live in Ankara.=Ankara\'da yaşıyorum.', 'The keys are in my bag.=Anahtarlar çantamda.', 'The conference is in April.=Konferans nisanda.'),
    w('on', '📅', 'üstünde; gün ve tarih', 'on Monday / on 5 May / on the table', 'See you on Friday.=Cuma günü görüşürüz.', 'The book is on the desk.=Kitap masanın üstünde.', 'I was born on 3 June.=3 Haziran\'da doğdum.'),
    w('at', '📍', 'noktada; saat', 'at 9 / at school / at the door', 'Class starts at nine.=Ders dokuzda başlar.', 'She is at work.=İşte.', 'Meet me at the station.=İstasyonda buluşalım.')],
    quiz: q('My birthday is ___ September.=in', 'We have a meeting ___ Tuesday.=on', 'The film starts ___ 8 o\'clock.=at', 'There is a picture ___ the wall.=on', 'He lives ___ Canada.=in', 'Someone is ___ the door.=at') },
  { id: 'to-for-with', title: 'To / For / With', words: [
    w('to', '🎯', 'yön, kişiye yöneltme, amaç fiili', 'talk to / go to / to + fiil', 'Give it to me.=Onu bana ver.', 'I go to school.=Okula giderim.', 'I study to improve.=Gelişmek için çalışıyorum.'),
    w('for', '🎁', 'için; süre', 'for + isim/-ing', 'This is for you.=Bu senin için.', 'I waited for an hour.=Bir saat bekledim.', 'Thank you for coming.=Geldiğin için teşekkürler.'),
    w('with', '🤝', 'ile, birlikte', 'with + kişi/araç', 'Come with me.=Benimle gel.', 'I write with a pen.=Kalemle yazarım.', 'I agree with you.=Sana katılıyorum.')],
    quiz: q('I want to talk ___ him.=to', 'I am waiting ___ the bus.=for', 'She lives ___ her parents.=with', 'Listen ___ this song.=to', 'I bought flowers ___ my mother.=for', 'Are you happy ___ the result?=with') },
  { id: 'a-an-the', title: 'A / An / The', words: [
    w('a', '1️⃣', 'herhangi bir (ünsüz sesle başlayan)', 'a + tekil sayılabilen isim', 'I have a dog.=Bir köpeğim var.', 'She is a teacher.=O öğretmen.', 'It is a university.=Bu bir üniversite.'),
    w('an', '🍎', 'herhangi bir (ünlü sesle başlayan)', 'an + ünlü ses', 'I ate an apple.=Bir elma yedim.', 'Wait an hour.=Bir saat bekle.', 'He is an engineer.=O mühendis.'),
    w('the', '👉', 'belirli olan, bilinen, tek olan', 'the + belirli isim', 'Close the door.=Kapıyı kapat.', 'The sun is hot.=Güneş sıcak.', 'I saw a cat. The cat was black.=Bir kedi gördüm. Kedi siyahtı.')],
    quiz: q('She is ___ honest person.=an', 'I bought ___ new computer.=a', 'Can you open ___ window next to you?=the', 'We waited for ___ hour.=an', '___ moon is bright tonight.=the', 'He works at ___ university.=a') },
]
