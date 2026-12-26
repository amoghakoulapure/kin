export interface SpreadTheme {
  index: number;
  id: 'dawn' | 'noon' | 'golden' | 'dusk';
  timeLabel: string;
  phaseName: string;
  chapterNumeral: string;
  title: string;
  subtitle: string;
  folioLeft: string;
  folioRight: string;
  sunlightColor: string;
  sunlightIntensity: number;
  sunPosition: [number, number, number];
  ambientColor: string;
  ambientGroundColor: string;
  ambientIntensity: number;
  /** Back (backdrop) -> 4 Z-spaced cut layers (Front) */
  layers: [string, string, string, string, string];
  dropCapLead: string;
  editorialBody: string;
  dioramaCaption: string;
  readmeModules: string[];
  improveBadges: string[];
}

export const BOOK_META = {
  title: 'KIN',
  subtitle: 'Groups, Chat, Calls, Agents, Plugins, Tickets & Sprints',
  edition: 'FINE PRESS EDITION · NODE 22 ARCHITECTURE',
};

export const SPREADS: SpreadTheme[] = [
  {
    index: 0,
    id: 'dawn',
    timeLabel: '05:42 AM',
    phaseName: 'Dawn',
    chapterNumeral: 'Chapter I',
    title: 'Kinship & Gathering',
    subtitle: 'Identity, revocable sessions, friends, and trusted circles',
    folioLeft: '01',
    folioRight: '02',
    sunlightColor: '#FFD6BA',
    sunlightIntensity: 1.4,
    sunPosition: [-5.5, 5.2, 3.8],
    ambientColor: '#B8C6DB',
    ambientGroundColor: '#C5B9A6',
    ambientIntensity: 0.72,
    layers: ['#E9EFF5', '#9AAEC4', '#6E859E', '#3D5266', '#263642'],
    dropCapLead:
      'Every durable studio begins with a quiet threshold: knowing who stands in the room, revoking lost keys in an instant, and inviting only trusted friends across the bridge.',
    editorialBody:
      'Auth, Social, and Gateway form the first door of Kin. Sessions can be revoked everywhere, emails verified, passwords reset safely, and group owners hold roles to guard their circle.',
    dioramaCaption: 'Fig. I — Dawn Mist Over the Gathering Bridge (05:42 AM)',
    readmeModules: ['gateway :8080', 'auth :4001', 'social :4002'],
    improveBadges: ['Revocable Sessions', 'Rate Limits', 'Reset & Email', 'Block & Roles'],
  },
  {
    index: 1,
    id: 'noon',
    timeLabel: '12:15 PM',
    phaseName: 'High Noon',
    chapterNumeral: 'Chapter II',
    title: 'Living Rooms & Voices',
    subtitle: 'Channels, live SSE streams, and WebRTC mesh calls',
    folioLeft: '03',
    folioRight: '04',
    sunlightColor: '#FFFDF7',
    sunlightIntensity: 2.2,
    sunPosition: [0.4, 8.2, 2.2],
    ambientColor: '#DCE8F2',
    ambientGroundColor: '#D6CEBF',
    ambientIntensity: 0.85,
    layers: ['#F2F6F8', '#B5C7B8', '#84A188', '#4D6E53', '#2F4A34'],
    dropCapLead:
      'At high noon the conservatory fills with clear light and live conversation. Messages stream in real time across channels while voice, video, and screens link peers directly.',
    editorialBody:
      'Chat dispatches @agent mentions and /slash commands without letting bots loop, while Calls negotiates WebRTC meshes up to six people with ephemeral TURN credentials.',
    dioramaCaption: 'Fig. II — Sunlit Conservatory of Voices (12:15 PM)',
    readmeModules: ['chat :4003', 'calls :4004'],
    improveBadges: ['SSE Live Stream', 'WebRTC Mesh', 'Ephemeral TURN', 'Roles & Kick'],
  },
  {
    index: 2,
    id: 'golden',
    timeLabel: '06:28 PM',
    phaseName: 'Golden Hour',
    chapterNumeral: 'Chapter III',
    title: 'Agents & Guild Plugins',
    subtitle: 'Teachable group companions, small models, and signed tools',
    folioLeft: '05',
    folioRight: '06',
    sunlightColor: '#FFB36B',
    sunlightIntensity: 1.8,
    sunPosition: [5.4, 4.4, 3.6],
    ambientColor: '#E8B89A',
    ambientGroundColor: '#BBA58C',
    ambientIntensity: 0.78,
    layers: ['#FBE5C8', '#D99B66', '#B56B45', '#733D29', '#3D1F18'],
    dropCapLead:
      'Warm amber settles across the guild workshop where group-owned agents learn by example, export clean JSONL corpora, and answer only when addressed by name.',
    editorialBody:
      'Built-in TF-IDF matching works with zero external models or pairs with MODEL_URL. Members can inspect and erase their own agent logs, while plugins verify HMAC-SHA256 signatures.',
    dioramaCaption: 'Fig. III — Clockwork Observatory & Guild Press (06:28 PM)',
    readmeModules: ['agents :4005', 'plugins :4006', 'sample-plugin :4100'],
    improveBadges: ['Owner-Only Teach', 'Log Privacy & Delete', 'JSONL Export', 'HMAC Plugins'],
  },
  {
    index: 3,
    id: 'dusk',
    timeLabel: '08:10 PM',
    phaseName: 'Dusk',
    chapterNumeral: 'Chapter IV',
    title: 'Craft, Pods & Dossier',
    subtitle: 'Tickets, sprints, isolated KIN-142 sim, pods, and verified proof',
    folioLeft: '07',
    folioRight: '08',
    sunlightColor: '#8FA8D6',
    sunlightIntensity: 0.9,
    sunPosition: [-3.8, 4.0, 5.2],
    ambientColor: '#3B4664',
    ambientGroundColor: '#2A2F3D',
    ambientIntensity: 0.62,
    layers: ['#2B344D', '#465373', '#313B54', '#1E2538', '#121624'],
    dropCapLead:
      'Under twilight lamps the ledger closes: tickets move to done, sprints earn review, isolated sandboxes test KIN-142 shifts, strangers form pods, and students choose what recruiters see.',
    editorialBody:
      'Every submitted script runs inside a stripped child-process sandbox with strict time and memory caps. Verified scores attach evidence to your Dossier—private until you toggle sharing.',
    dioramaCaption: 'Fig. IV — Twilight Observatory of Pods & Seals (08:10 PM)',
    readmeModules: ['work :4007', 'sim :4008', 'dossier :4009'],
    improveBadges: ['KIN-142 Sandbox', '3-Stranger Pods', 'Evidence Dossier', 'Recruiter Scope'],
  },
];
