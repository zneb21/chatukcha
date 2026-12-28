# Case study: a tea shop made of whole pixels

Cha Tuk Chak is a cooking game for two very different tablets: an iPad A16 and an Honor Pad X9. The goal was a game that feels like something from a store, runs from a web link, and still works on a plane.

## The problem

Three things pull against each other in a project like this.

1. **Pixel art hates odd screens.** The two tablets have different shapes and pixel counts. Stretch the picture to fit and the pixels turn uneven, which makes even good art look cheap.
2. **Cooking games live in the hands.** Reading an order is a puzzle, but the fun is in the pour. Each gesture has to feel right with a finger, not a mouse.
3. **Forty days is a lot to balance.** Nobody can replay forty days after every price change.

## What I decided

### Show more room, never bigger pixels

The game picks the largest whole-number zoom that fits, then decides how much of the room to show. All pictures are painted on one 704 by 448 sheet, anchored to the bottom, with extra ceiling and wall that only some screens see. The iPad gets 590 by 410 art pixels, the Honor Pad 667 by 400.

The cost is that nothing important may sit near an edge. The gain is that no pixel is the wrong size on either tablet, and a browser test checks it.

Phones came later and needed an exception. On a phone in a browser tab, the next whole number down would shrink the game by a third. There the zoom may be a fraction, because the pixels are too small to look uneven. Wide screens show a wall of round holes beside the shop, taken from its orange columns.

### Keep the rules away from the screen

Everything in `src/core` is plain TypeScript. A cup is just data, and a judge compares it with the order. The scenes draw what the rules say and never score anything themselves.

This paid off quickly. The game can explain its own next step, because the bench always knows what the drink still needs. The tutorial's ghost hand uses that. So does the test robot, which plays by following the same hints a new player sees.

### Let simulated people play first

A test runs the shop for forty days as three players of different skill, and buys things the way a person would. It fails if money runs dry or if days pass with nothing new.

![Line chart of simulated daily earnings for three players](media/balance.svg)

The learner earns much less than the expert but owns all the same drinks at the end. That was the aim: skill buys a fancier shop, not access to the story.

### Paint with code

Every object is a small 3D model that a Python script builds in Blender, and one camera sees them all from the same height. A second script turns the render into pixel art. For each pixel it picks one material and one step on that material's colour ramp, then darkens the edges. A new customer is a short description: hair, face, clothes, colours, pose. Because light, camera and colours are shared, a new chair or a new face fits the room at once. [How the art is made](ART.md) has the details.

## What went wrong

**The first art was thrown away.** Version one drew everything flat, straight from code. The counter was seen from above, the tools from the side, and the people were stiff. Polishing did not help, because the pictures did not share one space. Building the shop in 3D first, and only then making pixels, solved it at the root.

**The sound was generic, and then it was too much.** The first effects were ordinary clicks and chimes. The second version was a loud funk band with horns and a gong, which had character but made a calm game feel tense. The third kept the Thai instruments and changed how they are played: soft mallets, brushes, bubbles, slower tunes. The lesson was that "distinctive" and "relaxing" are separate goals, and both have to be written down.

**A customer could pay twice.** Money was saved a moment before the queue moved on. Closing the app in between brought the same customer back. Now the money and the place in the queue are saved in one step.

**An accessibility option did not work.** With "Tap to pour", one tap starts and another stops. But the carton moves over the cup while it pours, so a second tap on its old spot hit nothing, and the tea kept flowing. It went unnoticed until the test robot played a full day with every option switched on. Now a tap anywhere stops the pour.

**Regulars ordered things that were not on the counter.** A returning customer could ask for a drink the player had taken off the menu that day. The counter only held ingredients for the menu, and the game crashed. A forty-second play test never found it. A three-minute one did.

**A test blamed the game for its own mistake.** A robot sometimes tapped a button while its card was still sliding in. On a slow machine, two looks can land in the same drawn frame, so the card seemed to have stopped. The fix was to count drawn frames, not milliseconds.

## Where it stands

- 39 drinks, 40 story days, then an open-ended shop with weekly goals.
- 76 unit tests, and 8 browser tests run at two tablet sizes and one phone size in two engines.
- About 8 MB, playable offline after the first visit.
- Median frame work of about 4 ms on a desktop processor slowed to a quarter.

Those speed numbers come from a computer that imitates a slow tablet. Long sessions on the real tablets are the next thing to measure.
