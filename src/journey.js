// Scroll order is independent of the scene IDs used by the renderer and stills.
export const journey = [
  { path: 'top', name: 'Prologue', scene: 0, score: 0 },
  {
    path: 'about',
    name: 'About me',
    scene: 6,
    score: 2,
    panel: 2,
    action: 'More about me',
  },
  { path: 'work', name: 'PRISM · Project archive', scene: 1, score: 1 },
  { path: 'spectra', name: 'Spectra', scene: 2, score: 6 },
  { path: 'arogyatrack', name: 'ArogyaTrack', scene: 3, score: 7 },
  {
    path: 'skills',
    name: 'Skills',
    scene: 4,
    score: 3,
    panel: 3,
    action: 'All skills',
  },
  {
    path: 'achievements',
    name: 'Achievements',
    scene: 5,
    score: 4,
    panel: 4,
    action: 'View achievements',
  },
  { path: 'contact', name: 'Contact', scene: 7, score: 5 },
]
