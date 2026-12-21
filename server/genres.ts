export interface GenreRecord {
  id: string;
  name: string;
  shortDescription: string;
  description: string;
  characteristics: string[];
  instruments: string[];
  mood: string;
  tempoRange: string;
  spectralProfile: string;
  originalCount: number;
  uniqueCount: number;
  segmentCount: number;
  accentHex: string;
  secondaryHex: string;
}

export const GTZAN_GENRES: GenreRecord[] = [
  {
    id: 'blues',
    name: 'Blues',
    shortDescription: 'Expressive vocal and guitar phrasing built on twelve-bar harmonic progressions.',
    description:
      'Rooted in call-and-response phrasing, flattened blue notes, and soulful dynamic bends. Blues recordings in GTZAN emphasize warm midrange guitar timbre, steady shuffle rhythms, and natural acoustic room presence.',
    characteristics: ['Twelve-bar progression', 'Bent blue notes', 'Shuffle groove', 'Warm midrange saturation'],
    instruments: ['Electric guitar', 'Harmonica', 'Upright bass', 'Snare kit', 'Vocals'],
    mood: 'Soulful, reflective, gritty',
    tempoRange: '70–115 BPM',
    spectralProfile: 'Concentrated low-mid harmonics with expressive pitch-bend modulation.',
    originalCount: 100,
    uniqueCount: 100,
    segmentCount: 1000,
    accentHex: '#5B8DEF',
    secondaryHex: '#39D5FF',
  },
  {
    id: 'classical',
    name: 'Classical',
    shortDescription: 'Orchestral and chamber compositions spanning wide dynamic and harmonic ranges.',
    description:
      'Acoustic orchestral, solo piano, and string ensemble works with pronounced dynamic contrast between pianissimo and fortissimo passages. Typically lacks quantized percussion, producing rich harmonic overtone stacks in Mel-spectrograms.',
    characteristics: ['Wide dynamic range', 'No percussive grid', 'Polyphonic counterpoint', 'Long reverberation decay'],
    instruments: ['Violin & cello', 'Grand piano', 'Woodwinds', 'French horn', 'Timpani'],
    mood: 'Refined, contemplative, majestic',
    tempoRange: '55–160 BPM',
    spectralProfile: 'Clean harmonic bands with low high-frequency transient density.',
    originalCount: 100,
    uniqueCount: 100,
    segmentCount: 1000,
    accentHex: '#B79BFF',
    secondaryHex: '#E0D4FF',
  },
  {
    id: 'country',
    name: 'Country',
    shortDescription: 'Story-driven acoustic instrumentation with bright plucked strings and steady backbeats.',
    description:
      'Built around narrative vocal delivery, crisp acoustic strumming, twangy telecaster leads, and straightforward major-key chord cadences. Spectrograms typically show rhythmic vertical transients paired with clear mid-high string brightness.',
    characteristics: ['Two-step or mid-tempo beat', 'Major-key storytelling', 'Crisp string attack', 'Vocal-forward mix'],
    instruments: ['Acoustic guitar', 'Pedal steel', 'Fiddle', 'Banjo', 'Bass guitar'],
    mood: 'Warm, nostalgic, earnest',
    tempoRange: '85–135 BPM',
    spectralProfile: 'Balanced acoustic mids with sharp plucked-string upper transients.',
    originalCount: 100,
    uniqueCount: 99,
    segmentCount: 990,
    accentHex: '#E8A85C',
    secondaryHex: '#9B7BFF',
  },
  {
    id: 'disco',
    name: 'Disco',
    shortDescription: 'Dance-floor rhythms anchored by four-on-the-floor kick drums and bright syncopated bass.',
    description:
      'Engineered for continuous motion with quantized kick patterns, open hi-hat offbeats, funky octave basslines, and lush string or brass stabs. Distinct horizontal hi-hat bands and regular vertical kick pulses stand out clearly in 2D CNN feature maps.',
    characteristics: ['Four-on-the-floor kick', 'Syncopated octave bass', 'Offbeat open hi-hat', 'Bright horn & string stabs'],
    instruments: ['Drum machine & kit', 'Electric bass', 'Analog synth', 'Rhythm guitar', 'Strings'],
    mood: 'Energetic, uplifting, groovy',
    tempoRange: '115–130 BPM',
    spectralProfile: 'Periodic low-end pulses and luminous high-frequency hi-hat shimmer.',
    originalCount: 100,
    uniqueCount: 98,
    segmentCount: 980,
    accentHex: '#F472B6',
    secondaryHex: '#39D5FF',
  },
  {
    id: 'hiphop',
    name: 'Hip-Hop',
    shortDescription: 'Percussive rhythmic speech layered over deep sub-bass loops and sampled breakbeats.',
    description:
      'Centers on punchy low-end kick drums, crisp snare hits, looped melodic chops, and rhythmic vocal cadence. Mel-spectrograms exhibit strong sub-120 Hz energy blocks and sharp repeating beat structures.',
    characteristics: ['Heavy sub-bass presence', 'Looped breakbeat patterns', 'Rhythmic vocal cadence', 'Crisp transient snares'],
    instruments: ['Sampler & MPC', '808 sub-bass', 'Turntables', 'Drum kit', 'Synthesizer'],
    mood: 'Confident, rhythmic, assertive',
    tempoRange: '80–110 BPM',
    spectralProfile: 'Dense low-frequency energy with sharp mid-high percussive spikes.',
    originalCount: 100,
    uniqueCount: 96,
    segmentCount: 960,
    accentHex: '#9B7BFF',
    secondaryHex: '#FF7B9C',
  },
  {
    id: 'jazz',
    name: 'Jazz',
    shortDescription: 'Improvisational harmony driven by swung rhythms, extended chords, and brass interplay.',
    description:
      'Characterized by complex seventh and extended chord voicings, spontaneous solo improvisation, walking upright basslines, and ride cymbal swing patterns. Exhibits intricate frequency modulation across mid and upper bands.',
    characteristics: ['Swung ride patterns', 'Extended jazz chords', 'Walking bassline', 'Dynamic improvisation'],
    instruments: ['Saxophone', 'Trumpet', 'Upright bass', 'Archtop guitar', 'Piano & brushes'],
    mood: 'Sophisticated, fluid, intimate',
    tempoRange: '75–180 BPM',
    spectralProfile: 'Nuanced harmonic movement and shimmering ride-cymbal upper energy.',
    originalCount: 100,
    uniqueCount: 99,
    segmentCount: 990,
    accentHex: '#39D5FF',
    secondaryHex: '#9B7BFF',
  },
  {
    id: 'metal',
    name: 'Metal',
    shortDescription: 'High-gain distorted guitars, rapid double-kick drumming, and dense spectral energy.',
    description:
      'Delivers intense sustained harmonic distortion across the entire frequency spectrum, tightly palm-muted riffs, aggressive drumming, and compressed mastering loudness. One of the densest spectral signatures for convolutional filters.',
    characteristics: ['High-gain distortion', 'Dense harmonic wall', 'Double-kick propulsion', 'Aggressive compression'],
    instruments: ['Distorted electric guitar', 'Heavy bass', 'Double-bass drums', 'Crash cymbals', 'Vocals'],
    mood: 'Intense, driving, forceful',
    tempoRange: '110–190 BPM',
    spectralProfile: 'Broadband sustained energy with saturated upper-mid harmonic density.',
    originalCount: 100,
    uniqueCount: 100,
    segmentCount: 1000,
    accentHex: '#EF5B6E',
    secondaryHex: '#9B7BFF',
  },
  {
    id: 'pop',
    name: 'Pop',
    shortDescription: 'Polished hook-driven arrangements with balanced modern vocal production.',
    description:
      'Combines memorable verse-chorus melodies, tight loudness compression, glossy synthesizer beds, and prominent upfront vocals. In GTZAN, pop can overlap acoustically with disco, rock, and hip-hop depending on era and production.',
    characteristics: ['Verse-chorus hooks', 'Polished vocal mix', 'Balanced loudness', 'Synth & beat layering'],
    instruments: ['Synthesizers', 'Drum programming', 'Lead vocals', 'Electric bass', 'Piano'],
    mood: 'Bright, accessible, vibrant',
    tempoRange: '95–130 BPM',
    spectralProfile: 'Evenly distributed spectrum optimized for vocal clarity and punch.',
    originalCount: 100,
    uniqueCount: 96,
    segmentCount: 960,
    accentHex: '#34D399',
    secondaryHex: '#39D5FF',
  },
  {
    id: 'reggae',
    name: 'Reggae',
    shortDescription: 'Laid-back offbeat guitar skanks anchored by deep melodic basslines and spacious mix decay.',
    description:
      'Defined by the distinctive offbeat chord accent ("skank"), one-drop drum grooves, warm dub reverb tails, and prominent deep bass melodies. Regular offbeat vertical spikes paired with low-end warmth create recognizable spectral grids.',
    characteristics: ['Offbeat guitar skank', 'One-drop drum groove', 'Deep melodic bass', 'Spacious dub delay'],
    instruments: ['Bass guitar', 'Rhythm guitar', 'Hammond organ', 'Rimshot drums', 'Percussion'],
    mood: 'Relaxed, warm, grounded',
    tempoRange: '65–95 BPM',
    spectralProfile: 'Heavy sub-bass foundation with sparse crisp offbeat mid-high hits.',
    originalCount: 100,
    uniqueCount: 98,
    segmentCount: 980,
    accentHex: '#2DD4BF',
    secondaryHex: '#FBBF24',
  },
  {
    id: 'rock',
    name: 'Rock',
    shortDescription: 'Guitar-driven backbeats blending raw dynamic rhythm sections with anthemic melodies.',
    description:
      'Spans classic, alternative, and indie guitar traditions with prominent snare backbeats on 2 and 4, overdriven chords, and expressive live drum kits. Often sits between blues, country, and metal in learned CNN embedding space.',
    characteristics: ['Snare on beats 2 & 4', 'Overdriven rhythm guitar', 'Live drum acoustics', 'Verse-chorus energy'],
    instruments: ['Electric guitar', 'Acoustic drum kit', 'Bass guitar', 'Keys', 'Lead vocals'],
    mood: 'Anthemic, raw, energetic',
    tempoRange: '95–145 BPM',
    spectralProfile: 'Strong midrange guitar presence with energetic live cymbal transients.',
    originalCount: 100,
    uniqueCount: 100,
    segmentCount: 1000,
    accentHex: '#F59E0B',
    secondaryHex: '#9B7BFF',
  },
];

export const DATASET_SUMMARY = {
  name: 'GTZAN Music Genre Dataset',
  genreCount: 10,
  originalRecordings: 1000,
  uniqueTracks: 986,
  duplicateTracksRemoved: 14,
  extractedSegments: 9860,
  sampleRateHz: 22050,
  segmentDurationSeconds: 3,
  trackDurationSeconds: 30,
  spectrogramShape: '128 × 130',
  note: 'Unique track counts reflect exact audio duplicate removal prior to segment extraction (10 segments per unique 30s track). Exact duplicate removal prevents data leakage between train, validation, and test splits.',
};
