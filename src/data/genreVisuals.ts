export const MEDIA_ASSETS = {
  heroStage: '/src/assets/images/hero_sonic_stage_1797785183961.jpg',
  avatarResearcher: '/src/assets/images/avatar_audio_researcher_1797785184610.jpg',
  genreImages: {
    jazz: '/src/assets/images/genre_jazz_vinyl_1797785184008.jpg',
    classical: '/src/assets/images/genre_classical_strings_1797785182842.jpg',
    disco: '/src/assets/images/genre_disco_synth_1797785182809.jpg',
    rock: '/src/assets/images/genre_rock_metal_1797785185232.jpg',
  } as Partial<Record<string, string>>,
};

export function getGenreVisualSeed(genreId: string): number {
  let hash = 0;
  for (let i = 0; i < genreId.length; i++) {
    hash = (hash * 31 + genreId.charCodeAt(i)) % 997;
  }
  return hash;
}
