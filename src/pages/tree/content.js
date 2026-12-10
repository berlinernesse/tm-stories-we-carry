// ─────────────────────────────────────────────────────────────
//  Light Up the Tree — session content
//  Edit this file to change the questions, the pictures on the
//  ornaments, the Word of the Day and the closing achievements.
// ─────────────────────────────────────────────────────────────

// The Grammarian's word. It can also be changed live on screen.
export const DEFAULT_WORD = 'Culminate';
export const DEFAULT_WORD_MEANING = 'to reach the highest point; to end in a climax';

// Points light the tree: reaching GOAL_POINTS lights it fully and unlocks the star.
export const GOAL_POINTS = 100;
export const POINTS_PER_SPEECH = 10;
export const POINTS_PER_WORD = 5;

// Ten Table Topics, bottom of the tree to the top.
// `scene` picks the painted Christmas picture on the front of the ornament.
// To use a real photo instead, add `photo: '/path/or/imported/url.jpg'`.
export const TOPICS = [
  {scene: 'tree',     prompt: 'Which Christmas tradition from your childhood would you bring back if you could, and why?'},
  {scene: 'gift',     prompt: 'You can give one gift that cannot be wrapped to someone in this room. What is it, and who gets it?'},
  {scene: 'snowman',  prompt: 'Tell us about a Christmas that did not go to plan, and what it taught you.'},
  {scene: 'reindeer', prompt: 'You have just been hired as the North Pole’s new Chief Operating Officer. What is the first thing you change?'},
  {scene: 'cocoa',    prompt: 'Which song, smell or taste instantly makes it feel like Christmas for you? Take us there.'},
  {scene: 'candle',   prompt: 'Describe the best gift you ever received that cost nothing at all.'},
  {scene: 'stocking', prompt: 'If your 2026 were an ornament on this tree, what would it look like, and where would it hang?'},
  {scene: 'bell',     prompt: 'Who lit up your year? Tell us what they did and why it mattered.'},
  {scene: 'cookie',   prompt: 'Make the case: presents on Christmas Eve, or Christmas morning?'},
  {scene: 'star',     prompt: 'Write a short letter to yourself, to be opened next Christmas. What does it say?'},
];

// Shown on the white screen after the camera reaches the star.
// Figures are rounded; check them against toastmasters.org before the meeting.
export const ACHIEVEMENTS = [
  {year: '1924', title: 'A club at the YMCA', text: 'Ralph C. Smedley holds the first Toastmasters meeting in Santa Ana, California, on October 22.'},
  {year: '1932', title: 'Going international', text: 'Toastmasters International is incorporated as clubs spread beyond California.'},
  {year: '1973', title: 'Open to everyone', text: 'Women are welcomed as full members of Toastmasters.'},
  {year: '2016', title: 'Pathways begins', text: 'The Pathways learning experience starts rolling out to clubs around the world.'},
  {year: '2024', title: 'One hundred years', text: 'Toastmasters celebrates a century of helping people find their voice.'},
  {year: 'Today', title: 'A worldwide family', text: 'More than 14,000 clubs in over 140 countries, still meeting one speech at a time.'},
];

// ── Centennial Toastmasters Wrapped 2026 ──
// Plays as a slideshow on the white screen after the star lights up.
// Only the raw numbers live here: totals, rankings, ties and awards are all
// worked out from them in wrappedSlides.js, so to update it just edit a member's line.
//
// Photos: drop a picture named after the member's `id` into
// src/assets/wrapped/ (e.g. marcellin.jpg or marcellin.png); until then
// their initials show in a gold circle.
export const WRAPPED_CLUB = 'Centennial Toastmasters';
export const WRAPPED_YEAR = 2026;
export const MEMBERS = [
  {id: 'marcellin', name: 'Marcellin', full: 'Marcellin Mecwan', roles: 17, speeches: 6,
    levels: [{level: 3, path: 'Dynamic Leadership'}, {level: 4, path: 'Dynamic Leadership'}]},
  {id: 'amy', name: 'Amy', full: 'Amy Liu', roles: 16, speeches: 2,
    levels: [{level: 3, path: 'Persuasive Influence'}]},
  {id: 'kola', name: 'Kola', full: 'Kolawole Keshinro', roles: 15, speeches: 3,
    levels: [{level: 2, path: 'Visionary Communication'}]},
  {id: 'josephine', name: 'Josephine', full: 'Josephine Neville', roles: 11, speeches: 4,
    levels: [{level: 2, path: 'Persuasive Influence'}, {level: 5, path: 'Persuasive Influence'}]},
  {id: 'victor', name: 'Victor', full: 'Victor Wu', roles: 11, speeches: 3,
    levels: [{level: 1, path: 'Presentation Mastery'}]},
  {id: 'mj', name: 'MJ', full: 'Jumhar Chrysos Viernes', roles: 9, speeches: 4,
    levels: [{level: 1, path: 'Persuasive Influence'}]},
  {id: 'dami', name: 'Dami', full: 'Oluwadamilola Adenuga-Taiwo', roles: 7, speeches: 2},
  {id: 'ernesse', name: 'Ernesse', roles: 6},
  {id: 'leah', name: 'Leah', roles: 2},
  {id: 'shehzad', name: 'Shehzad', roles: 2},
  {id: 'vesna', name: 'Vesna', roles: 2},
  {id: 'vishal', name: 'Vishal', roles: 2},
  {id: 'alex', name: 'Alex', roles: 1},
  {id: 'donald', name: 'Donald Coore', roles: 1},
  {id: 'jishan', name: 'Jishan', roles: 1},
  {id: 'majid', name: 'Majid', roles: 1},
  {id: 'mina', name: 'Mina', roles: 1},
  {id: 'robin', name: 'Robin', roles: 1},
  {id: 'smita', name: 'Smita', roles: 1},
  {id: 'sumit', name: 'Sumit', roles: 1},
];
