import type { MessageKind, NearbyPerson } from './types';

export const PEOPLE: NearbyPerson[] = [
  {
    id: 'maya',
    name: 'Maya Chen',
    handle: 'maya.c',
    bio: 'Design student. Always chasing good light and better coffee.',
    interests: ['Design', 'Coffee', 'Hiking'],
    color: '#ff8a6a',
    distance: 12,
    angle: -52,
    radius: 0.68,
    greeting: 'Hey {name}! Glad you waved back 👋',
  },
  {
    id: 'jonas',
    name: 'Jonas Weber',
    handle: 'jonasw',
    bio: 'Plays bass in a tiny band. You will probably find me on a bike.',
    interests: ['Music', 'Cycling', 'Film'],
    color: '#84c9ea',
    distance: 24,
    angle: 34,
    radius: 0.55,
    greeting: 'Hey {name}, thanks for the request! What are you up to?',
  },
  {
    id: 'priya',
    name: 'Priya Nair',
    handle: 'priya.n',
    bio: 'Bookshop regular, slow runner, and amateur watercolour artist.',
    interests: ['Books', 'Running', 'Art'],
    color: '#c3aef7',
    distance: 38,
    angle: 143,
    radius: 0.79,
    greeting: 'Hi {name}! Nice to meet you. Are you new around here?',
  },
  {
    id: 'leo',
    name: 'Leo Martins',
    handle: 'leom',
    bio: 'Cooking my way through the neighbourhood, one pasta dish at a time.',
    interests: ['Cooking', 'Surfing', 'Tech'],
    color: '#f3cc68',
    distance: 55,
    angle: 212,
    radius: 0.62,
    greeting: 'Hey {name}! Good to connect. Any good food spots nearby?',
  },
  {
    id: 'sam',
    name: 'Sam Okafor',
    handle: 'samok',
    bio: 'Street football, retro games, and the best jollof in town.',
    interests: ['Football', 'Gaming', 'Street food'],
    color: '#8edcba',
    distance: 76,
    angle: 86,
    radius: 0.9,
    greeting: 'Yo {name}! Ready for a game this weekend?',
  },
];

export const PERSON_MAP: Record<string, NearbyPerson> = Object.fromEntries(
  PEOPLE.map((person) => [person.id, person]),
);

export const AVATAR_COLORS = [
  { value: '#ff8a6a', label: 'Coral' },
  { value: '#84c9ea', label: 'Sky' },
  { value: '#c3aef7', label: 'Lilac' },
  { value: '#f3cc68', label: 'Sun' },
  { value: '#8edcba', label: 'Mint' },
  { value: '#f49ab5', label: 'Rose' },
];

export const INTERESTS = [
  'Coffee',
  'Music',
  'Hiking',
  'Design',
  'Books',
  'Film',
  'Gaming',
  'Cooking',
  'Art',
  'Running',
  'Cycling',
  'Photography',
  'Tech',
  'Football',
  'Travel',
  'Street food',
];

export const REPLIES: Record<MessageKind, string[]> = {
  text: [
    'Hey! Good to meet you 👋',
    'That is cool. What do you like doing around here?',
    'Love that. Have you tried the little café on 5th?',
    'Haha yes, same here!',
    'Nice one. Tell me more!',
    'I am usually around here in the evenings. You?',
  ],
  image: ['Nice photo! 📸', 'Oh, that looks great!', 'Love this shot. Where was it taken?'],
  audio: ['Got your voice note — listening now 🎧', 'Just heard it. Nice to hear your voice!'],
};
