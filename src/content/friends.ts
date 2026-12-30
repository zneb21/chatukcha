import type { Character } from '../core/story'

export const FRIENDS: Character[] = [
  {
    id: 'shariya', name: 'Shariya', voice: 5, usual: 'signature', habit: { size: 'L' },
    hello: ['The usual. There are nine usuals. Guess.', 'I was here an hour ago. That does not count.'],
    happy: ['Stamp my card. Stamp it twice.', 'I could be anywhere. I choose here.'],
    confused: ['I know this menu better than my own name. This is not it.', 'We need to talk. After you remake it.'],
    story: [
      { day: 1, drink: 'cha-yen', before: ['So this is the place everyone will be talking about. I would like to be first.'], after: ['I need a loyalty card. You do not have one? I drew one.'] },
      { day: 13, drink: 'tuki-overload', before: ['My card is full. I stapled another card to it.'], after: ['Two cards. This is a lifestyle now.'] },
      { day: 21, drink: 'tuki-cheesecake', before: ['It is raining, I have no umbrella, and I still came. Write that down.'], after: ['Three cards. It folds out like a map.'] },
      { day: 29, drink: 'premium-titan', before: ['The biggest one. Do not look at me like that.'], after: ['Finally, a cup my size.'] },
      { day: 39, drink: 'pistachio-knafeh', before: ['My card has its own bag now.'], after: ['I had it framed. It belongs to the shop. So do I, basically.'] },
    ],
  },
  {
    id: 'charles', name: 'Charles', voice: 1, usual: 'cha-yen', says: 'Orange.', habit: {},
    hello: ['Hey.', 'You know why I am here.'],
    happy: ['Orange.', 'Very orange. Thank you.'],
    confused: ['...That is not orange.', 'My eyes say no.'],
    story: [
      { day: 1, drink: 'cha-yen', before: ['Nice shop. Needs more orange.'], after: ['I see you understand me.'] },
      { day: 18, drink: 'thai-cheesecake', before: ['Orange, but fancy.'], after: ['Orange with clouds. I did not know it could get better.'], gift: 'stools:mango' },
      { day: 33, drink: 'cha-yen', before: ['They asked for my favourite colour on a form. The box was too small for my answer.'], after: ['It was one word. I drew a picture as well.'] },
    ],
  },
  {
    id: 'tantan', name: 'Tantan', voice: 3, usual: 'banana-milk', says: 'Yellow, yellow, down, pearls. That is the combo.', habit: {},
    hello: ['One credit left. I spent it on tea.', 'Player two has entered the shop.'],
    happy: ['Perfect! Full combo!', 'New high score.'],
    confused: ['Miss! Continue?', 'I think you dropped an input.'],
    story: [
      { day: 2, drink: 'cha-yen', before: ['New shop unlocked. What is the starter drink?'], after: ['Easy to learn, hard to put down. I will be back for the next level.'] },
      { day: 7, drink: 'banana-milk', before: ['The arcade upstairs is closing down its old machines.', 'I need a banana milk and a moment.'], after: ['Okay. I am going to save one of them.'] },
      { day: 25, drink: 'jungle-berry', before: ['I got the cabinet home. It weighs as much as a cow.'], after: ['It works! It only plays one song, but it plays it loudly.'] },
    ],
  },
  {
    id: 'miguel', name: 'Miguel', voice: 0, usual: 'emerald', habit: { ice: 'none' },
    hello: ['Is the air-con on? It feels like the air-con is on.', 'Brr. Hello.'],
    happy: ['Smooth. Still cold, though.', 'That one is clean.'],
    confused: ['This sent a chill down my spine. A colder one.', 'Not my flavour, chief.'],
    story: [
      { day: 2, drink: 'cha-yen', before: ['Is it cold in here, or is it just me?', 'One tea. I will warm it up with my hands.'], after: ['Good tea. Cold tea, but good tea.'] },
      { day: 9, drink: 'emerald', before: ['The green lemon one. No ice, it is freezing.', 'Why is everybody looking at me? It is thirty-four degrees. That is LOW.'], after: ['I will allow it. Next time, warmer lemons.'] },
      { day: 22, drink: 'cocoa-seasalt', before: ['Rainy season. Finally, everybody else is dressed properly.'], after: ['I added a second jacket. For the vibe.'] },
      { day: 39, drink: 'honey-yuzu', before: ['Festival lights are warm, you know. Very warm.', 'I am taking the jacket off. Do not make it weird.'], after: ['Huh. So this is what a breeze is.'] },
    ],
  },
  {
    id: 'uzziah', name: 'Uzziah', voice: -2, usual: 'blueberry-yuzu', says: 'Something blue in E minor, with a bright lemon solo at the end.', habit: { size: 'L' },
    hello: ['I heard the bass from the street.', 'Got a minute? I have a riff.'],
    happy: ['Now that has tone.', 'Turn it up. The drink, I mean.'],
    confused: ['That is a wrong note, friend.', 'Hmm. Different key.'],
    story: [
      { day: 3, drink: 'cha-yen', before: ['I followed the sound of the pull. It has rhythm.', 'Do it again. Slowly.'], after: ['That is a solid four-four. The tea is good too.'] },
      { day: 11, drink: 'blueberry-yuzu', before: ['Your music in here is nasty. In the good way. Who plays phin like that?'], after: ['Mind if I bring the guitar next time?'] },
      { day: 21, drink: 'ruby', before: ['Rain on that glass is in six-eight. Listen.', 'That one with the acoustic hears it too.'], after: ['We just played for an hour, and I never asked his name. It is Lanz.'] },
      { day: 40, drink: 'blueberry-yuzu', before: ['We go on in ten minutes. My hands are shaking.'], after: ['Okay. Hands are fine now. Come and listen.'] },
    ],
  },
  {
    id: 'lanz', name: 'Lanz', voice: 2, usual: 'okinawa', says: 'Mm-hm-hmm... warm. Like a campfire, last song of the night. With pearls.', habit: {},
    hello: ['Mm-hmm-hm. Sorry. Song in my head.', 'Can I tune up in the corner?'],
    happy: ['That one resolves nicely.', 'I am going to steal that feeling.'],
    confused: ['That chord does not belong here.', 'Hm. Minor when I wanted major.'],
    story: [
      { day: 4, drink: 'cha-yen', before: ['Mm-hmm. Do not mind the guitar. It goes where I go.', 'Something orange, please.'], after: ['Sweet start, soft ending. That could be a song.'] },
      { day: 12, drink: 'okinawa', before: ['I have a melody but no words.'], after: ['"Smoke and sugar." That is the first line. Thank you.'] },
      { day: 23, drink: 'matcha-seasalt', before: ['Uzziah wants it louder. I want it softer. We are arguing about a triangle.'], after: ['We kept the triangle.'] },
      { day: 40, drink: 'okinawa', before: ['The song is finished. It is called "Tuk Chak".'], after: ['You will hear why.'] },
    ],
  },
  {
    id: 'jake', name: 'Jake', voice: 0, usual: 'black-tiger', habit: {},
    hello: ['Your counter is two millimetres off level. I still like it.', 'I am only here to look at the ceiling.'],
    happy: ['Clean section. Good layers.', 'I would build this.'],
    confused: ['This was not in the drawings.', 'The structure has failed.'],
    story: [
      { day: 5, drink: 'cha-yen', before: ['Hi. I was only walking past, but then I saw your arches.', 'One tea, while I look at them.'], after: ['The tea is as well made as the wall. That is a compliment.'] },
      { day: 15, drink: 'black-tiger', before: ['I am an architect. That curve in your ceiling? Somebody loved doing that.', 'Foundation of pearls. Dark columns. Then finish the roof with fire.'], after: ['I drew you a better bench. On a napkin. Bobby will say it is wrong.'] },
      { day: 28, drink: 'cocoa-oreo', before: ['Bobby says curves are a phase.'], after: ['We have agreed to disagree until lunch.'] },
      { day: 38, drink: 'black-tiger', before: ['We designed the festival arch together. We only fought for nine days.'], after: ['Come and stand under it. It holds. I checked it twice.'] },
    ],
  },
  {
    id: 'bobby', name: 'Bobby', voice: -1, usual: 'royal-tiger', habit: {},
    hello: ['Jake told you the counter is off, yes? It is the floor.', 'What a lovely, slightly crooked place.'],
    happy: ['Ah. Now I shall rest my chin on my hand.', 'Magnificent. Load-bearing, even.'],
    confused: ['I would send this back for revision.', 'Charming idea. Wrong building.'],
    story: [
      { day: 6, drink: 'cha-yen', before: ['Good day. A colleague told me your counter is off.', 'I came to disagree with him. And for tea.'], after: ['Splendid. I shall disagree with him here more often.'] },
      { day: 16, drink: 'royal-tiger', before: ['Whatever Jake ordered, I will have the superior version.', 'The tiger. The one with a crown.'], after: ['See? Warmth. That is what his tiger is missing.'] },
      { day: 30, drink: 'biscoff', before: ['I have come to admire the light at four o\'clock. And a biscuit.'], after: ['Four o\'clock light, salted cream. I may never build anything again.'] },
      { day: 38, drink: 'royal-tiger', before: ['The arch was my idea. The curve was his. Do not tell him I said it was good.'], after: ['I put flowers on it. Structurally necessary flowers.'] },
    ],
  },
]
