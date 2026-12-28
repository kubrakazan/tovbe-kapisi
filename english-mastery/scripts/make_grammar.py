import json
T=[]
def t(id,title,tr,day,rule,forms,a,b,note,ex,quiz,speak,timeline=None,visual=None):
    T.append(dict(id=id,title=title,titleTr=tr,day=day,rule=rule,
      forms=[dict(label=l,parts=[p.split(':') for p in s.split(' | ')]) for l,s in forms],
      compare=dict(a=dict(zip(('title','en','tr'),a)),b=dict(zip(('title','en','tr'),b)),note=note),
      examples=[x.split('=') for x in ex],quiz=[dict(q=q[0],opts=q[1:4],why=q[4]) for q in (s.split('|') for s in quiz)],
      speak=speak,timeline=timeline,visual=visual))
# rol: S özne, V fiil, C yapı, X tamamlayıcı, T zaman
def tl(*m): return [dict(label=l,at=a,kind=k) for l,a,k in m]
t('to-be','To be (am / is / are)','Olmak fiili',1,'Kim/ne/nerede/nasıl olduğunu söyler. I → am, he/she/it → is, you/we/they → are.',
 [('Olumlu','I:S | am:V | a teacher:X'),('Olumsuz','She:S | is not:V | tired:X'),('Soru','Are:V | you:S | ready:X')],
 ('I am','I am at school.','Okuldayım.'),('He is','He is at school.','O okulda.'),'Özne değişince fiil değişir; Türkçedeki ek yerine ayrı bir kelime kullanılır.',
 ['My students are curious.=Öğrencilerim meraklı.','The poster is ready.=Poster hazır.','We are in Ankara.=Ankara\'dayız.','Is this seat free?=Bu koltuk boş mu?'],
 ['She ___ a nurse.|is|are|am|She → is','We ___ not late.|are|is|am|We → are','___ you from Turkey?|Are|Is|Am|You → are'],
 ['Say three sentences about yourself with "I am".','Describe a friend with "He is" or "She is".'],visual=[['I','am'],['he · she · it','is'],['you · we · they','are']])
t('present-simple','Simple Present','Geniş zaman',5,'Alışkanlık, düzen ve genel gerçekler. he/she/it ile fiile -s gelir; soru ve olumsuzda do/does kullanılır.',
 [('Olumlu','She:S | teaches:V | science:X'),('Olumsuz','I:S | do not drink:V | coffee:X'),('Soru','Does:C | he:S | live:V | here?:X')],
 ('I / you / we / they','They work at night.','Gece çalışırlar.'),('he / she / it','He works at night.','Gece çalışır.'),'Üçüncü tekil kişide -s unutulmaz; does kullanılınca -s düşer: Does he work?',
 ['I get up at seven.=Yedide kalkarım.','Water boils at 100 degrees.=Su 100 derecede kaynar.','My mother cooks on Sundays.=Annem pazarları yemek yapar.','Do you like tea?=Çay sever misin?'],
 ['He ___ to school by bus.|goes|go|going|he → goes','___ she speak English?|Does|Do|Is|she → does','We ___ not watch TV.|do|does|are|we → do not'],
 ['Describe your daily routine.','Ask three questions about a friend\'s habits.'],timeline=tl(('dün',-2,'repeat'),('bugün',0,'repeat'),('yarın',2,'repeat')))
t('present-continuous','Present Continuous','Şimdiki zaman',9,'Şu anda ya da bu günlerde süren eylemler: am/is/are + fiil-ing.',
 [('Olumlu','I:S | am studying:V | now:T'),('Olumsuz','He:S | is not sleeping:V'),('Soru','Are:C | they:S | waiting?:V')],
 ('Geniş zaman','I drink tea every day.','Her gün çay içerim.'),('Şimdiki zaman','I am drinking tea now.','Şu an çay içiyorum.'),'know, like, want, understand gibi durum fiilleri genellikle -ing almaz.',
 ['She is preparing her poster this week.=Bu hafta posterini hazırlıyor.','It is raining.=Yağmur yağıyor.','What are you doing?=Ne yapıyorsun?','We are learning new words.=Yeni kelimeler öğreniyoruz.'],
 ['Look! The bus ___.|is coming|comes|come|Şu anda oluyor','I ___ what you mean.|know|am knowing|knowing|know durum fiilidir','They ___ for the exam this week.|are studying|studies|study|bu hafta süren eylem'],
 ['Say what you are doing right now.','Describe what people around you are doing.'],timeline=tl(('şimdi',0,'span')))
t('past-simple','Simple Past','Geçmiş zaman',14,'Bitmiş, zamanı belli olaylar. Düzenli fiiller -ed alır; düzensizlerin ayrı biçimi vardır; soru/olumsuz did + yalın fiil.',
 [('Olumlu','We:S | visited:V | Izmir:X | last year:T'),('Olumsuz','I:S | did not see:V | him:X'),('Soru','Did:C | you:S | call?:V')],
 ('Düzenli','I walked home.','Eve yürüdüm.'),('Düzensiz','I went home.','Eve gittim.'),'did varken fiil yalın kalır: Did you go? (went değil).',
 ['She sent the email yesterday.=E-postayı dün gönderdi.','They were very happy.=Çok mutluydular.','I didn\'t understand the question.=Soruyu anlamadım.','When did you arrive?=Ne zaman vardın?'],
 ['I ___ a film last night.|watched|watch|have watch|last night → geçmiş','Did you ___ the museum?|see|saw|seen|did + yalın','She ___ to Canada in 2024.|went|goed|has go|go → went'],
 ['Tell me about your last weekend.','Describe your first day as a teacher.'],timeline=tl(('geçen yıl',-2,'point'),('dün',-1,'point'),('şimdi',0,'now')))
t('future','Future Forms','Gelecek biçimleri',15,'going to: önceden kararlaştırılmış plan. will: anlık karar, söz, tahmin. Present continuous: ayarlanmış randevu.',
 [('Plan','I:S | am going to:C | study:V'),('Karar','I:S | will:C | help:V | you:X'),('Randevu','We:S | are meeting:V | at five:T')],
 ('going to','I am going to present in April.','Nisanda sunum yapacağım (planlı).'),('will','I will send it now.','Hemen gönderirim (şimdi karar verdim).'),'Kesin programlar için geniş zaman da kullanılır: The train leaves at six.',
 ['It is going to rain.=Yağmur yağacak (belirtiler var).','I think you will like it.=Bence seveceksin.','We are flying on Monday.=Pazartesi uçuyoruz.','I won\'t forget.=Unutmayacağım.'],
 ['The phone is ringing. I ___ it.|will answer|am going to answer|answer|anlık karar','Look at those clouds. It ___ rain.|is going to|will to|goes to|kanıta dayalı tahmin','We ___ dinner with them on Friday. (ayarlandı)|are having|will to have|have had|randevu'],
 ['Talk about three plans for next month.','Make two promises about your studies.'],timeline=tl(('şimdi',0,'now'),('yakın plan',1,'point'),('nisan',2,'point')))
t('present-perfect','Present Perfect','Yakın geçmiş / deneyim',11,'have/has + V3. Zamanı söylenmeyen deneyimler, sonucu süren olaylar ve geçmişte başlayıp süren durumlar.',
 [('Olumlu','I:S | have visited:V | Rome:X'),('Olumsuz','She:S | has not finished:V | yet:T'),('Soru','Have:C | you:S | ever flown?:V')],
 ('Present Perfect','I have lost my key.','Anahtarımı kaybettim (hâlâ yok).'),('Simple Past','I lost my key yesterday.','Dün anahtarımı kaybettim.'),'yesterday, in 2020, last week gibi belirli zaman varsa present perfect kullanılmaz.',
 ['I have taught for ten years.=On yıldır öğretmenlik yapıyorum.','We have just arrived.=Yeni vardık.','Have you ever seen snow?=Hiç kar gördün mü?','He has never been abroad.=Hiç yurt dışına çıkmadı.'],
 ['I ___ this film before.|have seen|saw yesterday|am seeing|deneyim','She ___ here since 2019.|has worked|works|is work|since → perfect','We ___ him last Monday.|met|have met|have meet|belirli zaman → past'],
 ['Say three things you have done this week.','Ask and answer: Have you ever ... ?'],timeline=tl(('2019',-2,'point'),('since 2019',-1,'span'),('şimdi',0,'now')))
t('modals','Modal Verbs','Kip fiilleri',17,'can yetenek, could kibar rica, should tavsiye, must zorunluluk, might olasılık. Ardından yalın fiil gelir.',
 [('Olumlu','You:S | should:C | rest:V'),('Olumsuz','We:S | cannot:C | enter:V'),('Soru','Could:C | you:S | help:V | me?:X')],
 ('must not','You must not use your phone.','Telefon kullanmak yasak.'),('don\'t have to','You don\'t have to come.','Gelmek zorunda değilsin.'),'must not yasak, don\'t have to gereksizlik bildirir.',
 ['I can speak a little English.=Biraz İngilizce konuşabilirim.','Could you repeat that?=Tekrar eder misiniz?','It might snow.=Kar yağabilir.','Students must wear goggles.=Öğrenciler gözlük takmalı.'],
 ['You ___ see a doctor.|should|should to|must to|modal + yalın fiil','___ you open the window, please?|Could|Might not|Must not|kibar rica','It\'s free. You ___ pay.|don\'t have to|must not|can\'t|gerek yok'],
 ['Give a new teacher three pieces of advice.','Say what you can and can\'t do in English.'],visual=[['%100 zorunlu','must'],['tavsiye','should'],['olasılık','might'],['yetenek','can']])
t('questions','Question Forms','Soru yapıları',10,'Soru kelimesi + yardımcı fiil + özne + fiil. To be ile yardımcı gerekmez.',
 [('Bilgi sorusu','Where:X | do:C | you:S | work?:V'),('Evet/Hayır','Is:V | she:S | here?:X'),('Özne sorusu','Who:S | called:V | you?:X')],
 ('Nesne sorusu','Who did you call?','Kimi aradın?'),('Özne sorusu','Who called you?','Seni kim aradı?'),'Soru kelimesi özneyse did/do kullanılmaz.',
 ['What time does it start?=Kaçta başlıyor?','How long have you been here?=Ne kadar zamandır buradasın?','Why did you choose this topic?=Bu konuyu neden seçtin?','Can you tell me where the hall is?=Salonun yerini söyler misiniz?'],
 ['Where ___ you live?|do|are|is|fiil: live','Who ___ this poster? (yapan kim)|made|did make|did made|özne sorusu','Could you tell me where ___?|the station is|is the station|does the station|dolaylı soruda düz sıra'],
 ['Ask five questions to a new colleague.','Ask a researcher about their study.'],visual=[['Wh-','yardımcı'],['özne','fiil']])
t('prepositions','Prepositions','Edatlar (yer ve zaman)',13,'Zaman: at (saat), on (gün/tarih), in (ay, yıl, mevsim). Yer: in (içinde), on (üstünde), at (noktada).',
 [('Zaman','The lesson:S | starts:V | at nine:T'),('Yer','The keys:S | are:V | on the table:X'),('Yön','We:S | walked:V | to the park:X')],
 ('in','in April, in 2027, in the morning','nisanda, 2027\'de, sabah'),('on / at','on Monday, at six o\'clock','pazartesi, saat altıda'),'at night, at the weekend (İngiliz) / on the weekend (Amerikan) kalıplaşmıştır.',
 ['The cat is under the chair.=Kedi sandalyenin altında.','The bank is next to the school.=Banka okulun yanında.','I\'ll see you on Friday.=Cuma görüşürüz.','She is good at maths.=Matematikte iyidir.'],
 ['The conference is ___ April.|in|on|at|ay → in','We meet ___ Tuesday.|on|in|at|gün → on','The class starts ___ 8.30.|at|on|in|saat → at'],
 ['Describe where things are in your room.','Tell me your weekly timetable.'],visual=[['in','ay · yıl · içeride'],['on','gün · tarih · üstünde'],['at','saat · nokta']])
t('comparatives','Comparatives','Karşılaştırma',16,'Kısa sıfat: -er than / the -est. Uzun sıfat: more ... than / the most. Düzensiz: good-better-best, bad-worse-worst.',
 [('Karşılaştırma','This room:S | is:V | bigger:C | than that one:X'),('Üstünlük','It:S | is:V | the most useful:C | tool:X'),('Eşitlik','He:S | is:V | as tall as:C | me:X')],
 ('-er','cheap → cheaper → the cheapest','ucuz → daha ucuz → en ucuz'),('more','useful → more useful → the most useful','yararlı → daha yararlı → en yararlı'),'-y ile biten: easy → easier. Çift sessiz: big → bigger.',
 ['Listening is harder than reading.=Dinleme okumadan zor.','This is the best day of the week.=Bu haftanın en iyi günü.','My bag is not as heavy as yours.=Çantam seninki kadar ağır değil.','Today is worse than yesterday.=Bugün dünden kötü.'],
 ['This test is ___ than the last one.|easier|more easy|easiest|easy → easier','She is the ___ teacher here.|most experienced|more experienced|experiencedest|üstünlük','His result is ___ than mine.|better|gooder|more good|good → better'],
 ['Compare two cities you know.','What is the best thing about your job?'],visual=[['big','●'],['bigger','⬤'],['the biggest','⬤⬤']])
t('conditionals','Conditionals','Koşul cümleleri',17,'0: genel gerçek (if + present, present). 1: olası gelecek (if + present, will). 2: hayalî (if + past, would).',
 [('0. tip','If you heat ice,:C | it:S | melts:V'),('1. tip','If it rains,:C | we:S | will stay:V'),('2. tip','If I had time,:C | I:S | would travel:V')],
 ('1. tip (olası)','If I get the grant, I will go.','Destek alırsam giderim.'),('2. tip (hayal)','If I got a million, I would build a school.','Bir milyonum olsa okul yaptırırdım.'),'if kısmında will/would kullanılmaz.',
 ['If you practise, you improve.=Çalışırsan gelişirsin.','If she calls, I\'ll tell you.=Ararsa söylerim.','If I were you, I would ask.=Yerinde olsam sorardım.','What would you do if you had more time?=Daha çok vaktin olsa ne yapardın?'],
 ['If it ___ tomorrow, we will cancel.|rains|will rain|rained|if + present','If I ___ a bird, I would fly.|were|am|will be|2. tip','If you mix blue and yellow, you ___ green.|get|would got|got|0. tip'],
 ['What will you do if your flight is late?','What would you change in schools if you could?'],timeline=tl(('hayalî',-1,'point'),('gerçek',0,'repeat'),('olası',1,'point')))
t('passive','Passive Voice','Edilgen çatı',23,'Eylemi yapan önemli değilse: be + V3. Akademik yazıda çok kullanılır.',
 [('Geniş','Data:S | are collected:V | online:X'),('Geçmiş','The survey:S | was completed:V | in May:T'),('Modal','Names:S | must be removed:V')],
 ('Etken','Two researchers analysed the data.','İki araştırmacı veriyi çözümledi.'),('Edilgen','The data were analysed by two researchers.','Veriler iki araştırmacıca çözümlendi.'),'Etken cümlenin nesnesi edilgende özne olur.',
 ['English is spoken in many countries.=Birçok ülkede İngilizce konuşulur.','The participants were informed.=Katılımcılar bilgilendirildi.','The hall is being prepared.=Salon hazırlanıyor.','The results will be published.=Sonuçlar yayımlanacak.'],
 ['The interviews ___ recorded.|were|was|did|çoğul geçmiş','The form must be ___.|signed|sign|signing|be + V3','Rice is ___ in this region.|grown|grew|growing|V3'],
 ['Describe how data were collected in a study.','Explain how your school day is organised.'],visual=[['Etken','yapan → eylem → nesne'],['Edilgen','nesne → be + V3 → (by yapan)']])
t('connectors','Connectors','Bağlaçlar',21,'and ekleme, but/however karşıtlık, because sebep, so/therefore sonuç, although rağmen.',
 [('Sebep','I:S | study:V | because:C | I need English:X'),('Sonuç','It rained,:X | so:C | we stayed:V'),('Karşıtlık','Although it was hard,:C | I:S | finished:V')],
 ('but','It is small but comfortable.','Küçük ama rahat.'),('However','It is small. However, it is comfortable.','Küçük. Ancak rahat.'),'however yeni cümle başlatır ve ardından virgül alır.',
 ['I was tired, so I went to bed.=Yorgundum, yattım.','She passed because she studied.=Çalıştığı için geçti.','Therefore, more research is needed.=Bu nedenle daha çok araştırma gerekli.','In addition, training was short.=Ayrıca eğitim kısaydı.'],
 ['I stayed home ___ I was ill.|because|so|but|sebep','The sample was small; ___, the results are limited.|therefore|although|because|sonuç','___ it was late, we continued.|Although|But|However|yan cümle'],
 ['Give your opinion about homework with because and however.','Tell a short story using so and then.'],visual=[['+','and · also · in addition'],['≠','but · however · although'],['neden','because · since'],['sonuç','so · therefore']])
t('relative','Relative Clauses','İlgi cümlecikleri',26,'who insan, which/that nesne, where yer, whose sahiplik. İsmi tanımlar.',
 [('İnsan','the teacher:S | who:C | helped:V | me:X'),('Nesne','the book:S | that:C | I:X | read:V'),('Yer','the school:S | where:C | I:X | work:V')],
 ('Tanımlayan','Students who practise improve.','Pratik yapan öğrenciler gelişir.'),('Ek bilgi','My sister, who is a nurse, lives here.','Hemşire olan kız kardeşim burada yaşar.'),'Ek bilgi cümleciği virgülle ayrılır ve that kullanılmaz.',
 ['This is the app which I use.=Kullandığım uygulama bu.','I met a woman whose study is similar.=Çalışması benzer bir kadınla tanıştım.','The room where we met was small.=Tanıştığımız oda küçüktü.','A person who teaches is a teacher.=Ders veren kişi öğretmendir.'],
 ['The man ___ called is my neighbour.|who|which|where|insan','This is the city ___ I was born.|where|which|who|yer','The tool ___ we tested is free.|that|who|whose|nesne'],
 ['Describe three people with "who".','Describe your poster with "which" or "that".'],visual=[['person','who'],['thing','which / that'],['place','where'],['possession','whose']])
json.dump(T,open('content/grammar.json','w'),ensure_ascii=False,indent=1)
print(len(T))
