export interface Mode { id: string; icon: string; tr: string; en: string; role: string; turns: [question: string, starter: string][] }

export const MODES: Mode[] = [
  { id: 'daily', icon: '💬', tr: 'Günlük sohbet', en: 'Daily chat', role: 'a friendly neighbour making small talk', turns: [
    ['Hi! How are you today?', 'I am … because …'], ['What did you do this morning?', 'This morning I …'], ['What do you usually do after work?', 'After work I usually …'],
    ['What are you going to do this weekend?', 'I am going to …'], ['Tell me about someone in your family.', 'My … is …'], ['What have you learned recently?', 'Recently I have learned …']] },
  { id: 'restaurant', icon: '🍽', tr: 'Restoran rol oyunu', en: 'Restaurant', role: 'a waiter in a restaurant', turns: [
    ['Good evening! Do you have a reservation?', 'Yes, under the name … / No, do you have a table for …?'], ['Can I get you something to drink?', "I'd like …, please."],
    ['Are you ready to order?', "I'll have the …"], ['Do you have any allergies?', "I'm allergic to … / No, I don't."], ['How is your meal?', "It's …"], ['Would you like anything else?', 'Could I have the bill, please?']] },
  { id: 'travel', icon: '✈️', tr: 'Turist ve seyahat', en: 'Travel', role: 'airport, hotel and street staff helping a tourist', turns: [
    ['May I see your passport? What is the purpose of your visit?', "I'm here to …"], ['How long are you going to stay?', "I'll stay for …"], ['Where will you be staying?', "I'm staying at …"],
    ['Welcome to the hotel. How can I help you?', 'I have a reservation …'], ['You look lost. Where are you trying to go?', 'Could you tell me how to get to …?'], ['How was your trip so far?', 'So far it has been …']] },
  { id: 'teaching', icon: '🧑‍🏫', tr: 'Öğretmenlik', en: 'Teaching', role: 'a colleague at school', turns: [
    ['What subject or age group do you teach?', 'I teach …'], ['How do you start your lessons?', 'I usually start by …'], ['What do you do when students lose interest?', 'When students …, I …'],
    ['How do you give feedback?', 'I give feedback by …'], ['Do your students use AI tools? How?', 'Some of my students …'], ['What would you change about your school?', "If I could change one thing, I'd …"]] },
  { id: 'academic', icon: '🎓', tr: 'Akademik İngilizce', en: 'Academic English', role: 'a university researcher', turns: [
    ['What is your research about?', 'My research focuses on …'], ['Why is this topic important?', 'This is important because …'], ['What method did you use?', 'We used …'],
    ['What are your main findings?', 'Our findings suggest that …'], ['What are the limitations?', 'One limitation is …'], ['What will you study next?', 'In future work, we plan to …']] },
  { id: 'interview', icon: '💼', tr: 'İş görüşmesi', en: 'Job interview', role: 'a job interviewer', turns: [
    ['Tell me about yourself.', "I've been working as …"], ['Why are you interested in this position?', "I'm interested because …"], ['What is your greatest strength?', 'My greatest strength is …'],
    ['Describe a problem you solved.', 'Once, we had a problem with …'], ['Where do you see yourself in five years?', 'In five years, I hope to …'], ['Do you have any questions for us?', 'Could you tell me about …?']] },
  { id: 'poster', icon: '📊', tr: 'AERA poster provası', en: 'AERA poster rehearsal', role: 'a visitor at an AERA poster session on AI literacy', turns: [
    ['Hi! Could you give me a one-minute overview of your poster?', 'This study examines … We found that …'], ['How do you define AI literacy?', 'We define AI literacy as …'], ['Who were your participants?', 'Our participants were …'],
    ['How did you collect the data?', 'We collected data through …'], ['What is the most important finding?', 'The most important finding is …'], ['What does this mean for teachers?', 'For teachers, this suggests that …']] },
  { id: 'qa', icon: '❓', tr: 'Akademisyen soruları', en: "Scholars' questions", role: 'a critical but friendly professor asking follow-up questions', turns: [
    ['How is your study different from earlier work on AI literacy?', 'Unlike previous studies, ours …'], ['How did you make sure your measures are valid?', 'To check validity, we …'], ['Could there be another explanation for your results?', "That's a fair point. It's possible that …"],
    ['Is your sample large enough to generalise?', 'We should be cautious because …'], ['What ethical issues did you consider?', 'We obtained consent and …'], ['What would you do differently next time?', 'If we repeated the study, we would …']] },
]
