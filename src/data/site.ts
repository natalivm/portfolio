/** Your details: name, what you do, your career, email and LinkedIn. */
export const site = {
  name: 'Natalia Petrovska',
  initials: 'NP',
  /** Used in the page title and the footer. */
  role: 'Product designer for games',
  /** What you do, as the home headline: an ink line, then a quieter one. */
  headline: ['I design rewards, progression and LiveOps for games.', 'Eleven years of it, from Candy Crush to Beat Saber.'],
  intro:
    'Right now I’m at Bluetile: I redesign LiveOps features for BestPlay, art-direct events for our casual games, and build the AI pipelines their art is made with. Before that I set up the UX practice at Beat Games, Meta, and hired and led a small team.',
  /** For search engines and link previews. */
  description:
    'Product designer for games: rewards, progression, LiveOps and art direction. Eleven years at King, Epic Games, Meta, Next Games and Bluetile.',
  /** The About section, in the first person. Each string is a paragraph. */
  about: [
    'I’ve designed games since 2015. I started on Stylista at Stardoll, spent four years on Candy Crush at King, led mobile interaction design for Fall Guys at Epic Games, and set up the UX practice at Beat Games, the Meta studio behind Beat Saber.',
    'At Bluetile I pitch new features and UX changes to the product team, and I prototype them in code so we can try them before they’re built. Before games, I trained as an architect.',
  ],
  /** How you lead: what you do, told through where you did it. Only what the CV can back up. */
  leadership: [
    {
      title: 'I build teams',
      text: 'At Beat Games, the Meta studio behind Beat Saber, I hired and led a small team of designers and developers, and created the onboarding and training materials.',
    },
    {
      title: 'I set up the practice',
      text: 'I started the UX practice at Beat Games and introduced usability testing at Stardoll. At Next Games I set up a shared Figma design system with art and design, and a roadmap for design work.',
    },
    {
      title: 'I grow designers',
      text: 'I mentor junior and mid-level artists and designers, on career progression and on finding satisfaction in the day-to-day.',
    },
    {
      title: 'I change how the work gets made',
      text: 'At Bluetile I brought AI into how the studio makes its art and UI, and I train our artists in the new workflows. Art that took two to three months now takes two weeks.',
    },
  ],
  /** The skills and tools listed on the CV page. */
  skills: [
    { label: 'Design', text: 'Reward mechanics, progression, LiveOps, game UI, interaction design, art direction, design systems' },
    { label: 'Research', text: 'Usability testing, playtests, surveys, player personas' },
    { label: 'Making', text: 'Figma, prototyping in code, AI production pipelines with Claude and Layer AI' },
    { label: 'Leading', text: 'Hiring, mentoring, training, design roadmaps' },
  ],
  /**
   * Where you have worked, newest first. `work` links a row to its case studies by slug;
   * `results` are numbers you can stand behind, shown under the row.
   */
  experience: [
    {
      years: '2024 – now',
      studio: 'Bluetile',
      note: 'formerly Playvalve',
      product: 'BestPlay and casual games',
      text: 'LiveOps and reward redesigns for BestPlay, UI for four new casual games, and the studio’s move to AI production.',
      results: [
        { figure: '2–3 months → 2 weeks', label: 'art production, with batch rendering' },
        { figure: '1–2 weeks → 1–2 days', label: 'UI feature production, rollout in progress' },
      ],
      work: ['sort-journey', 'bestplay', 'river-race', 'balloon-sprint'],
    },
    {
      years: '2024',
      studio: 'Yousician',
      note: 'contract',
      product: 'Music learning',
      text: 'Gamification design: onboarding and interactive elements that help new players stay.',
    },
    {
      years: '2023 – 2024',
      studio: 'Next Games',
      note: 'Netflix',
      product: 'An unreleased title',
      text: 'Surveys and playtests to find usability issues, a shared Figma design system with art and design, and a roadmap for design work.',
      work: ['next-games'],
    },
    {
      years: '2021 – 2023',
      studio: 'Meta',
      product: 'Beat Saber',
      text: 'Set up the studio’s UX practice and brought player personas into design decisions. Hired and led a small team of designers and developers.',
      work: ['beat-saber'],
    },
    {
      years: '2020 – 2021',
      studio: 'Epic Games',
      product: 'Fall Guys Mobile',
      text: 'Led mobile interaction design for the move from PC to touchscreens, using player data and usability tests to refine the controls.',
    },
    {
      years: '2016 – 2020',
      studio: 'King',
      product: 'Candy Crush Soda Saga and Candy Crush Saga',
      text: 'Led the Soda Saga home screen redesign and worked on Rainbow Road. Designed Golden Crown, Episode Trophy and tap-to-skip for Candy Crush Saga.',
      results: [{ figure: '+15%', label: 'gross bookings, with gains in daily active users and rounds played' }],
    },
    {
      years: '2015 – 2016',
      studio: 'Stardoll',
      product: 'Stylista',
      text: 'Set the game’s visual direction from concept, established its UI style and introduced usability testing at the studio.',
    },
  ],
  /** Education, courses and talks: a label and a line each. */
  background: [
    { label: 'Education', text: 'Master of Architecture, Town Planning, 2010' },
    { label: 'Courses', text: 'Nielsen Norman Group: human–computer interaction, usability and personas. Hyper Island: design and facilitation. Stratoplan School: managing teams.' },
    { label: 'Speaking', text: '“Hard Skills and When They Are Going to Fail You”, Sweden Game Conference 2019' },
  ],
  /**
   * Your email, scrambled so it cannot be read in this file or in the pages' HTML.
   * Visitors get it by pressing a button. To change it, run this with your address
   * and paste the result here:
   *   node -e "console.log(Buffer.from([...'you@example.com'].reverse().join('')).toString('base64'))"
   */
  emailCode: 'bW9jLm9vaGF5QGFrbGF0YW5fYWtzdm9ydGVw',
  /** Shows the green availability badge on the home hero. Off: the owner asked for it to go. */
  available: false,
  availability: 'Open to new roles',
  socials: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/natka/' },
  ],
  /** Shows a thin banner saying some projects are sample content. */
  showSampleNotice: false,
};
