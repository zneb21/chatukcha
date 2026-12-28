import type { Flaw } from '../core/scoring'

/** What a customer says when something is a little off, and what the order slip suggests. */
export const REMARKS: Record<Flaw, { says: string[]; tip: string }> = {
  drink: { says: ['This is a different drink.', 'Hindi po ito \'yung order ko.'], tip: 'Check the recipe book for what goes in.' },
  dairy: { says: ['Oh no, there is milk in this.', 'May gatas po! Bawal ako.'], tip: 'No milk, cream or cheesecake for this one.' },
  missing: { says: ['I think something is missing.', 'Parang may kulang po.'], tip: 'An ingredient was left out.' },
  extra: { says: ['What is this extra thing?', 'May sumobra po yata.'], tip: 'Something went in that was not asked for.' },
  size: { says: ['I asked for the other size.', 'Iba po \'yung size.'], tip: 'Match the cup size on the slip.' },
  low: { says: ['Did somebody drink some already?', 'Ang konti naman po.'], tip: 'Pour closer to the line.' },
  spill: { says: ['Careful, it is overflowing!', 'Ay, natapon!'], tip: 'Let go a little earlier when you pour.' },
  layers: { says: ['The layers got mixed up.', 'Baligtad po \'yung layers.'], tip: 'Pour the bottom layer first, and stop at each line.' },
  scoops: { says: ['A bit off on the toppings.', 'Kulang po sa toppings.'], tip: 'Count the scoops.' },
  steep: { says: ['The tea is a bit off.', 'Medyo mapait po.'], tip: 'Lift the filter when the colour reaches the mark.' },
  technique: { says: ['It feels a bit flat.', 'Hindi masyadong mabula.'], tip: 'Smoother and slower next time.' },
  swirl: { says: ['I hoped for more swirl.', 'Konti po \'yung swirl.'], tip: 'Spread the swirl over more of the cup.' },
  burnt: { says: ['Somebody got burnt here.', 'Ay, sunog!'], tip: 'Keep the flame moving.' },
  untorched: { says: ['The sugar is still raw.', 'Hindi pa po luto \'yung asukal.'], tip: 'Torch the sugar until it is golden.' },
  sweet: { says: ['Ay, ang tamis!', 'Whoa, sweet!'], tip: 'Less condensed milk this time.' },
  bland: { says: ['Kulang sa tamis.', 'Not very sweet, is it?'], tip: 'A little more condensed milk.' },
  ice: { says: ['The ice is not how I like it.', 'Iba po \'yung ice.'], tip: 'Check the ice on the slip.' },
  seal: { says: ['There is no lid! I have a white shirt!', 'Walang takip po!'], tip: 'Pull the sealer before serving.' },
  foam: { says: ['Funny amount of cream.', 'Yung cream po, medyo off.'], tip: 'Fill the cream up to its line.' },
}
