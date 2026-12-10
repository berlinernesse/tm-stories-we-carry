# 🎤 Toastmasters Collection

*A collection of stories, spontaneous speeches, and memorable moments.*

An interactive **React + Vite application** designed to enhance Toastmasters Table Topics sessions through creative prompts, randomized speaker selection, visual speaking timers, and meeting-specific themes.

Originally developed as **Stories We Carry**, a Remembrance-themed Table Topics activity, the project has evolved into a reusable collection of interactive speaking experiences.

Each session has its own visual identity, questions, and Word of the Day while sharing a common home.

## ✨ Sessions

### 🌺 Stories We Carry — Remembrance

**Theme:** Remembrance  
**Word of the Day:** Duty

The original experience explores memories, responsibility, family traditions, and imaginative storytelling.

**Features:**
- Six curated Table Topics prompts
- Randomized mystery-card selection
- Reveal and hide question functionality
- Completed-card tracking
- Green, yellow, and red speaking timer signals
- Remembrance-inspired poppy imagery
- Purple, orange, and burgundy visual theme

### 💿 2026: Greatest Hits — Reflecting on the Year

**Theme:** Reflecting on the Year  
**Word of the Day:** Contemplate

A retro music-inspired Table Topics session where participants revisit their year's challenges, achievements, unexpected moments, and personal growth.

**Features:**
- Eight Table Topics presented as album tracks
- Hidden-by-default prompts with interactive reveals
- Previous/next track navigation
- Track completion and progress tracking
- Speaker Lottery with randomized participant selection
- Prevention of repeated completed-speaker selections
- Responsive vinyl-record-inspired interface
- Colour-changing topic cards synchronized with the speaking timer

#### 🎶 The B-Side: Did You Know?

An additional storytelling feature exploring the history of the **Hermès Birkin bag**.

Through photographs and a short timeline, it follows Jane Birkin's unconventional style, her chance encounter with Hermès executive Jean-Louis Dumas, the bag's introduction in 1984, and the record-breaking 2025 auction of her original handbag.

The feature is presented in a separate modal within the Greatest Hits session.

### 🎄 A Festive Reprise — Christmas

**Collaboration:** Table Topics Master × Grammarian
**Word of the Day:** Culminate (editable on screen)

A 3D Christmas tree built with Three.js. Speakers light the tree by finishing Table Topics and by using the Word of the Day.

**Features:**
- Ten picture ornaments climbing the tree; click one to flip it and reveal its topic
- The camera pans up to the next ornament after each completed speech
- Fairy lights switch on under the branches as points are earned
- Scoring: 10 points per completed topic, 5 per use of the Word of the Day. The tree lights in step with the points and is fully lit at 100; from then on a **Light the star** button lets you end early, or keep going and finish every topic
- Finishing every topic flies the camera to the star, fades to white and shows a recap plus Toastmasters milestones
- Points tally, Word of the Day counter (keyboard: `W` adds, `Shift+W` removes, `T` toggles the timer) and a green/yellow/red speaking timer
- Hidden fallback: an invisible button at the top centre of the tree view (or `Shift+S`) skips straight to the star finale, lighting the whole tree. Use it if the session runs out of time. The recap still shows the real counts
- Questions, pictures (including real photos), word and milestones live in `src/pages/tree/content.js`
- **Centennial Toastmasters Wrapped 2026** plays on the white screen after the star lights up: role and speech totals, podiums, Pathways levels, Path Finisher, Rising Stars, MVP, and a thank-you wall. Edit only the `MEMBERS` list in `content.js`; totals, rankings, ties and awards are worked out in `src/pages/tree/wrappedSlides.js`. Click, `Space` or `→` for the next slide, `←` to go back, `Esc` or Skip to end it
- Member photos: drop `<id>.jpg` / `.png` / `.webp` into `src/assets/wrapped/` (e.g. `marcellin.jpg`); until then their initials show
- Branches are textured cards (`src/assets/tree/`). The realistic boughs are painted by `scripts/make-branch-textures.py`; the cel-shaded and snowy boughs are cut out of the illustration in `scripts/reference/cel-trees.webp`. Regenerate with `python scripts/make-branch-textures.py` (needs Pillow and NumPy), or add `--painted` for procedurally painted cartoon boughs instead

### 🦌 Don't Feed the Reindeer!

An interactive Christmas feature where a mischievous reindeer steals a cookie every time the Word of the Day is used.

As the meeting progresses, the reindeer gradually grows chubbier, unlocking increasingly comical animations.

- **5 uses:** Getting a little chubby
- **10 uses:** Certified chonker
- **15 uses:** An absolute unit
- **20 uses:** The reindeer rolls into the cookie table, causing a spectacular Christmas catastrophe!

The reindeer responds to live Word of the Day updates from the authenticated Grammarian dashboard, powered by Supabase Realtime.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | Component-based interface and interactive state |
| Vite | Development server and production builds |
| JavaScript (JSX) | Application logic and event handling |
| Three.js | 3D Christmas tree, lighting and bloom |
| CSS3 | Responsive layouts, transitions, and session-specific styling |
| Google Fonts | Typography |

The application runs entirely in the browser and does not require a backend or database.

## 📂 Project Structure

```text
src/
├── assets/                 # Poppy and Birkin imagery
├── pages/
│   ├── StoriesWeCarry.jsx
│   └── GreatestHits.jsx
├── styles/
│   ├── collection.css
│   └── greatest-compact.css
├── App.jsx                 # Collection navigation
├── main.jsx                # Application entry point
└── styles.css              # Original session styles
```

## 🚀 Getting Started

### Prerequisites

- Node.js and npm
- A code editor such as VS Code

### Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
cd YOUR_REPOSITORY
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local address displayed in the terminal, usually `http://localhost:5173`.

### Production Build

```bash
npm run build
```

The production-ready files will be generated in the `dist/` directory.

## 🎨 Customization

**Table Topics:** Update the questions in the `QUESTIONS` or `TRACKS` arrays within the appropriate session component.

**Word of the Day:** Change the word and its definition in the corresponding session.

**Visual Themes:** Modify each session's CSS to customize its colours, typography, and layout.

**Additional Sessions:** Create a new session component and stylesheet, then add it to the collection navigation in `App.jsx`.

## ⏱️ Speaking Timer

The application uses common Toastmasters Table Topics timing signals:

| Elapsed Time | Signal |
|---|---|
| 0:00–0:59 | Default card colour |
| 1:00 | 🟢 Green |
| 1:30 | 🟡 Yellow |
| 2:00 | 🔴 Red |

The active topic card changes colour automatically, providing a prominent visual signal for speakers and the audience.

Timing requirements may vary by club or event.

## 🌐 Deployment

The project is deployed using **Vercel**, with automatic deployments available through GitHub integration.

**Live application:** https://tm-stories-we-carry-olive.vercel.app

## 🔒 Privacy

The application does not require user accounts or collect information through a backend.

Speaker
