export const STORAGE_KEY = 'spielersaufenData';

// ─── Colour palettes ──────────────────────────────────────────────────────────
//
// ACHTUNG, hier gilt NICHT die uebliche Token-Regel: diese Farben stehen fuer
// echte Trikotfarben, nicht fuer Oberflaechen. "Weiss" muss weiss bleiben und
// "Schwarz" schwarz — auch im Dunkelmodus. Deshalb sind hdr/dot/pill bewusst
// feste Farbwerte. Nur die `badge`-Flaeche ist Oberflaeche und laeuft ueber die
// getoenten .panel-*-Klassen, damit Text darauf in beiden Modi lesbar bleibt.
export const P_COLORS = [
  { panel:'panel-blue',   text:'text-system-blue',   dot:'bg-system-blue',   btn:'bg-system-blue',   ring:'ring-system-blue'   },
  { panel:'panel-green',  text:'text-system-green',  dot:'bg-system-green',  btn:'bg-system-green',  ring:'ring-system-green'  },
  { panel:'panel-purple', text:'text-system-purple', dot:'bg-system-purple', btn:'bg-system-purple', ring:'ring-system-purple' },
  { panel:'panel-orange', text:'text-system-orange', dot:'bg-system-orange', btn:'bg-system-orange', ring:'ring-system-orange' },
  { panel:'panel-pink',   text:'text-system-pink',   dot:'bg-system-pink',   btn:'bg-system-pink',   ring:'ring-system-pink'   },
  { panel:'panel-red',    text:'text-system-red',    dot:'bg-system-red',    btn:'bg-system-red',    ring:'ring-system-red'    },
  { panel:'panel-yellow', text:'text-system-yellow', dot:'bg-system-yellow', btn:'bg-system-yellow', ring:'ring-system-yellow' },
  { panel:'panel-teal',   text:'text-system-teal',   dot:'bg-system-teal',   btn:'bg-system-teal',   ring:'ring-system-teal'   },
];

export const TEAM_COLORS = {
  blue:   { key:'blue',   label:'Blau',    hdr:'bg-system-blue',    badge:'panel-blue text-system-blue',     dot:'bg-system-blue',   pill:'bg-system-blue text-white'    },
  red:    { key:'red',    label:'Rot',     hdr:'bg-system-red',     badge:'panel-red text-system-red',       dot:'bg-system-red',    pill:'bg-system-red text-white'     },
  green:  { key:'green',  label:'Grün',    hdr:'bg-system-green',   badge:'panel-green text-system-green',   dot:'bg-system-green',  pill:'bg-system-green text-white'   },
  orange: { key:'orange', label:'Orange',  hdr:'bg-system-orange',  badge:'panel-orange text-system-orange', dot:'bg-system-orange', pill:'bg-system-orange text-white'  },
  purple: { key:'purple', label:'Lila',    hdr:'bg-system-purple',  badge:'panel-purple text-system-purple', dot:'bg-system-purple', pill:'bg-system-purple text-white'  },
  yellow: { key:'yellow', label:'Gelb',    hdr:'bg-system-yellow',  badge:'panel-yellow text-system-yellow', dot:'bg-system-yellow', pill:'bg-system-yellow text-white'  },
  pink:   { key:'pink',   label:'Pink',    hdr:'bg-system-pink',    badge:'panel-pink text-system-pink',      dot:'bg-system-pink',   pill:'bg-system-pink text-white'    },
  teal:   { key:'teal',   label:'Türkis',  hdr:'bg-system-teal',    badge:'panel-teal text-system-teal',     dot:'bg-system-teal',   pill:'bg-system-teal text-white'    },
  // Feste Farben — siehe Hinweis oben.
  gray:   { key:'gray',   label:'Grau',    hdr:'bg-[#8E8E93]',      badge:'panel-gray text-text-secondary',  dot:'bg-[#8E8E93]',     pill:'bg-[#8E8E93] text-white'      },
  black:  { key:'black',  label:'Schwarz', hdr:'bg-[#1C1C1E]',      badge:'panel-gray text-text-primary',    dot:'bg-[#1C1C1E]',     pill:'bg-[#1C1C1E] text-white'      },
  white:  { key:'white',  label:'Weiß',    hdr:'bg-white border border-border-medium', badge:'panel-gray text-text-secondary', dot:'bg-white border border-border-medium', pill:'bg-white text-[#1C1C1E] border border-border-medium' },
};

export function mkInitial() {
  return {
    settings: { mentionsPerShot: 2 },
    teams: {
      home: { name: 'Heimteam',     color: 'blue', players: [] },
      away: { name: 'Auswärtsteam', color: 'red',  players: [] },
    },
    participants: [],
    assignments: {},
    currentGame: { id: null, active: false, startedAt: null, mentions: {}, events: [] },
    games: [],
  };
}

export function loadData() {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    if (!s) return mkInitial();
    const p = JSON.parse(s);
    const base = mkInitial();
    const migratedAsgn = {};
    for (const [k, v] of Object.entries(p.assignments || {})) {
      migratedAsgn[k] = Array.isArray(v) ? v : (v ? [v] : []);
    }
    return {
      ...base, ...p,
      teams: {
        home: { ...base.teams.home, ...(p.teams?.home || {}) },
        away: { ...base.teams.away, ...(p.teams?.away || {}) },
      },
      assignments: migratedAsgn,
      currentGame: { ...base.currentGame, ...(p.currentGame || {}) },
    };
  } catch { return mkInitial(); }
}

export const tc  = (key) => TEAM_COLORS[key] || TEAM_COLORS.blue;

export const pc  = (p)   => P_COLORS[(p?.colorIndex ?? 0) % P_COLORS.length];
