/* Letter Land: ABC and early reading, levels 1–5, as multiple-choice rounds.
   1 find the letter · 2 first sound · 3 big and small letters · 4 missing letter · 5 read the word.
   Every word also carries its Spanish name for the 🇪🇸 read-aloud button. */
import type { Rng } from './rng';
import type { ChoiceRound, Item } from './generators';
import type { Difficulty } from './types';

export interface Word { en: string; es: string; emoji: string }

/** Short, picturable words. Spanish includes the article kids learn with it. */
export const WORDS: Word[] = [
  { en: 'APPLE', es: 'la manzana', emoji: '🍎' }, { en: 'BALL', es: 'la pelota', emoji: '⚽' },
  { en: 'CAT', es: 'el gato', emoji: '🐱' }, { en: 'DOG', es: 'el perro', emoji: '🐶' },
  { en: 'EGG', es: 'el huevo', emoji: '🥚' }, { en: 'FISH', es: 'el pez', emoji: '🐟' },
  { en: 'GOAT', es: 'la cabra', emoji: '🐐' }, { en: 'HAT', es: 'el sombrero', emoji: '🎩' },
  { en: 'ICE', es: 'el hielo', emoji: '🧊' }, { en: 'JAM', es: 'la mermelada', emoji: '🍓' },
  { en: 'KITE', es: 'la cometa', emoji: '🪁' }, { en: 'LION', es: 'el león', emoji: '🦁' },
  { en: 'MOON', es: 'la luna', emoji: '🌙' }, { en: 'NEST', es: 'el nido', emoji: '🪺' },
  { en: 'OWL', es: 'el búho', emoji: '🦉' }, { en: 'PIG', es: 'el cerdo', emoji: '🐷' },
  { en: 'QUEEN', es: 'la reina', emoji: '👸' }, { en: 'RAIN', es: 'la lluvia', emoji: '🌧️' },
  { en: 'SUN', es: 'el sol', emoji: '☀️' }, { en: 'TREE', es: 'el árbol', emoji: '🌳' },
  { en: 'UMBRELLA', es: 'el paraguas', emoji: '☂️' }, { en: 'VAN', es: 'la furgoneta', emoji: '🚐' },
  { en: 'WATCH', es: 'el reloj', emoji: '⌚' }, { en: 'BOX', es: 'la caja', emoji: '📦' },
  { en: 'YAK', es: 'el yak', emoji: '🐃' }, { en: 'ZEBRA', es: 'la cebra', emoji: '🦓' },
  { en: 'BUS', es: 'el autobús', emoji: '🚌' }, { en: 'CAR', es: 'el coche', emoji: '🚗' },
  { en: 'COW', es: 'la vaca', emoji: '🐄' }, { en: 'DUCK', es: 'el pato', emoji: '🦆' },
  { en: 'FROG', es: 'la rana', emoji: '🐸' }, { en: 'STAR', es: 'la estrella', emoji: '⭐' },
  { en: 'BEE', es: 'la abeja', emoji: '🐝' }, { en: 'CAKE', es: 'el pastel', emoji: '🎂' },
  { en: 'BOOK', es: 'el libro', emoji: '📖' }, { en: 'SHIP', es: 'el barco', emoji: '🚢' },
];

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const OPTIONS: Record<Difficulty, number> = { 1: 3, 2: 3, 3: 4, 4: 4, 5: 4 };

const shuffle = <T,>(rng: Rng, a: T[]) => rng.shuffle(a);
const pick = <T,>(rng: Rng, a: T[]) => rng.pick(a);
const letterItem = (ch: string): Item => ({ key: ch, text: ch, label: `the letter ${ch}` });
const otherLetters = (rng: Rng, not: string[], n: number) => shuffle(rng, ABC.filter((c) => !not.includes(c))).slice(0, n);

export function genLettersRound(d: Difficulty, rng: Rng): ChoiceRound {
  const n = OPTIONS[d];
  // words whose first letter is a "plain" sound for the first-sound level
  const w = pick(rng, d === 2 ? WORDS.filter((x) => !['ICE', 'UMBRELLA', 'OWL', 'EGG', 'APPLE', 'QUEEN', 'YAK'].includes(x.en) || rng.next() < 0.3) : WORDS);
  switch (d) {
    case 1: {
      const ch = pick(rng, ABC);
      return { prompt: `Find the letter ${ch}!`, options: shuffle(rng, [ch, ...otherLetters(rng, [ch], n - 1)]).map(letterItem), answer: ch };
    }
    case 2: {
      const ch = w.en[0];
      return {
        prompt: `${cap(w.en)} starts with which letter?`, visual: [{ key: 'pic', emoji: w.emoji, label: w.en.toLowerCase() }],
        options: shuffle(rng, [ch, ...otherLetters(rng, [ch], n - 1)]).map(letterItem), answer: ch, es: w.es,
      };
    }
    case 3: {
      const ch = pick(rng, ABC);
      const others = otherLetters(rng, [ch], n - 1);
      return {
        prompt: `Which small letter goes with big ${ch}?`, visual: [{ key: 'big', text: ch, label: `big ${ch}` }],
        options: shuffle(rng, [ch, ...others]).map((c) => ({ key: c, text: c.toLowerCase(), label: `small ${c.toLowerCase()}` })), answer: ch,
      };
    }
    case 4: {
      const word = w.en.length > 5 ? pick(rng, WORDS.filter((x) => x.en.length <= 5)) : w;
      const at = Math.floor(rng.next() * word.en.length);
      const ch = word.en[at];
      const shown = word.en.split('').map((c, i) => (i === at ? '_' : c)).join(' ');
      return {
        prompt: `Fill in the missing letter: ${shown}`, visual: [{ key: 'pic', emoji: word.emoji, label: word.en.toLowerCase() }],
        options: shuffle(rng, [ch, ...otherLetters(rng, [ch], n - 1)]).map(letterItem), answer: ch, es: word.es,
        explain: `${word.en} — ${cap(word.en)}!`,
      };
    }
    default: {
      const others = shuffle(rng, WORDS.filter((x) => x.en !== w.en && x.emoji !== w.emoji)).slice(0, n - 1);
      return {
        prompt: `Read the word and find its picture: ${w.en}`,
        options: shuffle(rng, [w, ...others]).map((x) => ({ key: x.en, emoji: x.emoji, label: x.en.toLowerCase() })), answer: w.en, es: w.es,
      };
    }
  }
}

const cap = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

/* ---------- Story corner: short read-aloud books, English with Spanish ---------- */

export interface StoryPage { emoji: string; en: string; es: string }
export interface Story { id: string; title: string; titleEs: string; cover: string; pages: StoryPage[] }

export const STORIES: Story[] = [
  { id: 'cat-hat', title: 'The Cat and the Hat', titleEs: 'El gato y el sombrero', cover: '🐱', pages: [
    { emoji: '🐱', en: 'This is Mimi the cat.', es: 'Esta es Mimi, la gata.' },
    { emoji: '🎩', en: 'Mimi finds a big red hat.', es: 'Mimi encuentra un sombrero rojo y grande.' },
    { emoji: '🙈', en: 'The hat is too big! Mimi cannot see.', es: '¡El sombrero es muy grande! Mimi no puede ver.' },
    { emoji: '🐶', en: 'Dog helps Mimi take it off.', es: 'El perro ayuda a Mimi a quitárselo.' },
    { emoji: '😺', en: 'Now the hat is a bed for Mimi.', es: 'Ahora el sombrero es una cama para Mimi.' },
  ] },
  { id: 'little-seed', title: 'The Little Seed', titleEs: 'La semillita', cover: '🌱', pages: [
    { emoji: '🫘', en: 'A little seed sleeps in the soil.', es: 'Una semillita duerme en la tierra.' },
    { emoji: '🌧️', en: 'The rain gives it a drink.', es: 'La lluvia le da de beber.' },
    { emoji: '☀️', en: 'The sun keeps it warm.', es: 'El sol la mantiene calentita.' },
    { emoji: '🌱', en: 'Up comes a tiny green shoot.', es: 'Sale un brote verde y pequeño.' },
    { emoji: '🌻', en: 'Now it is a tall, happy sunflower!', es: '¡Ahora es un girasol alto y feliz!' },
  ] },
  { id: 'counting-ducks', title: 'Five Little Ducks', titleEs: 'Cinco patitos', cover: '🦆', pages: [
    { emoji: '🦆🦆🦆🦆🦆', en: 'Five little ducks go out to play.', es: 'Cinco patitos salen a jugar.' },
    { emoji: '🦆🦆🦆', en: 'Two swim far away. Three are left.', es: 'Dos nadan lejos. Quedan tres.' },
    { emoji: '🦆', en: 'Two more go to sleep. One is left.', es: 'Dos más se van a dormir. Queda uno.' },
    { emoji: '🦆🦆🦆🦆🦆', en: 'Mother duck calls, and all five come home!', es: 'Mamá pata llama, ¡y los cinco vuelven a casa!' },
  ] },
  { id: 'moon-friend', title: 'Moon Is My Friend', titleEs: 'La luna es mi amiga', cover: '🌙', pages: [
    { emoji: '🌇', en: 'The day is over. The sky turns orange.', es: 'El día termina. El cielo se vuelve naranja.' },
    { emoji: '🌙', en: 'Moon comes out to say hello.', es: 'La luna sale a saludar.' },
    { emoji: '⭐', en: 'The stars come to play with Moon.', es: 'Las estrellas vienen a jugar con la luna.' },
    { emoji: '😴', en: 'Good night, Moon. Good night, stars.', es: 'Buenas noches, luna. Buenas noches, estrellas.' },
  ] },
  { id: 'elephant-bath', title: "Elephant's Bath", titleEs: 'El baño del elefante', cover: '🐘', pages: [
    { emoji: '🐘', en: 'Elephant is very dusty.', es: 'El elefante está muy polvoriento.' },
    { emoji: '🏞️', en: 'He walks to the river.', es: 'Camina hasta el río.' },
    { emoji: '💦', en: 'Splash! He sprays water with his trunk.', es: '¡Chof! Echa agua con su trompa.' },
    { emoji: '🐦', en: 'The birds get wet too. They laugh!', es: 'Los pájaros también se mojan. ¡Se ríen!' },
    { emoji: '✨', en: 'Now Elephant is clean and shiny.', es: 'Ahora el elefante está limpio y brillante.' },
  ] },
  { id: 'red-bus', title: 'The Red Bus', titleEs: 'El autobús rojo', cover: '🚌', pages: [
    { emoji: '🚌', en: 'The red bus goes to town.', es: 'El autobús rojo va al pueblo.' },
    { emoji: '🧒', en: 'A boy gets on with his kite.', es: 'Un niño sube con su cometa.' },
    { emoji: '👵', en: 'A grandma gets on with her bag.', es: 'Una abuela sube con su bolsa.' },
    { emoji: '🏫', en: 'Stop! Here is the school.', es: '¡Alto! Aquí está la escuela.' },
    { emoji: '👋', en: 'Bye-bye, red bus! See you tomorrow.', es: '¡Adiós, autobús rojo! Hasta mañana.' },
  ] },
  { id: 'brave-turtle', title: 'The Brave Little Turtle', titleEs: 'La tortuguita valiente', cover: '🐢', pages: [
    { emoji: '🥚', en: 'A baby turtle hatches on the sand.', es: 'Una tortuguita sale del huevo en la arena.' },
    { emoji: '🌊', en: 'She sees the big blue sea.', es: 'Ve el gran mar azul.' },
    { emoji: '🐢', en: 'Step, step, step. She walks very slowly.', es: 'Paso, paso, paso. Camina muy despacio.' },
    { emoji: '🦀', en: 'A crab cheers, "You can do it!"', es: 'Un cangrejo la anima: «¡Tú puedes!»' },
    { emoji: '💙', en: 'Splash! At last she swims in the sea.', es: '¡Chof! Por fin nada en el mar.' },
  ] },
  { id: 'bear-honey', title: 'Bear Shares His Honey', titleEs: 'El oso comparte su miel', cover: '🐻', pages: [
    { emoji: '🐻', en: 'Bear has a big pot of honey.', es: 'El oso tiene un tarro grande de miel.' },
    { emoji: '🐰', en: 'Rabbit is hungry. Bear gives him some.', es: 'El conejo tiene hambre. El oso le da un poco.' },
    { emoji: '🐿️', en: 'Squirrel is hungry too. Bear shares again.', es: 'La ardilla también tiene hambre. El oso comparte otra vez.' },
    { emoji: '🍯', en: 'Now the pot is empty.', es: 'Ahora el tarro está vacío.' },
    { emoji: '🫐', en: 'His friends bring berries for Bear. Sharing is fun!', es: 'Sus amigos le traen moras al oso. ¡Compartir es divertido!' },
  ] },
  { id: 'puddles', title: 'Rainy Day Puddles', titleEs: 'Charcos de lluvia', cover: '☔', pages: [
    { emoji: '🌧️', en: 'Drip, drop. It is raining.', es: 'Plic, plic. Está lloviendo.' },
    { emoji: '👢', en: 'Lily puts on her yellow boots.', es: 'Lily se pone sus botas amarillas.' },
    { emoji: '💦', en: 'Jump! Splash! She jumps in a puddle.', es: '¡Salta! ¡Chof! Salta en un charco.' },
    { emoji: '🐸', en: 'A frog jumps in too. Ribbit!', es: 'Una rana también salta. ¡Croac!' },
    { emoji: '🌈', en: 'The rain stops. Look, a rainbow!', es: 'Deja de llover. ¡Mira, un arcoíris!' },
  ] },
  { id: 'little-lamb', title: 'Where Is Little Lamb?', titleEs: '¿Dónde está el corderito?', cover: '🐑', pages: [
    { emoji: '🐑', en: 'Little Lamb is playing hide-and-seek.', es: 'El corderito juega al escondite.' },
    { emoji: '🐄', en: 'Is he behind the cow? No!', es: '¿Está detrás de la vaca? ¡No!' },
    { emoji: '🚜', en: 'Is he behind the tractor? No!', es: '¿Está detrás del tractor? ¡No!' },
    { emoji: '🌾', en: 'Is he in the tall grass? Yes! There he is!', es: '¿Está en la hierba alta? ¡Sí! ¡Ahí está!' },
    { emoji: '🤗', en: 'Mother Sheep gives him a big hug.', es: 'Mamá oveja le da un abrazo muy grande.' },
  ] },
  { id: 'counting-apples', title: 'Counting Apples', titleEs: 'Contamos manzanas', cover: '🍎', pages: [
    { emoji: '🌳', en: 'Grandpa has an apple tree.', es: 'El abuelo tiene un manzano.' },
    { emoji: '🍎', en: 'One apple falls. Plop!', es: 'Cae una manzana. ¡Plof!' },
    { emoji: '🍎🍎', en: 'Two apples fall. Plop, plop!', es: 'Caen dos manzanas. ¡Plof, plof!' },
    { emoji: '🍎🍎🍎', en: 'Three apples fall. Plop, plop, plop!', es: 'Caen tres manzanas. ¡Plof, plof, plof!' },
    { emoji: '🥧', en: 'That makes six apples. They bake a yummy pie!', es: 'Son seis manzanas en total. ¡Hacen una tarta deliciosa!' },
  ] },
  { id: 'little-rocket', title: 'Little Rocket', titleEs: 'El cohete pequeño', cover: '🚀', pages: [
    { emoji: '🚀', en: 'Little Rocket wants to see the stars.', es: 'El cohete pequeño quiere ver las estrellas.' },
    { emoji: '🔥', en: 'Three, two, one… whoosh! Up he goes.', es: 'Tres, dos, uno… ¡fiuu! Sube y sube.' },
    { emoji: '🌙', en: 'He waves hello to the Moon.', es: 'Saluda a la luna.' },
    { emoji: '⭐', en: 'The stars twinkle. "Welcome!"', es: 'Las estrellas brillan. «¡Bienvenido!»' },
    { emoji: '🌍', en: 'Then he flies home to Earth for dinner.', es: 'Luego vuelve a la Tierra para cenar.' },
  ] },
  { id: 'kind-bee', title: 'The Kind Little Bee', titleEs: 'La abejita amable', cover: '🐝', pages: [
    { emoji: '🐝', en: 'Bee buzzes from flower to flower.', es: 'La abeja zumba de flor en flor.' },
    { emoji: '🌼', en: 'She helps the flowers grow.', es: 'Ayuda a las flores a crecer.' },
    { emoji: '🐞', en: 'Ladybug is stuck on a wet leaf.', es: 'La mariquita está atrapada en una hoja mojada.' },
    { emoji: '🤝', en: 'Bee helps her up, and Ladybug flies again.', es: 'La abeja la ayuda y la mariquita vuelve a volar.' },
    { emoji: '😊', en: '"Thank you, Bee!" says Ladybug.', es: '«¡Gracias, abeja!», dice la mariquita.' },
  ] },
];
